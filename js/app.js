// GunGame P2P - Main Application Entry Point

import { GameEngine } from './game.js';
import { network } from './network.js';
import { WEAPONS, getWeaponById } from './weapons.js';

// Screen elements
const screens = {
  lobby: document.getElementById('lobby-screen'),
  connecting: document.getElementById('connecting-screen'),
  game: document.getElementById('game-screen'),
  gameover: document.getElementById('gameover-screen')
};

// Lobby elements
const playerNameInput = document.getElementById('player-name');
const roomCodeInput = document.getElementById('room-code');
const generateRoomBtn = document.getElementById('generate-room');
const signalingSelect = document.getElementById('signaling-select');
const joinBtn = document.getElementById('join-btn');
const joinBtnText = joinBtn.querySelector('.btn-text');
const joinBtnLoader = joinBtn.querySelector('.btn-loader');

// Connecting elements
const connectingStatus = document.getElementById('connecting-status');
const peerList = document.getElementById('peer-list');

// Game elements
const canvas = document.getElementById('game-canvas');
const healthFill = document.getElementById('health-fill');
const healthText = document.getElementById('health-text');
const ammoCurrent = document.getElementById('ammo-current');
const ammoReserve = document.getElementById('ammo-reserve');
const weaponIcon = document.getElementById('weapon-icon');
const weaponName = document.getElementById('weapon-name');
const weaponLevel = document.getElementById('weapon-level');
const killFeed = document.getElementById('kill-feed');
const leaderboardEntries = document.getElementById('leaderboard-entries');
const crosshair = document.getElementById('crosshair');
const mobileControls = document.getElementById('mobile-controls');
const moveJoystick = document.getElementById('move-joystick');
const aimJoystick = document.getElementById('aim-joystick');
const shootBtn = document.getElementById('shoot-btn');
const dashBtn = document.getElementById('dash-btn');

// Game over elements
const gameoverTitle = document.getElementById('gameover-title');
const finalStandings = document.getElementById('final-standings');
const playAgainBtn = document.getElementById('play-again-btn');
const backLobbyBtn = document.getElementById('back-lobby-btn');

// State
let gameEngine = null;
let myPeerId = null;
let myName = '';
let currentRoom = '';
let isMobile = /Mobi|Android/i.test(navigator.userAgent);

// Initialize
function init() {
  setupEventListeners();
  setupMobileControls();
  loadSavedName();
  checkUrlParams();
}

function setupEventListeners() {
  // Generate room code
  generateRoomBtn.addEventListener('click', () => {
    roomCodeInput.value = generateRoomCode();
    roomCodeInput.focus();
  });

  // Join button
  joinBtn.addEventListener('click', joinGame);

  // Enter key in inputs
  playerNameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') joinGame();
  });
  roomCodeInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') joinGame();
  });

  // Signaling server change
  signalingSelect.addEventListener('change', (e) => {
    window.SIGNALING_OVERRIDE = e.target.value;
  });

  // Game over buttons
  playAgainBtn.addEventListener('click', () => {
    showScreen('lobby');
  });
  backLobbyBtn.addEventListener('click', () => {
    showScreen('lobby');
  });

  // Save name on change
  playerNameInput.addEventListener('blur', () => {
    localStorage.setItem('gungame_name', playerNameInput.value);
  });
}

