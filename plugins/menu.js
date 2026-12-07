'use strict';

const os = require('os');
const { getToolsStatus } = require('../utils/universalMedia');

const STARTED_AT = Date.now();

function formatUptime(ms) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [d && `${d}d`, h && `${h}h`, m && `${m}m`, `${sec}s`].filter(Boolean).join(' ');
}

const MENU_TEXT = [
  '⚡ *SIDA BOT v2 — MENÚ COMPLETO* ⚡',
  '',
  '🎨 *STICKERS* _(paquete: Sida | autor: tu nombre)_',
  '• *#s* — Foto o video a sticker',
  '• *#s "texto"* — Sticker con texto abajo',
  '• *#sc* o *#s circulo* — Sticker circular',
  '• *#s+a* — Sticker de video con sonido',
  '• *#sa* — Combina imagen/sticker + audio → *sticker con sonido*',
  '• *#unir* — Combina imagen + audio → *video MP4*',
  '• *#s <link>* — Sticker desde cualquier link (incl. TikTok fotos)',
  '• *#ttp <texto>* — Sticker de solo texto',
  '• *#s-name "paquete" "autor"* — Editar nombre/autor',
  '',
  '📥 *DESCARGAS UNIVERSALES*',
  '• *#dl <link>* — Video, imagen o fotos de TikTok (1000+ sitios)',
  '• *#mp3 <link>* — Solo audio en mp3',
  '• *#play <canción>* — Busca y baja música de YouTube',
  '• *#play video <nombre>* — Busca y baja video de YouTube',
  '',
  '😂 *MEMES, CLIPS DE STREAMERS Y PLANTILLAS*',
  '• *#clip [streamer]* / *#streamer* — Clips virales cortos (Xokas, IlloJuan, Speed, Spreen...)',
  '• *#videomeme [tema]* / *#tiktokmeme* — Videomemes / shitpost cortos',
  '• *#plantilla [tema]* / *#reaccion* — Imágenes de memes *sin texto* (para hacer memes/stickers)',
  '• *#momo* _(o `#shitpost`, `#momo anime`, `#momo gaming`, `#momo en`)_ — Memes top más votados',
  '• *#meme arriba | abajo* — Crea un meme clásico',
  '• *#wasted* | *#cuadro <texto>* | *#deepfry* | *#gigachad* | *#rojo* | *#sepia*',
  '• *#borroso* | *#cabeza* | *#invertir* | *#bn* | *#espejo* | *#pixel*',
  '',
  '🔊 *EFECTOS DE AUDIO / NOTAS DE VOZ*',
  '• *#ardilla* | *#grave* | *#robot* | *#earrape*',
  '• *#reversa* | *#lento* _(slowed+reverb)_ | *#rapido*',
  '',
  '🎬 *HERRAMIENTAS DE VIDEO*',
  '• *#toaudio* — Extrae el audio MP3 de un video',
  '• *#gif* — Video a GIF en bucle',
  '• *#velocidad 2* _(o 0.5)_ — Cámara rápida / lenta',
  '• *#voltear* — Video al revés',
  '• *#toimg* | *#tomp4* | *#recortar*',
  '',
  '🎭 *IA CON LORE, AKINATOR, HISTORIAS Y VOCES*',
  '• *#sida <texto>* / *#ia <texto>* — Habla con el bot usando el lore del grupo',
  '• *#lore agregar <dato>* | *#lore ver* | *#apodo @user <apodo>*',
  '• *#akinator* / *#aki* — Adivina tu personaje _(responde `#si`, `#no`, `#nose`)_',
  '• *#aventura* _(1/2/3)_ — Historia interactiva (elige con *#1* o *#2*)',
  '• *#juez [tema]* — Lee la discusión del grupo y dicta veredicto',
  '• *#resumen* / *#telenovela* / *#noticiero* — Resumen dramático del día',
  '• *#imitar @user* — Genera una frase como la diría esa persona',
  '• *#voz [personaje] <texto>* — Nota de voz _(locutor, robot, demonio, ardilla, radio, fantasma, narrador)_',
  '',
  '💰 *ECONOMÍA Y CASINO (NEKOTINA)*',
  '• *#daily* | *#work* | *#crime* | *#rob @user* — Gana o roba monedas',
  '• *#bal* | *#dep <cant|all>* | *#with <cant|all>* | *#pay @user <cant>*',
  '• *#tienda* | *#comprar <item>* | *#inv* | *#pescar* | *#minar*',
  '• *#slots <cant>* | *#apostar <cant>* | *#ruleta <cant> <rojo|negro|verde>*',
  '• *#topdinero* | *#topnivel* — Rankings globales',
  '',
  '🪪 *PERFIL, MATRIMONIO Y MASCOTAS*',
  '• *#perfil* | *#nivel* | *#bio <texto>*',
  '• *#casarse @user* | *#aceptar* | *#rechazar* | *#divorcio*',
  '• *#adoptar <gato|perro|zorro|dragon|panda> <nombre>* | *#mascota* | *#cuidar*',
  '',
  '💞 *REACCIONES GIF ESTILO NEKOTINA*',
  '• *#kiss* | *#hug* | *#slap* | *#pat* | *#kick* | *#punch* | *#bite*',
  '• *#poke* | *#cuddle* | *#tickle* | *#highfive* | *#feed* | *#baka*',
  '• *#dance* | *#cry* | *#blush* | *#laugh* | *#wink* | *#wave* | *#happy*',
  '_(También funcionan en español: #besar, #abrazar, #bofetada, #patear, etc.)_',
  '',
  '🎮 *RESPUESTAS, JUEGOS Y GRUPOS*',
  '• *#chiste* | *#frase* | *#dato* | *#excusa* — Chistes, frases, datos y excusas',
  '• *#roast @user* | *#piropo @user* | *#duelo @user* — Burlas, piropos y PvP',
  '• *#aura @user* | *#npc @user* | *#facha* | *#suerte* | *#ship A | B*',
  '• *#verdad* | *#reto* | *#8ball <pregunta>* | *#elegir a | b* | *#dado* | *#moneda*',
  '• *#top <tema>* — Top 5 aleatorio del grupo',
  '• *#todos <msg>* — Menciona a todo el grupo _(admins/dueño)_',
  '• *#qr <link/texto>* | *#ping* — Código QR y estado',
  '',
  '👑 *DUEÑO*: #grupos, #privado, #limite, #listagrupos, #permitir, #quitar',
].join('\n');

module.exports = {
  command: '#menu',
  aliases: ['#help', '#ayuda', '#comandos', '#ping', '#estado'],
  handler: async (message, sock, reply, isGroup, body) => {
    const cmd = String(body || '').split(/\s+/, 1)[0].toLowerCase();
    if (cmd === '#ping' || cmd === '#estado') {
      const start = Date.now();
      const memMb = (process.memoryUsage().rss / 1048576).toFixed(1);
      const tools = getToolsStatus();
      const latency = Date.now() - start;
      const msg = [
        '🏓 *Pong!*',
        `• Respuesta: *${latency} ms*`,
        `• Encendido: *${formatUptime(Date.now() - STARTED_AT)}*`,
        `• RAM: *${memMb} MB* | CPU: *${os.cpus().length} núcleos*`,
        `• yt-dlp: ${tools.ytDlp ? '✅' : '❌'} | instaloader: ${tools.instaloader ? '✅' : '⚠️ opcional'}`,
      ].join('\n');
      return reply(msg);
    }
    return sock.sendMessage(message.key.remoteJid, { text: MENU_TEXT }, { quoted: message });
  },
};
