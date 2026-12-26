import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, startMatch, chooseStarter } from '../src/engine/run.js';
import {
  step, beginBattle, wallPartner, passRange, usableSkills, setZone, prepareTurn, passCutters, aiInitiate, lobHeight, FLIGHT,
} from '../src/engine/match.js';
import { stepField, FW, FH, dist, contactChance } from '../src/engine/field.js';
import { estimateAttack, estimateDefense, estimatePass } from '../src/engine/preview.js';
import { SKILLS } from '../src/data/skills.js';

function fresh(seed = 1) {
  const run = newRun(seed);
  chooseStarter(run, 0);
  run.node = { id: 'n', kind: 'match', floor: 0 };
  const m = startMatch(run);
  return { run, m };
}
// move every opponent far away from the middle of the pitch
const clearOpp = (m) => m.f.p.away.forEach((p, i) => { p.x = 90; p.y = 2 + i * 6; });

test('field: both teams have 5 players inside the pitch and the carrier starts at the centre', () => {
  const { m } = fresh();
  for (const s of ['home', 'away']) {
    assert.equal(m.f.p[s].length, 5);
    for (const p of m.f.p[s]) assert.ok(p.x >= 0 && p.x <= FW && p.y >= 0 && p.y <= FH);
  }
  const c = m.f.p.home[m.carrier];
  assert.deepEqual([c.x, c.y], [50, 16]);
  for (const p of m.f.p.away) assert.ok(dist(p, c) > 8, 'kick-off: nobody on top of the ball');
});

test('field: input moves the carrier, the zone follows the position', () => {
  const { m } = fresh();
  m.live = true;
  clearOpp(m);
  const rng = makeRng(1);
  const x0 = m.f.p.home[m.carrier].x;
  for (let i = 0; i < 60; i++) stepField(m, 1 / 60, { dx: 1, dy: 0 }, rng);
  assert.ok(m.f.p.home[m.carrier].x > x0 + 5, 'moved right');
  setZone(m, 3);
  assert.equal(m.zone, 3);
  setZone(m, 0);
  assert.equal(m.zone, 0);
});

test('field: touching a defender starts a battle or slips past', () => {
  const { m } = fresh(3);
  m.live = true;
  const car = m.f.p.home[m.carrier];
  const d = m.f.p.away[2];
  d.x = car.x + 3;
  d.y = car.y;
  m.f.shield = 0;
  const evs = stepField(m, 1 / 60, {}, makeRng(9));
  assert.ok(evs.some((e) => e.type === 'contact' || e.type === 'slip'));
  const ch = contactChance(m, 'home', m.carrier, 'away', 2);
  assert.ok(ch >= 0.3 && ch <= 0.85);
});

test('field: simulated play stays in bounds with no NaN', () => {
  const { m, run } = fresh(5);
  m.live = true;
  const rng = makeRng(2);
  for (let i = 0; i < 3000 && m.phase === 'play'; i++) {
    const evs = stepField(m, 1 / 60, m.poss === 'home' ? { dx: 1, dy: 0 } : {}, rng);
    for (const e of evs) {
      if (e.type === 'contact') {
        beginBattle(m, run.rng, e.def);
        step(m, m.poss === 'home' ? { cmd: 'dribble' } : { cmd: 'tackle' }, rng);
      }
    }
  }
  for (const s of ['home', 'away']) for (const p of m.f.p[s]) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    assert.ok(p.x >= 0 && p.x <= FW && p.y >= 0 && p.y <= FH);
  }
});

function passSuccess(aimFor, tweak, n = 300) {
  let ok = 0;
  for (let s = 0; s < n; s++) {
    const { m } = fresh(100 + s);
    clearOpp(m);
    tweak?.(m);
    const res = step(m, { cmd: 'pass', aim: aimFor(m) }, makeRng(s));
    if (res.outcome === 'pass_ok') ok++;
  }
  return ok / n;
}

test('pass: a defender standing on the lane cuts passes far more often than an empty lane', () => {
  const target = (m) => ({ x: m.f.p.home[3].x, y: m.f.p.home[3].y });
  const clear = passSuccess(target);
  const blocked = passSuccess(target, (m) => {
    const c = m.f.p.home[m.carrier], t = m.f.p.home[3];
    m.f.p.away[1].x = (c.x + t.x) / 2;
    m.f.p.away[1].y = (c.y + t.y) / 2;
  });
  assert.ok(clear > 0.7, `clear lane ${clear}`);
  assert.ok(blocked < clear - 0.25, `blocked ${blocked} vs clear ${clear}`);
});

