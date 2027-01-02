// Card mode: what the 48 skills of 2027-01 and the 24 things only a boss has really do. Each is put into a position made for it (`at`), or watched in matches (`watch`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GENERALS, SKILLS, YOU, MAX_CURSES, curseCard, isCurse } from '../src/data/cardmode.js';
import { SKILL_IDS } from '../src/data/cardskills.js';
import { BOSSES, BOSS_SKILLS } from '../src/data/cardbosses.js';
import { EVENTS, WORKSHOP } from '../src/data/cardevents.js';
import { trackers, inVain, better } from '../src/engine/cardmode/track.js';
import { cardsLeft } from '../src/engine/cardmode/field.js';
import { slow } from './slow.js';
import { makeRng } from '../src/rng.js';
import { packOf, posOf } from '../src/engine/cardmode/cards.js';
import { newMatch, play, uses, limitOf, N } from '../src/engine/cardmode/rules.js';
import { traits, whyNotLearn } from '../src/engine/cardmode/skills.js';
import { decide } from '../src/engine/cardmode/ai.js';
import { bossOf } from '../src/engine/cardmode/rivals.js';
import * as R from '../src/engine/cardmode/run.js';
import { hasIcon } from '../src/ui/icons.js';

const card = (s, side) => { const [type, suit, n = 5] = s.split(' '); return { type, suit: { r: 'red', y: 'yellow', g: 'green', p: 'purple' }[suit], n: +n, id: `${s}${side}${Math.random()}`, side }; };
const team = (skills, more) => ({ name: 'T', hp: 4, formation: '1-2-1', deck: YOU.skills.flatMap(packOf), men: YOU.skills.map((s, i) => ({ ...GENERALS.find((g) => g.skill === s), skills: skills[i] ?? [] })), ...more });
// Your FW has the ball near goal with these cards, one DF of theirs stands in the way. me / they = skills by seat (GK DF MF MF FW), rules = what their boss has.
function at({ mine = '', theirs = '', me = {}, they = {}, rules = [], z = 3, hp = [4, 4], way = true }) {
  const M = newMatch(3, team(me, { hp: hp[0] }), team(they, { hp: hp[1], rules })), G = play(M); let s = G.next();
  for (let i = 0; !(s.value.ask === 'play' && s.value.side === 0 && M.car.i === 4 && !M.used); i++) { assert.ok(i < 5000 && !s.done); const v = s.value; s = G.next(v.ev ? undefined : v.ask === 'next' ? v.men.find((m) => m.i === 4) ?? v.men[0] : v.ask === 'play' ? null : decide(M, v)); }
  const [A, B] = M.teams; M.z = z; M.car.at = z; A.hp = hp[0]; B.hp = hp[1];
  for (const [T, text] of [[A, mine], [B, theirs]]) { T.hand.splice(0, 99, ...text.split(',').filter(Boolean).map((c) => card(c.trim(), T.side))); T.open.clear(); }
  for (const m of B.men.slice(1)) { m.at = m.i === 1 && way ? z : z === 3 ? 1 : 3; m.stun = 0; }
  B.draw.push(...[1, 2, 3].map(() => ({ ...curseCard('confuse'), id: `c${Math.random()}`, side: 1 }))); // no suit: their keeper holds nothing by chance
  M.beaten.clear(); M.auto.clear(); M.span.clear(); M.types.clear(); M.played = 0;
  const o = { M, A, B, log: [], q: s.value };
  o.go = (a) => { let k = G.next(a); while (!k.done && k.value.ev) { o.log.push(k.value); k = G.next(); } o.q = k.value; return o; };
  o.play = (as, n) => o.go(uses(M).find((u) => (u.as === as || u.act === as) && (!n || u.card.n === n)));
  o.did = (ev, f = () => true) => o.log.some((e) => e.ev === ev && f(e));
  return o;
}
const scored = (o) => o.did('goal'), cost = (o) => o.log.find((e) => e.ev === 'goal')?.dmg;
// Shoots, lets everything through, and returns the position
const shoot = (o, as = 'shoot') => { o.play(as); while (o.q?.ask && o.q.side === 1 && !scored(o)) o.go(o.q.ask === 'duel' ? o.B.hand[0] : null); return o; };

test('what a forward adds to his Shoot: HP more', () => {
  assert.equal(cost(shoot(at({ mine: 'shoot r', theirs: 'fast r,fast r', me: { 4: ['smellsblood'] } }))), 2); assert.equal(cost(shoot(at({ mine: 'shoot r', theirs: 'fast r,fast r,fast y', me: { 4: ['smellsblood'] } }))), 1);
  const far = at({ mine: 'shoot r 13,coach r', me: { 4: ['longranger', 'sweet'] }, z: 2 }); far.play('coach'); assert.equal(cost(shoot(far)), 1); assert.ok(!uses(at({ mine: 'shoot r', z: 2 }).M).some((u) => u.as === 'shoot'));
});

