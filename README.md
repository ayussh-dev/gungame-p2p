# 🎯 GunGame P2P

**Browser-based P2P tactical shooter inspired by Counter-Strike's GunGame mode.**  
Zero server cost • Zero installs • Works on desktop & mobile

![GunGame P2P](https://img.shields.io/badge/Status-Playable-brightgreen)
![P2P](https://img.shields.io/badge/Network-WebRTC%20P2P-blue)
![License](https://img.shields.io/badge/License-MIT-yellow)

---

## 🎮 Features

- **Real P2P Multiplayer** — WebRTC mesh networking, no game server needed
- **GunGame Progression** — 6 weapons: Pistol → SMG → Rifle → Sniper → Shotgun → 🔪 Golden Knife
- **Knife Demotion** — Get knifed? Lose a weapon level!
- **Tactical Top-Down Gameplay** — WASD move, mouse aim, walls for cover, dash ability
- **Cross-Platform** — Desktop (mouse/keyboard) + Mobile (dual joysticks)
- **Cyberpunk Dark Theme** — Animated backgrounds, particle effects, screen shake, kill feed
- **Instant Join** — Share a 6-character room code, friends click and play

---

## 🚀 Quick Start

### Prerequisites
- **Node.js 18+** — [Download here](https://nodejs.org/)
- **Python 3.8+** (for the launcher script)

### Option 1: Python Launcher (Easiest)
```bash
cd gungame-p2p
python run.py
```
Opens `http://localhost:3000` automatically.

### Option 2: Manual Start
```bash
# Terminal 1: Signaling server
cd signaling-server
npm install
node server.js

# Terminal 2: Web server (from project root)
python -m http.server 3000
# OR: npx serve .
```
Then open `http://localhost:3000`

### Option 3: Windows Launcher
Double-click `launch.bat`

---

## 🌐 Playing with Friends

### Same Network (LAN)
1. Start the game with `python run.py`
2. Find your local IP: `ipconfig` (Windows) / `ifconfig` (Mac/Linux)
3. Share: `http://YOUR_IP:3000?room=ABC123&name=YourName`
4. Friends open the link on their devices

### Over Internet (Requires Deployed Signaling)
1. Deploy `signaling-server/` to **Railway**, **Render**, or **Fly.io** (free tiers)
2. Update `SIGNALING_URL` in `js/network.js` or use the dropdown in lobby
3. Share the HTTPS URL with friends anywhere

---

## 🎯 How to Play

| Action | Desktop | Mobile |
|--------|---------|--------|
| Move | WASD / Arrow Keys | Left Joystick |
| Aim | Mouse | Right Joystick |
| Shoot | Left Click / Hold | 🔫 Button (hold) |
| Dash | Space | ⚡ Button |
| Reload | R | Auto when empty |

### Weapon Progression
1. **Pistol** — Balanced starter
2. **SMG** — High fire rate, close range
3. **Rifle** — Accurate, medium range
4. **Sniper** — One-shot kill, slow fire
5. **Shotgun** — Devastating close range
6. **🔪 Golden Knife** — Instant kill, melee only → **WIN!**

### Mechanics
- **Kill** = Next weapon
- **Knife Kill** = Victim loses a weapon level
- **Golden Knife Kill** = Instant victory!
- **Dash** (Space) — Quick dodge, 1s cooldown
- **Walls** — Block bullets, use for cover

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|------------|
| **Graphics** | HTML5 Canvas API |
| **Networking** | WebRTC DataChannels (P2P mesh) |
| **Signaling** | WebSocket (Node.js + `ws`) |
| **Physics** | Custom 2D collision + raycasting |
| **Architecture** | ES Modules, deterministic fixed-timestep loop |
| **Styling** | CSS Custom Properties, animations, glassmorphism |

---

## 📁 Project Structure

```
gungame-p2p/
├── index.html           # Main HTML (lobby, game, gameover screens)
├── style.css            # Cyberpunk dark theme, animations, responsive
├── run.py               # Python launcher (starts both servers)
├── launch.bat           # Windows one-click launcher
├── js/
│   ├── app.js           # Main entry, UI state machine, network callbacks
│   ├── game.js          # Game engine: players, bullets, physics, rendering
│   ├── network.js       # WebRTC mesh manager, signaling client
│   ├── weapons.js       # Weapon definitions, progression, instances
│   └── particles.js     # Particle systems, screen shake, floating text
└── signaling-server/
    ├── server.js        # Minimal WebSocket signaling hub
    └── package.json     # Dependencies (ws)
```

---

## 🔧 Configuration

### Signaling Server URL
Edit `js/network.js` or use the dropdown in the lobby:
```javascript
const SIGNALING_URL = 'wss://your-server.railway.app';  // Production
// or
const SIGNALING_URL = 'ws://localhost:3001';            // Local
```

### Game Constants (in `js/game.js`)
```javascript
const MAP_WIDTH = 2400;
const MAP_HEIGHT = 1800;
const PLAYER_SPEED = 280;
const DASH_SPEED = 800;
const DASH_COOLDOWN = 1000;
```

### Add Custom Maps
Modify the `WALLS` array in `js/game.js`:
```javascript
const WALLS = [
  { x: 0, y: 0, w: MAP_WIDTH, h: 40 },
  // Add your walls: { x, y, w, h }
];
```

---

## 🌍 Deploy Signaling Server (Free)

### Railway (Recommended)
1. Fork this repo or create new Railway project
2. Add `signaling-server/` as service
3. Set `PORT` environment variable (Railway does this auto)
4. Deploy → Get `wss://your-app.railway.app`

### Render
1. New Web Service → Connect repo
2. Build: `npm install` | Start: `node server.js`
3. Free tier spins down after inactivity

### Fly.io
```bash
cd signaling-server
fly launch
fly deploy
```

---

## 🐛 Troubleshooting

| Issue | Fix |
|-------|-----|
| "WebRTC connection failed" | Ensure HTTPS for production (required for WebRTC), check firewall |
| Can't connect on mobile | Use same WiFi, check phone isn't on "Isolated" network |
| High latency | Deploy signaling server closer to players, reduce `broadcastInterval` |
| Peers don't see each other | Check browser console for ICE candidate errors, try different STUN servers |
| Game doesn't load | Open DevTools → Console, check for module import errors |

---

## 📝 Development

### Run in Dev Mode
```bash
# Terminal 1
cd signaling-server && node server.js

# Terminal 2
python -m http.server 3000
# OR: npx serve .
```

### Test Multiplayer Locally
Open multiple browser tabs:
- Tab 1: `http://localhost:3000?room=TEST&name=Player1`
- Tab 2: `http://localhost:3000?room=TEST&name=Player2`
- Tab 3: `http://localhost:3000?room=TEST&name=Player3`

### Add Features
- **New weapons**: Edit `js/weapons.js` → add to `WEAPONS` array
- **New particles**: Edit `js/particles.js` → add static methods to `ParticleSystem`
- **New walls**: Edit `WALLS` array in `js/game.js`
- **Sound**: Add Web Audio API in `game.js` bullet/weapon fire

---

## 🤝 Contributing

PRs welcome! Ideas:
- [ ] Sound effects (Web Audio API)
- [ ] More map layouts
- [ ] Spectator mode
- [ ] Team modes (2v2, 3v3)
- [ ] Custom game settings (HP, speed, etc.)
- [ ] Replay system (deterministic sim → record inputs)
- [ ] Bot/AI players for solo practice

---

## 📄 License

MIT — Free to use, modify, share. Attribution appreciated!

---

## 🙏 Credits

Built with:
- **WebRTC** for P2P networking
- **Canvas API** for 2D rendering
- **CSS Custom Properties** for theming
- Inspired by Counter-Strike's GunGame & classic top-down shooters

---

**Made for late-night coding sessions with friends. Have fun! 🎯**