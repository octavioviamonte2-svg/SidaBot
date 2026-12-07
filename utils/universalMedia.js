'use strict';

// Descargador universal para Sida Bot:
// - Soporta ~1000+ sitios públicos vía yt-dlp (videos y audio)
// - Soporta fotos y carruseles (slideshows) de TikTok vía TikWM
// - Soporta imágenes y videos directos por URL (HEAD + fetch rápido)
// - Soporta búsqueda en YouTube (ytsearch1:) para #play
// - Protege contra SSRF bloqueando IPs privadas/locales

const { execFile } = require('child_process');
const { existsSync } = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const dns = require('dns').promises;
const net = require('net');
const { filepathTemp } = require('./common');
const { resolveFfmpegPath } = require('./ffmpegBin');
const { execFfmpeg } = require('./ffmpegQueue');

const URL_RE = /https?:\/\/[^\s<>"“”]+/i;
const MAX_VIDEO_MB = 60;
const MAX_FILE_MB = 100;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
const MAX_SECONDS = 20 * 60; // 20 minutos para #dl
const MAX_STICKER_SECONDS = 120;
const YT_STICKER_SECONDS = 13;
const MAX_GALLERY_IMAGES = 10;
const DOWNLOAD_TIMEOUT_MS = 4 * 60 * 1000;
const CROPDETECT_TIMEOUT_MS = 25 * 1000;
const BORDER_MIN_PX = 8;
const TOP_BIAS = 0.2;

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp']);
const TIKTOK_HOSTS = ['tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com', 'm.tiktok.com'];
const YOUTUBE_HOSTS = ['youtube.com', 'youtu.be', 'youtube-nocookie.com'];
const INSTAGRAM_HOSTS = ['instagram.com', 'instagr.am'];

const SITES_TEXT = 'cualquier sitio público (TikTok fotos/videos, YouTube, Instagram, Facebook, X, Pinterest, Reddit y más)';
const MISSING_MSG = 'Falta instalar yt-dlp. En Windows: winget install yt-dlp.yt-dlp';
const IG_MISSING_MSG = 'Falta instalar instaloader para algunos posts de Instagram (pip install instaloader).';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

let ytDlpMissing = false;
let instaloaderMissing = false;

function ytDlpPath() {
  if (process.env.YTDLP_PATH) return process.env.YTDLP_PATH;
  const local = path.join(__dirname, '..', 'bin', 'yt-dlp');
  return existsSync(local) ? local : 'yt-dlp';
}

function instaloaderPath() {
  if (process.env.INSTALOADER_PATH) return process.env.INSTALOADER_PATH;
  const local = path.join(__dirname, '..', 'bin', 'instaloader');
  return existsSync(local) ? local : 'instaloader';
}

execFile(ytDlpPath(), ['--version'], { timeout: 15000 }, (err) => {
  if (err?.code === 'ENOENT') ytDlpMissing = true;
});
execFile(instaloaderPath(), ['--version'], { timeout: 15000 }, (err) => {
  if (err?.code === 'ENOENT') instaloaderMissing = true;
});

function getToolsStatus() {
  return { ytDlp: !ytDlpMissing, instaloader: !instaloaderMissing };
}

function hostMatches(url, hosts) {
  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return false;
  }
  return hosts.some((d) => host === d || host.endsWith(`.${d}`));
}

const isTikTokLink = (url) => hostMatches(url, TIKTOK_HOSTS);
const isYouTubeLink = (url) => hostMatches(url, YOUTUBE_HOSTS);
const isInstagramLink = (url) => hostMatches(url, INSTAGRAM_HOSTS);

function missingToolMsg(url) {
  if (ytDlpMissing && !isTikTokLink(url)) return MISSING_MSG;
  return null;
}

function findLink(text) {
  const m = String(text || '').match(URL_RE);
  return m ? m[0] : null;
}