function setupMobileControls() {
  if (!isMobile) {
    mobileControls.classList.add('hidden');
    crosshair.classList.remove('hidden');
    return;
  }

  mobileControls.classList.remove('hidden');
  crosshair.classList.add('hidden');

  // Joystick implementation
  setupJoystick(moveJoystick, (dx, dy) => {
    gameEngine.input.left = dx < -0.2;
    gameEngine.input.right = dx > 0.2;
    gameEngine.input.up = dy < -0.2;
    gameEngine.input.down = dy > 0.2;
  });

  setupJoystick(aimJoystick, (dx, dy) => {
    if (gameEngine.localPlayer) {
      const cx = gameEngine.localPlayer.x;
      const cy = gameEngine.localPlayer.y;
      const sensitivity = 2000;
      gameEngine.input.aimX = cx + dx * sensitivity;
      gameEngine.input.aimY = cy + dy * sensitivity;
    }
  }, true);

  // Shoot button
  shootBtn.addEventListener('touchstart', (e) => { e.preventDefault(); gameEngine.input.shoot = true; });
  shootBtn.addEventListener('touchend', (e) => { e.preventDefault(); gameEngine.input.shoot = false; });

  // Dash button
  dashBtn.addEventListener('touchstart', (e) => { e.preventDefault(); gameEngine.input.dash = true; });
  dashBtn.addEventListener('touchend', (e) => { e.preventDefault(); gameEngine.input.dash = false; });
}

function setupJoystick(element, callback, isAim = false) {
  const knob = element.querySelector('.joystick-knob');
  let active = false;
  let startX = 0, startY = 0;
  const maxDist = 40;

  const getPos = (e) => {
    const touch = e.touches?.[0] || e;
    const rect = element.getBoundingClientRect();
    return {
      x: touch.clientX - rect.left - rect.width / 2,
      y: touch.clientY - rect.top - rect.height / 2
    };
  };

  const moveKnob = (x, y) => {
    const dist = Math.hypot(x, y);
    if (dist > maxDist) {
      x = (x / dist) * maxDist;
      y = (y / dist) * maxDist;
    }
    knob.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
    return { dx: x / maxDist, dy: y / maxDist };
  };

  element.addEventListener('touchstart', (e) => {
    e.preventDefault();
    active = true;
    const pos = getPos(e);
    startX = pos.x;
    startY = pos.y;
    moveKnob(0, 0);
  }, { passive: false });

  window.addEventListener('touchmove', (e) => {
    if (!active) return;
    e.preventDefault();
    const pos = getPos(e);
    const { dx, dy } = moveKnob(pos.x - startX, pos.y - startY);
    callback(dx, dy);
  }, { passive: false });

  window.addEventListener('touchend', () => {
    if (!active) return;
    active = false;
    moveKnob(0, 0);
    callback(0, 0);
  });
}

function loadSavedName() {
  const saved = localStorage.getItem('gungame_name');
  if (saved) playerNameInput.value = saved;
}

function checkUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const room = params.get('room');
  const name = params.get('name');
  if (room) roomCodeInput.value = room.toUpperCase();
  if (name) playerNameInput.value = name;
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function showScreen(screenName) {
  for (const [name, el] of Object.entries(screens)) {
    el.classList.toggle('active', name === screenName);
  }
}

async function joinGame() {
  const name = playerNameInput.value.trim() || 'Player';
  const room = roomCodeInput.value.trim().toUpperCase() || generateRoomCode();
  myName = name;

  // Update URL
  window.history.replaceState({}, '', `?room=${room}&name=${encodeURIComponent(name)}`);

  // Show connecting
  showScreen('connecting');
  connectingStatus.textContent = 'Connecting to signaling server...';
  peerList.innerHTML = '';

  // Override signaling URL if selected
  if (window.SIGNALING_OVERRIDE) {
    // We'll handle this in network by passing it
  }

  try {
    // Set up network callbacks
    network.setCallbacks({
      onPeerJoined: (peerId) => {
        addPeerBadge(peerId, false);
        connectingStatus.textContent = `Peer connected: ${peerId.slice(0, 8)}...`;
      },
      onPeerLeft: (peerId) => {
        updatePeerBadge(peerId, false);
      },
      onConnected: (peerId) => {
        updatePeerBadge(peerId, true);
      },
      onStateReceived: (peerId, state) => {
        if (gameEngine) {
          gameEngine.updateRemoteState(peerId, state);
        }
      },
      onGameEvent: (peerId, event) => {
        if (gameEngine) {
          gameEngine.handleRemoteEvent(peerId, event);
        }
      },
      onError: (msg) => {
        alert('Connection error: ' + msg);
        showScreen('lobby');
      }
    });

    // Join room
    currentRoom = await network.joinRoom(room);
    myPeerId = network.peerId;

    connectingStatus.textContent = 'All peers connected! Starting game...';

    // Small delay for UI
    await new Promise(r => setTimeout(r, 500));

    startGame();
  } catch (err) {
    console.error('Join failed:', err);
    connectingStatus.textContent = 'Failed to connect: ' + err.message;
    await new Promise(r => setTimeout(r, 2000));
    showScreen('lobby');
  }
}

