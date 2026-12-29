import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, MAX_LEVEL, levelRules, ELITE_MODS } from '../src/data/levels.js';
import { STAGES } from '../src/data/stages.js';
import { newRun, chooseStarter, startStage, opponentLevel, currentMatch, matchMod, startMatch } from '../src/engine/run.js';
import { generateStageMap } from '../src/engine/map.js';
import { generateShop, rerollCost } from '../src/engine/shop.js';
import { calcFame, settleRun } from '../src/engine/meta.js';
import { calcScore, newDailyRun } from '../src/engine/daily.js';
import { step, actionCost, tellAccuracy, BASE_COST } from '../src/engine/match.js';
import { estimateAttack } from '../src/engine/preview.js';
import { makeRng } from '../src/rng.js';

const runAt = (level, seed = 7) => { const r = newRun(seed, undefined, level); chooseStarter(r, 0); return r; };
const kinds = (map, f) => map.floors[f].map((n) => n.kind);
const emptySave = () => ({ fame: 0, runs: 0, clears: 0, best: 0, bestGoals: 0, maxLevel: 1 });

test('levels: rules add up and every level has its own kit', () => {
  assert.deepEqual(levelRules(1), {});
  for (let n = 2; n <= MAX_LEVEL; n++) {
    for (const [k, v] of Object.entries(levelRules(n - 1))) assert.equal(levelRules(n)[k], v);
    assert.ok(Object.keys(levelRules(n)).length > Object.keys(levelRules(n - 1)).length);
  }
  assert.equal(new Set(LEVELS.map((l) => l.kit.main)).size, LEVELS.length);
  assert.equal(newRun(1, undefined, 99).level, MAX_LEVEL);
  assert.equal(newRun(1).level, 1);
});

test('levels: stronger opponents from stage 2 on, elites from level 4', () => {
  assert.equal(opponentLevel(0, 'match', 0, 5), opponentLevel(0, 'match', 0, 1));
  assert.ok(Math.abs(opponentLevel(2, 'match', 1, 2) / opponentLevel(2, 'match', 1, 1) - 1.03) < 1e-9);
  assert.equal(opponentLevel(2, 'elite', 1, 3), opponentLevel(2, 'elite', 1, 2));
  assert.ok(opponentLevel(2, 'elite', 1, 4) > opponentLevel(2, 'elite', 1, 3));
});

test('levels: shops cost more from level 3', () => {
  const a = runAt(2), b = runAt(3);
  const total = (r) => generateShop(r).items.reduce((s, it) => s + it.price, 0);
  assert.ok(total(b) > total(a) * 1.08 && total(b) < total(a) * 1.22);
  assert.equal(rerollCost(b, 'store'), rerollCost(a, 'store') + 5);
});

test('levels: from level 4 the third round is all elites, except in stage 1', () => {
  let more = 0;
  for (let seed = 1; seed <= 60; seed++) {
    assert.deepEqual(generateStageMap(seed, 1, levelRules(3)), generateStageMap(seed, 1));
    for (let s = 1; s < STAGES.length; s++) assert.ok(kinds(generateStageMap(seed, s, levelRules(4)), 2).every((k) => k === 'elite'));
    const count = (rules) => generateStageMap(seed, 0, rules).floors.flat().filter((n) => n.kind === 'elite').length;
    more += count(levelRules(4)) - count({});
    if (kinds(generateStageMap(seed, 0, levelRules(4)), 2).some((k) => k !== 'elite')) more += 0.001;
  }
  assert.ok(more > 0 && more % 1 > 0);
});

test('levels: level 5 elites carry a special rule into the match, never the stage boss one', () => {
  for (let seed = 1; seed <= 20; seed++) for (const level of [4, 5]) {
    const run = runAt(level, seed);
    startStage(run, 1);
    run.node = run.map.floors[2][0];
    const mod = matchMod(run, run.node);
    if (level === 4) assert.equal(mod, null);
    else { assert.ok(ELITE_MODS[mod]); assert.notEqual(mod, STAGES[1].boss.mod); }
    assert.equal(currentMatch(run).mod, mod);
    assert.equal(startMatch(run).away.boss, mod);
    run.node = run.map.floors.at(-1)[0];
    assert.equal(startMatch(run).away.boss, STAGES[1].boss.mod);
  }
});

