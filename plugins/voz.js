'use strict';

// Notas de voz con personajes (#voz [personaje] <texto>) sin APIs de pago:
//   #voz <texto>             -> voz normal en español
//   #voz locutor <texto>     -> locutor dramático de tráiler / noticiero
//   #voz robot <texto>       -> voz metálica de robot / IA
//   #voz demonio <texto>     -> voz ultra grave demoníaca
//   #voz ardilla <texto>     -> voz aguda rápida de caricatura
//   #voz radio <texto>       -> walkie-talkie / radio militar
//   #voz fantasma <texto>    -> voz etérea con eco fantasmal
//   #voz narrador <texto>    -> voz pausada de documental / telenovela

const fsp = require('fs/promises');
const { sendReaction, filepathTemp } = require('../utils/common');
const { resolveFfmpegPath } = require('../utils/ffmpegBin');
const { execFfmpeg } = require('../utils/ffmpegQueue');
const logger = require('../utils/logger');

const VOICES = {
  normal:   { filter: 'aresample=48000', desc: 'Voz normal' },
  locutor:  { filter: 'asetrate=24000*0.84,aresample=48000,atempo=1.08,equalizer=f=120:width_type=h:width=80:g=7,aecho=0.8:0.85:35:0.25,acompressor=threshold=-12dB:ratio=4', desc: 'Locutor dramático' },
  robot:    { filter: "aresample=48000,afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75,aresample=48000", desc: 'Robot / IA' },
  demonio:  { filter: 'asetrate=24000*0.65,aresample=48000,atempo=1.15,aecho=0.8:0.88:60:0.45,equalizer=f=90:width_type=h:width=70:g=9', desc: 'Demonio' },
  ardilla:  { filter: 'asetrate=24000*1.45,aresample=48000,atempo=0.92', desc: 'Ardilla' },
  radio:    { filter: 'aresample=48000,highpass=f=400,lowpass=f=2600,acrusher=bits=8:mode=log:aa=1,volume=1.6', desc: 'Radio militar' },
  fantasma: { filter: 'asetrate=24000*0.90,aresample=48000,aecho=0.8:0.9:120|240:0.5|0.3', desc: 'Fantasma' },
  narrador: { filter: 'asetrate=24000*0.80,aresample=48000,atempo=1.05,equalizer=f=140:width_type=h:width=90:g=5', desc: 'Narrador épico' },
};

function splitChunks(text, maxLen = 175) {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxLen) cur = next;
    else {
      if (cur) chunks.push(cur);
      cur = w.slice(0, maxLen);
    }
  }
  if (cur) chunks.push(cur);
  return chunks.slice(0, 4);
}

async function fetchTtsChunk(chunk) {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=es&client=tw-ob`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

function renderVoiceOgg(inMp3, outOgg, filter) {
  return new Promise((resolve, reject) => {
    const args = [
      '-hide_banner', '-y', '-i', inMp3,
      '-vn', '-af', filter,
      '-c:a', 'libopus', '-b:a', '64k', '-ar', '48000', '-ac', '1',
      outOgg,
    ];
    execFfmpeg(resolveFfmpegPath(), args, { timeout: 30 * 1000 }, (err, _so, stderr) => {
      if (err) return reject(new Error(String(stderr || err.message).slice(-250)));
      resolve();
    });
  });
}

module.exports = {
  command: '#voz',
  aliases: ['#tts', '#decir', '#hablar'],
  VOICES,
  handler: async (message, sock, reply, _isGroup, body) => {
    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const rest = text.slice(cmd.length).trim();

    if (!rest) {
      const list = Object.keys(VOICES).join(', ');
      return reply(
        `🎙️ *Notas de voz con personajes*\n` +
        `Usa: *#voz <texto>* o *#voz <personaje> <texto>*\n` +
        `Personajes: *${list}*\n` +
        `Ejemplo: *#voz locutor En un mundo donde nadie responde mensajes…*`,
      );
    }

    const firstWord = rest.split(/\s+/, 1)[0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    let voiceKey = 'normal';
    let speakText = rest;
    if (VOICES[firstWord] && rest.length > firstWord.length + 1) {
      voiceKey = firstWord;
      speakText = rest.slice(firstWord.length).trim();
    }

    if (speakText.length > 500) return reply('Máximo 500 caracteres para #voz.');

    await sendReaction(sock, message, '⏳');
    const inMp3 = filepathTemp('voz_in', '.mp3');
    const outOgg = filepathTemp('voz_out', '.ogg');
    try {
      const chunks = splitChunks(speakText);
      const bufs = [];
      for (const ch of chunks) bufs.push(await fetchTtsChunk(ch));
      await fsp.writeFile(inMp3, Buffer.concat(bufs));
      await renderVoiceOgg(inMp3, outOgg, VOICES[voiceKey].filter);

      await sock.sendMessage(
        message.key.remoteJid,
        { audio: { url: outOgg }, mimetype: 'audio/ogg; codecs=opus', ptt: true },
        { quoted: message },
      );
      await sendReaction(sock, message, '✅');
    } catch (err) {
      logger.error(`Error en ${cmd}: ${err.message}`);
      await sendReaction(sock, message, '❌');
      await reply('No pude generar la nota de voz ahora mismo.');
    } finally {
      await Promise.all([inMp3, outOgg].map((p) => fsp.unlink(p).catch(() => {})));
    }
  },
};
