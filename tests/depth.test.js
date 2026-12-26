// Opponents that learn habits, half-time team talks, and matches stopped early.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, chooseStarter, startMatch, finishMatch, runMods } from '../src/engine/run.js';
import { guessOdds, expects, step, HABIT, MERCY, startSecondHalf, changeFormation, makeCtx } from '../src/engine/match.js';
import { estimateAttack } from '../src/engine/preview.js';
import { offerTalks, giveTalk, opponentTalk } from '../src/engine/talks.js';
import { TALKS, TALK_LIST } from '../src/data/talks.js';
import { snapshotRun, restoreRun } from '../src/engine/snapshot.js';
import { setZone } from '../src/engine/field.js';

function setup(seed = 3) {
  const r = newRun(seed);
  chooseStarter(r, 0);
  r.node = r.map.floors[0][0];
  return { r, m: startMatch(r) };
}
const near = (m) => { setZone(m, 2); assert.equal(m.zone, 2); };

test('habits: repeating a command makes its counter likelier, mixing keeps them guessing', () => {
  const { m } = setup();
  near(m);
  assert.equal(expects(m), null);
  assert.ok(Math.abs(guessOdds(m).block - 1 / 3) < 1e-9);
  m.home.habit.near = ['block', 'block', 'block'];
  const g = guessOdds(m);
  assert.equal(expects(m), 'block');
  assert.ok(g.block > 0.6 && g.tackle < 1 / 3);
  assert.ok(Math.abs(g.block + g.tackle + g.intercept - 1) < 1e-9);
  m.home.habit.near = ['block', 'tackle', 'intercept'];
  assert.equal(expects(m), null);
});

test('habits near goal and in the build-up are separate, and only open play counts', () => {
  const { m } = setup();
  m.home.habit.near = ['block', 'block', 'block'];
  setZone(m, 1);
  assert.equal(expects(m), null);
  near(m);
  m.recv = { height: 'low', marker: null };
  assert.equal(expects(m), null);
});

test('the match remembers the last commands of the player only', () => {
  const { m } = setup(5);
  m.noMercy = true;
  const rng = makeRng(2);
  for (let i = 0; i < 12 && m.phase === 'play'; i++) step(m, m.poss === 'home' ? { cmd: 'pass' } : { cmd: 'tackle' }, rng);
  const all = [...m.home.habit.near, ...m.home.habit.far];
  assert.ok(all.length && m.home.habit.far.length <= HABIT.keep);
  assert.ok(all.every((k) => ['tackle', 'intercept', 'block'].includes(k)));
  assert.deepEqual(m.away.habit, { near: [], far: [] });
});

test('an expected shot is worth less, and the shown odds say so; the Trickster hides it', () => {
  const { m } = setup();
  setZone(m, 3);
  m.home.field[m.carrier].stats.sho = 10;
  const fresh = estimateAttack(m, { cmd: 'shoot' }, { n: 3000 }).goal;
  m.home.habit.near = Array(5).fill('block');
  assert.equal(makeCtx(m, 'home', { cmd: 'shoot' }, { cmd: 'block' }).ready, true);
  assert.ok(estimateAttack(m, { cmd: 'shoot' }, { n: 3000 }).goal < fresh);
  m.home.decoy = 3;
  assert.equal(expects(m), null);
});

test('team talks: three different plans, the gamble only when behind, one per match', () => {
  const { m } = setup();
  const seen = new Set();
  for (let s = 0; s < 60; s++) {
    m.score = { home: s % 2, away: 1 };
    const o = offerTalks(m, makeRng(s));
    assert.equal(new Set(o).size, 3);
    assert.equal(o.includes('gamble'), s % 2 === 0);
    o.forEach((id) => seen.add(id));
  }
  assert.equal(seen.size, TALK_LIST.length);
  const before = m.home.mods.mul('shoot');
  assert.equal(giveTalk(m.home, 'all_out'), true);
  assert.ok(Math.abs(m.home.mods.mul('shoot') / before - 1.15) < 1e-9);
  assert.equal(giveTalk(m.home, 'lock_up'), false);
});

test('every talk has a gain and a price', () => {
  for (const t of TALK_LIST) assert.ok(t.good && t.bad && t.tag.length <= 12 && Object.keys(t.mods).length >= 2, t.id);
});

test('opponents answer the score at half time, and talks survive a saved match and a new formation', () => {
  const { r, m } = setup();
  m.score = { home: 1, away: 0 };
  assert.equal(opponentTalk(m, makeRng(1)), 'all_out');
  m.score = { home: 0, away: 1 };
  assert.equal(opponentTalk(m, makeRng(1)), 'lock_up');
  giveTalk(m.home, 'on_sight');
  giveTalk(m.away, 'lock_up');
  changeFormation(m.home, '1-1-2', { mods: runMods(r, '1-1-2') });
  changeFormation(m.home, '2-1-1');
  assert.ok(Math.abs(m.home.mods.mul('gk') / runMods(r).mul('gk') - 0.9) < 1e-9);
  const b = restoreRun(snapshotRun(r, m)).m;
  assert.equal(b.home.mods.flag('longRange'), true);
  assert.ok(Math.abs(b.away.mods.mul('def') - TALKS.lock_up.mods.def.mul) < 1e-9);
  startSecondHalf(m, makeRng(1));
});

test(`a lead of ${MERCY} stops the match and pays a coin per turn left`, () => {
  let done = 0;
  for (let s = 1; s <= 60 && done < 5; s++) {
    const { r, m } = setup(s);
    const rng = makeRng(s);
    m.score.home = MERCY - 1;
    while (m.phase === 'play' && m.half === 1) {
      if (m.poss === 'home' && !m.recv && !m.set) setZone(m, 3);
      step(m, m.poss === 'home' ? { cmd: m.recv ? 'trap' : 'shoot' } : { cmd: 'tackle' }, rng);
    }
    if (m.phase !== 'ended') continue;
    done++;
    assert.equal(m.winner, 'home');
    assert.ok(m.mercy >= m.tph && m.ht);
    const coins = r.coins, out = finishMatch(r, m);
    assert.equal(r.coins - coins, out.coins);
    assert.ok(out.coins >= 50 + m.mercy);
  }
  assert.ok(done >= 3);
});
