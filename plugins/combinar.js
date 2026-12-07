'use strict';

// Combina una imagen (o sticker) + un audio (o nota de voz):
//   #sa / #imgaudio / #stickeraudio -> crea un STICKER CON AUDIO a partir de imagen + audio
//   #unir / #imgvid / #combinar     -> crea un VIDEO MP4 a partir de imagen + audio
//
// Funciona en 2 pasos en cualquier orden (imagen -> audio o audio -> imagen).
// Los archivos pendientes se borran automáticamente después de 3 minutos.

const fsp = require('fs/promises');
const { downloadMediaMessage } = require('../utils/baileys');
const { sendReaction, unwrapMessage, filepathTemp } = require('../utils/common');
const { resolveFfmpegPath } = require('../utils/ffmpegBin');
const { execFfmpeg } = require('../utils/ffmpegQueue');
const { sendSoundSticker } = require('../utils/soundSticker');
const { addExifMetadata } = require('./stickers');
const logger = require('../utils/logger');

const PENDING_TTL_MS = 3 * 60 * 1000;
const MAX_STICKER_AUDIO_SEC = 12;
const MAX_VIDEO_AUDIO_SEC = 60;
const WAVEFORM_BARS = 32;

// Clave: `${chat}|${sender}|${mode}` -> { imagePath?, isSticker?, audioPath?, timer }
const pending = new Map();

function clearPending(key, unlinkFiles = true) {
  const entry = pending.get(key);
  if (!entry) return;
  clearTimeout(entry.timer);
  pending.delete(key);
  if (unlinkFiles) {
    if (entry.imagePath) fsp.unlink(entry.imagePath).catch(() => {});
    if (entry.audioPath) fsp.unlink(entry.audioPath).catch(() => {});
  }
}

function runFfmpegArgs(args, timeout = 60 * 1000) {
  return new Promise((resolve, reject) => {
    execFfmpeg(resolveFfmpegPath(), args, { timeout }, (err, _so, stderr) => {
      if (err) return reject(new Error(String(stderr || err.message).slice(-300)));
      resolve();
    });
  });
}

function getAttachedMedia(message) {
  const own = unwrapMessage(message.message);
  const check = (m, isQuoted, ctx) => {
    if (!m) return null;
    const target = isQuoted
      ? {
          key: {
            remoteJid: message.key.remoteJid,
            id: ctx.stanzaId,
            fromMe: false,
            participant: ctx.participant,
          },
          message: m,
        }
      : message;
    if (m.imageMessage) return { kind: 'image', isSticker: false, target };
    if (m.stickerMessage) return { kind: 'image', isSticker: true, target };
    if (m.audioMessage) return { kind: 'audio', target };
    if (m.videoMessage) return { kind: 'audio', target }; // permite sacar audio de un video también
    return null;
  };

  const direct = check(own, false);
  if (direct) return direct;

  for (const v of Object.values(own || {})) {
    const ctx = v?.contextInfo;
    const quoted = unwrapMessage(ctx?.quotedMessage);
    const found = check(quoted, true, ctx);
    if (found) return found;
  }
  return null;
}

function oggOpusDuration(buf) {
  try {
    const last = buf.lastIndexOf('OggS');
    const head = buf.indexOf('OpusHead');
    if (last < 0 || head < 0) return null;
    const granule = Number(buf.readBigUInt64LE(last + 6));
    return Math.max(0, granule - buf.readUInt16LE(head + 10)) / 48000;
  } catch {
    return null;
  }
}

async function audioWaveform(oggPath) {
  const pcmPath = filepathTemp('cmb_pcm', '.pcm');
  try {
    await runFfmpegArgs(['-hide_banner', '-y', '-i', oggPath, '-f', 's16le', '-ac', '1', '-ar', '8000', pcmPath], 20000);
    const pcm = await fsp.readFile(pcmPath);
    const samples = pcm.length >> 1;
    if (!samples) return null;
    const per = Math.max(1, Math.floor(samples / WAVEFORM_BARS));
    const peaks = new Array(WAVEFORM_BARS).fill(0);
    for (let b = 0; b < WAVEFORM_BARS; b++) {
      const end = Math.min(samples, (b + 1) * per);
      for (let i = b * per; i < end; i++) {
        const v = Math.abs(pcm.readInt16LE(i * 2));
        if (v > peaks[b]) peaks[b] = v;
      }
    }
    const max = Math.max(...peaks) || 1;
    return Buffer.from(peaks.map((p) => Math.round((p / max) * 99)));
  } catch {
    return null;
  } finally {
    await fsp.unlink(pcmPath).catch(() => {});
  }
}

