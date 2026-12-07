'use strict';

// Memes de verdad, clips de streamers/TikTok, plantillas sin texto y editor de imágenes:
//   #momo / #shitpost [anime|gaming|en] -> memes más votados (nunca bodrios ni repetidos)
//   #clip / #streamer [nombre]          -> clips cortos virales de streamers (5-45 s)
//   #videomeme / #tiktokmeme [tema]     -> videomemes / shitpost cortos estilo TikTok
//   #plantilla / #reaccion [tema]       -> imágenes de memes SIN TEXTO (Calamardo, reacciones, templates)
//   #meme arriba | abajo | #wasted | #cuadro | #deepfry | #gigachad | #rojo | #sepia | #borroso | #cabeza | #invertir | #bn | #espejo | #pixel

const fsp = require('fs/promises');
const { existsSync } = require('fs');
const { execFile } = require('child_process');
const path = require('path');
const { downloadMediaMessage } = require('../utils/baileys');
const { sendReaction, unwrapMessage, filepathTemp } = require('../utils/common');
const { resolveFfmpegPath } = require('../utils/ffmpegBin');
const { execFfmpeg } = require('../utils/ffmpegQueue');
const { downloadUniversal } = require('../utils/universalMedia');
const logger = require('../utils/logger');

const FONT_FILE = [
  'C:/Windows/Fonts/impact.ttf',
  'C:/Windows/Fonts/arialbd.ttf',
  '/data/data/com.termux/files/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
].find((f) => existsSync(f)) || null;

const SUB_POOLS = {
  es: ['MAAU', 'BeelcitosMemes', 'LMDShow', 'dankgentina', 'DylanteroYT', 'yo_elvr'],
  shitpost: ['shitposting', 'MAAU', 'okbuddyretard', 'dankmemes', 'dankgentina'],
  en: ['dankmemes', 'shitposting', 'memes', 'okbuddyretard', 'cursedcomments'],
  anime: ['Animemes', 'goodanimemes', 'BeelcitosMemes'],
  gaming: ['MinecraftMemes', 'pcmasterrace', 'gamingmemes'],
};

const STREAMER_QUERIES = [
  'elxokas clip gracioso', 'illojuan clip gracioso', 'ibai clip gracioso',
  'rubius clip gracioso', 'spreen clip gracioso', 'elmariana clip gracioso',
  'ishowspeed funny clip', 'davooxeneize clip gracioso', 'westcol clip gracioso',
  'auronplay clip gracioso', 'kaicenat funny clip', 'djmariio clip gracioso',
  'coscu clip gracioso', 'juansguarnizo clip gracioso',
];

const VIDEOMEME_QUERIES = [
  'shitpost español meme', 'memes random tiktok español', 'videos graciosos cortos shitpost',
  'memes de gatos graciosos', 'clips random graciosos español', 'humor absurdo shitpost',
  'memes virales tiktok', 'momentos random de internet',
];

const seenMemes = new Set();
const seenClips = new Set();
const seenTemplates = new Set();
const MAX_SEEN = 250;
let imgflipCache = null;

function ytDlpPath() {
  if (process.env.YTDLP_PATH) return process.env.YTDLP_PATH;
  const local = path.join(__dirname, '..', 'bin', 'yt-dlp');
  return existsSync(local) ? local : 'yt-dlp';
}

const escapeFilter = (s) => s.replace(/[\\':[\],;]/g, (c) => `\\${c}`);

function wrap(text, maxChars = 18) {
  const lines = [];
  let cur = '';
  for (const w of text.toUpperCase().split(/\s+/)) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxChars) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w.slice(0, maxChars);
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3).join('\n');
}