function parseLinkBody(text) {
  const noLink = String(text || '').replace(URL_RE, ' ');
  const full = /(^|\s)completo(\s|$)/i.test(noLink);
  const body = noLink.replace(/(^|\s)completo(?=\s|$)/gi, ' ').replace(/\s+/g, ' ').trim();
  return { body, full };
}

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
      || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
}

async function isPublicUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false;
  try {
    const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
    return addrs.length > 0 && addrs.every((a) => !isPrivateIp(a.address));
  } catch {
    return false;
  }
}

function ffmpegLocationArgs() {
  const bin = resolveFfmpegPath();
  return path.isAbsolute(bin) || bin.includes('/') || bin.includes('\\') ? ['--ffmpeg-location', bin] : [];
}

function runExec(runner, bin, args, timeout = DOWNLOAD_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    runner(bin, args, { timeout, maxBuffer: 12 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        err.stderr = String(stderr || '');
        err.stdout = String(stdout || '');
        return reject(err);
      }
      resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
  });
}

async function removeLeftovers(base, keep) {
  const dir = path.dirname(base);
  const prefix = `${path.basename(base)}.`;
  const names = await fsp.readdir(dir).catch(() => []);
  await Promise.all(names
    .filter((n) => n.startsWith(prefix) && path.join(dir, n) !== keep)
    .map((n) => fsp.unlink(path.join(dir, n)).catch(() => {})));
}

function extFromContentType(ct, fallback = 'bin') {
  const clean = String(ct || '').split(';')[0].trim().toLowerCase();
  const map = {
    'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png',
    'image/webp': 'webp', 'image/gif': 'gif', 'image/bmp': 'bmp',
    'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
    'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/webm': 'webm',
  };
  return map[clean] || fallback;
}

async function fetchToTemp(url, prefix, fallbackExt = 'jpg', maxBytes = MAX_FILE_BYTES) {
  if (!(await isPublicUrl(url))) {
    throw Object.assign(new Error('URL no pública'), { userMsg: 'Ese link no es válido.' });
  }
  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    redirect: 'follow',
    signal: AbortSignal.timeout(45 * 1000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const len = Number(res.headers.get('content-length') || 0);
  if (len > maxBytes) {
    throw Object.assign(new Error('muy grande'), { userMsg: `El archivo pesa más de ${Math.round(maxBytes / 1048576)}MB.` });
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes) {
    throw Object.assign(new Error('muy grande'), { userMsg: `El archivo pesa más de ${Math.round(maxBytes / 1048576)}MB.` });
  }
  const ext = extFromContentType(res.headers.get('content-type'), fallbackExt);
  const file = filepathTemp(prefix, `.${ext}`);
  await fsp.writeFile(file, buf);
  return { file, ext, contentType: String(res.headers.get('content-type') || '').toLowerCase() };
}

/** Detecta si la URL apunta directamente a una imagen, video o audio (sin pasar por yt-dlp). */
async function tryDirectMedia(url, audioOnly) {
  if (audioOnly) return null;
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      headers: { 'User-Agent': UA },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const ct = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (ct.startsWith('image/')) {
      const { file, ext } = await fetchToTemp(res.url || url, 'dl_img', extFromContentType(ct, 'jpg'));
      return { kind: ext === 'gif' ? 'video' : 'image', file, isVideo: ext === 'gif', title: '' };
    }
    if (ct.startsWith('video/')) {
      const { file } = await fetchToTemp(res.url || url, 'dl_vid', extFromContentType(ct, 'mp4'));
      return { kind: 'video', file, isVideo: true, title: '' };
    }
    if (ct.startsWith('audio/')) {
      const { file } = await fetchToTemp(res.url || url, 'dl_aud', extFromContentType(ct, 'mp3'));
      return { kind: 'audio', file, isVideo: false, title: '' };
    }
  } catch {}
  return null;
}

