import test from 'node:test';
import assert from 'node:assert/strict';

import { PHYSICS } from '../src/core/config.js';
import { Player } from '../src/entities/Player.js';
import { Hazard } from '../src/entities/Hazard.js';
import { CollisionSystem } from '../src/systems/CollisionSystem.js';
import { GhostRecorder, GhostReplayer } from '../src/systems/GhostSystem.js';
import { LevelGenerator } from '../src/systems/LevelGenerator.js';
import { PhysicsSystem } from '../src/systems/PhysicsSystem.js';
import { SkinSystem } from '../src/systems/SkinSystem.js';
import { getDailySeed, getDateKey, mulberry32 } from '../src/utils/rng.js';
import { SaveStorage } from '../src/utils/storage.js';

test('mulberry32 is deterministic and daily seed matches date key', () => {
  const a = mulberry32(4242);
  const b = mulberry32(4242);
  for (let i = 0; i < 15; i++) {
    assert.equal(a(), b());
  }
  assert.equal(getDailySeed('2026-12-07'), getDailySeed('2026-12-07'));
  assert.notEqual(getDailySeed('2026-12-07'), getDailySeed('2026-12-08'));
  assert.match(getDateKey(new Date(2026, 11, 7)), /^\d{4}-\d{2}-\d{2}$/);
});

test('LevelGenerator creates reachable anchor chains without impossible gaps', () => {
  const gen = new LevelGenerator(123456);
  gen.generateUpTo(18000);
  assert.ok(gen.anchors.length > 50);

  for (let i = 1; i < gen.anchors.length; i++) {
    const prev = gen.anchors[i - 1];
    const curr = gen.anchors[i];
    const dx = curr.x - prev.x;
    assert.ok(dx >= 200 && dx <= 325, `Anchor spacing out of solvable bounds: ${dx}`);
    assert.ok(curr.y >= 115 && curr.y <= 290, `Anchor Y out of grapple band: ${curr.y}`);
  }
});

test('PhysicsSystem pendulum swing + Perfect Release grants boost', () => {
  const physics = new PhysicsSystem();
  const gen = new LevelGenerator(777);
  const player = new Player(150, 340);
  const anchor = gen.anchors[0]; // at x=240, y=200

  physics.attach(player, anchor, Math.hypot(anchor.x - player.x, anchor.y - player.y));
  assert.equal(player.anchor, anchor);

  // Swing until moving upward and forward inside optimal arc
  let released = null;
  for (let i = 0; i < 120; i++) {
    physics.step(player, PHYSICS.fixedDt);
    const angleDeg = (Math.atan2(-player.vy, player.vx) * 180) / Math.PI;
    if (player.vx > 150 && angleDeg >= 10 && angleDeg <= 45) {
      released = physics.release(player);
      break;
    }
  }
  assert.ok(released && released.wasAttached, 'Should swing into forward-upward arc');
  assert.equal(released.perfect, true, 'Should register Perfect Release in optimal window');
});

test('CollisionSystem triggers ~12px Near Miss before fatal hit', () => {
  const col = new CollisionSystem();
  const player = new Player(500, 300);
  const blade = new Hazard({ id: 9, kind: 'blade', x: 500, y: 300 + player.radius + 22 * 0.85 + 7, radius: 22 });

  const near = col.evaluate(player, [blade]);
  assert.equal(near.killed, false);
  assert.equal(near.nearMisses.length, 1);

  // Second check does not double-count near miss on same hazard
  const again = col.evaluate(player, [blade]);
  assert.equal(again.nearMisses.length, 0);

  // Moving inside collision radius kills player
  player.y = blade.y;
  const hit = col.evaluate(player, [blade]);
  assert.equal(hit.killed, true);
  assert.equal(hit.reason, 'blade');
});

test('GhostRecorder + GhostReplayer replay coordinates deterministically', () => {
  const seed = 98765;
  const physics = new PhysicsSystem();
  const gen = new LevelGenerator(seed);
  const player = new Player(120, 270);
  const recorder = new GhostRecorder(seed);

  for (let tick = 1; tick <= 140; tick++) {
    const wantHold = tick >= 15 && tick <= 55;
    recorder.record(tick, wantHold);
    gen.generateUpTo(player.x + 1100);
    if (tick === 15) {
      const best = physics.findBestAnchor(player, gen.anchors);
      if (best) physics.attach(player, best.anchor, best.dist);
    } else if (tick === 56) {
      physics.release(player);
    }
    physics.step(player, PHYSICS.fixedDt);
    gen.pruneBefore(player.x - 520);
  }

  const replayer = new GhostReplayer(recorder.export());
  for (let tick = 1; tick <= 140; tick++) {
    replayer.stepTick(tick);
  }

  assert.equal(replayer.finished, false);
  assert.ok(Math.abs(replayer.player.x - player.x) < 1e-6);
  assert.ok(Math.abs(replayer.player.y - player.y) < 1e-6);
});

test('SkinSystem unlocks milestone skins and SaveStorage handles errors cleanly', () => {
  const skins = new SkinSystem();
  const mem = new Map();
  const mockStore = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, String(v))
  };
  const storage = new SaveStorage(/** @type {any} */ (mockStore));
  const save = storage.load();
  save.bestScore = 520;
  save.perfectReleases = 12;
  save.totalDistance = 1200;
  save.dailyStreak = 2;

  const unlocked = skins.evaluateUnlocks(save);
  assert.deepEqual(unlocked.sort(), ['gold', 'magenta', 'plasma', 'rainbow']);
  storage.save(save);
  const reloaded = storage.load();
  assert.equal(reloaded.bestScore, 520);
  assert.ok(reloaded.unlockedSkins.includes('rainbow'));

  // Broken storage fallback must not throw
  const broken = new SaveStorage(/** @type {any} */ ({
    getItem() { throw new Error('denied'); },
    setItem() { throw new Error('quota'); }
  }));
  assert.equal(broken.load().version, 1);
  broken.save(reloaded);
});
