// Playing without a menu: men in the path of the ball react by themselves, the keeper's answer to a shot, "do nothing", the countdown
// of a turn, teams without strikers and who keeps his lane.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, chooseStarter, startMatch, makeOpponent, PROFILE } from '../src/engine/run.js';
import { step, beginBattle, aiInitiate, canHold, evalSave, saveSkills, skillCost, countersFor, LET_GO } from '../src/engine/match.js';
import { estimateSave, estimateDefense } from '../src/engine/preview.js';
import { stepField, syncZone, formationSpot, roleSpot, placeKickoff, TURN_TIME, FH } from '../src/engine/field.js';
import { snapshotRun, restoreRun } from '../src/engine/snapshot.js';
import { slotsOf, FORMATION_LIST } from '../src/data/tactics.js';
import { STAGES } from '../src/data/stages.js';
import { makeAnim } from '../src/ui/match_anim.js';
import { SKILLS } from '../src/data/skills.js';

function fresh(seed = 1) {
  const run = newRun(seed);
  chooseStarter(run, 0);
  run.node = run.map.floors[0][0];
  const m = startMatch(run);
  m.live = m.noFouls = m.noSet = true;
  for (const T of [m.home, m.away]) for (const p of T.field) p.skills = [];
  return { run, m };
}
// their striker in front of goal, everybody else out of the way
function chance(seed = 1, x = 14) {
  const { run, m } = fresh(seed);
  m.poss = 'away';
  m.carrier = 4;
  m.f.p.home.forEach((p, i) => Object.assign(p, i ? { x: 60, y: 2 + i } : { x: 4, y: 16 }));
  m.f.p.away.forEach((p, i) => { if (i) Object.assign(p, { x: 60, y: 28 - i }); });
  Object.assign(m.f.p.away[4], { x, y: 16 });
  syncZone(m);
  return { run, m };
}
const shootNow = (m, rng) => { m.open = true; m.eng = null; m.pending = { atk: { cmd: 'shoot' }, fake: 'pass', roll: 0 }; return step(m, { cmd: 'auto' }, rng); };

test('a pass with nobody in front of him: the man in its path uses his own skill and pays for it, on both sides', () => {
  for (const side of ['away', 'home']) {
    const D = side === 'away' ? 'home' : 'away', sgn = side === 'away' ? -1 : 1;
    const play = (skills, s) => {
      const { m } = fresh(3);
      m.poss = side; m.carrier = 2;
      for (const k of ['home', 'away']) m.f.p[k].forEach((p, i) => Object.assign(p, { x: 50 - (k === side ? sgn : -sgn) * 40, y: 1 + i }));
      Object.assign(m.f.p[side][2], { x: 50 - sgn * 10, y: 16 });
      Object.assign(m.f.p[side][3], { x: 50 + sgn * 10, y: 16 });
      Object.assign(m.f.p[D][1], { x: 50, y: 17.5 });
      m[D].field[1].skills = skills;
      syncZone(m);
      const choice = { cmd: 'pass', aim: { x: 50 + sgn * 10, y: 16 } };
      m.open = true; m.eng = null; m.pending = side === 'away' ? { atk: choice, fake: 'long', roll: 0 } : null;
      const before = m[D].field[1].guts, res = step(m, side === 'away' ? null : choice, makeRng(s));
      return { res, m, spent: before - m[D].field[1].guts };
    };
    let plain = 0, skilled = 0, tired = 0;
    for (let s = 0; s < 200; s++) {
      const a = play([], s), b = play(['sixth_sense'], s);
      assert.ok(a.res.open && a.res.defIdx === null);
      if (a.res.cutIdx === 1) plain++;
      if (b.res.cutIdx === 1) skilled++;
      const used = b.res.near.find((n) => n.idx === 1)?.skillId === 'sixth_sense';
      if (used) { tired++; assert.ok(b.spent > 0 && b.res.lines.some((l) => l.includes('SIXTH SENSE'))); }
    }
    assert.ok(plain > 10 && skilled > plain && tired > 100, `${side}: ${plain} ${skilled} ${tired}`);
  }
});

