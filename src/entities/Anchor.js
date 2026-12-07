/**
 * @fileoverview Grapple anchor entity.
 */

export class Anchor {
  /**
   * @param {number} id
   * @param {number} x
   * @param {number} y
   * @param {number} [radius]
   */
  constructor(id, x, y, radius = 10) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.pulsePhase = (id * 0.9) % (Math.PI * 2);
    this.used = false;
  }
}
