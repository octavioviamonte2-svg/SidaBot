'use strict';

// Efectos de audio y notas de voz con ffmpeg (responde a un audio o nota de voz)
// Comandos: #ardilla, #grave, #robot, #earrape, #reversa, #lento, #rapido

const fsp = require('fs/promises');
const { downloadMediaMessage } = require('../utils/baileys');
const { sendReaction, unwrapMessage, filepathTemp } = require('../utils/common');
const { resolveFfmpegPath } = require('../utils/ffmpegBin');
const { execFfmpeg } = require('../utils/ffmpegQueue');
const logger = require('../utils/logger');

const EFFECTS = {
  '#ardilla': { filter: 'asetrate=48000*1.45,aresample=48000,atempo=0.95', label: 'Ardilla' },
  '#grave':   { filter: 'asetrate=48000*0.68,aresample=48000,atempo=1.05', label: 'Voz grave' },
  '#robot':   { filter: 'afftfilt=real=\'hypot(re,im)*sin(0)\':imag=\'hypot(re,im)*cos(0)\':win_size=512:overlap=0.75,aresample=48000', label: 'Robot' },
  '#earrape': { filter: 'equalizer=f=60:width_type=h:width=50:g=22,volume=14dB,acompressor=threshold=-6dB:ratio=12,alimiter=limit=0.95', label: 'Earrape' },
  '#reversa': { filter: 'areverse', label: 'Al revés' },
  '#lento':   { filter: 'asetrate=48000*0.85,aresample=48000,aecho=0.8:0.88:60:0.4', label: 'Slowed + Reverb' },
  '#rapido':  { filter: 'atempo=1.5', label: 'Rápido x1.5' },
};

function getAudioTarget(message) {
  const own = unwrapMessage(message.message);
  if (own?.audioMessage) return { target: message, ptt: !!own.audioMessage.ptt };
  for (const v of Object.values(own || {})) {
    const ctx = v?.contextInfo;
    const quoted = unwrapMessage(ctx?.quotedMessage);
    if (quoted?.audioMessage) {
      return {
        ptt: !!quoted.audioMessage.ptt,
        target: {
          key: {
            remoteJid: message.key.remoteJid,
            id: ctx.stanzaId,
            fromMe: false,
            participant: ctx.participant,
          },
          message: quoted,
        },
      };
    }
  }
  return null;
}

function applyAudioFilter(inputPath, outputPath, filter) {
  return new Promise((resolve, reject) => {
    const args = [
      '-hide_banner', '-y', '-i', inputPath,
      '-vn', '-af', filter,
      '-c:a', 'libopus', '-b:a', '64k', '-ar', '48000', '-ac', '1',
      outputPath,
    ];
    execFfmpeg(resolveFfmpegPath(), args, { timeout: 60 * 1000 }, (err, _so, stderr) => {
      if (err) return reject(new Error(String(stderr || err.message).slice(-250)));
      resolve();
    });
  });
}

module.exports = {
  command: '#ardilla',
  aliases: Object.keys(EFFECTS).filter((k) => k !== '#ardilla'),
  handler: async (message, sock, reply, _isGroup, body) => {
    const cmd = String(body || '').split(/\s+/, 1)[0].toLowerCase();
    const effect = EFFECTS[cmd];
    if (!effect) return;

    const found = getAudioTarget(message);
    if (!found) {
      return reply(`Responde a un audio o nota de voz con *${cmd}*.`);
    }

    await sendReaction(sock, message, '⏳');
    const inPath = filepathTemp('fx_in', '.ogg');
    const outPath = filepathTemp('fx_out', '.ogg');
    try {
      const buf = await downloadMediaMessage(found.target, 'buffer', {});
      if (buf.length > 20 * 1024 * 1024) {
        await sendReaction(sock, message, '❌');
        return reply('Ese audio pesa más de 20MB.');
      }
      await fsp.writeFile(inPath, buf);
      await applyAudioFilter(inPath, outPath, effect.filter);
      await sock.sendMessage(
        message.key.remoteJid,
        { audio: { url: outPath }, mimetype: 'audio/ogg; codecs=opus', ptt: found.ptt },
        { quoted: message },
      );
      await sendReaction(sock, message, '✅');
    } catch (err) {
      logger.error(`Error en ${cmd}: ${err.message}`);
      await sendReaction(sock, message, '❌');
      await reply('No pude aplicar el efecto a ese audio.');
    } finally {
      await Promise.all([inPath, outPath].map((p) => fsp.unlink(p).catch(() => {})));
    }
  },
};
