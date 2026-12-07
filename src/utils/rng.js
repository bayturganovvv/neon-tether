/**
 * @fileoverview Deterministic seeded PRNG (mulberry32) and daily challenge seed helpers.
 */

/**
 * Create a deterministic PRNG returning floats in [0, 1).
 * @param {number} seed
 * @returns {() => number}
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Hash a string into an unsigned 32-bit seed.
 * @param {string} str
 * @returns {number}
 */
export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Return today's date key (YYYY-MM-DD) in local time.
 * @param {Date} [date]
 * @returns {string}
 */
export function getDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Compute yesterday's date key (YYYY-MM-DD).
 * @param {Date} [date]
 * @returns {string}
 */
export function getPrevDateKey(date = new Date()) {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getDateKey(prev);
}

/**
 * Return shared deterministic Daily Challenge seed for a date key.
 * @param {string} [dateKey]
 * @returns {number}
 */
export function getDailySeed(dateKey = getDateKey()) {
  return hashString(`neon-tether-daily:${dateKey}`);
}
