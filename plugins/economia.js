'use strict';

// Economía, tienda, pesca, minería y casino estilo Nekotina

const {
  normalizeId, getUser, getAllUsers, checkCooldown, formatTime, fmtMoney, scheduleSave,
} = require('../utils/nekoDb');

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const SHOP_ITEMS = {
  anillo:  { name: '💍 Anillo de compromiso', price: 2500,  desc: 'Necesario para usar #casarse' },
  caña:    { name: '🎣 Caña de pescar',       price: 1200,  desc: 'Desbloquea #pescar con mejores premios' },
  pico:    { name: '⛏️ Pico de hierro',       price: 1500,  desc: 'Desbloquea #minar oro y diamantes' },
  escudo:  { name: '🛡️ Escudo anti-robo',     price: 2000,  desc: 'Bloquea 1 intento de #rob automáticamente' },
  comida:  { name: '🍖 Comida para mascota',  price: 300,   desc: 'Alimenta a tu mascota con #cuidar' },
  vip:     { name: '👑 Membresía VIP',        price: 15000, desc: 'Insignia VIP y +30% ganancias en #work' },
  auto:    { name: '🏎️ Auto deportivo',       price: 25000, desc: 'Lujo visible en tu #perfil' },
  mansion: { name: '🏰 Mansión de lujo',      price: 75000, desc: 'El máximo flex en tu #perfil' },
};

const WORK_JOBS = [
  'trabajaste editando videos para un streamer',
  'vendiste empanadas en la esquina',
  'programaste un bot de WhatsApp por encargo',
  'hiciste de DJ en una fiesta del barrio',
  'arreglaste el WiFi de la vecina',
  'ganaste un torneo local de FIFA',
  'vendiste stickers premium en grupos',
  'trabajaste de repartidor en moto turbo',
  'streameaste 4 horas y te donaron subs',
  'cuidaste el perro de un millonario',
  'armaste una PC gamer con luces RGB',
  'revendiste entradas de un concierto',
  'hiciste diseños de logos en Canva',
  'ganaste una apuesta en Minecraft',
];

const CRIME_OK = [
  'hackeaste la máquina de refrescos del colegio',
  'robaste el WiFi del banco y minaste cripto',
  'vendiste un iPhone hecho de cartón por Marketplace',
  'asaltaste el camión de los helados',
  'colaste a 15 personas en un concierto',
  'revendiste cuentas de Netflix vencidas',
];

const CRIME_FAIL = [
  'te atrapó la policía por subir el robo a TikTok',
  'te tropezaste escapando y pagaste fianza',
  'tu cómplice te vendió por un refresco',
  'activaste la alarma sin querer y te multaron',
];

const FISH_LOOT = [
  { name: '👢 Bota vieja', min: 20, max: 60, w: 20 },
  { name: '🐟 Sardina común', min: 100, max: 220, w: 35 },
  { name: '🐠 Pez tropical', min: 250, max: 450, w: 25 },
  { name: '🐙 Pulpo gigante', min: 500, max: 850, w: 12 },
  { name: '🦈 Tiburón bebé', min: 900, max: 1400, w: 6 },
  { name: '💎 Cofre hundido', min: 1800, max: 3200, w: 2 },
];

const MINE_LOOT = [
  { name: '🪨 Piedra', min: 40, max: 100, w: 25 },
  { name: '⬛ Carbón', min: 150, max: 300, w: 30 },
  { name: '⛓️ Hierro', min: 320, max: 550, w: 22 },
  { name: '🪙 Oro', min: 650, max: 1100, w: 14 },
  { name: '💎 Diamante', min: 1400, max: 2400, w: 7 },
  { name: '🟢 Esmeralda legendaria', min: 2600, max: 4000, w: 2 },
];

function pickWeighted(list) {
  const total = list.reduce((a, b) => a + b.w, 0);
  let r = Math.random() * total;
  for (const item of list) {
    r -= item.w;
    if (r <= 0) return item;
  }
  return list[0];
}

