/**
 * @fileoverview DPR-aware Canvas2D renderer with synthwave parallax grid,
 * neon glow strokes, targeting line, ghost shadow, and camera lead/zoom.
 */

import { COLORS, PHYSICS, WORLD_HEIGHT } from '../core/config.js';
import { clamp, lerp } from '../utils/math.js';

export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.cssW = 360;
    this.cssH = 640;
    this.dpr = 1;
    this.camX = 0;
    this.camZoom = 1;

    this.stars = Array.from({ length: 58 }, (_, i) => ({
      x: ((i * 197) % 1000) / 1000,
      y: ((i * 331) % 720) / 1000,
      r: 0.9 + (i % 3) * 0.65,
      depth: 0.12 + (i % 4) * 0.08
    }));
  }

  resize() {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    this.cssW = Math.max(1, window.innerWidth);
    this.cssH = Math.max(1, vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cv.width = Math.round(this.cssW * this.dpr);
    this.cv.height = Math.round(this.cssH * this.dpr);
  }

  /**
   * Reset camera to starting player position.
   * @param {number} playerX
   */
  resetCamera(playerX) {
    this.camX = playerX - 140;
    this.camZoom = 1;
  }

  /**
   * Render entire world frame.
   * @param {object} state
   * @param {import('../entities/Player.js').Player} state.player
   * @param {import('../entities/Anchor.js').Anchor[]} state.anchors
   * @param {import('../entities/Hazard.js').Hazard[]} state.hazards
   * @param {import('../systems/ParticleSystem.js').ParticleSystem} state.particles
   * @param {import('../systems/GhostSystem.js').GhostReplayer | null} state.ghost
   * @param {import('../entities/Anchor.js').Anchor | null} state.targetAnchor
   * @param {import('../systems/SkinSystem.js').TetherSkin} state.skin
   * @param {number} state.alpha
   * @param {number} state.nowMs
   * @param {number} state.shake
   * @param {number} state.pulseFlash
   * @param {boolean} state.inMenu
   */
  render(state) {
    const { ctx, cssW, cssH, dpr } = this;
    if (!ctx) return;

    const { player, anchors, hazards, particles, ghost, targetAnchor, skin, alpha, nowMs, shake, pulseFlash, inMenu } = state;

    const px = lerp(player.prevX, player.x, alpha);
    const py = lerp(player.prevY, player.y, alpha);
    const speed = Math.hypot(player.vx, player.vy);

    // Smooth camera lead & dynamic zoom based on speed
    const baseScale = cssH / WORLD_HEIGHT;
    const speedRatio = clamp((speed - 280) / 480, 0, 1);
    const targetZoom = 1 - speedRatio * 0.13;
    this.camZoom = lerp(this.camZoom, inMenu ? 1 : targetZoom, 0.08);
    const viewScale = baseScale * this.camZoom;
    const worldViewW = cssW / viewScale;
    const desiredCamX = px - worldViewW * 0.28 + clamp(player.vx * 0.16, 0, 110);
    this.camX = lerp(this.camX, desiredCamX, 0.18);

    const viewCenterY = WORLD_HEIGHT * 0.5;
    const screenOffsetY = (cssH - WORLD_HEIGHT * viewScale) * 0.5;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = COLORS.bgDeep;
    ctx.fillRect(0, 0, cssW, cssH);

    // 1. Parallax Starfield + Synthwave Grid Horizon
    this.#drawBackdrop(ctx, cssW, cssH, nowMs, pulseFlash);

    // World space transform
    ctx.save();
    const sx = shake > 0.3 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0.3 ? (Math.random() - 0.5) * shake : 0;
    ctx.translate(-this.camX * viewScale + sx, screenOffsetY + sy);
    ctx.scale(viewScale, viewScale);

    const minVisX = this.camX - 120;
    const maxVisX = this.camX + worldViewW + 140;

    // 2. Ceiling and Void Floor neon boundaries
    this.#drawBoundaries(ctx, minVisX, maxVisX, nowMs);

    // 3. Targeting preview line when unattached
    if (!inMenu && player.alive && !player.anchor && targetAnchor) {
      ctx.save();
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(25, 242, 255, 0.32)';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(targetAnchor.x, targetAnchor.y);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Anchors
    this.#drawAnchors(ctx, anchors, targetAnchor, minVisX, maxVisX, nowMs);

    // 5. Hazards
    this.#drawHazards(ctx, hazards, minVisX, maxVisX);

    // 6. Ghost Replay Shadow
    if (!inMenu && ghost && ghost.active && !ghost.finished) {
      this.#drawGhost(ctx, ghost, alpha);
    }

    // 7. Player Trail & Active Neon Tether & Orb
    if (!inMenu) {
      const tetherColor = skin.rainbow ? `hsl(${(nowMs * 0.18) % 360}, 100%, 62%)` : skin.core;
      this.#drawTrail(ctx, player, skin, nowMs);
      if (player.alive && player.anchor) {
        this.#drawTether(ctx, px, py, player.anchor.x, player.anchor.y, tetherColor, player.tetherTension);
      }
      if (player.alive) {
        this.#drawPlayerOrb(ctx, px, py, player.radius, tetherColor);
      }
    }

    // 8. Particles, shockwaves & floating callouts
    this.#drawParticles(ctx, particles);

    ctx.restore();

    // Subtle near-miss screen pulse border
    if (pulseFlash > 0.01) {
      ctx.save();
      ctx.strokeStyle = `rgba(25, 242, 255, ${(pulseFlash * 0.65).toFixed(3)})`;
      ctx.lineWidth = 12 * pulseFlash;
      ctx.strokeRect(0, 0, cssW, cssH);
      ctx.restore();
    }
  }

  #drawBackdrop(ctx, w, h, nowMs, pulseFlash) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#04040C');
    bgGrad.addColorStop(0.55, '#0B0B1E');
    bgGrad.addColorStop(1, '#1A0826');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Synthwave neon sun glow at horizon
    const sunY = h * 0.62;
    const sunR = Math.min(w, h) * 0.24;
    const sunG = ctx.createRadialGradient(w * 0.5, sunY, 0, w * 0.5, sunY, sunR * 1.4);
    sunG.addColorStop(0, `rgba(255, 46, 147, ${(0.22 + pulseFlash * 0.18).toFixed(3)})`);
    sunG.addColorStop(0.6, 'rgba(130, 40, 220, 0.08)');
    sunG.addColorStop(1, 'rgba(5, 6, 15, 0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, sunY - sunR * 1.4, w, sunR * 2.8);

    // Parallax stars
    ctx.fillStyle = 'rgba(220, 240, 255, 0.72)';
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      const sx = (((s.x * w - this.camX * s.depth) % w) + w) % w;
      const sy = s.y * h;
      ctx.fillRect(sx, sy, s.r, s.r);
    }

    // Perspective horizon synthwave grid
    const horizon = h * 0.68;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizon, w, h - horizon);
    ctx.clip();

    ctx.strokeStyle = 'rgba(25, 242, 255, 0.14)';
    ctx.lineWidth = 1;
    const gridOffset = ((this.camX * 0.35) % 44 + 44) % 44;
    for (let x = -gridOffset - w * 0.5; x < w * 1.5; x += 44) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + (x - w * 0.5) * 0.25, horizon);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let k = 1; k <= 7; k++) {
      const t = k / 7;
      const gy = horizon + t * t * (h - horizon);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
    ctx.restore();
  }

  #drawBoundaries(ctx, minX, maxX, nowMs) {
    // Ceiling energy barrier
    ctx.strokeStyle = 'rgba(25, 242, 255, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(minX, PHYSICS.ceilingY);
    ctx.lineTo(maxX, PHYSICS.ceilingY);
    ctx.stroke();

    // Void floor plasma rail
    const pulse = 0.65 + 0.3 * Math.sin(nowMs * 0.008);
    ctx.fillStyle = 'rgba(255, 31, 90, 0.14)';
    ctx.fillRect(minX, PHYSICS.voidY, maxX - minX, 80);

    ctx.strokeStyle = `rgba(255, 46, 147, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(minX, PHYSICS.voidY);
    ctx.lineTo(maxX, PHYSICS.voidY);
    ctx.stroke();
  }

  #drawAnchors(ctx, anchors, targetAnchor, minX, maxX, nowMs) {
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      if (a.x < minX || a.x > maxX) continue;
      const isTarget = targetAnchor && targetAnchor.id === a.id;
      const ringR = a.radius + 5 + Math.sin(nowMs * 0.006 + a.pulsePhase) * 2.5;

      ctx.save();
      ctx.strokeStyle = isTarget ? COLORS.lime : (a.used ? 'rgba(25, 242, 255, 0.35)' : 'rgba(25, 242, 255, 0.72)');
      ctx.lineWidth = isTarget ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.arc(a.x, a.y, isTarget ? ringR + 4 : ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.shadowColor = isTarget ? COLORS.lime : COLORS.cyan;
      ctx.shadowBlur = isTarget ? 14 : 8;
      ctx.fillStyle = isTarget ? COLORS.lime : '#E0FBFF';
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.radius * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  #drawHazards(ctx, hazards, minX, maxX) {
    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i];
      if (h.x < minX || h.x > maxX) continue;

      ctx.save();
      ctx.shadowColor = COLORS.danger;
      ctx.shadowBlur = 12;

      if (h.kind === 'laser') {
        const half = h.height * 0.5;
        const sx = Math.sin(h.angle);
        const cy = Math.cos(h.angle);
        const ax = h.x - sx * half;
        const ay = h.y - cy * half;
        const bx = h.x + sx * half;
        const by = h.y + cy * half;

        ctx.strokeStyle = 'rgba(255, 46, 147, 0.42)';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();

        ctx.strokeStyle = '#FFE4EE';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      } else if (h.kind === 'blade') {
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rot);
        ctx.strokeStyle = COLORS.magenta;
        ctx.lineWidth = 3;
        ctx.fillStyle = 'rgba(255, 46, 147, 0.2)';
        const teeth = 8;
        ctx.beginPath();
        for (let k = 0; k < teeth * 2; k++) {
          const ang = (k * Math.PI) / teeth;
          const r = k % 2 === 0 ? h.radius : h.radius * 0.64;
          const tx = Math.cos(ang) * r;
          const ty = Math.sin(ang) * r;
          if (k === 0) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, h.radius * 0.24, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === 'gate') {
        const gap = h.currentGap || h.gap;
        const topEnd = h.y - gap * 0.5;
        const botStart = h.y + gap * 0.5;

        ctx.strokeStyle = COLORS.danger;
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(h.x, PHYSICS.ceilingY);
        ctx.lineTo(h.x, topEnd);
        ctx.moveTo(h.x, botStart);
        ctx.lineTo(h.x, PHYSICS.voidY);
        ctx.stroke();

        ctx.strokeStyle = '#FFD9E2';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(h.x, PHYSICS.ceilingY);
        ctx.lineTo(h.x, topEnd);
        ctx.moveTo(h.x, botStart);
        ctx.lineTo(h.x, PHYSICS.voidY);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  #drawGhost(ctx, ghost, alpha) {
    const gp = ghost.player;
    const gx = lerp(gp.prevX, gp.x, alpha);
    const gy = lerp(gp.prevY, gp.y, alpha);

    ctx.save();
    ctx.globalAlpha = 0.36;
    if (gp.anchor) {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#EEF0FF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gp.anchor.x, gp.anchor.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = '#EEF0FF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gx, gy, gp.radius * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  #drawTrail(ctx, player, skin, nowMs) {
    const tr = player.trail;
    if (tr.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < tr.length; i++) {
      const k = i / tr.length;
      const col = skin.rainbow ? `hsla(${(nowMs * 0.25 + i * 18) % 360}, 100%, 62%, ${k * 0.72})` : skin.core;
      ctx.globalAlpha = skin.rainbow ? 1 : k * 0.65;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2 + k * 7;
      ctx.beginPath();
      ctx.moveTo(tr[i - 1].x, tr[i - 1].y);
      ctx.lineTo(tr[i].x, tr[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  #drawTether(ctx, px, py, ax, ay, color, tension) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 + tension * 8;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3 + tension * 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(ax, ay);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.restore();
  }

  #drawPlayerOrb(ctx, x, y, r, color) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x - r * 0.2, y - r * 0.2, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  #drawParticles(ctx, particles) {
    for (let i = 0; i < particles.rings.length; i++) {
      const rg = particles.rings[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, rg.life * 0.75);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < particles.sparks.length; i++) {
      const sp = particles.sparks[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 17px Orbitron, "Avenir Next", system-ui, sans-serif';
    for (let i = 0; i < particles.floats.length; i++) {
      const f = particles.floats[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4));
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }
}