/** Resuelve TikTok (incluyendo fotos/slideshows /photo/ y videos sin marca de agua) vía TikWM. */
async function downloadTikTokViaApi(url, { audioOnly = false, singleImage = false } = {}) {
  const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`;
  const res = await fetch(apiUrl, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(25 * 1000),
  });
  if (!res.ok) throw new Error(`TikWM HTTP ${res.status}`);
  const json = await res.json();
  if (!json || json.code !== 0 || !json.data) {
    throw new Error(json?.msg || 'TikWM sin datos');
  }
  const d = json.data;
  const title = String(d.title || '').trim().slice(0, 140);

  if (audioOnly) {
    const musicUrl = d.music || d.music_info?.play;
    if (!musicUrl) throw Object.assign(new Error('TikTok sin audio'), { userMsg: 'Este TikTok no tiene audio disponible.' });
    const { file } = await fetchToTemp(musicUrl, 'dl_tt_aud', 'mp3');
    return { kind: 'audio', file, isVideo: false, title };
  }

  // Carrusel de fotos / slideshow de TikTok
  if (Array.isArray(d.images) && d.images.length > 0) {
    const list = singleImage ? d.images.slice(0, 1) : d.images.slice(0, MAX_GALLERY_IMAGES);
    const files = [];
    for (let i = 0; i < list.length; i++) {
      const { file } = await fetchToTemp(list[i], `dl_tt_img${i}`, 'jpg');
      files.push(file);
    }
    if (singleImage) {
      return { kind: 'image', file: files[0], isVideo: false, title };
    }
    let audioFile = null;
    if (d.music) {
      try {
        const a = await fetchToTemp(d.music, 'dl_tt_bg', 'mp3', 20 * 1024 * 1024);
        audioFile = a.file;
      } catch {}
    }
    return {
      kind: 'gallery',
      files,
      totalImages: d.images.length,
      audioFile,
      title,
    };
  }

  // Video de TikTok sin marca de agua
  const videoUrl = d.hdplay || d.play || d.wmplay;
  if (!videoUrl) throw new Error('TikWM sin enlace de video');
  const { file } = await fetchToTemp(videoUrl, 'dl_tt_vid', 'mp4');
  return { kind: 'video', file, isVideo: true, title };
}

function ytDlpUserError(err, maxSeconds) {
  const msg = String(err.stderr || '').toLowerCase();
  if (err.code === 'ENOENT') {
    ytDlpMissing = true;
    return MISSING_MSG;
  }
  if (err.code === 101) return `Ese video dura más de ${Math.round(maxSeconds / 60)} minutos o es una transmisión en vivo.`;
  if (err.killed) return 'El video tardó demasiado en bajar. Prueba con otro.';
  if (msg.includes('max-filesize') || msg.includes('larger than max')) return `Ese archivo pesa más de ${MAX_FILE_MB}MB.`;
  if (msg.includes('unsupported url')) return 'No encontré ningún video o imagen compatible en ese link.';
  if (msg.includes('429') || msg.includes('403')) return 'El sitio está limitando las descargas. Prueba en unos minutos.';
  if (msg.includes('private') || msg.includes('login') || msg.includes('cookies') || msg.includes('sign in')) {
    return 'Ese contenido es privado o pide iniciar sesión.';
  }
  return 'No pude bajar ese link. Revisa que sea público y prueba otra vez.';
}

async function runYtDlp(target, { audioOnly = false, maxSeconds = MAX_SECONDS, maxMb = MAX_FILE_MB, sectionSeconds = 0, looseFormat = false } = {}) {
  const base = filepathTemp('dl_yt', '');
  const formatArgs = audioOnly
    ? ['-f', 'ba/b', '-x', '--audio-format', 'mp3', '--audio-quality', '5']
    : looseFormat
      ? ['-f', 'b/bv*+ba/bv*', '--merge-output-format', 'mp4']
      : ['-f', 'bv*+ba/b', '-S', 'res:720,vcodec:h264,acodec:m4a', '--merge-output-format', 'mp4'];

  const limitArgs = sectionSeconds > 0
    ? ['--download-sections', `*0-${sectionSeconds}`, '--break-match-filters', '!is_live']
    : ['--max-filesize', `${maxMb}M`, '--break-match-filters', `duration <=? ${maxSeconds} & !is_live`];

  const args = [
    '--no-playlist', '--no-warnings', '--no-progress',
    '-N', '8', '--concurrent-fragments', '8',
    '--user-agent', UA,
    ...limitArgs,
    ...ffmpegLocationArgs(),
    ...formatArgs,
    '-o', `${base}.%(ext)s`,
    '--print', '%(title).120s',
    '--print', 'after_move:filepath',
    '--no-simulate',
    '--', target,
  ];

  let file = null;
  try {
    const out = await runExec(execFile, ytDlpPath(), args, DOWNLOAD_TIMEOUT_MS);
    const lines = out.stdout.trim().split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    file = lines.pop() || null;
    const title = lines.pop() || '';
    if (!file || !existsSync(file)) {
      file = null;
      throw Object.assign(new Error('yt-dlp no dejó archivo'), {
        userMsg: `Ese archivo pesa más de ${maxMb}MB o no se pudo bajar.`,
      });
    }
    const ext = path.extname(file).slice(1).toLowerCase();
    const isImg = IMAGE_EXTS.has(ext) && ext !== 'gif';
    return {
      kind: audioOnly ? 'audio' : (isImg ? 'image' : 'video'),
      file,
      isVideo: !audioOnly && !isImg,
      title: title === 'NA' ? '' : title,
    };
  } finally {
    await removeLeftovers(base, file);
  }
}

/** Intenta extraer la imagen de mayor resolución cuando yt-dlp dice "no video formats" (ej. Pinterest/galerías). */
async function tryYtDlpThumbnailImage(url) {
  const out = await runExec(execFile, ytDlpPath(), [
    '--no-playlist', '--no-warnings', '--ignore-no-formats-error',
    '--print', '%(thumbnails.-1.url)s', '--', url,
  ], 30 * 1000);
  const imgUrl = out.stdout.trim().split(/\r?\n/).pop()?.trim();
  if (!imgUrl || !/^https?:\/\//i.test(imgUrl)) return null;
  const { file, ext } = await fetchToTemp(imgUrl, 'dl_thumb', 'jpg');
  return { kind: ext === 'gif' ? 'video' : 'image', file, isVideo: ext === 'gif', title: '' };
}

/**
 * Descarga universal para #dl / #mp3 / #video.
 * Devuelve:
 *  - { kind: 'video' | 'image' | 'audio', file, isVideo, title }
 *  - { kind: 'gallery', files: string[], totalImages, audioFile, title }
 */
async function downloadUniversal(url, { audioOnly = false } = {}) {
  if (!(await isPublicUrl(url))) {
    throw Object.assign(new Error('URL no pública'), { userMsg: 'Ese link no es válido.' });
  }

  // 1. TikTok: usar API primero para fotos/slideshows y video rápido sin marca de agua
  if (isTikTokLink(url)) {
    try {
      return await downloadTikTokViaApi(url, { audioOnly });
    } catch {
      // Si TikWM falla o tiene límite, cae a yt-dlp
    }
  }

  // 2. Links directos a imagen/video/audio
  const direct = await tryDirectMedia(url, audioOnly);
  if (direct) return direct;

  // 3. yt-dlp universal (1000+ sitios)
  try {
    return await runYtDlp(url, { audioOnly });
  } catch (err) {
    const stderr = String(err.stderr || '').toLowerCase();
    // Si no hubo video (ej. pin de foto en Pinterest), intentar bajar la imagen
    if (!audioOnly && (stderr.includes('no video formats') || stderr.includes('requested format is not available'))) {
      try {
        const thumb = await tryYtDlpThumbnailImage(url);
        if (thumb) return thumb;
      } catch {}
      // Reintentar con selector de formato flexible
      try {
        return await runYtDlp(url, { audioOnly, looseFormat: true });
      } catch (err2) {
        if (!err2.userMsg) err2.userMsg = ytDlpUserError(err2, MAX_SECONDS);
        throw err2;
      }
    }
    if (!err.userMsg) err.userMsg = ytDlpUserError(err, MAX_SECONDS);
    throw err;
  }
}

/** Descarga optimizada para #s <link> (cualquier sitio público + TikTok fotos). */
async function downloadForSticker(url) {
  if (!(await isPublicUrl(url))) {
    throw Object.assign(new Error('URL no pública'), { userMsg: 'Ese link no es válido.' });
  }

  if (isTikTokLink(url)) {
    try {
      const r = await downloadTikTokViaApi(url, { singleImage: true });
      return { file: r.file, isVideo: r.isVideo };
    } catch {}
  }

  const direct = await tryDirectMedia(url, false);
  if (direct && (direct.kind === 'image' || direct.kind === 'video')) {
    return { file: direct.file, isVideo: direct.isVideo };
  }

  const youtube = isYouTubeLink(url);
  try {
    const r = await runYtDlp(url, {
      audioOnly: false,
      maxSeconds: MAX_STICKER_SECONDS,
      maxMb: 50,
      sectionSeconds: youtube ? YT_STICKER_SECONDS : 0,
    });
    return { file: r.file, isVideo: r.isVideo };
  } catch (err) {
    const stderr = String(err.stderr || '').toLowerCase();
    if (stderr.includes('no video formats') || stderr.includes('requested format is not available')) {
      try {
        const thumb = await tryYtDlpThumbnailImage(url);
        if (thumb) return { file: thumb.file, isVideo: thumb.isVideo };
      } catch {}
    }
    if (!err.userMsg) err.userMsg = ytDlpUserError(err, MAX_STICKER_SECONDS);
    throw err;
  }
}

/** Busca en YouTube y descarga el primer resultado (para #play). */
async function downloadSearch(query, { audioOnly = true } = {}) {
  const clean = String(query || '').trim();
  if (!clean) throw Object.assign(new Error('sin búsqueda'), { userMsg: 'Escribe qué canción o video quieres buscar.' });
  try {
    return await runYtDlp(`ytsearch1:${clean}`, { audioOnly, maxSeconds: MAX_SECONDS, maxMb: MAX_FILE_MB });
  } catch (err) {
    if (!err.userMsg) err.userMsg = ytDlpUserError(err, MAX_SECONDS);
    throw err;
  }
}

async function detectBorders(file) {
  try {
    const { stderr } = await runExec(execFfmpeg, resolveFfmpegPath(), [
      '-hide_banner', '-t', '4', '-i', file, '-vf', 'cropdetect=limit=24:round=2:reset=0', '-an', '-f', 'null', '-',
    ], CROPDETECT_TIMEOUT_MS);
    const all = [...stderr.matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)];
    if (!all.length) return null;
    const [, w, h, x, y] = all[all.length - 1].map(Number);
    if (w < 32 || h < 32) return null;
    const src = stderr.match(/Video:.*?(\d{2,5})x(\d{2,5})/);
    if (src && Number(src[1]) - w <= BORDER_MIN_PX && Number(src[2]) - h <= BORDER_MIN_PX) return null;
    return `crop=${w}:${h}:${x}:${y}`;
  } catch {
    return null;
  }
}

async function buildLinkFilter(file, full) {
  const parts = [];
  const borders = await detectBorders(file);
  if (borders) parts.push(borders);
  if (!full) parts.push(`crop='min(iw,ih)':'min(iw,ih)':'(iw-ow)/2':'(ih-oh)*${TOP_BIAS}'`);
  return parts.join(',') || null;
}

module.exports = {
  URL_RE,
  MAX_VIDEO_MB,
  MAX_FILE_MB,
  SITES_TEXT,
  MISSING_MSG,
  IG_MISSING_MSG,
  findLink,
  parseLinkBody,
  isPublicUrl,
  missingToolMsg,
  getToolsStatus,
  downloadUniversal,
  downloadForSticker,
  downloadSearch,
  buildLinkFilter,
};