test('pass: aiming at empty space nobody can reach rarely completes', () => {
  const space = passSuccess((m) => { const c = m.f.p.home[m.carrier]; return { x: c.x + 8, y: 2 }; }, (m) => {
    m.f.p.home.forEach((p, i) => { if (i !== m.carrier) { p.x = 5; p.y = 30; } });
  });
  assert.ok(space < 0.3, `space ${space}`);
});

test('pass: a lob flies over a defender standing on the line', () => {
  let ok = 0;
  const n = 200;
  for (let s = 0; s < n; s++) {
    const { m } = fresh(400 + s);
    m.home.field[m.carrier].stats = { ...m.home.field[m.carrier].stats, pas: 9, tec: 10 }; // the same passer in every match
    m.away.field.forEach((p) => { p.stats.int = 4; p.stats.tec = 10; }); // and the same defenders, whatever the first stage is tuned to
    clearOpp(m);
    const c = m.f.p.home[m.carrier], t = m.f.p.home[4];
    m.f.p.away[1].x = (c.x + t.x) / 2;
    m.f.p.away[1].y = (c.y + t.y) / 2;
    const res = step(m, { cmd: 'long', aim: { x: t.x, y: t.y } }, makeRng(s));
    if (res.outcome === 'pass_ok') ok++;
    assert.ok(res.path.lob);
  }
  assert.ok(ok / n > 0.6, `lob ${ok / n}`);
});

test('pass: results expose geometry for the animation', () => {
  const { m } = fresh(7);
  const res = step(m, { cmd: 'pass', target: 3 }, makeRng(1));
  assert.ok(res.path && res.path.from && res.path.to);
  assert.ok(Array.isArray(res.near));
  assert.equal(res.pos0.home.length, 5);
  assert.ok(res.outcome === 'pass_ok' ? res.recvIdx != null : res.cutIdx != null);
});

test('through pass has a longer range than a plain pass but shorter than a lob', () => {
  assert.ok(passRange('pass', SKILLS.through_pass) > passRange('pass', null));
  assert.ok(passRange('long', null) > passRange('pass', SKILLS.through_pass));
});

test('wall pass (1-2): needs a partner, moves the carrier past the defender on success', () => {
  let ok = 0, fail = 0;
  for (let s = 0; s < 120; s++) {
    const { m, run } = fresh(700 + s);
    const mate = wallPartner(m, 'home');
    assert.ok(mate !== null && mate !== m.carrier && mate !== 0);
    const car = m.f.p.home[m.carrier];
    const d = m.f.p.away[2];
    d.x = car.x + 4;
    d.y = car.y;
    m.noFouls = true; // only the duel is measured here
    beginBattle(m, run.rng, 2);
    const x0 = car.x;
    const res = step(m, { cmd: 'wall', target: mate }, makeRng(s));
    assert.ok(res.outcome === 'wall_ok' || res.outcome === 'wall_fail');
    if (res.outcome === 'wall_ok') {
      ok++;
      assert.equal(m.poss, 'home');
      assert.ok(m.f.p.home[m.carrier].x > x0);
    } else {
      fail++;
      assert.equal(m.poss, 'away');
    }
  }
  assert.ok(ok > 10 && fail > 10, `wall ok ${ok} fail ${fail}`);
});

test('wall pass beats a tackle more often than an intercept (the counter matters)', () => {
  const { m } = fresh(900);
  const car = m.f.p.home[m.carrier];
  m.f.p.away[2].x = car.x + 4;
  m.f.p.away[2].y = car.y;
  m.eng = 2;
  const e = estimateAttack(m, { cmd: 'wall' });
  assert.ok(e.byCounter.tackle > e.byCounter.intercept, `tackle ${e.byCounter.tackle} intercept ${e.byCounter.intercept}`);
});

test('preview odds match what the engine really does (dribble)', () => {
  const N = 800;
  let ok = 0;
  let est = 0;
  for (let s = 0; s < N; s++) {
    const { m, run } = fresh(2000);
    const car = m.f.p.home[m.carrier];
    m.f.p.away[2].x = car.x + 4;
    m.f.p.away[2].y = car.y;
    m.noFouls = true;
    beginBattle(m, run.rng, 2);
    if (s === 0) est = estimateAttack(m, { cmd: 'dribble' }).p;
    const res = step(m, { cmd: 'dribble' }, makeRng(s * 31 + 7));
    if (res.outcome === 'dribble_ok') ok++;
  }
  assert.ok(Math.abs(ok / N - est) < 0.07, `real ${ok / N} vs estimate ${est}`);
});

