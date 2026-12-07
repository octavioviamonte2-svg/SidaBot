'use strict';

// Comandos de diversión, respuestas masivas, juegos de grupo y utilidades rápidas

const { isOwnerMessage } = require('../config/owner');
const { cachedGroupMetadata } = require('../utils/groupCache');
const { sendReaction } = require('../utils/common');
const logger = require('../utils/logger');

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const BALL_ANSWERS = [
  // Positivas
  'Sí, 100% seguro 🔥', 'Obvio que sí 😎', 'Todo apunta a que sí 👍', 'Sin duda alguna ✅',
  'Claramente sí, dale sin miedo 🚀', 'El universo dice que SÍ ✨', 'Más seguro que el agua moja 💧',
  'Sí bro, hoy es tu día 🏆', 'Afirmativo, capitán 🫡', 'Mis fuentes confirman que sí 📡',
  'Dale que va con todo 💪', 'Sí, y va a salir mejor de lo que piensas 🌟',
  'Hasta un ciego ve que sí 👀', 'Cuenta con ello 🤝', 'SÍ en mayúsculas 📣',
  // Neutras / Graciosas
  'Hmm… pregúntame después 🤔', 'Ni idea mano, intenta de nuevo 🎲', 'Mejor no te digo 👀',
  'Espérate que se me fue el WiFi mental 📶', 'Pregúntale a tu mamá mejor 😅',
  '50/50, tira una moneda 🪙', 'El futuro está borroso, limpia la pantalla 🫧',
  'Podría ser… o podría ser pura ilusión 🤡', 'No estoy autorizado a revelar eso 🕵️',
  'Depende de cuántas ganas le pongas 🤷', 'Ahorita estoy en hora de almuerzo, vuelve luego 🍔',
  'Las estrellas están en huelga hoy ⭐', 'Eso ni Google lo sabe 🔍',
  'Puede que sí, puede que no, quien sabe 🌀', 'Concentrate y vuelve a preguntar 🧘',
  // Negativas
  'No cuentes con eso ❌', 'Ni loco 💀', 'Rotundamente NO 🚫',
  'Las probabilidades son bajísimas 😬', 'Jajaja no, siguiente pregunta 😂',
  'Más fácil que gane la lotería sin comprar boleto 🎟️', 'No bro, mejor olvídate de eso 🪦',
  'Mi bola de cristal se rió cuando preguntaste 🔮', 'Negativo, soldado 🪖',
  'Ni en un universo paralelo 🌌', 'Mejor ponte a hacer otra cosa 📉',
  'Eso está más difícil que ahorrar en diciembre 💸', 'No, y no insistas 🛑',
  'Cero por ciento de probabilidad 📊', 'Hoy no, mañana tampoco 🗓️',
];

const SHIP_COMMENTS = {
  top: [
    'Almas gemelas, ya cásense 💍🔥',
    'Hacen mejor pareja que el pan con queso 🥖🧀',
    'Aquí hay boda asegurada, inviten al bot 🥂',
    'Nivel de química ilegal, llamen a los bomberos 🚒🔥',
    'El destino los juntó y nadie los separa 💘✨',
  ],
  high: [
    'Hay química fuerte aquí 😍',
    'Se nota que se miran bonito 👀❤️',
    'Un empujoncito más y son novios oficiales 💐',
    'Huelen a parejita feliz 🥰',
    'Buena dupla, apruebo este ship ✅💕',
  ],
  mid: [
    'Puede funcionar si le ponen ganas 😉',
    'Depende de quién invite la comida 🍕',
    'Hay potencial, pero falta charla 💬',
    'Ni muy muy, ni tan tan… pero hay chance 🎯',
    'Si sobreviven un lunes juntos, la hacen 💪',
  ],
  low: [
    'Mejor queden como amigos 😅',
    'Aquí hay más friendzone que amor 🚧',
    'Se quieren… pero de lejitos 😬',
    'Uno quiere y el otro solo responde "jaja" 💀',
    'Poca señal en esa relación 📵',
  ],
  zero: [
    'Ni en otra vida bro 💀',
    'Compatibilidad negativa, corran 🏃💨',
    'Más incompatibles que agua y aceite 🛢️',
    'El universo puso orden de alejamiento 😂🚫',
    'Soldado caído antes de empezar 🪦',
  ],
};