function getMentionedOrQuotedJid(message) {
  const ctx = message.message?.extendedTextMessage?.contextInfo;
  if (ctx?.mentionedJid?.length) return ctx.mentionedJid[0];
  if (ctx?.participant) return ctx.participant;
  return null;
}

function parseAmount(raw, max) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return null;
  if (s === 'all' || s === 'todo' || s === 'max') return Math.floor(max);
  const n = Number(s.replace(/[,.$]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.floor(n);
}

module.exports = {
  command: '#bal',
  aliases: [
    '#cartera', '#dinero', '#wallet', '#daily', '#diario',
    '#work', '#trabajar', '#crime', '#crimen', '#rob', '#robar',
    '#dep', '#depositar', '#with', '#retirar', '#pay', '#dar', '#transferir',
    '#tienda', '#shop', '#comprar', '#buy', '#inv', '#inventario',
    '#pescar', '#fish', '#minar', '#mine',
    '#slots', '#tragamonedas', '#apostar', '#bet', '#cf', '#ruleta',
    '#topdinero', '#richest', '#leaderboard',
  ],
  SHOP_ITEMS,
  handler: async (message, sock, reply, _isGroup, body) => {
    const chat = message.key.remoteJid;
    const senderJid = message.key.participant || chat;
    const user = getUser(senderJid, message.pushName);

    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const args = text.slice(cmd.length).trim().split(/\s+/).filter(Boolean);

    // #bal
    if (cmd === '#bal' || cmd === '#cartera' || cmd === '#dinero' || cmd === '#wallet') {
      const targetJid = getMentionedOrQuotedJid(message);
      const u = targetJid ? getUser(targetJid) : user;
      const total = u.wallet + u.bank;
      return reply(
        `💰 *Cartera de ${u.name}*\n` +
        `• Efectivo: *${fmtMoney(u.wallet)}*\n` +
        `• Banco: *${fmtMoney(u.bank)}*\n` +
        `• Total: *${fmtMoney(total)}*`,
      );
    }

    // #daily
    if (cmd === '#daily' || cmd === '#diario') {
      const left = checkCooldown(user, 'daily', 24 * 60 * 60 * 1000);
      if (left > 0) return reply(`⏳ Ya reclamaste tu recompensa diaria. Vuelve en *${formatTime(left)}*.`);
      user.streak = (user.streak || 0) + 1;
      const bonus = Math.min(user.streak * 150, 1500);
      const reward = randInt(1000, 1600) + bonus;
      user.wallet += reward;
      scheduleSave();
      return reply(`🎁 *Recompensa diaria reclamada*\nRecibiste *${fmtMoney(reward)}*\n🔥 Racha: *${user.streak} días* (+${bonus} bonus)`);
    }

    // #work
    if (cmd === '#work' || cmd === '#trabajar') {
      const left = checkCooldown(user, 'work', 2 * 60 * 1000);
      if (left > 0) return reply(`⏳ Descansa un poco, puedes trabajar de nuevo en *${formatTime(left)}*.`);
      let earn = randInt(220, 680);
      const isVip = (user.inv?.vip || 0) > 0;
      if (isVip) earn = Math.round(earn * 1.3);
      user.wallet += earn;
      scheduleSave();
      return reply(`💼 ${pick(WORK_JOBS)} y ganaste *${fmtMoney(earn)}*${isVip ? ' *(+30% VIP 👑)*' : ''}.`);
    }

    // #crime
    if (cmd === '#crime' || cmd === '#crimen') {
      const left = checkCooldown(user, 'crime', 4 * 60 * 1000);
      if (left > 0) return reply(`🚔 La policía aún te busca. Espera *${formatTime(left)}*.`);
      if (Math.random() < 0.62) {
        const earn = randInt(550, 1450);
        user.wallet += earn;
        scheduleSave();
        return reply(`🕶️ ${pick(CRIME_OK)} y te llevaste *${fmtMoney(earn)}*!`);
      }
      const fine = Math.min(user.wallet, randInt(250, 650));
      user.wallet -= fine;
      scheduleSave();
      return reply(`🚨 ${pick(CRIME_FAIL)}. Perdiste *${fmtMoney(fine)}*.`);
    }

    // #rob @user
    if (cmd === '#rob' || cmd === '#robar') {
      const targetJid = getMentionedOrQuotedJid(message);
      if (!targetJid) return reply('Menciona a alguien o responde a su mensaje. Ejemplo: *#rob @persona*');
      if (normalizeId(targetJid) === user.id) return reply('No puedes robarte a ti mismo 😅');
      const left = checkCooldown(user, 'rob', 5 * 60 * 1000);
      if (left > 0) return reply(`⏳ Espera *${formatTime(left)}* antes de intentar otro robo.`);

      const victim = getUser(targetJid);
      if (victim.wallet < 200) return reply('Esa persona casi no tiene efectivo en cartera (el dinero del banco no se puede robar).');

      if ((victim.inv?.escudo || 0) > 0) {
        victim.inv.escudo -= 1;
        const fine = Math.min(user.wallet, 300);
        user.wallet -= fine;
        scheduleSave();
        return sock.sendMessage(
          chat,
          {
            text: `🛡️ ¡El *Escudo anti-robo* de @${targetJid.split('@')[0]} bloqueó el robo! Perdiste *${fmtMoney(fine)}* en la huida.`,
            mentions: [targetJid],
          },
          { quoted: message },
        );
      }

      if (Math.random() < 0.5) {
        const stolen = Math.max(100, Math.floor(victim.wallet * (0.15 + Math.random() * 0.25)));
        victim.wallet -= stolen;
        user.wallet += stolen;
        scheduleSave();
        return sock.sendMessage(
          chat,
          { text: `🥷 ¡Robo exitoso! Le sacaste *${fmtMoney(stolen)}* a @${targetJid.split('@')[0]} 💨`, mentions: [targetJid] },
          { quoted: message },
        );
      }
      const fine = Math.min(user.wallet, randInt(200, 500));
      user.wallet -= fine;
      victim.wallet += fine;
      scheduleSave();
      return sock.sendMessage(
        chat,
        { text: `🚨 ¡Te atraparon intentando robar a @${targetJid.split('@')[0]}! Tuviste que pagarle *${fmtMoney(fine)}*.`, mentions: [targetJid] },
        { quoted: message },
      );
    }

    // #dep / #with
    if (cmd === '#dep' || cmd === '#depositar') {
      const amt = parseAmount(args[0], user.wallet);
      if (!amt || amt > user.wallet) return reply(`Indica una cantidad válida (o *all*). Tienes *${fmtMoney(user.wallet)}* en efectivo.`);
      user.wallet -= amt;
      user.bank += amt;
      scheduleSave();
      return reply(`🏦 Depositaste *${fmtMoney(amt)}* en tu banco. Ahora tienes *${fmtMoney(user.bank)}* seguros.`);
    }

    if (cmd === '#with' || cmd === '#retirar') {
      const amt = parseAmount(args[0], user.bank);
      if (!amt || amt > user.bank) return reply(`Indica una cantidad válida (o *all*). Tienes *${fmtMoney(user.bank)}* en el banco.`);
      user.bank -= amt;
      user.wallet += amt;
      scheduleSave();
      return reply(`💵 Retiraste *${fmtMoney(amt)}* del banco. Efectivo actual: *${fmtMoney(user.wallet)}*.`);
    }

    // #pay @user <cantidad>
    if (cmd === '#pay' || cmd === '#dar' || cmd === '#transferir') {
      const targetJid = getMentionedOrQuotedJid(message);
      const numArg = args.find((a) => !a.startsWith('@'));
      const amt = parseAmount(numArg, user.wallet);
      if (!targetJid || !amt) return reply('Usa: *#pay @persona 500* (o responde a su mensaje con *#pay 500*).');
      if (normalizeId(targetJid) === user.id) return reply('No puedes transferirte a ti mismo.');
      if (amt > user.wallet) return reply(`No tienes suficiente efectivo. Tienes *${fmtMoney(user.wallet)}*.`);
      const target = getUser(targetJid);
      user.wallet -= amt;
      target.wallet += amt;
      scheduleSave();
      return sock.sendMessage(
        chat,
        { text: `💸 Transferiste *${fmtMoney(amt)}* a @${targetJid.split('@')[0]}.`, mentions: [targetJid] },
        { quoted: message },
      );
    }

    // #tienda
    if (cmd === '#tienda' || cmd === '#shop') {
      const lines = Object.entries(SHOP_ITEMS).map(
        ([id, it]) => `• *${id}* — ${it.name} (${fmtMoney(it.price)})\n  _${it.desc}_`,
      );
      return reply(`🛒 *TIENDA DE SIDA BOT*\n\n${lines.join('\n')}\n\nUsa *#comprar <nombre>* (ej: *#comprar caña*)`);
    }

    // #comprar <item>
    if (cmd === '#comprar' || cmd === '#buy') {
      const key = (args[0] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const matchKey = Object.keys(SHOP_ITEMS).find((k) => k.normalize('NFD').replace(/[\u0300-\u036f]/g, '') === key);
      if (!matchKey) return reply('Ese objeto no existe. Mira la lista con *#tienda*.');
      const item = SHOP_ITEMS[matchKey];
      if (user.wallet < item.price) return reply(`Te faltan monedas. Cuesta *${fmtMoney(item.price)}* y tienes *${fmtMoney(user.wallet)}* en efectivo.`);
      user.wallet -= item.price;
      user.inv[matchKey] = (user.inv[matchKey] || 0) + 1;
      scheduleSave();
      return reply(`✅ Compraste ${item.name} por *${fmtMoney(item.price)}*. Usa *#inv* para ver tu inventario.`);
    }

    // #inv
    if (cmd === '#inv' || cmd === '#inventario') {
      const entries = Object.entries(user.inv || {}).filter(([, qty]) => qty > 0);
      if (!entries.length) return reply('🎒 Tu inventario está vacío. Compra algo en *#tienda*.');
      const lines = entries.map(([k, q]) => `• ${SHOP_ITEMS[k]?.name || k} × *${q}*`);
      return reply(`🎒 *Inventario de ${user.name}*\n\n${lines.join('\n')}`);
    }

    // #pescar
    if (cmd === '#pescar' || cmd === '#fish') {
      if (!(user.inv?.['caña'] > 0)) return reply('🎣 Necesitas una caña para pescar. Cómprala con *#comprar caña* (1,200 monedas).');
      const left = checkCooldown(user, 'fish', 90 * 1000);
      if (left > 0) return reply(`⏳ Espera *${formatTime(left)}* para volver a pescar.`);
      const loot = pickWeighted(FISH_LOOT);
      const earn = randInt(loot.min, loot.max);
      user.wallet += earn;
      scheduleSave();
      return reply(`🎣 Pescaste *${loot.name}* y lo vendiste por *${fmtMoney(earn)}*!`);
    }

    // #minar
    if (cmd === '#minar' || cmd === '#mine') {
      if (!(user.inv?.pico > 0)) return reply('⛏️ Necesitas un pico para minar. Cómpralo con *#comprar pico* (1,500 monedas).');
      const left = checkCooldown(user, 'mine', 2 * 60 * 1000);
      if (left > 0) return reply(`⏳ Espera *${formatTime(left)}* antes de volver a la mina.`);
      const loot = pickWeighted(MINE_LOOT);
      const earn = randInt(loot.min, loot.max);
      user.wallet += earn;
      scheduleSave();
      return reply(`⛏️ Minaste *${loot.name}* y ganaste *${fmtMoney(earn)}*!`);
    }

    // #slots <apuesta>
    if (cmd === '#slots' || cmd === '#tragamonedas') {
      const bet = parseAmount(args[0], Math.min(user.wallet, 10000));
      if (!bet || bet < 50) return reply('Usa: *#slots 200* (apuesta mínima: 50, máxima: 10,000).');
      if (bet > 10000) return reply('Apuesta máxima en tragamonedas: *10,000*.');
      if (bet > user.wallet) return reply(`No tienes suficiente efectivo (*${fmtMoney(user.wallet)}*).`);

      const syms = ['🍒', '🍋', '🍇', '🔔', '💎', '7️⃣'];
      const r = [pick(syms), pick(syms), pick(syms)];
      let mult = 0;
      if (r[0] === r[1] && r[1] === r[2]) mult = r[0] === '7️⃣' ? 15 : r[0] === '💎' ? 10 : 5;
      else if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) mult = 2;

      user.wallet -= bet;
      const win = bet * mult;
      user.wallet += win;
      scheduleSave();

      const header = `🎰 [ ${r.join(' | ')} ] 🎰`;
      if (mult > 0) return reply(`${header}\n\n🎉 ¡GANASTE x${mult}! Recibes *${fmtMoney(win)}* 🔥`);
      return reply(`${header}\n\n💀 Perdiste *${fmtMoney(bet)}*. ¡Intenta otra vez!`);
    }

    // #apostar <cantidad>
    if (cmd === '#apostar' || cmd === '#bet' || cmd === '#cf') {
      const bet = parseAmount(args[0], Math.min(user.wallet, 20000));
      if (!bet || bet < 50) return reply('Usa: *#apostar 500* (o *#apostar all*). Mínimo 50.');
      if (bet > 20000) return reply('Apuesta máxima: *20,000*.');
      if (bet > user.wallet) return reply(`No tienes suficiente efectivo (*${fmtMoney(user.wallet)}*).`);

      if (Math.random() < 0.5) {
        user.wallet += bet;
        scheduleSave();
        return reply(`🪙 ¡Doble o nada! *GANASTE* *${fmtMoney(bet)}* 🔥\nCartera: *${fmtMoney(user.wallet)}*`);
      }
      user.wallet -= bet;
      scheduleSave();
      return reply(`🪙 ¡Doble o nada! *PERDISTE* *${fmtMoney(bet)}* 💀\nCartera: *${fmtMoney(user.wallet)}*`);
    }

    // #ruleta <cantidad> <rojo|negro|verde>
    if (cmd === '#ruleta') {
      const bet = parseAmount(args[0], Math.min(user.wallet, 15000));
      const color = (args[1] || '').toLowerCase();
      if (!bet || !['rojo', 'negro', 'verde'].includes(color)) {
        return reply('Usa: *#ruleta 500 rojo* (colores: *rojo*, *negro* x2, *verde* x14).');
      }
      if (bet > user.wallet) return reply(`No tienes suficiente efectivo (*${fmtMoney(user.wallet)}*).`);

      const roll = Math.floor(Math.random() * 37); // 0=verde, 1-18=rojo, 19-36=negro
      const landed = roll === 0 ? 'verde' : roll <= 18 ? 'rojo' : 'negro';
      const icon = landed === 'verde' ? '🟢' : landed === 'rojo' ? '🔴' : '⚫';

      user.wallet -= bet;
      if (landed === color) {
        const mult = color === 'verde' ? 14 : 2;
        const win = bet * mult;
        user.wallet += win;
        scheduleSave();
        return reply(`🎡 La ruleta cayó en ${icon} *${landed.toUpperCase()}* (${roll})\n🎉 ¡GANASTE x${mult}! *${fmtMoney(win)}* 🔥`);
      }
      scheduleSave();
      return reply(`🎡 La ruleta cayó en ${icon} *${landed.toUpperCase()}* (${roll})\n💀 Perdiste *${fmtMoney(bet)}*.`);
    }

    // #topdinero
    if (cmd === '#topdinero' || cmd === '#richest' || cmd === '#leaderboard') {
      const top = getAllUsers()
        .map((u) => ({ name: u.name || u.id, total: (u.wallet || 0) + (u.bank || 0) }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 10);
      if (!top.length) return reply('Todavía nadie tiene dinero registrado. Usa *#daily* o *#work*!');
      const medals = ['🥇', '🥈', '🥉'];
      const lines = top.map((u, i) => `${medals[i] || `${i + 1}.`} *${u.name}* — ${fmtMoney(u.total)}`);
      return reply(`🏆 *TOP MILLONARIOS DE SIDA BOT*\n\n${lines.join('\n')}`);
    }
  },
};
