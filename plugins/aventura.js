'use strict';

// Historias interactivas ("Elige tu propia aventura"):
//   #aventura [1|2|3] -> inicia una aventura (por chat+usuario)
//   #1 / #2           -> elige la opción 1 o 2
//   #aventura salir   -> abandona la aventura actual

const { getUser, fmtMoney, scheduleSave } = require('../utils/nekoDb');

const STORIES = [
  {
    id: 1,
    title: '🚪 La Puerta del Sótano',
    start: 'inicio',
    nodes: {
      inicio: {
        text: 'Son las 3:14 AM. Se fue la luz en tu casa y escuchas a alguien tarareando una canción de reggaetón desde el sótano… pero tú vives solo.',
        opts: [
          { label: 'Bajar al sótano con la linterna del celular', next: 'bajar' },
          { label: 'Poner seguro a tu cuarto y gritar "¿Quién anda ahí?"', next: 'gritar' },
        ],
      },
      bajar: {
        text: 'Bajas despacio. Al fondo ves una puerta roja entreabierta con humo verde saliendo por debajo y una nota que dice "NO ENTRAR".',
        opts: [
          { label: 'Abrir la puerta de golpe como película de acción', next: 'puerta' },
          { label: 'Correr hacia la calle sin mirar atrás', next: 'correr' },
        ],
      },
      gritar: {
        text: 'Gritas con toda tu fuerza. El tarareo se detiene en seco… y luego te llega un WhatsApp de un número desconocido: "Baja que traje pizza".',
        opts: [
          { label: 'Bajar porque pizza gratis es pizza gratis', next: 'pizza' },
          { label: 'Bloquear el número y saltar por la ventana (1er piso)', next: 'correr' },
        ],
      },
      puerta: {
        text: 'Abres la puerta y encuentras a un mapache con gafas de sol minando Bitcoin en tu PC vieja. Te ofrece dividir las ganancias 50/50 si guardas el secreto.',
        opts: [
          { label: 'Aceptar el trato con el mapache empresario', next: 'fin_rico' },
          { label: 'Desenchufar la PC para ahorrar luz', next: 'fin_troll' },
        ],
      },
      pizza: {
        end: true,
        reward: 900,
        text: '🍕 *FINAL ÉPICO:* Era tu vecino que se confundió de sótano en el apagón y te regaló media pizza familiar + un billete por el susto.',
      },
      correr: {
        end: true,
        reward: 250,
        text: '🏃 *FINAL SOBREVIVIENTE:* Corriste en pijama 4 cuadras. Sobreviviste, perdiste la dignidad, pero te encontraste unas monedas tiradas en la acera.',
      },
      fin_rico: {
        end: true,
        reward: 1500,
        text: '🦝💰 *FINAL SECRETO:* Tú y el mapache ahora son socios millonarios. Te transfirió tu primera parte de las ganancias.',
      },
      fin_troll: {
        end: true,
        reward: 0,
        text: '💀 *FINAL MALO:* El mapache se indignó, te mordió el dedo gordo del pie y se llevó tu cargador de carga rápida.',
      },
    },
  },
  {
    id: 2,
    title: '🛸 Atrapado en la Tienda a las 2 AM',
    start: 'inicio',
    nodes: {
      inicio: {
        text: 'Entraste a comprar un refresco a las 2 AM. El cajero te mira fijo, presiona un botón rojo debajo del mostrador y las puertas se cierran con seguro.',
        opts: [
          { label: 'Preguntarle calmado qué está pasando', next: 'hablar' },
          { label: 'Esconderte detrás de las cajas de papas fritas', next: 'esconder' },
        ],
      },
      hablar: {
        text: 'El cajero se quita la gorra: resulta que es un viajero del tiempo y necesita a alguien que distraiga a la policía temporal 30 segundos.',
        opts: [
          { label: 'Ayudarlo fingiendo un baile de TikTok en la entrada', next: 'fin_heroe' },
          { label: 'Pedirle los números de la lotería primero', next: 'fin_loteria' },
        ],
      },
      esconder: {
        text: 'Desde el pasillo ves que entra un gato gigante hablando español perfecto preguntando por "el elegido del WiFi".',
        opts: [
          { label: 'Salir y decir "Sí, soy yo"', next: 'fin_gato' },
          { label: 'Quedarte quieto comiendo Doritos en silencio', next: 'fin_doritos' },
        ],
      },
      fin_heroe: {
        end: true,
        reward: 1200,
        text: '🕺⏳ *FINAL LEYENDA:* Tu baile confundió tanto a los agentes temporales que el cajero escapó y te dejó una bolsa llena de monedas del futuro.',
      },
      fin_loteria: {
        end: true,
        reward: 0,
        text: '💀 *FINAL TROLL:* Te dio los números… pero del año 1987. La policía temporal te dejó haciendo inventario toda la noche.',
      },
      fin_gato: {
        end: true,
        reward: 1400,
        text: '🐱👑 *FINAL SECRETO:* El gato te nombró Embajador Supremo de los Memes y te premió con monedas reales.',
      },
      fin_doritos: {
        end: true,
        reward: 300,
        text: '🧀 *FINAL CHILL:* Nadie te vio, te comiste 3 bolsas de Doritos y al amanecer abrieron la puerta. Nada mal.',
      },
    },
  },
  {
    id: 3,
    title: '💻 El Hackeo al Servidor del Grupo',
    start: 'inicio',
    nodes: {
      inicio: {
        text: 'Te llega un mensaje misterioso: "Tengo todos los audios vergonzosos del grupo. Tienes 60 segundos para decidir qué hacer".',
        opts: [
          { label: 'Rastrear la IP usando tus conocimientos de YouTube', next: 'rastrear' },
          { label: 'Mandarle un sticker de Calamardo para confundirlo', next: 'sticker' },
        ],
      },
      rastrear: {
        text: 'Logras rastrear la señal… ¡viene desde la casa de alguien del mismo grupo! Tienes dos opciones antes de que filtre todo:',
        opts: [
          { label: 'Cortarle el internet con un ataque de memes masivos', next: 'fin_hacker' },
          { label: 'Exponerlo públicamente en el chat', next: 'fin_chisme' },
        ],
      },
      sticker: {
        text: 'El hacker se ríe tanto con tu sticker que te ofrece unirte a su banda o jugar un piedra-papel-tijera por los audios.',
        opts: [
          { label: 'Aceptar el duelo por los audios', next: 'fin_duelo' },
          { label: 'Fingir que te unes y borrarle el disco duro', next: 'fin_hacker' },
        ],
      },
      fin_hacker: {
        end: true,
        reward: 1300,
        text: '🕶️💻 *FINAL HACKER PRO:* Salvaste al grupo entero, recuperaste los audios y todos te hicieron una colecta de agradecimiento.',
      },
      fin_chisme: {
        end: true,
        reward: 600,
        text: '🍿 *FINAL DRAMA:* Se armó un chisme histórico de 400 mensajes en el grupo. Al menos ganaste respeto y unas monedas.',
      },
      fin_duelo: {
        end: true,
        reward: 0,
        text: '💀 *FINAL CAÓTICO:* Sacaste tijera, él sacó piedra. Ahora tu audio cantando en la ducha es el nuevo tono del grupo.',
      },
    },
  },
];

