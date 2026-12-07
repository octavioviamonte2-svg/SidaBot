'use strict';

// IA con "lore" persistente del grupo:
//   #lore agregar <dato/chiste interno> -> guarda un evento o chiste del grupo
//   #lore ver                           -> lista el lore y los apodos del grupo
//   #lore borrar <número>               -> elimina una entrada del lore
//   #apodo @persona <apodo>             -> guarda el apodo oficial de alguien en el grupo
//   #ia <mensaje> / #sida <mensaje>     -> responde usando el lore, apodos y mensajes recientes del chat
//                                          (usa Gemini si hay GEMINI_API_KEY, o motor local con lore si no hay key)

const fs = require('fs');
const path = require('path');
const { getGroupLore, setNickname, addFact, removeFact, normId } = require('../utils/loreDb');
const { getRecentMessages } = require('../utils/chatMemory');
const { sendReaction } = require('../utils/common');
const logger = require('../utils/logger');

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function getGeminiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config', 'ai.json'), 'utf8'));
    if (cfg?.geminiApiKey) return String(cfg.geminiApiKey).trim();
  } catch {}
  return '';
}

async function askGeminiWithLore({ prompt, senderName, lore, recent }) {
  const apiKey = getGeminiKey();
  if (!apiKey) return null;

  const nicksText = Object.values(lore.nicknames || {})
    .map((n) => `- ${n.name} (apodo: "${n.nick}")`)
    .join('\n') || '(sin apodos guardados)';
  const factsText = (lore.facts || [])
    .map((f, i) => `${i + 1}. ${f.text}`)
    .join('\n') || '(sin lore guardado aún)';
  const recentText = recent
    .slice(-12)
    .map((m) => `${m.name}: ${m.text}`)
    .join('\n') || '(sin mensajes recientes)';

  const systemPrompt = [
    'Eres Sida Bot, el bot gracioso y sarcástico de un grupo de amigos en WhatsApp.',
    'Responde en español natural, corto (máximo 3-4 líneas), con humor de pana y tirando referencias REALES del lore, apodos y conversación reciente del grupo cuando encaje.',
    'Nunca rompas personaje ni digas que eres un modelo de lenguaje.',
    '',
    'APODOS DEL GRUPO:',
    nicksText,
    '',
    'LORE / CHISTES INTERNOS DEL GRUPO:',
    factsText,
    '',
    'ÚLTIMOS MENSAJES DEL CHAT:',
    recentText,
  ].join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: `${senderName} dice: ${prompt}` }] }],
      generationConfig: { maxOutputTokens: 220, temperature: 0.9 },
    }),
    signal: AbortSignal.timeout(18000),
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
}

/** Motor local instantáneo que responde tirando referencias reales del lore, apodos y chat reciente. */
function localLoreReply({ prompt, senderId, senderName, lore, recent }) {
  const nickObj = lore.nicknames?.[normId(senderId)];
  const caller = nickObj ? `"${nickObj.nick}"` : senderName;
  const facts = lore.facts || [];
  const nicks = Object.values(lore.nicknames || {});
  const lower = prompt.toLowerCase();

  // Buscar si algún hecho del lore coincide con palabras del prompt
  const words = lower.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length >= 4);
  let matchedFact = facts.find((f) => words.some((w) => f.text.toLowerCase().includes(w)));
  if (!matchedFact && facts.length) matchedFact = pick(facts);

  const randomNick = nicks.length ? pick(nicks) : null;
  const recentMsg = recent.length ? pick(recent.slice(-10)) : null;

  if (/\b(quien|quién)\b/.test(lower) && randomNick) {
    return `Mira ${caller}, todos en este grupo sabemos que el sospechoso #1 siempre es *${randomNick.nick}* (${randomNick.name}) 👀` +
      (matchedFact ? ` sobre todo después de aquello de: _"${matchedFact.text}"_.` : '.');
  }

  if (/\?$/.test(prompt.trim()) || /\b(que opinas|qué opinas|crees|verdad|cierto)\b/.test(lower)) {
    const openers = [
      `A ver ${caller}, siendo 100% honesto:`,
      `Buena pregunta ${caller}…`,
      `Escúchame bien ${caller}:`,
    ];
    const ref = matchedFact
      ? ` yo no confío mucho desde que pasó lo de _"${matchedFact.text}"_ 💀`
      : recentMsg
        ? ` viendo que ${recentMsg.name} acaba de soltar _"${recentMsg.text}"_, aquí puede pasar cualquier cosa 😂`
        : ' eso tiene pinta de terminar en drama en el grupo 🔥';
    return `${pick(openers)}${ref}`;
  }

  if (matchedFact) {
    const templates = [
      `Jajaja ${caller}, me dices eso y automáticamente me acuerdo de cuando *${matchedFact.text}* 💀`,
      `Tranquilo ${caller}, este grupo ya sobrevivió a _"${matchedFact.text}"_, así que podemos con todo 🔥`,
      `Dato verificado por los archivos secretos de Sida Bot, ${caller}: *${matchedFact.text}* 📜` +
        (randomNick ? ` (que lo confirme *${randomNick.nick}*).` : '.'),
    ];
    return pick(templates);
  }

  if (recentMsg) {
    return `Oye ${caller}, todavía estoy procesando que *${recentMsg.name}* dijo _"${recentMsg.text}"_ y ahora tú sales con eso 😂\n_(Tip: guarda chistes internos con *#lore agregar <texto>* y apodos con *#apodo @user <apodo>*)_`;
  }

  return `Aquí reportándose Sida Bot, ${caller} 😎 Todavía no hay lore guardado en este chat: agrega chistes internos con *#lore agregar <texto>* y apodos con *#apodo @persona <apodo>* para que tire referencias del grupo.`;
}

