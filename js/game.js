// GunGame P2P - Core Game Engine

import { WEAPONS, getWeaponById, getNextWeapon, getPreviousWeapon, WeaponInstance } from './weapons.js';
import { ParticleSystem, Particle, ScreenShake, FloatingText } from './particles.js';

// Game constants
const MAP_WIDTH = 2400;
const MAP_HEIGHT = 1800;
const PLAYER_RADIUS = 18;
const PLAYER_SPEED = 280;
const DASH_SPEED = 800;
const DASH_DURATION = 150;
const DASH_COOLDOWN = 1000;

// Wall layout (simple arena with cover)
const WALLS = [
  // Border walls
  { x: 0, y: 0, w: MAP_WIDTH, h: 40 },           // Top
  { x: 0, y: MAP_HEIGHT - 40, w: MAP_WIDTH, h: 40 }, // Bottom
  { x: 0, y: 0, w: 40, h: MAP_HEIGHT },           // Left
  { x: MAP_WIDTH - 40, y: 0, w: 40, h: MAP_HEIGHT }, // Right
  // Center cover
  { x: MAP_WIDTH / 2 - 150, y: MAP_HEIGHT / 2 - 40, w: 300, h: 80 },
  // Side covers
  { x: 200, y: 300, w: 80, h: 200 },
  { x: MAP_WIDTH - 280, y: 300, w: 80, h: 200 },
  { x: 200, y: MAP_HEIGHT - 500, w: 80, h: 200 },
  { x: MAP_WIDTH - 280, y: MAP_HEIGHT - 500, w: 80, h: 200 },
  // Mid covers
  { x: MAP_WIDTH / 2 - 40, y: 200, w: 80, h: 150 },
  { x: MAP_WIDTH / 2 - 40, y: MAP_HEIGHT - 350, w: 80, h: 150 },
];

class Player {
  constructor(id, name, x, y, isLocal = false) {
    this.id = id;
    this.name = name;
    this.x = x;
    this.y = y;
    this.angle = 0;
    this.hp = 100;
    this.maxHp = 100;
    this.weapon = new WeaponInstance('pistol');
    this.kills = 0;
    this.deaths = 0;
    this.level = 1;
    this.alive = true;
    this.isLocal = isLocal;
    this.color = this.generateColor();
    this.lastUpdate = performance.now();

    // Movement
    this.vx = 0;
    this.vy = 0;
    this.targetX = x;
    this.targetY = y;
    this.targetAngle = 0;

    // Dash
    this.dashing = false;
    this.dashEndTime = 0;
    this.lastDashTime = 0;

    // Visual
    this.hitFlash = 0;
    this.killFlash = 0;
  }

  generateColor() {
    const hue = (this.id.split('').reduce((a, b) => a + b.charCodeAt(0), 0) * 137) % 360;
    return `hsl(${hue}, 70%, 55%)`;
  }