test('the AI plays the ball from range without a face-off; whoever stands there may still not dribble', () => {
  let n = 0;
  for (let s = 1; s < 40; s++) {
    const { m } = chance(s, 18);
    if (!aiInitiate(m, makeRng(s), true)) { assert.equal(m.open, false); continue; }
    n++;
    assert.ok(m.open && !canHold(m) && m.pending.atk.cmd !== 'dribble');
    assert.deepEqual(countersFor(m), ['auto']);
    assert.ok(step(m, { cmd: 'tackle' }, makeRng(s)).open);
    assert.equal(m.open, false);
  }
  assert.ok(n > 20);
});

test('a shot at our goal waits for the keeper: catch, punch or a skill, in the same turn', () => {
  const out = { catch: {}, punch: {} };
  for (const cmd of ['catch', 'punch']) for (let s = 0; s < 400; s++) {
    const { m } = chance(1);
    m.askSave = true;
    m.home.field[0].skills = ['quick_hands'];
    const turn = m.turn, rng = makeRng(s), first = shootNow(m, rng);
    if (!first.atGoal) { assert.ok(!m.save); continue; }
    assert.ok(m.save && m.turn === turn && !first.goal && first.keeper === null && m.score.away === 0);
    const guts = m.home.field[0].guts, res = step(m, { cmd, skillId: s % 2 ? 'quick_hands' : undefined }, rng);
    assert.equal(m.save, null);
    assert.equal(m.turn, turn + 1);
    assert.equal(res.keeper.by, cmd === 'catch' ? 'cat' : 'pun');
    assert.equal(res.gkSkillId, s % 2 ? 'quick_hands' : null);
    if (s % 2) assert.ok(m.home.field[0].guts <= guts - SKILLS.quick_hands.cost + 2);
    assert.equal(res.goal, m.score.away === 1);
    out[cmd][res.outcome] = (out[cmd][res.outcome] ?? 0) + 1;
  }
  assert.ok(out.punch.shot_rebound > out.catch.shot_rebound * 1.2, JSON.stringify(out)); // a caught ball stays caught
});

test('the keeper is not asked when there is nothing to decide, and never in a headless match', () => {
  const { m } = chance(1);
  assert.ok(!shootNow(m, makeRng(1)).atGoal);
  for (let s = 0; s < 30; s++) {
    const { m: q } = chance(1);
    q.askSave = true;
    q.f.p.home[0].stun = 3; // on the ground
    assert.ok(!shootNow(q, makeRng(s)).atGoal);
    const { m: f } = chance(1, 8);
    f.askSave = true;
    beginBattle(f, makeRng(s), 0); // he has already chosen, in the face-off
    f.pending.atk = { cmd: 'shoot' };
    assert.ok(!step(f, { cmd: 'block' }, makeRng(s)).atGoal);
  }
});

test('the odds of a save are honest, a skill helps, and a match left in that moment goes on', () => {
  const { run, m } = chance(1);
  m.askSave = true;
  m.home.field[0].skills = ['super_save', 'flying_punch'];
  for (let s = 0; !m.save && s < 20; s++) shootNow(m, makeRng(s));
  assert.deepEqual(saveSkills(m).map((o) => [o.skill.id, o.cost]), [['super_save', skillCost(m.home, SKILLS.super_save)]]);
  const e = estimateSave(m, { cmd: 'catch' }), better = estimateSave(m, { cmd: 'catch', skillId: 'super_save' }), rng = makeRng(9);
  let goals = 0;
  for (let i = 0; i < 4000; i++) if (evalSave(m, { cmd: 'catch' }, rng).outcome === 'shot_goal') goals++;
  assert.ok(Math.abs(goals / 4000 - e.goal) < 0.05 && Math.abs(e.held + e.loose + e.goal - 1) < 1e-9);
  assert.ok(better.stop >= e.stop);
  const back = restoreRun(JSON.parse(JSON.stringify(snapshotRun(run, m)))).m;
  assert.equal(back.save.shot, m.save.shot);
  const a = step(m, { cmd: 'punch' }, makeRng(4)), b = step(back, { cmd: 'punch' }, makeRng(4));
  assert.equal(a.outcome, b.outcome);
});

