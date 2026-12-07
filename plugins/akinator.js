'use strict';

// Akinator interactivo 100% local e instantáneo:
//   #akinator / #aki -> empieza una partida (piensa en un personaje famoso)
//   #si / #no / #nose -> responde a las preguntas del genio
//   #aki salir        -> termina la partida

const QUESTIONS = [
  { key: 'real',       text: '¿Tu personaje es una persona *real* (no ficticia)?' },
  { key: 'streamer',   text: '¿Es famoso principalmente como *streamer o YouTuber*?' },
  { key: 'anime',      text: '¿Es un personaje de *anime*?' },
  { key: 'game',       text: '¿Es un personaje de *videojuegos*?' },
  { key: 'cartoon',    text: '¿Es de una *caricatura o película animada* occidental?' },
  { key: 'hispanic',   text: '¿Habla *español* (es de España o Latinoamérica)?' },
  { key: 'sport',      text: '¿Es famoso por el *deporte* (fútbol, etc.)?' },
  { key: 'music',      text: '¿Es *cantante o músico*?' },
  { key: 'hero',       text: '¿Es un *superhéroe* o tiene superpoderes de combate?' },
  { key: 'human',      text: '¿Es un ser *humano* (o parece humano normal)?' },
  { key: 'villain',    text: '¿Es un *villano*, antihéroe o tiene fama de enojón/gritón?' },
  { key: 'spain',      text: '¿Es de *España*?' },
  { key: 'latam',      text: '¿Es de *Latinoamérica*?' },
  { key: 'glasses',    text: '¿Suele usar *lentes/gafas*, máscara o casco icónico?' },
  { key: 'animal',     text: '¿Es un *animal* o criatura no humana?' },
  { key: 'blonde',     text: '¿Tiene cabello *rubio, amarillo o blanco* (o es amarillo)?' },
  { key: 'beard',      text: '¿Tiene *barba* o bigote muy reconocible?' },
  { key: 'rich',       text: '¿Es famoso por ser *multimillonario* o regalar dinero?' },
];

