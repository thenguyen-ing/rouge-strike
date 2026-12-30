// The nine stats (five for a keeper), the coefficients, and what depends on them in the box: skills for high and low
// balls, crosses, the 1-2 the player starts himself, and the keeper who comes out.
import test from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { PLAYERS } from '../src/data/players.js';
import { FIELD_STATS, KEEPER_STATS, coef, eff, statKeys, STAT_NAME, STAT_HELP, ALL_STATS } from '../src/data/stats.js';
import { SKILLS, SKILL_LIST } from '../src/data/skills.js';
import { newRun, chooseStarter, startMatch } from '../src/engine/run.js';
import { step, beginBattle, recvSkills, receptionCmds, wallEnd, rushOdds, inBox, prepareTurn, RECEPTION, STRIKES } from '../src/engine/match.js';
import { estimateAttack, estimateDefense, statsUsed } from '../src/engine/preview.js';
import { syncZone } from '../src/engine/field.js';

const put = (m, side, i, x, y) => Object.assign(m.f.p[side][i], { x, y, stun: 0 });

function scene(seed = 7) {
  const run = newRun(seed);
  chooseStarter(run, 0);
  run.node = { id: 'stats', kind: 'match', floor: 0 };
  const m = startMatch(run);
  m.live = m.noFouls = m.noSet = true;
  m.poss = 'home';
  return m;
}
// `side` has a ball of this height at its feet (or head) in the box of the other side
function inTheBox(height, { side = 'home', marked = true, seed } = {}) {
  const m = scene(seed), at = (x) => (side === 'home' ? x : 100 - x), foe = side === 'home' ? 'away' : 'home';
  for (let j = 1; j < 5; j++) { put(m, foe, j, at(30), 3 + j * 5); put(m, side, j, at(40), 3 + j * 5); }
  m.poss = side;
  m.carrier = 4;
  put(m, side, 4, at(88), 16);
  put(m, foe, 0, at(98), 16);
  if (marked) put(m, foe, 1, at(90), 18);
  syncZone(m);
  m.recv = { height, marker: marked ? 1 : null, serve: 1 };
  m.eng = m.recv.marker;
  if (side === 'away') prepareTurn(m, makeRng(1));
  return m;
}
const rate = (n, f) => { let k = 0; for (let s = 1; s <= n; s++) k += f(makeRng(s * 613)) ? 1 : 0; return k / n; };

test('outfield players have nine stats, keepers five, and every stat is explained', () => {
  for (const p of PLAYERS) {
    assert.deepEqual(Object.keys(p.stats).sort(), [...(p.pos === 'GK' ? KEEPER_STATS : FIELD_STATS)].sort(), p.id);
    assert.deepEqual(statKeys(p), p.pos === 'GK' ? KEEPER_STATS : FIELD_STATS);
    assert.ok(Object.values(p.stats).every((v) => v > 0 && v <= 20), p.id);
  }
  for (const k of ALL_STATS) assert.ok(STAT_NAME[k] && STAT_HELP[k]);
});

test('speed multiplies dribble and tackle, power shot and block, technique pass and intercept', () => {
  const base = Object.fromEntries(FIELD_STATS.map((k) => [k, 10]));
  const pairs = { spd: ['dri', 'tac'], pow: ['sho', 'blk'], tec: ['pas', 'int'] };
  assert.equal(coef(10), 1);
  for (const [phys, own] of Object.entries(pairs)) {
    const p = { pos: 'MF', stats: { ...base, [phys]: 16 } };
    for (const k of Object.values(pairs).flat()) assert.equal(eff(p, k) > 10, own.includes(k), `${phys} ${k}`);
  }
  const gk = (o) => ({ pos: 'GK', stats: { cat: 10, pun: 10, spd: 10, pow: 10, tec: 10, ...o } });
  const up = (o) => ['cat', 'pun'].map((k) => eff(gk(o), k) > 10);
  assert.deepEqual([up({ spd: 15 }), up({ pow: 15 }), up({ tec: 15 })], [[true, false], [false, true], [true, true]]);
});

