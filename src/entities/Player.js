/**
 * @fileoverview Player entity holding kinematics, interpolation state, trail, and tether.
 */

import { PHYSICS } from '../core/config.js';

export class Player {
  /**
   * @param {number} [x]
   * @param {number} [y]
   */
  constructor(x = 120, y = 270) {
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.vx = PHYSICS.launchVx;
    this.vy = PHYSICS.launchVy;
    this.radius = PHYSICS.playerRadius;

    /** @type {import('./Anchor.js').Anchor | null} */
    this.anchor = null;
    this.ropeLen = 0;
    this.tetherTension = 0;
    this.attachTime = 0;
    this.alive = true;

    /** @type {{ x: number, y: number, speed: number }[]} */
    this.trail = [];
  }

  /**
   * Snapshot current position before integrating physics for render interpolation.
   */
  snapshotPrev() {
    this.prevX = this.x;
    this.prevY = this.y;
  }

  /**
   * Push current point into fixed-length trail ring.
   */
  recordTrail() {
    const speed = Math.hypot(this.vx, this.vy);
    this.trail.push({ x: this.x, y: this.y, speed });
    if (this.trail.length > 26) this.trail.shift();
  }
}
