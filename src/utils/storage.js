/**
 * @fileoverview Versioned localStorage persistence with safe try/catch fallbacks.
 */

import { LANG_KEY, STORAGE_KEY } from '../core/config.js';

const DEFAULT_SAVE = Object.freeze({
  version: 1,
  bestScore: 0,
  bestDistance: 0,
  totalDistance: 0,
  perfectReleases: 0,
  nearMisses: 0,
  maxCombo: 0,
  runs: 0,
  dailyDate: '',
  dailyBest: 0,
  dailyStreak: 0,
  dailyRuns: 0,
  lastDailyPlayed: '',
  selectedSkin: 'cyan',
  unlockedSkins: ['cyan'],
  muted: false,
  bestGhost: null,
  dailyGhost: null
});

/**
 * Clone default save state.
 * @returns {typeof DEFAULT_SAVE & { unlockedSkins: string[], bestGhost: any, dailyGhost: any }}
 */
export function createEmptySave() {
  return {
    ...DEFAULT_SAVE,
    unlockedSkins: ['cyan']
  };
}

/**
 * Safe storage manager supporting injection of custom backing store for unit tests.
 */
export class SaveStorage {
  /**
   * @param {Storage | null} [backing]
   */
  constructor(backing) {
    if (backing !== undefined) {
      this.store = backing;
    } else {
      try {
        this.store = typeof window !== 'undefined' ? window.localStorage : null;
      } catch {
        this.store = null;
      }
    }
  }

  /**
   * Load and validate save data.
   * @returns {ReturnType<typeof createEmptySave>}
   */
  load() {
    const base = createEmptySave();
    if (!this.store) return base;
    try {
      const raw = this.store.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      return {
        ...base,
        ...parsed,
        version: 1,
        unlockedSkins: Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length
          ? [...new Set(['cyan', ...parsed.unlockedSkins])]
          : ['cyan']
      };
    } catch {
      return base;
    }
  }

  /**
   * Persist save data safely.
   * @param {ReturnType<typeof createEmptySave>} data
   */
  save(data) {
    if (!this.store) return;
    try {
      this.store.setItem(STORAGE_KEY, JSON.stringify(data));
      this.store.setItem('nt_best', String(data.bestScore || 0));
    } catch {
      /* ignore quota or private mode failures */
    }
  }

  /**
   * Read language code synced across the Games marketplace.
   * @returns {'uz'|'ru'|'en'}
   */
  loadLang() {
    const valid = ['uz', 'ru', 'en'];
    try {
      const saved = this.store ? this.store.getItem(LANG_KEY) : null;
      if (valid.includes(saved)) return /** @type {'uz'|'ru'|'en'} */ (saved);
    } catch {
      /* ignore */
    }
    try {
      const nav = (typeof navigator !== 'undefined' ? navigator.language : 'en') || 'en';
      if (nav.startsWith('uz')) return 'uz';
      if (nav.startsWith('ru')) return 'ru';
    } catch {
      /* ignore */
    }
    return 'en';
  }

  /**
   * Save active language code.
   * @param {'uz'|'ru'|'en'} lang
   */
  saveLang(lang) {
    if (!this.store) return;
    try {
      this.store.setItem(LANG_KEY, lang);
    } catch {
      /* ignore */
    }
  }
}
