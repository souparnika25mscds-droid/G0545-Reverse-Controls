"use strict";

/* ============================================================================
 * G0545: REVERSE CONTROLS
 * Complete 2D HTML5 Canvas Platformer
 * ============================================================================ */

const GAME_STATES = {
  MENU: "MENU",
  LEVEL_SELECT: "LEVEL_SELECT",
  INSTRUCTIONS: "INSTRUCTIONS",
  SETTINGS: "SETTINGS",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  GAME_OVER: "GAME_OVER",
  VICTORY: "VICTORY"
};

const STORAGE_KEY = "g0545_reverse_controls_save_v1";
const CANVAS_W = 960;
const CANVAS_H = 540;

/* ----------------------------------------------------------------------------
 * AudioManager: Self-contained Web Audio API Synth & SFX
 * ---------------------------------------------------------------------------- */
class AudioManager {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.isMusicPlaying = false;
  }

  initContext() {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setEnabled(val) {
    this.enabled = Boolean(val);
    if (!this.enabled) {
      this.stopMusic();
    }
  }

  playTone(freq, duration, type = "square", volume = 0.08, slideTo = null) {
    if (!this.enabled) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playJump() {
    this.playTone(280, 0.14, "square", 0.07, 560);
  }

  playLand() {
    this.playTone(130, 0.07, "triangle", 0.06, 70);
  }

  playCoin() {
    this.playTone(660, 0.08, "sine", 0.08, 880);
    setTimeout(() => this.playTone(990, 0.11, "sine", 0.08, 1320), 55);
  }

  playWarningTick() {
    this.playTone(760, 0.06, "square", 0.05);
  }

  playFlip(isReversed) {
    if (isReversed) {
      this.playTone(520, 0.18, "sawtooth", 0.09, 210);
    } else {
      this.playTone(260, 0.18, "triangle", 0.09, 620);
    }
  }

  playCheckpoint() {
    this.playTone(440, 0.1, "triangle", 0.08);
    setTimeout(() => this.playTone(554, 0.1, "triangle", 0.08), 80);
    setTimeout(() => this.playTone(659, 0.18, "triangle", 0.09), 160);
  }

  playDamage() {
    this.playTone(220, 0.24, "sawtooth", 0.1, 65);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.18, "triangle", 0.09), i * 95);
    });
  }

  playGameOver() {
    const notes = [330, 293.66, 246.94, 196];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.22, "sawtooth", 0.08), i * 120);
    });
  }

  startMusic() {
    if (!this.enabled || this.isMusicPlaying) return;
    this.initContext();
    this.isMusicPlaying = true;
    const bassline = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const lead = [440, 0, 523.25, 587.33, 659.25, 0, 587.33, 523.25];

    this.musicTimer = setInterval(() => {
      if (!this.enabled || !this.isMusicPlaying) return;
      const idx = this.musicStep % bassline.length;
      this.playTone(bassline[idx], 0.16, "triangle", 0.028);
      if (lead[idx] > 0 && this.musicStep % 2 === 0) {
        this.playTone(lead[idx], 0.12, "sine", 0.02);
      }
      this.musicStep += 1;
    }, 240);
  }

  stopMusic() {
    this.isMusicPlaying = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

/* ----------------------------------------------------------------------------
 * ParticleSystem: Neon pixel-art particles
 * ---------------------------------------------------------------------------- */
class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  clear() {
    this.particles = [];
  }

  emit(x, y, count, color, speed = 120, life = 0.45, size = 4, gravity = 280) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.35 + Math.random() * 0.65) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 25,
        life,
        maxLife: life,
        size: size * (0.7 + Math.random() * 0.6),
        color,
        gravity
      });
    }
  }

  emitDirectional(x, y, count, color, vxMin, vxMax, vyMin, vyMax, life = 0.35, size = 4) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: vxMin + Math.random() * (vxMax - vxMin),
        vy: vyMin + Math.random() * (vyMax - vyMin),
        life,
        maxLife: life,
        size,
        color,
        gravity: 260
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx, camX, camY) {
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const s = Math.max(2, Math.round(p.size));
      ctx.fillRect(Math.round(p.x - camX - s / 2), Math.round(p.y - camY - s / 2), s, s);
    }
    ctx.globalAlpha = 1;
  }
}

/* ----------------------------------------------------------------------------
 * Platform: Static, Moving H/V, Disappearing, Falling
 * ---------------------------------------------------------------------------- */
class Platform {
  constructor(cfg) {
    this.baseX = cfg.x;
    this.baseY = cfg.y;
    this.x = cfg.x;
    this.y = cfg.y;
    this.w = cfg.w;
    this.h = cfg.h || 20;
    this.type = cfg.type || "static"; // static | moving_h | moving_v | disappearing | falling

    // Movement
    this.range = cfg.range || 100;
    this.speed = cfg.speed || 1.5;
    this.phase = cfg.phase || 0;
    this.dx = 0;
    this.dy = 0;

    // Disappearing & Falling state
    this.state = "solid"; // solid | warning | gone | shaking | falling
    this.stateTimer = 0;
    this.warningDuration = cfg.warningDuration || 0.75;
    this.respawnDuration = cfg.respawnDuration || 2.4;
    this.fallSpeed = 0;
    this.active = true;
  }

  reset() {
    this.x = this.baseX;
    this.y = this.baseY;
    this.dx = 0;
    this.dy = 0;
    this.state = "solid";
    this.stateTimer = 0;
    this.fallSpeed = 0;
    this.active = true;
  }

  triggerStep() {
    if (this.type === "disappearing" && this.state === "solid") {
      this.state = "warning";
      this.stateTimer = this.warningDuration;
    } else if (this.type === "falling" && this.state === "solid") {
      this.state = "shaking";
      this.stateTimer = 0.55;
    }
  }

  update(dt, elapsed) {
    const prevX = this.x;
    const prevY = this.y;

    if (this.type === "moving_h") {
      this.x = this.baseX + Math.sin(elapsed * this.speed + this.phase) * this.range;
    } else if (this.type === "moving_v") {
      this.y = this.baseY + Math.sin(elapsed * this.speed + this.phase) * this.range;
    } else if (this.type === "disappearing") {
      if (this.state === "warning") {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = "gone";
          this.active = false;
          this.stateTimer = this.respawnDuration;
        }
      } else if (this.state === "gone") {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = "solid";
          this.active = true;
        }
      }
    } else if (this.type === "falling") {
      if (this.state === "shaking") {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = "falling";
          this.fallSpeed = 60;
        }
      } else if (this.state === "falling") {
        this.fallSpeed += 980 * dt;
        this.y += this.fallSpeed * dt;
        if (this.y > 700) {
          this.state = "gone";
          this.active = false;
          this.stateTimer = this.respawnDuration;
        }
      } else if (this.state === "gone") {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.x = this.baseX;
          this.y = this.baseY;
          this.state = "solid";
          this.active = true;
          this.fallSpeed = 0;
        }
      }
    }

    this.dx = this.x - prevX;
    this.dy = this.y - prevY;
  }

  draw(ctx, camX, camY, elapsed) {
    if (!this.active) {
      // Draw faint ghost outline for respawning platforms
      if (this.type === "disappearing" || this.type === "falling") {
        ctx.strokeStyle = "rgba(255, 183, 3, 0.22)";
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(Math.round(this.baseX - camX), Math.round(this.baseY - camY), this.w, this.h);
        ctx.setLineDash([]);
      }
      return;
    }

    let shakeOffset = 0;
    if (this.state === "shaking") {
      shakeOffset = Math.sin(elapsed * 55) * 3;
    }

    const sx = Math.round(this.x - camX + shakeOffset);
    const sy = Math.round(this.y - camY);

    if (this.state === "warning" && Math.floor(elapsed * 18) % 2 === 0) {
      ctx.globalAlpha = 0.4;
    }

    // Color by platform type
    let bodyColor = "#141d46";
    let topColor = "#00f3ff";
    let borderColor = "#3a86ff";

    if (this.type === "moving_h" || this.type === "moving_v") {
      bodyColor = "#1d144a";
      topColor = "#9d4edd";
      borderColor = "#00f3ff";
    } else if (this.type === "disappearing" || this.type === "falling") {
      bodyColor = "#2b192e";
      topColor = "#ffb703";
      borderColor = "#ff6b35";
    }

    // Main pixel-art body
    ctx.fillStyle = bodyColor;
    ctx.fillRect(sx, sy, this.w, this.h);

    // Top neon strip
    ctx.fillStyle = topColor;
    ctx.fillRect(sx, sy, this.w, 4);

    // Subtle pixel grid rivets
    ctx.fillStyle = borderColor;
    ctx.fillRect(sx, sy + this.h - 3, this.w, 3);
    for (let px = sx + 8; px < sx + this.w - 8; px += 20) {
      ctx.fillRect(px, sy + 9, 4, 4);
    }

    // Outline
    ctx.strokeStyle = topColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(sx + 0.5, sy + 0.5, this.w - 1, this.h - 1);

    ctx.globalAlpha = 1;
  }
}