test('what a forward adds to his Shoot: Blocks more, or no card can block it', () => {
  const need = (o) => o.play('shoot').q.need, hand = 'block r,block y';
  const two = at({ mine: 'shoot r', theirs: hand, me: { 4: ['partner'] } }); two.A.men[3].pos = 'FW'; two.A.men[3].at = 3; two.A.men[3].stun = 0; assert.equal(need(two), 2); assert.equal(need(at({ mine: 'shoot r', theirs: hand, me: { 4: ['partner'] } })), 1);
  for (const [mine, goes] of [['shoot r,fast r', true], ['shoot r,fast r,fast r', false]]) assert.equal(scored(at({ mine, theirs: hand, me: { 4: ['lastbullet'] } }).play('shoot')), goes);
  for (const c of ['r', 'g']) { const o = at({ mine: 'shoot r,fast g,fast g', theirs: hand, me: { 4: ['matchboots'] } }); o.A.draw.push(card(`fast ${c}`, 0)); o.play('shoot'); assert.equal(scored(o), c === 'r'); }
  assert.ok(uses(at({ mine: 'fast r', me: { 4: ['trickshot'] } }).M).some((u) => u.as === 'shoot'));
});

test('Scramble: the higher number wins the ball back, level does not, and there is no second Shoot', slow, () => {
  for (const [n, back] of [[9, true], [5, false], [2, false]]) {
    const o = at({ mine: `shoot r,shoot g ${n}`, theirs: 'block r,fast r 5', me: { 4: ['scramble'] } }); o.play('shoot'); o.go(o.q.uses[0]); assert.equal(o.q.ask, 'may'); o.go(1).go(o.B.hand[0]).go(o.A.hand[0]);
    assert.equal(o.did('lost'), !back); if (back) assert.ok(!uses(o.M).some((u) => u.as === 'shoot'));
  }
});

test('a defender against a Shoot: Mirror Man; Turn the Tables and Reads the Numbers', () => {
  const o = at({ mine: 'shoot r', theirs: 'fast r,fast g', they: { 1: ['mirror'] } }).play('shoot'); assert.deepEqual(o.q.uses.map((u) => u.card.suit), ['red']);
  const t = at({ mine: 'dribble r 3', theirs: 'dribble g 9', they: { 1: ['reversal', 'reads'] } }).play('dribble'); assert.equal(t.q.uses[0].as, 'tackle'); t.go(t.q.uses[0]); assert.ok(t.did('skill', (e) => e.skill === 'reads'));
  const p = at({ mine: 'onetwo r', theirs: 'onetwo g', they: { 1: ['reversal'] } }).play('onetwo'); assert.equal(p.q.uses[0].as, 'intercept');
});

test('Shadow duels for a 1-2 only; No Nonsense takes the effect of a special card', () => {
  let o = at({ mine: 'onetwo r,fast r 2', theirs: 'fast g 9', they: { 1: ['shadow'] } }).play('onetwo'); const d = o.q.uses.find((u) => u.skill === 'shadow'); assert.ok(d); o.go(d).go(o.B.hand[0]).go(o.A.hand[0]); assert.ok(o.did('lost', (e) => e.why === 'duel'));
  o = at({ mine: 'dribble r,fast r 2', theirs: 'fast g 9', they: { 1: ['shadow'] } }).play('dribble'); assert.notEqual(o.q.ask, 'answer');
  o = at({ mine: 'fast r', theirs: 'coach g,block r', they: { 1: ['nononsense'] } }).play('fast'); assert.equal(o.q.why, 'veto'); assert.deepEqual(o.q.cards.map((c) => c.type), ['coach']); o.go(o.q.cards[0]); assert.ok(o.did('veto')); assert.equal(o.A.hand.length, 0);
});

test('Man to Man: the own skill does not work, a learnt one does; Ice Cold never helps against what a boss has', () => {
  const o = at({ mine: 'shoot r', theirs: 'block r,block g,block y', me: { 4: ['cannon', 'firsttouch'] }, they: { 1: ['mantoman'] } }); o.M.car.off = 'own';
  assert.deepEqual(traits(o.M.car, 'need'), []); assert.equal(traits(o.M.car, 'early').length, 1); assert.equal(o.play('shoot').q.need, 2);
  const s = at({ mine: 'shoot r,coach r', me: { 4: ['silence'] }, rules: ['royalguard'] }); s.play('coach'); assert.equal(cost(shoot(s)), 1);
});