async function buildStickerWebp(imagePath, isSticker, creatorName) {
  if (isSticker) {
    const raw = await fsp.readFile(imagePath);
    return addExifMetadata(raw, creatorName);
  }
  const outWebp = filepathTemp('cmb_stk', '.webp');
  try {
    const vf = 'scale=w=512:h=512:force_original_aspect_ratio=decrease:flags=lanczos,format=rgba,' +
      'pad=width=512:height=512:x=(512-iw)/2:y=(512-ih)/2:color=0x00000000';
    await runFfmpegArgs([
      '-hide_banner', '-y', '-i', imagePath,
      '-vf', vf, '-frames:v', '1',
      '-vcodec', 'libwebp', '-q:v', '78', '-compression_level', '4', '-threads', '0', '-pix_fmt', 'yuva420p', '-an',
      outWebp,
    ]);
    const raw = await fsp.readFile(outWebp);
    return addExifMetadata(raw, creatorName);
  } finally {
    await fsp.unlink(outWebp).catch(() => {});
  }
}

async function buildOpusAudio(audioPath) {
  const outOgg = filepathTemp('cmb_aud', '.ogg');
  try {
    await runFfmpegArgs([
      '-hide_banner', '-y', '-i', audioPath,
      '-vn', '-map', '0:a:0', '-af', 'aresample=48000:async=1:first_pts=0',
      '-t', String(MAX_STICKER_AUDIO_SEC), '-c:a', 'libopus', '-b:a', '48k',
      '-ac', '1', '-ar', '48000', '-application', 'audio', '-map_metadata', '-1',
      outOgg,
    ]);
    const audio = await fsp.readFile(outOgg);
    const real = oggOpusDuration(audio);
    if (audio.length <= 512) throw new Error('Audio vacío');
    const waveform = await audioWaveform(outOgg);
    return { audio, seconds: Math.max(1, Math.round(real ?? MAX_STICKER_AUDIO_SEC)), waveform };
  } finally {
    await fsp.unlink(outOgg).catch(() => {});
  }
}

async function buildVideoFromImageAndAudio(imagePath, audioPath) {
  const outMp4 = filepathTemp('cmb_vid', '.mp4');
  await runFfmpegArgs([
    '-hide_banner', '-y',
    '-loop', '1', '-framerate', '2', '-i', imagePath,
    '-i', audioPath,
    '-t', String(MAX_VIDEO_AUDIO_SEC),
    '-vf', "scale='min(1080,iw)':-2,scale=trunc(iw/2)*2:trunc(ih/2)*2",
    '-c:v', 'libx264', '-tune', 'stillimage', '-preset', 'veryfast', '-crf', '24',
    '-c:a', 'aac', '-b:a', '128k', '-pix_fmt', 'yuv420p',
    '-shortest', '-movflags', '+faststart',
    outMp4,
  ], 90 * 1000);
  return outMp4;
}

