'use strict';

// #ttp <texto> -> Sticker de texto estilizado (paquete: Sida, autor: nombre del usuario)

const fsp = require('fs/promises');
const { existsSync } = require('fs');
const { sendReaction, filepathTemp } = require('../utils/common');
const { resolveFfmpegPath } = require('../utils/ffmpegBin');
const { execFfmpeg } = require('../utils/ffmpegQueue');
const { addExifMetadata } = require('./stickers');
const logger = require('../utils/logger');

const FONT_FILE = [
  'C:/Windows/Fonts/arialbd.ttf',
  'C:/Windows/Fonts/impact.ttf',
  '/data/data/com.termux/files/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
].find((f) => existsSync(f)) || null;

const escapeFilter = (s) => s.replace(/[\\':[\]]/g, (c) => `\\${c}`);

function wrapLines(text, maxChars) {
  const lines = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxChars) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w.slice(0, maxChars);
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 6);
}

function makeTextSticker(text) {
  return new Promise((resolve, reject) => {
    const out = filepathTemp('ttp', '.webp');
    const len = text.length;
    const fontSize = len <= 12 ? 96 : len <= 28 ? 72 : len <= 60 ? 54 : 42;
    const maxChars = len <= 12 ? 8 : len <= 28 ? 11 : len <= 60 ? 15 : 18;
    const lines = wrapLines(text.replace(/'/g, '’'), maxChars);
    const escaped = lines.map(escapeFilter).join('\n');
    const fontPart = FONT_FILE ? `fontfile='${escapeFilter(FONT_FILE)}':` : '';
    const vf = `format=rgba,drawtext=${fontPart}expansion=none:text='${escaped}':fontcolor=white:` +
      `fontsize=${fontSize}:bordercolor=black:borderw=6:line_spacing=8:x=(w-text_w)/2:y=(h-text_h)/2`;

    const args = [
      '-hide_banner', '-y',
      '-f', 'lavfi', '-i', 'color=c=black@0.0:s=512x512:d=1',
      '-vf', vf,
      '-frames:v', '1',
      '-vcodec', 'libwebp', '-q:v', '80', '-compression_level', '4', '-pix_fmt', 'yuva420p',
      out,
    ];
    execFfmpeg(resolveFfmpegPath(), args, { timeout: 20000 }, async (err, _so, stderr) => {
      if (err) {
        await fsp.unlink(out).catch(() => {});
        return reject(new Error(String(stderr || err.message).slice(-250)));
      }
      try {
        const buf = await fsp.readFile(out);
        resolve(buf);
      } catch (e) {
        reject(e);
      } finally {
        await fsp.unlink(out).catch(() => {});
      }
    });
  });
}

module.exports = {
  command: '#ttp',
  aliases: ['#texto', '#stext'],
  handler: async (message, sock, reply, isGroup, body) => {
    const text = String(body || '').replace(/^#\S+\s*/, '').trim();
    if (!text) return reply('Escribe el texto del sticker. Ejemplo: *#ttp Hola mundo*');
    if (text.length > 120) return reply('Máximo 120 caracteres para #ttp.');

    const jid = message.key.remoteJid;
    const senderId = (message.key.participant || jid).replace(/:\d+@/, '@');
    const creatorName = message.pushName || senderId.split('@')[0];

    await sendReaction(sock, message, '⏳');
    try {
      const raw = await makeTextSticker(text);
      const sticker = await addExifMetadata(raw, creatorName);
      await Promise.all([
        sock.sendMessage(jid, { sticker, secureMetaServiceLabel: true }, { quoted: message }),
        sendReaction(sock, message, '✅'),
      ]);
    } catch (err) {
      logger.error(`Error en #ttp: ${err.message}`);
      await sendReaction(sock, message, '❌');
      await reply('No pude crear el sticker de texto.');
    }
  },
};
