/**
 * @fileoverview Seeded procedural level generator guaranteeing solvable anchor chains.
 */

import { Anchor } from '../entities/Anchor.js';
import { Hazard } from '../entities/Hazard.js';
import { clamp } from '../utils/math.js';
import { mulberry32 } from '../utils/rng.js';

export class LevelGenerator {
  /**
   * @param {number} seed
   */
  constructor(seed) {
    this.seed = seed >>> 0;
    this.rng = mulberry32(this.seed);
    this.nextAnchorId = 1;
    this.nextHazardId = 1;
    this.frontierX = 240;
    this.lastAnchorY = 205;

    /** @type {Anchor[]} */
    this.anchors = [new Anchor(this.nextAnchorId++, 240, 200)];
    /** @type {Hazard[]} */
    this.hazards = [];
  }

  /**
   * Generate deterministic chunks ahead of the camera X position.
   * @param {number} targetX
   */
  generateUpTo(targetX) {
    while (this.frontierX < targetX) {
      this.#spawnNextChunk();
    }
  }

  /**
   * Prune entities far behind the camera to keep memory constant.
   * @param {number} minX
   */
  pruneBefore(minX) {
    this.anchors = this.anchors.filter((a) => a.x >= minX);
    this.hazards = this.hazards.filter((h) => h.x >= minX);
  }

  #spawnNextChunk() {
    // Difficulty scales smoothly from 0 at start to 1 around 5500px
    const diff = clamp((this.frontierX - 300) / 5200, 0, 1);

    // Guaranteed reachable horizontal anchor spacing
    const minStep = 205 + diff * 35;
    const maxStep = 265 + diff * 50;
    const dx = minStep + this.rng() * (maxStep - minStep);
    const nextX = this.frontierX + dx;

    // Anchor Y constrained to safe vertical grapple band
    const targetY = 125 + this.rng() * 165;
    const nextY = clamp(this.lastAnchorY * 0.35 + targetY * 0.65, 118, 288);

    const prevX = this.frontierX;
    const anchor = new Anchor(this.nextAnchorId++, nextX, nextY);
    this.anchors.push(anchor);

    // Spawn solvable hazard between prevX and nextX after brief safe intro
    if (nextX > 520 && this.rng() < 0.56 + diff * 0.32) {
      this.#spawnHazardForSpan(prevX, this.lastAnchorY, nextX, nextY, diff);
    }

    this.frontierX = nextX;
    this.lastAnchorY = nextY;
  }

  #spawnHazardForSpan(ax, ay, bx, by, diff) {
    const midX = (ax + bx) * 0.5 + (this.rng() - 0.5) * 28;
    const roll = this.rng();

    // Ensure hazard clears the anchor points so players always have a clean attach & swing lane
    if (diff > 0.32 && roll < 0.28) {
      // Closing vertical gate with generous safe swing height
      const gapY = clamp((ay + by) * 0.5 + 115 + (this.rng() - 0.5) * 35, 220, 420);
      this.hazards.push(
        new Hazard({
          id: this.nextHazardId++,
          kind: 'gate',
          x: midX,
          y: gapY,
          gap: Math.max(134, 178 - diff * 36),
          phase: this.rng() * Math.PI * 2,
          speed: 1.8 + diff * 1.4
        })
      );
      return;
    }

    if (diff > 0.14 && roll < 0.62) {
      // Spinning sawblade placed either high above swing trough or low below launch lane
      const lowLane = this.rng() < 0.55;
      const y = lowLane ? 455 + this.rng() * 80 : 120 + this.rng() * 65;
      this.hazards.push(
        new Hazard({
          id: this.nextHazardId++,
          kind: 'blade',
          x: midX,
          y,
          radius: 20 + diff * 7,
          phase: this.rng() * Math.PI * 2,
          speed: 1.9 + diff * 1.5,
          orbitAmp: diff > 0.45 ? 18 + this.rng() * 20 : 0
        })
      );
      return;
    }

    // Neon laser wall: anchored either to ceiling or floor, leaving wide passable arc
    const fromBottom = this.rng() < 0.65;
    const height = 105 + diff * 55;
    const y = fromBottom ? 612 - height * 0.5 : 22 + height * 0.5;
    this.hazards.push(
      new Hazard({
        id: this.nextHazardId++,
        kind: 'laser',
        x: midX,
        y,
        height,
        angle: (this.rng() - 0.5) * 0.18
      })
    );
  }
}
