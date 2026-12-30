// Ranks of skills, who may learn them, the risk of big shots, and how a repeated shot is learned.
import test from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { SKILLS, SKILL_LIST, RANKS, RANK_ORDER, rankNo, canLearn, classOf, isShotSkill, SHOT_CLASS } from '../src/data/skills.js';
import { PLAYER_BY_ID } from '../src/data/players.js';
import { pickFreeSkills } from '../src/data/editions.js';
import { newRun, chooseStarter, startStage, startMatch, makeOpponent, currentMatch, instantiate } from '../src/engine/run.js';
import { skillTargets, teachSkill } from '../src/engine/shop.js';
import { oppKnows } from '../src/engine/mystery.js';
import { step, readLevel, startSecondHalf, viewOf } from '../src/engine/match.js';
import { stepField } from '../src/engine/field.js';
import { estimateAttack } from '../src/engine/preview.js';
import { restartOf } from '../src/ui/restart.js';

const match = (skill, seed = 3, stage = 0) => {
  const r = newRun(seed); chooseStarter(r, 0); startStage(r, stage);
  r.node = r.map.floors[0][0]; r.node.kind = 'match'; r.phase = 'intro';
  const m = startMatch(r), i = m.home.field.findIndex((p) => p.pos === 'FW');
  m.noSet = m.noFouls = m.noMercy = true;
  const near = () => { Object.assign(m, { poss: 'home', carrier: i, zone: 3, pending: null, set: null, recv: null, eng: null }); Object.assign(m.f.p.home[i], { x: 84, y: 16, stun: 0 }); m.home.field[i].guts = 200; };
  m.home.field[i].skills = [skill];
  near();
  return { r, m, i, near };
};

test('every skill has a rank; shots have exactly the power and Guts of theirs', () => {
  for (const s of Object.values(SKILLS)) {
    assert.ok(RANKS[s.rank], s.id);
    if (isShotSkill(s)) assert.deepEqual([s.mult, s.cost], [RANKS[s.rank].mult, RANKS[s.rank].cost], s.id);
    else assert.equal(classOf(s), null);
    if (/x\d/.test(s.desc) && !s.desc.includes(`x${s.mult}`)) assert.fail(`${s.id}: ${s.desc}`);
  }
  assert.equal(classOf(SKILLS.drive_shot), SHOT_CLASS.technique);
  assert.equal(classOf(SKILLS.thunderstorm), SHOT_CLASS.special);
  assert.equal(classOf(SKILLS.meteor_strike), SHOT_CLASS.ultimate);
  for (let i = 1; i < RANK_ORDER.length; i++) assert.ok(RANKS[RANK_ORDER[i]].mult > RANKS[RANK_ORDER[i - 1]].mult);
});

test('rarity caps what a player learns, wherever it comes from', () => {
  const best = [1, 2, 3, 4].map((rarity) => RANK_ORDER.filter((rank) => canLearn({ rarity }, { rank })).at(-1));
  assert.deepEqual(best, ['A', 'S', 'SS', 'UR']);
  const { r } = match('drive_shot'), common = instantiate(r, PLAYER_BY_ID.fw1), rare = instantiate(r, PLAYER_BY_ID.fw3);
  r.squad.push(common, rare);
  const who = skillTargets(r, 'power_volley');
  assert.ok(!who.includes(common) && who.includes(rare));
  assert.equal(teachSkill(common, 'power_volley'), null);
  for (let s = 0; s < 60; s++) for (const id of pickFreeSkills(makeRng(s), PLAYER_BY_ID.fw1, 2)) assert.ok(canLearn({ rarity: 1 }, SKILLS[id]));
});

test('opponents know better skills in later stages', () => {
  for (let seed = 1; seed <= 25; seed++) for (let st = 0; st < 5; st++) for (const kind of ['match', 'elite', 'boss']) {
    const r = newRun(seed); chooseStarter(r, 0); startStage(r, st);
    r.node = kind === 'boss' ? r.map.floors.at(-1)[0] : r.map.floors[0][0]; r.node.kind = kind; r.phase = 'intro';
    for (const p of makeOpponent(r, currentMatch(r)).players) for (const id of p.skills) assert.ok(SKILLS[id].boss || oppKnows(id, st, kind !== 'match'), `${st} ${kind} ${id}`);
  }
});

