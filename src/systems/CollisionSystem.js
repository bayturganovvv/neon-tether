/**
 * @fileoverview Exact hazard/bounds collision and ~12px near-miss detection.
 */

import { PHYSICS } from '../core/config.js';
import { dist, pointToSegmentDist } from '../utils/math.js';

export class CollisionSystem {
  /**
   * Check player against bounds and hazards, detecting hits and near misses.
   * @param {import('../entities/Player.js').Player} player
   * @param {import('../entities/Hazard.js').Hazard[]} hazards
   * @returns {{ killed: boolean, reason: 'void'|'ceiling'|'laser'|'blade'|'gate'|null, nearMisses: import('../entities/Hazard.js').Hazard[] }}
   */
  evaluate(player, hazards) {
    if (player.y + player.radius >= PHYSICS.voidY) {
      return { killed: true, reason: 'void', nearMisses: [] };
    }
    if (player.y - player.radius <= PHYSICS.ceilingY) {
      return { killed: true, reason: 'ceiling', nearMisses: [] };
    }

    const nearMisses = [];
    const r = player.radius;

    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i];
      if (Math.abs(h.x - player.x) > 190) continue;

      let clearance = Infinity;
      if (h.kind === 'blade') {
        clearance = dist(player.x, player.y, h.x, h.y) - (r + h.radius * 0.85);
      } else if (h.kind === 'laser') {
        const half = h.height * 0.5;
        const sx = Math.sin(h.angle);
        const cy = Math.cos(h.angle);
        const ax = h.x - sx * half;
        const ay = h.y - cy * half;
        const bx = h.x + sx * half;
        const by = h.y + cy * half;
        clearance = pointToSegmentDist(player.x, player.y, ax, ay, bx, by) - (r + 7);
      } else if (h.kind === 'gate') {
        const gap = h.currentGap || h.gap;
        const topEnd = h.y - gap * 0.5;
        const botStart = h.y + gap * 0.5;
        const dTop = pointToSegmentDist(player.x, player.y, h.x, PHYSICS.ceilingY, h.x, topEnd);
        const dBot = pointToSegmentDist(player.x, player.y, h.x, botStart, h.x, PHYSICS.voidY);
        clearance = Math.min(dTop, dBot) - (r + 8);
      }

      if (clearance <= 0) {
        return { killed: true, reason: h.kind, nearMisses };
      }
      if (!h.nearMissed && clearance <= PHYSICS.nearMissMargin) {
        h.nearMissed = true;
        nearMisses.push(h);
      }
    }

    return { killed: false, reason: null, nearMisses };
  }
}