test('keepers: Not Again, Stand-off, Reads the Bounce, Punch Clear, Full House, Second Life, Keeps the Ball, Loud Voice', () => {
  const k = (skill, more) => at({ mine: 'shoot r 5', way: false, they: { 0: [skill] }, ...more });
  for (const [suit, goes] of [['red', false], ['green', true]]) { const o = k('sameagain'); o.B.last = suit; assert.equal(scored(o.play('shoot')), goes); assert.equal(o.B.last, 'red'); }
  let o; for (const [n, goes] of [[9, false], [2, true]]) { o = k('standoff', { mine: 'shoot r,fast r 5', theirs: `fast g ${n}` }).play('shoot'); o.go(1).go(o.B.hand[0]).go(o.A.hand[0]); assert.equal(scored(o), goes); if (goes) assert.equal(cost(o), 2); }
  for (const [n, goes] of [[9, false], [8, true]]) { o = k('bounce'); o.B.draw.push(card(`fast y ${n}`, 1), card('fast y', 1)); // the keeper's own judgement comes first
    assert.equal(scored(o.play('shoot')), goes); }
  o = k('punch', { theirs: 'fast r' }).play('shoot'); assert.equal(o.q.uses[0].as, 'block');
  assert.ok(!scored(k('fullhouse', { theirs: 'fast r,fast r' }).play('shoot'))); assert.ok(scored(k('fullhouse', { theirs: 'fast r' }).play('shoot')));
  o = k('secondlife', { hp: [4, 1] }).play('shoot'); assert.equal(o.B.hp, 1); assert.equal(o.M.winner, null); o = k('secondlife', { hp: [4, 1] }); o.M.once.add('life1'); o.play('shoot'); assert.equal(o.M.winner, 0);
  o = at({ mine: 'shoot r 7', theirs: 'block g', they: { 0: ['keepsball'] } }).play('shoot'); const c = o.log.find((e) => e.ev === 'use').use.card; o.go(o.q.uses[0]); assert.ok(o.did('grab', (e) => e.card === c && e.from === 'pile'));
  o = at({ mine: 'shoot r', theirs: 'block g', they: { 0: ['voice'] } }); o.M.beaten.add(o.B.men[1]); assert.equal(o.play('shoot').q.ask, 'answer'); o = at({ mine: 'shoot r', theirs: 'block g' }); o.M.beaten.add(o.B.men[1]); assert.ok(scored(o.play('shoot')));
});

test('every keeper, the user\'s rule: a card of the suit of the Shoot for every Block that is missing, the first wrong one is the end', () => {
  // draws = suits his deck turns over, in order
  const k = (draws, o = {}) => { const p = at({ mine: 'shoot r', way: false, ...o }); p.B.draw.push(...[...draws].reverse().map((s) => card(`fast ${s}`, 1))); p.seen = () => p.log.filter((e) => e.ev === 'judge' && e.reason === 'keeper'); return p; };
  let o = k('r').play('shoot'); assert.ok(!scored(o) && o.did('lost', (e) => e.why === 'save' && e.by === o.B.men[0])); assert.equal(o.seen().length, 1);
  o = k('gr').play('shoot'); assert.ok(scored(o)); assert.equal(o.seen().length, 1);
  const two = { me: { 4: ['cannon'] } };
  for (const [draws, goes, n] of [['rr', false, 2], ['rg', true, 2], ['gr', true, 1]]) { o = k(draws, two).play('shoot'); assert.equal(scored(o), goes); assert.equal(o.seen().length, n); assert.equal(o.seen()[0].need, 2); }
  // a Block takes one judgement away, and with one that is enough he is not asked at all
  o = k('r', { ...two, theirs: 'block g', way: true }).play('shoot'); o.go(o.q.uses[0]); assert.ok(!scored(o)); assert.equal(o.seen().length, 1);
  o = k('g', { theirs: 'block g', way: true }).play('shoot'); o.go(o.q.uses[0]); assert.ok(!scored(o)); assert.equal(o.seen().length, 0);
  // it is no skill: Ice Cold does not take it away
  assert.ok(!scored(k('r', { me: { 4: ['silence'] } }).play('shoot')));
});

test('midfield: Full Palette, Showman, Physio, High Stakes', () => {
  let o = at({ mine: 'coach r 1,exhaust g 5,restrict y 9', theirs: 'fast r', me: { 4: ['palette', 'showman'] } }); o.play('coach'); assert.ok(o.did('skill', (e) => e.skill === 'showman'));
  o.play('exhaust', 5); if (o.q.ask === 'target') o.go(o.q.men[0]); o.play('restrict', 9); assert.ok(o.did('skill', (e) => e.skill === 'palette')); assert.equal(o.log.filter((e) => e.skill === 'showman').length, 1, 'only the first one');
  o = at({ mine: 'fast r,fast r,fast g', me: { 4: ['physio'] }, hp: [4, 4] }); assert.ok(!uses(o.M).some((u) => u.act === 'heal'), 'nothing to heal'); o.A.hp = 2; o.play('heal'); o.go(o.q.cards[0]); o.go(o.q.cards[0]); assert.equal(o.A.hp, 3); assert.equal(o.A.hand.length, 1); o.A.hand.push(card('fast r', 0), card('fast r', 0)); assert.ok(!uses(o.M).some((u) => u.act === 'heal'), 'once a match');
  for (const [n, mine, theirs] of [[9, 2, 0], [5, 1, 1], [2, 0, 2]]) { o = at({ mine: `fast r ${n}`, theirs: 'fast g 5', me: { 4: ['stakes'] } }); o.play('stakes'); o.go(o.A.hand[0]).go(o.B.hand[0]); assert.deepEqual([o.A.hand.length, o.B.hand.length], [mine, theirs]); }
});

test('a card taken from the other side goes back to its own pile when it is used up', () => {
  const o = at({ mine: 'fast r 9', theirs: 'fast g 5', me: { 4: ['stakes'] } }); o.play('stakes'); o.go(o.A.hand[0]).go(o.B.hand[0]);
  const theirs = o.A.hand.find((c) => c.side === 1); o.go(uses(o.M).find((u) => u.card === theirs)); assert.ok(o.B.disc.includes(theirs)); assert.ok(!o.A.disc.includes(theirs));
});

