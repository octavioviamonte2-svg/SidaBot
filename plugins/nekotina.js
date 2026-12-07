'use strict';

// Reacciones con GIFs anime estilo Nekotina (Discord -> WhatsApp gifPlayback)
// Funciona mencionando con @persona o respondiendo al mensaje de alguien.

const fsp = require('fs/promises');
const { sendReaction, filepathTemp } = require('../utils/common');
const { resolveFfmpegPath } = require('../utils/ffmpegBin');
const { execFfmpeg } = require('../utils/ffmpegQueue');
const logger = require('../utils/logger');

const ACTIONS = {
  '#kiss':      { api: 'kiss',     target: true,  text: (a, b) => `💋 ${a} le dio un beso a ${b}` },
  '#besar':     { api: 'kiss',     target: true,  text: (a, b) => `💋 ${a} le dio un beso a ${b}` },
  '#hug':       { api: 'hug',      target: true,  text: (a, b) => `🫂 ${a} abrazó fuerte a ${b}` },
  '#abrazar':   { api: 'hug',      target: true,  text: (a, b) => `🫂 ${a} abrazó fuerte a ${b}` },
  '#slap':      { api: 'slap',     target: true,  text: (a, b) => `👋💥 ${a} le soltó tremenda bofetada a ${b}` },
  '#bofetada':  { api: 'slap',     target: true,  text: (a, b) => `👋💥 ${a} le soltó tremenda bofetada a ${b}` },
  '#cachetada': { api: 'slap',     target: true,  text: (a, b) => `👋💥 ${a} le metió una cachetada a ${b}` },
  '#pat':       { api: 'pat',      target: true,  text: (a, b) => `🥺 ${a} le dio palmaditas en la cabeza a ${b}` },
  '#acariciar': { api: 'pat',      target: true,  text: (a, b) => `🥺 ${a} acarició a ${b}` },
  '#kick':      { api: 'kick',     target: true,  text: (a, b) => `🦵💥 ${a} le metió una patada voladora a ${b}` },
  '#patear':    { api: 'kick',     target: true,  text: (a, b) => `🦵💥 ${a} pateó a ${b}` },
  '#punch':     { api: 'punch',    target: true,  text: (a, b) => `🥊💥 ${a} le metió un puñetazo a ${b}` },
  '#golpear':   { api: 'punch',    target: true,  text: (a, b) => `🥊💥 ${a} golpeó a ${b}` },
  '#bite':      { api: 'bite',     target: true,  text: (a, b) => `😬 ${a} mordió a ${b}` },
  '#morder':    { api: 'bite',     target: true,  text: (a, b) => `😬 ${a} mordió a ${b}` },
  '#poke':      { api: 'poke',     target: true,  text: (a, b) => `👉 ${a} está molestando a ${b}` },
  '#picar':     { api: 'poke',     target: true,  text: (a, b) => `👉 ${a} está picando a ${b}` },
  '#cuddle':    { api: 'cuddle',   target: true,  text: (a, b) => `🥰 ${a} se acurrucó con ${b}` },
  '#acurrucar': { api: 'cuddle',   target: true,  text: (a, b) => `🥰 ${a} se acurrucó con ${b}` },
  '#tickle':    { api: 'tickle',   target: true,  text: (a, b) => `😂 ${a} le hace cosquillas a ${b}` },
  '#cosquillas':{ api: 'tickle',   target: true,  text: (a, b) => `😂 ${a} le hace cosquillas a ${b}` },
  '#highfive':  { api: 'highfive', target: true,  text: (a, b) => `🙌 ${a} chocó los cinco con ${b}` },
  '#chocalas':  { api: 'highfive', target: true,  text: (a, b) => `🙌 ${a} chocó los cinco con ${b}` },
  '#feed':      { api: 'feed',     target: true,  text: (a, b) => `🍰 ${a} le dio de comer a ${b}` },
  '#alimentar': { api: 'feed',     target: true,  text: (a, b) => `🍰 ${a} le dio de comer a ${b}` },
  '#baka':      { api: 'baka',     target: true,  text: (a, b) => `😤 ${a} le dijo BAKA a ${b}` },
  '#wink':      { api: 'wink',     target: false, text: (a, b) => (b ? `😉 ${a} le guiñó el ojo a ${b}` : `😉 ${a} guiñó el ojo`) },
  '#wave':      { api: 'wave',     target: false, text: (a, b) => (b ? `👋 ${a} saludó a ${b}` : `👋 ${a} está saludando`) },
  '#saludar':   { api: 'wave',     target: false, text: (a, b) => (b ? `👋 ${a} saludó a ${b}` : `👋 ${a} está saludando`) },
  '#dance':     { api: 'dance',    target: false, text: (a, b) => (b ? `💃 ${a} se puso a bailar con ${b}` : `💃 ${a} se puso a bailar`) },
  '#bailar':    { api: 'dance',    target: false, text: (a, b) => (b ? `💃 ${a} se puso a bailar con ${b}` : `💃 ${a} se puso a bailar`) },
  '#cry':       { api: 'cry',      target: false, text: (a) => `😭 ${a} se puso a llorar` },
  '#llorar':    { api: 'cry',      target: false, text: (a) => `😭 ${a} se puso a llorar` },
  '#blush':     { api: 'blush',    target: false, text: (a) => `😳 ${a} se sonrojó` },
  '#sonrojar':  { api: 'blush',    target: false, text: (a) => `😳 ${a} se sonrojó` },
  '#laugh':     { api: 'laugh',    target: false, text: (a) => `🤣 ${a} se está muriendo de risa` },
  '#reir':      { api: 'laugh',    target: false, text: (a) => `🤣 ${a} se está muriendo de risa` },
  '#happy':     { api: 'happy',    target: false, text: (a) => `✨ ${a} está súper feliz` },
  '#feliz':     { api: 'happy',    target: false, text: (a) => `✨ ${a} está súper feliz` },
};