const CHISTES = [
  'Mi jefe llegó en un carro nuevo del año. Le dije: "Qué nave, jefe". Me respondió: "Si trabajas duro, haces horas extra y das el 110%... el año que viene me compro otro". 💀🚗',
  '—Doctor, siento que nadie me hace caso.\n—Que pase el siguiente. 🩺😂',
  'Mi cuenta bancaria es como una cebolla: cada vez que la abro me dan ganas de llorar. 🧅💸',
  '—Amor, ¿estoy gorda?\n—Claro que no, mi vida.\n—A ver, cárgame.\n—Bueno, tampoco soy montacargas. 🏋️💀',
  'Fui al gimnasio ayer y me inscribí por un año. Me dijeron que hay que ir en persona, que pagar la mensualidad no rebaja solo. Estafa total. 🏋️‍♂️',
  '—Papá, ¿qué se siente tener un hijo tan guapo?\n—No sé hijo, pregúntale a tu abuelo. 😎🔥',
  'El WiFi de mi casa tiene más altibajos emocionales que mi ex. 📶💔',
  '—¿Nivel de inglés?\n—Alto.\n—Traduzca "mirar".\n—Look.\n—Úselo en una frase.\n—Look, yo soy tu padre.\n—Contratado. 🎬😂',
  'Me compré un perro guardián para proteger la casa. Ayer entró un ladrón y el perro le enseñó dónde estaban las llaves y le pidió comida. 🐕💀',
  '—¿Por qué llegas tan tarde?\n—Me asaltaron.\n—¿Y qué te quitaron?\n—Las ganas de venir. 🚪😂',
  'Dice mi médico que debo dejar de cenar para cuatro personas. Yo le dije que no tengo la culpa de comer solo. 🍕🍔',
  'Mi plan de ahorro va increíble: ya decidí en qué me voy a gastar el dinero que todavía no tengo. 💸📉',
  '—¿Qué haces?\n—Nada.\n—Eso hacías ayer.\n—Es que no terminé. 🛋️😎',
  'En la entrevista: "¿Cuál es tu mayor debilidad?".\nYo: "Soy demasiado honesto".\nÉl: "No creo que eso sea una debilidad".\nYo: "Me vale madre lo que usted crea". 💼🔥',
  'Me dijeron "sigue tus sueños", así que me volví a acostar. 🛌💤',
  '—Oye, ¿tú roncas?\n—No, yo duermo en silencio.\n—¿Y ese ruido?\n—Ah, estoy soñando que soy una motosierra. 🪚😴',
  'Antes me preocupaba por el futuro. Ahora también, pero con dolor de espalda. 🦴💀',
  '—¿Tienes WiFi?\n—Sí.\n—¿Cuál es la clave?\n—Tener plata y pagarlo. 📶😂',
  'Mi novia me dijo que dejara de actuar como un flamenco. Tuve que bajar la otra pata. 🦩',
  'El que inventó el lunes debería estar preso sin derecho a fianza. ⛓️📅',
  '—Profe, ¿me va a castigar por algo que no hice?\n—Claro que no.\n—Qué bueno, porque no hice la tarea. 📚😎',
  'Ayer intenté cocinar saludable y casi incendio la cocina. El universo me está diciendo que pida pizza. 🍕🔥',
  '—¿Cuántos años tienes?\n—25.\n—¿Pero el año pasado no dijiste 25?\n—Yo soy una persona de palabra, no ando cambiando de opinión. 🎂😂',
  'Mi celular al 1% dura más que mis ganas de estudiar al 100%. 🔋📉',
  'Le pregunté a Google por mis síntomas y ya estoy escribiendo mi testamento. 💻⚰️',
  '—¿Por qué estás hablando con la pared?\n—Porque es la única que no me interrumpe ni me pide plata. 🧱😂',
  'La vida adulta es básicamente decir "esta semana sí me organizo" todas las semanas hasta morir. 🗓️💀',
  '—Hijo, deja el celular que te vas a quedar ciego.\n—Mamá, estoy acá a la izquierda. 👀📱',
  'Me encanta cuando alguien dice "resumen rápido" y procede a mandar un audio de 8 minutos. 🎙️💀',
  '—¿Cómo te fue en el examen?\n—Como en el Titanic: todo se veía bien hasta que apareció el hielo. 🚢❄️',
  'Mi cuerpo es un templo… un templo abandonado en ruinas, pero templo al fin. 🏛️😂',
  '—¿Crees en el amor a primera vista?\n—Depende de cuánto cobre el alquiler. 🏠💸',
  'No es que sea antisocial, es que mi batería social se carga con cable dañado que hay que doblar para que agarre. 🪫🔌',
  'Si el dinero no crece en los árboles, ¿por qué los bancos tienen sucursales? 🌳🏦',
  '—¿Qué vas a hacer el fin de semana?\n—Lo mismo que el resto de la semana, pero sin culpa. 🛋️🔥',
  'Mi memoria es tan mala que a veces entro a un cuarto y me pregunto si vine a buscar algo o si soy un NPC esperando misión. 🎮🧠',
  '—Oye, ¿te sobran 20 dólares?\n—¿Por qué? ¿Te faltan?\n—No, era para ver si ya somos ricos. 💸😂',
  'El verdadero terror no son las películas de miedo, es escuchar "tenemos que hablar" o que tu mamá te llame por tu nombre completo. 💀📞',
  '—Doctor, cada vez que tomo café me duele el ojo derecho.\n—Saque la cucharita de la taza antes de beber. ☕🥄',
  'Ayer me di cuenta de que no soy feo, simplemente no soy mi tipo… y tampoco el de nadie más, pero detalles. 😎💀',
  '—¿Cómo se llama tu WiFi?\n—Dime por favor.\n—Por favor.\n—No, así se llama: "Dime por favor". 📶😂',
  'Mi nivel de concentración es tan bajo que abro el celular para ver la hora, cierro el celular y no sé qué hora es. ⌚🤡',
  '—¿Por qué no vas al psicólogo?\n—Porque si le cuento mis problemas me cobra el doble por trauma compartido. 🧠💸',
  'Yo no tengo insomnio, tengo un torneo internacional de sobrepensar a las 3 AM y voy invicto. 🏆🌙',
  '—Mi amor, ¿dónde estuviste?\n—En una reunión.\n—¿Y por qué hueles a hamburguesa?\n—Era una reunión de carne y queso, no te metas. 🍔🔥',
  'Si el trabajo es salud, que trabajen los enfermos. 🏥😎',
  'Me puse a dieta: ya no como entre comidas… ahora hago una sola comida que dura de 8 AM a 11 PM. 🍕⏰',
  '—¿Te gusta la música clásica?\n—Claro, sobre todo cuando el vecino la apaga a las 2 AM. 🔊💀',
  'Mi teléfono tiene reconocimiento facial, pero en la mañana recién levantado me pide la contraseña por seguridad nacional. 📱😳',
  '—Profe, ¿esta pregunta vale muchos puntos?\n—Sí, la mitad del examen.\n—Ah perfecto, entonces paso a la siguiente. 📝💀',
  'Cuando te dicen "actúa normal" y automáticamente se te olvida cómo caminar y dónde poner las manos. 🚶‍♂️🤖',
  '—¿Qué tal tu nueva dieta?\n—Excelente, ya perdí 3 días. 🥗😂',
  'El que dice que el dinero no compra la felicidad nunca ha pagado una pizza caliente un viernes en la noche. 🍕💸',
  '—¿Por qué estás riéndote solo?\n—Me acordé de un chiste.\n—Cuéntalo.\n—No, es que ya me lo sé. 😂🧠',
  'Mi plan de estudios antes de un examen: 5% leer, 95% calcular cuánto necesito sacar para pasar con la mínima. 📊📚',
  '—¿Sabes guardar un secreto?\n—Sí.\n—Pues necesito plata prestada.\n—Tranquilo, haz de cuenta que nunca me dijiste nada. 🤐💸',
  'Hay dos tipos de personas: los que entienden el sarcasmo y los que responden "no entendí, explícame". 🙃',
  'Mi vida amorosa es como un billete de 3 dólares: no existe y si existiera sería falso. 💵💀',
  '—¿Qué es lo más rápido del mundo?\n—La luz.\n—Falso, tu mano cerrando pestañas cuando alguien entra a tu cuarto. 💻⚡',
  'Yo ahorro energía: por eso nunca me apresuro, nunca discuto y nunca me levanto a la primera alarma. 🔋😎',
];

