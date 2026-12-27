// Fouls, cards, sending-off, stuns and set pieces.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, chooseStarter, startMatch, availableNodes, pickNode } from '../src/engine/run.js';
import { step, beginBattle, swapInTeam, passTargets, startSecondHalf, inBox, prepareTurn, setCmds, SET_ATK } from '../src/engine/match.js';
import { book, rollFoul, foulChance, forfeits, isStunned, STUN } from '../src/engine/rules.js';
import { placeSetPiece } from '../src/engine/setpiece.js';
import { stepField, attackP } from '../src/engine/field.js';
import { estimateAttack, estimateDefense } from '../src/engine/preview.js';
import { autoPlayMatch } from '../src/engine/ai.js';

function fresh(seed = 7) {
  const run = newRun(seed);
  chooseStarter(run, 0);
  pickNode(run, availableNodes(run)[0].id);
  return startMatch(run);
}

function award(m, side, type, at) {
  const { marker } = placeSetPiece(m, side, type, at);
  m.set = { type, side, at, marker };
  m.eng = marker;
  prepareTurn(m, makeRng(1));
  return m;
}

// Home defends a dribble at (x, 16) by a tackle; repeats until `want(res)` holds.
function duel(x, want, prep = () => {}) {
  for (let s = 1; s < 3000; s++) {
    const m = fresh();
    m.live = true;
    m.poss = 'away';
    m.carrier = 4;
    Object.assign(m.f.p.away[4], { x, y: 16 });
    Object.assign(m.f.p.home[1], { x: x - 2, y: 16 });
    prep(m);
    beginBattle(m, makeRng(s), 1);
    m.pending.atk = { cmd: 'dribble' };
    const res = step(m, { cmd: 'tackle' }, makeRng(s));
    if (want(res)) return { m, res };
  }
  throw new Error('never happened');
}

test('two yellows or one red send a player off', () => {
  const p = { name: 'A' };
  assert.equal(book(p, 'yellow'), 'yellow');
  assert.ok(!p.off);
  assert.equal(book(p, 'yellow'), 'second');
  assert.ok(p.off);
  const q = { name: 'B' };
  assert.equal(book(q, 'red'), 'red');
  assert.ok(q.off);
});

test('rough players foul more; blocks, interceptions and keepers never do', () => {
  assert.ok(foulChance({ agg: 1.4 }, false) > foulChance({ agg: 0.6 }, false));
  assert.ok(foulChance({ agg: 1 }, false) > foulChance({ agg: 1 }, true));
  const rng = makeRng(1);
  const cards = new Set();
  for (let i = 0; i < 4000; i++) {
    assert.equal(rollFoul({ agg: 1.4 }, 1, 'block', false, null, rng), null);
    assert.equal(rollFoul({ agg: 1.4 }, 0, 'tackle', false, null, rng), null);
    const f = rollFoul({ agg: 1.4 }, 1, 'tackle', false, null, rng);
    if (f) cards.add(f.card);
  }
  assert.deepEqual([...cards].map(String).sort(), ['null', 'red', 'yellow']);
});

test('a foul outside the box is a free kick, inside it a penalty, in the same turn', () => {
  const out = duel(40, (r) => r.foul);
  assert.equal(out.m.set.type, 'freekick');
  assert.equal(out.m.poss, 'away');
  assert.equal(out.m.turn, 0);
  const box = duel(10, (r) => r.foul);
  assert.ok(box.res.foul.penalty);
  assert.equal(box.m.set.type, 'penalty');
  step(box.m, { cmd: 'dive_top' }, makeRng(4));
  assert.equal(box.m.set?.type === 'penalty', false);
});

test('the loser of a duel is stunned: he cannot move, press or receive', () => {
  const plain = (k) => Object.assign(k.home.field[1], { skills: [], stats: { dri: 4, sho: 3, pas: 5, tac: 7.5, blk: 9, int: 9, spd: 6, pow: 9, tec: 6 } }); // a plain defender: either side can win
  const { m } = duel(40, (r) => r.outcome === 'dribble_ok', plain);
  const pl = m.f.p.home[1];
  assert.equal(pl.stun, STUN);
  const { x, y } = pl;
  m.f.ctrl = 1;
  for (let t = 0; t < 1; t += 0.05) stepField(m, 0.05, { dx: 1, dy: 0 }, makeRng(2));
  assert.equal(pl.x, x);
  assert.equal(pl.y, y);
  assert.notEqual(m.f.ctrl, 1);
  assert.ok(isStunned(m, 'home', 1));
  const lost = duel(40, (r) => r.outcome === 'dribble_fail', plain);
  assert.equal(lost.m.f.p.away[4].stun, STUN);
});

