/**
 * @fileoverview Lightweight particles, shockwave rings, and floating callouts.
 */

export class ParticleSystem {
  constructor() {
    /** @type {{ x: number, y: number, vx: number, vy: number, life: number, maxLife: number, size: number, color: string }[]} */
    this.sparks = [];
    /** @type {{ x: number, y: number, r: number, maxR: number, life: number, color: string }[]} */
    this.rings = [];
    /** @type {{ x: number, y: number, text: string, color: string, life: number }[]} */
    this.floats = [];
  }

  clear() {
    this.sparks.length = 0;
    this.rings.length = 0;
    this.floats.length = 0;
  }

  /**
   * Emit radial burst of neon sparks and an expanding shockwave ring.
   * @param {number} x
   * @param {number} y
   * @param {string} color
   * @param {number} [count]
   * @param {number} [speed]
   */
  burst(x, y, color, count = 18, speed = 260) {
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= 220) break;
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.35 + Math.random() * 0.75);
      const maxLife = 0.28 + Math.random() * 0.38;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: maxLife,
        maxLife,
        size: 1.8 + Math.random() * 2.6,
        color
      });
    }
    if (this.rings.length < 24) {
      this.rings.push({ x, y, r: 8, maxR: 62 + count * 1.4, life: 1, color });
    }
  }

  /**
   * Add floating world-space bonus text.
   * @param {number} x
   * @param {number} y
   * @param {string} text
   * @param {string} color
   */
  callout(x, y, text, color) {
    this.floats.push({ x, y, text, color, life: 1 });
  }

  /**
   * Update all particles.
   * @param {number} dt
   */
  update(dt) {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.r += (r.maxR - r.r) * Math.min(1, dt * 9);
      r.life -= dt * 2.4;
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.y -= dt * 44;
      f.life -= dt * 1.15;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
  }
}