// ---- watched in whole matches: every event with the state around it ----
function watch({ me = {}, they = {}, rules = [], n = 30, hp = [4, 4], captain = 1, form = '1-2-1', say = null }, see) {
  for (let s = 1; s <= n; s++) {
    const M = newMatch(s, team(me, { hp: hp[0], formation: form }), team(they, { hp: hp[1], rules, captain })), G = play(M); let k = G.next(), i = 0;
    while (!k.done) { assert.ok(i++ < 30000, 'endless'); const v = k.value; see(v, M); k = G.next(v.ev ? undefined : say?.(v, M) ?? decide(M, v)); }
  }
}
test('before he plays: Roll On, Set the Table, Robin Hood, Off Switch, Inspired, Change of Pace, Straight to Goal, Overlap', () => {
  const seen = {}, add = (k) => { seen[k] = (seen[k] ?? 0) + 1; }; let rolls = 0, top = null, long = 0;
  watch({ me: { 2: ['rollon', 'settable', 'pace'], 3: ['robinhood', 'mute', 'overlap'], 4: ['inspired', 'straight', 'nonstop'] } }, (v, M) => {
    if (v.ev === 'turn') { rolls = 0; for (const T of M.teams) for (const m of T.men) assert.equal(m.off, null); }
    if (v.ev === 'judge' && v.reason === 'rollon') { assert.ok(++rolls <= 3); if (top) assert.equal(v.card, top); top = null; if (v.ok) add('roll'); }
    if (v.ask === 'take' && v.why === 'stack') { const c = decide({ ...M, rng: makeRng(1) }, v); top = c; add('stack'); }
    if (v.ev === 'grab' && v.skill === undefined && v.side === 0) { assert.ok(M.teams[0].hand.includes(v.card)); add('steal'); }
    if (v.ev === 'mute') { assert.equal(v.who.off, 'all'); assert.deepEqual(traits(v.who, 'judge'), []); add('mute'); }
    if (v.ev === 'skill' && v.skill === 'inspired' && v.copy) { assert.equal(v.copy, M.passer.skill); add('echo'); }
    if (v.ev === 'skill' && v.skill === 'pace') { assert.equal(M.turns, N.turns + 1); add('pace'); }
    if (v.ev === 'skill' && v.skill === 'straight') { assert.ok(M.skip && M.power === 1); add('straight'); }
    if (v.ev === 'shift') add('shift');
  });
  for (const k of ['roll', 'stack', 'steal', 'mute', 'pace', 'straight', 'shift']) assert.ok(seen[k], `never: ${k}`);
  watch({ me: { 1: ['pace'], 2: ['pace'], 3: ['pace'] }, n: 20, say: (v) => (v.why === 'pace' ? 1 : undefined) }, (v) => { if (v.ev === 'turn') { assert.ok(v.turn <= 4); if (v.turn === 4) long++; } }); assert.ok(long > 0, 'a fourth turn');
  watch({ me: { 2: ['lob'], 3: ['lob'], 4: ['inspired'] }, n: 20 }, (v) => { if (v.ev === 'skill' && v.skill === 'inspired' && v.copy) add('echo'); });
});
test('against them: Pressing Trap, Back Line, Tracks Back, Smother, Marshal, Quick Throw, Stop the Clock, Second Opinion', () => {
  const seen = new Set(); let before = null;
  watch({ they: { 0: ['marshal', 'quickthrow'], 1: ['pressing', 'trackback', 'smother'], 2: ['backline', 'secondopinion'] } }, (v, M) => {
    if (v.ev === 'judge' && v.reason === 'pressing') { assert.equal(v.side, 1 - M.side); seen.add('press'); }
    if (v.ask === 'target' && v.why === 'marshal') before = [v.men.map((m) => m.at), v.men];
    if (v.ev === 'shift') { seen.add('shift'); if (before) { const i = before[1].indexOf(v.who); if (i >= 0) assert.equal(Math.abs(before[0][i] - v.who.at), 1); before = null; } }
    if (v.ev === 'skill') seen.add(v.skill);
    if (v.ev === 'retry') { assert.notEqual(v.was, v.card); seen.add('retry'); }
    if (v.ev === 'attack' && v.side === 1 && seen.has('throw!')) { assert.equal(v.z, 2); } seen.delete('throw!'); if (v.ev === 'skill' && v.skill === 'quickthrow') seen.add('quick');
    if (v.ev === 'discard' && !v.why) assert.ok(M.teams[v.side].hand.length <= Math.max(N.floor, limitOf(M, M.teams[v.side])));
  });
  for (const k of ['press', 'shift', 'backline', 'trackback', 'smother', 'marshal', 'quick', 'retry']) assert.ok(seen.has(k), `never: ${k}`);
  let short = false; watch({ they: { 0: ['stopclock'] }, n: 10 }, (v, M) => { if (v.ev === 'attack') short = v.side === 0 && M.teams[1].hp <= 3; if (v.ev === 'turn' && short) assert.ok(v.turn <= 2); });
});

