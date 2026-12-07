<div align="center">

# ⚡ Sida Bot v2

**Bot multifunción para WhatsApp con stickers con sonido, descargas universales (1,000+ sitios + fotos de TikTok), clips de streamers, memes, economía estilo Nekotina, IA con lore del grupo, Akinator, historias interactivas y notas de voz con personajes.**

Funciona en **Android (Termux)**, **Windows** y **Linux / VPS**.

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=node.js&logoColor=white)
![WhatsApp](https://img.shields.io/badge/WhatsApp-Baileys-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)
![Plataformas](https://img.shields.io/badge/Plataformas-Termux%20%7C%20Windows%20%7C%20Linux-0078D4?style=for-the-badge)
![Comandos](https://img.shields.io/badge/Comandos-245%2B-FF6B00?style=for-the-badge)
![Licencia](https://img.shields.io/badge/Licencia-MIT-blue?style=for-the-badge)

</div>

---

<details>
<summary><b>🛡️ ¿Es seguro este bot? (toca para ver)</b></summary>

Sí, no es un virus. Todo el bot es código abierto en JavaScript que puedes leer archivo por archivo.

#### Qué hace
- Se conecta a tu WhatsApp como **dispositivo vinculado**, igual que WhatsApp Web.
- Solo responde cuando alguien escribe un comando que empieza por `#` (nunca manda spam por su cuenta ni publica estados).
- Los comandos de dueño (`#grupos`, `#privado`, `#limite`, `#listagrupos`, `#permitir`, `#quitar`) **solo funcionan desde tu número personal**.
- Convierte fotos, videos, audios y links en stickers/medios y borra automáticamente los archivos temporales.

#### Qué NO hace
- No sube tus fotos, contactos ni tu sesión de WhatsApp a ningún servidor externo.
- No pide contraseñas ni datos de pago.
- Bloquea direcciones privadas/locales (`localhost`, `192.168.x.x`, etc.) en el descargador para proteger tu red.

#### Dónde quedan tus datos
- Tu sesión se guarda únicamente en la carpeta `baileys_auth_info/` dentro de tu dispositivo. **Nunca compartas esa carpeta** (con ella alguien podría entrar a tu WhatsApp).
- Tu número de dueño se guarda en `config/owners.json`, tus ajustes en `config/settings.json` y la economía/lore del grupo en `data/`. Todo se queda en tu PC o teléfono.

> [!WARNING]
> WhatsApp no permite oficialmente bots en cuentas personales. Aunque el bot incluye pausas anti-spam para reducir riesgos, usa preferiblemente un número secundario o úsalo solo con amigos/grupos pequeños.

</details>

---

## 📋 Comandos principales (`#menu`)

Manda los comandos junto con la foto, video o audio, o respondiendo a un mensaje. Escribe **`#menu`** en WhatsApp para ver la lista completa.

### 🎨 Stickers *(paquete: `Sida` | autor: nombre de quien lo crea)*

| Comando | Qué hace |
| --- | --- |
| `#s` | Convierte una foto o video en sticker |
| `#s "hola"` | Sticker con el texto `"hola"` abajo |
| `#sc` o `#s circulo` | Sticker recortado en círculo con fondo transparente |
| `#s+a` | Sticker de video **con sonido** |
| `#sa` | **Combina cualquier imagen o sticker + audio/nota de voz → sticker con sonido** *(en 2 pasos)* |
| `#s <link>` | Sticker desde casi cualquier link *(incluye fotos/carruseles de TikTok)* |
| `#s <link> completo` | Igual, sin recortar el video |
| `#ttp <texto>` | Crea un sticker de solo texto estilizado |
| `#s-name "paquete" "autor"` | Cambia el nombre y el autor de un sticker |

### 📥 Descargas universales

| Comando | Qué hace |
| --- | --- |
| `#dl <link>` *(o `#descargar`, `#video`)* | Descarga videos, imágenes o **carruseles de fotos de TikTok** de 1,000+ sitios públicos |
| `#mp3 <link>` *(o `#dl audio <link>`)* | Descarga solo el audio en MP3 |
| `#play <canción>` | Busca y descarga música en MP3 desde YouTube |
| `#play video <nombre>` | Busca y descarga un video desde YouTube |

### 😂 Memes, clips de streamers y plantillas

| Comando | Qué hace |
| --- | --- |
| `#clip [streamer]` *(o `#streamer`)* | Clips cortos virales (4–45 s) de Xokas, IlloJuan, Ibai, Speed, Spreen, Rubius, Davoo, Westcol, etc. |
| `#videomeme [tema]` *(o `#tiktokmeme`)* | Videomemes y shitpost cortos estilo TikTok |
| `#plantilla [tema]` *(o `#reaccion`)* | Imágenes limpias de memes **sin texto** para hacer tus propios memes o stickers |
| `#momo` / `#shitpost` | Memes mejor votados *(también `#momo anime`, `#momo gaming`, `#momo en`)* |
| `#meme arriba \| abajo` | Crea un meme clásico sobre cualquier foto |
| `#wasted` / `#cuadro <texto>` | Efecto GTA *WASTED* o póster negro con marco |
| `#deepfry` / `#gigachad` / `#rojo` / `#sepia` / `#borroso` / `#cabeza` / `#invertir` / `#bn` / `#espejo` / `#pixel` | Filtros rápidos para imágenes |

### 🔊 Audio, video y conversión

| Comando | Qué hace |
| --- | --- |
| `#ardilla`, `#grave`, `#robot`, `#earrape`, `#reversa`, `#lento`, `#rapido` | Efectos instantáneos sobre cualquier audio o nota de voz |
| `#unir` | Combina una imagen + un audio en un **video MP4** *(en 2 pasos)* |
| `#toaudio` / `#gif` / `#velocidad 2` / `#voltear` | Extrae MP3, convierte a GIF, cámara rápida/lenta o video al revés |
| `#toimg` / `#tomp4` / `#recortar` | Sticker a imagen, sticker animado a MP4, recorte 1:1 |

### 🎭 IA con lore, Akinator, historias, juez y voces

| Comando | Qué hace |
| --- | --- |
| `#sida <texto>` *(o `#ia <texto>`)* | Responde usando el lore, apodos y conversación reciente del grupo *(soporta Gemini opcional)* |
| `#lore agregar <dato>` / `#lore ver` / `#apodo @user <apodo>` | Guarda chistes internos, eventos y apodos persistentes del grupo |
| `#akinator` *(o `#aki`)* | Adivina en qué personaje famoso estás pensando (`#si`, `#no`, `#nose`) |
| `#aventura` *(1, 2 o 3)* | Historia interactiva estilo *Elige tu propia aventura* (`#1` / `#2`) |
| `#juez [tema]` | Lee la discusión reciente del grupo y dicta un veredicto cómico |
| `#resumen` / `#telenovela` / `#noticiero` | Resumen dramático del día usando nombres y citas reales del grupo |
| `#imitar @persona` | Genera una frase imitando cómo habla esa persona en el grupo |
| `#voz [personaje] <texto>` | Nota de voz con personajes (`locutor`, `robot`, `demonio`, `ardilla`, `radio`, `fantasma`, `narrador`) |

### 💰 Economía, casino, perfil y reacciones (estilo Nekotina)

| Comando | Qué hace |
| --- | --- |
| `#daily`, `#work`, `#crime`, `#rob @user`, `#bal`, `#dep`, `#with`, `#pay` | Economía persistente con banco y robos |
| `#tienda`, `#comprar <item>`, `#inv`, `#pescar`, `#minar` | Tienda, inventario, pesca y minería |
| `#slots <cant>`, `#apostar <cant>`, `#ruleta <cant> <rojo\|negro\|verde>` | Casino en el grupo |
| `#perfil`, `#nivel`, `#bio <texto>`, `#topdinero`, `#topnivel` | Niveles automáticos por chatear y rankings |
| `#casarse @user`, `#aceptar`, `#divorcio`, `#adoptar`, `#mascota`, `#cuidar` | Matrimonio y mascotas virtuales |
| `#kiss`, `#hug`, `#slap`, `#pat`, `#kick`, `#punch`, `#bite`, `#dance`, `#cry`, `#blush`, `#laugh` | Reacciones anime en **GIF animado** mencionando o respondiendo |
| `#todos`, `#top <tema>`, `#ship`, `#duelo @user`, `#aura`, `#npc`, `#chiste`, `#roast`, `#piropo`, `#verdad`, `#reto`, `#8ball`, `#qr`, `#ping` | Juegos y utilidades para grupos |

### 👑 Comandos solo para el dueño

| Comando | Qué hace |
| --- | --- |
| `#grupos on` / `off` | Activa o apaga el bot en grupos |
| `#privado on` / `off` | Activa o apaga el bot en chats privados |
| `#limite on` / `off` | Activa o quita el límite de comandos |
| `#listagrupos` | Muestra los grupos donde está el bot |
| `#permitir [número]` / `#quitar [número]` | Limita el bot solo a los grupos que elijas |

---

<details>
<summary><b>⚡ Rendimiento y límites anti-spam (toca para ver)</b></summary>

- El bot aprovecha los núcleos de tu dispositivo (`ffmpegQueue` automático) y descarga videos con 8 conexiones en paralelo (`yt-dlp -N 8`).
- Incluye límites suaves por usuario/grupo (desactivables con `#limite off`) y pausas internas entre envíos para proteger tu número contra bloqueos.
- **El dueño nunca tiene límites** y sus comandos tienen prioridad automática en la fila.

</details>

---

> [!IMPORTANT]
> ### Formato del número al vincular
> Escribe el número **todo junto, con código de país y sin espacios ni el `0` inicial**:
> - ❌ `+58 0414 123 4567`
> - ✅ `584141234567`

---

## 📱 Instalación en Android (Termux)

1. Instala **Termux** desde [F-Droid](https://f-droid.org/packages/com.termux/) o [GitHub Releases](https://github.com/termux/termux-app/releases).
2. Abre Termux, **copia y pega esta línea completa** y presiona Enter:

```bash
pkg update -y && pkg upgrade -y && pkg install -y git nodejs-lts ffmpeg python yt-dlp && git clone https://github.com/octavioviamonte2-svg/SidaBot.git ~/SidaBot && cd ~/SidaBot && npm install --omit=dev --no-audit --no-fund && bash start.sh
```

3. Elige **`1`** (código de vinculación) o **`2`** (QR), vincula en **WhatsApp → Dispositivos vinculados** y escribe tu número de dueño.

### Comandos útiles en Termux

```bash
# Volver a iniciar el bot (no hace falta vincular otra vez)
cd ~/SidaBot && bash start.sh

# Actualizar sin perder tu sesión ni tus datos
cd ~/SidaBot && git pull && npm install --omit=dev --no-audit --no-fund && bash start.sh

# Detener el bot si quedó en segundo plano
pkill -f start.sh; pkill -f "node index.js"

# Volver a vincular desde cero
rm -rf ~/SidaBot/baileys_auth_info && cd ~/SidaBot && bash start.sh
```

> [!TIP]
> Desactiva el **ahorro de batería** para Termux en Android para que el bot no se cierre cuando apagues la pantalla.

---

## 💻 Instalación en Windows

1. Instala **[Node.js 20 o superior](https://nodejs.org/)**.
2. Abre PowerShell o CMD e instala **FFmpeg** y **yt-dlp**:
   ```powershell
   winget install Gyan.FFmpeg
   winget install yt-dlp.yt-dlp
   ```
3. Descarga el bot arriba en **Code → Download ZIP** y descomprímelo *(o usa `git clone https://github.com/octavioviamonte2-svg/SidaBot.git`)*.
4. Abre la carpeta y haz doble clic en **`iniciar.bat`**.
   - La primera vez instala todo automáticamente y te pregunta cómo vincular (`1` código o `2` QR).
   - Para volver a iniciarlo otro día, solo abre **`iniciar.bat`** otra vez.

---

## 🐧 Instalación en Linux (Ubuntu / Debian / VPS)

```bash
sudo apt update && sudo apt install -y git ffmpeg yt-dlp curl
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
git clone https://github.com/octavioviamonte2-svg/SidaBot.git ~/SidaBot
cd ~/SidaBot && npm install --omit=dev --no-audit --no-fund && bash start.sh
```

- **Volver a iniciar:** `cd ~/SidaBot && bash start.sh`
- **Dejarlo 24/7 en segundo plano:** `screen -S sidabot bash -c "cd ~/SidaBot && bash start.sh"`

---

<details>
<summary><b>🤖 Opcional: Activar Gemini gratis en #sida / #ia</b></summary>

`#sida` y `#ia` funcionan sin API usando el lore y los apodos del grupo. Si además quieres respuestas completas con **Gemini 2.5 Flash**:

1. Obtén tu clave gratuita en [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Crea `config/ai.json` dentro de la carpeta del bot:
   ```json
   {
     "geminiApiKey": "TU_CLAVE_AQUI"
   }
   ```
3. Reinicia el bot.

</details>

<details>
<summary><b>🔌 Cerrar la sesión del dispositivo vinculado</b></summary>

1. Abre WhatsApp en tu teléfono → **Dispositivos vinculados**.
2. Toca el dispositivo del bot y pulsa **Cerrar sesión**.
3. Si quieres volver a vincularlo después, borra la carpeta `baileys_auth_info` e inicia el bot de nuevo.

</details>

---

## 📄 Licencia y Créditos

Publicado bajo licencia **MIT** (ver [LICENSE](LICENSE)). Basado originalmente en [opgbl/BotStickers](https://github.com/opgbl/BotStickers) y expandido con descargas universales, memes/clips, sistema Nekotina, IA con lore persistente, Akinator, historias interactivas y notas de voz con personajes.
