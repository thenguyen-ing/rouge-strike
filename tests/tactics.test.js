// Formations, tendencies, out-of-position stats, lineup rules and role-based movement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { FORMATION_LIST, TENDENCY_LIST, slotsOf, fitOf, ovr } from '../src/data/tactics.js';
import { newRun, chooseStarter, autoLineup, startMatch, makeOpponent, teamLevel } from '../src/engine/run.js';
import { swapPlayers, setFormation, setTendency, lineupOk, teamRatings } from '../src/engine/tactics.js';
import { sellPlayer, canSell } from '../src/engine/shop.js';
import { swapInTeam, changeFormation, startSecondHalf } from '../src/engine/match.js';
import { formationSpot, stepField, attackP, fromP, syncZone, pressCost } from '../src/engine/field.js';
import { STAGES } from '../src/data/stages.js';
import { autoPlayMatch } from '../src/engine/ai.js';

function run0(seed = 3) { const r = newRun(seed); chooseStarter(r, 0); return r; }
function match0(r) {
  r.node = { id: 'tac', kind: 'match', floor: 0, next: [] };
  r.map.byId.tac = r.node;
  return startMatch(r);
}
// puts the ball at attack progress p of `side` without anyone else moving
function ballAt(m, side, p) {
  m.poss = side;
  m.carrier = 2;
  Object.assign(m.f.p[side][2], { x: fromP(side, p), y: 16 });
  syncZone(m);
}
// fills the squad up with copies
function withMen(r, n) { while (r.squad.length < n) r.squad.push({ ...r.squad[1 + (r.squad.length % 4)], uid: 500 + r.squad.length }); return r; }
const depth = (m, i, side = 'home') => attackP(side, formationSpot(m, side, i).x);

test('formations: keeper + 4 to 7, ordered back to front, inside the pitch', () => {
  for (const f of FORMATION_LIST) {
    assert.ok(f.slots.length >= 5 && f.slots.length <= 8);
    assert.ok(f.slots.every((s) => s.y >= 3 && s.y <= 29));
    assert.equal(f.slots[0].role, 'GK');
    const [d, mid, a] = f.id.split('-').map(Number);
    const n = (r) => f.slots.filter((s) => s.role === r).length;
    assert.deepEqual([n('DF'), n('MF'), n('FW')], [d, mid, a], f.id);
    const rank = f.slots.map((s) => ['GK', 'DF', 'MF', 'FW'].indexOf(s.role));
    assert.deepEqual(rank, [...rank].sort());
  }
});

test('out of position: one line off costs 5%, two lines 12%, and it changes the real match stats', () => {
  assert.equal(fitOf('MF', 'MF'), 1);
  assert.equal(fitOf('DF', 'MF'), 0.95);
  assert.equal(fitOf('FW', 'DF'), 0.88);
  const r = run0();
  const [, df, , , fw] = r.squad;
  assert.equal(swapPlayers(r.squad, 1, 4).ok, true);
  const m = match0(r);
  assert.equal(m.home.field[1].name, fw.name);
  assert.equal(m.home.field[1].role, 'DF');
  assert.equal(m.home.field[1].stats.sho, Math.round(fw.stats.sho * 0.88 * 10) / 10);
  assert.equal(m.home.field[4].stats.tac, Math.round(df.stats.tac * 0.88 * 10) / 10);
  assert.ok(ovr(fw, 'DF') < ovr(df, 'DF'));
  assert.ok(teamLevel(r) < teamLevel(run0()));
});

test('only a keeper goes in goal, and keepers never play outfield', () => {
  const r = run0();
  const before = r.squad.map((p) => p.uid);
  assert.equal(swapPlayers(r.squad, 0, 4).ok, false);
  assert.deepEqual(r.squad.map((p) => p.uid), before);
  r.squad.push({ ...r.squad[0], uid: 777 });
  assert.equal(swapPlayers(r.squad, 5, 3).ok, false);
  assert.equal(swapPlayers(r.squad, 0, 5).ok, true);
  assert.equal(r.squad[0].uid, 777);
  assert.equal(setTendency(r.squad[0], 'attack').ok, false);
});

test('changing formation keeps the same starters and seats them well; auto pick uses the best five', () => {
  const r = run0();
  const five = r.squad.map((p) => p.uid).sort();
  for (const f of FORMATION_LIST.filter((k) => k.slots.length === 5)) {
    assert.ok(setFormation(r, f.id).ok);
    assert.deepEqual(r.squad.map((p) => p.uid).sort(), five);
    assert.ok(lineupOk(r.squad));
  }
  setFormation(r, '1-2-1');
  assert.deepEqual(r.squad.map((p) => p.pos), ['GK', 'DF', 'MF', 'MF', 'FW']);
  r.squad.push({ ...r.squad[4], uid: 900, stats: { ...r.squad[4].stats, sho: 19 } });
  setFormation(r, '1-1-2');
  autoLineup(r);
  assert.deepEqual(r.squad.slice(0, 5).map((p) => p.pos), ['GK', 'DF', 'MF', 'FW', 'FW']);
  const rt = teamRatings(r.squad, r.formation);
  assert.ok(rt.att > 0 && rt.mid > 0 && rt.def > 0);
  assert.equal(teamRatings(r.squad, '2-0-2').mid, null);
});