// Cada personaje tiene etiquetas verdaderas en `t` (lo que no está en `t` es false)
const CHARACTERS = [
  // Streamers & YouTubers
  { name: 'Ibai Llanos',      desc: 'Streamer español',                  t: ['real', 'streamer', 'hispanic', 'human', 'spain', 'beard'] },
  { name: 'ElXokas',          desc: 'Streamer español',                  t: ['real', 'streamer', 'hispanic', 'human', 'spain', 'glasses', 'villain', 'beard'] },
  { name: 'IlloJuan',         desc: 'Streamer español',                  t: ['real', 'streamer', 'hispanic', 'human', 'spain', 'beard'] },
  { name: 'El Rubius',        desc: 'Streamer / YouTuber',               t: ['real', 'streamer', 'hispanic', 'human', 'spain', 'blonde'] },
  { name: 'AuronPlay',        desc: 'Streamer español',                  t: ['real', 'streamer', 'hispanic', 'human', 'spain', 'beard', 'villain'] },
  { name: 'Spreen',           desc: 'Streamer argentino',                t: ['real', 'streamer', 'hispanic', 'human', 'latam'] },
  { name: 'Fernanfloo',       desc: 'YouTuber salvadoreño',              t: ['real', 'streamer', 'hispanic', 'human', 'latam', 'glasses'] },
  { name: 'IShowSpeed',       desc: 'Streamer estadounidense',           t: ['real', 'streamer', 'human', 'villain', 'sport'] },
  { name: 'MrBeast',          desc: 'YouTuber multimillonario',          t: ['real', 'streamer', 'human', 'rich', 'beard'] },

  // Anime
  { name: 'Goku',             desc: 'Protagonista de Dragon Ball',       t: ['anime', 'hero', 'human', 'blonde'] },
  { name: 'Vegeta',           desc: 'Príncipe de los Saiyajin',          t: ['anime', 'hero', 'human', 'villain'] },
  { name: 'Naruto Uzumaki',   desc: 'Ninja de Konoha',                   t: ['anime', 'hero', 'human', 'blonde'] },
  { name: 'Monkey D. Luffy',  desc: 'Capitán de los Sombrero de Paja',   t: ['anime', 'hero', 'human'] },
  { name: 'Satoru Gojo',      desc: 'Hechicero de Jujutsu Kaisen',       t: ['anime', 'hero', 'human', 'glasses', 'blonde'] },
  { name: 'Levi Ackerman',    desc: 'Capitán de Attack on Titan',        t: ['anime', 'hero', 'human', 'villain'] },
  { name: 'Pikachu',          desc: 'Pokémon eléctrico',                 t: ['anime', 'game', 'animal', 'blonde', 'hero'] },

  // Videojuegos
  { name: 'Steve (Minecraft)',desc: 'Protagonista de Minecraft',         t: ['game', 'human', 'beard'] },
  { name: 'Super Mario',      desc: 'Fontanero de Nintendo',             t: ['game', 'human', 'beard', 'hero'] },
  { name: 'Sonic',            desc: 'Erizo azul supersónico',            t: ['game', 'animal', 'hero'] },
  { name: 'Kratos',           desc: 'Dios de la Guerra (God of War)',    t: ['game', 'human', 'beard', 'villain', 'hero'] },
  { name: 'CJ (GTA San Andreas)', desc: 'Carl Johnson de Grove Street',  t: ['game', 'human', 'villain'] },

  // Caricaturas / Cine / Memes
  { name: 'Bob Esponja',      desc: 'Vive en una piña debajo del mar',   t: ['cartoon', 'animal', 'blonde'] },
  { name: 'Calamardo',        desc: 'Vecino gruñón de Bob Esponja',      t: ['cartoon', 'animal', 'villain'] },
  { name: 'Shrek',            desc: 'Ogro del pantano',                  t: ['cartoon', 'animal', 'villain', 'hero'] },
  { name: 'Homero Simpson',   desc: 'Padre de Los Simpson',              t: ['cartoon', 'human', 'blonde', 'beard'] },
  { name: 'Spider-Man',       desc: 'Superhéroe arácnido de Marvel',     t: ['hero', 'human', 'glasses'] },
  { name: 'Batman',           desc: 'Caballero de la Noche',             t: ['hero', 'human', 'glasses', 'rich', 'villain'] },
  { name: 'Darth Vader',      desc: 'Señor Sith de Star Wars',           t: ['hero', 'human', 'glasses', 'villain'] },

  // Deporte / Música / Celebridades
  { name: 'Lionel Messi',     desc: 'Futbolista argentino',              t: ['real', 'hispanic', 'sport', 'human', 'latam', 'beard', 'rich'] },
  { name: 'Cristiano Ronaldo',desc: 'Futbolista portugués (SIUUU)',      t: ['real', 'sport', 'human', 'rich'] },
  { name: 'Bad Bunny',        desc: 'Cantante puertorriqueño',           t: ['real', 'hispanic', 'music', 'human', 'latam', 'glasses', 'beard'] },
  { name: 'Peso Pluma',       desc: 'Cantante mexicano',                 t: ['real', 'hispanic', 'music', 'human', 'latam'] },
  { name: 'Shakira',          desc: 'Cantante colombiana',               t: ['real', 'hispanic', 'music', 'human', 'latam', 'blonde'] },
  { name: 'Elon Musk',        desc: 'Dueño de Tesla, SpaceX y X',        t: ['real', 'human', 'rich'] },
  { name: 'Albert Einstein',  desc: 'Físico genio de la relatividad',    t: ['real', 'human', 'blonde', 'beard'] },
];

const sessions = new Map();
const TTL_MS = 5 * 60 * 1000;

function clearSession(key) {
  const s = sessions.get(key);
  if (s) clearTimeout(s.timer);
  sessions.delete(key);
}

/** Elige la pregunta que divide más parejo (50/50) a los candidatos top actuales. */
function pickBestQuestion(scores, asked) {
  const maxScore = Math.max(...scores);
  const topIndices = scores
    .map((sc, i) => ({ sc, i }))
    .filter((x) => x.sc >= maxScore - 1.5)
    .map((x) => x.i);

  let bestQ = null;
  let bestBalance = Infinity;
  for (const q of QUESTIONS) {
    if (asked.has(q.key)) continue;
    let yes = 0;
    for (const i of topIndices) {
      if (CHARACTERS[i].t.includes(q.key)) yes++;
    }
    const no = topIndices.length - yes;
    if (yes === 0 || no === 0) continue;
    const balance = Math.abs(yes - no);
    if (balance < bestBalance) {
      bestBalance = balance;
      bestQ = q;
    }
  }
  return bestQ;
}