test('a repeated shot is learned in steps, by anybody who takes it, and half forgotten at half time', () => {
  const { m, near } = match('drive_shot', 3, 1), odds = [];
  for (let k = 0; k < 4; k++) {
    near();
    assert.equal(readLevel(m.home, SKILLS.drive_shot), k);
    odds.push(estimateAttack(m, { cmd: 'shoot', skillId: 'drive_shot' }, { n: 1500 }).p);
    m.home.reads = { ...m.home.reads, drive_shot: k + 1 };
  }
  for (let k = 1; k < 4; k++) assert.ok(odds[k] < odds[k - 1] * 0.85, odds.join(' '));
  const t = match('drive_shot');
  for (let k = 0; k < 5; k++) { t.near(); t.m.turn = 0; step(t.m, { cmd: 'shoot', skillId: 'drive_shot' }, makeRng(k)); }
  assert.deepEqual(t.m.home.reads, { drive_shot: 3 });
  assert.equal(readLevel(t.m.home, SKILLS.curve_shot), 0);
  startSecondHalf(t.m, makeRng(1));
  assert.equal(readLevel(t.m.home, SKILLS.drive_shot), 2);
});

test('big shots go wide now and then; an Ultimate the keeper holds starts a counter that is played on', slow, () => {
  let wide = 0, n = 0, counters = 0;
  for (let s = 0; s < 1500; s++) {
    const { m, i } = match('meteor_strike', 1 + (s % 5));
    m.live = true;
    m.f.p.away.forEach((o, j) => { if (j) Object.assign(o, { x: 40, y: 3 + j * 4 }); });
    if (s % 2) m.away.field[0].stats.cat = m.away.field[0].stats.pun = 40;
    const rng = makeRng(s), res = step(m, { cmd: 'shoot', skillId: 'meteor_strike' }, rng);
    n++;
    if (res.outcome === 'shot_miss') wide++;
    if (!res.counter) continue;
    if (++counters > 25) continue;
    assert.equal(restartOf(m, res), null);
    assert.deepEqual([m.poss, m.carrier, m.kick], ['away', 0, null]);
    assert.ok(m.f.p.home[i].stun > 5);
    m.f.ctrl = 1;
    let moved = false;
    for (let t = 0; t < 12 && !moved; t += 0.05) { const ev = stepField(m, 0.05, { x: 0, y: 0 }, rng); moved = m.f.p.away[0].x < 96 || (Array.isArray(ev) ? ev.length > 0 : !!ev); }
    assert.ok(moved, 'the keeper does something with the ball');
  }
  assert.ok(Math.abs(wide / n - SHOT_CLASS.ultimate.miss) < 0.03, `${wide / n}`);
  assert.ok(counters > 25);
});

test('the pool has a shot skill of every rank, and something for keepers of every rarity', () => {
  for (const rank of RANK_ORDER) assert.ok(SKILL_LIST.some((s) => s.rank === rank && isShotSkill(s)), rank);
  for (const rank of ['C', 'B', 'A', 'S', 'SS', 'SSS']) assert.ok(SKILL_LIST.some((s) => s.rank === rank && ['save', 'rush'].includes(s.type)), rank);
});

test('a skill they have worked out is still better than an ordinary shot', () => {
  for (const id of ['toe_poke', 'drive_shot', 'power_volley', 'sonic_shot', 'supernova', 'big_bang']) {
    const { m } = match(id, 3, 1);
    m.home.reads = { [id]: 3 };
    m.away.field[0].stats.cat = m.away.field[0].stats.pun = 11;
    const p = (skillId) => estimateAttack(m, { cmd: 'shoot', skillId }, { n: 4000 }).p;
    assert.ok(p(id) > p(undefined), `${id}: ${p(id)} ${p(undefined)}`);
  }
});

test('shots weaken with distance and angle, the same for both sides; a long shot minds the distance less', () => {
  const v = (x, y, s = null) => viewOf('home', { x, y }, s).power;
  assert.equal(v(88, 16), 1);
  assert.ok(v(88, 16) > v(76, 16) && v(76, 16) > v(66, 16) && v(66, 16) > v(52, 16));
  assert.ok(v(88, 16) > v(88, 8) && v(88, 8) > v(95, 5));
  assert.ok(Math.abs(v(70, 8) - viewOf('away', { x: 30, y: 24 }).power) < 1e-9);
  assert.ok(v(60, 16, SKILLS.long_shot) > v(60, 16, SKILLS.curve_shot) + 0.1);
  const { m, i } = match('drive_shot', 3, 1), p = (x, y) => { Object.assign(m.f.p.home[i], { x, y }); return estimateAttack(m, { cmd: 'shoot' }, { n: 3000 }); };
  const front = p(88, 16).p, side = p(94, 5).p;
  assert.ok(front > side * 1.4, `${front} from the front, ${side} from the side`); // a share: how good the keeper is moves both
  assert.ok(p(94, 5).view.angle < 0.8);
});