/* ----------------------------------------------------------------------------
 * Hazard: Spikes, Moving Enemy, Rotator, Laser, Falling Object, Timed Danger Zone
 * ---------------------------------------------------------------------------- */
class Hazard {
  constructor(cfg) {
    this.type = cfg.type; // spikes | enemy | rotator | laser | falling | danger_zone
    this.baseX = cfg.x;
    this.baseY = cfg.y;
    this.x = cfg.x;
    this.y = cfg.y;
    this.w = cfg.w || 32;
    this.h = cfg.h || 16;

    // Enemy patrol
    this.minX = cfg.minX ?? cfg.x - 60;
    this.maxX = cfg.maxX ?? cfg.x + 60;
    this.speed = cfg.speed || 90;
    this.dir = cfg.dir || 1;

    // Rotator
    this.radius = cfg.radius || 52;
    this.angle = cfg.phase || 0;
    this.orbRadius = cfg.orbRadius || 11;

    // Laser & Danger Zone timing
    this.cycle = cfg.cycle || 3.2;
    this.warnDuration = cfg.warnDuration || 0.7;
    this.activeDuration = cfg.activeDuration || 1.2;
    this.phase = cfg.phase || 0;
    this.isActive = true;
    this.isWarning = false;

    // Falling object
    this.maxY = cfg.maxY || 520;
    this.fallState = "wait"; // wait | warn | drop
    this.fallTimer = cfg.phase || 0;
    this.vy = 0;
  }

  reset() {
    this.x = this.baseX;
    this.y = this.baseY;
    this.dir = 1;
    this.angle = this.phase || 0;
    this.fallState = "wait";
    this.fallTimer = this.phase || 0;
    this.vy = 0;
  }

  update(dt, elapsed) {
    if (this.type === "enemy") {
      this.x += this.dir * this.speed * dt;
      if (this.x <= this.minX) {
        this.x = this.minX;
        this.dir = 1;
      } else if (this.x + this.w >= this.maxX) {
        this.x = this.maxX - this.w;
        this.dir = -1;
      }
    } else if (this.type === "rotator") {
      this.angle = elapsed * this.speed + this.phase;
    } else if (this.type === "laser" || this.type === "danger_zone") {
      const t = (elapsed + this.phase) % this.cycle;
      const warnStart = this.cycle - this.activeDuration - this.warnDuration;
      const activeStart = this.cycle - this.activeDuration;
      this.isWarning = t >= warnStart && t < activeStart;
      this.isActive = t >= activeStart;
    } else if (this.type === "falling") {
      this.fallTimer += dt;
      if (this.fallState === "wait") {
        if (this.fallTimer >= 1.4) {
          this.fallState = "warn";
          this.fallTimer = 0;
        }
      } else if (this.fallState === "warn") {
        if (this.fallTimer >= 0.65) {
          this.fallState = "drop";
          this.vy = 140;
          this.fallTimer = 0;
        }
      } else if (this.fallState === "drop") {
        this.vy += 680 * dt;
        this.y += this.vy * dt;
        if (this.y > this.maxY) {
          this.y = this.baseY;
          this.vy = 0;
          this.fallState = "wait";
          this.fallTimer = 0;
        }
      }
    }
  }

  getHitbox() {
    if (this.type === "spikes") {
      return { x: this.x + 3, y: this.y + 4, w: this.w - 6, h: this.h - 4 };
    }
    if (this.type === "enemy") {
      return { x: this.x + 3, y: this.y + 3, w: this.w - 6, h: this.h - 6 };
    }
    if (this.type === "rotator") {
      const ox = this.baseX + Math.cos(this.angle) * this.radius;
      const oy = this.baseY + Math.sin(this.angle) * this.radius;
      return {
        x: ox - this.orbRadius + 2,
        y: oy - this.orbRadius + 2,
        w: (this.orbRadius - 2) * 2,
        h: (this.orbRadius - 2) * 2
      };
    }
    if (this.type === "laser" || this.type === "danger_zone") {
      if (!this.isActive) return null;
      return { x: this.x + 2, y: this.y + 2, w: this.w - 4, h: this.h - 4 };
    }
    if (this.type === "falling") {
      if (this.fallState !== "drop") return null;
      return { x: this.x + 2, y: this.y + 2, w: this.w - 4, h: this.h - 4 };
    }
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  draw(ctx, camX, camY, elapsed) {
    const sx = Math.round(this.x - camX);
    const sy = Math.round(this.y - camY);

    if (this.type === "spikes") {
      const count = Math.max(1, Math.floor(this.w / 14));
      const step = this.w / count;
      for (let i = 0; i < count; i++) {
        const bx = sx + i * step;
        ctx.fillStyle = "#ff2a85";
        ctx.beginPath();
        ctx.moveTo(bx, sy + this.h);
        ctx.lineTo(bx + step * 0.5, sy);
        ctx.lineTo(bx + step, sy + this.h);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#ffd6e7";
        ctx.fillRect(Math.round(bx + step * 0.5 - 1), sy + 2, 2, 4);
      }
      return;
    }

    if (this.type === "enemy") {
      // Cyber drone
      ctx.fillStyle = "#ff2a85";
      ctx.fillRect(sx, sy + 2, this.w, this.h - 4);
      ctx.fillStyle = "#160d2b";
      ctx.fillRect(sx + 4, sy + 6, this.w - 8, this.h - 12);
      // Glowing eye
      const eyeX = this.dir > 0 ? sx + this.w - 11 : sx + 5;
      ctx.fillStyle = "#00f3ff";
      ctx.fillRect(eyeX, sy + 9, 6, 5);
      // Thruster flicker
      if (Math.floor(elapsed * 20) % 2 === 0) {
        ctx.fillStyle = "#ffb703";
        ctx.fillRect(sx + 6, sy + this.h - 2, this.w - 12, 3);
      }
      return;
    }

    if (this.type === "rotator") {
      const cx = Math.round(this.baseX - camX);
      const cy = Math.round(this.baseY - camY);
      const ox = Math.round(cx + Math.cos(this.angle) * this.radius);
      const oy = Math.round(cy + Math.sin(this.angle) * this.radius);

      // Tether
      ctx.strokeStyle = "rgba(255, 42, 133, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ox, oy);
      ctx.stroke();

      // Pivot
      ctx.fillStyle = "#9d4edd";
      ctx.fillRect(cx - 5, cy - 5, 10, 10);

      // Spinning energy orb
      ctx.fillStyle = "#ff2a85";
      ctx.beginPath();
      ctx.arc(ox, oy, this.orbRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(ox - 3, oy - 3, 6, 6);
      return;
    }

    if (this.type === "laser") {
      // Emitters
      ctx.fillStyle = "#9d4edd";
      ctx.fillRect(sx - 3, sy - 3, 8, 8);
      ctx.fillRect(sx + this.w - 5, sy + this.h - 5, 8, 8);

      if (this.isWarning) {
        ctx.strokeStyle = "rgba(255, 183, 3, 0.75)";
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, sy, this.w, this.h);
        ctx.setLineDash([]);
      } else if (this.isActive) {
        ctx.fillStyle = "rgba(255, 42, 133, 0.35)";
        ctx.fillRect(sx - 3, sy - 3, this.w + 6, this.h + 6);
        ctx.fillStyle = "#ff2a85";
        ctx.fillRect(sx, sy, this.w, this.h);
        ctx.fillStyle = "#ffffff";
        if (this.w > this.h) {
          ctx.fillRect(sx, sy + Math.floor(this.h / 2) - 1, this.w, 2);
        } else {
          ctx.fillRect(sx + Math.floor(this.w / 2) - 1, sy, 2, this.h);
        }
      }
      return;
    }

    if (this.type === "danger_zone") {
      if (this.isWarning) {
        ctx.fillStyle = Math.floor(elapsed * 16) % 2 === 0 ? "rgba(255, 183, 3, 0.65)" : "rgba(255, 183, 3, 0.25)";
        ctx.fillRect(sx, sy, this.w, this.h);
      } else if (this.isActive) {
        ctx.fillStyle = "#ff2a85";
        ctx.fillRect(sx, sy, this.w, this.h);
        ctx.fillStyle = "#ffe08a";
        ctx.fillRect(sx + 2, sy + 2, this.w - 4, 3);
      } else {
        ctx.fillStyle = "rgba(157, 78, 221, 0.25)";
        ctx.fillRect(sx, sy, this.w, this.h);
      }
      return;
    }

    if (this.type === "falling") {
      const topY = Math.round(this.baseY - camY);
      if (this.fallState === "warn") {
        ctx.fillStyle = "#ffb703";
        ctx.fillRect(sx + this.w / 2 - 3, topY, 6, 14);
        ctx.fillRect(sx + this.w / 2 - 3, topY + 17, 6, 5);
      } else if (this.fallState === "drop") {
        ctx.fillStyle = "#ff2a85";
        ctx.fillRect(sx, sy, this.w, this.h);
        ctx.fillStyle = "#ffd166";
        ctx.fillRect(sx + 4, sy + 4, this.w - 8, this.h - 8);
      }
    }
  }
}

/* ----------------------------------------------------------------------------
 * Player: Physics, Reverse Controls, Animations, Pixel-Art Rendering
 * ---------------------------------------------------------------------------- */
class Player {
  constructor(x, y) {
    this.w = 26;
    this.h = 34;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;

    // Physics constants tuned for fair, crisp platforming
    this.maxSpeed = 270;
    this.groundAccel = 2100;
    this.airAccel = 1450;
    this.groundFriction = 1900;
    this.airFriction = 450;
    this.gravity = 1450;
    this.maxFallSpeed = 760;
    this.jumpVelocity = -560;

    this.onGround = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.facing = 1;
    this.animTimer = 0;
    this.scaleX = 1;
    this.scaleY = 1;
    this.invulnTimer = 0;
    this.respawnFlashTimer = 0;
    this.ridingPlatform = null;
  }