function getTopCandidates(scores) {
  return scores
    .map((sc, i) => ({ char: CHARACTERS[i], score: sc }))
    .sort((a, b) => b.score - a.score);
}

module.exports = {
  command: '#akinator',
  aliases: ['#aki', '#genio', '#si', '#no', '#nose', '#talvez'],
  handler: async (message, sock, reply, _isGroup, body) => {
    const chat = message.key.remoteJid;
    const senderJid = message.key.participant || chat;
    const key = `${chat}|${senderJid.replace(/:\d+@/, '@')}`;

    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const rest = text.slice(cmd.length).trim().toLowerCase();

    if (cmd === '#si' || cmd === '#no' || cmd === '#nose' || cmd === '#talvez') {
      const s = sessions.get(key);
      if (!s) return; // sin partida activa, ignorar silenciosamente

      if (s.guessing) {
        clearSession(key);
        if (cmd === '#si') return reply(`🧞‍♂️ ¡JA! *¡Lo adiviné en ${s.step} preguntas!* Nunca subestimes al Genio de Sida Bot 🔥`);
        const runnerUp = s.runnerUp ? `\n_(Mi segunda opción era *${s.runnerUp.name}*)_` : '';
        return reply(`🧞‍♂️ ¡Me ganaste esta vez! 😅${runnerUp}\nPuedes volver a retarme con *#aki*.`);
      }

      const qKey = s.currentQ.key;
      if (cmd === '#si' || cmd === '#no') {
        const wantYes = cmd === '#si';
        for (let i = 0; i < CHARACTERS.length; i++) {
          const has = CHARACTERS[i].t.includes(qKey);
          s.scores[i] += has === wantYes ? 2 : -2.5;
        }
      }

      s.asked.add(qKey);
      s.step += 1;

      const ranked = getTopCandidates(s.scores);
      const leader = ranked[0];
      const second = ranked[1];
      const nextQ = pickBestQuestion(s.scores, s.asked);

      const confident = (leader.score - second.score >= 3.5 && s.step >= 3) || !nextQ || s.step >= 9;
      if (confident) {
        s.guessing = true;
        s.runnerUp = second?.char || null;
        clearTimeout(s.timer);
        s.timer = setTimeout(() => clearSession(key), TTL_MS);
        s.timer.unref?.();
        return reply(
          `🧞‍♂️ *¡CREO QUE YA SÉ QUIÉN ES!*\n\n` +
          `✨ Estás pensando en: *${leader.char.name}*\n` +
          `_(${leader.char.desc})_\n\n` +
          `¿Acerté? Responde *#si* o *#no*.`,
        );
      }

      s.currentQ = nextQ;
      clearTimeout(s.timer);
      s.timer = setTimeout(() => clearSession(key), TTL_MS);
      s.timer.unref?.();
      return reply(`🧞‍♂️ *Pregunta ${s.step + 1}:* ${nextQ.text}\n\nResponde: *#si* | *#no* | *#nose*`);
    }

    // #akinator / #aki / #genio
    if (rest === 'salir' || rest === 'cancelar') {
      clearSession(key);
      return reply('🧞‍♂️ Partida de Akinator terminada.');
    }

    clearSession(key);
    const scores = new Array(CHARACTERS.length).fill(0);
    const asked = new Set();
    const firstQ = pickBestQuestion(scores, asked);
    const timer = setTimeout(() => clearSession(key), TTL_MS);
    timer.unref?.();

    sessions.set(key, { scores, asked, step: 0, currentQ: firstQ, guessing: false, runnerUp: null, timer });
    return reply(
      `🧞‍♂️ *AKINATOR DE SIDA BOT*\n` +
      `Piensa en un personaje famoso _(streamer, anime, videojuego, meme, futbolista o cantante)_ y trataré de adivinarlo.\n\n` +
      `*Pregunta 1:* ${firstQ.text}\n\n` +
      `Responde: *#si* | *#no* | *#nose*`,
    );
  },
};
