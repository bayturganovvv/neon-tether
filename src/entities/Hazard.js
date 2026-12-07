/**
 * @fileoverview Hazard entities: laser walls, spinning blades, and closing gates.
 */

export class Hazard {
  /**
   * @param {object} opts
   * @param {number} opts.id
   * @param {'laser'|'blade'|'gate'} opts.kind
   * @param {number} opts.x
   * @param {number} opts.y
   * @param {number} [opts.height]
   * @param {number} [opts.angle]
   * @param {number} [opts.radius]
   * @param {number} [opts.gap]
   * @param {number} [opts.phase]
   * @param {number} [opts.speed]
   * @param {number} [opts.orbitAmp]
   */
  constructor(opts) {
    this.id = opts.id;
    this.kind = opts.kind;
    this.x = opts.x;
    this.y = opts.y;
    this.baseY = opts.y;
    this.height = opts.height || 130;
    this.angle = opts.angle || 0;
    this.radius = opts.radius || 22;
    this.gap = opts.gap || 132;
    this.phase = opts.phase || 0;
    this.speed = opts.speed || 2.1;
    this.orbitAmp = opts.orbitAmp || 0;
    this.rot = 0;
    this.nearMissed = false;
  }

  /**
   * Advance hazard animation deterministically using elapsed simulation time.
   * @param {number} dt
   * @param {number} simTime
   */
  update(dt, simTime) {
    if (this.kind === 'blade') {
      this.rot += dt * (3.8 + this.speed);
      if (this.orbitAmp > 0) {
        this.y = this.baseY + Math.sin(simTime * this.speed + this.phase) * this.orbitAmp;
      }
    } else if (this.kind === 'gate') {
      const wave = 0.5 + 0.5 * Math.sin(simTime * this.speed + this.phase);
      this.currentGap = this.gap * (0.42 + 0.58 * wave);
    }
  }
}
