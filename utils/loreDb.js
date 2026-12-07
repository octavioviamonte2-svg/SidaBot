'use strict';

// Base de datos ligera de "lore" persistente por grupo:
// apodos por persona, chistes internos y eventos memorables del grupo.

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'lore.json');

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

function save() {
  try {
    const tmp = `${FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2));
    fs.renameSync(tmp, FILE);
  } catch {}
}

function normId(jid) {
  return String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '') || String(jid || '');
}

function getGroupLore(chatId) {
  if (!store.groups[chatId]) {
    store.groups[chatId] = { nicknames: {}, facts: [] };
  }
  return store.groups[chatId];
}

function setNickname(chatId, targetJid, realName, nickname) {
  const g = getGroupLore(chatId);
  const uid = normId(targetJid);
  g.nicknames[uid] = { name: realName || uid, nick: nickname.slice(0, 40) };
  save();
  return g.nicknames[uid];
}

function addFact(chatId, text, authorName) {
  const g = getGroupLore(chatId);
  const entry = { text: text.slice(0, 220), by: authorName || 'Alguien', at: Date.now() };
  g.facts.push(entry);
  if (g.facts.length > 60) g.facts.shift();
  save();
  return g.facts.length;
}

function removeFact(chatId, index1Based) {
  const g = getGroupLore(chatId);
  const i = index1Based - 1;
  if (i < 0 || i >= g.facts.length) return null;
  const [removed] = g.facts.splice(i, 1);
  save();
  return removed;
}

module.exports = { getGroupLore, setNickname, addFact, removeFact, normId };