  update(dt, input) {
    if (!this.alive) return;

    const now = performance.now();

    // Dash handling
    if (this.dashing) {
      if (now >= this.dashEndTime) {
        this.dashing = false;
      }
    }

    // Local player: apply input directly
    if (this.isLocal && input) {
      this.handleInput(input, dt, now);
    }

    // Interpolate remote players
    if (!this.isLocal) {
      this.interpolate(dt);
    }

    // Update weapon
    if (this.weapon.isReloading) {
      this.weapon.updateReload(now);
    }

    // Update visual effects
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.killFlash > 0) this.killFlash -= dt;
  }

  handleInput(input, dt, now) {
    // Movement
    let moveX = 0, moveY = 0;
    if (input.up) moveY -= 1;
    if (input.down) moveY += 1;
    if (input.left) moveX -= 1;
    if (input.right) moveX += 1;

    // Normalize diagonal
    if (moveX !== 0 && moveY !== 0) {
      const len = Math.sqrt(moveX * moveX + moveY * moveY);
      moveX /= len;
      moveY /= len;
    }

    const speed = this.dashing ? DASH_SPEED : PLAYER_SPEED;
    this.vx = moveX * speed;
    this.vy = moveY * speed;

    // Apply velocity with collision
    const newX = this.x + this.vx * dt;
    const newY = this.y + this.vy * dt;

    if (!this.checkWallCollision(newX, this.y)) this.x = newX;
    if (!this.checkWallCollision(this.x, newY)) this.y = newY;

    // Aim angle
    if (input.aimX !== undefined && input.aimY !== undefined) {
      this.angle = Math.atan2(input.aimY - this.y, input.aimX - this.x);
    }

    // Shooting
    if (input.shoot) {
      this.tryShoot(now);
    }

    // Reload
    if (input.reload) {
      this.weapon.startReload(now);
    }

    // Dash
    if (input.dash && !this.dashing && now - this.lastDashTime >= DASH_COOLDOWN) {
      this.startDash(now);
    }
  }

  startDash(now) {
    this.dashing = true;
    this.dashEndTime = now + DASH_DURATION;
    this.lastDashTime = now;
  }

  interpolate(dt) {
    // Smooth interpolation for remote players
    const lerpFactor = 1 - Math.pow(0.001, dt);
    this.x += (this.targetX - this.x) * lerpFactor * 15 * dt;
    this.y += (this.targetY - this.y) * lerpFactor * 15 * dt;

    // Angle interpolation
    let diff = this.targetAngle - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.angle += diff * lerpFactor * 15 * dt;
  }

  checkWallCollision(x, y) {
    for (const wall of WALLS) {
      const closestX = Math.max(wall.x, Math.min(x, wall.x + wall.w));
      const closestY = Math.max(wall.y, Math.min(y, wall.y + wall.h));
      const dx = x - closestX;
      const dy = y - closestY;
      if (dx * dx + dy * dy < PLAYER_RADIUS * PLAYER_RADIUS) {
        return true;
      }
    }
    return false;
  }

  tryShoot(now) {
    if (this.weapon.fire(now)) {
      return this.createShot(now);
    }
    return null;
  }

  createShot(now) {
    const w = this.weapon.def;
    const shots = [];

    const pelletCount = w.pellets || 1;
    for (let i = 0; i < pelletCount; i++) {
      const spread = (Math.random() - 0.5) * w.spread * 2;
      const angle = this.angle + spread;
      shots.push({
        x: this.x + Math.cos(this.angle) * 25,
        y: this.y + Math.sin(this.angle) * 25,
        angle,
        damage: w.damage,
        speed: w.bulletSpeed,
        range: w.range,
        weaponId: this.weapon.id,
        shooterId: this.id,
        timestamp: now
      });
    }
    return shots;
  }

  takeDamage(amount, attackerId) {
    if (!this.alive) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.2;
    if (this.hp <= 0) {
      this.die(attackerId);
      return true; // killed
    }
    return false;
  }

  die(attackerId) {
    this.alive = false;
    this.deaths++;
    // Weapon demotion (unless knife)
    if (this.weapon.id !== 'knife') {
      const prev = getPreviousWeapon(this.weapon.id);
      this.weapon = new WeaponInstance(prev.id);
      this.level = prev.level;
    }
  }

  respawn() {
    // Find safe spawn
    const spawns = [
      { x: 150, y: 150 },
      { x: MAP_WIDTH - 150, y: 150 },
      { x: 150, y: MAP_HEIGHT - 150 },
      { x: MAP_WIDTH - 150, y: MAP_HEIGHT - 150 },
      { x: MAP_WIDTH / 2, y: MAP_HEIGHT / 2 }
    ];
    const spawn = spawns[Math.floor(Math.random() * spawns.length)];
    this.x = spawn.x;
    this.y = spawn.y;
    this.targetX = spawn.x;
    this.targetY = spawn.y;
    this.hp = this.maxHp;
    this.alive = true;
    this.vx = 0;
    this.vy = 0;
  }

  addKill(victimId) {
    this.kills++;
    this.killFlash = 0.4;

    // Weapon progression
    const next = getNextWeapon(this.weapon.id);
    if (next) {
      this.weapon = new WeaponInstance(next.id);
      this.level = next.level;
      return next; // Return new weapon for UI notification
    }
    return null; // Winner!
  }

  updateState(state) {
    this.targetX = state.x;
    this.targetY = state.y;
    this.targetAngle = state.angle;
    this.hp = state.hp;
    this.kills = state.kills;
    this.level = state.level;
    this.alive = state.alive;
    if (state.weapon !== this.weapon.id) {
      this.weapon = new WeaponInstance(state.weapon);
    }
  }

  getState() {
    return {
      id: this.id,
      name: this.name,
      x: this.x,
      y: this.y,
      angle: this.angle,
      hp: this.hp,
      weapon: this.weapon.id,
      kills: this.kills,
      level: this.level,
      alive: this.alive
    };
  }

  draw(ctx, camera) {
    if (!this.alive) return;

    const screenX = this.x - camera.x;
    const screenY = this.y - camera.y;

    // Skip if off-screen (with margin)
    if (screenX < -50 || screenX > ctx.canvas.width + 50 ||
        screenY < -50 || screenY > ctx.canvas.height + 50) return;

    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.rotate(this.angle);

    // Hit flash
    if (this.hitFlash > 0) {
      ctx.shadowColor = '#ff3e5a';
      ctx.shadowBlur = 20 * this.hitFlash * 5;
    }
    // Kill flash
    if (this.killFlash > 0) {
      ctx.shadowColor = '#ffb800';
      ctx.shadowBlur = 30 * this.killFlash * 2.5;
    }

    // Dash trail effect
    if (this.dashing) {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 30, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Player body
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, PLAYER_RADIUS);
    gradient.addColorStop(0, this.color);
    gradient.addColorStop(1, this.adjustColor(this.color, -30));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // Outline
    ctx.strokeStyle = this.isLocal ? '#00d4aa' : '#fff';
    ctx.lineWidth = this.isLocal ? 2.5 : 1.5;
    ctx.globalAlpha = this.isLocal ? 1 : 0.6;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Direction indicator
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(PLAYER_RADIUS + 2, 0);
    ctx.lineTo(PLAYER_RADIUS + 10, -5);
    ctx.lineTo(PLAYER_RADIUS + 10, 5);
    ctx.closePath();
    ctx.fill();

    // Weapon barrel
    const w = this.weapon.def;
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(PLAYER_RADIUS, 0);
    ctx.lineTo(PLAYER_RADIUS + 20, 0);
    ctx.stroke();

    // Name tag
    ctx.restore();
    ctx.font = 'bold 11px Outfit, sans-serif';
    ctx.textAlign = 'center';
    const nameY = screenY - PLAYER_RADIUS - 18;
    // Outline
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.strokeText(this.name, screenX, nameY);
    // Text
    ctx.fillStyle = this.isLocal ? '#00d4aa' : '#fff';
    ctx.fillText(this.name, screenX, nameY);

    // HP bar above head
    const barW = 40;
    const barH = 4;
    const barX = screenX - barW / 2;
    const barY = nameY - 10;
    ctx.fillStyle = '#333';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = this.hp > 50 ? '#00d4aa' : (this.hp > 25 ? '#ffb800' : '#ff3e5a');
    ctx.fillRect(barX, barY, barW * (this.hp / this.maxHp), barH);
  }

  adjustColor(color, amount) {
    // Simple color adjustment for gradient
    return color;
  }
}

