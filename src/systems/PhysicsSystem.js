/**
 * @fileoverview Pendulum/constraint rope tether physics, anchor targeting, and release boost.
 */

import { PHYSICS } from '../core/config.js';
import { clamp, dist } from '../utils/math.js';

export class PhysicsSystem {
  /**
   * Select the best grapple anchor within range ahead of the player.
   * @param {import('../entities/Player.js').Player} player
   * @param {import('../entities/Anchor.js').Anchor[]} anchors
   * @returns {{ anchor: import('../entities/Anchor.js').Anchor, dist: number } | null}
   */
  findBestAnchor(player, anchors) {
    let best = null;
    let bestScore = Infinity;
    let bestDist = 0;

    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const dx = a.x - player.x;
      if (dx < -45 || dx > PHYSICS.maxAnchorRange) continue;
      const d = dist(player.x, player.y, a.x, a.y);
      if (d > PHYSICS.maxAnchorRange || d < 24) continue;

      // Favor anchors slightly ahead and above the player to produce strong forward swing arcs
      const forwardBias = dx >= 25 ? -75 : 40;
      const aboveBias = a.y < player.y ? -35 : 30;
      const unusedBias = a.used ? 85 : 0;
      const score = d + forwardBias + aboveBias + unusedBias;

      if (score < bestScore) {
        bestScore = score;
        best = a;
        bestDist = d;
      }
    }

    return best ? { anchor: best, dist: bestDist } : null;
  }

  /**
   * Attach player's neon tether to target anchor.
   * @param {import('../entities/Player.js').Player} player
   * @param {import('../entities/Anchor.js').Anchor} anchor
   * @param {number} initialDist
   */
  attach(player, anchor, initialDist) {
    player.anchor = anchor;
    anchor.used = true;
    // Slight initial pull-in adds tension and keeps low rescues above the void
    player.ropeLen = clamp(initialDist * 0.93, PHYSICS.minRopeLen, PHYSICS.maxAnchorRange * 0.95);
    player.attachTime = 0;
  }

  /**
   * Release tether and check for optimal Perfect Release launch angle.
   * @param {import('../entities/Player.js').Player} player
   * @returns {{ wasAttached: boolean, perfect: boolean, speed: number }}
   */
  release(player) {
    if (!player.anchor) {
      return { wasAttached: false, perfect: false, speed: Math.hypot(player.vx, player.vy) };
    }
    player.anchor = null;
    player.tetherTension = 0;

    // Positive angleDeg means flying upward & forward (canvas -Y is up)
    const angleDeg = (Math.atan2(-player.vy, player.vx) * 180) / Math.PI;
    const speed = Math.hypot(player.vx, player.vy);
    const perfect =
      player.vx > 115 &&
      speed > 210 &&
      angleDeg >= PHYSICS.perfectAngleMinDeg &&
      angleDeg <= PHYSICS.perfectAngleMaxDeg;

    if (perfect) {
      const targetSpeed = Math.min(PHYSICS.maxSpeed, speed * PHYSICS.perfectBoost);
      const scale = targetSpeed / (speed || 1);
      player.vx *= scale;
      player.vy *= scale;
      return { wasAttached: true, perfect: true, speed: targetSpeed };
    }

    return { wasAttached: true, perfect: false, speed };
  }

  /**
   * Advance player kinematics by one fixed timestep.
   * @param {import('../entities/Player.js').Player} player
   * @param {number} dt
   */
  step(player, dt) {
    player.snapshotPrev();
    player.vy += PHYSICS.gravity * dt;
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    if (player.anchor) {
      player.attachTime += dt;
      const rx = player.x - player.anchor.x;
      const ry = player.y - player.anchor.y;
      const d = Math.hypot(rx, ry) || 1e-4;

      if (d >= player.ropeLen) {
        const nx = rx / d;
        const ny = ry / d;
        player.x = player.anchor.x + nx * player.ropeLen;
        player.y = player.anchor.y + ny * player.ropeLen;

        // Project out outward radial velocity (pendulum constraint)
        const vRad = player.vx * nx + player.vy * ny;
        if (vRad > 0) {
          player.vx -= vRad * nx;
          player.vy -= vRad * ny;
        }

        // Tangent vector pointing forward (counter-clockwise swing when below anchor)
        const tx = -ny;
        const ty = nx;
        if (tx > -0.15) {
          const assist = PHYSICS.swingAssist * dt;
          player.vx += tx * assist;
          player.vy += ty * assist;
        }

        player.vx *= PHYSICS.ropeDamping;
        player.vy *= PHYSICS.ropeDamping;
        player.tetherTension = clamp(Math.hypot(player.vx, player.vy) / 560, 0.25, 1);
      } else {
        player.tetherTension = clamp(Math.hypot(player.vx, player.vy) / 680, 0.1, 0.45);
      }
    } else {
      player.tetherTension = 0;
    }

    // Clamp max velocity for playability
    const spd = Math.hypot(player.vx, player.vy);
    if (spd > PHYSICS.maxSpeed) {
      const k = PHYSICS.maxSpeed / spd;
      player.vx *= k;
      player.vy *= k;
    }

    player.recordTrail();
  }
}
