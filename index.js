'use strict';

const fs = require('fs');
const path = require('path');
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const logger = require('./utils/logger');
require('./utils/quietSignal').installQuietSignal();
const { getMessageContent } = require('./utils/common');
const { checkRateLimit, rateLimitMessage, HEAVY_COMMANDS, STICKER_COMMANDS } = require('./utils/rateLimit');
const { isOwner, isOwnerMessage, addOwner, OWNERS } = require('./config/owner');
const { isChatAllowed, getSetting } = require('./config/settings');
const { findLink } = require('./utils/universalMedia');
const { installSoundStickerSupport } = require('./utils/soundSticker');
const { installSendLimiter } = require('./utils/sendLimiter');
const { installGroupCache, cachedGroupMetadata } = require('./utils/groupCache');
const { startTempCleaner } = require('./utils/tempCleaner');
const { installFluentFfmpegQueue, runWithPriority } = require('./utils/ffmpegQueue');
const { addPassiveXp, flushSave } = require('./utils/nekoDb');
const { recordMessage } = require('./utils/chatMemory');
installFluentFfmpegQueue();

const commands = new Map();
for (const name of ['stickers', 'toimg', 'tomp4', 'namesticker', 'recortar', 'owner', 'descargar', 'menu', 'ttp', 'efectos', 'memes', 'videotools', 'diversion', 'combinar', 'nekotina', 'economia', 'social', 'aventura', 'grupoAI', 'voz', 'loreIA', 'akinator']) {
  const plugin = require(`./plugins/${name}`);
  for (const c of [plugin.command, ...(plugin.aliases || [])]) commands.set(c, plugin);
}

const IN_ONEDRIVE = /onedrive/i.test(__dirname);
const AUTH_DIR = (IN_ONEDRIVE && process.env.LOCALAPPDATA)
  ? path.join(process.env.LOCALAPPDATA, 'SidaBot', 'baileys_auth_info')
  : path.join(__dirname, 'baileys_auth_info');
const QR_FILE = path.join(__dirname, 'qr.txt');

function normalizePhone(raw) {
  let s = String(raw || '').replace(/\D/g, '');
  if (/^580\d{10}$/.test(s)) s = `58${s.slice(3)}`;
  else if (/^04\d{9}$/.test(s)) s = `58${s.slice(1)}`;
  return s;
}

let pairingNumber = normalizePhone(process.env.PAIRING_NUMBER);
let pairingAsked = !!pairingNumber;
let sessionReset = false;

function isLinked(creds) {
  return !!(creds.registered || creds.account);
}

function confirmWithEnter(rl) {
  return new Promise((resolve) => {
    const done = (ok) => {
      rl.off('line', onLine);
      rl.off('SIGINT', onCancel);
      resolve(ok);
    };
    const onLine = () => done(true);
    const onCancel = () => {
      rl.setPrompt('');
      rl.write(null, { ctrl: true, name: 'u' });
      done(false);
    };
    rl.on('line', onLine);
    rl.on('SIGINT', onCancel);
    rl.setPrompt('Presiona Enter para confirmar o Ctrl + C para escribirlo otra vez. ');
    rl.prompt();
  });
}

function askPairingNumber() {
  if (!process.stdin.isTTY) return Promise.resolve('');
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const question = (q) => new Promise((resolve) => rl.question(q, (a) => resolve(String(a || '').trim())));
  const askMode = async () => {
    console.log('\n¿Cómo quieres vincular el bot?');
    console.log('1. Con código');
    console.log('2. Con QR');
    const mode = await question('Escribe 1 o 2: ');
    if (mode === '1' || mode === '2') return mode;
    console.log('Opción no válida.');
    return askMode();
  };
  const askNumber = async () => {
    console.log('\nEscribe el número de WhatsApp del bot todo junto, sin espacios y con el código de país (sin el 0 inicial).');
    console.log('Ejemplo Venezuela: 584141234567 (si pones 580414... o 0414..., se corrige solo).');
    const num = normalizePhone(await question('Número: '));
    if (num.length >= 8 && num.length <= 15) return confirmNumber(num);
    console.log('Número no válido. Escríbelo todo junto con el código de país, por ejemplo 50212345678 o +50212345678.');
    return askNumber();
  };
  const confirmNumber = async (num) => {
    console.log(`\n¿Estás seguro de que +${num} es el número que vas a vincular?`);
    console.log('Si te equivocaste, el código no va a funcionar y vas a tener que cerrar el bot y empezar otra vez.');
    return (await confirmWithEnter(rl)) ? num : askNumber();
  };
  return askMode()
    .then((mode) => (mode === '1' ? askNumber() : ''))
    .finally(() => rl.close());
}

