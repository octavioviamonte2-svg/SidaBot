'use strict';

// Funciones basadas en la memoria real de conversaciones del grupo:
//   #juez [tema] / #veredicto   -> lee los últimos mensajes del grupo y da un veredicto cómico
//   #resumen / #telenovela      -> resume el día como capítulo de telenovela dramática
//   #noticiero                  -> resume el día como noticiero de última hora
//   #imitar @persona / #como    -> genera una frase al estilo de esa persona usando sus mensajes del grupo

const { getRecentMessages, getUserMessages } = require('../utils/chatMemory');

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const STOPWORDS = new Set([
  'que', 'los', 'las', 'una', 'uno', 'por', 'para', 'con', 'sin', 'pero', 'como', 'mas', 'más',
  'esto', 'esta', 'este', 'eso', 'esa', 'ese', 'aqui', 'aquí', 'alli', 'allí', 'todo', 'toda',
  'todos', 'muy', 'bien', 'mal', 'hay', 'ser', 'fue', 'son', 'del', 'al', 'de', 'la', 'el', 'en',
  'un', 'es', 'no', 'si', 'sí', 'yo', 'tu', 'tú', 'mi', 'me', 'te', 'se', 'lo', 'le', 'ya', 'o', 'y', 'a', 'q', 'xq',
]);

function topWords(messages, count = 4) {
  const freq = new Map();
  for (const m of messages) {
    const words = String(m.text || m)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
    for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);
  }
  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, count).map(([w]) => w);
}

/** Genera una frase nueva al estilo de la persona usando cadenas de Markov sobre sus mensajes reales. */
function generateMarkovPhrase(messages) {
  if (!messages.length) return null;
  if (messages.length < 4) return pick(messages);

  const chain = new Map();
  const starts = [];

  for (const raw of messages) {
    const tokens = raw.split(/\s+/).filter(Boolean);
    if (tokens.length < 2) continue;
    starts.push(tokens[0]);
    for (let i = 0; i < tokens.length - 1; i++) {
      const k = tokens[i].toLowerCase();
      if (!chain.has(k)) chain.set(k, []);
      chain.get(k).push(tokens[i + 1]);
    }
    const last = tokens[tokens.length - 1].toLowerCase();
    if (!chain.has(last)) chain.set(last, []);
    chain.get(last).push(null);
  }

  if (!starts.length) return pick(messages);

  // Intenta generar una frase nueva (que no sea copia idéntica si es posible)
  const exactSet = new Set(messages.map((m) => m.toLowerCase()));
  let best = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    let cur = pick(starts);
    const out = [cur];
    for (let step = 0; step < 16; step++) {
      const nexts = chain.get(cur.toLowerCase());
      if (!nexts || !nexts.length) break;
      const nxt = pick(nexts);
      if (nxt === null) {
        if (out.length >= 4) break;
        continue;
      }
      out.push(nxt);
      cur = nxt;
    }
    const candidate = out.join(' ');
    best = candidate;
    if (out.length >= 4 && !exactSet.has(candidate.toLowerCase())) break;
  }
  return best || pick(messages);
}

function getTargetJid(message) {
  const ctx = message.message?.extendedTextMessage?.contextInfo;
  if (ctx?.mentionedJid?.length) return ctx.mentionedJid[0];
  if (ctx?.participant) return ctx.participant;
  return null;
}

