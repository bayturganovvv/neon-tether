/**
 * @fileoverview Fixed-timestep accumulator loop with interpolated rendering.
 */

import { PHYSICS } from './config.js';

/**
 * Create a fixed-timestep game loop controller.
 * @param {(fixedDt: number) => void} stepFn
 * @param {(alpha: number, nowMs: number) => void} renderFn
 */
export function createGameLoop(stepFn, renderFn) {
  let rafId = 0;
  let running = false;
  let lastMs = 0;
  let accumulator = 0;
  let timeScale = 1;

  function tick(nowMs) {
    if (!running) return;
    rafId = requestAnimationFrame(tick);

    const rawDt = Math.min(PHYSICS.maxFrameDt, Math.max(0, (nowMs - lastMs) / 1000));
    lastMs = nowMs;
    accumulator += rawDt * timeScale;

    let guard = 0;
    while (accumulator >= PHYSICS.fixedDt && guard < 12) {
      stepFn(PHYSICS.fixedDt);
      accumulator -= PHYSICS.fixedDt;
      guard++;
    }
    if (guard >= 12) accumulator = 0;

    const alpha = accumulator / PHYSICS.fixedDt;
    renderFn(alpha, nowMs);
  }

  return {
    start() {
      if (running) return;
      running = true;
      lastMs = performance.now();
      accumulator = 0;
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    },
    setTimeScale(s) {
      timeScale = Math.max(0, s);
    },
    resetTiming() {
      lastMs = performance.now();
      accumulator = 0;
    }
  };
}