test('the picture stops before the keeper and goes on from the same moment, whatever happens then', () => {
  let n = 0;
  for (let s = 0; s < 120; s++) {
    const { m } = chance(1, 12 + (s % 20));
    m.askSave = true;
    Object.assign(m.f.p.home[1], { x: 9, y: 17 + (s % 3) }); // a body in the lane now and then
    if (s % 2) m.away.field[4].skills = ['drive_shot'];
    m.home.field[0].skills = ['super_save'];
    m.open = true; m.pending = { atk: { cmd: 'shoot', skillId: s % 2 ? 'drive_shot' : undefined }, fake: 'pass', roll: 0 };
    const rng = makeRng(s), res = step(m, null, rng);
    if (!res.atGoal) continue;
    n++;
    const one = makeAnim(m, res), two = makeAnim(m, step(m, { cmd: 'catch', skillId: s % 3 ? undefined : 'super_save' }, rng));
    assert.ok(one.askAt > one.intro && one.askAt < one.reveal && two.askAt === null);
    assert.equal(one.intro, two.intro);
    const upTo = (an) => an.tl.segs.filter((g) => g.stop?.kind !== 'gk' || g.mode !== 'clash').filter((g) => g.stop).map((g) => [g.mode, g.t0, g.t1, g.u0]);
    assert.deepEqual(upTo(one), upTo(two));
    assert.deepEqual(one.holds.filter((h) => h.at < one.ask), two.holds.filter((h) => h.at < one.ask));
  }
  assert.ok(n > 40, `${n}`);
});

test('do nothing: no Guts, no stun; a dribbler runs on in the same turn and that man leaves him alone for a moment', () => {
  const { m } = fresh(4);
  m.poss = 'away'; m.carrier = 3;
  Object.assign(m.f.p.away[3], { x: 55, y: 16 });
  Object.assign(m.f.p.home[2], { x: 52, y: 16 });
  syncZone(m);
  m.f.idle = 2;
  beginBattle(m, makeRng(1), 2);
  assert.ok(canHold(m));
  m.pending.atk = { cmd: 'dribble' };
  const guts = [m.home.field[2].guts, m.away.field[3].guts], turn = m.turn;
  const res = step(m, { cmd: 'hold' }, makeRng(1));
  assert.ok(res.held && m.poss === 'away' && m.carrier === 3 && m.turn === turn && m.f.idle === 2);
  assert.deepEqual([m.home.field[2].guts, m.away.field[3].guts], guts);
  assert.ok(m.f.p.home[2].stun === 0 && m.f.p.home[2].wait === LET_GO);
  m.f.p.home.forEach((p, i) => { if (i !== 2) Object.assign(p, { x: 99, y: 31 }); });
  for (let t = 0; t < LET_GO - 0.1; t += 0.05) {
    Object.assign(m.f.p.home[2], { x: m.f.p.away[3].x - 2, y: m.f.p.away[3].y });
    m.f.p.home.forEach((p, i) => { if (i !== 2) Object.assign(p, { x: 99, y: 31 }); });
    assert.ok(!stepField(m, 0.05, {}, makeRng(1)).some((e) => e.type === 'contact'));
  }
});