function gifToMp4(gifPath, mp4Path) {
  return new Promise((resolve, reject) => {
    const args = [
      '-hide_banner', '-y', '-i', gifPath,
      '-movflags', '+faststart', '-pix_fmt', 'yuv420p',
      '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '26', '-an',
      mp4Path,
    ];
    execFfmpeg(resolveFfmpegPath(), args, { timeout: 25 * 1000 }, (err, _so, stderr) => {
      if (err) return reject(new Error(String(stderr || err.message).slice(-250)));
      resolve();
    });
  });
}

async function fetchActionGif(apiName) {
  const res = await fetch(`https://nekos.best/api/v2/${apiName}`, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`nekos.best HTTP ${res.status}`);
  const data = await res.json();
  const item = data?.results?.[0];
  if (!item?.url) throw new Error('sin URL de GIF');
  const gifRes = await fetch(item.url, { signal: AbortSignal.timeout(15000) });
  if (!gifRes.ok) throw new Error(`GIF HTTP ${gifRes.status}`);
  return { buf: Buffer.from(await gifRes.arrayBuffer()), anime: item.anime_name || '' };
}

function getParticipants(message, rest) {
  const chat = message.key.remoteJid;
  const senderJid = message.key.participant || chat;
  const senderLabel = message.pushName ? `*${message.pushName}*` : `@${senderJid.split('@')[0]}`;
  const mentions = [senderJid];

  const ctx = message.message?.extendedTextMessage?.contextInfo;
  const mentioned = ctx?.mentionedJid || [];
  let targetLabel = null;

  if (mentioned.length) {
    targetLabel = `@${mentioned[0].split('@')[0]}`;
    mentions.push(mentioned[0]);
  } else if (ctx?.participant) {
    targetLabel = `@${ctx.participant.split('@')[0]}`;
    mentions.push(ctx.participant);
  } else if (rest) {
    targetLabel = `*${rest}*`;
  }

  return { senderLabel, targetLabel, mentions };
}

module.exports = {
  command: '#kiss',
  aliases: Object.keys(ACTIONS).filter((k) => k !== '#kiss'),
  fetchActionGif,
  gifToMp4,
  handler: async (message, sock, reply, _isGroup, body) => {
    const chat = message.key.remoteJid;
    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const rest = text.slice(cmd.length).trim();
    const action = ACTIONS[cmd];
    if (!action) return;

    const { senderLabel, targetLabel, mentions } = getParticipants(message, rest);
    if (action.target && !targetLabel) {
      return reply(`Menciona a alguien o responde a su mensaje. Ejemplo: *${cmd} @persona*`);
    }

    await sendReaction(sock, message, '⏳');
    const gifPath = filepathTemp('neko', '.gif');
    const mp4Path = filepathTemp('neko', '.mp4');
    try {
      const { buf, anime } = await fetchActionGif(action.api);
      await fsp.writeFile(gifPath, buf);
      await gifToMp4(gifPath, mp4Path);

      const line = action.text(senderLabel, targetLabel);
      const caption = anime ? `${line}\n_${anime}_` : line;

      await sock.sendMessage(
        chat,
        { video: { url: mp4Path }, gifPlayback: true, mimetype: 'video/mp4', caption, mentions },
        { quoted: message },
      );
      await sendReaction(sock, message, '✅');
    } catch (err) {
      logger.error(`Error en ${cmd}: ${err.message}`);
      await sendReaction(sock, message, '❌');
      await reply('No pude cargar la reacción ahora mismo. Intenta otra vez.');
    } finally {
      await Promise.all([gifPath, mp4Path].map((p) => fsp.unlink(p).catch(() => {})));
    }
  },
};
