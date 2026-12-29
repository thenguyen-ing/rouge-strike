import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { EDITIONS, rollEdition, pickFreeSkills, applyEdition, priceOf, editionWeights } from '../src/data/editions.js';
import { PLAYER_BY_ID, PLAYERS } from '../src/data/players.js';
import { SKILLS, KEEPER_SKILLS } from '../src/data/skills.js';
import { generateStageMap, FLOORS } from '../src/engine/map.js';
import { UNLOCKS, UPGRADES } from '../src/data/meta.js';
import {
  defaultMeta, metaFor, contentOpen, calcFame, buyUnlock, buyUpgrade, settleRun,
} from '../src/engine/meta.js';
import { newRun, chooseStarter, instantiate } from '../src/engine/run.js';
import { DIRECT } from '../src/data/packs.js';
import { everyRoom, generateShop } from '../src/engine/shop.js';
import { loadSave } from '../src/save.js';
import { EVENTS, applyEvent } from '../src/engine/events.js';

// ---- editions ----
test('edition rolls follow roughly the intended odds and are deterministic', () => {
  const rng = makeRng(1);
  const n = 20000, c = { base: 0, foil: 0, holo: 0, poly: 0 };
  for (let i = 0; i < n; i++) c[rollEdition(rng, 0, 0)]++;
  assert.ok(c.base / n > 0.64 && c.base / n < 0.76, `base ${c.base / n}`);
  assert.ok(c.foil / n > 0.16 && c.foil / n < 0.24);
  assert.ok(c.holo / n > 0.05 && c.holo / n < 0.11);
  assert.ok(c.poly / n > 0.005 && c.poly / n < 0.04);
  const a = makeRng(7), b = makeRng(7);
  assert.equal(rollEdition(a, 2, 3), rollEdition(b, 2, 3));
});

test('higher stages and scout bonus shift odds towards rarer editions', () => {
  const lo = editionWeights(0, 0), hi = editionWeights(4, 9);
  assert.ok(hi.poly > lo.poly && hi.holo > lo.holo && hi.foil > lo.foil && hi.base < lo.base);
});

test('foil: stats up ~8%; holo = foil + 1 free skill; poly = foil + 2 free skills', () => {
  const tpl = PLAYER_BY_ID.fw1;
  for (const [ed, free] of [['base', 0], ['foil', 0], ['holo', 1], ['poly', 2]]) {
    const run = newRun(1);
    const ids = pickFreeSkills(makeRng(3), tpl, EDITIONS[ed].free);
    assert.equal(ids.length, free);
    const p = instantiate(run, tpl, ed, ids);
    assert.equal(p.freeSkills.length, free);
    assert.equal(p.skills.length, tpl.skills.length + free);
    for (const k of Object.keys(tpl.stats)) {
      if (tpl.stats[k] > 0) {
        const mul = ed === 'base' ? 1 : 1.08;
        assert.ok(Math.abs(p.stats[k] - Math.round(tpl.stats[k] * mul * 10) / 10) < 1e-9, `${ed} ${k}`);
      }
    }
    assert.equal(p.value, priceOf(tpl.rarity, ed));
  }
});

test('free skills fit the position and never duplicate natural ones', () => {
  for (let seed = 1; seed <= 50; seed++) {
    for (const tpl of PLAYERS) {
      const ids = pickFreeSkills(makeRng(seed), tpl, 2);
      assert.equal(new Set(ids).size, ids.length);
      for (const id of ids) {
        assert.ok(!tpl.skills.includes(id));
        assert.equal(KEEPER_SKILLS.includes(SKILLS[id].type), tpl.pos === 'GK');
      }
    }
  }
});

test('edition prices rise with rarity tier', () => {
  const p = (e) => priceOf(2, e);
  assert.ok(p('base') < p('foil') && p('foil') < p('holo') && p('holo') < p('poly'));
});

test('shop players carry editions and free skills consistent with their edition', () => {
  const run = newRun(77);
  chooseStarter(run, 0);
  let seen = new Set();
  for (let i = 0; i < 60; i++) {
    run.stock = everyRoom(i);
    for (const it of generateShop(run).items.filter((x) => x.kind === 'player')) {
      seen.add(it.edition);
      assert.equal(it.free.length, EDITIONS[it.edition].free);
      assert.equal(it.price, Math.round((priceOf(PLAYER_BY_ID[it.id].rarity, it.edition) * DIRECT) / 5) * 5); // more than he is worth: you choose him yourself
    }
  }
  assert.ok(seen.has('foil') && seen.size >= 3);
});