function askOwnerNumber() {
  if (!process.stdin.isTTY || OWNERS.length) return Promise.resolve();
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log('\nEscribe tu número personal todo junto, sin espacios y con el código de país.');
  console.log('Ejemplo: 50212345678 o +50212345678.');
  const ask = () => new Promise((resolve) => {
    rl.question('Número del dueño: ', (answer) => {
      const num = normalizePhone(answer);
      if (!num) return resolve(ask());
      if (num.length < 8 || num.length > 15) {
        console.log('Número no válido. Escríbelo todo junto con el código de país, por ejemplo 50212345678 o +50212345678.');
        return resolve(ask());
      }
      resolve(confirm(num));
    });
  });
  const confirm = async (num) => {
    console.log(`\n¿Estás seguro de que +${num} es tu número de WhatsApp?`);
    console.log('Si no es tu número, el bot no te va a reconocer como dueño y vas a tener que esperar entre comandos como los demás.');
    console.log('Además, la persona que tenga ese número podrá usar el bot sin límites.');
    if (!(await confirmWithEnter(rl))) return ask();
    try {
      addOwner(num);
      console.log(`Dueño guardado: ${num}`);
    } catch (e) {
      console.log(`No se pudo guardar el dueño: ${e.message}`);
    }
  };
  return ask().finally(() => rl.close());
}

let sock = null;
let connectionInProgress = false;
let reconnectTimer = null;
let reconnectAttempts = 0;
let pairingRequested = false;

const sentIds = new Set();
function rememberSent(id) {
  if (!id) return;
  sentIds.add(id);
  if (sentIds.size > 500) sentIds.delete(sentIds.values().next().value);
}

function trackSentMessages(s) {
  const sendMessage = s.sendMessage.bind(s);
  s.sendMessage = async (jid, content, options) => {
    const sent = await sendMessage(jid, content, options);
    rememberSent(sent?.key?.id);
    return sent;
  };
  const relayMessage = s.relayMessage.bind(s);
  s.relayMessage = async (jid, msg, options) => {
    rememberSent(options?.messageId);
    const id = await relayMessage(jid, msg, options);
    rememberSent(id);
    return id;
  };
}

async function handleMessage(message) {
  if (!message?.message) return;
  const fromMe = !!message.key.fromMe;
  if (fromMe && sentIds.has(message.key.id)) return;
  const chatId = message.key.remoteJid;
  if (!chatId || chatId === 'status@broadcast' || chatId.endsWith('@newsletter')) return;

  const body = getMessageContent(message);
  if (!body) return;
  const senderForXp = (message.key.participant || chatId).replace(/:\d+@/, '@');
  try { addPassiveXp(senderForXp, message.pushName); } catch {}
  try { recordMessage(chatId, senderForXp, message.pushName, body); } catch {}
  const cmd = body.split(/\s+/, 1)[0].toLowerCase();
  const plugin = commands.get(cmd);
  if (!plugin) return;

  const isGroup = chatId.endsWith('@g.us');
  const senderId = (message.key.participant || chatId).replace(/:\d+@/, '@');
  const owner = fromMe || isOwnerMessage(message.key, senderId);
  if (!owner && (plugin.ownerOnly || !isChatAllowed(isGroup, chatId))) return;

  const reply = async (txt) => {
    try {
      return await sock.sendMessage(chatId, { text: `*[Sida]* ${txt}` }, { quoted: message });
    } catch (err) {
      logger.error(`Error en reply: ${err.message}`);
    }
  };

  const limit = getSetting('rateLimit') === false ? { limited: false } : checkRateLimit(senderId, {
    chatId,
    isGroup,
    heavy: HEAVY_COMMANDS.has(cmd) || (STICKER_COMMANDS.has(cmd) && !!findLink(body)),
    sticker: STICKER_COMMANDS.has(cmd),
    exempt: owner,
  });
  if (limit.limited) {
    if (limit.notify) await reply(rateLimitMessage(limit));
    return;
  }

  try {
    logger.info(`[CMD] ${cmd} (${isGroup ? 'grupo' : 'privado'})`);
    const run = () => plugin.handler(message, sock, reply, isGroup, body);
    await (owner ? runWithPriority(run) : run());
  } catch (e) {
    logger.error(`Error ejecutando ${cmd}: ${e?.stack || e}`);
  }
}

async function handleMessagesUpsert({ messages, type }) {
  if (type === 'prepend') return;
  const nowSec = Math.floor(Date.now() / 1000);
  for (const message of messages || []) {
    try {
      if (type === 'append') {
        const ts = Number(message?.messageTimestamp || 0);
        if (!message?.key?.fromMe || !ts || nowSec - ts > 15) continue;
      }
      await handleMessage(message);
    } catch (e) {
      logger.error(`Error procesando mensaje: ${e.message}`);
    }
  }
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  const delay = Math.min(5000 * (2 ** reconnectAttempts), 5 * 60 * 1000);
  reconnectAttempts++;
  logger.info(`Nuevo intento de conexión en ${Math.round(delay / 1000)} segundos.`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectToWhatsApp();
  }, delay);
}

