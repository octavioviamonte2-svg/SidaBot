'use strict';

// Social estilo Nekotina: #perfil, #nivel, #bio, #topnivel, #casarse/#aceptar/#divorcio, #adoptar/#mascota/#cuidar

const {
  normalizeId, getUser, getAllUsers, xpForNextLevel, checkCooldown, formatTime, fmtMoney, scheduleSave,
} = require('../utils/nekoDb');

const PET_TYPES = {
  gato:    { emoji: '🐱', label: 'Gato' },
  perro:   { emoji: '🐶', label: 'Perro' },
  zorro:   { emoji: '🦊', label: 'Zorro' },
  dragon:  { emoji: '🐉', label: 'Dragón' },
  hamster: { emoji: '🐹', label: 'Hámster' },
  panda:   { emoji: '🐼', label: 'Panda' },
};
const PET_COST = 1000;

// Propuestas de matrimonio pendientes: targetId -> { fromId, fromJid, fromName, chat, timer }
const proposals = new Map();

function progressBar(cur, max) {
  const pct = Math.min(1, Math.max(0, cur / (max || 1)));
  const filled = Math.round(pct * 10);
  return '▓'.repeat(filled) + '░'.repeat(10 - filled);
}

function getMentionedOrQuotedJid(message) {
  const ctx = message.message?.extendedTextMessage?.contextInfo;
  if (ctx?.mentionedJid?.length) return ctx.mentionedJid[0];
  if (ctx?.participant) return ctx.participant;
  return null;
}