// Sesiones activas: `${chat}|${senderId}` -> { story, nodeId, timer }
const sessions = new Map();
const SESSION_TTL_MS = 5 * 60 * 1000;

function clearSession(key) {
  const s = sessions.get(key);
  if (s) clearTimeout(s.timer);
  sessions.delete(key);
}

function renderNode(story, node) {
  if (node.end) return `${story.title}\n\n${node.text}`;
  return [
    `📖 *${story.title}*`,
    '',
    node.text,
    '',
    `*#1* — ${node.opts[0].label}`,
    `*#2* — ${node.opts[1].label}`,
    '',
    '_Responde con *#1* o *#2* para elegir_',
  ].join('\n');
}

module.exports = {
  command: '#aventura',
  aliases: ['#historia', '#1', '#2'],
  handler: async (message, sock, reply, _isGroup, body) => {
    const chat = message.key.remoteJid;
    const senderJid = message.key.participant || chat;
    const senderId = senderJid.replace(/:\d+@/, '@');
    const key = `${chat}|${senderId}`;

    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const rest = text.slice(cmd.length).trim().toLowerCase();

    if (cmd === '#1' || cmd === '#2') {
      const s = sessions.get(key);
      if (!s) return; // si no tiene aventura activa, no molestar
      const node = s.story.nodes[s.nodeId];
      const choice = node?.opts?.[cmd === '#1' ? 0 : 1];
      if (!choice) return clearSession(key);

      const nextNode = s.story.nodes[choice.next];
      if (!nextNode) return clearSession(key);

      if (nextNode.end) {
        clearSession(key);
        let bonusLine = '';
        if (nextNode.reward > 0) {
          const u = getUser(senderJid, message.pushName);
          u.wallet += nextNode.reward;
          scheduleSave();
          bonusLine = `\n\n🎁 Recompensa: *+${fmtMoney(nextNode.reward)}*`;
        }
        return reply(`${renderNode(s.story, nextNode)}${bonusLine}`);
      }

      clearTimeout(s.timer);
      s.nodeId = choice.next;
      s.timer = setTimeout(() => clearSession(key), SESSION_TTL_MS);
      s.timer.unref?.();
      return reply(renderNode(s.story, nextNode));
    }

    // #aventura / #historia
    if (rest === 'salir' || rest === 'cancelar') {
      clearSession(key);
      return reply('Saliste de la aventura.');
    }

    const num = Number(rest);
    const story = (num >= 1 && num <= STORIES.length)
      ? STORIES[num - 1]
      : STORIES[Math.floor(Math.random() * STORIES.length)];

    clearSession(key);
    const timer = setTimeout(() => clearSession(key), SESSION_TTL_MS);
    timer.unref?.();
    sessions.set(key, { story, nodeId: story.start, timer });

    return reply(renderNode(story, story.nodes[story.start]));
  },
};