// ---- what only a boss has ----
test('bosses: what they do to a Shoot, a card, a duel', () => {
  let o = at({ mine: 'shoot r', theirs: 'block r', rules: ['cleansheet'], me: { 4: ['cannon'] } }).play('shoot'); o.go(o.q.uses[0]); assert.ok(!scored(o), 'a Block for two'); o = at({ mine: 'shoot r', theirs: 'block r', rules: ['cleansheet'], me: { 4: ['cannon'] } }); o.B.conceded = 1; o.play('shoot'); o.go(o.q.uses[0]); assert.ok(scored(o));
  o = at({ mine: 'shoot r', rules: ['bricklayer'] }); o.B.bricks = 1; o.play('shoot'); assert.ok(!scored(o)); assert.equal(o.B.bricks, 0); assert.ok(o.did('rule', (e) => e.broken));
  for (const [hp, done] of [[3, false], [4, true]]) { o = at({ mine: 'coach r,coach g', rules: ['seeme'], hp: [4, hp] }); o.play('coach'); assert.equal(o.M.coach, done); assert.equal(o.q.ask, 'play', 'the ball is not lost'); o.play('coach'); if (!done) assert.equal(o.M.coach, true); }
  o = at({ mine: 'fast r,fast g', rules: ['learning'] }); o.play('fast'); const n = o.A.hand.length; o.play('fast'); assert.equal(o.A.hand.length, n - 1);
  o = at({ mine: 'shoot r,coach r', rules: ['royalguard'] }); o.play('coach'); assert.equal(cost(shoot(o)), 1);
  o = at({ mine: 'fast r 6', theirs: 'fast g 5', me: { 4: ['stakes'] }, rules: ['house'] }); o.play('stakes'); o.go(o.A.hand[0]).go(o.B.hand[0]); assert.equal(o.B.hand.length, 2, '5 and 2 more beat 6');
  o = at({ mine: 'dribble r', rules: ['nogaps', 'phantom'] }); o.B.men[2].at = 2; o.play('dribble'); assert.ok(o.did('shift', (e) => e.who === o.B.men[2] && e.who.at === 3)); assert.ok(!o.did('stun'));
  o = at({ mine: 'coach r,exhaust r,restrict y,foresee p', rules: ['latefee', 'homework'] }); o.M.played = 3; o.play('coach'); assert.equal(o.log.filter((e) => e.ev === 'rule').length, 2); o.play('restrict'); assert.equal(o.log.filter((e) => e.rule === 'homework').length, 1);
});
test('bosses: what they do to your turns', () => {
  const all = {}, note = (v) => { if (v.ev === 'rule') all[v.rule] = (all[v.rule] ?? 0) + 1; }; let drawn = 0;
  watch({ rules: ['subject', 'redpen', 'incometax', 'bailiff'], n: 20 }, (v, M) => { note(v); if (v.ev === 'retry') all.redpen = 1; if (v.ask === 'play' && v.side === 0) assert.ok(M.ban && v.uses.every((u) => !u.card || u.card.suit !== M.ban)); if (v.ask === 'play' && v.side === 1) assert.equal(M.ban, null); });
  watch({ rules: ['leash', 'fullcourt', 'cointoss', 'tribute', 'squeeze'], n: 20 }, (v, M) => { note(v); if (v.ev === 'judge' && v.reason === 'cointoss') assert.equal(v.side, 0); if (v.ask === 'discard' && v.side === 0) assert.equal(limitOf(M, M.teams[0]), Math.max(2, M.teams[0].hp - 1)); });
  watch({ me: { 4: ['cannon'] }, rules: ['program', 'bodydouble', 'bricklayer', 'angry', 'crownjewels'], n: 30 }, (v, M) => { note(v); if (v.ev === 'turn') drawn = 0; if (v.ev === 'draw' && v.why === 'turn') { drawn = v.cards.length; if (v.side === 0 && M.turn === 1) assert.ok(drawn <= 1); } if (v.ask === 'play' && v.side === 0 && M.turn === 2) assert.ok(!v.uses.some((u) => ['coach', 'fast', 'restrict', 'foresee', 'exhaust'].includes(u.as))); if (v.copy && v.ev === 'rule') { assert.equal(v.who.side, 1); assert.ok(SKILLS[v.copy]); } });
  watch({ they: { 2: ['engine'] }, rules: ['overclock'], n: 20 }, (v, M) => { if (v.ev === 'judge' && v.reason === 'engine') { if (M.teams[1].hp <= 3) assert.ok(v.ok); if (v.forced) all.overclock = 1; } });
  for (const k of ['subject', 'redpen', 'incometax', 'bailiff', 'leash', 'fullcourt', 'cointoss', 'tribute', 'program', 'bodydouble', 'bricklayer', 'angry', 'crownjewels', 'overclock']) assert.ok(all[k], `never: ${k}`);
});

