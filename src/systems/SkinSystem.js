/**
 * @fileoverview Milestone-unlockable tether skins and player trail styles.
 */

/**
 * @typedef {object} TetherSkin
 * @property {string} id
 * @property {string} name
 * @property {string} core
 * @property {string} glow
 * @property {boolean} [rainbow]
 * @property {{ uz: string, ru: string, en: string }} unlockHint
 * @property {(save: any) => boolean} check
 */

/** @type {TetherSkin[]} */
export const SKINS = [
  {
    id: 'cyan',
    name: 'Cyan Pulse',
    core: '#19F2FF',
    glow: 'rgba(25, 242, 255, 0.55)',
    unlockHint: { uz: 'Boshlang\'ich', ru: 'Стартовый', en: 'Starter' },
    check: () => true
  },
  {
    id: 'magenta',
    name: 'Magenta Surge',
    core: '#FF2E93',
    glow: 'rgba(255, 46, 147, 0.55)',
    unlockHint: { uz: '200+ ball to\'plang', ru: 'Набери 200+ очков', en: 'Reach 200+ score' },
    check: (s) => s.bestScore >= 200
  },
  {
    id: 'gold',
    name: 'Solar Gold',
    core: '#FFC53B',
    glow: 'rgba(255, 197, 59, 0.55)',
    unlockHint: { uz: '10 ta Perfect qo\'yib yuborish', ru: '10 идеальных отпусканий', en: '10 Perfect Releases' },
    check: (s) => s.perfectReleases >= 10 || s.maxCombo >= 4
  },
  {
    id: 'plasma',
    name: 'Plasma Violet',
    core: '#B366FF',
    glow: 'rgba(179, 102, 255, 0.58)',
    unlockHint: { uz: 'Jami 1,000m masofa', ru: 'Всего 1,000м дистанции', en: '1,000m total distance' },
    check: (s) => s.totalDistance >= 1000
  },
  {
    id: 'rainbow',
    name: 'Prism Hyper',
    core: '#8CFF3B',
    glow: 'rgba(140, 255, 59, 0.6)',
    rainbow: true,
    unlockHint: { uz: 'Kunlik chalenda 2+ kun yoki 500+ ball', ru: '2+ дня челленджа или 500+ очков', en: '2+ daily streak or 500+ score' },
    check: (s) => s.dailyStreak >= 2 || s.bestScore >= 500
  }
];

export class SkinSystem {
  /**
   * Evaluate milestone conditions and return newly unlocked skin IDs.
   * @param {any} saveData
   * @returns {string[]}
   */
  evaluateUnlocks(saveData) {
    const owned = new Set(saveData.unlockedSkins || ['cyan']);
    const newlyUnlocked = [];
    for (const skin of SKINS) {
      if (!owned.has(skin.id) && skin.check(saveData)) {
        owned.add(skin.id);
        newlyUnlocked.push(skin.id);
      }
    }
    saveData.unlockedSkins = [...owned];
    return newlyUnlocked;
  }

  /**
   * Resolve active skin descriptor.
   * @param {string} id
   * @returns {TetherSkin}
   */
  getSkin(id) {
    return SKINS.find((s) => s.id === id) || SKINS[0];
  }
}
