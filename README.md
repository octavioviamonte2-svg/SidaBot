<div align="center">

# ⚡ Sida Bot v2

**Bot multifunción para WhatsApp: stickers con sonido, descargas universales (1,000+ sitios y fotos de TikTok), clips de streamers, memes, economía estilo Nekotina, IA con lore del grupo, Akinator, historias interactivas y notas de voz con personajes.**

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=node.js&logoColor=white)
![WhatsApp](https://img.shields.io/badge/WhatsApp-Baileys-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)
![Plataformas](https://img.shields.io/badge/Plataformas-Windows%20%7C%20Termux%20%7C%20Linux-0078D4?style=for-the-badge)
![Comandos](https://img.shields.io/badge/Comandos-245%2B-FF6B00?style=for-the-badge)
![Licencia](https://img.shields.io/badge/Licencia-MIT-blue?style=for-the-badge)

</div>

---

## ✨ Qué trae Sida Bot

| Categoría | Funciones destacadas |
| --- | --- |
| 🎨 **Stickers** | `#s` (foto/video/link), `#s "texto"`, `#sc` (circular), `#s+a` (video con sonido), `#sa` (**combina imagen/sticker + audio → sticker con sonido**), `#ttp <texto>`, `#s-name`, autor dinámico con el nombre de quien lo crea |
| 📥 **Descargas Universales** | `#dl <link>` (YouTube, TikTok videos y **carruseles de fotos**, Instagram, Facebook, X, Reddit, Pinterest y 1,000+ sitios), `#mp3 <link>`, `#play <canción>`, `#play video <nombre>` |
| 😂 **Memes y Clips** | `#clip [streamer]` (Xokas, IlloJuan, Speed, Spreen, Ibai…), `#videomeme`, `#plantilla` (imágenes de memes **sin texto**), `#momo` / `#shitpost`, `#meme arriba \| abajo`, `#wasted`, `#cuadro`, `#deepfry`, `#gigachad`, `#rojo`, `#pixel` |
| 🔊 **Audio y Video** | `#ardilla`, `#grave`, `#robot`, `#earrape`, `#reversa`, `#lento` (*slowed+reverb*), `#rapido`, `#toaudio`, `#gif`, `#velocidad`, `#voltear`, `#unir` (imagen + audio → MP4), `#toimg`, `#tomp4`, `#recortar` |
| 🎭 **IA, Lore, Voz y Juegos** | `#sida <texto>` / `#lore` / `#apodo` (memoria persistente del grupo + soporte opcional Gemini), `#akinator`, `#aventura` (`#1`/`#2`), `#juez`, `#resumen` / `#telenovela` / `#noticiero`, `#imitar @user`, `#voz [personaje] <texto>` |
| 💰 **Economía y Social (Nekotina)** | `#daily`, `#work`, `#crime`, `#rob`, `#bal`, `#dep`/`#with`, `#pay`, `#tienda`, `#comprar`, `#pescar`, `#minar`, `#slots`, `#apostar`, `#ruleta`, `#perfil`, `#nivel` (XP automática), `#casarse`, `#adoptar`, `#mascota`, `#cuidar` |
| 💞 **Reacciones GIF y Grupo** | `#kiss`, `#hug`, `#slap`, `#pat`, `#kick`, `#punch`, `#bite`, `#dance`, `#cry`, `#blush`, `#laugh` (GIFs animados en bucle), `#todos`, `#top`, `#ship`, `#duelo`, `#aura`, `#npc`, `#chiste`, `#roast`, `#piropo`, `#verdad`, `#reto`, `#qr` |

> [!TIP]
> Escribe **`#menu`** dentro de WhatsApp en cualquier momento para ver la lista completa de comandos, o **`#ping`** para ver la velocidad y estado del bot.

---

## 📱 Instalación en Android (Termux)

1. Instala **Termux** desde [F-Droid](https://f-droid.org/packages/com.termux/) o [GitHub Releases](https://github.com/termux/termux-app/releases) *(evita versiones viejas de Play Store)*.
2. Abre Termux, **copia y pega todo este comando** y presiona Enter:

```bash
pkg update -y && pkg upgrade -y && pkg install -y git nodejs-lts ffmpeg python yt-dlp && git clone https://github.com/octavioviamonte2-svg/SidaBot.git ~/SidaBot && cd ~/SidaBot && npm install --omit=dev --no-audit --no-fund && bash start.sh
```

3. La primera vez te preguntará cómo vincular tu WhatsApp:
   - **`1`** → Con **código de vinculación** (te pedirá tu número todo junto con código de país, por ejemplo `584141234567`).
   - **`2`** → Escaneando **código QR**.
4. En tu teléfono abre **WhatsApp → Dispositivos vinculados → Vincular un dispositivo** y pon el código o escanea el QR.
5. Cuando pida tu **número de dueño**, escríbelo con código de país (sin espacios).

### Comandos útiles en Termux

```bash
# Volver a iniciar el bot (sin volver a vincular)
cd ~/SidaBot && bash start.sh

# Actualizar a la última versión sin perder tu sesión ni tus datos
cd ~/SidaBot && git pull && npm install --omit=dev --no-audit --no-fund && bash start.sh

# Detener el bot si quedó en segundo plano
pkill -f start.sh; pkill -f "node index.js"

# Volver a vincular desde cero (borra solo la sesión)
rm -rf ~/SidaBot/baileys_auth_info && cd ~/SidaBot && bash start.sh
```

> [!TIP]
> Desactiva el **ahorro de batería** para Termux en los ajustes de Android para que el sistema no cierre el bot cuando bloquees la pantalla.

---

## 💻 Instalación en Windows

1. Instala **[Node.js 20 o superior](https://nodejs.org/)**.
2. Instala **FFmpeg** y **yt-dlp** abriendo PowerShell o CMD:
   ```powershell
   winget install Gyan.FFmpeg
   winget install yt-dlp.yt-dlp
   ```
3. Descarga el bot:
   - Haz clic arriba en **Code → Download ZIP** y descomprímelo, **o** clónalo con:
     ```powershell
     git clone https://github.com/octavioviamonte2-svg/SidaBot.git
     ```
4. Entra a la carpeta y haz doble clic en **`iniciar.bat`**.
   - La primera vez instala las dependencias automáticamente y te guía para vincular WhatsApp (`1` código o `2` QR).
   - Las siguientes veces arranca directo sin pedir vincular otra vez.

---

## 🐧 Instalación en Linux (Ubuntu / Debian / VPS)

1. Instala **Node.js 20+**, **Git**, **FFmpeg** y **yt-dlp**:
   ```bash
   sudo apt update && sudo apt install -y git ffmpeg yt-dlp curl
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt install -y nodejs
   ```
2. Clona el bot, instala dependencias e inícialo:
   ```bash
   git clone https://github.com/octavioviamonte2-svg/SidaBot.git ~/SidaBot
   cd ~/SidaBot
   npm install --omit=dev --no-audit --no-fund
   bash start.sh
   ```
3. Vincula tu WhatsApp (`1` código o `2` QR) y escribe tu número de dueño.
   - **Para volver a iniciarlo:** `cd ~/SidaBot && bash start.sh`
   - **Para dejarlo 24/7 en segundo plano (opcional con `screen`):** `screen -S sidabot bash -c "cd ~/SidaBot && bash start.sh"`

---

## 👑 Comandos de Dueño

Solo funcionan desde el número que registraste como dueño (y el dueño no tiene límites de uso ni espera en fila):

| Comando | Qué hace |
| --- | --- |
| `#grupos on` / `off` | Activa o apaga el bot en grupos |
| `#privado on` / `off` | Activa o apaga el bot en chats privados |
| `#limite on` / `off` | Activa o desactiva los límites de spam |
| `#listagrupos` | Lista los grupos donde está el bot |
| `#permitir [número]` | Permite el bot solo en grupos específicos |
| `#quitar [número]` | Quita un grupo de la lista de permitidos |

---

<details>
<summary><b>🤖 Opcional: Conectar Gemini gratis para #sida / #ia</b></summary>

`#sida` y `#ia` funcionan sin configurar nada usando el lore y apodos del grupo. Si además quieres respuestas completas con **Gemini 2.5 Flash** (gratis en Google AI Studio):

1. Consigue una API key gratuita en [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Crea el archivo `config/ai.json` dentro de la carpeta del bot con este contenido:
   ```json
   {
     "geminiApiKey": "TU_CLAVE_AQUI"
   }
   ```
3. Reinicia el bot.

</details>

<details>
<summary><b>🔒 Seguridad y privacidad</b></summary>

- **Nunca compartas tu carpeta `baileys_auth_info/`**: contiene tu sesión de WhatsApp.
- Tu número de dueño (`config/owners.json`), tus ajustes (`config/settings.json`) y la base de datos del grupo (`data/`) se guardan **solo en tu dispositivo** y están bloqueados en `.gitignore`.
- > [!WARNING]
  > WhatsApp no permite oficialmente bots en cuentas personales. Úsalo con moderación en grupos pequeños o con un número secundario.

</details>

---

## 📄 Licencia y Créditos

Proyecto publicado bajo licencia **MIT** (ver [LICENSE](LICENSE)). Basado originalmente en [opgbl/BotStickers](https://github.com/opgbl/BotStickers) y expandido con descargas universales, memes/clips, sistema Nekotina, IA con lore, Akinator, historias interactivas y voces.