// ---- the run ----
test('what is on offer: nothing he knows, nothing for keepers, one of three helps against the boss; what a boss has is never on offer', () => {
  for (const id of Object.keys(BOSS_SKILLS)) { assert.ok(!SKILLS[id] && !SKILL_IDS.includes(id)); assert.ok(hasIcon(BOSS_SKILLS[id].icon)); assert.ok(BOSS_SKILLS[id].text.length < 105, id); }
  assert.equal(whyNotLearn('cannon', 'MF', ['lob'], ['lob', 'cannon']), 'A teammate has it'); assert.equal(whyNotLearn('secondlife', 'DF', ['wall']), 'Only for a keeper');
  for (let s = 1; s <= 60; s++) {
    const run = R.newRun(YOU.ace, YOU.formation, s), rng = makeRng(s);
    for (let i = 0; i < 25; i++) {
      run.coins = 9; run.stageIdx = i % 3; const L = R.someSkills(run, 3), want = bossOf(run).against; assert.ok(L.length === 3 && new Set(L).size === 3 && L.every((k) => !R.cannotLearn(run, k))); assert.ok(L.some((k) => want.includes(k)) || want.every((k) => R.cannotLearn(run, k)));
      if (rng.chance(0.6)) R.learn(run, L[0], R.full(run) ? 1 + rng.int(3) : null); else R.newStock(run); assert.ok(run.books.every((k) => !run.skills.includes(k)));
    }
  }
});
test('bosses: nine teams that fit their formation, one for each stage, others in the next run', () => {
  const met = new Set();
  for (const b of BOSSES.flat()) {
    assert.ok(b.rules.every((k) => BOSS_SKILLS[k])); const run = R.newRun(YOU.ace, YOU.formation, 1); assert.ok(b.against.every((k) => SKILLS[k] && (k === YOU.ace || !R.cannotLearn(run, k))), `${b.id}: an Ace can learn all that helps`); assert.ok(b.aces[b.captain], b.id);
    for (const [i, L] of Object.entries(b.aces)) { const pos = posOf(b.formation)[i]; assert.equal(SKILLS[L[0]].pos, pos, b.id); L.slice(1).forEach((k) => assert.ok(!whyNotLearn(k, pos, [L[0]]), `${b.id}: ${k}`)); }
  }
  for (let s = 1; s <= 40; s++) { const a = R.newRun(YOU.ace, YOU.formation, s), b = R.newRun(YOU.ace, YOU.formation, s, a.bosses); a.bosses.forEach((id, i) => { met.add(id); assert.notEqual(b.bosses[i], id); }); }
  assert.equal(met.size, 9);
});

