// A dead ball waits for the player: which stops count and which input starts play again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { restartOf, atKickoff, refSpot, isTrigger, kickOut, kickAt, KICK_WIND, walkAt, WALK, BLOW } from '../src/ui/restart.js';
import { newRun, chooseStarter, startMatch } from '../src/engine/run.js';
import { placeKickoff, attackP, dist, GOAL_KICK_ROOM } from '../src/engine/field.js';
import { step, setZone } from '../src/engine/match.js';
import { makeRng } from '../src/rng.js';

const play = { phase: 'play', set: null, recv: null };

test('goals, misses and saves stop play; everything else runs on', () => {
  for (const side of ['home', 'away']) assert.equal(restartOf(play, { side, goal: true, outcome: 'shot_goal' }), 'kickoff');
  assert.equal(restartOf(play, { outcome: 'shot_miss' }), 'goalkick');
  assert.equal(restartOf(play, { outcome: 'shot_saved' }), 'saved');
  for (const outcome of ['pass_ok', 'pass_fail', 'dribble_ok', 'dribble_fail', 'shot_blocked', 'shot_rebound']) assert.equal(restartOf(play, { outcome }), null);
  assert.equal(restartOf(play, null), null);
});

test('set pieces, half time and full time have their own menu', () => {
  assert.equal(restartOf({ ...play, set: { type: 'corner' } }, { outcome: 'shot_saved' }), null);
  for (const phase of ['half', 'ended']) assert.equal(restartOf({ ...play, phase }, { goal: true }), null);
});

test('any button starts play, moving the mouse or holding a key does not', () => {
  for (const ev of [{ type: 'key', action: 'left' }, { type: 'char', key: 'v' }, { type: 'other' }, { type: 'click' }]) assert.ok(isTrigger(ev));
  for (const ev of [{ type: 'move' }, { type: 'up' }, { type: 'down' }, { type: 'key', action: 'left', repeat: true }]) assert.ok(!isTrigger(ev));
});

test('a kick-off is recognised after loading, and the referee stands clear of everybody', () => {
  const run = newRun(5);
  chooseStarter(run, 0);
  run.node = run.map.floors[0][0];
  const m = startMatch(run);
  for (const side of ['home', 'away']) {
    placeKickoff(m, side);
    assert.ok(atKickoff(m));
    const s = refSpot(m);
    for (const p of [...m.f.p.home, ...m.f.p.away]) assert.ok(Math.hypot(p.x - s.x, p.y - s.y) > 4);
  }
  m.f.p[m.poss][m.carrier].x = 53;
  assert.ok(!atKickoff(m));
});

test('after a save or a wide shot the keeper kicks the ball to a random teammate, who always gets it', () => {
  const got = new Set();
  for (let s = 0; s < 400; s++) {
    const run = newRun(5);
    chooseStarter(run, 0);
    run.node = run.map.floors[0][0];
    const m = startMatch(run);
    m.live = true;
    m.noSet = m.noFouls = true;
    m.away.field[3].off = true; // nobody kicks it to a man who was sent off
    setZone(m, 3);
    const before = m.f.p.away.map((p) => ({ x: p.x, y: p.y }));
    const res = step(m, { cmd: 'shoot' }, makeRng(s));
    if (res.outcome !== 'shot_saved') { assert.equal(m.kick, null); continue; }
    assert.deepEqual({ side: m.kick.side, to: m.kick.to }, { side: 'away', to: m.carrier });
    const { x, y } = m.kick.from.away[1], was = (res.tackle?.who === 1 ? res.tackle : res.duels.find((o) => o.idx === 1) ?? (res.short?.who === 1 ? res.short : null))?.to ?? before[1]; // (whoever went for it is where that took him)
    assert.deepEqual({ x, y }, was, 'where they were, for the walk back');
    assert.equal(m.poss, 'away');
    assert.ok([1, 2, 4].includes(m.carrier));
    const to = m.f.p.away[m.carrier];
    m.f.p.away.forEach((p, i) => { if (i && !m.away.field[i].off) assert.equal(p.stun, 0); });
    m.f.p.home.forEach((p, i) => { if (i) { assert.ok(p.x <= 56, 'the others are back in their half'); assert.ok(dist(p, to) >= GOAL_KICK_ROOM - 0.1, 'and give him room'); } });
    assert.ok(attackP('away', m.f.p.away[0].x) < 6, 'the keeper is in his goal');
    got.add(m.carrier);
    step(m, { cmd: 'tackle' }, makeRng(s));
    assert.ok(!m.kick || m.last.outcome.startsWith('shot_'));
  }
  assert.deepEqual([...got].sort(), [1, 2, 4]);
});

test('the kick: he swings first, then the ball flies all the way and never back', () => {
  const k = kickOut({ x: 96, y: 16 }, { x: 40, y: 5 });
  assert.equal(kickAt(k, KICK_WIND).u, 0);
  let u = 0;
  for (let t = 0; t <= k.dur; t += 0.02) { const b = kickAt(k, t); assert.ok(b.u >= u); u = b.u; }
  const end = kickAt(k, k.dur);
  assert.ok(Math.abs(end.x - 40) < 1e-9 && Math.abs(end.y - 5) < 1e-9);
  assert.ok(k.dur < 2.5);
});

test('the walk back to the places ends where it should, and the whistle hurries it up', () => {
  const a = { x: 90, y: 5 }, b = { x: 40, y: 16 };
  assert.deepEqual({ x: walkAt(a, b, { t: 0, blow: null }).x, vx: Math.sign(walkAt(a, b, { t: 0.1, blow: null }).vx) }, { x: 90, vx: -1 });
  for (const w of [{ t: WALK, blow: null }, { t: 0.4, blow: BLOW }]) { const p = walkAt(a, b, w); assert.deepEqual({ x: p.x, y: p.y, still: !p.vx }, { x: 40, y: 16, still: true }); }
});