async function connectToWhatsApp() {
  if (connectionInProgress) return;
  connectionInProgress = true;

  try {
    const {
      default: makeWASocket,
      useMultiFileAuthState,
      DisconnectReason,
      fetchLatestWaWebVersion,
      fetchLatestBaileysVersion,
      makeCacheableSignalKeyStore,
      Browsers,
      proto,
    } = await import('@whiskeysockets/baileys');
    installSoundStickerSupport(proto, logger);

    const baileysLogger = pino({ level: 'silent' });
    let { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    if (!isLinked(state.creds) && !sessionReset) {
      sessionReset = true;
      fs.rmSync(AUTH_DIR, { recursive: true, force: true });
      ({ state, saveCreds } = await useMultiFileAuthState(AUTH_DIR));
    }
    if (!isLinked(state.creds) && !pairingAsked) {
      pairingAsked = true;
      pairingNumber = await askPairingNumber();
      await askOwnerNumber();
    }
    let version;
    try {
      ({ version } = await fetchLatestWaWebVersion());
    } catch {
      ({ version } = await fetchLatestBaileysVersion());
    }

    const currentSock = makeWASocket({
      version,
      browser: Browsers.ubuntu('Chrome'),
      logger: baileysLogger,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, baileysLogger),
      },
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 0,
      keepAliveIntervalMs: 30000,
      retryRequestDelayMs: 500,
      markOnlineOnConnect: false,
      syncFullHistory: false,
      getMessage: async () => undefined,
      cachedGroupMetadata,
    });
    installSendLimiter(currentSock);
    trackSentMessages(currentSock);
    installGroupCache(currentSock);
    sock = currentSock;

    currentSock.ev.on('creds.update', saveCreds);

    if (!isLinked(state.creds) && !pairingRequested) {
      if (pairingNumber) {
        pairingRequested = true;
        setTimeout(async () => {
          try {
            const code = (await currentSock.requestPairingCode(pairingNumber)).match(/.{1,4}/g).join('-');
            console.log(`\nCódigo de vinculación: ${code}`);
            console.log('En WhatsApp: Dispositivos vinculados > Vincular un dispositivo > Vincular con el número de teléfono.');
            console.log(`Si WhatsApp dice que el código no es válido, revisa que el número +${pairingNumber} esté bien escrito.`);
            const startCmd = process.platform === 'win32' ? 'abre iniciar.bat' : 'escribe: bash start.sh';
            console.log(`Si está mal, cierra el bot con Ctrl+C y vuelve a iniciarlo para escribirlo otra vez (${startCmd}).`);
            logger.info(`CÓDIGO DE VINCULACIÓN: ${code}`);
          } catch (e) {
            pairingRequested = false;
            logger.error(`No se pudo pedir el código de vinculación: ${e.message}`);
          }
        }, 3000);
      }
    }

    currentSock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
      if (qr && !pairingNumber) {
        qrcode.generate(qr, { small: true });
        try { fs.writeFileSync(QR_FILE, qr); } catch {}
        logger.info('QR nuevo listo para escanear (qr.txt).');
      }

      if (connection === 'close') {
        if (currentSock !== sock) return;
        const error = lastDisconnect?.error;
        const code = error?.output?.statusCode ?? error?.data?.reason ?? error?.statusCode;
        const loggedOut = code === DisconnectReason.loggedOut;
        logger.warn(`Conexión cerrada. Código: ${code}. Detalle: ${error?.message || 'sin detalle'}.`);
        if (code === 403) logger.error('Código 403: WhatsApp suspendió este número.');
        if (loggedOut) {
          logger.error('Sesión cerrada por WhatsApp. Borra baileys_auth_info y vuelve a vincular.');
          return;
        }

        if (code === DisconnectReason.restartRequired) reconnectAttempts = 0;

        if (!isLinked(state.creds)) pairingRequested = false;
        scheduleReconnect();
      }

      if (connection === 'open') {
        reconnectAttempts = 0;
        if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
        try { fs.unlinkSync(QR_FILE); } catch {}
        logger.info('Bot Conectado');
        startTempCleaner();
      }
    });

    currentSock.ev.on('messages.upsert', handleMessagesUpsert);
  } catch (error) {
    logger.error(`No se pudo iniciar la conexión: ${error?.stack || error}`);
    scheduleReconnect();
  } finally {
    connectionInProgress = false;
  }
}

process.on('unhandledRejection', (r) => logger.error(`Unhandled Rejection: ${r?.stack || r}`));
process.on('uncaughtException', (e) => logger.error(`Uncaught Exception: ${e?.stack || e}`));
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    try { flushSave(); } catch {}
    try { sock?.ws?.close?.(); } catch {}
    process.exit(0);
  });
}

console.log('⚡ Sida Bot v2 (Remake) — basado en botstickers de opgbl (MIT)\n');
connectToWhatsApp();