test('preview: shot odds add up and defence odds are probabilities', () => {
  const { m } = fresh(12);
  setZone(m, 3);
  m.eng = 1;
  const e = estimateAttack(m, { cmd: 'shoot' });
  assert.ok(Math.abs(e.goal + e.blocked + e.saved + e.rebound - 1) < 1e-6);
  assert.ok(e.atkStats.length >= 1 && e.defStats.length >= 1);
  const p = estimatePass(m, 'pass', null, { x: 90, y: 16 });
  assert.ok(p.p >= 0 && p.p <= 1);
  m.poss = 'away';
  m.carrier = 2;
  prepareTurn(m, makeRng(1));
  m.eng = 1;
  for (const c of ['tackle', 'intercept', 'block']) {
    const d = estimateDefense(m, c);
    assert.ok(d.stop >= 0 && d.stop <= 1);
  }
});

test('skills: through pass / one-two are usable pass-type skills', () => {
  const { m } = fresh(15);
  m.home.field[m.carrier].skills = ['through_pass', 'one_two'];
  const u = usableSkills(m, 'home');
  assert.equal(u.length, 2);
  assert.ok(u.every((x) => x.ok));
  assert.equal(SKILLS.through_pass.through, true);
});

// home carrier at (30,16) plays the ball 40 units forward; one opponent stands at (x,y)
function cutters(x, y, lob, reader = null) {
  const { m } = fresh();
  m.f.p.away.forEach((p) => { p.x = 95; p.y = 1; });
  Object.assign(m.f.p.away[2], { x, y });
  Object.assign(m.f.p.home[m.carrier], { x: 30, y: 16 });
  return passCutters(m, 'home', { x: 30, y: 16 }, { x: 70, y: 16 }, lob, reader);
}

test('pass: only opponents in the path count, never one behind or beside the passer', () => {
  for (const lob of [false, true]) {
    for (const [x, y] of [[27, 16], [29, 17], [30, 14], [50, 22]]) {
      assert.deepEqual(cutters(x, y, lob), [], `${x},${y}`);
      assert.deepEqual(cutters(x, y, lob, 2), [], `${x},${y} after calling INTERCEPT`);
    }
  }
  assert.equal(cutters(50, 16, false).length, 1);
  assert.ok(cutters(50, 16, false)[0].grip > cutters(50, 18, false)[0].grip);
});

test('pass: a lob can be cut while it is low, never at its highest point', () => {
  for (let len = 5; len <= 80; len += 5) assert.ok(lobHeight(0.5, len) > 1);
  assert.ok(cutters(50, 16, true)[0].over);
  for (const x of [33, 67]) assert.ok(!cutters(x, 16, true)[0].over && cutters(x, 16, true)[0].grip > 0.5, `at ${x}`);
  assert.ok(cutters(70, 16 + FLIGHT.drop, true).length, 'men around the landing spot have time to get there');
});

test('pass: a lob cut on the way is taken where the defender stands', () => {
  let cut = 0;
  for (let s = 0; s < 60; s++) {
    const { m } = fresh(50);
    m.f.p.away.forEach((p) => { p.x = 95; p.y = 1; });
    Object.assign(m.f.p.home[m.carrier], { x: 30, y: 16 });
    Object.assign(m.f.p.away[2], { x: 33, y: 16 });
    m.live = true;
    const res = step(m, { cmd: 'long', aim: { x: 70, y: 16 } }, makeRng(s));
    if (res.why === 'cut' && res.cutIdx === 2) { cut++; assert.ok(res.cutAt.x < 36); }
  }
  assert.ok(cut > 10, `cut ${cut}`);
});

test('AI: a carrier with nowhere left to run plays the ball at once', () => {
  for (const [i, p] of [[1, 64], [4, 88], [0, 14]]) for (let s = 1; s <= 25; s++) {
    const { m } = fresh(s);
    m.live = true;
    m.poss = 'away';
    m.carrier = i;
    m.away.field.forEach((q) => { q.tendency = 'balanced'; });
    Object.assign(m.f.p.away[i], { x: 100 - p, y: 16 });
    m.f.p.home.forEach((q) => { q.x = 99; q.y = 1; });
    const rng = makeRng(s);
    let t = 0, acted = false;
    while (t < 1.2 && !acted) {
      t += 0.05;
      m.f.p.home.forEach((q) => { q.x = 99; q.y = 1; });
      for (const e of stepField(m, 0.05, {}, rng)) if (e.type === 'think') acted = aiInitiate(m, rng, e.must);
    }
    assert.ok(acted, `player ${i} stood still`);
    assert.notEqual(m.pending.atk.cmd, 'dribble');
  }
});