test('the preview names the stat of a command and its coefficient', () => {
  const p = PLAYERS.find((q) => q.pos === 'DF');
  assert.deepEqual(statsUsed('tackle', 'def', { p }), [['tac', 1], ['spd', 'coef']]);
  assert.deepEqual(statsUsed('shoot', 'atk', { p }), [['sho', 1], ['pow', 'coef']]);
});

test('high and low skills only fit their ball, and make their command better', () => {
  for (const s of SKILL_LIST.filter((k) => k.type === 'high' || k.type === 'low')) {
    const m = inTheBox(s.type), other = inTheBox(s.type === 'high' ? 'low' : 'high'), cmd = s.cmds[0];
    for (const k of [m, other]) Object.assign(k.home.field[4], { skills: [s.id], guts: 90, maxGuts: 90 });
    assert.ok(RECEPTION[s.type].includes(cmd), s.id);
    assert.deepEqual(recvSkills(m, 'home').map((u) => [u.cmd, u.skill.id]), s.cmds.map((c) => [c, s.id]));
    assert.deepEqual(recvSkills(other, 'home'), []);
    const plain = estimateAttack(m, { cmd }, { n: 1500 }).p, with_ = estimateAttack(m, { cmd, skillId: s.id }, { n: 1500 }).p;
    assert.ok(with_ > plain, `${s.id}: ${with_} vs ${plain}`);
    assert.equal(step(m, { cmd, skillId: s.id }, makeRng(3)).skillId, s.id);
  }
});

test('a player made for high balls is better with them, and only with them', () => {
  const odds = (height, cmd, box) => { const m = inTheBox(height); m.home.field[4].box = box; return estimateAttack(m, { cmd }, { n: 2500 }).p; };
  assert.ok(odds('high', 'volley', { high: 0.3 }) > odds('high', 'volley') + 0.03);
  assert.equal(odds('low', 'first', { high: 0.3 }), odds('low', 'first'));
});

test('cross skills decide the height of the ball, whatever kind of pass it is', () => {
  for (const id of ['rising_cross', 'skimming_cross', 'scoop_pass']) {
    const s = SKILLS[id], seen = new Set();
    for (let k = 1; k < 80; k++) {
      const m = scene();
      for (let j = 1; j < 5; j++) { put(m, 'away', j, 20, 4 + j * 5); put(m, 'home', j, 30, 4 + j * 5); }
      m.carrier = 2;
      put(m, 'home', 2, 70, 16);
      put(m, 'home', 4, 88, 16);
      syncZone(m);
      Object.assign(m.home.field[2], { skills: [id], guts: 90 });
      const res = step(m, { cmd: s.cmd ?? 'pass', skillId: id, aim: { x: 88, y: 16 } }, makeRng(k));
      if (res.reception) { seen.add(res.reception); assert.equal(m.recv.serve, s.serve ?? 1); }
    }
    assert.deepEqual([...seen], [s.height], id);
  }
});

test('a 1-2 needs no defender, runs the carrier up the pitch, and can end in the box as a high or low ball', () => {
  const free = () => {
    const m = scene();
    for (let j = 1; j < 5; j++) put(m, 'away', j, 30, 4 + j * 5);
    m.carrier = 4;
    put(m, 'home', 4, 74, 16);
    put(m, 'home', 3, 78, 24);
    syncZone(m);
    beginBattle(m, makeRng(1), null);
    return m;
  };
  const ways = {};
  for (const [name, skillId] of [['plain', undefined], ['lofted', 'lofted_one_two']]) {
    for (let s = 1; s < 60 && !ways[name]; s++) {
      const m = free(), end = wallEnd(m, 'home', null);
      assert.ok(inBox('home', end));
      Object.assign(m.home.field[4], { skills: ['lofted_one_two'], guts: 90 });
      const res = step(m, { cmd: 'wall', skillId, target: 3 }, makeRng(s));
      if (res.outcome !== 'wall_ok') continue;
      ways[name] = res.reception;
      assert.equal(m.carrier, 4);
      assert.deepEqual([m.f.p.home[4].x, m.f.p.home[4].y], [end.x, end.y]);
      assert.deepEqual(receptionCmds(m).filter((c) => c !== 'dummy'), RECEPTION[res.reception].filter((c) => c !== 'dummy'));
    }
  }
  assert.deepEqual(ways, { plain: 'low', lofted: 'high' });
});