const AURA_REASONS_POS = [
  'entró al grupo y subió el nivel automáticamente',
  'no dejó en visto y respondió con un buen meme',
  'se levantó sin posponer la alarma',
  'ganó una discusión sin levantar la voz',
  'pegó headshot sin apuntar',
  'tiene el respeto silencioso de todo el chat',
];

const AURA_REASONS_NEG = [
  'se tropezó caminando en piso liso',
  'dijo "igualmente" cuando el mesero le dijo "buen provecho"',
  'mandó un audio de 4 minutos y se le cortó al final',
  'jaló una puerta que decía EMPUJE',
  'le escribió a su ex a las 3 AM',
  'se rió de un chiste y nadie más se rió',
];

const EXCUSAS = [
  'No puedo ir hoy, mi perro se comió el cargador y estoy esperando a ver si vibra. 🐕🔌',
  'Justo se fue la luz en mi cuadra y el portón eléctrico me secuestró en mi propia casa. ⚡🚪',
  'Me dio un ataque repentino de responsabilidad… tengo que cuidar el sofá para que no se vuele. 🛋️',
  'El vecino puso reggaetón a las 4 AM y perdí la capacidad cognitiva por hoy. 🔊💀',
  'Estaba saliendo ya y me acordé que no tengo ganas. 🚶‍♂️↩️',
  'Mi WiFi está en terapia intensiva y tengo que acompañarlo. 📶🏥',
  'Me levanté con el pie izquierdo y el horóscopo me prohibió socializar hoy. ♈🚫',
  'Me salió una actualización de Windows del 100% que lleva 3 horas, no puedo abandonar la misión. 💻⏳',
  'Se me cayó el celular en la cara acostado y estoy en recuperación médica. 📱🤕',
  'Hoy es día oficial de ahorro de batería social. 🪫📅',
  'Me invitaron a una reunión súper importante con mi almohada. 🛌💼',
  'Si salgo ahora mismo el clima me va a arruinar el aura. 🌧️✨',
];

