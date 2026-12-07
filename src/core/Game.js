/**
 * @fileoverview Core Neon Tether game controller orchestrating state, physics,
 * input, juice (hit-stop, slow-mo, shake, haptics), ghost replay, and retention.
 */

import { AudioEngine } from '../audio/AudioEngine.js';
import { COLORS, PHYSICS, SCORING } from './config.js';
import { createGameLoop } from './loop.js';
import { Player } from '../entities/Player.js';
import { CollisionSystem } from '../systems/CollisionSystem.js';
import { GhostRecorder, GhostReplayer } from '../systems/GhostSystem.js';
import { LevelGenerator } from '../systems/LevelGenerator.js';
import { ParticleSystem } from '../systems/ParticleSystem.js';
import { PhysicsSystem } from '../systems/PhysicsSystem.js';
import { SkinSystem } from '../systems/SkinSystem.js';
import { Renderer } from '../ui/Renderer.js';
import { UIManager } from '../ui/UIManager.js';
import { getDailySeed, getDateKey, getPrevDateKey } from '../utils/rng.js';
import { SaveStorage } from '../utils/storage.js';
import { clamp } from '../utils/math.js';

export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.storage = new SaveStorage();
    this.saveData = this.storage.load();

    this.physics = new PhysicsSystem();
    this.collisions = new CollisionSystem();
    this.particles = new ParticleSystem();
    this.skins = new SkinSystem();
    this.audio = new AudioEngine(this.saveData.muted);
    this.renderer = new Renderer(canvas);

    this.mode = /** @type {'normal'|'daily'} */ ('normal');
    this.state = /** @type {'menu'|'playing'|'paused'|'dying'|'gameover'} */ ('menu');
    this.held = false;
    this.simTick = 0;
    this.simTime = 0;
    this.score = 0;
    this.bonusScore = 0;
    this.distance = 0;
    this.combo = 0;
    this.maxComboRun = 0;
    this.perfectRunCount = 0;
    this.shake = 0;
    this.slowMoTimer = 0;
    this.hitStopTimer = 0;
    this.pulseFlash = 0;
    this.seed = 1;

    this.player = new Player(120, 270);
    this.level = new LevelGenerator(1);
    /** @type {GhostRecorder | null} */
    this.ghostRecorder = null;
    /** @type {GhostReplayer | null} */
    this.ghostReplayer = null;
    this.targetAnchor = null;

    this.ui = new UIManager({
      storage: this.storage,
      onStart: (mode) => this.startRun(mode, false),
      onRestart: () => this.startRun(this.mode, true),
      onResume: () => this.resume(),
      onPause: () => this.pause(),
      onMenu: () => this.goMenu(),
      onToggleMute: () => this.toggleMute(),
      onSelectSkin: (skinId) => this.selectSkin(skinId)
    });

    this.loop = createGameLoop(
      (dt) => this.#step(dt),
      (alpha, nowMs) => this.#render(alpha, nowMs)
    );

    this.#bindInput();
    this.renderer.resize();
    this.ui.setMutedUI(this.saveData.muted);
    this.ui.refresh(this.saveData);
    this.goMenu();

    if (typeof window !== 'undefined') {
      if (window.DemoGate) {
        window.DemoGate.syncDemoUsed('tether').then((used) => {
          if (used) this.ui.refreshDemoGate();
        });
      }
      const wantDownload = /[?&](download|autoinstall)=1/.test(location.search);
      if (wantDownload || (!this.ui.isStandalone() && !this.ui.canPlay())) {
        this.ui.setScreen('download');
      }
    }
    this.loop.start();
  }

  /**
   * Start or instantly restart a run (<1ms reset, zero loading).
   * @param {'normal'|'daily'} mode
   * @param {boolean} [reuseSeed]
   */
  startRun(mode, reuseSeed = false) {
    if (!this.ui.canPlay()) {
      this.ui.refreshDemoGate();
      this.ui.triggerInstall(false);
      return;
    }
    if (typeof window !== 'undefined' && window.DemoGate) {
      window.DemoGate.consumeDemo('tether');
    }
    this.audio.unlock();
    this.mode = mode;
    const today = getDateKey();

    if (mode === 'daily') {
      this.seed = getDailySeed(today);
    } else if (!reuseSeed || !this.seed) {
      this.seed = ((Date.now() ^ (this.saveData.runs * 2654435761) ^ 0x9E3779B9) >>> 0) || 1337;
    }

    this.simTick = 0;
    this.simTime = 0;
    this.score = 0;
    this.bonusScore = 0;
    this.distance = 0;
    this.combo = 0;
    this.maxComboRun = 0;
    this.perfectRunCount = 0;
    this.held = false;
    this.shake = 0;
    this.slowMoTimer = 0;
    this.hitStopTimer = 0;
    this.pulseFlash = 0;
    this.loop.setTimeScale(1);

    this.player = new Player(120, 270);
    this.level = new LevelGenerator(this.seed);
    this.level.generateUpTo(1200);
    this.particles.clear();
    this.renderer.resetCamera(this.player.x);

    this.ghostRecorder = new GhostRecorder(this.seed);
    const savedGhost = mode === 'daily'
      ? (this.saveData.dailyDate === today ? this.saveData.dailyGhost : null)
      : ((this.saveData.bestGhost && this.saveData.bestGhost.seed === this.seed) ? this.saveData.bestGhost : this.sessionBestGhost);
    this.ghostReplayer = new GhostReplayer(savedGhost && savedGhost.seed === this.seed ? savedGhost : null);

    this.targetAnchor = this.physics.findBestAnchor(this.player, this.level.anchors)?.anchor || null;
    this.state = 'playing';
    this.ui.setScreen('playing');
    this.ui.updateHud(0, 0, 0, mode === 'daily', !!(this.ghostReplayer && this.ghostReplayer.active));
  }

  goMenu() {
    this.state = 'menu';
    this.held = false;
    this.audio.updateContinuous(false, 0, 0);
    this.player = new Player(120, 270);
    this.level = new LevelGenerator(getDailySeed());
    this.level.generateUpTo(1100);
    this.renderer.resetCamera(this.player.x);
    this.ui.refresh(this.saveData);
    this.ui.setScreen('menu');
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.held = false;
    this.audio.suspend();
    this.ui.setScreen('paused');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.loop.resetTiming();
    this.audio.resume();
    this.ui.setScreen('playing');
  }

  toggleMute() {
    const next = !this.saveData.muted;
    this.saveData.muted = next;
    this.audio.setMuted(next);
    this.storage.save(this.saveData);
    return next;
  }

  selectSkin(skinId) {
    if (!(this.saveData.unlockedSkins || []).includes(skinId)) return;
    this.saveData.selectedSkin = skinId;
    this.storage.save(this.saveData);
    this.ui.refresh(this.saveData);
  }

  #setInputHeld(nextHeld) {
    if (this.state !== 'playing') return;
    if (nextHeld === this.held) return;
    this.held = nextHeld;
    this.audio.unlock();

    if (this.ghostRecorder) this.ghostRecorder.record(this.simTick, nextHeld);

    if (nextHeld) {
      const target = this.physics.findBestAnchor(this.player, this.level.anchors);
      if (target) {
        this.physics.attach(this.player, target.anchor, target.dist);
        this.audio.playGrapple();
        const skin = this.skins.getSkin(this.saveData.selectedSkin);
        this.particles.burst(target.anchor.x, target.anchor.y, skin.core, 10, 180);
      }
    } else {
      const rel = this.physics.release(this.player);
      if (rel.wasAttached && rel.perfect) {
        this.combo += 1;
        this.perfectRunCount += 1;
        this.maxComboRun = Math.max(this.maxComboRun, this.combo);
        const pts = SCORING.perfectBase * this.combo;
        this.bonusScore += pts;
        this.shake = Math.max(this.shake, 5);
        this.audio.playPerfectRelease(this.combo);
        this.particles.burst(this.player.x, this.player.y, COLORS.lime, 22, 310);
        this.particles.callout(this.player.x, this.player.y - 24, this.ui.t('perfectTxt', { pts }), COLORS.lime);
        if (navigator.vibrate) try { navigator.vibrate(14); } catch {}
      } else if (rel.wasAttached) {
        this.combo = 0;
      }
    }
  }

  #step(dt) {
    if (this.state === 'menu') {
      this.simTime += dt;
      this.level.hazards.forEach((h) => h.update(dt, this.simTime));
      return;
    }
    if (this.state === 'paused' || this.state === 'gameover') return;

    this.pulseFlash = Math.max(0, this.pulseFlash - dt * 3.8);
    this.shake = Math.max(0, this.shake - dt * 32);

    if (this.state === 'dying') {
      this.hitStopTimer -= dt;
      this.particles.update(dt);
      if (this.hitStopTimer <= 0) {
        this.#finishGameOver();
      }
      return;
    }

    // Near-miss slow motion timer
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= dt / Math.max(0.1, PHYSICS.slowMoScale);
      if (this.slowMoTimer <= 0) {
        this.slowMoTimer = 0;
        this.loop.setTimeScale(1);
      }
    }

    this.simTick += 1;
    this.simTime += dt;

    this.level.generateUpTo(this.player.x + 1100);
    this.level.hazards.forEach((h) => h.update(dt, this.simTime));

    this.physics.step(this.player, dt);
    if (this.ghostReplayer) this.ghostReplayer.stepTick(this.simTick);

    // Maintain target lock indicator when unattached
    if (!this.player.anchor) {
      this.targetAnchor = this.physics.findBestAnchor(this.player, this.level.anchors)?.anchor || null;
      // If user is still holding finger down while passing within range of a new anchor, auto-snap!
      if (this.held && this.targetAnchor) {
        const d = Math.hypot(this.targetAnchor.x - this.player.x, this.targetAnchor.y - this.player.y);
        this.physics.attach(this.player, this.targetAnchor, d);
        this.audio.playGrapple();
      }
    } else {
      this.targetAnchor = this.player.anchor;
    }

    const col = this.collisions.evaluate(this.player, this.level.hazards);
    if (col.nearMisses.length) {
      for (const h of col.nearMisses) {
        this.bonusScore += SCORING.nearMissBonus;
        this.saveData.nearMisses = (this.saveData.nearMisses || 0) + 1;
        this.particles.burst(this.player.x, this.player.y, COLORS.cyan, 14, 240);
        this.particles.callout(this.player.x, this.player.y - 34, this.ui.t('nearMissTxt', { pts: SCORING.nearMissBonus }), COLORS.cyan);
      }
      this.slowMoTimer = PHYSICS.slowMoDuration;
      this.loop.setTimeScale(PHYSICS.slowMoScale);
      this.pulseFlash = 1;
      this.audio.playNearMiss();
    }

    if (col.killed) {
      this.#triggerDeath();
      return;
    }

    this.distance = Math.max(0, Math.floor((this.player.x - 120) / SCORING.pxPerMeter));
    this.score = this.distance + this.bonusScore;
    this.particles.update(dt);
    this.level.pruneBefore(this.player.x - 520);

    const speedRatio = clamp(Math.hypot(this.player.vx, this.player.vy) / PHYSICS.maxSpeed, 0, 1);
    this.audio.updateContinuous(!!this.player.anchor, this.player.tetherTension, speedRatio);
    this.ui.updateHud(
      this.score,
      this.distance,
      this.combo,
      this.mode === 'daily',
      !!(this.ghostReplayer && this.ghostReplayer.active && !this.ghostReplayer.finished)
    );
  }

  #triggerDeath() {
    this.state = 'dying';
    this.player.alive = false;
    this.held = false;
    this.loop.setTimeScale(1);
    this.hitStopTimer = PHYSICS.deathHitStop;
    this.shake = 18;
    this.pulseFlash = 0.85;
    this.audio.updateContinuous(false, 0, 0);
    this.audio.playDeath();
    this.particles.burst(this.player.x, this.player.y, COLORS.magenta, 34, 380);
    if (navigator.vibrate) try { navigator.vibrate([40, 35, 70]); } catch {}
  }

  #finishGameOver() {
    this.state = 'gameover';
    const today = getDateKey();
    const yesterday = getPrevDateKey();
    const s = this.saveData;

    s.runs += 1;
    s.totalDistance += this.distance;
    s.perfectReleases += this.perfectRunCount;
    s.maxCombo = Math.max(s.maxCombo || 0, this.maxComboRun);

    let isNewBest = false;
    if (this.ghostRecorder && (!this.sessionBestGhost || this.sessionBestGhost.seed !== this.seed || this.score > (this.sessionBestScore || 0))) {
      this.sessionBestGhost = this.ghostRecorder.export();
      this.sessionBestScore = this.score;
    }
    if (this.score > s.bestScore) {
      s.bestScore = this.score;
      s.bestDistance = Math.max(s.bestDistance || 0, this.distance);
      isNewBest = true;
      if (this.ghostRecorder) s.bestGhost = this.ghostRecorder.export();
    }

    if (this.mode === 'daily') {
      if (s.dailyDate !== today) {
        s.dailyStreak = s.lastDailyPlayed === yesterday ? (s.dailyStreak || 0) + 1 : 1;
        s.dailyDate = today;
        s.dailyBest = this.score;
        s.dailyGhost = this.ghostRecorder ? this.ghostRecorder.export() : null;
      } else if (this.score > s.dailyBest) {
        s.dailyBest = this.score;
        s.dailyGhost = this.ghostRecorder ? this.ghostRecorder.export() : null;
        isNewBest = true;
      }
      s.lastDailyPlayed = today;
      s.dailyRuns = (s.dailyRuns || 0) + 1;
    }

    this.skins.evaluateUnlocks(s);
    this.storage.save(s);
    this.ui.refresh(s);
    this.ui.showGameOver({
      score: this.score,
      distance: this.distance,
      best: this.mode === 'daily' ? s.dailyBest : s.bestScore,
      combo: this.maxComboRun,
      isNewBest,
      isDaily: this.mode === 'daily',
      dateKey: today
    });
  }

  #render(alpha, nowMs) {
    const skin = this.skins.getSkin(this.saveData.selectedSkin);
    this.renderer.render({
      player: this.player,
      anchors: this.level.anchors,
      hazards: this.level.hazards,
      particles: this.particles,
      ghost: this.ghostReplayer,
      targetAnchor: this.targetAnchor,
      skin,
      alpha,
      nowMs,
      shake: this.shake,
      pulseFlash: this.pulseFlash,
      inMenu: this.state === 'menu'
    });
  }

  #bindInput() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      this.#setInputHeld(true);
    }, { passive: false });

    const release = () => this.#setInputHeld(false);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (this.state === 'playing') {
          e.preventDefault();
          if (!e.repeat) this.#setInputHeld(true);
        } else if (this.state === 'gameover' && !e.repeat) {
          e.preventDefault();
          this.startRun(this.mode);
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.state === 'playing') this.pause();
        else if (this.state === 'paused') this.resume();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        this.#setInputHeld(false);
      }
    });

    window.addEventListener('resize', () => this.renderer.resize());
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => this.renderer.resize());
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.state === 'playing') this.pause();
        else this.audio.suspend();
      }
    });
  }
}