module.exports = {
  command: '#perfil',
  aliases: [
    '#profile', '#nivel', '#rank', '#bio', '#topnivel', '#toplevel',
    '#casarse', '#marry', '#aceptar', '#rechazar', '#divorcio', '#divorce',
    '#adoptar', '#mascota', '#pet', '#cuidar', '#feedpet', '#jugarpet',
  ],
  handler: async (message, sock, reply, _isGroup, body) => {
    const chat = message.key.remoteJid;
    const senderJid = message.key.participant || chat;
    const user = getUser(senderJid, message.pushName);

    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const rest = text.slice(cmd.length).trim();

    // #perfil / #nivel
    if (cmd === '#perfil' || cmd === '#profile' || cmd === '#nivel' || cmd === '#rank') {
      const targetJid = getMentionedOrQuotedJid(message);
      const u = targetJid ? getUser(targetJid) : user;
      const need = xpForNextLevel(u.level);
      const badges = [];
      if ((u.inv?.vip || 0) > 0) badges.push('👑 VIP');
      if ((u.inv?.auto || 0) > 0) badges.push('🏎️');
      if ((u.inv?.mansion || 0) > 0) badges.push('🏰');
      if ((u.inv?.escudo || 0) > 0) badges.push('🛡️');

      const partner = u.marriedTo ? getUser(u.marriedTo).name : 'Soltero/a';
      const petLine = u.pet
        ? `${PET_TYPES[u.pet.type]?.emoji || '🐾'} *${u.pet.name}* (Nv. ${u.pet.level})`
        : 'Sin mascota _(usa #adoptar)_';

      const card = [
        `🪪 *PERFIL DE ${u.name.toUpperCase()}* ${badges.join(' ')}`,
        `_"${u.bio}"_`,
        '',
        `⭐ *Nivel ${u.level}* — [${progressBar(u.xp, need)}] ${u.xp}/${need} XP`,
        `💰 *Dinero:* ${fmtMoney(u.wallet + u.bank)} _(Efectivo: ${fmtMoney(u.wallet)} | Banco: ${fmtMoney(u.bank)})_`,
        `💍 *Pareja:* ${partner}`,
        `🐾 *Mascota:* ${petLine}`,
        `💬 *Mensajes activos:* ${u.messages || 0}`,
      ].join('\n');
      return reply(card);
    }

    // #bio <texto>
    if (cmd === '#bio') {
      if (!rest) return reply('Escribe tu nueva biografía. Ejemplo: *#bio Fan del shitpost y el café*');
      if (rest.length > 90) return reply('Máximo 90 caracteres para la biografía.');
      user.bio = rest;
      scheduleSave();
      return reply(`✅ Biografía actualizada:\n_"${rest}"_`);
    }

    // #topnivel
    if (cmd === '#topnivel' || cmd === '#toplevel') {
      const top = getAllUsers()
        .sort((a, b) => (b.level - a.level) || (b.xp - a.xp))
        .slice(0, 10);
      if (!top.length) return reply('Aún no hay niveles registrados.');
      const medals = ['🥇', '🥈', '🥉'];
      const lines = top.map((u, i) => `${medals[i] || `${i + 1}.`} *${u.name}* — Nv. *${u.level}* (${u.xp} XP)`);
      return reply(`🏆 *TOP NIVELES DE SIDA BOT*\n\n${lines.join('\n')}`);
    }

    // #casarse @user
    if (cmd === '#casarse' || cmd === '#marry') {
      const targetJid = getMentionedOrQuotedJid(message);
      if (!targetJid) return reply('Menciona a alguien o responde a su mensaje. Ejemplo: *#casarse @persona*');
      const targetId = normalizeId(targetJid);
      if (targetId === user.id) return reply('No puedes casarte contigo mismo 😅');
      if (user.marriedTo) return reply('Ya estás casado/a. Usa *#divorcio* primero si quieres cambiar de pareja.');
      const target = getUser(targetJid);
      if (target.marriedTo) return reply('Esa persona ya está casada 💔');
      if (!(user.inv?.anillo > 0)) {
        return reply('💍 Necesitas un anillo para pedir matrimonio. Cómpralo con *#comprar anillo* (2,500 monedas).');
      }

      const old = proposals.get(targetId);
      if (old) clearTimeout(old.timer);
      const timer = setTimeout(() => proposals.delete(targetId), 2 * 60 * 1000);
      timer.unref?.();
      proposals.set(targetId, { fromId: user.id, fromJid: senderJid, fromName: user.name, chat, timer });

      return sock.sendMessage(
        chat,
        {
          text: `💍 *@${senderJid.split('@')[0]}* le está pidiendo matrimonio a *@${targetJid.split('@')[0]}*!\n\nEscribe *#aceptar* o *#rechazar* (tienes 2 minutos).`,
          mentions: [senderJid, targetJid],
        },
        { quoted: message },
      );
    }

    // #aceptar / #rechazar
    if (cmd === '#aceptar' || cmd === '#rechazar') {
      const prop = proposals.get(user.id);
      if (!prop) return reply('No tienes ninguna propuesta de matrimonio pendiente.');
      clearTimeout(prop.timer);
      proposals.delete(user.id);

      if (cmd === '#rechazar') {
        return sock.sendMessage(
          chat,
          { text: `💔 @${senderJid.split('@')[0]} rechazó la propuesta de @${prop.fromJid.split('@')[0]}. Soldado caído 🪦`, mentions: [senderJid, prop.fromJid] },
          { quoted: message },
        );
      }

      const proposer = getUser(prop.fromJid);
      if (!(proposer.inv?.anillo > 0)) return reply('El anillo ya no está en el inventario del pretendiente.');
      proposer.inv.anillo -= 1;
      proposer.marriedTo = user.id;
      proposer.marriedAt = Date.now();
      user.marriedTo = proposer.id;
      user.marriedAt = Date.now();
      scheduleSave();

      return sock.sendMessage(
        chat,
        {
          text: `🎉💍 *¡VIVAN LOS NOVIOS!* 💍🎉\n\n@${prop.fromJid.split('@')[0]} ❤️ @${senderJid.split('@')[0]} ahora están oficialmente casados en *Sida Bot*!`,
          mentions: [prop.fromJid, senderJid],
        },
        { quoted: message },
      );
    }

    // #divorcio
    if (cmd === '#divorcio' || cmd === '#divorce') {
      if (!user.marriedTo) return reply('No estás casado/a con nadie.');
      const ex = getUser(user.marriedTo);
      ex.marriedTo = null;
      ex.marriedAt = null;
      user.marriedTo = null;
      user.marriedAt = null;
      scheduleSave();
      return reply(`💔 Te divorciaste oficialmente de *${ex.name}*. Ahora vuelves a estar soltero/a.`);
    }

    // #adoptar <tipo> <nombre>
    if (cmd === '#adoptar') {
      if (user.pet) return reply(`Ya tienes una mascota (${PET_TYPES[user.pet.type]?.emoji || '🐾'} *${user.pet.name}*). Usa *#mascota* o *#cuidar*.`);
      const parts = rest.split(/\s+/).filter(Boolean);
      const typeKey = (parts[0] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const petName = parts.slice(1).join(' ').trim();
      if (!PET_TYPES[typeKey] || !petName) {
        const list = Object.entries(PET_TYPES).map(([k, v]) => `${v.emoji} ${k}`).join(' | ');
        return reply(`Adopta una mascota por *${fmtMoney(PET_COST)}*:\n*#adoptar <tipo> <nombre>*\nTipos: ${list}\nEjemplo: *#adoptar gato Michi*`);
      }
      if (user.wallet < PET_COST) return reply(`Adoptar cuesta *${fmtMoney(PET_COST)}* y tienes *${fmtMoney(user.wallet)}* en efectivo.`);
      user.wallet -= PET_COST;
      user.pet = { type: typeKey, name: petName.slice(0, 24), level: 1, xp: 0, mood: 100 };
      scheduleSave();
      const info = PET_TYPES[typeKey];
      return reply(`🎉 Adoptaste a ${info.emoji} *${user.pet.name}* (${info.label})!\nCuídalo con *#cuidar* para subirlo de nivel y ganar monedas.`);
    }

    // #mascota
    if (cmd === '#mascota' || cmd === '#pet') {
      if (!user.pet) return reply('No tienes mascota todavía. Usa *#adoptar gato Michi* para adoptar una.');
      const info = PET_TYPES[user.pet.type] || { emoji: '🐾', label: 'Mascota' };
      const need = user.pet.level * 50;
      return reply(
        `${info.emoji} *${user.pet.name}* _(${info.label})_\n` +
        `• Nivel: *${user.pet.level}* [${progressBar(user.pet.xp, need)}] ${user.pet.xp}/${need} XP\n` +
        `• Ánimo: *${user.pet.mood}%* ❤️\n\n` +
        `Usa *#cuidar* para jugar y alimentarlo.`,
      );
    }

    // #cuidar
    if (cmd === '#cuidar' || cmd === '#feedpet' || cmd === '#jugarpet') {
      if (!user.pet) return reply('No tienes mascota todavía. Usa *#adoptar gato Michi*.');
      const left = checkCooldown(user, 'pet', 3 * 60 * 1000);
      if (left > 0) return reply(`⏳ Tu mascota está descansando. Vuelve en *${formatTime(left)}*.`);

      const usedFood = (user.inv?.comida || 0) > 0;
      if (usedFood) user.inv.comida -= 1;
      const xpGain = usedFood ? 35 : 18;
      const coins = (usedFood ? 220 : 120) + user.pet.level * 30;
      user.pet.xp += xpGain;
      user.pet.mood = Math.min(100, (user.pet.mood || 80) + 15);
      user.wallet += coins;

      let lvlMsg = '';
      if (user.pet.xp >= user.pet.level * 50) {
        user.pet.xp -= user.pet.level * 50;
        user.pet.level += 1;
        lvlMsg = `\n🎉 ¡*${user.pet.name}* subió a *Nivel ${user.pet.level}*!`;
      }
      scheduleSave();
      const info = PET_TYPES[user.pet.type] || { emoji: '🐾' };
      return reply(
        `${info.emoji} Jugaste con *${user.pet.name}*${usedFood ? ' y le diste 🍖 comida' : ''}!\n` +
        `• +${xpGain} XP | Encontró *${fmtMoney(coins)}* para ti.${lvlMsg}`,
      );
    }
  },
};