class Bullet {
  constructor(shot) {
    this.x = shot.x;
    this.y = shot.y;
    this.angle = shot.angle;
    this.damage = shot.damage;
    this.speed = shot.speed;
    this.range = shot.range;
    this.traveled = 0;
    this.weaponId = shot.weaponId;
    this.shooterId = shot.shooterId;
    this.active = true;
    this.trail = [];
  }

  update(dt, players) {
    if (!this.active) return null;

    const dx = Math.cos(this.angle) * this.speed * dt;
    const dy = Math.sin(this.angle) * this.speed * dt;

    // Trail
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 8) this.trail.shift();

    // Move
    this.x += dx;
    this.y += dy;
    this.traveled += Math.sqrt(dx * dx + dy * dy);

    // Range check
    if (this.traveled >= this.range) {
      this.active = false;
      return null;
    }

    // Wall collision
    for (const wall of WALLS) {
      if (this.x >= wall.x && this.x <= wall.x + wall.w &&
          this.y >= wall.y && this.y <= wall.y + wall.h) {
        this.active = false;
        return { type: 'wall', x: this.x, y: this.y };
      }
    }

    // Player collision
    for (const [id, player] of players) {
      if (id === this.shooterId || !player.alive) continue;
      const dist = Math.hypot(this.x - player.x, this.y - player.y);
      if (dist < PLAYER_RADIUS + 8) {
        this.active = false;
        return { type: 'player', targetId: id, damage: this.damage, x: this.x, y: this.y };
      }
    }

