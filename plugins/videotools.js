'use strict';

// Utilidades de video con ffmpeg:
//   #toaudio / #tomp3      -> extrae el audio de un video en MP3
//   #gif                   -> convierte un video en GIF silencioso en bucle
//   #velocidad <0.5 - 3>   -> acelera o ralentiza un video con su audio
//   #voltear               -> reproduce un video al revés (hasta 15 s)

const fsp = require('fs/promises');
const { downloadMediaMessage } = require('../utils/baileys');
const { sendReaction, unwrapMessage, filepathTemp } = require('../utils/common');
const { resolveFfmpegPath } = require('../utils/ffmpegBin');
const { execFfmpeg } = require('../utils/ffmpegQueue');
const logger = require('../utils/logger');

function getVideoTarget(message) {
  const own = unwrapMessage(message.message);
  if (own?.videoMessage) return message;
  for (const v of Object.values(own || {})) {
    const ctx = v?.contextInfo;
    const quoted = unwrapMessage(ctx?.quotedMessage);
    if (quoted?.videoMessage) {
      return {
        key: {
          remoteJid: message.key.remoteJid,
          id: ctx.stanzaId,
          fromMe: false,
          participant: ctx.participant,
        },
        message: quoted,
      };
    }
  }
  return null;
}

function runFfmpegArgs(args, timeout = 90 * 1000) {
  return new Promise((resolve, reject) => {
    execFfmpeg(resolveFfmpegPath(), args, { timeout }, (err, _so, stderr) => {
      if (err) return reject(new Error(String(stderr || err.message).slice(-300)));
      resolve();
    });
  });
}

function buildAtempoChain(speed) {
  // atempo acepta 0.5..2.0; encadenamos si es > 2.0
  const parts = [];
  let s = speed;
  while (s > 2.0) { parts.push('atempo=2.0'); s /= 2.0; }
  while (s < 0.5) { parts.push('atempo=0.5'); s /= 0.5; }
  parts.push(`atempo=${s.toFixed(3)}`);
  return parts.join(',');
}

module.exports = {
  command: '#toaudio',
  aliases: ['#tomp3', '#extraeraudio', '#gif', '#velocidad', '#voltear'],
  handler: async (message, sock, reply, _isGroup, body) => {
    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const rest = text.slice(cmd.length).trim();

    const target = getVideoTarget(message);
    if (!target) {
      return reply(`Manda o responde a un video con *${cmd}*.`);
    }

    let speed = 2;
    if (cmd === '#velocidad') {
      const parsed = Number(rest.replace(',', '.').replace(/x$/i, ''));
      if (!Number.isFinite(parsed) || parsed < 0.25 || parsed > 4) {
        return reply('Indica una velocidad entre *0.25* y *4*. Ejemplo: *#velocidad 2* o *#velocidad 0.5*');
      }
      speed = parsed;
    }

    await sendReaction(sock, message, '⏳');
    const inPath = filepathTemp('vt_in', '.mp4');
    const isAudioOut = cmd === '#toaudio' || cmd === '#tomp3' || cmd === '#extraeraudio';
    const outPath = filepathTemp('vt_out', isAudioOut ? '.mp3' : '.mp4');

    try {
      const buf = await downloadMediaMessage(target, 'buffer', {});
      if (buf.length > 35 * 1024 * 1024) {
        await sendReaction(sock, message, '❌');
        return reply('Ese video pesa más de 35MB.');
      }
      await fsp.writeFile(inPath, buf);

      if (isAudioOut) {
        await runFfmpegArgs([
          '-hide_banner', '-y', '-i', inPath,
          '-vn', '-c:a', 'libmp3lame', '-q:a', '3',
          outPath,
        ]);
        await sock.sendMessage(
          message.key.remoteJid,
          { audio: { url: outPath }, mimetype: 'audio/mpeg', fileName: 'Sida_audio.mp3' },
          { quoted: message },
        );
      } else if (cmd === '#gif') {
        await runFfmpegArgs([
          '-hide_banner', '-y', '-t', '15', '-i', inPath,
          '-an', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26',
          '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
          outPath,
        ]);
        await sock.sendMessage(
          message.key.remoteJid,
          { video: { url: outPath }, gifPlayback: true, mimetype: 'video/mp4' },
          { quoted: message },
        );
      } else if (cmd === '#velocidad') {
        const pts = (1 / speed).toFixed(4);
        const atempo = buildAtempoChain(speed);
        try {
          await runFfmpegArgs([
            '-hide_banner', '-y', '-i', inPath,
            '-vf', `setpts=${pts}*PTS,scale=trunc(iw/2)*2:trunc(ih/2)*2`,
            '-af', atempo,
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24',
            '-c:a', 'aac', '-b:a', '128k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
            outPath,
          ]);
        } catch {
          // Si el video no tiene pista de audio, procesar solo video
          await runFfmpegArgs([
            '-hide_banner', '-y', '-i', inPath,
            '-an', '-vf', `setpts=${pts}*PTS,scale=trunc(iw/2)*2:trunc(ih/2)*2`,
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24',
            '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
            outPath,
          ]);
        }
        await sock.sendMessage(
          message.key.remoteJid,
          { video: { url: outPath }, mimetype: 'video/mp4', caption: `*Sida* ⚡ x${speed}` },
          { quoted: message },
        );
      } else if (cmd === '#voltear') {
        try {
          await runFfmpegArgs([
            '-hide_banner', '-y', '-t', '15', '-i', inPath,
            '-vf', 'reverse,scale=trunc(iw/2)*2:trunc(ih/2)*2',
            '-af', 'areverse',
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24',
            '-c:a', 'aac', '-b:a', '128k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
            outPath,
          ]);
        } catch {
          await runFfmpegArgs([
            '-hide_banner', '-y', '-t', '15', '-i', inPath,
            '-an', '-vf', 'reverse,scale=trunc(iw/2)*2:trunc(ih/2)*2',
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24',
            '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
            outPath,
          ]);
        }
        await sock.sendMessage(
          message.key.remoteJid,
          { video: { url: outPath }, mimetype: 'video/mp4', caption: '*Sida* ⏪' },
          { quoted: message },
        );
      }

      await sendReaction(sock, message, '✅');
    } catch (err) {
      logger.error(`Error en ${cmd}: ${err.message}`);
      await sendReaction(sock, message, '❌');
      await reply('No pude procesar ese video.');
    } finally {
      await Promise.all([inPath, outPath].map((p) => fsp.unlink(p).catch(() => {})));
    }
  },
};