function addPeerBadge(peerId, connected) {
  const badge = document.createElement('div');
  badge.className = 'peer-badge' + (connected ? ' connected' : '');
  badge.id = 'peer-' + peerId;
  badge.textContent = peerId.slice(0, 8);
  peerList.appendChild(badge);
}

function updatePeerBadge(peerId, connected) {
  const badge = document.getElementById('peer-' + peerId);
  if (badge) {
    badge.classList.toggle('connected', connected);
  }
}

function startGame() {
  showScreen('game');

  // Initialize game engine
  gameEngine = new GameEngine(canvas);

  // Find spawn position (spread out based on peer order)
  const spawns = [
    { x: 200, y: 200 },
    { x: MAP_WIDTH - 200, y: 200 },
    { x: 200, y: MAP_HEIGHT - 200 },
    { x: MAP_WIDTH - 200, y: MAP_HEIGHT - 200 },
    { x: MAP_WIDTH / 2, y: 200 },
    { x: MAP_WIDTH / 2, y: MAP_HEIGHT - 200 },
    { x: 200, y: MAP_HEIGHT / 2 },
    { x: MAP_WIDTH - 200, y: MAP_HEIGHT / 2 }
  ];

  // We don't know our index yet, use a random one for now
  const spawn = spawns[Math.floor(Math.random() * spawns.length)];
  gameEngine.createLocalPlayer(myName, spawn.x, spawn.y);

  // Add existing peers as remote players
  for (const [peerId, peer] of network.peers) {
    if (peer.lastState) {
      gameEngine.addRemotePlayer(peerId, peer.lastState.name || 'Player', peer.lastState.x, peer.lastState.y);
    }
  }

  // Set up game callbacks
  gameEngine.onKillFeed = handleKillFeed;
  gameEngine.onLeaderboardUpdate = handleLeaderboardUpdate;
  gameEngine.onWeaponChange = handleWeaponChange;
  gameEngine.onGameOver = handleGameOver;

  // Start game loop
  gameEngine.start();

  // Start HUD update loop
  startHudLoop();
}

function handleKillFeed(data) {
  const entry = document.createElement('div');
  entry.className = 'kill-entry' + (data.isLocalKiller ? ' killer' : '') + (data.isLocalVictim ? ' victim' : '');
  entry.innerHTML = `
    <span class="kill-killer">${escapeHtml(data.killer)}</span>
    <span class="kill-weapon">${getWeaponIcon(data.weapon)}</span>
    <span class="kill-victim">${escapeHtml(data.victim)}</span>
  `;
  killFeed.insertBefore(entry, killFeed.firstChild);

  // Limit entries
  while (killFeed.children.length > 10) {
    killFeed.removeChild(killFeed.lastChild);
  }

  // Animate in
  requestAnimationFrame(() => {
    entry.style.animation = 'killIn 0.3s ease forwards';
  });
}