module.exports = {
  command: '#juez',
  aliases: ['#veredicto', '#debate', '#resumen', '#telenovela', '#noticiero', '#chisme', '#imitar', '#como', '#clon', '#hablacomo'],
  handler: async (message, sock, reply, isGroup, body) => {
    const chat = message.key.remoteJid;
    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const rest = text.slice(cmd.length).trim();

    if (!isGroup) {
      return reply('Este comando está diseñado para grupos (necesita leer las conversaciones del grupo).');
    }

    // 1. #imitar @persona
    if (cmd === '#imitar' || cmd === '#como' || cmd === '#clon' || cmd === '#hablacomo') {
      const targetJid = getTargetJid(message);
      if (!targetJid) {
        return reply('Menciona a alguien o responde a su mensaje. Ejemplo: *#imitar @persona*');
      }
      const { name, messages } = getUserMessages(chat, targetJid);
      if (!messages.length) {
        return reply('Todavía no tengo mensajes guardados de esa persona desde que encendí el bot. Cuando hable un poco más en el grupo ya podré imitarla 🎭');
      }
      const generated = generateMarkovPhrase(messages);
      const favWords = topWords(messages, 3);
      const tag = `@${targetJid.split('@')[0]}`;
      const extra = favWords.length ? `\n_Palabras típicas de ${name || 'esta persona'}: ${favWords.join(', ')}_` : '';
      return sock.sendMessage(
        chat,
        { text: `🎭 *Imitando a ${tag}:*\n\n_"${generated}"_${extra}`, mentions: [targetJid] },
        { quoted: message },
      );
    }

    // 2. #juez [tema]
    if (cmd === '#juez' || cmd === '#veredicto' || cmd === '#debate') {
      const recent = getRecentMessages(chat, 25);
      if (recent.length < 3) {
        return reply('⚖️ Todavía hay muy pocos mensajes recientes para juzgar. ¡Discutan un poco más y llámenme con *#juez*!');
      }

      // Contar participantes más activos recientemente
      const byPerson = new Map();
      for (const m of recent) {
        if (!byPerson.has(m.uid)) byPerson.set(m.uid, { name: m.name, msgs: [] });
        byPerson.get(m.uid).msgs.push(m.text);
      }
      const ranked = [...byPerson.values()].sort((a, b) => b.msgs.length - a.msgs.length);
      const a = ranked[0];
      const b = ranked[1] || null;
      const keywords = topWords(recent, 3);
      const tema = rest || (keywords.length ? `el tema de "${keywords.join(' / ')}"` : 'este drama sin sentido');

      const sentences = [
        'deberá invitar las empanadas o pagar 500 monedas simbólicas',
        'queda condenado a no dejar en visto durante 24 horas',
        'tiene derecho a mandar 3 stickers seguidos sin que nadie se queje',
        'queda oficialmente declarado "El que siempre tiene la razón aunque no la tenga"',
        'deberá pedir disculpas con un audio dramático de 5 segundos',
      ];

      if (!b) {
        return reply(
          `⚖️ *TRIBUNAL SUPREMO DEL GRUPO*\n\n` +
          `Acusado único: *${a.name}* (hablando solo ${a.msgs.length} veces seguidas).\n` +
          `💬 Prueba en acta: _"${pick(a.msgs)}"_\n\n` +
          `👨‍⚖️ *Veredicto:* *${a.name}* gana por abandono del rival, pero queda sentenciado por monólogo excesivo. ¡Caso cerrado! 🔨`,
        );
      }

      const winner = Math.random() < 0.5 ? a : b;
      const loser = winner === a ? b : a;
      const reasons = [
        `su argumento _"${pick(winner.msgs)}"_ dejó sin palabras a la corte`,
        `habló con más convicción (o al menos con más aura)`,
        `el argumento de *${loser.name}* (_"${pick(loser.msgs)}"_) fue declarado puro humo por el jurado`,
        `la bola de cristal del juez confirmó que *${winner.name}* tenía 73% más razón`,
      ];

      const out = [
        '⚖️ *TRIBUNAL SUPREMO DEL GRUPO — CASO CERRADO* 🔨',
        `📌 *Debate:* ${tema}`,
        '',
        `🗣️ *${a.name}* dijo: _"${pick(a.msgs)}"_`,
        `🗣️ *${b.name}* dijo: _"${pick(b.msgs)}"_`,
        '',
        `🏆 *VEREDICTO:* ¡*${winner.name}* tiene la razón!`,
        `📜 *Motivo:* ${pick(reasons)}.`,
        `⛓️ *Sentencia:* *${loser.name}* ${pick(sentences)}.`,
      ].join('\n');
      return reply(out);
    }

    // 3. #resumen / #telenovela / #noticiero
    const recent = getRecentMessages(chat, 60);
    if (recent.length < 4) {
      return reply('📺 Aún no hay suficiente conversación hoy para armar el drama. Hablen un poco más y vuelve a usar *#resumen* o *#noticiero*.');
    }

    const counts = new Map();
    for (const m of recent) {
      if (!counts.has(m.uid)) counts.set(m.uid, { name: m.name, msgs: [] });
      counts.get(m.uid).msgs.push(m.text);
    }
    const cast = [...counts.values()].sort((a, b) => b.msgs.length - a.msgs.length);
    const prota = cast[0];
    const rival = cast[1] || prota;
    const extra = cast[2] || rival;
    const words = topWords(recent, 4);
    const quote1 = prota.msgs.sort((x, y) => y.length - x.length)[0];
    const quote2 = rival.msgs[rival.msgs.length - 1];
    const quote3 = extra.msgs[0];

    if (cmd === '#noticiero') {
      const news = [
        '🚨📺 *NOTICIERO DE ÚLTIMA HORA — SIDA NEWS* 📺🚨',
        '',
        `🔴 *URGENTE:* Hoy se registraron *${recent.length} mensajes* de alta tensión en el grupo.`,
        `🎤 *Protagonista del día:* *${prota.name}* acaparó los micrófonos con *${prota.msgs.length} intervenciones*, declarando ante las cámaras: _"${quote1}"_`,
        `⚡ *Reacción inmediata:* *${rival.name}* no se quedó atrás y respondió en vivo: _"${quote2}"_`,
        words.length ? `📊 *Tendencias del día:* #${words.join(' #')}` : '',
        `🎙️ *Cierre:* Seguiremos informando desde el lugar de los hechos. Devuelvo el pase al estudio.`,
      ].filter(Boolean).join('\n');
      return reply(news);
    }

    // Telenovela dramática (#resumen / #telenovela / #chisme)
    const titles = [
      'Pasión en el Chat', 'Lágrimas de Visto Azul', 'El Secreto del Grupo',
      'Traición a 100 Mbps', 'Amores de Medianoche y Stickers',
    ];
    const ep = Math.floor(Math.random() * 199) + 1;
    const drama = [
      `🌹📺 *CAPÍTULO ${ep}: "${pick(titles)}"* 📺🌹`,
      '',
      `Todo comenzó con aparente calma… hasta que *${prota.name}* irrumpió en escena con *${prota.msgs.length} mensajes* y soltó la bomba que nadie esperaba:`,
      `💬 _"${quote1}"_`,
      '',
      `El silencio se pudo cortar con un cuchillo. *${rival.name}*, visiblemente afectado/a, miró hacia la ventana bajo la lluvia y susurró:`,
      `💬 _"${quote2}"_`,
      '',
      extra !== rival ? `Mientras tanto, desde las sombras, *${extra.name}* observaba todo diciendo: _"${quote3}"_…\n` : '',
      words.length ? `🔥 *Palabras prohibidas del capítulo:* ${words.join(', ')}.` : '',
      '🎻 _¿Lograrán superar este drama? No te pierdas el próximo capítulo mañana a la misma hora…_',
    ].filter(Boolean).join('\n');
    return reply(drama);
  },
};