// ---- duels, Poach, curses, what has been played before (2027-01) ----
const duelOf = (o) => o.log.findLast((e) => e.ev === 'duel');
test('duels: whoever asks for one, every man on his feet adds his skill, on both sides; the prize comes only with a win', () => {
  const run = (skill, mine, theirs, more = {}) => { const o = at({ mine, theirs, me: { 4: [skill] }, ...more }); o.play('dare'); assert.equal(o.q.ask, 'duel'); o.go(o.A.hand[0]).go(o.B.hand[0]); return o; };
  let o = run('wrestler', 'fast r 5,shoot g', 'fast g 7,block r'); assert.deepEqual(duelOf(o).plus, [3, 0]); assert.ok(o.M.clear); o = run('wrestler', 'fast g 5,shoot g', 'fast g 7,block r'); assert.ok(!o.M.clear); assert.ok(!uses(o.M).some((u) => u.act), 'once a turn');
  o = run('underdog', 'fast r 5,shoot r', 'fast g 7', { hp: [2, 4] }); assert.equal(o.M.power, 1); assert.equal(cost(shoot(o)), 2); o = run('underdog', 'fast r 5,shoot r', 'fast g 7'); assert.equal(o.M.power, 0);
  o = run('provoke', 'fast r 5', 'fast r 8,block r'); assert.deepEqual(duelOf(o).plus, [0, -4]); assert.equal(o.B.hand.length, 0); o = run('provoke', 'fast r 5', 'fast g 8,block r'); assert.equal(o.B.hand.length, 1);
  o = run('cardsharp', 'fast r 5', 'fast g 6'); assert.equal(o.A.hand.length, 2);
  o = run('cardsharp', 'fast r 5', 'fast g 4', { they: { 1: ['enforcer'], 2: ['coolhead'] } }); assert.deepEqual(duelOf(o).plus, [-1, 3], 'two of theirs, one of yours'); assert.equal(duelOf(o).skills.length, 3);
  o = at({ mine: 'fast r 5', theirs: 'fast g 4', me: { 4: ['cardsharp'] }, they: { 1: ['enforcer'] } }); o.B.men[1].stun = o.M.count; o.play('dare'); o.go(o.A.hand[0]).go(o.B.hand[0]); assert.deepEqual(duelOf(o).plus, [2, 0], 'nobody who is stunned');
  o = at({ mine: 'fast r 5', theirs: 'fast g 4', me: { 4: ['cardsharp'] } }); o.play('dare').go(null); assert.equal(o.q.ask, 'play'); assert.equal(o.A.hand.length, 1); assert.ok(uses(o.M).some((u) => u.act === 'dare'), 'nothing is lost by thinking better of it');
});
test('duels of those in the way: Enforcer only for a Dribble, Cool Head only for a Shoot; Stare Down when an attack begins', () => {
  for (const [who, as, yes] of [['enforcer', 'dribble', true], ['enforcer', 'shoot', false], ['coolhead', 'shoot', true], ['coolhead', 'dribble', false]]) { const o = at({ mine: `${as} r,fast r`, theirs: 'fast g', they: { 1: [who] } }).play(as); assert.equal(!!o.q.uses?.some((u) => u.skill === who), yes, `${who} ${as}`); }
  let won = 0, n = 0, last = null; watch({ they: { 0: ['staredown'] }, say: (v) => (v.why === 'stare' ? 1 : undefined) }, (v, M) => { if (v.ask === 'may' && v.why === 'stare') assert.equal(M.turn, 1); if (last && v.ev === 'discard') { assert.equal(v.side, 0); won++; } last = v.ev === 'duel' && v.skill === 'staredown' && v.won && M.teams[0].hand.length ? v : null; if (v.ev === 'duel' && v.skill === 'staredown') { n++; assert.ok(v.plus[1] >= 2); } });
  assert.ok(n > 5 && won > 2);
});
test('Poach: one card down, one of theirs taken; not with an empty hand on either side', () => {
  let o = at({ mine: 'poach r,fast g', theirs: 'block r 9' }); o.play('poach'); assert.equal(o.q.why, 'poach'); o.go(o.q.cards[0]); assert.equal(o.q.ask, 'pick'); const c = o.B.hand[0]; o.go(0); assert.deepEqual(o.A.hand, [c]); assert.equal(o.B.hand.length, 0); assert.ok(o.A.open.has(c));
  for (const k of [{ mine: 'poach r', theirs: 'block r' }, { mine: 'poach r,fast g' }]) { o = at(k); assert.ok(!uses(o.M).some((u) => u.as === 'poach')); }
});
const hex = (type) => ({ ...curseCard(type), id: `${type}${Math.random()}`, side: 0 });
test('curses: never played, never shown in a duel, never a good judgement, but a place in the hand; Injure stops you after 3 cards', () => {
  let o = at({ mine: 'shoot r', theirs: 'fast g', me: { 4: ['control', 'trickshot', 'cardsharp'] } }); o.A.hand.push(hex('confuse')); assert.ok(uses(o.M).every((u) => !u.card || !isCurse(u.card))); o.A.hand.shift(); assert.deepEqual(uses(o.M), [], 'no duel with a curse alone');
  o = at({ mine: 'coach r,fast r,exhaust g,fast y,fast p', theirs: 'fast g' }); o.A.hand.push(hex('injure')); assert.equal(cardsLeft(o.M), 3); o.play('coach'); o.play('fast'); o.play('fast'); assert.equal(cardsLeft(o.M), 0); assert.ok(uses(o.M).every((u) => !u.card));
  o.A.hand = o.A.hand.filter((c) => !isCurse(c)); assert.equal(cardsLeft(o.M), Infinity); assert.ok(uses(o.M).some((u) => u.card), 'only while you hold it');
  o = at({ mine: 'shoot r,fast g,fast g', theirs: 'block r', me: { 4: ['matchboots'] } }); o.A.draw.push(hex('confuse')); o.play('shoot'); assert.ok(o.did('judge', (e) => !e.ok));
});
test('a goal of a boss puts a curse into your deck, twice a match at most; the run keeps it until it is taken out', () => {
  let most = 0; watch({ rules: ['badblood'], hp: [5, 9], n: 20 }, (v, M) => { most = Math.max(most, M.cursed.length); if (v.ev === 'curse') { assert.equal(v.side, 0); assert.ok(M.teams[0].draw.includes(v.card)); } }); assert.equal(most, 2);
  for (const b of BOSSES.flat()) assert.ok(b.rules.includes('badblood'));
  const run = R.newRun(YOU.ace, YOU.formation, 3); R.goTo(run, R.openNodes(run)[0].id); run.phase = 'match'; run.cur = run.map.floors[0].find((n) => R.FIGHTS.includes(n.kind)).id; R.win(run, ['injure']); run.todo = [];
  assert.equal(run.deck.length, 20); assert.equal(R.fullDeck(run).length, 21); assert.equal(R.unpack(JSON.parse(JSON.stringify(R.pack(run)))).curses[0].type, 'injure');
  run.coins = 2; assert.ok(!R.cure(run, 0)); run.coins = 3; assert.ok(R.cure(run, 0)); assert.equal(run.coins, 0); assert.equal(run.curses.length, 0);
  const cure = WORKSHOP.options.find((o) => o.cure); run.todo = [{ kind: 'event', id: WORKSHOP.id }]; assert.ok(!R.canChoose(run, cure)); R.addCurse(run, 'confuse'); assert.ok(R.canChoose(run, cure)); R.choose(run, cure); assert.equal(run.todo[0].cure, 1); assert.ok(R.cure(run, 0)); assert.equal(run.todo.length, 0);
  for (let i = 0; i < 20; i++) R.addCurse(run); assert.equal(run.curses.length, MAX_CURSES);
  for (const e of EVENTS) for (const o of e.options) if (o.curse) { run.curses = []; run.coins = 9; run.todo = [{ kind: 'event', id: e.id }]; assert.ok(R.choose(run, o).curse); assert.equal(run.curses.length, 1); }
});
test('what has been played before: the card that would be in vain is known before it is played', () => {
  let o = at({ mine: 'shoot r,shoot g,coach r', they: { 0: ['sameagain'] }, way: false }); o.B.last = 'red'; const U = (as, s) => uses(o.M).find((u) => u.as === as && u.card.suit === s);
  assert.equal(inVain(o.M, U('shoot', 'red')).id, 'sameagain'); assert.equal(inVain(o.M, U('shoot', 'green')), null); assert.equal(inVain(o.M, U('coach', 'red')), null); assert.deepEqual(trackers(o.M).find((t) => t.what === 'repeat').suits, ['red']);
  const u = U('shoot', 'red'); o.go(u); assert.ok(!scored(o), 'and so it is');
  o = at({ mine: 'shoot r', they: { 0: ['sameagain'] }, me: { 4: ['silence'] }, way: false }); o.B.last = 'red'; assert.equal(inVain(o.M, U('shoot', 'red')), null);
  o = at({ mine: 'fast r,fast g,coach g', rules: ['learning'], me: { 4: ['palette'] } }); o.play('fast'); assert.equal(inVain(o.M, U('fast', o.A.hand.find((c) => c.type === 'fast').suit)).rule, 'learning'); assert.ok(better(o.M, U('coach', 'green')) || o.M.suits.has('green'));
  // over whole matches: no Shoot that it warns of ever goes in
  let bad = false, seen = 0; watch({ they: { 0: ['sameagain', 'claim'], 1: ['gloves'] }, n: 40, say: (v, M) => { if (v.ask !== 'play' || v.side !== 0) return undefined; const u = decide(M, v); bad = !!u && !!inVain(M, u); if (bad) seen++; return u; } }, (v) => { if (v.ev === 'goal' && v.side === 0 && v.how === 'shoot') assert.ok(!bad); }); assert.ok(seen > 3);
});