  respawn(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.invulnTimer = 1.25;
    this.respawnFlashTimer = 0.6;
    this.scaleX = 0.7;
    this.scaleY = 1.3;
    this.ridingPlatform = null;
  }

  queueJump() {
    this.jumpBufferTimer = 0.12;
  }

  update(dt, input, isReversed, platforms, levelWidth, particles, audio) {
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.respawnFlashTimer > 0) this.respawnFlashTimer = Math.max(0, this.respawnFlashTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    // Carry player with moving platform if standing on one
    if (this.onGround && this.ridingPlatform && this.ridingPlatform.active) {
      this.x += this.ridingPlatform.dx;
      this.y += this.ridingPlatform.dy;
    }

    // Horizontal input with actual Reverse Control inversion
    let rawDir = 0;
    if (input.left) rawDir -= 1;
    if (input.right) rawDir += 1;
    const moveDir = isReversed ? -rawDir : rawDir;

    if (moveDir !== 0) {
      this.facing = moveDir;
      const accel = this.onGround ? this.groundAccel : this.airAccel;
      this.vx += moveDir * accel * dt;
      if (this.vx > this.maxSpeed) this.vx = this.maxSpeed;
      if (this.vx < -this.maxSpeed) this.vx = -this.maxSpeed;
    } else {
      const friction = this.onGround ? this.groundFriction : this.airFriction;
      if (Math.abs(this.vx) <= friction * dt) {
        this.vx = 0;
      } else {
        this.vx -= Math.sign(this.vx) * friction * dt;
      }
    }

    // Coyote time & Jump execution
    if (this.onGround) {
      this.coyoteTimer = 0.1;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = this.jumpVelocity;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.ridingPlatform = null;
      this.scaleX = 0.78;
      this.scaleY = 1.24;
      audio.playJump();
      particles.emitDirectional(
        this.x + this.w / 2,
        this.y + this.h,
        8,
        isReversed ? "#ff2a85" : "#00f3ff",
        -75,
        75,
        -60,
        -10,
        0.32,
        4
      );
    }

    // Gravity
    this.vy = Math.min(this.maxFallSpeed, this.vy + this.gravity * dt);

    // Move & resolve X
    this.x += this.vx * dt;
    if (this.x < 0) {
      this.x = 0;
      this.vx = 0;
    }
    if (this.x + this.w > levelWidth) {
      this.x = levelWidth - this.w;
      this.vx = 0;
    }

    for (const p of platforms) {
      if (!p.active) continue;
      if (rectsOverlap(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) {
        if (this.vx > 0) {
          this.x = p.x - this.w;
        } else if (this.vx < 0) {
          this.x = p.x + p.w;
        }
        this.vx = 0;
      }
    }

    // Move & resolve Y
    const wasOnGround = this.onGround;
    this.onGround = false;
    this.ridingPlatform = null;
    this.y += this.vy * dt;

    for (const p of platforms) {
      if (!p.active) continue;
      if (rectsOverlap(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) {
        if (this.vy >= 0) {
          this.y = p.y - this.h;
          if (!wasOnGround && this.vy > 180) {
            this.scaleX = 1.24;
            this.scaleY = 0.78;
            audio.playLand();
            particles.emitDirectional(
              this.x + this.w / 2,
              this.y + this.h,
              6,
              "#00f3ff",
              -80,
              80,
              -50,
              -10,
              0.25,
              3
            );
          }
          this.vy = 0;
          this.onGround = true;
          this.ridingPlatform = p;
          p.triggerStep();
        } else if (this.vy < 0) {
          this.y = p.y + p.h;
          this.vy = 0;
        }
      }
    }

    // Recover squash & stretch smoothly
    this.scaleX += (1 - this.scaleX) * Math.min(1, dt * 14);
    this.scaleY += (1 - this.scaleY) * Math.min(1, dt * 14);

    if (Math.abs(this.vx) > 20 && this.onGround) {
      this.animTimer += dt * 10;
    } else {
      this.animTimer += dt * 3;
    }
  }

  draw(ctx, camX, camY, isReversed) {
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const cx = Math.round(this.x - camX + this.w / 2);
    const by = Math.round(this.y - camY + this.h);

    ctx.save();
    ctx.translate(cx, by);
    ctx.scale(this.scaleX * this.facing, this.scaleY);

    const w = this.w;
    const h = this.h;
    const ox = -w / 2;
    const oy = -h;

    const accent = isReversed ? "#ff2a85" : "#00f3ff";
    const suit = "#1d2759";
    const trim = "#9d4edd";

    // Animated leg stride
    const stride = this.onGround && Math.abs(this.vx) > 20 ? Math.sin(this.animTimer) * 4 : 0;

    // Legs
    ctx.fillStyle = "#111638";
    ctx.fillRect(ox + 5, oy + 24 + stride * 0.4, 6, 10);
    ctx.fillRect(ox + 15, oy + 24 - stride * 0.4, 6, 10);

    // Boots
    ctx.fillStyle = accent;
    ctx.fillRect(ox + 4, oy + 31 + stride * 0.4, 7, 3);
    ctx.fillRect(ox + 15, oy + 31 - stride * 0.4, 7, 3);

    // Torso
    ctx.fillStyle = suit;
    ctx.fillRect(ox + 4, oy + 12, 18, 13);
    ctx.fillStyle = trim;
    ctx.fillRect(ox + 6, oy + 15, 14, 4);

    // Energy core
    ctx.fillStyle = accent;
    ctx.fillRect(ox + 11, oy + 16, 4, 3);

    // Head / Helmet
    ctx.fillStyle = "#263370";
    ctx.fillRect(ox + 4, oy + 1, 18, 12);
    ctx.fillStyle = accent;
    ctx.fillRect(ox + 11, oy + 4, 10, 5); // Visor
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(ox + 17, oy + 5, 3, 2); // Visor glint

    // Antenna
    ctx.fillStyle = accent;
    ctx.fillRect(ox + 6, oy - 4, 2, 5);
    ctx.fillRect(ox + 5, oy - 6, 4, 2);

    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

/* ----------------------------------------------------------------------------
 * LevelManager: Five Unique Levels + localStorage Persistence
 * ---------------------------------------------------------------------------- */
class LevelManager {
  constructor() {
    this.levels = this.createLevels();
    this.saveData = this.loadSaveData();
  }

  loadSaveData() {
    const defaults = {
      unlockedLevel: 1,
      bestScores: {},
      soundEnabled: true,
      reducedFlash: false
    };
    try {
      if (typeof localStorage === "undefined") return defaults;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.max(1, Math.min(5, parsed.unlockedLevel || 1)),
        bestScores: parsed.bestScores || {},
        soundEnabled: parsed.soundEnabled !== undefined ? Boolean(parsed.soundEnabled) : true,
        reducedFlash: Boolean(parsed.reducedFlash)
      };
    } catch {
      return defaults;
    }
  }

  persist() {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.saveData));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  resetProgress() {
    this.saveData.unlockedLevel = 1;
    this.saveData.bestScores = {};
    this.persist();
  }

  unlockNextLevel(completedLevelNum) {
    if (completedLevelNum >= this.saveData.unlockedLevel && completedLevelNum < this.levels.length) {
      this.saveData.unlockedLevel = completedLevelNum + 1;
      this.persist();
    }
  }

  recordScore(levelNum, score) {
    const prev = this.saveData.bestScores[levelNum] || 0;
    if (score > prev) {
      this.saveData.bestScores[levelNum] = score;
      this.persist();
    }
    return this.saveData.bestScores[levelNum];
  }

  getTotalBestScore() {
    return Object.values(this.saveData.bestScores).reduce((sum, s) => sum + s, 0);
  }

  getLevel(num) {
    return this.levels[num - 1] || this.levels[0];
  }

  createLevels() {
    return [
      // LEVEL 1 – CONTROL ACADEMY
      {
        id: 1,
        name: "Level 1 – Control Academy",
        shortDesc: "Wide platforms, slow 10s polarity flips, beginner tutorial.",
        difficulty: "TUTORIAL",
        width: 1900,
        lives: 5,
        inversionInterval: 10.0,
        parTime: 45,
        bgColors: ["#070b24", "#12133e", "#00f3ff"],
        spawn: { x: 60, y: 400 },
        goal: { x: 1790, y: 376, w: 46, h: 64 },
        checkpoints: [],
        coins: [
          { x: 260, y: 390 },
          { x: 560, y: 340 },
          { x: 880, y: 300 },
          { x: 1210, y: 340 },
          { x: 1520, y: 380 }
        ],
        platforms: [
          { x: 0, y: 440, w: 420, h: 100, type: "static" },
          { x: 480, y: 390, w: 240, h: 24, type: "static" },
          { x: 780, y: 350, w: 250, h: 24, type: "static" },
          { x: 1100, y: 390, w: 260, h: 24, type: "static" },
          { x: 1430, y: 440, w: 470, h: 100, type: "static" }
        ],
        hazards: [
          { type: "spikes", x: 1580, y: 424, w: 42, h: 16 }
        ]
      },

      // LEVEL 2 – HAZARD CROSSING
      {
        id: 2,
        name: "Level 2 – Hazard Crossing",
        shortDesc: "Ground spikes, patrolling drones, narrower platforms, 8s flips.",
        difficulty: "EASY",
        width: 2350,
        lives: 4,
        inversionInterval: 8.0,
        parTime: 60,
        bgColors: ["#090822", "#1f1247", "#7b2cbf"],
        spawn: { x: 55, y: 400 },
        goal: { x: 2240, y: 326, w: 46, h: 64 },
        checkpoints: [{ x: 1180, y: 350 }],
        coins: [
          { x: 350, y: 360 },
          { x: 640, y: 310 },
          { x: 930, y: 340 },
          { x: 1460, y: 300 },
          { x: 1860, y: 320 }
        ],
        platforms: [
          { x: 0, y: 440, w: 300, h: 100, type: "static" },
          { x: 380, y: 400, w: 160, h: 22, type: "static" },
          { x: 610, y: 350, w: 150, h: 22, type: "static" },
          { x: 840, y: 390, w: 210, h: 22, type: "static" },
          { x: 1120, y: 390, w: 220, h: 24, type: "static" },
          { x: 1410, y: 350, w: 160, h: 22, type: "moving_h", range: 50, speed: 1.6 },
          { x: 1700, y: 390, w: 240, h: 22, type: "static" },
          { x: 2010, y: 390, w: 340, h: 150, type: "static" }
        ],
        hazards: [
          { type: "spikes", x: 430, y: 384, w: 42, h: 16 },
          { type: "enemy", x: 860, y: 366, w: 28, h: 24, minX: 850, maxX: 1040, speed: 95 },
          { type: "spikes", x: 1770, y: 374, w: 56, h: 16 },
          { type: "enemy", x: 2040, y: 366, w: 28, h: 24, minX: 2030, maxX: 2200, speed: 110 }
        ]
      },

      // LEVEL 3 – FLIPPING HEIGHTS
      {
        id: 3,
        name: "Level 3 – Flipping Heights",
        shortDesc: "Vertical climbing, moving lifts, timed lasers, 7s flips.",
        difficulty: "MEDIUM",
        width: 2550,
        lives: 4,
        inversionInterval: 7.0,
        parTime: 75,
        bgColors: ["#061026", "#10254a", "#00b4d8"],
        spawn: { x: 55, y: 410 },
        goal: { x: 2430, y: 176, w: 46, h: 64 },
        checkpoints: [
          { x: 960, y: 240 },
          { x: 1790, y: 270 }
        ],
        coins: [
          { x: 355, y: 330 },
          { x: 640, y: 250 },
          { x: 1275, y: 210 },
          { x: 1560, y: 260 },
          { x: 2130, y: 190 }
        ],
        platforms: [
          { x: 0, y: 450, w: 260, h: 90, type: "static" },
          { x: 310, y: 380, w: 140, h: 20, type: "static" },
          { x: 510, y: 310, w: 140, h: 20, type: "moving_v", range: 45, speed: 1.8 },
          { x: 720, y: 280, w: 150, h: 20, type: "static" },
          { x: 930, y: 280, w: 190, h: 22, type: "static" },
          { x: 1190, y: 250, w: 150, h: 20, type: "disappearing", warningDuration: 0.9, respawnDuration: 2.2 },
          { x: 1420, y: 310, w: 150, h: 20, type: "moving_h", range: 55, speed: 1.9 },
          { x: 1740, y: 310, w: 190, h: 22, type: "static" },
          { x: 2000, y: 250, w: 140, h: 20, type: "moving_v", range: 40, speed: 2.0 },
          { x: 2220, y: 240, w: 330, h: 300, type: "static" }
        ],
        hazards: [
          { type: "laser", x: 785, y: 190, w: 10, h: 90, cycle: 3.2, warnDuration: 0.75, activeDuration: 1.1, phase: 0 },
          { type: "spikes", x: 1030, y: 264, w: 42, h: 16 },
          { type: "enemy", x: 1780, y: 286, w: 28, h: 24, minX: 1760, maxX: 1920, speed: 105 },
          { type: "laser", x: 2290, y: 140, w: 10, h: 100, cycle: 3.0, warnDuration: 0.75, activeDuration: 1.0, phase: 1.1 }
        ]
      },

      // LEVEL 4 – CHAOS ARENA
      {
        id: 4,
        name: "Level 4 – Chaos Arena",
        shortDesc: "Rotating blades, falling blocks, falling platforms, 3 lives, 6s flips.",
        difficulty: "HARD",
        width: 2800,
        lives: 3,
        inversionInterval: 6.0,
        parTime: 85,
        bgColors: ["#120721", "#2b0c3f", "#ff2a85"],
        spawn: { x: 55, y: 400 },
        goal: { x: 2690, y: 246, w: 46, h: 64 },
        checkpoints: [
          { x: 960, y: 320 },
          { x: 1900, y: 290 }
        ],
        coins: [
          { x: 380, y: 340 },
          { x: 740, y: 270 },
          { x: 1320, y: 290 },
          { x: 1640, y: 260 },
          { x: 2290, y: 240 }
        ],
        platforms: [
          { x: 0, y: 440, w: 240, h: 100, type: "static" },
          { x: 310, y: 390, w: 140, h: 20, type: "static" },
          { x: 520, y: 350, w: 130, h: 20, type: "falling", respawnDuration: 2.2 },
          { x: 720, y: 320, w: 140, h: 20, type: "static" },
          { x: 930, y: 360, w: 190, h: 22, type: "static" },
          { x: 1200, y: 340, w: 150, h: 20, type: "moving_h", range: 55, speed: 2.1 },
          { x: 1460, y: 320, w: 130, h: 20, type: "disappearing", warningDuration: 0.75, respawnDuration: 2.0 },
          { x: 1670, y: 330, w: 130, h: 20, type: "static" },
          { x: 1870, y: 330, w: 190, h: 22, type: "static" },
          { x: 2140, y: 300, w: 130, h: 20, type: "falling", respawnDuration: 2.2 },
          { x: 2350, y: 310, w: 140, h: 20, type: "moving_v", range: 45, speed: 2.2 },
          { x: 2560, y: 310, w: 240, h: 230, type: "static" }
        ],
        hazards: [
          { type: "rotator", x: 585, y: 280, speed: 2.2, radius: 52, orbRadius: 11, phase: 0 },
          { type: "falling", x: 765, y: 40, w: 28, h: 28, maxY: 500, phase: 0.4 },
          { type: "danger_zone", x: 1685, y: 318, w: 95, h: 12, cycle: 3.0, warnDuration: 0.8, activeDuration: 1.0, phase: 0 },
          { type: "enemy", x: 1890, y: 306, w: 28, h: 24, minX: 1880, maxX: 2045, speed: 120 },
          { type: "rotator", x: 2210, y: 230, speed: -2.5, radius: 48, orbRadius: 11, phase: 1.2 },
          { type: "falling", x: 2600, y: 40, w: 28, h: 28, maxY: 480, phase: 0.9 }
        ]
      },

      // LEVEL 5 – REVERSE MASTER
      {
        id: 5,
        name: "Level 5 – Reverse Master",
        shortDesc: "Rapid 5s inversions, lasers, rotators, moving & falling platforms.",
        difficulty: "MASTER",
        width: 3100,
        lives: 3,
        inversionInterval: 5.0,
        parTime: 95,
        bgColors: ["#050414", "#1b0b3a", "#00f3ff"],
        spawn: { x: 55, y: 400 },
        goal: { x: 2980, y: 186, w: 46, h: 64 },
        checkpoints: [
          { x: 1020, y: 290 },
          { x: 2050, y: 230 }
        ],
        coins: [
          { x: 340, y: 330 },
          { x: 730, y: 250 },
          { x: 1360, y: 230 },
          { x: 1740, y: 210 },
          { x: 2440, y: 180 }
        ],
        platforms: [
          { x: 0, y: 440, w: 220, h: 100, type: "static" },
          { x: 290, y: 380, w: 125, h: 20, type: "static" },
          { x: 490, y: 330, w: 125, h: 20, type: "moving_h", range: 50, speed: 2.3 },
          { x: 700, y: 300, w: 120, h: 20, type: "disappearing", warningDuration: 0.7, respawnDuration: 2.0 },
          { x: 960, y: 330, w: 185, h: 22, type: "static" },
          { x: 1220, y: 280, w: 125, h: 20, type: "falling", respawnDuration: 2.0 },
          { x: 1430, y: 260, w: 130, h: 20, type: "moving_v", range: 45, speed: 2.3 },
          { x: 1650, y: 260, w: 140, h: 20, type: "static" },
          { x: 1870, y: 280, w: 120, h: 20, type: "disappearing", warningDuration: 0.7, respawnDuration: 2.0 },
          { x: 2020, y: 270, w: 185, h: 22, type: "static" },
          { x: 2290, y: 230, w: 130, h: 20, type: "moving_h", range: 55, speed: 2.4 },
          { x: 2530, y: 240, w: 125, h: 20, type: "falling", respawnDuration: 2.0 },
          { x: 2740, y: 250, w: 360, h: 290, type: "static" }
        ],
        hazards: [
          { type: "spikes", x: 325, y: 364, w: 42, h: 16 },
          { type: "laser", x: 755, y: 190, w: 10, h: 110, cycle: 2.8, warnDuration: 0.7, activeDuration: 1.0, phase: 0 },
          { type: "rotator", x: 1280, y: 210, speed: 2.6, radius: 50, orbRadius: 11, phase: 0 },
          { type: "danger_zone", x: 1670, y: 248, w: 100, h: 12, cycle: 2.7, warnDuration: 0.7, activeDuration: 0.95, phase: 0.5 },
          { type: "enemy", x: 2040, y: 246, w: 28, h: 24, minX: 2030, maxX: 2195, speed: 130 },
          { type: "falling", x: 2575, y: 30, w: 28, h: 28, maxY: 480, phase: 0.2 },
          { type: "laser", x: 2840, y: 140, w: 10, h: 110, cycle: 2.6, warnDuration: 0.7, activeDuration: 0.95, phase: 1.0 }
        ]
      }
    ];
  }
}

/* ----------------------------------------------------------------------------
 * Utility Collision
 * ---------------------------------------------------------------------------- */
function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mins = String(Math.floor(s / 60)).padStart(2, "0");
  const secs = String(s % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

/* ----------------------------------------------------------------------------
 * Game: Main Loop, Screens, HUD, Reverse Control System
 * ---------------------------------------------------------------------------- */
class Game {
  constructor() {
    this.canvas = document.getElementById("gameCanvas");
    this.ctx = this.canvas.getContext("2d");
    this.audio = new AudioManager();
    this.particles = new ParticleSystem();
    this.levelManager = new LevelManager();

    this.audio.setEnabled(this.levelManager.saveData.soundEnabled);

    this.state = GAME_STATES.MENU;
    this.currentLevelNum = 1;
    this.level = null;
    this.player = null;
    this.platforms = [];
    this.hazards = [];
    this.coins = [];
    this.checkpoints = [];
    this.spawnPoint = { x: 60, y: 400 };

    // Reverse control state
    this.isReversed = false;
    this.inversionTimer = 10;
    this.inversionInterval = 10;
    this.lastWarningBeep = -1;
    this.bannerTimer = 0;
    this.flashTimer = 0;

    // Run stats
    this.score = 0;
    this.lives = 5;
    this.levelTime = 0;
    this.totalElapsed = 0;
    this.camX = 0;
    this.camY = 0;

    this.input = { left: false, right: false };
    this.lastFrameTime = 0;

    this.cacheDom();
    this.bindEvents();
    this.syncSoundButtons();
    this.syncSettingsButtons();
    this.renderLevelSelect();
    this.setState(GAME_STATES.MENU);

    requestAnimationFrame((ts) => this.loop(ts));
  }

  cacheDom() {
    this.dom = {
      hud: document.getElementById("hud"),
      hudLevel: document.getElementById("hudLevel"),
      hudScore: document.getElementById("hudScore"),
      hudTimer: document.getElementById("hudTimer"),
      hudLives: document.getElementById("hudLives"),
      hudModeBadge: document.getElementById("hudModeBadge"),
      hudModeText: document.getElementById("hudModeText"),
      hudCountdown: document.getElementById("hudCountdown"),
      hudCountdownBar: document.getElementById("hudCountdownBar"),
      hudCheckpoint: document.getElementById("hudCheckpoint"),
      hudProgressBar: document.getElementById("hudProgressBar"),
      hudProgressText: document.getElementById("hudProgressText"),
      hudSoundBtn: document.getElementById("hudSoundBtn"),
      hudPauseBtn: document.getElementById("hudPauseBtn"),
      inversionOverlay: document.getElementById("inversionOverlay"),
      inversionBanner: document.getElementById("inversionBanner"),
      screens: {
        MENU: document.getElementById("screenMenu"),
        LEVEL_SELECT: document.getElementById("screenLevelSelect"),
        INSTRUCTIONS: document.getElementById("screenInstructions"),
        SETTINGS: document.getElementById("screenSettings"),
        PAUSED: document.getElementById("screenPaused"),
        LEVEL_COMPLETE: document.getElementById("screenLevelComplete"),
        GAME_OVER: document.getElementById("screenGameOver"),
        VICTORY: document.getElementById("screenVictory")
      },
      levelGrid: document.getElementById("levelGrid"),
      unlockedSummary: document.getElementById("unlockedSummary"),
      pauseLevelName: document.getElementById("pauseLevelName"),
      completeLevelTitle: document.getElementById("completeLevelTitle"),
      completeScore: document.getElementById("completeScore"),
      completeTime: document.getElementById("completeTime"),
      completeBonus: document.getElementById("completeBonus"),
      completeBest: document.getElementById("completeBest"),
      gameOverReason: document.getElementById("gameOverReason"),
      gameOverScore: document.getElementById("gameOverScore"),
      gameOverTime: document.getElementById("gameOverTime"),
      victoryLevelScore: document.getElementById("victoryLevelScore"),
      victoryTotalScore: document.getElementById("victoryTotalScore"),
      victoryTime: document.getElementById("victoryTime"),
      btnMenuSound: document.getElementById("btnMenuSound"),
      btnPauseSound: document.getElementById("btnPauseSound"),
      btnSettingSound: document.getElementById("btnSettingSound"),
      btnSettingFlash: document.getElementById("btnSettingFlash"),
      resetConfirmMsg: document.getElementById("resetConfirmMsg")
    };
  }

  bindEvents() {
    // Main Menu
    document.getElementById("btnPlay").addEventListener("click", () => {
      this.startLevel(this.levelManager.saveData.unlockedLevel);
    });
    document.getElementById("btnLevelSelect").addEventListener("click", () => {
      this.renderLevelSelect();
      this.setState(GAME_STATES.LEVEL_SELECT);
    });
    document.getElementById("btnInstructions").addEventListener("click", () => {
      this.setState(GAME_STATES.INSTRUCTIONS);
    });
    document.getElementById("btnSettings").addEventListener("click", () => {
      this.dom.resetConfirmMsg.classList.add("hidden");
      this.setState(GAME_STATES.SETTINGS);
    });
    this.dom.btnMenuSound.addEventListener("click", () => this.toggleSound());

    // Level Select
    document.getElementById("btnLevelSelectBack").addEventListener("click", () => {
      this.setState(GAME_STATES.MENU);
    });

    // Instructions
    document.getElementById("btnInstructionsBack").addEventListener("click", () => {
      this.setState(GAME_STATES.MENU);
    });
    document.getElementById("btnInstructionsPlay").addEventListener("click", () => {
      this.startLevel(this.levelManager.saveData.unlockedLevel);
    });

    // Settings
    this.dom.btnSettingSound.addEventListener("click", () => this.toggleSound());
    this.dom.btnSettingFlash.addEventListener("click", () => {
      this.levelManager.saveData.reducedFlash = !this.levelManager.saveData.reducedFlash;
      this.levelManager.persist();
      this.syncSettingsButtons();
    });
    document.getElementById("btnResetProgress").addEventListener("click", () => {
      this.levelManager.resetProgress();
      this.renderLevelSelect();
      this.dom.resetConfirmMsg.classList.remove("hidden");
    });
    document.getElementById("btnSettingsBack").addEventListener("click", () => {
      this.setState(GAME_STATES.MENU);
    });

    // HUD buttons
    this.dom.hudSoundBtn.addEventListener("click", () => this.toggleSound());
    this.dom.hudPauseBtn.addEventListener("click", () => this.togglePause());

    // Pause Menu
    document.getElementById("btnResume").addEventListener("click", () => this.togglePause());
    document.getElementById("btnPauseRestart").addEventListener("click", () => this.startLevel(this.currentLevelNum));
    this.dom.btnPauseSound.addEventListener("click", () => this.toggleSound());
    document.getElementById("btnPauseLevelSelect").addEventListener("click", () => {
      this.audio.stopMusic();
      this.renderLevelSelect();
      this.setState(GAME_STATES.LEVEL_SELECT);
    });
    document.getElementById("btnPauseMenu").addEventListener("click", () => {
      this.audio.stopMusic();
      this.setState(GAME_STATES.MENU);
    });

    // Level Complete
    document.getElementById("btnNextLevel").addEventListener("click", () => {
      if (this.currentLevelNum < this.levelManager.levels.length) {
        this.startLevel(this.currentLevelNum + 1);
      } else {
        this.setState(GAME_STATES.VICTORY);
      }
    });
    document.getElementById("btnCompleteReplay").addEventListener("click", () => this.startLevel(this.currentLevelNum));
    document.getElementById("btnCompleteLevels").addEventListener("click", () => {
      this.renderLevelSelect();
      this.setState(GAME_STATES.LEVEL_SELECT);
    });
    document.getElementById("btnCompleteMenu").addEventListener("click", () => this.setState(GAME_STATES.MENU));

    // Game Over
    document.getElementById("btnRetry").addEventListener("click", () => this.startLevel(this.currentLevelNum));
    document.getElementById("btnGameOverLevels").addEventListener("click", () => {
      this.renderLevelSelect();
      this.setState(GAME_STATES.LEVEL_SELECT);
    });
    document.getElementById("btnGameOverMenu").addEventListener("click", () => this.setState(GAME_STATES.MENU));

    // Victory
    document.getElementById("btnVictoryPlayAgain").addEventListener("click", () => this.startLevel(1));
    document.getElementById("btnVictoryLevels").addEventListener("click", () => {
      this.renderLevelSelect();
      this.setState(GAME_STATES.LEVEL_SELECT);
    });
    document.getElementById("btnVictoryMenu").addEventListener("click", () => this.setState(GAME_STATES.MENU));

    // Keyboard Controls
    window.addEventListener("keydown", (e) => this.onKeyDown(e));
    window.addEventListener("keyup", (e) => this.onKeyUp(e));
  }

  onKeyDown(e) {
    const code = e.code;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(code)) {
      e.preventDefault();
    }

    if (code === "KeyA" || code === "ArrowLeft") this.input.left = true;
    if (code === "KeyD" || code === "ArrowRight") this.input.right = true;

    if (this.state === GAME_STATES.PLAYING) {
      if ((code === "KeyW" || code === "ArrowUp" || code === "Space") && !e.repeat) {
        this.player.queueJump();
      } else if ((code === "KeyP" || code === "Escape") && !e.repeat) {
        this.togglePause();
      } else if (code === "KeyR" && !e.repeat) {
        this.startLevel(this.currentLevelNum);
      }
    } else if (this.state === GAME_STATES.PAUSED) {
      if ((code === "KeyP" || code === "Escape") && !e.repeat) {
        this.togglePause();
      } else if (code === "KeyR" && !e.repeat) {
        this.startLevel(this.currentLevelNum);
      }
    }
  }

  onKeyUp(e) {
    const code = e.code;
    if (code === "KeyA" || code === "ArrowLeft") this.input.left = false;
    if (code === "KeyD" || code === "ArrowRight") this.input.right = false;
  }

  toggleSound() {
    const next = !this.audio.enabled;
    this.audio.setEnabled(next);
    this.levelManager.saveData.soundEnabled = next;
    this.levelManager.persist();
    this.syncSoundButtons();
    if (next && this.state === GAME_STATES.PLAYING) {
      this.audio.startMusic();
    }
  }

  syncSoundButtons() {
    const on = this.audio.enabled;
    this.dom.btnMenuSound.textContent = on ? "🔊 SOUND: ON" : "🔇 SOUND: OFF";
    this.dom.btnPauseSound.textContent = on ? "🔊 SOUND: ON" : "🔇 SOUND: OFF";
    this.dom.hudSoundBtn.textContent = on ? "🔊" : "🔇";
    this.dom.btnSettingSound.textContent = on ? "ON" : "OFF";
    this.dom.btnSettingSound.classList.toggle("off", !on);
  }

  syncSettingsButtons() {
    const reduced = this.levelManager.saveData.reducedFlash;
    this.dom.btnSettingFlash.textContent = reduced ? "ON" : "OFF";
    this.dom.btnSettingFlash.classList.toggle("off", !reduced);
    this.dom.inversionOverlay.classList.toggle("reduced", reduced);
  }

  setState(newState) {
    this.state = newState;
    for (const [key, el] of Object.entries(this.dom.screens)) {
      if (el) el.classList.toggle("active", key === newState);
    }

    const showHud = newState === GAME_STATES.PLAYING || newState === GAME_STATES.PAUSED;
    this.dom.hud.classList.toggle("hidden", !showHud);
    if (!showHud) {
      this.dom.inversionOverlay.classList.add("hidden");
      this.dom.inversionBanner.classList.add("hidden");
    }
  }

  togglePause() {
    if (this.state === GAME_STATES.PLAYING) {
      this.audio.stopMusic();
      this.dom.pauseLevelName.textContent = this.level.name;
      this.setState(GAME_STATES.PAUSED);
    } else if (this.state === GAME_STATES.PAUSED) {
      this.setState(GAME_STATES.PLAYING);
      this.audio.startMusic();
    }
  }

  renderLevelSelect() {
    const unlocked = this.levelManager.saveData.unlockedLevel;
    this.dom.unlockedSummary.textContent = `${unlocked} / ${this.levelManager.levels.length} UNLOCKED`;
    this.dom.levelGrid.innerHTML = "";

    for (const lvl of this.levelManager.levels) {
      const isUnlocked = lvl.id <= unlocked;
      const best = this.levelManager.saveData.bestScores[lvl.id] || 0;
      const card = document.createElement("div");
      card.className = `level-card ${isUnlocked ? "unlocked" : "locked"}`;
      card.innerHTML = `
        <div>
          <div class="level-num">SECTOR 0${lvl.id} • ${lvl.difficulty}</div>
          <div class="level-name">${lvl.name.replace(`Level ${lvl.id} – `, "")}</div>
          <p class="level-desc">${lvl.shortDesc}</p>
        </div>
        <div>
          <div class="level-meta">BEST: ${best} • FLIP: ${lvl.inversionInterval}s</div>
          <button class="btn ${isUnlocked ? "btn-primary" : "btn-ghost"}" style="width:100%;padding:8px 10px;font-size:0.8rem;" ${isUnlocked ? "" : "disabled"}>
            ${isUnlocked ? "▶ PLAY" : "🔒 LOCKED"}
          </button>
        </div>
      `;
      if (isUnlocked) {
        card.querySelector("button").addEventListener("click", () => this.startLevel(lvl.id));
      }
      this.dom.levelGrid.appendChild(card);
    }
  }

  startLevel(levelNum) {
    this.currentLevelNum = levelNum;
    this.level = this.levelManager.getLevel(levelNum);

    this.platforms = this.level.platforms.map((p) => new Platform(p));
    this.hazards = this.level.hazards.map((h) => new Hazard(h));
    this.coins = this.level.coins.map((c) => ({ x: c.x, y: c.y, collected: false }));
    this.checkpoints = this.level.checkpoints.map((cp, idx) => ({
      id: idx + 1,
      x: cp.x,
      y: cp.y,
      activated: false
    }));

    this.spawnPoint = { ...this.level.spawn };
    this.player = new Player(this.spawnPoint.x, this.spawnPoint.y);
    this.particles.clear();

    this.isReversed = false;
    this.inversionInterval = this.level.inversionInterval;
    this.inversionTimer = this.inversionInterval;
    this.lastWarningBeep = -1;
    this.bannerTimer = 0;
    this.flashTimer = 0;

    this.score = 0;
    this.lives = this.level.lives;
    this.levelTime = 0;
    this.camX = 0;
    this.camY = 0;
    this.input.left = false;
    this.input.right = false;

    this.dom.hudCheckpoint.textContent = this.checkpoints.length ? "0 / " + this.checkpoints.length : "N/A";
    this.updateHud();
    this.setState(GAME_STATES.PLAYING);
    this.audio.startMusic();
  }

  triggerDamage(reason = "You hit a hazard!") {
    if (this.player.invulnTimer > 0) return;

    this.lives -= 1;
    this.score = Math.max(0, this.score - 100);
    this.audio.playDamage();
    this.particles.emit(
      this.player.x + this.player.w / 2,
      this.player.y + this.player.h / 2,
      20,
      "#ff2a85",
      180,
      0.55,
      5
    );

    if (this.lives <= 0) {
      this.audio.stopMusic();
      this.audio.playGameOver();
      this.dom.gameOverReason.textContent = reason;
      this.dom.gameOverScore.textContent = String(this.score);
      this.dom.gameOverTime.textContent = formatTime(this.levelTime);
      this.setState(GAME_STATES.GAME_OVER);
      return;
    }

    // Respawn at last checkpoint & reset dynamic platforms/hazards
    this.player.respawn(this.spawnPoint.x, this.spawnPoint.y);
    for (const p of this.platforms) p.reset();
    for (const h of this.hazards) h.reset();
    this.particles.emit(
      this.spawnPoint.x + this.player.w / 2,
      this.spawnPoint.y + this.player.h / 2,
      16,
      "#00f3ff",
      140,
      0.45,
      4
    );
  }

  completeLevel() {
    this.audio.stopMusic();
    this.audio.playVictory();

    const timeBonus = Math.max(0, Math.round((this.level.parTime - this.levelTime) * 15));
    const finalScore = this.score + timeBonus + 500;
    this.score = finalScore;

    this.levelManager.unlockNextLevel(this.currentLevelNum);
    const best = this.levelManager.recordScore(this.currentLevelNum, finalScore);

    if (this.currentLevelNum === this.levelManager.levels.length) {
      this.dom.victoryLevelScore.textContent = String(finalScore);
      this.dom.victoryTotalScore.textContent = String(this.levelManager.getTotalBestScore());
      this.dom.victoryTime.textContent = formatTime(this.levelTime);
      this.setState(GAME_STATES.VICTORY);
    } else {
      this.dom.completeLevelTitle.textContent = this.level.name;
      this.dom.completeScore.textContent = String(finalScore);
      this.dom.completeTime.textContent = formatTime(this.levelTime);
      this.dom.completeBonus.textContent = `+${timeBonus}`;
      this.dom.completeBest.textContent = String(best);
      this.setState(GAME_STATES.LEVEL_COMPLETE);
    }
  }

  updateInversion(dt) {
    this.inversionTimer -= dt;

    if (this.inversionTimer <= 2.0 && this.inversionTimer > 0) {
      const beepBucket = Math.ceil(this.inversionTimer * 2);
      if (beepBucket !== this.lastWarningBeep) {
        this.lastWarningBeep = beepBucket;
        this.audio.playWarningTick();
      }
    }

    if (this.inversionTimer <= 0) {
      this.isReversed = !this.isReversed;
      this.inversionTimer = this.inversionInterval;
      this.lastWarningBeep = -1;
      this.bannerTimer = 1.4;
      this.flashTimer = 0.25;
      this.score += 50; // Reward surviving an inversion
      this.audio.playFlip(this.isReversed);
      this.particles.emit(
        this.player.x + this.player.w / 2,
        this.player.y + this.player.h / 2,
        14,
        this.isReversed ? "#ff2a85" : "#00f3ff",
        150,
        0.4,
        4,
        80
      );
    }

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);
  }

  updateHud() {
    this.dom.hudLevel.textContent = `${this.currentLevelNum} / ${this.levelManager.levels.length}`;
    this.dom.hudScore.textContent = String(this.score);
    this.dom.hudTimer.textContent = formatTime(this.levelTime);
    this.dom.hudLives.textContent = "♥".repeat(Math.max(0, this.lives));

    this.dom.hudModeBadge.className = `mode-badge ${this.isReversed ? "reversed" : "normal"}`;
    this.dom.hudModeText.textContent = this.isReversed ? "REVERSED" : "NORMAL";

    const isWarning = this.inversionTimer <= 2.0;
    this.dom.hudCountdown.textContent = `${Math.max(0, this.inversionTimer).toFixed(1)}s`;
    const pct = Math.max(0, Math.min(100, (this.inversionTimer / this.inversionInterval) * 100));
    this.dom.hudCountdownBar.style.width = `${pct}%`;
    this.dom.hudCountdownBar.classList.toggle("warn", isWarning);

    const progress = Math.max(
      0,
      Math.min(100, Math.round((this.player.x / Math.max(1, this.level.goal.x)) * 100))
    );
    this.dom.hudProgressBar.style.width = `${progress}%`;
    this.dom.hudProgressText.textContent = `${progress}%`;

    // Inversion screen overlay & banner
    const overlay = this.dom.inversionOverlay;
    overlay.classList.remove("hidden", "warning", "reversed", "flash");
    if (this.flashTimer > 0) overlay.classList.add("flash");
    if (isWarning) {
      overlay.classList.add("warning");
    } else if (this.isReversed) {
      overlay.classList.add("reversed");
    } else if (this.flashTimer <= 0) {
      overlay.classList.add("hidden");
    }

    const banner = this.dom.inversionBanner;
    if (this.bannerTimer > 0) {
      banner.className = `inversion-banner ${this.isReversed ? "flipped-reversed" : "flipped-normal"}`;
      banner.textContent = this.isReversed ? "⚡ CONTROLS REVERSED!" : "✓ CONTROLS NORMAL";
    } else if (isWarning) {
      banner.className = "inversion-banner warn";
      banner.textContent = `⚠ FLIPPING IN ${Math.ceil(this.inversionTimer)}...`;
    } else {
      banner.className = "inversion-banner hidden";
    }
  }

  update(dt) {
    this.totalElapsed += dt;
    if (this.state !== GAME_STATES.PLAYING) return;

    this.levelTime += dt;
    this.updateInversion(dt);

    for (const p of this.platforms) p.update(dt, this.totalElapsed);
    for (const h of this.hazards) h.update(dt, this.totalElapsed);

    this.player.update(
      dt,
      this.input,
      this.isReversed,
      this.platforms,
      this.level.width,
      this.particles,
      this.audio
    );
    this.particles.update(dt);

    // Fall into abyss
    if (this.player.y > CANVAS_H + 60) {
      this.triggerDamage("You fell into the neon void!");
      if (this.state !== GAME_STATES.PLAYING) return;
    }

    // Hazard collisions
    for (const h of this.hazards) {
      const box = h.getHitbox();
      if (!box) continue;
      if (rectsOverlap(this.player.x + 3, this.player.y + 3, this.player.w - 6, this.player.h - 4, box.x, box.y, box.w, box.h)) {
        this.triggerDamage("You collided with a neon hazard!");
        if (this.state !== GAME_STATES.PLAYING) return;
        break;
      }
    }

    // Coin collection
    for (const c of this.coins) {
      if (c.collected) continue;
      if (rectsOverlap(this.player.x, this.player.y, this.player.w, this.player.h, c.x - 10, c.y - 10, 20, 20)) {
        c.collected = true;
        this.score += 100;
        this.audio.playCoin();
        this.particles.emit(c.x, c.y, 12, "#ffb703", 130, 0.4, 4);
      }
    }

    // Checkpoints
    let activatedCount = 0;
    for (const cp of this.checkpoints) {
      if (cp.activated) {
        activatedCount += 1;
        continue;
      }
      if (rectsOverlap(this.player.x, this.player.y, this.player.w, this.player.h, cp.x - 12, cp.y - 44, 28, 48)) {
        cp.activated = true;
        activatedCount += 1;
        this.spawnPoint = { x: cp.x, y: cp.y - this.player.h - 2 };
        this.score += 250;
        this.audio.playCheckpoint();
        this.particles.emit(cp.x + 4, cp.y - 24, 18, "#00f59b", 150, 0.5, 4);
      }
    }
    if (this.checkpoints.length > 0) {
      this.dom.hudCheckpoint.textContent = `${activatedCount} / ${this.checkpoints.length}`;
    }

    // Goal Portal
    const g = this.level.goal;
    if (rectsOverlap(this.player.x, this.player.y, this.player.w, this.player.h, g.x, g.y, g.w, g.h)) {
      this.completeLevel();
      return;
    }

    // Smooth camera follow
    const targetCamX = Math.max(0, Math.min(this.level.width - CANVAS_W, this.player.x - CANVAS_W * 0.36));
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 8);

    this.updateHud();
  }

