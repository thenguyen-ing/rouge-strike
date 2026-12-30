// Grounds and skills of the bosses, the drill, the duel with the coach and events in several steps.
import test from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { ARENA_LIST, QUAKE, TIDE } from '../src/data/arenas.js';
import { arenaOf, setArena, stepArena, shakeHeadless, highTide, tremorIn, inSight } from '../src/engine/arena.js';
import { newRun, chooseStarter, startMatch, startStage, pickNode, availableNodes, finishMatch, TIRED } from '../src/engine/run.js';
import { autoPlayMatch, autoRun } from '../src/engine/ai.js';
import { estimateAttack } from '../src/engine/preview.js';
import { snapshotRun, restoreRun } from '../src/engine/snapshot.js';
import { generateStageMap, FLOORS } from '../src/engine/map.js';
import { stun, STUN } from '../src/engine/rules.js';
import { SKILLS, SKILL_LIST } from '../src/data/skills.js';
import { STAGES } from '../src/data/stages.js';
import { TRIES, drillTry, markAt, isHit, startDrill, tryDrill, drillGain } from '../src/engine/drill.js';
import { generateLab, startDuel, answerDuel, finishDuel, MOVES, DUEL } from '../src/engine/lab.js';
import { EVENTS, applyEvent, eventView, eventOptionOk } from '../src/engine/events.js';

const start = (seed = 5) => { const r = newRun(seed); chooseStarter(r, 0); return r; };
const bossMatch = (r, stage) => { startStage(r, stage); r.node = r.map.floors.at(-1)[0]; r.phase = 'intro'; return startMatch(r); };
const at = (r, kind) => { r.node = { id: `t-${kind}`, kind, floor: 1, next: [] }; r.phase = kind; };

test('a stage has five rounds and two to three matches before the boss', () => {
  let fights = 0, n = 0;
  for (let s = 1; s <= 200; s++) {
    const map = generateStageMap(s, s % 5);
    assert.equal(map.floors.length, FLOORS + 1);
    for (const f of [1, 3, 4]) { const k = map.floors[f].map((q) => q.kind); assert.equal(new Set(k).size, k.length, 'a real choice'); assert.ok(!k.some((x) => ['match', 'elite', 'wager'].includes(x))); }
    for (const f of map.floors.slice(0, FLOORS)) { fights += f.filter((q) => ['match', 'elite', 'wager'].includes(q.kind)).length / f.length; }
    n++;
  }
  assert.ok(fights / n > 1.6 && fights / n < 2, `${fights / n}`);
});

test('every run deals the grounds anew, one per stage, and only bosses play on them', () => {
  const seen = new Set();
  for (let s = 1; s <= 40; s++) {
    const r = start(s), all = STAGES.map((_, i) => arenaOf(r, i));
    assert.equal(new Set(all).size, STAGES.length);
    all.forEach((a) => seen.add(a));
    pickNode(r, availableNodes(r)[0].id);
    assert.equal(startMatch(r).arena, null);
  }
  assert.equal(seen.size, ARENA_LIST.length);
});

test('matches on every ground can be played, saved and previewed; the boss feels less of it', () => {
  for (const { id } of ARENA_LIST) {
    const r = start(9), m = bossMatch(r, 1);
    setArena(m, id, makeRng(3));
    for (const [k, v] of Object.entries(m.home.env)) if (typeof v === 'number' && k in m.away.env) assert.ok(Math.abs(m.away.env[k] - 1) < Math.abs(v - 1));
    const back = restoreRun(snapshotRun(r, m));
    assert.equal(back.m.arena, id);
    assert.deepEqual(back.m.home.env, m.home.env);
    assert.ok(estimateAttack(m, { cmd: 'pass' }).p > 0);
    assert.ok(['home', 'away'].includes(autoPlayMatch(m, makeRng(4))), id);
  }
});