// ---- a run through the real screens ----
const mem = {}; globalThis.localStorage ??= { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
const { openMatch } = await import('./match_screen.js');
const screens = await import('../src/ui/cardmode/screens.js');
const { cardMap } = await import('../src/ui/cardmode/map.js');
const { mapDraw } = await import('../src/ui/cardmode/map_draw.js');
const { map: sheet } = await import('../src/ui/screens_map.js');
test('the map draws with the page of the boss closed and open, and takes nothing away from the sheet it stands on', () => {
  for (const k of ['showBoss', 'drawBossPage', 'bossPage', 'pageAt']) assert.ok(!(k in sheet), `${k} is a name of the sheet`);
  assert.equal(cardMap.drawBoss, mapDraw.drawBoss); for (const k of ['home', 'ahead', 'playKey']) assert.equal(cardMap[k], sheet[k]);
});
test('whole runs through the screens: the draft, the boss shown at every stage, matches, prizes, the end; the next run has other bosses', slow, () => {
  const { g } = openMatch(1); let cur = null, name = '', before = [];
  g.go = (n, d) => { name = n; cur = screens[n]; cur?.enter?.(g, d); };
  const click = (b) => cur.event(g, { type: 'click', x: b.x + b.w / 2, y: b.y + b.h / 2, touch: true });
  for (let n = 0; n < 2; n++) {
    g.go('cards', { fresh: true }); const met = [];
    for (let i = 0; i < 12 && name === 'cards'; i++) { cur.draw(g, g.r); const L = cur.spots(g); click(L.find((s) => s.main && !s.off) ?? L.find((s) => s.id === `s${i % 5}`)); }
    for (let i = 0; i < 400 && name !== 'cards_over'; i++) {
      cur.draw(g, g.r); cur.update(g, 0.1);
      if (name === 'cards_map') {
        if (cur.bossPage) { met.push(cur.bossPage.id); cur.event(g, { type: 'click', x: 240, y: 130, touch: true }); assert.equal(cur.bossPage, null); if (cur.teamPage) cur.event(g, { type: 'key', action: 'ok' }); cur.draw(g, g.r); cur.event(g, { type: 'click', x: 210, y: 18, touch: true }); assert.ok(cur.bossPage, 'the button brings it back'); cur.draw(g, g.r); cur.event(g, { type: 'key', action: 'cancel' }); assert.ok(!cur.bossPage && !cur.teamPage); }
        cur.draw(g, g.r); cur.event(g, { type: 'key', action: 'ok' });
      } else if (name === 'cards_match') {
        const T = cur; T.pop = null; for (let k = 0; k < 90000 && T.win === null; k++) { T.scene = null; T.update(g, 0.2); if (T.held) T.goOn(); else if (T.mine) T.reply(decide({ ...T.M, rng: makeRng(k) }, T.mine)); }
        T.onEnd(true);
      } else { const L = cur.spots(g); click(L.find((s) => ['none', 'skip', 'stop'].includes(s.id)) ?? L.find((s) => !s.off && s.id !== 'exit')); }
    }
    assert.equal(name, 'cards_over'); cur.draw(g, g.r); assert.equal(met.length, 3); met.forEach((id, i) => assert.notEqual(id, before[i])); before = met;
  }
});