test('do nothing against a pass or a shot costs the turn but not him; a keeper in a face-off cannot', () => {
  for (const cmd of ['pass', 'shoot', 'wall']) for (let s = 0; s < 40; s++) {
    const { m } = chance(2, 25);
    Object.assign(m.f.p.home[1], { x: 22, y: 16 });
    Object.assign(m.f.p.away[3], { x: 20, y: 24 });
    beginBattle(m, makeRng(s), 1);
    m.pending.atk = { cmd, target: 3 };
    const res = step(m, { cmd: 'hold' }, makeRng(s));
    assert.ok(!res.near.some((n) => n.idx === 1) && !(res.duels ?? []).some((d) => d.idx === 1), 'he is not in it');
    assert.equal(m.home.field[1].guts, m.home.field[1].maxGuts);
    if (!res.goal) assert.equal(m.f.p.home[1].stun, 0, cmd);
  }
  const { m } = chance(2, 7);
  beginBattle(m, makeRng(1), 0);
  assert.equal(canHold(m), false);
  beginBattle(m, makeRng(1), 1);
  assert.equal(estimateDefense(m, 'hold').byCmd.dribble.stop, 0);
});

test('a turn nobody uses is over after TURN_TIME; opening a face-off does not wind the clock back', () => {
  const { m } = fresh(2);
  m.f.p.away.forEach((p, i) => Object.assign(p, { x: 99, y: i }));
  let t = 0, at = null;
  while (at === null && t < 20) {
    t += 0.05;
    m.f.p.away.forEach((p, i) => Object.assign(p, { x: 99, y: i }));
    if (stepField(m, 0.05, {}, makeRng(1)).some((e) => e.type === 'clock')) at = t;
  }
  assert.ok(Math.abs(at - TURN_TIME) < 0.1, `${at}`);
  m.f.idle = 3;
  beginBattle(m, makeRng(1), null);
  assert.equal(m.f.idle, 3);
});

test('a team without strikers has a man in front who can shoot', () => {
  let seen = 0;
  for (let k = 1; k < 120; k++) {
    const run = newRun(k);
    chooseStarter(run, 0);
    const o = makeOpponent(run, { node: { id: `x${k}` }, stageIdx: 0, stage: STAGES[0], kind: 'match', floor: 1 });
    if (o.formation !== '1-3-0') continue;
    seen++;
    const front = slotsOf('1-3-0').reduce((b, s, i, all) => (s.p > all[b].p ? i : b), 0), others = o.players.filter((p, i) => i !== front && p.pos === 'MF');
    assert.ok(others.every((p) => o.players[front].stats.sho > p.stats.sho * 1.2));
  }
  assert.ok(seen > 3 && PROFILE.MF.sho < PROFILE.FW.sho);
});

test('the longer they pass it around in front of goal, the sooner they shoot', () => {
  const share = (build) => {
    let n = 0;
    for (let s = 0; s < 150; s++) {
      const { m } = chance(1, 30);
      m.away.field[4].role = 'MF';
      m.away.build = build;
      if (aiInitiate(m, makeRng(s), true) && m.pending.atk.cmd === 'shoot') n++;
    }
    return n / 150;
  };
  assert.ok(share(5) > share(0) + 0.08, `${share(0)} -> ${share(5)}`);
});

test('men on the side stay on their side and men in the centre in the centre, wherever the ball is', () => {
  for (const f of FORMATION_LIST) for (const poss of ['home', 'away']) for (const y of [2, 16, 30]) for (const x of [25, 50, 65]) {
    const { m } = fresh(1);
    m.home.formation = f.id;
    m.home.field = f.slots.map((s, i) => ({ ...m.home.field[Math.min(i, 4)], role: s.role, tendency: 'balanced' }));
    m.f.p.home = f.slots.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, stun: 0, face: 1 }));
    placeKickoff(m, poss);
    Object.assign(m.f.p[poss][m.carrier], { x, y });
    syncZone(m);
    f.slots.forEach((s, i) => {
      if (!i) return;
      for (const spot of [formationSpot(m, 'home', i), roleSpot(m, 'home', i)]) {
        const off = s.y - FH / 2, at = spot.y - FH / 2;
        if (Math.abs(off) >= 8) assert.ok(Math.sign(at) === Math.sign(off) && Math.abs(at) >= 4, `${f.id} ${i}: ${spot.y}`);
        else if (Math.abs(off) < 3) assert.ok(Math.abs(at) <= 6.01, `${f.id} ${i}: ${spot.y}`);
      }
    });
  }
});
