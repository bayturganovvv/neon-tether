/**
 * @fileoverview Core tuning constants and shared Neon family design tokens.
 */

export const COLORS = Object.freeze({
  bg: '#07070D',
  bgDeep: '#04040A',
  ink: '#EEF0FF',
  dim: '#8E92B8',
  cyan: '#19F2FF',
  magenta: '#FF2E93',
  lime: '#8CFF3B',
  amber: '#FFC53B',
  danger: '#FF3B4E',
  void: '#FF1F5A'
});

/** Logical world height used by simulation; canvas maps this cleanly to viewport aspect. */
export const WORLD_HEIGHT = 640;

export const PHYSICS = Object.freeze({
  fixedDt: 1 / 120,
  maxFrameDt: 0.05,
  gravity: 960,
  launchVx: 315,
  launchVy: -155,
  swingAssist: 210,
  ropeDamping: 0.999,
  maxSpeed: 760,
  minRopeLen: 68,
  maxAnchorRange: 345,
  playerRadius: 11,
  perfectBoost: 1.18,
  perfectAngleMinDeg: -12,
  perfectAngleMaxDeg: 58,
  nearMissMargin: 12,
  slowMoDuration: 0.15,
  slowMoScale: 0.38,
  deathHitStop: 0.11,
  voidY: WORLD_HEIGHT - 28,
  ceilingY: 22
});

export const SCORING = Object.freeze({
  pxPerMeter: 28,
  perfectBase: 25,
  nearMissBonus: 40
});

export const STORAGE_KEY = 'nt_save_v1';
export const LANG_KEY = 'games_lang';
export const HUB_URL = 'https://bayturganovvv.github.io/games/';