module.exports = {
  command: '#lore',
  aliases: ['#apodo', '#ia', '#sida', '#bot'],
  handler: async (message, sock, reply, _isGroup, body) => {
    const chat = message.key.remoteJid;
    const senderJid = message.key.participant || chat;
    const senderName = message.pushName || normId(senderJid);
    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const rest = text.slice(cmd.length).trim();

    // #apodo @persona <apodo>
    if (cmd === '#apodo') {
      const ctx = message.message?.extendedTextMessage?.contextInfo;
      const targetJid = ctx?.mentionedJid?.[0] || ctx?.participant;
      const cleanNick = rest.replace(/@\d+/g, '').trim();
      if (!targetJid || !cleanNick) {
        return reply('Usa: *#apodo @persona El Rey del Lag* (o responde a su mensaje con *#apodo El Rey del Lag*).');
      }
      const saved = setNickname(chat, targetJid, targetJid.split('@')[0], cleanNick);
      return sock.sendMessage(
        chat,
        { text: `🏷️ Apodo guardado: @${targetJid.split('@')[0]} ahora es oficialmente *${saved.nick}* en el lore del grupo.`, mentions: [targetJid] },
        { quoted: message },
      );
    }

    // #lore agregar|ver|borrar
    if (cmd === '#lore') {
      const sub = rest.split(/\s+/, 1)[0].toLowerCase();
      const arg = rest.slice(sub.length).trim();
      const lore = getGroupLore(chat);

      if (!rest || sub === 'ver' || sub === 'lista') {
        const nicks = Object.values(lore.nicknames || {});
        const facts = lore.facts || [];
        const lines = ['📜 *LORE PERSISTENTE DEL GRUPO*', ''];
        lines.push('🏷️ *Apodos:*');
        lines.push(nicks.length ? nicks.map((n) => `• ${n.name} → *${n.nick}*`).join('\n') : '_Ninguno todavía (#apodo @user <apodo>)_');
        lines.push('');
        lines.push('🧠 *Chistes internos y eventos:*');
        lines.push(facts.length ? facts.map((f, i) => `${i + 1}. ${f.text}`).join('\n') : '_Ninguno todavía (#lore agregar <texto>)_');
        return reply(lines.join('\n'));
      }

      if (sub === 'agregar' || sub === 'add' || sub === 'guardar') {
        if (!arg) return reply('Escribe el dato o chiste interno. Ejemplo: *#lore agregar Diland siempre llega 2 horas tarde*');
        const total = addFact(chat, arg, senderName);
        return reply(`✅ Guardado en el lore del grupo (#${total}):\n_"${arg}"_`);
      }

      if (sub === 'borrar' || sub === 'eliminar' || sub === 'del') {
        const num = Number(arg);
        if (!num) return reply('Indica el número del lore a borrar. Ejemplo: *#lore borrar 1*');
        const removed = removeFact(chat, num);
        if (!removed) return reply('No existe ese número en el lore. Revisa con *#lore ver*.');
        return reply(`🗑️ Eliminado del lore: _"${removed.text}"_`);
      }

      // Si mandó `#lore <texto directo>` sin subcomando, lo guarda directo para comodidad
      const total = addFact(chat, rest, senderName);
      return reply(`✅ Guardado en el lore del grupo (#${total}):\n_"${rest}"_`);
    }

    // #ia / #sida / #bot <mensaje>
    if (!rest) {
      return reply('Háblame con *#sida <tu mensaje>* o *#ia <tu mensaje>*.\nUsa *#lore agregar <chiste interno>* y *#apodo @user <apodo>* para enseñarme el lore del grupo.');
    }

    const lore = getGroupLore(chat);
    const recent = getRecentMessages(chat, 15);

    if (getGeminiKey()) {
      await sendReaction(sock, message, '⏳');
      try {
        const aiText = await askGeminiWithLore({ prompt: rest, senderName, lore, recent });
        if (aiText) {
          await sendReaction(sock, message, '✅');
          return reply(aiText);
        }
      } catch (err) {
        logger.warn(`Gemini fallback en #ia: ${err.message}`);
      }
    }

    const localText = localLoreReply({ prompt: rest, senderId: senderJid, senderName, lore, recent });
    return reply(localText);
  },
};