const DUEL_MOVES = [
  'le lanzó una chancla teledirigida',
  'usó el ataque prohibido "visto hace 3 horas"',
  'le tiró un combo de 12 stickers seguidos',
  'le desconectó el WiFi en plena partida',
  'le soltó un roast que le bajó -5000 de aura',
  'sacó una silla de la nada estilo WWE',
  'activó modo insano al 1% de batería',
  'le hizo un parry perfecto y lo mandó a dormir',
];

const FRASES = [
  'No dejes para mañana lo que puedes procrastinar pasado mañana. 🛋️',
  'El que madruga… tiene sueño todo el día. 😴',
  'Si la vida te da limones, pide sal y tequila. 🍋',
  'Nunca discutas con un tonto, te bajará a su nivel y ahí te gana por experiencia. 🧠',
  'El dinero no da la felicidad, pero prefiero llorar en un Ferrari. 🏎️💸',
  'La paciencia es una virtud… que se me acaba a los 3 segundos. ⏳',
  'Trabaja en silencio y deja que tus memes hagan el ruido. 🔥',
  'A veces se gana, a veces se aprende, y a veces te quedas dormido. 🛌',
  'No soy flojo, estoy en modo ahorro de energía. 🔋',
  'Si nadie te odia, algo estás haciendo mal… o eres demasiado buena onda. 😎',
  'La vida es corta, manda ese mensaje (o mejor no, piénsalo bien). 📱',
  'El éxito es 1% inspiración, 99% café. ☕',
  'Si plan A falla, el abecedario tiene 26 letras más. 🔤',
  'Todo pasa por algo… aunque a veces ese algo es no leer bien. 📖',
  'Sé tú mismo, los demás puestos ya están ocupados. ✨',
  'No te tomes la vida tan en serio, nadie sale vivo de ella. 🌍',
  'Quien ríe último… es porque no entendió el chiste a tiempo. 😂',
  'Mi nivel de madurez depende de con quién esté hablando. 🎭',
  'Si te caes 7 veces, levántate 8… y revisa si el piso está mojado. 🚶',
  'Haz lo que amas, y si amas dormir, bueno, complica un poco el sueldo. 💤',
  'El WiFi conecta dispositivos, pero los memes conectan almas. 📶❤️',
  'Antes de juzgar a alguien, camina un kilómetro en sus zapatos… así te quedas con sus zapatos. 👟',
  'La mente es como un paracaídas: solo funciona si se abre. 🪂',
  'Un buen amigo te presta plata; un mejor amigo te manda memes a las 3 AM. 🌙',
  'Si puedes soñarlo, puedes hacerlo… excepto volar sin avión, eso no. ✈️',
  'La disciplina vence al talento cuando el talento está viendo TikTok. 📱',
  'No cuentes los días, haz que los días cuenten. 📅',
  'Cree en ti mismo, porque si no lo haces tú, el bot tampoco puede hacer milagros. 🤖',
  'A veces perder es ganar, pero en el FIFA nunca. 🎮',
  'Si algo te da miedo y emoción a la vez, probablemente vale la pena. 🚀',
];

const ROASTS = [
  'tiene el carisma de una actualización de Windows al 99% 💻',
  'es la razón por la que el champú trae instrucciones 🧴',
  'piensa tan lento que sus ideas llegan con envío estándar de 30 días 📦',
  'tiene más excusas que saldo en la cuenta 💸',
  'cuando entra al chat hasta el WiFi baja una rayita 📶',
  'es el tipo de persona que busca "Google" en Google 🔍',
  'promete que ya llega y todavía ni se ha bañado 🚿',
  'tiene el horario de sueño de un murciélago con insomnio 🦇',
  'se ríe de sus propios chistes antes de terminarlos 😂',
  'le pones un captcha y se queda pensando 10 minutos 🤖',
  'es como un PDF escaneado torcido: funciona, pero estresa 📄',
  'siempre dice "5 minutos" y aparece al día siguiente ⏰',
  'juega en modo fácil y todavía pide trucos 🎮',
  'su batería social dura menos que la de un celular del 2014 🪫',
  'contesta los mensajes mentalmente y se le olvida escribirlos 💬',
  'tiene más pestañas abiertas en la cabeza que en Chrome 🌐',
  'si la pereza fuera deporte olímpico tendría 4 medallas de oro 🏅',
  'se tropieza hasta en terreno plano 🚶',
  'cuando cocina hasta la alarma de humo le aplaude 🔥',
  'es el amigo que dice "yo invito" y se le queda la cartera 👛',
  'lee el mensaje en la notificación para no dejar en visto 👀',
  'su plan de vida es improvisar y rezar 🙏',
  'dice "mañana empiezo la dieta" todos los lunes desde 2019 🍕',
  'manda audios de 6 minutos que podían ser un "sí" 🎙️',
  'tiene el sentido de orientación de una brújula rota 🧭',
];