function getImageTarget(message) {
  const own = unwrapMessage(message.message);
  if (own?.imageMessage) return message;
  for (const v of Object.values(own || {})) {
    const ctx = v?.contextInfo;
    const quoted = unwrapMessage(ctx?.quotedMessage);
    if (quoted?.imageMessage) {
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

const IMAGE_FILTERS = {
  '#deepfry': 'eq=contrast=2.2:saturation=3.5:brightness=0.05,unsharp=5:5:3.0:5:5:0.0,noise=alls=25:allf=t',
  '#gigachad': 'hue=s=0,eq=contrast=1.65:brightness=-0.05,unsharp=5:5:2.0:5:5:0.0',
  '#rojo': 'colorchannelmixer=rr=1.8:gg=0.45:bb=0.45,eq=contrast=1.35:saturation=1.8,noise=alls=18:allf=t',
  '#sepia': 'colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131',
  '#borroso': 'gblur=sigma=14',
  '#blur': 'gblur=sigma=14',
  '#cabeza': 'vflip',
  '#alreves': 'vflip',
  '#invertir': 'negate',
  '#bn': 'hue=s=0,eq=contrast=1.25',
  '#espejo': 'hflip',
  '#pixel': 'scale=iw/12:ih/12:flags=neighbor,scale=iw*12:ih*12:flags=neighbor',
};

function buildMemeFilter(top, bottom) {
  const fontPart = FONT_FILE ? `fontfile='${escapeFilter(FONT_FILE)}':` : '';
  const parts = ["scale='min(1080,iw)':-2"];
  const common = `${fontPart}expansion=none:fontcolor=white:bordercolor=black:borderw=4:fontsize=h/11:x=(w-text_w)/2`;
  if (top) {
    const t = escapeFilter(wrap(top.replace(/'/g, '’')));
    parts.push(`drawtext=${common}:text='${t}':y=h*0.04`);
  }
  if (bottom) {
    const b = escapeFilter(wrap(bottom.replace(/'/g, '’')));
    parts.push(`drawtext=${common}:text='${b}':y=h-text_h-h*0.04`);
  }
  return parts.join(',');
}

function buildWastedFilter() {
  const fontPart = FONT_FILE ? `fontfile='${escapeFilter(FONT_FILE)}':` : '';
  return [
    "scale='min(1080,iw)':-2",
    'hue=s=0,eq=contrast=1.15:brightness=-0.06',
    'drawbox=x=0:y=ih*0.36:w=iw:h=ih*0.28:color=black@0.65:t=fill',
    `drawtext=${fontPart}text='WASTED':fontcolor=#E53935:bordercolor=black:borderw=5:fontsize=w/6:x=(w-text_w)/2:y=(h-text_h)/2`,
  ].join(',');
}

function buildCuadroFilter(caption) {
  const fontPart = FONT_FILE ? `fontfile='${escapeFilter(FONT_FILE)}':` : '';
  const safe = escapeFilter(wrap(caption.replace(/'/g, '’'), 22));
  return [
    "scale='min(900,iw)':-2",
    'pad=iw+12:ih+12:6:6:color=white',
    'pad=iw+100:ih+220:50:40:color=black',
    `drawtext=${fontPart}expansion=none:text='${safe}':fontcolor=white:fontsize=46:x=(w-text_w)/2:y=h-text_h-55`,
  ].join(',');
}

function runImageFilter(inPath, outPath, vf, quality = 3) {
  return new Promise((resolve, reject) => {
    const args = [
      '-hide_banner', '-y', '-i', inPath,
      '-vf', vf, '-frames:v', '1', '-q:v', String(quality),
      outPath,
    ];
    execFfmpeg(resolveFfmpegPath(), args, { timeout: 30 * 1000 }, (err, _so, stderr) => {
      if (err) return reject(new Error(String(stderr || err.message).slice(-250)));
      resolve();
    });
  });
}

async function fetchRandomMeme(category = 'es') {
  const basePool = SUB_POOLS[category] || SUB_POOLS.es;
  const shuffled = [...basePool].sort(() => Math.random() - 0.5);
  const minUps = category === 'es' ? 80 : 300;

  const batch = shuffled.slice(0, Math.min(3, shuffled.length));
  const results = await Promise.allSettled(
    batch.map(async (sub) => {
      const res = await fetch(`https://meme-api.com/gimme/${sub}/25`, {
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) return [];
      const data = await res.json();
      return (data?.memes || []).filter(
        (m) => m && !m.nsfw && !m.spoiler && m.url
          && /\.(jpg|jpeg|png|webp)$/i.test(m.url)
          && !seenMemes.has(m.url),
      );
    }),
  );

  let candidates = results
    .filter((r) => r.status === 'fulfilled')
    .flatMap((r) => r.value)
    .sort((a, b) => (b.ups || 0) - (a.ups || 0));

  const highRated = candidates.filter((m) => (m.ups || 0) >= minUps);
  if (highRated.length) candidates = highRated;

  const topPool = candidates.slice(0, 6).sort(() => Math.random() - 0.5);
  for (const chosen of topPool) {
    try {
      const imgRes = await fetch(chosen.url, { signal: AbortSignal.timeout(15000) });
      if (!imgRes.ok) continue;
      const buf = Buffer.from(await imgRes.arrayBuffer());
      if (buf.length < 2048 || buf.length > 15 * 1024 * 1024) continue;
      if (seenMemes.size >= MAX_SEEN) seenMemes.clear();
      seenMemes.add(chosen.url);
      return { buf, title: chosen.title || '', sub: chosen.subreddit || '', ups: chosen.ups || 0 };
    } catch {}
  }
  return null;
}

/** Imágenes limpias de memes SIN TEXTO (Imgflip Top 100 + r/MemeTemplatesOfficial + r/reactionpics). */
async function fetchCleanTemplate(query = '') {
  const q = query.trim().toLowerCase();

  // Cargar caché de Imgflip (Top 100 plantillas clásicas sin texto)
  if (!imgflipCache) {
    try {
      const res = await fetch('https://api.imgflip.com/get_memes', { signal: AbortSignal.timeout(10000) });
      const data = await res.json();
      if (data?.success && Array.isArray(data?.data?.memes)) {
        imgflipCache = data.data.memes;
      }
    } catch {}
  }

  // Si pidió algo específico (ej. #plantilla drake o #plantilla spongebob), buscar en Imgflip
  if (q && imgflipCache) {
    const matches = imgflipCache.filter((m) => m.name.toLowerCase().includes(q));
    if (matches.length) {
      const chosen = matches[Math.floor(Math.random() * matches.length)];
      const imgRes = await fetch(chosen.url, { signal: AbortSignal.timeout(15000) });
      if (imgRes.ok) {
        return { buf: Buffer.from(await imgRes.arrayBuffer()), name: chosen.name };
      }
    }
  }

  // Mezclar 50% Imgflip (plantillas clásicas sin texto) y 50% Reddit (reactionpics / MemeTemplatesOfficial)
  const useReddit = !imgflipCache || Math.random() < 0.55;
  if (useReddit) {
    const subs = ['reactionpics', 'MemeTemplatesOfficial'];
    const sub = subs[Math.floor(Math.random() * subs.length)];
    try {
      const res = await fetch(`https://meme-api.com/gimme/${sub}/25`, { signal: AbortSignal.timeout(10000) });
      if (res.ok) {
        const data = await res.json();
        const list = (data?.memes || [])
          .filter((m) => m && !m.nsfw && !m.spoiler && /\.(jpg|jpeg|png|webp)$/i.test(m.url) && !seenTemplates.has(m.url))
          .sort((a, b) => (b.ups || 0) - (a.ups || 0))
          .slice(0, 8)
          .sort(() => Math.random() - 0.5);
        for (const item of list) {
          const imgRes = await fetch(item.url, { signal: AbortSignal.timeout(15000) });
          if (!imgRes.ok) continue;
          const buf = Buffer.from(await imgRes.arrayBuffer());
          if (buf.length < 2048 || buf.length > 12 * 1024 * 1024) continue;
          if (seenTemplates.size >= MAX_SEEN) seenTemplates.clear();
          seenTemplates.add(item.url);
          return { buf, name: item.title || 'Plantilla' };
        }
      }
    } catch {}
  }

  // Fallback / Imgflip Top 100 sin texto
  if (imgflipCache && imgflipCache.length) {
    const unseen = imgflipCache.filter((m) => !seenTemplates.has(m.url));
    const pool = unseen.length ? unseen : imgflipCache;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const imgRes = await fetch(chosen.url, { signal: AbortSignal.timeout(15000) });
    if (imgRes.ok) {
      if (seenTemplates.size >= MAX_SEEN) seenTemplates.clear();
      seenTemplates.add(chosen.url);
      return { buf: Buffer.from(await imgRes.arrayBuffer()), name: chosen.name };
    }
  }
  return null;
}

/** Busca clips cortos (4-45 s) de streamers o videomemes estilo TikTok en YouTube Shorts. */
function searchShortClipUrl(query) {
  return new Promise((resolve, reject) => {
    const args = [
      '--flat-playlist', '--no-warnings',
      '--print', '%(id)s|%(duration)s|%(title)s',
      `ytsearch15:${query} #shorts`,
    ];
    execFile(ytDlpPath(), args, { timeout: 25 * 1000, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
      if (err) return reject(err);
      const items = String(stdout || '')
        .trim()
        .split(/\r?\n/)
        .map((line) => {
          const [id, dur, ...rest] = line.split('|');
          return { id: id?.trim(), dur: Number(dur), title: rest.join('|').trim() };
        })
        .filter((x) => x.id && x.id.length === 11 && Number.isFinite(x.dur) && x.dur >= 4 && x.dur <= 45 && !seenClips.has(x.id));
      if (!items.length) return resolve(null);
      const chosen = items[Math.floor(Math.random() * Math.min(6, items.length))];
      if (seenClips.size >= MAX_SEEN) seenClips.clear();
      seenClips.add(chosen.id);
      resolve({ url: `https://www.youtube.com/shorts/${chosen.id}`, title: chosen.title });
    });
  });
}

module.exports = {
  command: '#meme',
  aliases: [
    '#memerandom', '#rmeme', '#momo', '#momazo', '#shitpost',
    '#clip', '#streamer', '#videomeme', '#tiktokmeme',
    '#plantilla', '#template', '#reaccion', '#sinletra',
    '#wasted', '#cuadro', '#demotivational',
    '#deepfry', '#gigachad', '#rojo', '#sepia', '#borroso', '#blur',
    '#cabeza', '#alreves', '#invertir', '#bn', '#espejo', '#pixel',
  ],
  fetchCleanTemplate,
  searchShortClipUrl,
  handler: async (message, sock, reply, _isGroup, body) => {
    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const rest = text.slice(cmd.length).trim();

    if (cmd === '#memerandom' || cmd === '#rmeme' || cmd === '#momo' || cmd === '#momazo' || cmd === '#shitpost') {
      let category = 'es';
      if (cmd === '#shitpost' || /^shit(post)?$/i.test(rest)) category = 'shitpost';
      else if (/^en(g|glish)?$/i.test(rest)) category = 'en';
      else if (/^anime$/i.test(rest)) category = 'anime';
      else if (/^gam(ing|er|es)?$/i.test(rest)) category = 'gaming';

      await sendReaction(sock, message, '⏳');
      const meme = await fetchRandomMeme(category);
      if (!meme) {
        await sendReaction(sock, message, '❌');
        return reply('No pude bajar un meme bueno ahora mismo. Intenta otra vez en unos segundos.');
      }
      await sock.sendMessage(
        message.key.remoteJid,
        { image: meme.buf, caption: `😂 *${meme.title}*\n⬆️ ${meme.ups} • _r/${meme.sub}_` },
        { quoted: message },
      );
      return sendReaction(sock, message, '✅');
    }

    if (cmd === '#plantilla' || cmd === '#template' || cmd === '#reaccion' || cmd === '#sinletra') {
      await sendReaction(sock, message, '⏳');
      const tpl = await fetchCleanTemplate(rest);
      if (!tpl) {
        await sendReaction(sock, message, '❌');
        return reply('No pude conseguir una plantilla ahora mismo. Prueba otra vez.');
      }
      await sock.sendMessage(
        message.key.remoteJid,
        { image: tpl.buf, caption: `🖼️ *${tpl.name}*\n_Responde con #s (sticker) o #meme arriba | abajo_` },
        { quoted: message },
      );
      return sendReaction(sock, message, '✅');
    }

    if (cmd === '#clip' || cmd === '#streamer' || cmd === '#videomeme' || cmd === '#tiktokmeme') {
      const isStreamer = cmd === '#clip' || cmd === '#streamer';
      const baseQuery = rest
        ? (isStreamer ? `${rest} clip gracioso` : `${rest} meme shitpost`)
        : (isStreamer
            ? STREAMER_QUERIES[Math.floor(Math.random() * STREAMER_QUERIES.length)]
            : VIDEOMEME_QUERIES[Math.floor(Math.random() * VIDEOMEME_QUERIES.length)]);

      await sendReaction(sock, message, '⏳');
      let res = null;
      try {
        const found = await searchShortClipUrl(baseQuery);
        if (!found) {
          await sendReaction(sock, message, '❌');
          return reply('No encontré un clip corto para esa búsqueda. Prueba otro nombre.');
        }
        res = await downloadUniversal(found.url, { audioOnly: false });
        await sock.sendMessage(
          message.key.remoteJid,
          { video: { url: res.file }, mimetype: 'video/mp4', caption: `🎬 *${found.title || 'Clip Sida Bot'}*` },
          { quoted: message },
        );
        return sendReaction(sock, message, '✅');
      } catch (err) {
        logger.error(`Error en ${cmd}: ${err.message}`);
        await sendReaction(sock, message, '❌');
        return reply('No pude bajar ese clip ahora mismo. Intenta otra vez.');
      } finally {
        if (res?.file) await fsp.unlink(res.file).catch(() => {});
      }
    }

    const target = getImageTarget(message);
    if (!target) {
      if (cmd === '#meme') return reply('Manda o responde a una imagen con *#meme texto arriba | texto abajo*.');
      if (cmd === '#cuadro' || cmd === '#demotivational') return reply('Manda o responde a una imagen con *#cuadro tu texto aquí*.');
      return reply(`Manda o responde a una imagen con *${cmd}*.`);
    }

    let vf;
    let q = 3;
    if (cmd === '#meme') {
      if (!rest) return reply('Escribe el texto del meme. Ejemplo: *#meme cuando pagan | y ya debes todo*');
      const [top, bottom] = rest.split('|').map((s) => s.trim());
      vf = buildMemeFilter(top, bottom);
    } else if (cmd === '#wasted') {
      vf = buildWastedFilter();
    } else if (cmd === '#cuadro' || cmd === '#demotivational') {
      if (!rest) return reply('Escribe el texto para el cuadro. Ejemplo: *#cuadro Cuando te dejan en visto*');
      vf = buildCuadroFilter(rest);
    } else {
      vf = IMAGE_FILTERS[cmd];
      if (cmd === '#deepfry') q = 22;
    }

    await sendReaction(sock, message, '⏳');
    const inPath = filepathTemp('img_in', '.jpg');
    const outPath = filepathTemp('img_out', '.jpg');
    try {
      const buf = await downloadMediaMessage(target, 'buffer', {});
      await fsp.writeFile(inPath, buf);
      await runImageFilter(inPath, outPath, vf, q);
      await sock.sendMessage(
        message.key.remoteJid,
        { image: { url: outPath }, caption: '*Sida* 🖼️' },
        { quoted: message },
      );
      await sendReaction(sock, message, '✅');
    } catch (err) {
      logger.error(`Error en ${cmd}: ${err.message}`);
      await sendReaction(sock, message, '❌');
      await reply('No pude editar esa imagen.');
    } finally {
      await Promise.all([inPath, outPath].map((p) => fsp.unlink(p).catch(() => {})));
    }
  },
};
