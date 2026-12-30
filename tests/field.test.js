import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, startMatch, chooseStarter } from '../src/engine/run.js';
import {
  step, beginBattle, wallPartner, passRange, usableSkills, setZone, prepareTurn, passCutters, aiInitiate, lobHeight, FLIGHT,
} from '../src/engine/match.js';
import { stepField, FW, FH, dist, pressRadius, pressTime } from '../src/engine/field.js';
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

// home carrier with one defender near him, everybody else far away; `run` = what each step does to the defender
function closing(run, { secs = 3, gap = 3, i = 1 } = {}) {
  const { m } = fresh(3);
  m.live = true;
  const car = m.f.p.home[m.carrier], d = m.f.p.away[i], dt = 1 / 60;
  Object.assign(d, { x: car.x + gap, y: car.y });
  m.f.shield = 0;
  for (let t = 0; t < secs; t += dt) {
    m.f.p.away.forEach((p, j) => { if (j !== i) Object.assign(p, { x: 99, y: 1 + j }); });
    run(d, car, dt, t);
    const evs = stepField(m, dt, {}, makeRng(9));
    if (evs.some((e) => e.type === 'contact')) return { t, m, d };
  }
  return { t: null, m, d };
}

test('closing down: a face-off starts after a moment in reach, not at the first touch, and nobody is stunned by it', () => {
  const { t, m, d } = closing(() => {});
  assert.ok(t > 0.15 && t < 1, `after ${t}`);
  assert.equal(d.stun, 0);
  const all = (T) => T.field.filter((p) => p.pos !== 'GK');
  for (const p of [...all(m.home), ...all(m.away)]) { const r = pressTime(m.home.field[m.carrier], p); assert.ok(r >= 0.3 && r <= 0.9); }
  const same = { stats: { ...m.away.field[1].stats } };
  assert.ok(pressRadius({ ...same, role: 'DF' }) > pressRadius({ ...same, role: 'MF' }) && pressRadius({ ...same, role: 'MF' }) > pressRadius({ ...same, role: 'FW' }));
});

test('closing down: nothing happens out of reach or while the carrier gets away, and the clock comes back slowly', () => {
  assert.equal(closing((d, car) => Object.assign(d, { x: car.x + 14, y: car.y })).t, null);
  assert.equal(closing((d, car, dt, t) => Object.assign(d, { x: car.x + 2.5 + t * 6, y: car.y }), { secs: 0.7 }).t, null);
  let low = null;
  const { d } = closing((p, car, dt, t) => { if (t > 0.12) { low ??= p.cd; Object.assign(p, { x: car.x + 30, y: car.y }); } }, { secs: 0.3, gap: 5 });
  assert.ok(low > 0 && (d.cd === null || d.cd > low), `${low} -> ${d.cd}`);
});

test('a keeper in a face-off is stronger than on paper; beaten, he lies on the ground and cannot stop a shot', () => {
  let won = 0, down = 0;
  for (let s = 0; s < 300; s++) {
    const { m } = fresh(7);
    m.live = true;
    m.noFouls = m.noSet = true;
    const c = m.f.p.home[4];
    m.carrier = 4;
    Object.assign(m.home.field[4].stats, { dri: 8.5, spd: 10 });
    Object.assign(c, { x: 88, y: 16 });
    m.f.p.away.forEach((p, i) => Object.assign(p, i ? { x: 40, y: 2 + i } : { x: 92, y: 16 }));
    beginBattle(m, makeRng(s), 0);
    assert.equal(m.eng, 0);
    const res = step(m, { cmd: 'dribble' }, makeRng(s));
    if (res.outcome !== 'dribble_ok') { won++; assert.equal(m.carrier, 0); continue; }
    assert.ok(m.f.p.away[0].stun > 0);
    const shot = step(m, { cmd: 'shoot' }, makeRng(s + 1));
    assert.ok(shot.gkDown && shot.goal);
    down++;
  }
  assert.ok(won > down && down > 5, `keeper ${won}, striker ${down}`);
});

test('a pass or a 1-2 past the keeper in a face-off never puts him on the ground', () => {
  const seen = {};
  for (const cmd of ['pass', 'long', 'wall']) for (let s = 0; s < 150; s++) {
    const { m } = fresh(7);
    m.live = m.noFouls = m.noSet = m.noRecv = true;
    m.carrier = 4;
    Object.assign(m.home.field[4].stats, { pas: 14, tec: 14 });
    Object.assign(m.f.p.home[4], { x: 80, y: 16 });
    Object.assign(m.f.p.home[3], { x: 76, y: 24 });
    m.f.p.away.forEach((p, i) => Object.assign(p, i ? { x: 40, y: 2 + i } : { x: 83, y: 16 }));
    beginBattle(m, makeRng(s), 0);
    const res = step(m, { cmd, target: 3 }, makeRng(s));
    if (!res.outcome.endsWith('_ok')) continue;
    seen[cmd] = (seen[cmd] ?? 0) + 1;
    assert.equal(m.f.p.away[0].stun, 0, cmd);
  }
  assert.ok(seen.pass > 5 && seen.long > 5 && seen.wall > 5, JSON.stringify(seen));
});

test('a man who throws himself at a pass and misses is stunned', () => {
  let missed = 0;
  for (let s = 0; s < 200; s++) {
    const { m } = fresh(100 + s);
    m.live = true;
    clearOpp(m);
    const c = m.f.p.home[m.carrier], t = m.f.p.home[3];
    Object.assign(m.f.p.away[1], { x: (c.x + t.x) / 2, y: (c.y + t.y) / 2 });
    const res = step(m, { cmd: 'pass', aim: { x: t.x, y: t.y } }, makeRng(s));
    const o = res.near.find((n) => n.idx === 1);
    if (o && !o.caught && res.outcome === 'pass_ok') { missed++; assert.ok(m.f.p.away[1].stun > 0); }
    assert.equal(m.f.p[m.poss][m.carrier].stun, 0, 'the man on the ball is on his feet');
  }
  assert.ok(missed > 5);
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
    assert.ok(!res.path || res.path.lob); // (no path: tackled before he could play it)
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
  for (let s = 0; s < 240; s++) {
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
    assert.ok(['wall_ok', 'wall_fail', 'tackled'].includes(res.outcome));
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
  assert.ok(Math.abs(e.goal + e.tackled + e.blocked + e.saved + e.rebound - 1) < 1e-6);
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
  for (let s = 0; s < 120; s++) {
    const { m } = fresh(50);
    m.f.p.away.forEach((p) => { p.x = 95; p.y = 1; });
    Object.assign(m.f.p.home[m.carrier], { x: 30, y: 16 });
    Object.assign(m.f.p.away[2], { x: 33, y: 16 });
    Object.assign(m.home.field[m.carrier].stats, { pas: 8, tec: 8 }); // whoever the seed puts there
    Object.assign(m.away.field[2].stats, { int: 9, tec: 9 });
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