const PIROPOS = [
  '¿Acaso eres WiFi? Porque siento una conexión increíble contigo 📶💘',
  'Si fueras un sticker, te pondría en favoritos de una vez ⭐',
  '¿Te llamas Google? Porque tienes todo lo que estoy buscando 🔍❤️',
  'No eres batería al 100%, pero me llenas de energía ⚡😍',
  'Si la belleza fuera tiempo, tú serías la eternidad ⏳✨',
  '¿Eres mago/a? Porque cada vez que apareces los demás desaparecen 🎩💫',
  'Debes estar cansado/a de dar vueltas en mi cabeza todo el día 🌀❤️',
  'Si fueras canción, te tendría en bucle 24/7 🎵🔁',
  'Ni el mejor filtro de Instagram te hace justicia 📸✨',
  '¿Crees en el amor a primera vista o paso por el chat otra vez? 👀💘',
  'Tienes algo en la cara… ah no, es pura perfección 😎✨',
  'Si fueras código, no tendrías ni un solo bug 💻❤️',
  'Me gustas más que dormir un domingo sin alarma 🛏️☀️',
  '¿Tienes mapa? Porque me perdí en tu sonrisa 🗺️😊',
  'Eres como el café de la mañana: sin ti no arranco ☕💕',
  'Si ser increíble fuera delito, ya tendrías cadena perpetua 🚔😍',
  'No soy fotógrafo, pero nos veo juntos en el futuro 📷❤️',
  'Eres el único mensaje que no dejaría en visto nunca 💬💘',
  'Hasta mi celular sonríe cuando llega una notificación tuya 📱✨',
  'Me robaste la atención más rápido que un meme viral 🔥😍',
];

const DATOS = [
  'Los pulpos tienen 3 corazones, 9 cerebros y sangre de color azul. 🐙',
  'La miel natural nunca se echa a perder; se ha encontrado miel comestible de hace 3,000 años. 🍯',
  'Un día en Venus dura más que un año entero en Venus. 🪐',
  'Los tiburones existen desde antes que los árboles en la Tierra. 🦈🌳',
  'Las nutrias marinas se toman de la mano mientras duermen para no separarse con la corriente. 🦦',
  'Tu nariz puede recordar alrededor de 50,000 olores distintos. 👃',
  'El corazón de una ballena azul es tan grande como un automóvil pequeño. 🐋',
  'En Suiza es ilegal tener un solo cobayo porque sufren de soledad. 🐹',
  'Los flamencos nacen grises; se vuelven rosados por los camarones y algas que comen. 🦩',
  'La Torre Eiffel puede crecer hasta 15 cm en verano por la dilatación del metal con el calor. 🗼',
  'Las vacas tienen mejores amigas y se estresan cuando las separan. 🐄',
  'El sonido que hace un látigo al chasquear es en realidad una pequeña explosión sónica. 💥',
  'Hay más estrellas en el universo observable que granos de arena en todas las playas de la Tierra. ✨',
  'Los plátanos son técnicamente bayas, pero las fresas no lo son. 🍌🍓',
  'Un rayo es 5 veces más caliente que la superficie del Sol. ⚡☀️',
  'Los delfines se ponen "nombres" propios usando silbidos únicos. 🐬',
  'El músculo más fuerte del cuerpo humano en proporción a su tamaño es la mandíbula (masetero). 💪',
  'Las huellas dactilares de los koalas son casi idénticas a las de los humanos. 🐨',
  'En Júpiter y Saturno literalmente llueven diamantes debido a la presión extrema. 💎',
  'Cleopatra vivió más cerca en el tiempo de la invención del iPhone que de la construcción de las pirámides. 📱🏛️',
  'Los gatos no pueden percibir el sabor dulce. 🐱',
  'El primer video subido a YouTube ("Me at the zoo") dura solo 19 segundos y fue en 2005. 🎬',
  'Las hormigas nunca duermen como nosotros, pero toman cientos de micro-siestas de 1 minuto al día. 🐜',
  'Tu cerebro genera suficiente electricidad como para encender una bombilla LED pequeña. 🧠💡',
  'El agua caliente puede congelarse más rápido que el agua fría en ciertas condiciones (efecto Mpemba). ❄️',
  'Los caballos y las ratas no pueden vomitar. 🐴',
  'Islandia es uno de los pocos lugares habitados del mundo donde no hay mosquitos. 🇮🇸',
  'El ADN humano es aproximadamente un 60% similar al de un plátano. 🧬🍌',
  'Los cuervos pueden recordar rostros humanos y guardar rencor durante años. 🐦‍⬛',
  'El planeta Urano gira "acostado" de lado, a diferencia de los demás planetas. 🪐',
];

