/**
 * @fileoverview Multi-language (uz/ru/en) UI controller: menus, animated score counters,
 * skin drawer, daily challenge banner, stats, and "More Games" marketplace link.
 */

import { HUB_URL } from '../core/config.js';
import { SKINS } from '../systems/SkinSystem.js';
import { getDateKey } from '../utils/rng.js';
import { shareScoreCard } from './ShareCard.js';

const DICT = {
  uz: {
    tagline: 'Bitta bosish. Tortishish kuchi. Sof tezlik.',
    hint: 'Ushlab turing — neon arqon otiladi. Qo\'yib yuboring — uchib ketasiz!',
    play: 'O\'ynash',
    daily: 'Kunlik Sinov',
    dailySub: 'Bugungi rekord: {best} · Seriya: {streak} kun',
    skins: 'Tether Ranglari',
    moreGames: 'Barcha o\'yinlar',
    best: 'Rekord',
    dist: 'Masofa',
    combo: 'Kombo',
    runs: 'O\'yinlar',
    perfects: 'Perfect',
    paused: 'Pauza',
    resume: 'Davom etish',
    restart: 'Qayta urinish',
    menu: 'Menyu',
    gameOver: 'O\'yin tugadi',
    newBest: 'Yangi rekord!',
    share: 'Natijani ulashish',
    sharedOk: 'Natija karta yuborildi ✓',
    sharedDl: 'Natija rasmi yuklandi ✓',
    perfectTxt: 'PERFECT +{pts}',
    nearMissTxt: 'NEAR MISS +{pts}',
    ghostOn: 'Ghost yoqilgan',
    close: 'Yopish',
    unlocked: 'Ochildi',
    locked: 'Yopiq'
  },
  ru: {
    tagline: 'Один тап. Сила маятника. Чистая скорость.',
    hint: 'Зажми — захват якоря. Отпусти на взлёте — получишь PERFECT!',
    play: 'Играть',
    daily: 'Челлендж дня',
    dailySub: 'Рекорд дня: {best} · Серия: {streak} дн.',
    skins: 'Скины и шлейф',
    moreGames: 'Все игры',
    best: 'Рекорд',
    dist: 'Дистанция',
    combo: 'Комбо',
    runs: 'Забеги',
    perfects: 'Perfect',
    paused: 'Пауза',
    resume: 'Продолжить',
    restart: 'Ещё раз',
    menu: 'Меню',
    gameOver: 'Игра окончена',
    newBest: 'Новый рекорд!',
    share: 'Поделиться картой',
    sharedOk: 'Карточка отправлена ✓',
    sharedDl: 'Карточка сохранена ✓',
    perfectTxt: 'PERFECT +{pts}',
    nearMissTxt: 'РЯДОМ +{pts}',
    ghostOn: 'Призрак активен',
    close: 'Закрыть',
    unlocked: 'Открыт',
    locked: 'Закрыт'
  },
  en: {
    tagline: 'One touch. Pendulum momentum. Pure velocity.',
    hint: 'Hold to fire neon tether. Release on the upswing for PERFECT!',
    play: 'Play',
    daily: 'Daily Challenge',
    dailySub: 'Today Best: {best} · Streak: {streak}d',
    skins: 'Tether Skins',
    moreGames: 'More Games',
    best: 'Best',
    dist: 'Distance',
    combo: 'Combo',
    runs: 'Runs',
    perfects: 'Perfects',
    paused: 'Paused',
    resume: 'Resume',
    restart: 'Instant Restart',
    menu: 'Menu',
    gameOver: 'Run Ended',
    newBest: 'New Record!',
    share: 'Share Score Card',
    sharedOk: 'Score card shared ✓',
    sharedDl: 'Score card saved ✓',
    perfectTxt: 'PERFECT +{pts}',
    nearMissTxt: 'NEAR MISS +{pts}',
    ghostOn: 'Ghost Replay',
    close: 'Close',
    unlocked: 'Unlocked',
    locked: 'Locked'
  }
};

export class UIManager {
  /**
   * @param {object} deps
   * @param {import('../utils/storage.js').SaveStorage} deps.storage
   * @param {(mode: 'normal'|'daily') => void} deps.onStart
   * @param {() => void} deps.onRestart
   * @param {() => void} deps.onResume
   * @param {() => void} deps.onPause
   * @param {() => void} deps.onMenu
   * @param {() => boolean} deps.onToggleMute
   * @param {(skinId: string) => void} deps.onSelectSkin
   */
  constructor(deps) {
    this.deps = deps;
    this.lang = deps.storage.loadLang();
    this.lastOverInfo = null;
    this.scoreAnimId = 0;

    this.$ = (id) => document.getElementById(id);
    this.#bindEvents();
  }