// ---- map ----
test('maps are deterministic, well-formed and every node reaches the boss', () => {
  for (let seed = 1; seed <= 60; seed++) {
    for (let stage = 0; stage < 5; stage++) {
      const a = generateStageMap(seed, stage), b = generateStageMap(seed, stage);
      assert.deepEqual(a.floors, b.floors);
      assert.equal(a.floors.length, FLOORS + 1);
      const boss = a.floors[FLOORS][0];
      assert.equal(boss.kind, 'boss');
      const incoming = new Set();
      for (const n of Object.values(a.byId)) {
        if (n.kind !== 'boss') assert.ok(n.next.length >= 1, `${n.id} has no exit`);
        n.next.forEach((id) => { assert.ok(a.byId[id], 'dangling edge'); assert.equal(a.byId[id].floor, n.floor + 1); incoming.add(id); });
      }
      for (const n of Object.values(a.byId)) if (n.floor > 0) assert.ok(incoming.has(n.id), `${n.id} unreachable`);
      for (const n of a.floors[0]) assert.ok(['match', 'elite'].includes(n.kind));
      const lanes = a.floors.slice(0, FLOORS).map((f) => f.map((n) => n.lane));
      lanes.forEach((l) => { assert.ok(l.length >= 2 && l.length <= 3); assert.equal(new Set(l).size, l.length); });
    }
  }
});

test('different seeds give different maps', () => {
  const key = (s) => JSON.stringify(generateStageMap(s, 0).floors.map((f) => f.map((n) => n.kind)));
  assert.ok(new Set([1, 2, 3, 4, 5, 6].map(key)).size > 1);
});

// ---- meta ----
test('locked content is hidden from pools until bought; defaults open everything', () => {
  const locked = metaFor({ unlocks: [], upgrades: {} });
  assert.equal(contentOpen(locked, 'fw5'), false);
  assert.equal(contentOpen(locked, 'fw1'), true);
  assert.equal(contentOpen(defaultMeta(), 'fw5'), true);
  const run = newRun(3, locked);
  chooseStarter(run, 0);
  for (let i = 0; i < 40; i++) {
    run.stock = everyRoom(i);
    const s = generateShop(run);
    assert.ok(!s.items.some((x) => ['fw5', 'gk3', 'df4', 'mf5', 'power_volley', 'rainbow_flick', 'tactician'].includes(x.id)));
    for (const it of s.items) for (const f of it.free || []) assert.ok(contentOpen(locked, f));
  }
  const unlocked = metaFor({ unlocks: ['u_fw5'], upgrades: {} });
  assert.equal(contentOpen(unlocked, 'fw5'), true);
});

test('buying unlocks and upgrades spends Fame correctly', () => {
  const save = { fame: 100, unlocks: [], upgrades: {} };
  assert.equal(buyUnlock(save, 'u_fw5').ok, true);
  assert.equal(save.fame, 100 - UNLOCKS.find((u) => u.id === 'u_fw5').cost);
  assert.equal(buyUnlock(save, 'u_fw5').ok, false);
  const up = UPGRADES.find((u) => u.id === 'up_coins');
  const f0 = save.fame;
  assert.equal(buyUpgrade(save, 'up_coins').ok, true);
  assert.equal(save.fame, f0 - up.costs[0]);
  const poor = { fame: 0, unlocks: [], upgrades: {} };
  assert.equal(buyUpgrade(poor, 'up_coins').ok, false);
  assert.equal(buyUpgrade({ fame: 9999, unlocks: [], upgrades: { up_bench: 1 } }, 'up_bench').ok, false);
});

test('meta upgrades flow into a new run', () => {
  const meta = metaFor({ unlocks: [], upgrades: { up_coins: 2, up_bench: 1, up_tell: 1, up_scout: 2 } });
  assert.equal(meta.coinsBonus, 20);
  assert.equal(meta.benchBonus, 1);
  assert.ok(Math.abs(meta.tellBonus - 0.1) < 1e-9);
  assert.equal(meta.editionBonus, 6);
  const run = newRun(1, meta);
  assert.equal(run.coins, 60);
});

test('fame is computed from run results and settled once into the save', () => {
  const run = { matchesWon: 7, bossesWon: 2, goals: 11, phase: 'over' };
  const f = calcFame(run);
  assert.equal(f.total, 35 + 30 + 5);
  assert.equal(calcFame({ ...run, phase: 'won' }).total, f.total + 60);
  const save = { fame: 10, totalFame: 10, runs: 0, clears: 0, best: 0, bestGoals: 0 };
  settleRun(save, run);
  assert.equal(save.fame, 10 + f.total);
  assert.equal(save.runs, 1);
  assert.equal(save.best, 7);
});

test('a v1 save (no fame/unlocks) still loads with defaults', () => {
  const store = { 'rogue-strikers-v1': JSON.stringify({ best: 4, clears: 1, runs: 9, bestGoals: 12 }) };
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const s = loadSave();
  assert.equal(s.best, 4);
  assert.equal(s.fame, 0);
  assert.deepEqual(s.unlocks, []);
  delete globalThis.localStorage;
});

// ---- events ----
test('every event option is applicable or cleanly refused, and never breaks invariants', () => {
  for (const ev of EVENTS) {
    for (let i = 0; i < ev.options.length; i++) {
      const run = newRun(5);
      chooseStarter(run, 0);
      run.coins = 200;
      run.node = { id: `ev-${ev.id}`, kind: 'event', floor: 1 };
      run.event = ev;
      const res = applyEvent(run, i);
      assert.equal(typeof res.msg, 'string');
      assert.ok(run.coins >= 0);
      assert.ok(run.squad.length >= 5);
      assert.ok(run.squad.some((p) => p.pos === 'GK'));
    }
  }
});