const VERDADES = [
  '¿Cuál ha sido el mensaje más vergonzoso que mandaste al chat equivocado? 📱😳',
  '¿A quién de este grupo le confiarías tu celular desbloqueado por 10 minutos? 🔓',
  '¿Cuál es tu mayor miedo irracional? 👻',
  '¿Has stalkeado a alguien esta semana? Di la verdad 👀',
  '¿Cuál fue la última mentira que dijiste? 🤥',
  '¿Qué es lo más raro que haces cuando estás solo/a? 🏠',
  '¿Alguna vez fingiste estar dormido/a para no responder un mensaje? 😴',
  '¿Quién del grupo es el que peor contesta mensajes? 💬',
  '¿Cuál es tu gusto culposo en música que te da pena admitir? 🎵',
  '¿Qué es lo más loco que hiciste por amor o por alguien que te gustaba? 💘',
  '¿Si pudieras borrar un recuerdo vergonzoso, cuál sería? 🧠',
  '¿Alguna vez te reíste en un momento súper serio donde no debías? 😂',
  '¿Cuál es la excusa más absurda que usaste para no salir? 🚪',
  '¿Qué app abres primero apenas te despiertas? ☀️📱',
  '¿Cuál fue tu peor compra impulsiva? 💸',
  '¿A quién llamarías primero si te quedas varado a las 3 AM? 🌙📞',
  '¿Has hecho screenshot de una conversación para enviársela a otra persona? 📸',
  '¿Qué talento inútil tienes? 🎭',
  '¿Cuál es el chisme más grande que guardas (sin decir nombres)? 🫖',
  '¿Si ganaras 1 millón hoy, qué es lo primero que comprarías? 💰',
];

const RETOS = [
  'Manda un audio cantando 10 segundos de tu canción favorita 🎤',
  'Cambia tu foto de perfil a un meme durante 1 hora 🖼️',
  'Manda el último meme que guardaste en tu galería 😂',
  'Escribe el próximo mensaje usando solo emojis 🧩',
  'Manda un audio hablando como locutor de radio anunciando el clima 🎙️',
  'Dile un piropo a la última persona que escribió antes que tú 💘',
  'Envía una captura de tu porcentaje de batería y tu fondo de pantalla 🔋',
  'Escribe una frase motivadora súper dramática en mayúsculas 📣',
  'Manda un sticker que represente cómo te sientes hoy 🎭',
  'Cuenta un chiste malo; si nadie se ríe, manda otro 😂',
  'Hazle un `#roast` a alguien del grupo (en buena onda) 🔥',
  'Manda un audio diciendo un trabalenguas rápido sin equivocarte 👅',
  'Confiesa cuál es tu comida rara favorita 🍽️',
  'Manda una foto de lo primero que tengas a tu izquierda ahora mismo 📸',
  'Escribe un mensaje sin usar la letra "A" durante tus próximos 3 mensajes 🚫🅰️',
  'Menciona a 2 personas del grupo y hazles `#ship` 💘',
  'Pon en tu estado de WhatsApp "El bot Sida me obligó" por 30 minutos 😎',
  'Manda un audio riéndote como villano de película 😈',
  'Recomienda una película o serie que todos deberían ver 🎬',
  'Manda el sticker más random que tengas guardado 🤪',
];

function progressBar(pct) {
  const filled = Math.round(pct / 10);
  return '▓'.repeat(filled) + '░'.repeat(10 - filled);
}

function shipComment(pct) {
  if (pct >= 85) return pick(SHIP_COMMENTS.top);
  if (pct >= 65) return pick(SHIP_COMMENTS.high);
  if (pct >= 40) return pick(SHIP_COMMENTS.mid);
  if (pct >= 18) return pick(SHIP_COMMENTS.low);
  return pick(SHIP_COMMENTS.zero);
}

function pickRandom(arr, count) {
  const copy = [...arr];
  const out = [];
  while (copy.length && out.length < count) {
    const i = Math.floor(Math.random() * copy.length);
    out.push(copy.splice(i, 1)[0]);
  }
  return out;
}

async function getGroupMeta(sock, chat) {
  try {
    return (await cachedGroupMetadata(chat)) || (await sock.groupMetadata(chat));
  } catch {
    return null;
  }
}

function resolveTargetName(message, rest) {
  const mentioned = message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  if (mentioned.length) {
    return { label: `@${mentioned[0].split('@')[0]}`, mentions: [mentioned[0]] };
  }
  if (rest) return { label: `*${rest}*`, mentions: [] };
  const sender = message.key.participant || message.key.remoteJid;
  return { label: message.pushName ? `*${message.pushName}*` : `@${sender.split('@')[0]}`, mentions: [sender] };
}

