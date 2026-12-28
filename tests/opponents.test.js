// Mystery opponents, how clever they are, the gait of the players and the Fame of the tutorial.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, chooseStarter, makeOpponent, startMatch } from '../src/engine/run.js';
import { STAGES } from '../src/data/stages.js';
import { SKILLS } from '../src/data/skills.js';
import { aiInitiate, prepareTurn, setZone, SHOT_CMDS } from '../src/engine/match.js';
import { snapshotRun, restoreRun } from '../src/engine/snapshot.js';
import { stepField, boxSkill, attackP, BOX_P } from '../src/engine/field.js';
import { newGait, stepGait } from '../src/ui/gait.js';
import { lookOf } from '../src/ui/look.js';
import { LESSONS, ALL_LESSONS } from '../src/data/lessons.js';
import { finishLesson, lessonFame } from '../src/engine/meta.js';

const start = (seed) => { const r = newRun(seed); chooseStarter(r, 0); return r; };
const opp = (r, stageIdx, kind, id = 'x', floor = 2) => makeOpponent(r, { node: { id }, stageIdx, stage: STAGES[stageIdx], kind, floor, isBoss: kind === 'boss', isElite: kind === 'elite' });

test('mystery players: stats can be seen, only an elite keeps its line-up secret until the match', () => {
  const r = start(4);
  for (const kind of ['match', 'wager', 'elite']) {
    const o = opp(r, 1, kind);
    assert.equal(!!o.hidden, kind === 'elite');
    for (const p of o.players) assert.ok(p.mystery && !p.masked && p.style && lookOf(p).key.includes(p.name));
    assert.equal(new Set(o.players.map((p) => p.name)).size, o.players.length);
  }
  assert.ok(opp(r, 1, 'boss').players.every((p) => !p.mystery));
});

test('mystery players grow with the run: stats, skills and cleverness', () => {
  const r = start(5), count = (o) => o.players.reduce((n, p) => n + p.skills.length, 0);
  let last = { skills: 0, iq: 0, sho: 0 };
  for (let s = 0; s < 5; s++) {
    const o = opp(r, s, 'match'), now = { skills: count(o), iq: o.iq, sho: o.players.at(-1).stats.sho };
    assert.ok(now.skills > last.skills && now.iq > last.iq);
    for (const p of o.players) for (const id of p.skills) assert.equal(['save', 'rush'].includes(SKILLS[id].type), p.pos === 'GK');
    const e = opp(r, s, 'elite'), b = opp(r, s, 'boss');
    assert.ok(count(e) > now.skills && e.iq > now.iq + 0.15 && b.iq > e.iq);
    last = now;
  }
});

// an opponent with the ball at attack progress p, asked many times
function choices(prep, iq, n = 150) {
  const out = [];
  for (let s = 1; s <= n; s++) {
    const r = start(30);
    r.node = { id: 'n', kind: 'match', floor: 0 };
    const m = startMatch(r);
    m.away.iq = iq;
    m.poss = 'away';
    m.carrier = 4;
    setZone(m, 3);
    prep(m);
    m.eng = null;
    prepareTurn(m, makeRng(s), true, true);
    out.push(m.pending.atk);
  }
  return out;
}
const share = (list, f) => list.filter(f).length / list.length;

test('AI: strikers finish, everybody else looks for a teammate', () => {
  const as = (role, sho) => (m) => { const p = m.away.field[4]; p.role = role; p.skills = []; p.stats.sho = sho; Object.assign(m.f.p.away[2], { x: 14, y: 8 }); };
  for (const iq of [0.15, 0.7]) {
    const fw = share(choices(as('FW', 11), iq), (a) => a.cmd === 'shoot'), df = share(choices(as('DF', 3.5), iq), (a) => a.cmd === 'shoot');
    assert.ok(fw > 0.4 && df < 0.15, `iq ${iq}: FW ${fw}, DF ${df}`);
  }
});

