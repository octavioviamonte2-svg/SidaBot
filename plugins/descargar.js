'use strict';

// Descargador universal para Sida Bot:
//   #dl <link>           -> video, imagen o fotos de TikTok de cualquier sitio público
//   #dl audio <link>     -> solo audio en mp3 (también #mp3 <link> / #audio <link>)
//   #play <canción>      -> busca y descarga el audio en mp3 desde YouTube
//   #play video <nombre> -> busca y descarga el video desde YouTube

const fsp = require('fs/promises');
const path = require('path');
const { sendReaction } = require('../utils/common');
const {
  URL_RE, MAX_VIDEO_MB, downloadUniversal, downloadSearch,
} = require('../utils/universalMedia');
const logger = require('../utils/logger');

const MAX_CONCURRENT = 3;
let running = 0;
const waiting = [];

async function withSlot(fn) {
  if (running >= MAX_CONCURRENT) await new Promise((r) => waiting.push(r));
  running++;
  try {
    return await fn();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

async function cleanupResult(res) {
  if (!res) return;
  const files = [res.file, res.audioFile, ...(res.files || [])].filter(Boolean);
  await Promise.all(files.map((f) => fsp.unlink(f).catch(() => {})));
}

async function sendMediaResult(sock, chat, message, res) {
  const caption = res.title ? `*Sida* 🎬\n${res.title}` : '*Sida* 🎬';

  if (res.kind === 'audio') {
    await sock.sendMessage(
      chat,
      { audio: { url: res.file }, mimetype: 'audio/mpeg', fileName: `${res.title || 'Sida_audio'}.mp3` },
      { quoted: message },
    );
    return;
  }

  if (res.kind === 'image') {
    await sock.sendMessage(chat, { image: { url: res.file }, caption }, { quoted: message });
    return;
  }

  if (res.kind === 'gallery') {
    const extra = res.totalImages > res.files.length
      ? `\n_(Mostrando ${res.files.length} de ${res.totalImages} fotos)_`
      : '';
    for (let i = 0; i < res.files.length; i++) {
      await sock.sendMessage(
        chat,
        {
          image: { url: res.files[i] },
          caption: i === 0 ? `${caption}${extra}` : undefined,
        },
        { quoted: i === 0 ? message : undefined },
      );
    }
    if (res.audioFile) {
      const aExt = path.extname(res.audioFile).slice(1).toLowerCase();
      await sock.sendMessage(
        chat,
        { audio: { url: res.audioFile }, mimetype: aExt === 'm4a' ? 'audio/mp4' : 'audio/mpeg' },
        { quoted: message },
      );
    }
    return;
  }

  // Video
  const size = (await fsp.stat(res.file)).size;
  const mb = size / (1024 * 1024);
  const ext = path.extname(res.file).slice(1).toLowerCase() || 'mp4';

  if (mb <= MAX_VIDEO_MB && ext === 'mp4') {
    await sock.sendMessage(chat, { video: { url: res.file }, mimetype: 'video/mp4', caption }, { quoted: message });
  } else {
    await sock.sendMessage(chat, {
      document: { url: res.file },
      mimetype: ext === 'mp4' ? 'video/mp4' : 'application/octet-stream',
      fileName: `${(res.title || 'Sida_video').replace(/[\\/:*?"<>|]/g, '').slice(0, 60)}.${ext}`,
      caption,
    }, { quoted: message });
  }
}

module.exports = {
  command: '#dl',
  aliases: ['#descargar', '#video', '#mp3', '#audio', '#play', '#musica'],
  handler: async (message, sock, reply, isGroup, body) => {
    const chat = message.key.remoteJid;
    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const rest = text.slice(cmd.length).trim();

    const isPlay = cmd === '#play' || cmd === '#musica';
    const link = text.match(URL_RE)?.[0] || null;

    if (isPlay) {
      if (!rest) {
        return reply('Escribe el nombre de la canción o video.\nEjemplos:\n*#play bad bunny moscow mule* (audio)\n*#play video gato bailando* (video)');
      }
      const wantsVideo = /^video\s+/i.test(rest);
      const query = wantsVideo ? rest.replace(/^video\s+/i, '').trim() : rest;
      await sendReaction(sock, message, '⏳');
      let res = null;
      try {
        res = await withSlot(() => downloadSearch(query, { audioOnly: !wantsVideo }));
        await sendMediaResult(sock, chat, message, res);
        await sendReaction(sock, message, '✅');
      } catch (err) {
        logger.error(`Error en ${cmd}: ${err.message}`);
        await sendReaction(sock, message, '❌');
        await reply(err.userMsg || 'No pude encontrar o bajar eso.');
      } finally {
        await cleanupResult(res);
      }
      return;
    }

    const audioOnly = cmd === '#mp3' || cmd === '#audio'
      || /(^|\s)(audio|mp3)(\s|$)/i.test(rest.replace(URL_RE, ' '));

    if (!link) {
      return reply(
        'Manda el comando con un link.\n' +
        '• *#dl https://...* (video, foto o carrusel de TikTok)\n' +
        '• *#mp3 https://...* (solo audio)\n' +
        '• *#play <nombre>* (buscar música en YouTube)',
      );
    }

    await sendReaction(sock, message, '⏳');
    let res = null;
    try {
      res = await withSlot(() => downloadUniversal(link, { audioOnly }));
      await sendMediaResult(sock, chat, message, res);
      await sendReaction(sock, message, '✅');
    } catch (err) {
      logger.error(`Error en ${cmd}: ${err.message}`);
      await sendReaction(sock, message, '❌');
      await reply(err.userMsg || 'No pude bajar ese link.');
    } finally {
      await cleanupResult(res);
    }
  },
};
