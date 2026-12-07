'use strict';

// Base de datos JSON persistente para el sistema estilo Nekotina (economía, niveles, matrimonio, mascotas, inventario).
// Usa escritura diferida y atómica para no frenar el bot ni corromper datos.

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'nekotina.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

let db = { users: {} };
try {
  if (fs.existsSync(DB_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    if (parsed && typeof parsed === 'object' && parsed.users) db = parsed;
  }
} catch {
  db = { users: {} };
}

let saveTimer = null;
function flushSave() {
  saveTimer = null;
  try {
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DB_FILE);
  } catch {}
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(flushSave, 1500);
  saveTimer.unref?.();
}

function normalizeId(jid) {
  return String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '') || String(jid || '');
}

function getUser(jid, pushName) {
  const id = normalizeId(jid);
  if (!db.users[id]) {
    db.users[id] = {
      id,
      name: pushName || id,
      wallet: 500,
      bank: 0,
      xp: 0,
      level: 1,
      messages: 0,
      bio: 'Sin biografía todavía. Usa #bio <texto>',
      marriedTo: null,
      marriedAt: null,
      pet: null,
      inv: {},
      streak: 0,
      cooldowns: {},
    };
    scheduleSave();
  } else if (pushName && db.users[id].name !== pushName) {
    db.users[id].name = pushName;
    scheduleSave();
  }
  return db.users[id];
}

function getAllUsers() {
  return Object.values(db.users);
}

function xpForNextLevel(level) {
  return 100 + (level - 1) * 75;
}

const lastXpAt = new Map();
function addPassiveXp(jid, pushName) {
  const id = normalizeId(jid);
  const now = Date.now();
  if (now - (lastXpAt.get(id) || 0) < 45 * 1000) return null;
  lastXpAt.set(id, now);

  const u = getUser(jid, pushName);
  u.messages = (u.messages || 0) + 1;
  const gain = Math.floor(Math.random() * 16) + 12; // 12-27 XP
  u.xp += gain;
  let leveledUp = false;
  while (u.xp >= xpForNextLevel(u.level)) {
    u.xp -= xpForNextLevel(u.level);
    u.level += 1;
    u.wallet += u.level * 150;
    leveledUp = true;
  }
  scheduleSave();
  return leveledUp ? { level: u.level, bonus: u.level * 150 } : null;
}

function checkCooldown(user, key, ms) {
  const now = Date.now();
  const last = user.cooldowns?.[key] || 0;
  const left = last + ms - now;
  if (left > 0) return left;
  if (!user.cooldowns) user.cooldowns = {};
  user.cooldowns[key] = now;
  scheduleSave();
  return 0;
}

function formatTime(ms) {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h && `${h}h`, m && `${m}m`, `${sec}s`].filter(Boolean).join(' ');
}

function fmtMoney(n) {
  return `🪙 ${Math.floor(n).toLocaleString('es-ES')}`;
}

module.exports = {
  normalizeId,
  getUser,
  getAllUsers,
  xpForNextLevel,
  addPassiveXp,
  checkCooldown,
  formatTime,
  fmtMoney,
  scheduleSave,
  flushSave,
};