module.exports = {
  command: '#sa',
  aliases: ['#imgaudio', '#stickeraudio', '#s-audio', '#unir', '#imgvid', '#combinar'],
  buildStickerWebp,
  buildOpusAudio,
  buildVideoFromImageAndAudio,
  handler: async (message, sock, reply, _isGroup, body) => {
    const chat = message.key.remoteJid;
    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const rest = text.slice(cmd.length).trim().toLowerCase();

    const isVideoMode = cmd === '#unir' || cmd === '#imgvid' || cmd === '#combinar';
    const mode = isVideoMode ? 'video' : 'sticker';
    const senderId = (message.key.participant || chat).replace(/:\d+@/, '@');
    const key = `${chat}|${senderId}|${mode}`;

    if (rest === 'cancelar' || rest === 'cancel') {
      if (pending.has(key)) {
        clearPending(key, true);
        return reply('Combinación cancelada.');
      }
      return reply('No tenías nada pendiente por combinar.');
    }

    const media = getAttachedMedia(message);
    if (!media) {
      const ejemplo = isVideoMode
        ? '1️⃣ Responde a una *imagen* con *#unir*\n2️⃣ Responde a un *audio o nota de voz* con *#unir*\n_(También funciona al revés: audio primero y luego imagen)_'
        : '1️⃣ Responde a una *imagen o sticker* con *#sa*\n2️⃣ Responde a un *audio o nota de voz* con *#sa*\n_(También funciona al revés: audio primero y luego imagen)_';
      return reply(`Para combinar imagen + audio:\n${ejemplo}`);
    }

    await sendReaction(sock, message, '⏳');

    try {
      const buf = await downloadMediaMessage(media.target, 'buffer', {});
      if (buf.length > 25 * 1024 * 1024) {
        await sendReaction(sock, message, '❌');
        return reply('El archivo pesa más de 25MB.');
      }

      const ext = media.kind === 'image' ? (media.isSticker ? '.webp' : '.jpg') : '.ogg';
      const savedPath = filepathTemp(`cmb_${media.kind}`, ext);
      await fsp.writeFile(savedPath, buf);

      let entry = pending.get(key);
      if (!entry) {
        entry = { imagePath: null, isSticker: false, audioPath: null, timer: null };
        pending.set(key, entry);
      } else {
        clearTimeout(entry.timer);
      }

      if (media.kind === 'image') {
        if (entry.imagePath) await fsp.unlink(entry.imagePath).catch(() => {});
        entry.imagePath = savedPath;
        entry.isSticker = media.isSticker;
      } else {
        if (entry.audioPath) await fsp.unlink(entry.audioPath).catch(() => {});
        entry.audioPath = savedPath;
      }

      // Si todavía falta la otra mitad, guardar temporalmente y avisar
      if (!entry.imagePath || !entry.audioPath) {
        entry.timer = setTimeout(() => clearPending(key, true), PENDING_TTL_MS);
        entry.timer.unref?.();
        await sendReaction(sock, message, '👍');
        if (entry.imagePath) {
          return reply(`📸 Imagen guardada. Ahora responde a un *audio o nota de voz* con *${cmd}* para crear el ${isVideoMode ? 'video' : 'sticker con sonido'}.`);
        }
        return reply(`🎵 Audio guardado. Ahora manda o responde a una *imagen* con *${cmd}* para crear el ${isVideoMode ? 'video' : 'sticker con sonido'}.`);
      }

      // Ya tenemos ambos: sacar de pendientes y combinar
      const { imagePath, isSticker, audioPath } = entry;
      clearPending(key, false);

      let outVideo = null;
      try {
        if (isVideoMode) {
          outVideo = await buildVideoFromImageAndAudio(imagePath, audioPath);
          await sock.sendMessage(
            chat,
            { video: { url: outVideo }, mimetype: 'video/mp4', caption: '*Sida* 🎬' },
            { quoted: message },
          );
        } else {
          const creatorName = message.pushName || senderId.split('@')[0];
          const [sticker, sound] = await Promise.all([
            buildStickerWebp(imagePath, isSticker, creatorName),
            buildOpusAudio(audioPath),
          ]);
          await sendSoundSticker(sock, chat, { sticker, ...sound }, { quoted: message });
        }
        await sendReaction(sock, message, '✅');
      } finally {
        await Promise.all([imagePath, audioPath, outVideo].filter(Boolean).map((p) => fsp.unlink(p).catch(() => {})));
      }
    } catch (err) {
      logger.error(`Error en ${cmd}: ${err.message}`);
      await sendReaction(sock, message, '❌');
      await reply('No pude combinar la imagen y el audio. Asegúrate de que el audio sea válido.');
    }
  },
};
