// Receiving a pass in the box: high / low balls, marking and the shared turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, chooseStarter, startMatch, availableNodes, pickNode } from '../src/engine/run.js';
import { step, receptionCmds, crossAim, inBox, usableSkills } from '../src/engine/match.js';
import { estimateAttack, estimateDefense } from '../src/engine/preview.js';

function setup(seed = 7) {
  const run = newRun(seed);
  chooseStarter(run, 0);
  pickNode(run, availableNodes(run)[0].id);
  return { run, m: startMatch(run) };
}

const put = (m, side, i, x, y) => Object.assign(m.f.p[side][i], { x, y, stun: 0 });

// Home carrier at x=70 passes to player 4 standing in the box; `marked` leaves one defender next to him.
function crossScene(marked, seed) {
  const { m } = setup();
  m.poss = 'home';
  m.carrier = 2;
  put(m, 'home', 2, 70, 16);
  put(m, 'home', 4, 88, 16);
  for (const i of [1, 3]) put(m, 'home', i, 30, 4 + i * 6);
  for (let j = 0; j < 5; j++) put(m, 'away', j, 20, 2 + j * 7);
  put(m, 'away', 0, 99, 16);
  if (marked) put(m, 'away', 1, 90, 22);
  return { m, rng: makeRng(seed) };
}

// First seed on which the pass reaches the box.
function received(cmd, marked) {
  for (let s = 1; s < 200; s++) {
    const { m, rng } = crossScene(marked, s);
    const res = step(m, { cmd, aim: { x: 88, y: 16 } }, rng);
    if (res.reception) return { m, rng, res };
  }
  throw new Error('no reception');
}

test('a long pass into the box arrives high, a short one low, without using a turn', () => {
  for (const [cmd, height] of [['long', 'high'], ['pass', 'low']]) {
    const { m, res } = received(cmd, false);
    assert.equal(res.reception, height);
    assert.equal(m.recv.height, height);
    assert.equal(m.recv.marker, null);
    assert.equal(m.turn, 0);
  }
});

// Plays the reception until the keeper comes out (`rush`) or stays on his line.
function played(cmd, marked, choice, rush) {
  for (let s = 1; s < 400; s++) {
    const { m } = received(cmd, marked), rng = makeRng(s * 31);
    const res = step(m, choice, rng);
    if (!!res.rush === rush) return { m, res };
  }
  throw new Error('never happened');
}

test('the reception finishes the turn of its pass', () => {
  const { m, res } = played('pass', false, { cmd: 'first' }, false);
  assert.ok(res.shot);
  assert.equal(res.height, 'low');
  assert.equal(m.recv, null);
  assert.equal(m.turn, 1);
});

test('commands depend on the height of the ball and on being marked', () => {
  assert.deepEqual(receptionCmds(received('long', true).m), ['header', 'volley', 'lay', 'trap']);
  assert.deepEqual(receptionCmds(received('pass', true).m), ['first', 'dummy', 'lay', 'trap']);
  assert.deepEqual(receptionCmds(received('pass', false).m), ['first', 'lay', 'trap']);
});

test('an unmarked trap keeps the ball; a marker can block or win it', () => {
  const free = played('pass', false, { cmd: 'trap' }, false);
  assert.equal(free.res.outcome, 'trap_ok');
  assert.equal(free.m.poss, 'home');
  const seen = new Set();
  for (let s = 1; s <= 200; s++) {
    const { m } = received('long', true);
    Object.assign(m.home.field[4].stats, { sho: 8, pow: 8, dri: 7, spd: 8 }); // whoever the seed puts there
    Object.assign(m.away.field[1].stats, { blk: 9, pow: 9 });
    const res = step(m, { cmd: s % 2 ? 'header' : 'trap' }, makeRng(s));
    assert.equal(res.defIdx, 1);
    seen.add(res.outcome);
  }
  assert.ok(seen.has('shot_blocked') && seen.has('trap_ok') && seen.has('trap_fail'), [...seen].join());
});