test('selling a starter brings on a bench player for that slot; 4 outfielders must stay', () => {
  const r = run0();
  r.squad.push({ ...r.squad[0], uid: 700 }, { ...r.squad[4], uid: 701 });
  assert.equal(sellPlayer(r, r.squad[0].uid).ok, true);
  assert.equal(r.squad[0].uid, 700);
  assert.ok(lineupOk(r.squad));
  r.squad.push({ ...r.squad[0], uid: 702 });
  sellPlayer(r, 701);
  assert.equal(canSell(r, r.squad[1].uid).ok, false);
});

test('tendencies move a player: attack up, defend back, counter back without and up with the ball', () => {
  const m = match0(run0());
  for (const i of [1, 3, 4]) {
    const at = (t, side) => { ballAt(m, side, 50); m.home.field[i].tendency = t; return depth(m, i); };
    const [b1, b0] = [at('balanced', 'home'), at('balanced', 'away')];
    assert.ok(at('attack', 'home') > b1 + 5 && at('attack', 'away') > b0 + 5, `attack ${i}`);
    assert.ok(at('defend', 'home') < b1 - 5 && at('defend', 'away') < b0 - 5, `defend ${i}`);
    assert.ok(at('counter', 'home') > b1 + 5 && at('counter', 'away') < b0 - 5, `counter ${i}`);
  }
});

test('roles: defenders press near their goal, strikers press high, and press players are keener', () => {
  const m = match0(run0());
  ballAt(m, 'away', 80); // near our goal
  assert.ok(pressCost(m, 'home', 1, 10) < pressCost(m, 'home', 4, 10));
  ballAt(m, 'away', 20); // near theirs
  assert.ok(pressCost(m, 'home', 4, 10) < pressCost(m, 'home', 1, 10));
  const c = pressCost(m, 'home', 3, 10);
  m.home.field[3].tendency = 'press';
  assert.ok(pressCost(m, 'home', 3, 10) < c);
});

test('live movement: lines keep their order and a counter player runs back, then forward', () => {
  const r = run0(5);
  r.squad[4].tendency = 'counter';
  const m = match0(r);
  m.live = true;
  const walk = (side, p) => {
    for (let k = 0; k < 90; k++) {
      ballAt(m, side, p);
      m.f.shield = 9;
      stepField(m, 1 / 30, {}, makeRng(k));
      for (const s of ['home', 'away']) for (const q of m.f.p[s]) assert.ok(q.x >= 0 && q.x <= 100 && q.y >= 0 && q.y <= 32);
    }
    return m.f.p.home.map((q) => q.x);
  };
  const def = walk('away', 60);
  const att = walk('home', 55);
  assert.ok(att[4] > def[4] + 20, `${def[4]} -> ${att[4]}`);
  assert.ok(att[1] < att[3] && att[3] < att[4]);
});

test('half time: swaps and formation changes reseat roles; the run is untouched', () => {
  const r = run0();
  r.squad.push({ ...r.squad[4], uid: 800 });
  const m = match0(r);
  const order = r.squad.map((p) => p.uid);
  const off = m.home.field[1];
  assert.equal(swapInTeam(m.home, 1, 5).ok, true);
  assert.equal(m.home.field[1].fit, 0.88);
  assert.equal(off.role, null);
  assert.deepEqual(off.stats, off.base);
  assert.equal(swapInTeam(m.home, 0, 1).ok, false);
  changeFormation(m.home, '1-1-2');
  assert.deepEqual(m.home.field.map((p) => p.role), slotsOf('1-1-2').map((s) => s.role));
  assert.deepEqual(r.squad.map((p) => p.uid), order);
  assert.equal(r.formation, '1-2-1');
  startSecondHalf(m, r.rng);
  assert.equal(m.phase, 'play');
});

test('opponents: deterministic tactics, first floor plain, and every formation can finish a match', () => {
  const r = run0(9);
  const info = (id, floor, stageIdx = 1) => ({ node: { id }, stageIdx, stage: STAGES[stageIdx], kind: 'match', floor });
  assert.deepEqual(makeOpponent(r, info('a', 1)), makeOpponent(r, info('a', 1)));
  assert.equal(makeOpponent(r, info('b', 0, 0)).formation, '1-2-1');
  const seen = new Set();
  for (let i = 0; i < 60; i++) for (const [st, fl] of [[0, 1], [1, 2], [2, 4], [4, 2]]) seen.add(makeOpponent(r, info(`x${i}`, fl, st)).formation);
  assert.equal(seen.size, FORMATION_LIST.length);
  for (const f of FORMATION_LIST) for (const t of TENDENCY_LIST) {
    const q = withMen(run0(4), 8);
    q.formations[f.id] = 'base';
    assert.ok(setFormation(q, f.id).ok);
    q.squad.forEach((p) => { if (p.pos !== 'GK') p.tendency = t.id; });
    assert.ok(['home', 'away'].includes(autoPlayMatch(match0(q), makeRng(2))), `${f.id} ${t.id}`);
  }
});