test('levels: from level 6 ordinary actions cost the player twice the Guts, not the opponents', () => {
  for (const level of [5, 6]) {
    const mul = level === 6 ? 2 : 1;
    const run = runAt(level);
    startStage(run, 0);
    run.node = run.map.floors[0][0];
    const m = startMatch(run);
    for (const cmd of Object.keys(BASE_COST)) {
      assert.equal(actionCost(m.home, cmd), BASE_COST[cmd] * mul);
      assert.equal(actionCost(m.away, cmd), BASE_COST[cmd]);
    }
    m.poss = 'home';
    m.carrier = 2;
    m.eng = 1;
    for (const T of [m.home, m.away]) for (const p of T.field) p.guts = 40;
    const me = m.home.field[2], him = m.away.field[1];
    assert.equal(estimateAttack(m, { cmd: 'dribble' }, { n: 5 }).guts.cost, BASE_COST.dribble * mul); // the menu shows the real price
    m.noFouls = true; // a free kick would be part of the same turn
    m.away.boss = null; // an elite rule could give them Guts back
    const res = step(m, { cmd: 'dribble' }, makeRng(3));
    assert.equal(me.guts, 40 - BASE_COST.dribble * mul + 1); // +1 back at the end of the turn
    assert.equal(him.guts, 40 - BASE_COST[res.defCmd] + 1);
  }
});

test('levels: level 7 opponents guess better and hide their tells, but certain reads stay certain', () => {
  const at = (level, relics = []) => {
    const run = runAt(level);
    run.relics.push(...relics);
    run.node = run.map.floors[0][0];
    return startMatch(run);
  };
  const a = at(6), b = at(7);
  assert.ok(Math.abs(b.away.aiSmart - a.away.aiSmart - 0.1) < 1e-9);
  assert.ok(Math.abs(tellAccuracy(a) - 0.45) < 1e-9 && Math.abs(tellAccuracy(b) - 0.35) < 1e-9);
  b.home.mind = 4;
  assert.equal(tellAccuracy(b), 1);
  assert.equal(tellAccuracy(at(7, ['scout_report'])), 1);
});

test('levels: level 8 starts with one curse, fixed by the seed; the daily keeps its own', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const run = runAt(8, seed);
    assert.equal(run.curses.length, 1);
    assert.deepEqual(run.curses, runAt(8, seed).curses);
    assert.deepEqual(runAt(7, seed).curses, []);
    assert.deepEqual(run.starters, runAt(7, seed).starters);
    seen.add(run.curses[0]);
  }
  assert.ok(seen.size > 3);
  assert.equal(newDailyRun('2026-01-01').curses.length, 1);
});

test('levels: clearing the highest open level opens the next; rewards grow', () => {
  const save = emptySave();
  const won = (level) => Object.assign(newRun(1, undefined, level), { phase: 'won', matchesWon: 10, bossesWon: 5, goals: 20 });
  assert.equal(settleRun(save, won(1)).newLevel, 2);
  assert.equal(settleRun(save, won(1)).newLevel, undefined); // already open
  assert.equal(save.maxLevel, 2);
  assert.equal(settleRun(save, { ...won(2), phase: 'over' }).newLevel, undefined);
  save.maxLevel = MAX_LEVEL;
  assert.equal(settleRun(save, won(MAX_LEVEL)).newLevel, undefined);
  assert.equal(save.maxLevel, MAX_LEVEL);
  const daily = Object.assign(newDailyRun('2026-01-01'), { phase: 'won' });
  const s2 = emptySave();
  settleRun(s2, daily);
  assert.equal(daily.level, 1);
  assert.equal(s2.maxLevel, 1);
  assert.equal(calcFame(won(5)).total, Math.round(calcFame(won(1)).total * 1.6));
  assert.equal(calcScore(won(3)), Math.round(calcScore(won(1)) * 1.3));
});