  /**
   * Translate key with optional template variables.
   * @param {string} key
   * @param {Record<string, string|number>} [vars]
   * @returns {string}
   */
  t(key, vars) {
    let s = (DICT[this.lang] && DICT[this.lang][key]) || DICT.en[key] || key;
    if (vars) {
      s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
    }
    return s;
  }

  #bindEvents() {
    document.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const l = /** @type {'uz'|'ru'|'en'} */ (btn.getAttribute('data-lang'));
        if (!DICT[l]) return;
        this.lang = l;
        this.deps.storage.saveLang(l);
        if (window.I18N) window.I18N.set(l);
        if (this.latestSave) this.refresh(this.latestSave);
      });
    });

    this.$('btnPlay')?.addEventListener('click', () => this.deps.onStart('normal'));
    this.$('btnDaily')?.addEventListener('click', () => this.deps.onStart('daily'));
    this.$('btnRetry')?.addEventListener('click', () => this.deps.onRestart());
    this.$('btnResume')?.addEventListener('click', () => this.deps.onResume());
    this.$('btnPause')?.addEventListener('click', () => this.deps.onPause());
    this.$('btnPauseRestart')?.addEventListener('click', () => this.deps.onRestart());
    this.$('btnToMenu')?.addEventListener('click', () => this.deps.onMenu());
    this.$('btnOverMenu')?.addEventListener('click', () => this.deps.onMenu());
    this.$('btnInstall')?.addEventListener('click', () => this.triggerInstall(false));
    this.$('btnMenuInstallBig')?.addEventListener('click', () => this.triggerInstall(false));
    this.$('btnOverInstallBig')?.addEventListener('click', () => this.triggerInstall(false));
    this.$('btnDlDownload')?.addEventListener('click', () => this.triggerInstall(true));
    this.$('btnDlPlay')?.addEventListener('click', () => this.deps.onStart('normal'));
    window.addEventListener('appinstalled', () => this.refreshDemoGate());

    const muteHandler = () => {
      const muted = this.deps.onToggleMute();
      this.setMutedUI(muted);
    };
    this.$('btnMute')?.addEventListener('click', muteHandler);
    this.$('btnHudMute')?.addEventListener('click', muteHandler);

    this.$('btnSkins')?.addEventListener('click', () => {
      const dlg = /** @type {HTMLDialogElement | null} */ (this.$('skinsDlg'));
      if (dlg && dlg.showModal) dlg.showModal();
    });
    this.$('btnCloseSkins')?.addEventListener('click', () => {
      const dlg = /** @type {HTMLDialogElement | null} */ (this.$('skinsDlg'));
      if (dlg) dlg.close();
    });

    this.$('btnShare')?.addEventListener('click', async () => {
      if (!this.lastOverInfo) return;
      const msg = `Neon Tether: ${this.lastOverInfo.score} pts (${this.lastOverInfo.distance}m)!`;
      const res = await shareScoreCard(this.lastOverInfo, msg);
      this.toast(res === 'shared' ? this.t('sharedOk') : this.t('sharedDl'));
    });

    const inSubHub = /\/games\/tether(?:\/|$)/.test(location.pathname || '');
    const hubHref = inSubHub ? '../../index.html' : HUB_URL;
    [this.$('btnMoreGames'), this.$('btnOverHub'), this.$('btnDlHub')].forEach((a) => {
      if (a) a.setAttribute('href', hubHref);
    });

    if (window.Presence) {
      window.Presence.create({ room: 'tether' }).subscribe((snap) => this.#renderPresence(snap));
    }
  }

  /**
   * Check whether Neon Tether is running installed as standalone PWA.
   * @returns {boolean}
   */
  isStandalone() {
    if (window.DemoGate) {
      return window.DemoGate.isStandalone() || window.DemoGate.isGameInstalled('tether');
    }
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
  }

  /**
   * Check if user can start another run (installed or 1x demo unused).
   * @returns {boolean}
   */
  canPlay() {
    return window.DemoGate ? window.DemoGate.canPlay('tether') : true;
  }

  /**
   * Trigger unified Store install flow modal.
   * @param {boolean} [skipConfirm]
   */
  triggerInstall(skipConfirm = false) {
    if (this.isStandalone()) return;
    if (window.InstallUI) {
      window.InstallUI.start({
        appId: 'tether',
        title: 'Neon Tether',
        skipConfirm: !!skipConfirm,
        onInstalled: () => this.refreshDemoGate()
      });
    }
  }

  /**
   * Refresh 1x demo badge, locked boxes, and download screen UI.
   */
  refreshDemoGate() {
    const standalone = this.isStandalone();
    const canPlay = this.canPlay();
    const T = (k, v) => (window.I18N ? window.I18N.t(k, v) : k);
    if (window.I18N) window.I18N.apply();

    const badge = this.$('menuDemoBadge');
    const menuLock = this.$('menuLockedBox');
    const btnPlay = this.$('btnPlay');
    const btnDaily = this.$('btnDaily');
    const btnMenuInst = this.$('btnMenuInstallBig');
    const btnInst = this.$('btnInstall');

    if (standalone) {
      if (badge) badge.hidden = true;
      if (menuLock) menuLock.hidden = true;
      if (btnPlay) btnPlay.hidden = false;
      if (btnDaily) btnDaily.hidden = false;
      if (btnMenuInst) btnMenuInst.hidden = true;
      if (btnInst) btnInst.hidden = true;
    } else if (canPlay) {
      if (badge) { badge.hidden = false; badge.textContent = T('demo.badgeLeft'); }
      if (menuLock) menuLock.hidden = true;
      if (btnPlay) btnPlay.hidden = false;
      if (btnDaily) btnDaily.hidden = false;
      if (btnMenuInst) btnMenuInst.hidden = true;
      if (btnInst) btnInst.hidden = false;
    } else {
      if (badge) { badge.hidden = false; badge.textContent = T('demo.badgeUsed'); }
      if (menuLock) menuLock.hidden = false;
      if (btnPlay) btnPlay.hidden = true;
      if (btnDaily) btnDaily.hidden = true;
      if (btnMenuInst) btnMenuInst.hidden = false;
      if (btnInst) btnInst.hidden = true;
    }

    const overLock = this.$('overLockedBox');
    const btnRetry = this.$('btnRetry');
    const btnOverInst = this.$('btnOverInstallBig');
    if (standalone || canPlay) {
      if (overLock) overLock.hidden = true;
      if (btnRetry) btnRetry.hidden = false;
      if (btnOverInst) btnOverInst.hidden = true;
    } else {
      if (overLock) overLock.hidden = false;
      if (btnRetry) btnRetry.hidden = true;
      if (btnOverInst) btnOverInst.hidden = false;
    }

    const dlBadge = this.$('dlBadge');
    const dlDesc = this.$('dlDesc');
    const btnDl = this.$('btnDlDownload');
    const btnDlPlay = this.$('btnDlPlay');
    if (dlBadge && dlDesc && btnDl && btnDlPlay) {
      if (standalone) {
        dlBadge.textContent = T('dl.installedBadge');
        dlBadge.className = 'inline-block px-3 py-1 rounded-full text-xs font-extrabold border border-emerald-400/50 bg-emerald-500/20 text-emerald-300 mb-2';
        dlDesc.textContent = T('dl.installedDesc');
        btnDl.hidden = true;
        btnDlPlay.hidden = false;
      } else {
        dlBadge.textContent = T('dl.badge');
        dlBadge.className = 'inline-block px-3 py-1 rounded-full text-xs font-extrabold border border-sky-400/40 bg-sky-500/15 text-sky-200 mb-2';
        dlDesc.textContent = T('dl.readyDesc');
        btnDl.hidden = false;
        btnDlPlay.hidden = true;
      }
    }
  }

  #renderPresence(snap) {
    this.lastSnap = snap;
    const T = (k, v) => (window.I18N ? window.I18N.t(k, v) : k);
    document.querySelectorAll('[data-online-pill]').forEach((pill) => {
      const txt = pill.querySelector('[data-online-text]');
      pill.classList.toggle('is-offline', !snap.online);
      if (txt) {
        txt.textContent = snap.online
          ? T('presence.inGame', { n: snap.roomCount, total: snap.total })
          : T('presence.offline');
      }
    });
  }

  /**
   * @param {boolean} muted
   */
  setMutedUI(muted) {
    document.body.classList.toggle('is-muted', muted);
  }

  /**
   * Switch active screen overlay.
   * @param {'menu'|'playing'|'paused'|'gameover'|'download'} mode
   */
  setScreen(mode) {
    this.$('menuScreen')?.classList.toggle('show', mode === 'menu');
    this.$('pauseScreen')?.classList.toggle('show', mode === 'paused');
    this.$('overScreen')?.classList.toggle('show', mode === 'gameover');
    this.$('downloadScreen')?.classList.toggle('show', mode === 'download');
    const hud = this.$('hudBar');
    if (hud) hud.hidden = mode !== 'playing';
  }

  /**
   * Update live HUD counters.
   * @param {number} score
   * @param {number} meters
   * @param {number} combo
   * @param {boolean} isDaily
   * @param {boolean} hasGhost
   */
  updateHud(score, meters, combo, isDaily, hasGhost) {
    const sEl = this.$('hudScore');
    const mEl = this.$('hudMeters');
    const cEl = this.$('hudCombo');
    const dEl = this.$('hudModeTag');
    if (sEl) sEl.textContent = String(score);
    if (mEl) mEl.textContent = `${meters}m`;
    if (cEl) {
      cEl.textContent = `x${Math.max(1, combo)}`;
      cEl.classList.toggle('hot', combo >= 2);
    }
    if (dEl) {
      dEl.textContent = isDaily ? this.t('daily') : (hasGhost ? this.t('ghostOn') : '');
      dEl.hidden = !isDaily && !hasGhost;
    }
  }

  /**
   * Refresh translated labels, stats, daily challenge streak, and skin drawer.
   * @param {any} save
   */
  refresh(save) {
    this.latestSave = save;
    document.documentElement.lang = this.lang;
    document.querySelectorAll('[data-lang]').forEach((b) => {
      b.classList.toggle('on', b.getAttribute('data-lang') === this.lang);
    });
    document.querySelectorAll('[data-t]').forEach((node) => {
      const k = node.getAttribute('data-t');
      if (k) node.textContent = this.t(k);
    });

    const today = getDateKey();
    const todayBest = save.dailyDate === today ? save.dailyBest : 0;
    const dailySub = this.$('dailySubTxt');
    if (dailySub) dailySub.textContent = this.t('dailySub', { best: todayBest, streak: save.dailyStreak || 0 });

    if (this.$('statBest')) this.$('statBest').textContent = String(save.bestScore || 0);
    if (this.$('statDist')) this.$('statDist').textContent = `${save.totalDistance || 0}m`;
    if (this.$('statRuns')) this.$('statRuns').textContent = String(save.runs || 0);
    if (this.$('statPerf')) this.$('statPerf').textContent = String(save.perfectReleases || 0);

    this.#renderSkins(save);
    this.refreshDemoGate();
    if (this.lastSnap) this.#renderPresence(this.lastSnap);
  }

  #renderSkins(save) {
    const list = this.$('skinsGrid');
    if (!list) return;
    const owned = new Set(save.unlockedSkins || ['cyan']);
    list.innerHTML = '';

    for (const skin of SKINS) {
      const isOwned = owned.has(skin.id);
      const isSelected = save.selectedSkin === skin.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `skin-card${isSelected ? ' selected' : ''}${isOwned ? '' : ' locked'}`;
      btn.disabled = !isOwned;
      btn.innerHTML = `
        <span class="skin-swatch" style="background:${skin.rainbow ? 'linear-gradient(90deg,#19F2FF,#FF2E93,#FFC53B,#8CFF3B)' : skin.core};box-shadow:0 0 14px ${skin.glow}"></span>
        <span class="skin-meta">
          <b>${skin.name}</b>
          <small>${isOwned ? this.t('unlocked') : skin.unlockHint[this.lang]}</small>
        </span>
      `;
      btn.addEventListener('click', () => {
        if (isOwned) this.deps.onSelectSkin(skin.id);
      });
      list.appendChild(btn);
    }
  }

  /**
   * Populate and animate game-over screen.
   * @param {object} info
   * @param {number} info.score
   * @param {number} info.distance
   * @param {number} info.best
   * @param {number} info.combo
   * @param {boolean} info.isNewBest
   * @param {boolean} info.isDaily
   * @param {string} info.dateKey
   */
  showGameOver(info) {
    this.lastOverInfo = info;
    if (this.scoreAnimId) cancelAnimationFrame(this.scoreAnimId);

    const kicker = this.$('overKicker');
    if (kicker) {
      kicker.textContent = info.isNewBest ? this.t('newBest') : this.t('gameOver');
      kicker.classList.toggle('new-best', info.isNewBest);
    }
    if (this.$('overDist')) this.$('overDist').textContent = `${info.distance}m`;
    if (this.$('overBest')) this.$('overBest').textContent = String(info.best);
    if (this.$('overCombo')) this.$('overCombo').textContent = `x${Math.max(1, info.combo)}`;

    this.refreshDemoGate();
    this.setScreen('gameover');

    const scoreEl = this.$('overScore');
    if (!scoreEl) return;
    const t0 = performance.now();
    const dur = 360;
    const target = info.score;
    const anim = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      scoreEl.textContent = String(Math.round(target * eased));
      if (k < 1) this.scoreAnimId = requestAnimationFrame(anim);
    };
    this.scoreAnimId = requestAnimationFrame(anim);
  }

  /**
   * Display brief toast message.
   * @param {string} text
   */
  toast(text) {
    const el = this.$('toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }
}