module.exports = {
  command: '#todos',
  aliases: [
    '#tagall', '#invocar', '#top', '#ship', '#8ball', '#pregunta', '#elegir',
    '#dado', '#moneda', '#qr', '#chiste', '#frase', '#sabio', '#consejo',
    '#roast', '#funa', '#piropo', '#dato', '#curiosidad', '#verdad', '#reto',
    '#facha', '#suerte', '#medidor', '#aura', '#npc', '#duelo', '#pelea', '#pvp', '#excusa',
  ],
  handler: async (message, sock, reply, isGroup, body) => {
    const chat = message.key.remoteJid;
    const text = String(body || '').trim();
    const cmd = text.split(/\s+/, 1)[0].toLowerCase();
    const rest = text.slice(cmd.length).trim();

    if (cmd === '#dado') {
      const n = Math.floor(Math.random() * 6) + 1;
      return reply(`🎲 Salió el número *${n}*`);
    }

    if (cmd === '#moneda') {
      const side = Math.random() < 0.5 ? '🪙 *Cara*' : '🪙 *Cruz*';
      return reply(`Lanzaste la moneda y cayó: ${side}`);
    }

    if (cmd === '#chiste') {
      return reply(`😂 *Chiste:*\n\n${pick(CHISTES)}`);
    }

    if (cmd === '#frase' || cmd === '#sabio' || cmd === '#consejo') {
      return reply(`🧠 *Sabiduría de Sida Bot:*\n\n_"${pick(FRASES)}"_`);
    }

    if (cmd === '#dato' || cmd === '#curiosidad') {
      return reply(`💡 *¿Sabías que...?*\n\n${pick(DATOS)}`);
    }

    if (cmd === '#verdad') {
      return reply(`🔮 *VERDAD:*\n\n${pick(VERDADES)}`);
    }

    if (cmd === '#reto') {
      return reply(`🔥 *RETO:*\n\n${pick(RETOS)}`);
    }

    if (cmd === '#roast' || cmd === '#funa') {
      const { label, mentions } = resolveTargetName(message, rest);
      return sock.sendMessage(chat, { text: `🔥 ${label} ${pick(ROASTS)}`, mentions }, { quoted: message });
    }

    if (cmd === '#piropo') {
      const { label, mentions } = resolveTargetName(message, rest);
      return sock.sendMessage(chat, { text: `💘 Para ${label}:\n\n${pick(PIROPOS)}`, mentions }, { quoted: message });
    }

    if (cmd === '#excusa') {
      return reply(`🎭 *Excusa oficial:*\n\n${pick(EXCUSAS)}`);
    }

    if (cmd === '#aura') {
      const { label, mentions } = resolveTargetName(message, rest);
      const positive = Math.random() >= 0.45;
      const pts = (Math.floor(Math.random() * 95) + 5) * 1000;
      const txt = positive
        ? `✨ *AURA CHECK*\n\n${label} ganó *+${pts.toLocaleString('es-ES')} de aura* 🔥\nMotivo: _${pick(AURA_REASONS_POS)}_`
        : `💀 *AURA CHECK*\n\n${label} perdió *-${pts.toLocaleString('es-ES')} de aura* 📉\nMotivo: _${pick(AURA_REASONS_NEG)}_`;
      return sock.sendMessage(chat, { text: txt, mentions }, { quoted: message });
    }

    if (cmd === '#npc') {
      const { label, mentions } = resolveTargetName(message, rest);
      const pct = Math.floor(Math.random() * 101);
      const msg = pct >= 80 ? 'Literalmente solo tiene 3 líneas de diálogo 🤖'
        : pct >= 45 ? 'Un poco NPC pero todavía tiene libre albedrío 👀'
          : 'Personaje principal confirmado 👑🔥';
      return sock.sendMessage(
        chat,
        { text: `🤖 *NIVEL NPC*\n\n${label}\n[${progressBar(pct)}] *${pct}%*\n${msg}`, mentions },
        { quoted: message },
      );
    }

    if (cmd === '#duelo' || cmd === '#pelea' || cmd === '#pvp') {
      const sender = message.key.participant || chat;
      const meLabel = message.pushName ? `*${message.pushName}*` : `@${sender.split('@')[0]}`;
      const mentioned = message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
      let rivalLabel = '';
      const mentions = [sender];
      if (mentioned.length) {
        rivalLabel = `@${mentioned[0].split('@')[0]}`;
        mentions.push(mentioned[0]);
      } else if (rest) {
        rivalLabel = `*${rest}*`;
      } else {
        return reply('Menciona a alguien para pelear. Ejemplo: *#duelo @persona* o *#duelo Juan*');
      }
      const move1 = pick(DUEL_MOVES);
      const move2 = pick(DUEL_MOVES.filter((m) => m !== move1));
      const meWins = Math.random() < 0.5;
      const winner = meWins ? meLabel : rivalLabel;
      const txt = [
        `⚔️ *DUELO EN EL CHAT* ⚔️`,
        '',
        `🥊 ${meLabel} ${move1}.`,
        `💥 ${rivalLabel} respondió y ${move2}.`,
        '',
        `🏆 *GANADOR:* ${winner} 🔥`,
      ].join('\n');
      return sock.sendMessage(chat, { text: txt, mentions }, { quoted: message });
    }

    if (cmd === '#facha' || cmd === '#suerte' || cmd === '#medidor') {
      const { label, mentions } = resolveTargetName(message, rest);
      const pct = Math.floor(Math.random() * 101);
      const title = cmd === '#suerte' ? '🍀 *MEDIDOR DE SUERTE*'
        : cmd === '#medidor' ? '📊 *MEDIDOR RANDOM*'
          : '😎 *MEDIDOR DE FACHA*';
      const comment = pct >= 85 ? 'Nivel legendario 🔥' : pct >= 55 ? 'Nada mal, respeta 👌' : pct >= 25 ? 'Ahí va luchando 😅' : 'F en el chat 💀';
      return sock.sendMessage(
        chat,
        { text: `${title}\n\n${label}\n[${progressBar(pct)}] *${pct}%*\n${comment}`, mentions },
        { quoted: message },
      );
    }

    if (cmd === '#8ball' || cmd === '#pregunta') {
      if (!rest) return reply('Hazme una pregunta. Ejemplo: *#8ball ¿hoy se sale?*');
      return reply(`🎱 *Pregunta:* ${rest}\n*Respuesta:* ${pick(BALL_ANSWERS)}`);
    }

    if (cmd === '#elegir') {
      const opts = rest.split(/[,|]/).map((s) => s.trim()).filter(Boolean);
      if (opts.length < 2) return reply('Pon al menos 2 opciones separadas por *|* o coma.\nEjemplo: *#elegir pizza | hamburguesa | tacos*');
      return reply(`🎯 Entre ${opts.length} opciones, elijo:\n👉 *${pick(opts)}*`);
    }

    if (cmd === '#ship') {
      const mentioned = message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
      let a;
      let b;
      let mentions = [];
      if (mentioned.length >= 2) {
        a = `@${mentioned[0].split('@')[0]}`;
        b = `@${mentioned[1].split('@')[0]}`;
        mentions = mentioned.slice(0, 2);
      } else {
        const parts = rest.split(/[|+&]/).map((s) => s.trim()).filter(Boolean);
        if (parts.length < 2) {
          return reply('Menciona 2 personas o sepáralas con *|*.\nEjemplo: *#ship Juan | Maria*');
        }
        [a, b] = parts;
      }
      const pct = Math.floor(Math.random() * 101);
      const out = `💘 *COMPATIBILIDAD* 💘\n\n${a} ❤️ ${b}\n\n[${progressBar(pct)}] *${pct}%*\n${shipComment(pct)}`;
      return sock.sendMessage(chat, { text: out, mentions }, { quoted: message });
    }

    if (cmd === '#top') {
      if (!isGroup) return reply('Este comando solo funciona en grupos.');
      const tema = rest || 'los más cracks del grupo';
      const meta = await getGroupMeta(sock, chat);
      const participants = (meta?.participants || []).map((p) => p.id).filter(Boolean);
      if (!participants.length) return reply('No pude leer los miembros del grupo.');
      const picked = pickRandom(participants, Math.min(5, participants.length));
      const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
      const lines = picked.map((jid, i) => `${medals[i]} @${jid.split('@')[0]}`);
      const out = `🏆 *TOP ${picked.length}: ${tema.toUpperCase()}*\n\n${lines.join('\n')}`;
      return sock.sendMessage(chat, { text: out, mentions: picked }, { quoted: message });
    }

    if (cmd === '#todos' || cmd === '#tagall' || cmd === '#invocar') {
      if (!isGroup) return reply('Este comando solo funciona en grupos.');
      const meta = await getGroupMeta(sock, chat);
      const participants = meta?.participants || [];
      if (!participants.length) return reply('No pude leer los miembros del grupo.');

      const senderId = (message.key.participant || chat).replace(/:\d+@/, '@');
      const isOwner = !!message.key.fromMe || isOwnerMessage(message.key, senderId);
      const me = participants.find((p) => p.id.replace(/:\d+@/, '@') === senderId);
      const isAdmin = !!(me && (me.admin === 'admin' || me.admin === 'superadmin'));
      if (!isOwner && !isAdmin) {
        return reply('Solo los administradores del grupo o el dueño pueden usar *#todos*.');
      }

      const mentions = participants.map((p) => p.id);
      const header = rest ? `📢 *${rest}*\n\n` : '📢 *Atención todos:*\n\n';
      const tags = mentions.map((j) => `@${j.split('@')[0]}`).join(' ');
      return sock.sendMessage(chat, { text: `${header}${tags}`, mentions }, { quoted: message });
    }

    if (cmd === '#qr') {
      if (!rest) return reply('Escribe el texto o link para el QR. Ejemplo: *#qr https://google.com*');
      if (rest.length > 500) return reply('Máximo 500 caracteres para el QR.');
      await sendReaction(sock, message, '⏳');
      try {
        const url = `https://api.qrserver.com/v1/create-qr-code/?size=512x512&margin=16&data=${encodeURIComponent(rest)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        await sock.sendMessage(chat, { image: buf, caption: `*Sida QR* 📱\n${rest.slice(0, 120)}` }, { quoted: message });
        await sendReaction(sock, message, '✅');
      } catch (err) {
        logger.error(`Error en #qr: ${err.message}`);
        await sendReaction(sock, message, '❌');
        await reply('No pude generar el código QR ahora mismo.');
      }
    }
  },
};