test('AI: a keeper on the ground is a chance nobody clever misses, and thinking costs no dice of the match', () => {
  const down = share(choices((m) => { m.f.p.home[0].stun = 3; m.f.p.home.forEach((p, i) => { if (i) Object.assign(p, { x: 60, y: 2 }); }); }, 0.8), (a) => SHOT_CMDS.includes(a.cmd));
  assert.ok(down > 0.85, `${down}`);
  const r = start(8);
  r.node = r.map.floors[0][0];
  const m = startMatch(r), before = JSON.stringify(m.f);
  m.poss = 'away'; m.carrier = 4;
  aiInitiate(m, makeRng(1));
  assert.equal(JSON.stringify(m.f), before);
});

test('AI: a striker made for the box goes deep into it for the cross', () => {
  const depth = (box) => {
    const r = start(9);
    r.node = r.map.floors[0][0];
    const m = startMatch(r);
    m.live = true; m.poss = 'away'; m.carrier = 2;
    Object.assign(m.away.field[4], { box, skills: [], tendency: 'balanced' });
    Object.assign(m.f.p.away[2], { x: 38, y: 5 });
    const rng = makeRng(2);
    for (let i = 0; i < 260; i++) { Object.assign(m.f.p.away[2], { x: 38, y: 5 }); m.f.shield = 1; stepField(m, 1 / 60, {}, rng); }
    return attackP('away', m.f.p.away[4].x);
  };
  assert.ok(depth({ high: 0.15 }) >= BOX_P && depth({ high: 0.15 }) > depth(null) + 3);
  assert.ok(boxSkill({ box: null, skills: ['diving_header'] }, 'high') > 0 && boxSkill({ box: null, skills: ['diving_header'] }, 'low') === 0);
});

test('a match against mystery players survives saving', () => {
  const r = start(12);
  r.node = r.map.floors[0][0];
  const m = startMatch(r), back = restoreRun(JSON.parse(JSON.stringify(snapshotRun(r, m)))).m;
  assert.equal(back.away.iq, m.away.iq);
  assert.deepEqual(back.away.field, JSON.parse(JSON.stringify(m.away.field)));
});

test('gait: stop-and-go never flickers, a real stop is quick', () => {
  const g = newGait();
  let flips = 0, was = false;
  for (let i = 0; i < 300; i++) { stepGait(g, i % 2 ? 14 : 0, 0, 0.01); if (g.run !== was) flips++; was = g.run; }
  assert.equal(flips, 1);
  for (let i = 0; i < 40; i++) stepGait(g, 14, 0, 0.01);
  let n = 0;
  while (g.run) { stepGait(g, 0, 0, 0.01); n++; }
  assert.ok(n < 20, `${n}`);
  stepGait(g, -1, 0, 0.01);
  assert.equal(g.dir, 1, 'a small step back does not turn him round');
});

test('field: players who jog into their place do not start and stop all the time', () => {
  const r = start(3);
  r.node = r.map.floors[0][0];
  const m = startMatch(r), rng = makeRng(4), gaits = {};
  m.live = true;
  let flips = 0;
  for (let i = 0; i < 600; i++) {
    m.f.shield = 1;
    stepField(m, 0.01, { dx: i % 200 < 100 ? 0.3 : -0.3, dy: 0 }, rng);
    for (const s of ['home', 'away']) m.f.p[s].forEach((p, j) => { const g = gaits[s + j] ??= newGait(), was = g.run; stepGait(g, p.vx, p.vy, 0.01); if (g.run !== was) flips++; });
  }
  assert.ok(flips / 10 / 6 < 1.2, `${flips / 60} per player and second`);
});

test('tutorial: every lesson pays once, the last one pays the bonus', () => {
  const save = { fame: 3, totalFame: 3 }, sum = LESSONS.reduce((n, l) => n + l.fame, 0) + ALL_LESSONS;
  assert.equal(lessonFame(save), sum);
  LESSONS.forEach((l, i) => {
    assert.deepEqual(finishLesson(save, l.id), { fame: l.fame, bonus: i === LESSONS.length - 1 ? ALL_LESSONS : 0 });
    assert.deepEqual(finishLesson(save, l.id), { fame: 0, bonus: 0 });
  });
  assert.equal(save.fame, 3 + sum);
  assert.equal(lessonFame(save), 0);
  assert.deepEqual(finishLesson(save, 'nope'), { fame: 0, bonus: 0 });
});
