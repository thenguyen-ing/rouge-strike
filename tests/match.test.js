import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, startMatch, chooseStarter } from '../src/engine/run.js';
import { autoPlayMatch } from '../src/engine/ai.js';
import { step, startSecondHalf, useCoach, usableSkills, canShoot, setZone } from '../src/engine/match.js';

function freshMatch(seed) {
  const run = newRun(seed);
  chooseStarter(run, 0);
  run.node = { id: 'test-node', kind: 'match', floor: 0 };
  return { run, m: startMatch(run) };
}

test('same seed + same AI choices => same result', () => {
  const play = (seed) => {
    const { m } = freshMatch(seed);
    autoPlayMatch(m, makeRng(99));
    return JSON.stringify({ s: m.score, w: m.winner, log: m.log });
  };
  assert.equal(play(1234), play(1234));
});

test('match always ends with a winner and a sane score', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const { m } = freshMatch(seed);
    autoPlayMatch(m, makeRng(seed));
    assert.equal(m.phase, 'ended');
    assert.ok(m.winner === 'home' || m.winner === 'away');
    assert.ok(m.score.home < 15 && m.score.away < 15);
  }
});

test('half time pauses the match and second half resumes', () => {
  const { m } = freshMatch(7);
  const rng = makeRng(5);
  let n = 0;
  while (m.phase === 'play' && n++ < 100) {
    if (m.poss === 'home') step(m, m.home.field[m.carrier].pos === 'GK' ? { cmd: 'pass', target: 1 } : { cmd: 'dribble' }, rng);
    else step(m, { cmd: 'tackle', who: 1 }, rng);
  }
  assert.equal(m.phase, 'half');
  assert.equal(m.half, 1);
  startSecondHalf(m, rng);
  assert.equal(m.phase, 'play');
  assert.equal(m.half, 2);
});

test('guts are never negative or above max', () => {
  const { m } = freshMatch(21);
  autoPlayMatch(m, makeRng(3));
  for (const T of [m.home, m.away]) for (const p of [...T.field, ...T.bench]) {
    assert.ok(p.guts >= 0 && p.guts <= p.maxGuts, `${p.name} guts ${p.guts}/${p.maxGuts}`);
  }
});

test('cannot shoot from own third; zone gating works', () => {
  const { m } = freshMatch(3);
  setZone(m, 1);
  assert.equal(canShoot(m), false);
  setZone(m, 2);
  assert.equal(canShoot(m), true);
});

test('coach can be used once per half', () => {
  const { m } = freshMatch(11);
  assert.equal(useCoach(m), true);
  assert.equal(useCoach(m), false);
});

test('skill needs enough guts', () => {
  const { m } = freshMatch(13);
  const c = m.home.field[m.carrier];
  c.skills = ['drive_shot'];
  setZone(m, 3);
  c.guts = 1;
  assert.equal(usableSkills(m, 'home')[0].ok, false);
  c.guts = c.maxGuts;
  assert.equal(usableSkills(m, 'home')[0].ok, true);
});

test('every step result carries animation data and a known outcome', () => {
  const known = new Set(['dribble_ok', 'dribble_fail', 'pass_ok', 'pass_fail', 'shot_goal', 'shot_saved', 'shot_rebound', 'shot_blocked', 'wall_ok', 'wall_fail',
    'shot_miss', 'trap_ok', 'trap_fail', 'dummy_ok', 'dummy_fail', 'foul']);
  const { m } = freshMatch(29);
  const rng = makeRng(8);
  let n = 0;
  while (m.phase === 'play' && n++ < 100) {
    const res = m.poss === 'home'
      ? step(m, m.home.field[m.carrier].pos === 'GK' ? { cmd: 'pass', target: 1 } : { cmd: canShoot(m) ? 'shoot' : 'dribble' }, rng)
      : step(m, { cmd: 'block', who: 2 }, rng);
    assert.ok(known.has(res.outcome), `outcome ${res.outcome}`);
    assert.equal(typeof res.carrierIdx, 'number');
    if (res.defIdx !== null || !res.height) assert.equal(typeof res.defIdx, 'number'); // an unmarked receiver has no defender
  }
});