test('rain spoils ground passes and leaves lobs alone', () => {
  // a pass over 26 units, with an opponent at different distances from its path
  const p = (id, cmd) => [4, 5, 6, 7].reduce((sum, off) => {
    const r = start(9), m = bossMatch(r, 1), P = m.f.p;
    if (id) setArena(m, id, makeRng(1)); else { m.arena = null; m.home.env = m.away.env = undefined; }
    P.away.forEach((o, i) => i && Object.assign(o, { x: 10, y: 2 + i * 4 }));
    Object.assign(P.home[m.carrier], { x: 40, y: 16 });
    Object.assign(P.home[4], { x: 66, y: 16 });
    Object.assign(P.away[2], { x: 60, y: 16 + off });
    Object.assign(P.away[3], { x: 72, y: 16 - off });
    return sum + estimateAttack(m, { cmd, aim: { x: 68, y: 16 } }, { n: 1500 }).p / 4;
  }, 0);
  assert.ok(p('rain', 'pass') < p(null, 'pass') - 0.03, `${p('rain', 'pass')} ${p(null, 'pass')}`);
  assert.ok(Math.abs(p('rain', 'long') - p(null, 'long')) < 0.03);
});

test('the earthquake only knocks over the user\'s team, never the boss or his men; every other stun works as before', () => {
  const r = start(9), m = bossMatch(r, 1), rng = makeRng(2), all = (s) => m.f.p[s].map((p) => p.stun);
  setArena(m, 'quake', rng);
  for (const poss of ['home', 'away']) {
    m.poss = poss;
    m.f.quake = 0;
    for (const s of ['home', 'away']) m.f.p[s].forEach((p) => Object.assign(p, { vx: 5, vy: 0, stun: 0 })); // everybody runs
    for (let t = 0; t < QUAKE.every + 0.2; t += 0.1) stepArena(m, 0.1);
    assert.deepEqual(all('away'), all('away').map(() => 0));
    assert.deepEqual(all('home'), all('home').map((_, i) => (i ? QUAKE.fall : 0)));
  }
  // between two exchanges without a clock (simulations)
  m.live = false;
  let fell = 0;
  for (let k = 0; k < 60; k++) {
    m.turn = 3;
    for (const s of ['home', 'away']) m.f.p[s].forEach((p) => { p.stun = 0; });
    shakeHeadless(m, rng);
    assert.ok(all('away').every((v) => v === 0));
    fell += all('home').filter((v) => v > 0).length;
  }
  assert.ok(fell > 20);
  // on this very ground the boss loses his feet like anybody when he loses a duel
  stun(m, 'away', 4);
  assert.equal(m.f.p.away[4].stun, STUN);
});

test('tremors are announced and only knock over who runs; the tide turns', () => {
  const r = start(9), m = bossMatch(r, 1), rng = makeRng(2);
  setArena(m, 'quake', rng);
  m.f.p.home[1].vx = 5;
  const ev = [];
  let warned = false;
  for (let t = 0; t < QUAKE.every + 0.2; t += 0.1) { ev.push(...stepArena(m, 0.1)); warned ||= tremorIn(m) !== null; }
  assert.deepEqual(ev.map((e) => e.type), ['rumble', 'tremor']);
  assert.ok(warned && m.f.p.home[1].stun > 0);
  assert.equal(m.f.p.home[2].stun, 0);
  setArena(m, 'ocean', rng);
  m.turn = 0; assert.equal(highTide(m), false);
  m.turn = TIDE; assert.equal(highTide(m), true);
  m.arena = 'fog';
  assert.equal(inSight(m, { x: m.f.ball.x + 2, y: m.f.ball.y }), true);
  assert.equal(inSight(m, { x: 0, y: 0 }), false);
});

test('boss skills belong to bosses alone', slow, () => {
  assert.ok(SKILL_LIST.every((s) => !s.boss));
  for (let s = 0; s < STAGES.length; s++) {
    const { skill } = STAGES[s].boss;
    assert.ok(SKILLS[skill].boss);
    assert.ok(bossMatch(start(3), s).away.field.some((p) => p.skills.includes(skill)), skill);
  }
  const m = bossMatch(start(3), 4);
  assert.ok(m.away.field.every((p) => p.masked && p.skills.some((id) => SKILLS[id].boss)));
  for (let seed = 1; seed <= 25; seed++) {
    const r = autoRun(newRun(seed), makeRng(seed));
    assert.ok(r.squad.every((p) => p.skills.every((id) => !SKILLS[id].boss)));
  }
});