test('a sent-off player leaves the match for good', () => {
  const { m, res } = duel(40, (r) => r.foul?.card === 'second', (k) => { k.home.field[1].yellow = 1; });
  assert.ok(m.home.field[1].off);
  assert.ok(res.lines.some((l) => /SENT OFF/.test(l)));
  assert.ok(m.f.p.home[1].x < 0);
  assert.equal(swapInTeam(m.home, 1, 2).ok, false);
  m.poss = 'home';
  m.carrier = 2;
  assert.ok(!passTargets(m, 'home').some((t) => t.i === 1));
  m.half = 1;
  startSecondHalf(m, makeRng(1));
  assert.ok(m.f.p.home[1].x < 0);
});

test('losing more than half of the team loses the match at once', () => {
  const two = fresh();
  two.home.field[2].off = two.home.field[3].off = true;
  assert.equal(forfeits(two.home), false);
  const { m } = duel(40, (r) => r.foul?.card === 'red', (k) => { k.home.field[2].off = k.home.field[3].off = true; });
  assert.equal(m.phase, 'ended');
  assert.equal(m.winner, 'away');
  assert.equal(m.forfeit, 'home');
});

test('matches with players missing on both sides still finish', () => {
  for (let s = 1; s <= 40; s++) {
    const m = fresh(s);
    m.home.field[1 + (s % 4)].off = true;
    m.home.field[1 + ((s + 1) % 4)].off = true;
    m.away.field[1 + ((s >> 2) % 4)].off = true;
    autoPlayMatch(m, makeRng(s));
    assert.equal(m.phase, 'ended');
    assert.ok(!m.home.field[m.carrier]?.off || m.poss !== 'home');
  }
});

test('penalty: the keeper can only save a shot on the side he picked', () => {
  const run = (dive) => {
    const n = { goal: 0, saved: 0 };
    for (let s = 1; s <= 400; s++) {
      const m = award(fresh(), 'away', 'penalty', { x: 8, y: 16 });
      m.pending.atk = { cmd: 'pk_top' };
      const r = step(m, { cmd: dive }, makeRng(s * 13));
      if (r.goal) n.goal++;
      if (r.saved) n.saved++;
    }
    return n;
  };
  assert.equal(run('dive_bot').saved, 0);
  const right = run('dive_top');
  assert.ok(right.saved > 80 && right.goal > 20, JSON.stringify(right));
});

test('set pieces: valid commands, positions on the pitch and usable previews', () => {
  for (const [type, at] of [['freekick', { x: 70, y: 8 }], ['corner', { x: 99, y: 30 }], ['penalty', { x: 90, y: 14 }]]) {
    const m = award(fresh(), 'home', type, at);
    for (const cmd of setCmds(m)) {
      assert.ok(SET_ATK[type].includes(cmd));
      const e = estimateAttack(m, { cmd, target: passTargets(m, 'home')[0].i });
      assert.ok(e.p >= 0 && e.p <= 1);
    }
    for (const s of ['home', 'away']) for (const p of m.f.p[s]) assert.ok(p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 32);
    const d = award(fresh(), 'away', type, { x: 100 - at.x, y: at.y });
    assert.ok(estimateDefense(d, d.set.type === 'penalty' ? 'dive_mid' : 'intercept').stop >= 0);
  }
  const far = award(fresh(), 'home', 'freekick', { x: 30, y: 8 });
  assert.ok(!setCmds(far).includes('shoot'));
  const pen = award(fresh(), 'home', 'penalty', { x: 90, y: 14 });
  assert.ok(pen.f.p.home.every((p, i) => i === pen.carrier || !inBox('home', p)));
  assert.ok(attackP('home', pen.f.p.home[pen.carrier].x) > 84);
});

test('a tackle shows its foul risk in the preview', () => {
  const m = fresh();
  m.poss = 'away';
  m.carrier = 4;
  Object.assign(m.f.p.away[4], { x: 40, y: 16 });
  beginBattle(m, makeRng(3), 1);
  assert.ok(estimateDefense(m, 'tackle').foul > 0);
  assert.equal(estimateDefense(m, 'block').foul, 0);
});