    return null;
  }

  draw(ctx, camera) {
    if (!this.active) return;

    const screenX = this.x - camera.x;
    const screenY = this.y - camera.y;

    // Trail
    ctx.strokeStyle = this.weaponId === 'sniper' ? '#aa66cc' : '#00d4aa';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      const tx = t.x - camera.x;
      const ty = t.y - camera.y;
      if (i === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Bullet
    ctx.fillStyle = '#fff';
    ctx.shadowColor = this.weaponId === 'sniper' ? '#aa66cc' : '#00d4aa';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(screenX, screenY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();

    this.localPlayer = null;
    this.players = new Map(); // id -> Player
    this.bullets = [];
    this.particles = new ParticleSystem();
    this.screenShake = new ScreenShake();
    this.floatingTexts = [];

    this.input = {
      up: false, down: false, left: false, right: false,
      shoot: false, reload: false, dash: false,
      aimX: 0, aimY: 0
    };

    this.camera = { x: 0, y: 0 };
    this.running = false;
    this.lastTime = 0;

    // Game state
    this.gameOver = false;
    this.winner = null;
    this.matchStartTime = 0;

    // Callbacks
    this.onKillFeed = null;
    this.onLeaderboardUpdate = null;
    this.onWeaponChange = null;
    this.onGameOver = null;

    this.setupInput();
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  setupInput() {
    // Keyboard
    window.addEventListener('keydown', (e) => this.handleKey(e, true));
    window.addEventListener('keyup', (e) => this.handleKey(e, false));

    // Mouse
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.input.aimX = e.clientX - rect.left + this.camera.x;
      this.input.aimY = e.clientY - rect.top + this.camera.y;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.input.shoot = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.input.shoot = false;
    });

    // Prevent context menu
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Touch for mobile
    this.setupTouch();

    // Resize
    window.addEventListener('resize', () => this.resize());
  }

  handleKey(e, down) {
    switch (e.code) {
      case 'KeyW': case 'ArrowUp': this.input.up = down; break;
      case 'KeyS': case 'ArrowDown': this.input.down = down; break;
      case 'KeyA': case 'ArrowLeft': this.input.left = down; break;
      case 'KeyD': case 'ArrowRight': this.input.right = down; break;
      case 'Space': this.input.dash = down; break;
      case 'KeyR': this.input.reload = down; break;
    }
  }

  setupTouch() {
    // Joystick implementation would go here
    // For brevity, using mouse events on mobile too
    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const rect = this.canvas.getBoundingClientRect();
      this.input.aimX = touch.clientX - rect.left + this.camera.x;
      this.input.aimY = touch.clientY - rect.top + this.camera.y;
      this.input.shoot = true;
    }, { passive: false });

    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const rect = this.canvas.getBoundingClientRect();
      this.input.aimX = touch.clientX - rect.left + this.camera.x;
      this.input.aimY = touch.clientY - rect.top + this.camera.y;
    }, { passive: false });

    this.canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      this.input.shoot = false;
    });
  }

  createLocalPlayer(name, x, y) {
    this.localPlayer = new Player('local_' + Date.now(), name, x, y, true);
    this.players.set(this.localPlayer.id, this.localPlayer);
    return this.localPlayer;
  }

  addRemotePlayer(id, name, x, y) {
    if (this.players.has(id)) return this.players.get(id);
    const player = new Player(id, name, x, y, false);
    this.players.set(id, player);
    return player;
  }

  removePlayer(id) {
    this.players.delete(id);
  }

  updateRemoteState(id, state) {
    const player = this.players.get(id);
    if (player && !player.isLocal) {
      player.updateState(state);
    }
  }

  handleRemoteEvent(id, event) {
    if (event.type === 'shoot' && event.shots) {
      for (const shot of event.shots) {
        this.bullets.push(new Bullet(shot));
      }
      // Muzzle flash particles
      const player = this.players.get(id);
      if (player) {
        const flash = ParticleSystem.muzzleFlash(player.x, player.y, event.angle);
        for (const p of flash) this.particles.add(p);
      }
    }
  }

  start() {
    this.running = true;
    this.matchStartTime = performance.now();
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  stop() {
    this.running = false;
  }

  loop(now) {
    if (!this.running) return;

    const dt = Math.min(1/30, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.update(dt);
    this.render();

    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    // Update local player
    if (this.localPlayer && this.localPlayer.alive) {
      this.localPlayer.update(dt, this.input);

      // Broadcast state via network
      if (window.network) {
        window.network.updateMyState(this.localPlayer.getState());
        window.network.broadcastState();
      }

      // Check shooting
      const shots = this.localPlayer.createShot ? [] : null;
      // Actually handle shooting in player.update
    }

    // Update remote players
    for (const [id, player] of this.players) {
      if (!player.isLocal) {
        player.update(dt);
      }
    }

    // Update bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bullet = this.bullets[i];
      const hit = bullet.update(dt, this.players);

      if (hit) {
        if (hit.type === 'player') {
          const target = this.players.get(hit.targetId);
          if (target) {
            const killed = target.takeDamage(hit.damage, bullet.shooterId);

            // Hit particles
            const blood = ParticleSystem.bloodSplatter(hit.x, hit.y, bullet.angle);
            for (const p of blood) this.particles.add(p);

            // Floating damage text
            this.floatingTexts.push(new FloatingText(hit.x, hit.y, hit.damage.toString(), {
              color: '#ff3e5a'
            }));

            // Screen shake for local player
            if (target.isLocal) {
              this.screenShake.start(8, 100);
            }

            if (killed) {
              // Kill explosion
              const explosion = ParticleSystem.killExplosion(target.x, target.y);
              for (const p of explosion) this.particles.add(p);

              // Killer gets kill
              const killer = this.players.get(bullet.shooterId);
              if (killer) {
                const newWeapon = killer.addKill(target.id);

                // Kill feed
                this.onKillFeed?.({
                  killer: killer.name,
                  victim: target.name,
                  weapon: bullet.weaponId,
                  isLocalKiller: killer.isLocal,
                  isLocalVictim: target.isLocal
                });

                // Weapon change notification
                if (newWeapon && killer.isLocal) {
                  this.onWeaponChange?.(newWeapon);
                }

                // Check win condition (Golden Knife kill)
                if (!newWeapon && killer.isLocal) {
                  this.endGame(killer);
                }
              }

              // Respawn victim after delay
              setTimeout(() => {
                if (this.running) target.respawn();
              }, 3000);
            }
          }
        } else if (hit.type === 'wall') {
          // Wall impact particles
          const impact = ParticleSystem.hitImpact(hit.x, hit.y);
          for (const p of impact) this.particles.add(p);
        }

        this.bullets.splice(i, 1);
      }
    }

    // Update particles
    this.particles.update(dt);

    // Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      if (!this.floatingTexts[i].update(dt)) {
        this.floatingTexts.splice(i, 1);
      }
    }

    // Update screen shake
    this.screenShake.update(dt);

    // Update camera to follow local player
    if (this.localPlayer) {
      this.camera.x = this.localPlayer.x - this.canvas.width / 2;
      this.camera.y = this.localPlayer.y - this.canvas.height / 2;

      // Clamp camera
      this.camera.x = Math.max(0, Math.min(this.camera.x, MAP_WIDTH - this.canvas.width));
      this.camera.y = Math.max(0, Math.min(this.camera.y, MAP_HEIGHT - this.canvas.height));
    }

    // Update leaderboard
    this.updateLeaderboard();
  }

  updateLeaderboard() {
    const entries = Array.from(this.players.values())
      .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
      .map((p, i) => ({
        rank: i + 1,
        name: p.name,
        kills: p.kills,
        deaths: p.deaths,
        level: p.level,
        isSelf: p.isLocal
      }));
    this.onLeaderboardUpdate?.(entries);
  }

  render() {
    const ctx = this.ctx;
    const shake = this.screenShake.getOffset();

    // Clear
    ctx.save();
    ctx.translate(shake.x, shake.y);
    ctx.fillStyle = '#080c14';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw grid background
    this.drawGrid(ctx);

    // Draw walls
    this.drawWalls(ctx);

    // Draw particles (behind players)
    this.particles.draw(ctx);

    // Draw bullets
    for (const bullet of this.bullets) {
      bullet.draw(ctx, this.camera);
    }

    // Draw players
    for(const [, player] of this.players) {
      player.draw(ctx, this.camera);
    }

    // Draw floating texts
    for (const text of this.floatingTexts) {
      text.draw(ctx);
    }

    // Draw local player UI overlays (reload indicator, dash cooldown)
    this.drawLocalUI(ctx);

    ctx.restore();
  }

  drawGrid(ctx) {
    const gridSize = 100;
    const startX = Math.floor(this.camera.x / gridSize) * gridSize;
    const startY = Math.floor(this.camera.y / gridSize) * gridSize;
    const endX = startX + this.canvas.width + gridSize;
    const endY = startY + this.canvas.height + gridSize;

    ctx.strokeStyle = 'rgba(0, 212, 170, 0.03)';
    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let x = startX; x <= endX; x += gridSize) {
      ctx.moveTo(x - this.camera.x, -this.camera.y);
      ctx.lineTo(x - this.camera.x, this.canvas.height - this.camera.y);
    }
    for (let y = startY; y <= endY; y += gridSize) {
      ctx.moveTo(-this.camera.x, y - this.camera.y);
      ctx.lineTo(this.canvas.width - this.camera.x, y - this.camera.y);
    }
    ctx.stroke();
  }

  drawWalls(ctx) {
    ctx.fillStyle = '#1a1f2e';
    ctx.strokeStyle = 'rgba(0, 212, 170, 0.2)';
    ctx.lineWidth = 2;

    for (const wall of WALLS) {
      const x = wall.x - this.camera.x;
      const y = wall.y - this.camera.y;

      // Skip if off-screen
      if (x + wall.w < 0 || x > this.canvas.width ||
          y + wall.h < 0 || y > this.canvas.height) continue;

      ctx.fillRect(x, y, wall.w, wall.h);
      ctx.strokeRect(x, y, wall.w, wall.h);
    }
  }

  drawLocalUI(ctx) {
    if (!this.localPlayer || !this.localPlayer.alive) return;

    const w = this.localPlayer.weapon.def;

    // Reload indicator
    if (this.localPlayer.weapon.isReloading) {
      const progress = this.localPlayer.weapon.getReloadProgress(performance.now());
      const cx = this.canvas.width / 2;
      const cy = this.canvas.height / 2 + 80;

      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, 30, -Math.PI / 2, Math.PI * 2 * progress - Math.PI / 2);
      ctx.stroke();

      ctx.fillStyle = '#00d4aa';
      ctx.font = 'bold 14px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('RELOADING', cx, cy + 50);
    }

    // Dash cooldown
    const now = performance.now();
    const dashCooldownLeft = Math.max(0, DASH_COOLDOWN - (now - this.localPlayer.lastDashTime));
    if (dashCooldownLeft > 0 && !this.localPlayer.dashing) {
      const cx = this.canvas.width / 2;
      const cy = this.canvas.height / 2 + 120;
      const progress = 1 - dashCooldownLeft / DASH_COOLDOWN;

      ctx.strokeStyle = 'rgba(255, 184, 0, 0.3)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 20, -Math.PI / 2, Math.PI * 2 * progress - Math.PI / 2);
      ctx.stroke();
    }
  }

  endGame(winner) {
    this.running = false;
    this.gameOver = true;
    this.winner = winner;
    this.onGameOver?.(winner, Array.from(this.players.values()));
  }
}