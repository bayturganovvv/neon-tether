/**
 * @fileoverview Deterministic input-replay ghost system for best-run racing.
 */

import { PHYSICS } from '../core/config.js';
import { Player } from '../entities/Player.js';
import { LevelGenerator } from './LevelGenerator.js';
import { PhysicsSystem } from './PhysicsSystem.js';

/**
 * Records hold-state transitions indexed by fixed simulation tick.
 */
export class GhostRecorder {
  /**
   * @param {number} seed
   */
  constructor(seed) {
    this.seed = seed >>> 0;
    /** @type {[number, 0|1][]} */
    this.inputs = [];
    this.lastHeld = false;
  }

  /**
   * Record input change at current simulation tick.
   * @param {number} tick
   * @param {boolean} held
   */
  record(tick, held) {
    const h = held ? 1 : 0;
    if (h !== (this.lastHeld ? 1 : 0)) {
      this.inputs.push([tick, h]);
      this.lastHeld = held;
    }
  }

  /**
   * Export compact JSON-serializable replay payload.
   * @returns {{ seed: number, inputs: [number, 0|1][] }}
   */
  export() {
    return { seed: this.seed, inputs: this.inputs.slice(0, 6000) };
  }
}

/**
 * Replays saved inputs deterministically using its own headless physics & generator.
 */
export class GhostReplayer {
  /**
   * @param {{ seed: number, inputs: [number, 0|1][] } | null} replayData
   */
  constructor(replayData) {
    this.active = !!(replayData && Array.isArray(replayData.inputs));
    if (!this.active) return;

    this.inputs = replayData.inputs;
    this.cursor = 0;
    this.held = false;
    this.player = new Player(120, 270);
    this.generator = new LevelGenerator(replayData.seed);
    this.physics = new PhysicsSystem();
    this.finished = false;
  }

  /**
   * Advance ghost simulation by one fixed timestep at tick index.
   * @param {number} tick
   */
  stepTick(tick) {
    if (!this.active || this.finished) return;

    this.generator.generateUpTo(this.player.x + 1100);

    while (this.cursor < this.inputs.length && this.inputs[this.cursor][0] <= tick) {
      const nextHeld = this.inputs[this.cursor][1] === 1;
      this.cursor++;
      if (nextHeld !== this.held) {
        this.held = nextHeld;
        if (this.held) {
          const target = this.physics.findBestAnchor(this.player, this.generator.anchors);
          if (target) this.physics.attach(this.player, target.anchor, target.dist);
        } else {
          this.physics.release(this.player);
        }
      }
    }

    if (this.held && !this.player.anchor) {
      const target = this.physics.findBestAnchor(this.player, this.generator.anchors);
      if (target) this.physics.attach(this.player, target.anchor, target.dist);
    }

    this.physics.step(this.player, PHYSICS.fixedDt);
    this.generator.pruneBefore(this.player.x - 520);

    if (this.player.y >= PHYSICS.voidY || this.player.y <= PHYSICS.ceilingY) {
      this.finished = true;
    }
  }
}