test('the keeper who comes out clears the ball or leaves an empty goal', () => {
  const seen = new Set();
  for (let s = 1; s <= 300; s++) {
    const m = inTheBox(s % 2 ? 'high' : 'low', { side: 'away', marked: s % 3 > 0 });
    m.pending.atk = { cmd: s % 2 ? 'volley' : 'first' };
    const res = step(m, { cmd: 'press', gk: 'rush' }, makeRng(s));
    assert.ok(res.rush);
    seen.add(res.outcome);
    assert.equal(res.outcome === 'gk_clear', !res.rush.won);
    if (res.outcome === 'gk_clear') { assert.equal(res.goal, false); assert.equal(res.shot, false); } else assert.ok(!res.keeper, 'nobody is left in goal');
  }
  assert.ok(seen.has('gk_clear') && seen.has('shot_goal'), [...seen].join());
  const stay = inTheBox('high', { side: 'away' });
  assert.equal(step(stay, { cmd: 'air', gk: 'stay' }, makeRng(2)).rush, null);
});

test('coming out is a real choice: right for a close ball, wrong for a far one, better against a volley and with good fists', slow, () => {
  const stop = (cmd, gk, d, fists) => rate(700, (rng) => {
    const m = inTheBox('high', { side: 'away', marked: false }), c = m.f.p.away[m.carrier];
    Object.assign(m.f.p.home[0], { x: c.x - d, y: c.y });
    Object.assign(m.away.field[m.carrier].stats, { sho: 9.4, blk: 2.6, pow: 8.5 }); // the same striker, whatever the first stage is tuned to
    if (fists) Object.assign(m.home.field[0].stats, { pun: fists });
    m.pending.atk = { cmd };
    return !step(m, { cmd: 'press', gk }, rng).outcome.match(/_ok|goal/);
  });
  for (const cmd of ['volley', 'header']) {
    assert.ok(stop(cmd, 'rush', 14) < stop(cmd, 'stay', 14) - 0.05, `${cmd} far`);
  }
  const close = stop('volley', 'rush', 4);
  assert.ok(close > stop('volley', 'stay', 4) + 0.05 && close < 0.9, `close ${close}: worth it, never a sure thing`);
  assert.ok(stop('volley', 'rush', 10) > stop('header', 'rush', 10) + 0.05);
  assert.ok(stop('volley', 'rush', 10, 16) > stop('volley', 'rush', 10, 4) + 0.15);
});

test('previews match the match, with a keeper who may come out and with ours', () => {
  const est = estimateAttack(inTheBox('high'), { cmd: 'header' }, { n: 3000 });
  assert.ok(est.rush > 0 && est.cleared > 0);
  const real = rate(1500, (rng) => step(inTheBox('high'), { cmd: 'header' }, rng).goal);
  assert.ok(Math.abs(real - est.p) < 0.05, `${real} vs ${est.p}`);
  const def = inTheBox('high', { side: 'away' });
  def.pending = { ...def.pending, atk: { cmd: 'header' } };
  assert.ok(estimateDefense(def, 'air', { gk: 'rush' }).stop > 0);
});

test('keepers with good fists come out more often', () => {
  const m = inTheBox('high'), gk = m.away.field[0];
  Object.assign(gk.stats, { cat: 12, pun: 6 });
  const low = rushOdds(m);
  Object.assign(gk.stats, { cat: 8, pun: 14 });
  assert.ok(rushOdds(m) > low);
  assert.ok(Object.keys(STRIKES).length === 3);
});

test('points above 14 count half in a duel, the coefficient does not change', () => {
  const p = (sho) => ({ stats: { sho, pow: 10 } });
  assert.deepEqual([10, 14, 18, 20].map((v) => eff(p(v), 'sho')), [10, 14, 16, 17]);
  assert.ok(Math.abs(eff({ stats: { sho: 18, pow: 18 } }, 'sho') - 16 * 1.2) < 1e-9);
});