test('the drill: hits count, a reload keeps the tries, a miss still trains', () => {
  let r = start(6);
  at(r, 'rest');
  const p = r.squad[1];
  startDrill(r, p.uid, 'tac');
  for (let i = 0; i < TRIES; i++) {
    const tr = drillTry(r, i);
    assert.ok(tr.at - tr.width / 2 > 0 && tr.at + tr.width / 2 < 1);
    assert.equal(tryDrill(r, i === 1 ? tr.at + tr.width : tr.at), i !== 1);
  }
  assert.equal(drillGain(r.drill.hits), 2);
  assert.equal(drillGain([false, false, false]), 1);
  for (const k of ['bar', 'gap', 'ring']) for (let t = 0; t < 5; t += 0.07) { const v = markAt(k, { speed: 1.1 }, t); assert.ok(v >= 0 && v <= 1); }
  assert.equal(isHit({ at: 0.5, width: 0.2 }, 0.61), false);
});

test('the coach: read him twice for the lesson, three times for more, or pay', () => {
  const setup = () => { const r = start(6); at(r, 'lab'); r.lab = generateLab(r); const p = r.squad.find((q) => q.skills.length); return { r, p, plan: { uid: p.uid, id: p.skills[0], up: true, forget: null } }; };
  const play = (wins) => { const { r, p, plan } = setup(); startDuel(r, plan); r.lab.duel.rounds.forEach((q, i) => answerDuel(r, i < wins ? MOVES[q.move] : 'nothing')); const before = { ...p.stats }; return { r, p, before, out: finishDuel(r) }; };
  for (let s = 1; s < 30; s++) { const r = start(s); at(r, 'lab'); r.lab = generateLab(r); startDuel(r, {}); r.lab.duel.rounds.forEach((q, i, a) => i && assert.notEqual(q.move, a[i - 1].move)); }
  let t = play(1);
  assert.ok(t.out.lost && !t.p.plus?.length && t.r.phase === 'map');
  t = play(2);
  assert.ok(t.out.ok && t.p.plus.length === 1);
  assert.deepEqual(t.p.stats, t.before);
  t = play(3);
  assert.ok(Object.keys(t.before).some((k) => t.p.stats[k] === Math.round((t.before[k] + DUEL.bonus) * 10) / 10));
  const { r, p, plan } = setup();
  r.coins = 30;
  startDuel(r, plan);
  assert.ok(finishDuel(r, { pay: true }).ok);
  assert.equal(r.coins, 30 - DUEL.fee);
  assert.equal(p.plus.length, 1);
});

test('events in several steps end, survive a reload at every step and never leave debts', () => {
  for (const ev of EVENTS) for (let seed = 1; seed <= 40; seed++) {
    let r = start(seed);
    r.coins = 160;
    const rng = makeRng(seed);
    pickNode(r, availableNodes(r)[0].id);
    r.phase = 'event';
    r.event = ev;
    if (ev.id === 'rival') r.squad.push({ ...r.squad[4], uid: 99 });
    for (let k = 0; !r.eventDone && k < 20; k++) {
      const ok = eventView(r).options.map((_, i) => i).filter((i) => eventOptionOk(r, i));
      assert.ok(ok.length, ev.id);
      assert.ok(applyEvent(r, ok[rng.int(ok.length)]).ok);
      r = restoreRun(snapshotRun(r)).run;
    }
    assert.equal(typeof r.eventDone, 'string', ev.id);
    assert.ok(r.coins >= 0 && r.squad.length >= 5 && Object.values(r.squad[1].stats).every((v) => v <= 20));
  }
});

test('a brutal week costs the next kick-off, once', () => {
  const r = start(5);
  r.tired = true;
  pickNode(r, availableNodes(r)[0].id);
  r.phase = 'intro';
  const m = startMatch(r);
  assert.equal(m.home.field[1].guts, Math.round(m.home.field[1].maxGuts * TIRED));
  finishMatch(r, { winner: 'home', score: { home: 1, away: 0 } });
  assert.equal(r.tired, false);
});
