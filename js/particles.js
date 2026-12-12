// GunGame P2P - Particle Effects System

export class Particle {
  constructor(x, y, opts = {}) {
    this.x = x;
    this.y = y;
    this.vx = opts.vx || (Math.random() - 0.5) * opts.speed || 2;
    this.vy = opts.vy || (Math.random() - 0.5) * opts.speed || 2;
    this.radius = opts.radius || Math.random() * 3 + 1;
    this.color = opts.color || '#00d4aa';
    this.alpha = opts.alpha !== undefined ? opts.alpha : 1;
    this.life = 1;
    this.decay = opts.decay || 0.02;
    this.gravity = opts.gravity || 0;
    this.friction = opts.friction !== undefined ? opts.friction : 0.97;
    this.glow = opts.glow || false;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= this.friction;
    this.vy *= this.friction;
    this.vy += this.gravity * dt;
    this.life -= this.decay * dt * 60;
    this.alpha = this.life;
    return this.life > 0;
  }

  draw(ctx) {
    if (this.life <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.fillStyle = this.color;
    if (this.glow) {
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 15;
    }
    ctx.beginPath();
    ctx.arc(this.x, this.y, Math.max(0.5, this.radius * this.life), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.emitters = [];
  }

  add(particle) {
    this.particles.push(particle);
  }

  addEmitter(emitter) {
    this.emitters.push(emitter);
  }

  update(dt) {
    // Update emitters
    for (let i = this.emitters.length - 1; i >= 0; i--) {
      const emitter = this.emitters[i];
      emitter.update(dt);
      if (emitter.finished) {
        this.emitters.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      if (!this.particles[i].update(dt)) {
        this.particles.splice(i, 1);
      }
    }
  }

  draw(ctx) {
    for (const p of this.particles) {
      p.draw(ctx);
    }
    for (const e of this.emitters) {
      e.draw(ctx);
    }
  }

  // Preset effects
  static muzzleFlash(x, y, angle, color = '#00d4aa') {
    const particles = [];
    const count = 8;
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 0.5;
      const speed = 100 + Math.random() * 200;
      const vx = Math.cos(angle + spread) * speed;
      const vy = Math.sin(angle + spread) * speed;
      particles.push(new Particle(x, y, {
        vx, vy,
        radius: 2 + Math.random() * 3,
        color,
        decay: 0.15,
        friction: 0.9,
        glow: true
      }));
    }
    return particles;
  }

  static hitImpact(x, y, color = '#ff3e5a') {
    const particles = [];
    const count = 12;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
      const speed = 80 + Math.random() * 150;
      particles.push(new Particle(x, y, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1.5 + Math.random() * 2.5,
        color,
        decay: 0.08,
        friction: 0.94,
        glow: true
      }));
    }
    return particles;
  }

  static bloodSplatter(x, y, angle) {
    const particles = [];
    const count = 16;
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 1.2;
      const speed = 60 + Math.random() * 120;
      particles.push(new Particle(x, y, {
        vx: Math.cos(angle + spread) * speed,
        vy: Math.sin(angle + spread) * speed,
        radius: 2 + Math.random() * 3,
        color: '#aa0000',
        decay: 0.04,
        friction: 0.96,
        gravity: 150
      }));
    }
    return particles;
  }

  static killExplosion(x, y, color = '#ffb800') {
    const particles = [];
    const count = 30;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 / count) * i + Math.random() * 0.3;
      const speed = 100 + Math.random() * 200;
      particles.push(new Particle(x, y, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 3 + Math.random() * 4,
        color,
        decay: 0.03,
        friction: 0.95,
        glow: true
      }));
    }
    // Inner ring
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI * 2 / 10) * i;
      particles.push(new Particle(x, y, {
        vx: Math.cos(angle) * 300,
        vy: Math.sin(angle) * 300,
        radius: 6,
        color: '#fff',
        decay: 0.06,
        friction: 0.9,
        glow: true
      }));
    }
    return particles;
  }

  static dashTrail(x, y, color = '#00d4aa') {
    const particles = [];
    for (let i = 0; i < 5; i++) {
      particles.push(new Particle(x + (Math.random() - 0.5) * 20, y + (Math.random() - 0.5) * 20, {
        vx: (Math.random() - 0.5) * 30,
        vy: (Math.random() - 0.5) * 30,
        radius: 2 + Math.random() * 2,
        color,
        decay: 0.12,
        friction: 0.9,
        glow: true
      }));
    }
    return particles;
  }

  static weaponSwitch(x, y, color = '#00d4aa') {
    const particles = [];
    const count = 20;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 / count) * i;
      particles.push(new Particle(x, y, {
        vx: Math.cos(angle) * 150,
        vy: Math.sin(angle) * 150,
        radius: 3,
        color,
        decay: 0.05,
        friction: 0.93,
        glow: true
      }));
    }
    return particles;
  }
}

// Screen shake effect
export class ScreenShake {
  constructor() {
    this.intensity = 0;
    this.duration = 0;
    this.time = 0;
  }

  start(intensity, duration = 150) {
    this.intensity = Math.max(this.intensity, intensity);
    this.duration = duration;
    this.time = 0;
  }

  update(dt) {
    if (this.time < this.duration) {
      this.time += dt * 1000;
      this.intensity *= 0.9;
    }
  }

  getOffset() {
    if (this.time >= this.duration) return { x: 0, y: 0 };
    const progress = this.time / this.duration;
    const currentIntensity = this.intensity * (1 - progress);
    return {
      x: (Math.random() - 0.5) * currentIntensity * 2,
      y: (Math.random() - 0.5) * currentIntensity * 2
    };
  }

  draw(ctx, canvas) {
    const offset = this.getOffset();
    ctx.save();
    ctx.translate(offset.x, offset.y);
    // Draw will happen after translate
    ctx.restore();
    return offset;
  }
}

// Floating text damage numbers
export class FloatingText {
  constructor(x, y, text, opts = {}) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = opts.color || '#ff3e5a';
    this.font = opts.font || 'bold 18px JetBrains Mono, monospace';
    this.life = 1;
    this.duration = opts.duration || 800;
    this.startTime = Date.now();
    this.vy = -60; // pixels per second upward
  }

  update(dt) {
    const elapsed = Date.now() - this.startTime;
    this.life = 1 - elapsed / this.duration;
    this.y += this.vy * dt;
    this.vy *= 0.98;
    return this.life > 0;
  }

  draw(ctx) {
    if (this.life <= 0) return;
    ctx.save();
    ctx.globalAlpha = this.life;
    ctx.font = this.font;
    ctx.fillStyle = this.color;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.textAlign = 'center';
    ctx.strokeText(this.text, this.x, this.y);
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}