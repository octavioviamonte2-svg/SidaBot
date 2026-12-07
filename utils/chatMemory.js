'use strict';

// Memoria ligera por grupo para #juez, #resumen/#telenovela/#noticiero y #imitar @persona.
// Guarda los últimos 80 mensajes por grupo y las últimas 60 frases por persona (sin comandos ni links puros).

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'chatMemory.json');
const MAX_GROUP_MSGS = 80;
const MAX_USER_MSGS = 60;

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

let store = { groups: {} };
try {
  if (fs.existsSync(FILE)) {
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (parsed && typeof parsed === 'object' && parsed.groups) store = parsed;
  }
} catch {
  store = { groups: {} };
}

let timer = null;
function scheduleSave() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    try {
      const tmp = `${FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(store));
      fs.renameSync(tmp, FILE);
    } catch {}
  }, 4000);
  timer.unref?.();
}

function normId(jid) {
  return String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '') || String(jid || '');
}

function recordMessage(chatId, senderJid, pushName, rawText) {
  if (!chatId || !chatId.endsWith('@g.us')) return;
  const text = String(rawText || '').trim();
  if (!text || text.startsWith('#') || text.length < 3 || /^https?:\/\/\S+$/i.test(text)) return;

  const clean = text.replace(/\s+/g, ' ').slice(0, 260);
  const uid = normId(senderJid);
  if (!uid) return;

  if (!store.groups[chatId]) store.groups[chatId] = { recent: [], byUser: {}, names: {} };
  const g = store.groups[chatId];
  if (pushName) g.names[uid] = pushName;

  g.recent.push({ uid, name: g.names[uid] || uid, text: clean, ts: Date.now() });
  if (g.recent.length > MAX_GROUP_MSGS) g.recent.splice(0, g.recent.length - MAX_GROUP_MSGS);

  if (!g.byUser[uid]) g.byUser[uid] = [];
  g.byUser[uid].push(clean);
  if (g.byUser[uid].length > MAX_USER_MSGS) g.byUser[uid].splice(0, g.byUser[uid].length - MAX_USER_MSGS);

  scheduleSave();
}

function getRecentMessages(chatId, limit = 30) {
  const g = store.groups[chatId];
  if (!g) return [];
  return g.recent.slice(-limit);
}

function getUserMessages(chatId, targetJid) {
  const g = store.groups[chatId];
  if (!g) return { name: null, messages: [] };
  const uid = normId(targetJid);
  return { name: g.names?.[uid] || null, messages: g.byUser?.[uid] || [] };
}

module.exports = { recordMessage, getRecentMessages, getUserMessages, normId };