  drawBackground(ctx) {
    const colors = this.level ? this.level.bgColors : ["#070b24", "#15123e", "#00f3ff"];
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    grad.addColorStop(0, colors[0]);
    grad.addColorStop(1, colors[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Parallax neon grid & distant skyline
    const parallax1 = (this.camX * 0.2) % 120;
    ctx.fillStyle = "rgba(157, 78, 221, 0.14)";
    for (let x = -parallax1; x < CANVAS_W + 120; x += 120) {
      const h = 90 + ((Math.abs(Math.round(x + parallax1)) * 37) % 140);
      ctx.fillRect(Math.round(x), CANVAS_H - h, 64, h);
    }

    // Synthwave horizon grid lines
    ctx.strokeStyle = "rgba(0, 243, 255, 0.08)";
    ctx.lineWidth = 1;
    const gridOffset = (this.camX * 0.5) % 48;
    for (let x = -gridOffset; x < CANVAS_W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_H);
      ctx.stroke();
    }
    for (let y = 0; y < CANVAS_H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
    }

    // Floating neon motes
    ctx.fillStyle = colors[2];
    for (let i = 0; i < 24; i++) {
      const mx = ((i * 97 - this.camX * 0.35 + this.totalElapsed * 12) % CANVAS_W + CANVAS_W) % CANVAS_W;
      const my = ((i * 53 + Math.sin(this.totalElapsed + i) * 20) % CANVAS_H + CANVAS_H) % CANVAS_H;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(Math.round(mx), Math.round(my), 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  draw() {
    const ctx = this.ctx;
    this.drawBackground(ctx);

    if (!this.level) return;

    // Platforms
    for (const p of this.platforms) p.draw(ctx, this.camX, this.camY, this.totalElapsed);

    // Checkpoints
    for (const cp of this.checkpoints) {
      const sx = Math.round(cp.x - this.camX);
      const sy = Math.round(cp.y - this.camY);
      ctx.fillStyle = "#9aa7c7";
      ctx.fillRect(sx, sy - 42, 4, 42);
      ctx.fillStyle = cp.activated ? "#00f59b" : "#7b2cbf";
      ctx.fillRect(sx + 4, sy - 42, 20, 14);
      if (cp.activated) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx + 8, sy - 38, 10, 4);
      }
    }

    // Coins
    for (const c of this.coins) {
      if (c.collected) continue;
      const cx = Math.round(c.x - this.camX);
      const cy = Math.round(c.y - this.camY + Math.sin(this.totalElapsed * 4 + c.x) * 4);
      ctx.fillStyle = "#ffb703";
      ctx.fillRect(cx - 7, cy - 7, 14, 14);
      ctx.fillStyle = "#fff3b0";
      ctx.fillRect(cx - 3, cy - 4, 6, 8);
    }

    // Goal Portal
    const g = this.level.goal;
    const gx = Math.round(g.x - this.camX);
    const gy = Math.round(g.y - this.camY);
    ctx.fillStyle = "rgba(0, 245, 155, 0.22)";
    ctx.fillRect(gx - 4, gy - 4, g.w + 8, g.h + 8);
    ctx.strokeStyle = "#00f59b";
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, gy, g.w, g.h);
    ctx.fillStyle = "#00f3ff";
    const pulse = Math.sin(this.totalElapsed * 6) * 4;
    ctx.fillRect(gx + 10, gy + 10 + pulse * 0.3, g.w - 20, g.h - 20);

    // Hazards
    for (const h of this.hazards) h.draw(ctx, this.camX, this.camY, this.totalElapsed);

    // Player & Particles
    if (this.player) this.player.draw(ctx, this.camX, this.camY, this.isReversed);
    this.particles.draw(ctx, this.camX, this.camY);
  }

  loop(timestamp) {
    if (!this.lastFrameTime) this.lastFrameTime = timestamp;
    const rawDt = (timestamp - this.lastFrameTime) / 1000;
    this.lastFrameTime = timestamp;
    const dt = Math.min(rawDt, 0.05);

    this.update(dt);
    this.draw();
    requestAnimationFrame((ts) => this.loop(ts));
  }
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => {
    window.g0545Game = new Game();
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    GAME_STATES,
    AudioManager,
    ParticleSystem,
    Platform,
    Hazard,
    Player,
    LevelManager,
    rectsOverlap,
    formatTime
  };
}