function handleLeaderboardUpdate(entries) {
  leaderboardEntries.innerHTML = '';
  for (const entry of entries) {
    const el = document.createElement('div');
    el.className = 'leaderboard-entry' + (entry.isSelf ? ' self' : '');
    el.innerHTML = `
      <span class="player-name">#${entry.rank} ${escapeHtml(entry.name)}</span>
      <span class="player-stats">
        <span class="player-score">${entry.kills}</span>
        <span class="player-level">LVL ${entry.level}</span>
      </span>
    `;
    leaderboardEntries.appendChild(el);
  }
}

function handleWeaponChange(weapon) {
  weaponIcon.textContent = weapon.icon;
  weaponName.textContent = weapon.name;
  weaponLevel.textContent = `LVL ${weapon.level}/6`;

  // Animation
  const display = document.getElementById('weapon-display');
  display.style.animation = 'none';
  requestAnimationFrame(() => {
    display.style.animation = 'weaponIn 0.4s ease forwards';
  });

  // Weapon switch particles
  if (gameEngine.localPlayer) {
    const particles = window.ParticleSystem?.weaponSwitch(
      gameEngine.localPlayer.x, gameEngine.localPlayer.y, weapon.color
    );
    if (particles && gameEngine.particles) {
      for (const p of particles) gameEngine.particles.add(p);
    }
  }
}

function handleGameOver(winner, allPlayers) {
  showScreen('gameover');

  if (winner.isLocal) {
    gameoverTitle.textContent = 'VICTORY! 🏆';
    gameoverTitle.style.background = 'linear-gradient(135deg, #ffb800, #ffd700)';
    gameoverTitle.style.webkitBackgroundClip = 'text';
    gameoverTitle.style.webkitTextFillColor = 'transparent';
  } else {
    gameoverTitle.textContent = 'DEFEAT';
    gameoverTitle.style.background = 'linear-gradient(135deg, #ff3e5a, #ff6b4a)';
    gameoverTitle.style.webkitBackgroundClip = 'text';
    gameoverTitle.style.webkitTextFillColor = 'transparent';
  }

  // Sort players by kills
  const sorted = allPlayers
    .filter(p => p.alive || p.kills > 0)
    .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);

  finalStandings.innerHTML = '';
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    const entry = document.createElement('div');
    entry.className = 'final-entry' + (i === 0 ? ' winner' : '') + (p.isLocal ? ' self' : '');
    entry.innerHTML = `
      <span class="rank">#${i + 1}</span>
      <span class="name">${escapeHtml(p.name)}${p.isLocal ? ' (YOU)' : ''}</span>
      <span class="stats">
        <span class="stat kills">${p.kills} kills</span>
        <span class="stat deaths">${p.deaths} deaths</span>
        <span class="stat level">LVL ${p.level}</span>
      </span>
    `;
    finalStandings.appendChild(entry);
  }

  // Cleanup network
  network.disconnect();
}

function startHudLoop() {
  const updateHud = () => {
    if (!gameEngine || !gameEngine.localPlayer || !gameEngine.running) return;

    const p = gameEngine.localPlayer;
    const w = p.weapon;

    // Health
    healthFill.style.width = `${(p.hp / p.maxHp) * 100}%`;
    healthText.textContent = p.hp;

    // Ammo
    if (w.def.isMelee) {
      ammoCurrent.textContent = '∞';
      ammoReserve.textContent = '—';
    } else {
      ammoCurrent.textContent = w.currentAmmo;
      ammoReserve.textContent = w.reserveAmmo;
    }

    // Weapon
    weaponIcon.textContent = w.def.icon;
    weaponName.textContent = w.def.name;
    weaponLevel.textContent = `LVL ${w.def.level}/6`;

    requestAnimationFrame(updateHud);
  };
  requestAnimationFrame(updateHud);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function getWeaponIcon(weaponId) {
  const w = getWeaponById(weaponId);
  return w ? w.icon : '🔫';
}

// Expose for global access
window.network = network;
window.GameEngine = GameEngine;

// MAP_WIDTH from game.js
const MAP_WIDTH = 2400;
const MAP_HEIGHT = 1800;

// Start
init();