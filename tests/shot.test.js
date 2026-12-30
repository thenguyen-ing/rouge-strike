// Shots: the bodies in the lane, the force of the ball, and the timing of the animation built from it.
import test from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, startMatch, chooseStarter } from '../src/engine/run.js';
import { step, shotLane, forceTier, miracleOdds, TEAR } from '../src/engine/match.js';
import { estimateAttack } from '../src/engine/preview.js';
import { syncZone } from '../src/engine/field.js';
import { shotTimeline, ballAt } from '../src/ui/shot_timeline.js';

// striker at (78, 16), engaged defender next to him, the others out of the way
function setup(seed = 1, wall = 0) {
  const run = newRun(seed);
  chooseStarter(run, 0);
  run.node = { id: 'shot', kind: 'match', floor: 0 };
  const m = startMatch(run);
  m.noFouls = m.noSet = true;
  m.live = true;
  m.poss = 'home';
  m.carrier = 4;
  Object.assign(m.f.p.home[4], { x: 78, y: 16 });
  m.f.p.away.forEach((p, i) => { if (i) Object.assign(p, { x: 40, y: 2 + i }); });
  Object.assign(m.f.p.away[1], { x: 80, y: 18 });
  m.eng = 1;
  for (let i = 0; i < wall; i++) { // cover both corners, so there is no way round
    Object.assign(m.f.p.away[2 + i], { x: 86 + i * 5, y: 16 });
    Object.assign(m.away.field[2 + i].stats, { blk: 13, pow: 11 }); // good enough to stop some
  }
  syncZone(m);
  return m;
}

test('the lane lists only able opponents near the line, nearest first, never the keeper or the engaged one', () => {
  const m = setup(1, 2);
  const lane = shotLane(m, 'home', 1);
  assert.deepEqual(lane.men.map((o) => o.idx), [2, 3]);
  assert.ok(lane.men[0].t < lane.men[1].t);
  m.f.p.away[2].stun = 3;
  assert.deepEqual(shotLane(m, 'home', 1).men.map((o) => o.idx), [3]);
  m.f.p.away[3].x = 70; // behind the shooter
  assert.equal(shotLane(m, 'home', 1).men.length, 0);
});

test('the shooter picks the corner with fewer bodies in the way', () => {
  const m = setup();
  Object.assign(m.f.p.away[2], { x: 92, y: 13.5 });
  assert.equal(shotLane(m, 'home', 1).to.y, 19);
  m.f.p.away[2].y = 18.5;
  assert.equal(shotLane(m, 'home', 1).to.y, 13);
});

test('bodies in the lane lower the odds, and the preview names them', () => {
  const open = estimateAttack(setup(), { cmd: 'shoot' }, { n: 1500 });
  const crowd = estimateAttack(setup(1, 2), { cmd: 'shoot' }, { n: 1500 });
  assert.ok(crowd.goal < open.goal, `${crowd.goal} vs ${open.goal}`);
  assert.ok(crowd.blockBy.some((b) => b.idx > 1));
  assert.ok(Math.abs(crowd.blockBy.reduce((v, b) => v + b.p, 0) - crowd.blocked) < 1e-6);
});

test('the preview matches real shots through a crowd', slow, () => {
  const N = 1500;
  let goals = 0;
  const est = estimateAttack(setup(1, 2), { cmd: 'shoot' }, { n: 3000 }).goal;
  for (let s = 0; s < N; s++) if (step(setup(1, 2), { cmd: 'shoot' }, makeRng(s * 17 + 3)).goal) goals++;
  assert.ok(Math.abs(goals / N - est) < 0.05, `real ${goals / N} vs ${est}`);
});

test('whoever blocks gets the ball; men blown away are stunned; only a skill tears the net', slow, () => {
  const seen = new Set();
  for (let s = 0; s < 1500; s++) {
    const m = setup(1, 2);
    const c = m.home.field[4];
    c.skills = ['drive_shot'];
    c.stats.sho = 8 + (s % 14);
    if (s % 3 === 0) Object.assign(m.away.field[0].stats, { cat: 18, tec: 14 }); // a keeper good enough to parry some of the hard ones
    const res = step(m, { cmd: 'shoot', skillId: s % 2 ? 'drive_shot' : undefined }, makeRng(s));
    if (res.outcome === 'tackled') continue; // he never got to shoot
    if (res.blocked) {
      assert.equal(m.carrier, res.blockIdx);
      assert.equal(res.duels.at(-1).won, false);
      seen.add(res.blockIdx === 1 ? 'marker' : 'lane');
    } else assert.ok(res.duels.every((d) => d.won));
    for (const d of res.duels) {
      assert.equal(d.tier, forceTier(d.won ? d.ratio : 1 / d.ratio));
      if (d.won && d.tier >= 2 && (res.blocked || res.outcome === 'shot_rebound')) { assert.ok(m.f.p.away[d.idx].stun > 0); seen.add('blown'); }
    }
    if (res.netTorn) { seen.add('torn'); assert.ok(res.goal && res.skillId && res.keeper.ratio >= TEAR); }
  }
  assert.deepEqual([...seen].sort(), ['blown', 'lane', 'marker', 'torn']);
});

test('a keeper always has a chance: a shot that beats him can still be saved, and then he counts as the winner', () => {
  assert.ok(Math.abs(miracleOdds(1) - 0.35) < 1e-9 && Math.abs(miracleOdds(2) - 0.2) < 1e-9 && miracleOdds(9) === 0.08);
  let miracles = 0;
  for (let s = 0; s < 1000; s++) {
    const m = setup();
    Object.assign(m.home.field[4].stats, { sho: 20, pow: 20 });
    const res = step(m, { cmd: 'shoot' }, makeRng(s));
    if (!res.keeper?.miracle) continue;
    miracles++;
    assert.ok(!res.goal && !res.keeper.won && res.keeper.ratio < 1);
  }
  assert.ok(miracles > 60 && miracles < 350, `${miracles}`);
});

test('timeline: the ball only goes forward, slows at every man, and ends where the result says', () => {
  for (let s = 0; s < 400; s++) {
    const m = setup(1, s % 3);
    m.home.field[4].skills = ['curve_shot'];
    const res = step(m, { cmd: 'shoot', skillId: s % 2 ? 'curve_shot' : undefined }, makeRng(s));
    if (res.outcome === 'tackled') continue;
    const tl = shotTimeline(res, res.skillId ? 'curve' : undefined);
    assert.equal(tl.stops.length, res.duels.length + (res.keeper ? 1 : 0));
    assert.ok(tl.stops.filter((q) => q.full).length <= 2);
    assert.ok(tl.dur < 8, `too long: ${tl.dur}`);
    let u = 0;
    for (let t = 0; t <= tl.end + 0.1; t += 0.02) {
      const b = ballAt(tl, t);
      assert.ok(b.u >= u - 1e-9 && b.u <= 1);
      u = b.u;
    }
    assert.ok(res.goal || res.outcome === 'shot_miss' ? u === 1 : u < 1);
  }
});