test('marking lowers the preview odds, which match the real ones', () => {
  const free = estimateAttack(received('pass', false).m, { cmd: 'first' }, { n: 600 });
  const { m } = received('pass', true);
  const marked = estimateAttack(m, { cmd: 'first' }, { n: 600 });
  assert.ok(marked.p < free.p, `${marked.p} < ${free.p}`);
  assert.equal(free.engName, null);
  let goals = 0;
  const N = 600;
  for (let s = 1; s <= N; s++) goals += step(received('pass', true).m, { cmd: 'first' }, makeRng(s * 977)).goal ? 1 : 0;
  assert.ok(Math.abs(goals / N - marked.p) < 0.08, `${goals / N} vs ${marked.p}`);
});

test('shot skills work on volleys and first-time shots, not headers', () => {
  const { m, rng } = received('long', false);
  const c = m.home.field[m.carrier];
  c.skills = ['drive_shot'];
  c.guts = c.maxGuts;
  assert.ok(usableSkills(m, 'home').some((u) => u.skill.id === 'drive_shot' && u.ok));
  assert.equal(step(m, { cmd: 'volley', skillId: 'drive_shot' }, rng).skillId, 'drive_shot');
  const h = received('long', false);
  h.m.home.field[h.m.carrier].skills = ['drive_shot'];
  assert.equal(step(h.m, { cmd: 'header', skillId: 'drive_shot' }, h.rng).skillId, null);
});

test('the player picks a counter when the opponent receives in the box', () => {
  const { m } = setup();
  m.poss = 'away';
  m.carrier = 4;
  put(m, 'away', 4, 12, 16);
  put(m, 'home', 1, 11, 20);
  m.recv = { height: 'high', marker: 1 };
  const rng = makeRng(3);
  for (const counter of ['air', 'block', 'press']) {
    const e = estimateDefense(m, counter);
    assert.ok(e.stop >= 0 && e.stop <= 1);
  }
  const res = step(m, { cmd: 'air' }, rng);
  assert.equal(res.side, 'away');
  assert.equal(res.defCmd, 'air');
  assert.ok(['header', 'volley', 'lay', 'trap'].includes(res.cmd));
  assert.equal(m.turn, 1);
});

test('a ball in the box can be laid off once, high or low, and the preview tells the real odds', () => {
  for (const cmd of ['long', 'pass']) {
    const scene = () => { const s = received(cmd, true); put(s.m, 'home', 3, 86, 9); return s.m; };
    const choice = { cmd: 'lay', aim: { x: 88, y: 9 } }, N = 500;
    const e = estimateAttack(scene(), choice, { n: 600 });
    assert.equal(e.shot, false);
    let ok = 0;
    for (let s = 1; s <= N; s++) {
      const m = scene(), res = step(m, choice, makeRng(s * 613));
      assert.ok(['pass_ok', 'pass_fail', 'gk_clear'].includes(res.outcome), res.outcome);
      if (res.outcome !== 'pass_ok') { assert.equal(m.recv, null); continue; }
      ok++;
      assert.equal(m.carrier, res.recvIdx);
      if (!m.recv) { assert.equal(m.turn, 1); continue; }
      assert.equal(m.turn, 0, 'still the same turn');
      assert.equal(res.reception, 'low');
      assert.ok(!receptionCmds(m).includes('lay'));
      step(m, { cmd: 'first' }, makeRng(s));
      assert.equal(m.recv, null);
      if (!m.set) assert.equal(m.turn, 1); // a corner belongs to the turn too
    }
    assert.ok(Math.abs(ok / N - e.p) < 0.08, `${ok / N} vs ${e.p}`);
    assert.ok(ok > N * 0.2 && ok < N * 0.95, `${ok / N}`);
  }
});

test('crosses are aimed inside the box, and only for a runner close enough', () => {
  const { m } = setup();
  put(m, 'home', 4, 75, 16);
  assert.ok(inBox('home', crossAim(m, 'home', 4)));
  put(m, 'home', 4, 60, 16);
  assert.equal(crossAim(m, 'home', 4), null);
});
