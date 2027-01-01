// Card mode: a run of three stages, a map in each like the main game's. Five players put one deck of 40 together; on the way they learn skills and
// their cards get better. Pure, no screen. `run` is plain data but for run.rng.
//   run.phase  map | match | over | won     run.todo = what waits for you before the map, the first one is on the screen:
//   run.curses = the curses in your deck, they belong to no player.
//   { kind: 'card', cards }  { kind: 'skill', skills, from }  { kind: 'free', gold | suit | cure: n }  { kind: 'event', id }
import { makeRng, hashSeed } from '../../rng.js';
import { generateStageMap } from '../map.js';
import { GENERALS, SKILLS, SUIT_IDS, RARES, STAGES, YOU, EXTRA_HP, CURSES, MAX_CURSES, curseCard, goldOf } from '../../data/cardmode.js';
import { SKILL_IDS } from '../../data/cardskills.js';
import { BOSSES } from '../../data/cardbosses.js';
import { EVENTS, WORKSHOP } from '../../data/cardevents.js';
import { packOf, special, isDefence, MIN_DEFENCE } from './cards.js';
import { SLOTS, whyNotLearn, RENAMED } from './skills.js';
import { rivalAt, bossOf } from './rivals.js';
export { packOf, special, MIN_DEFENCE };

export const COST = { suit: 1, gold: 3, rare: 2, sign: 4, hp: 5, skill: 4, stock: 1, again: 1, cure: 3 };
export const PAY = { match: 4, elite: 6, boss: 8 }; // coins for a win
export const MAX_HP = 6;
export const OFFERED = 3; // players for each position in the shop
export const FIGHTS = ['match', 'elite', 'boss'];
// play, grow, play, grow, get ready, boss
const PLACES = [{ match: 0.8, elite: 0.2 }, { lab: 0.4, rest: 0.3, event: 0.3 }, { match: 0.45, elite: 0.35, event: 0.2 }, { lab: 0.35, rest: 0.35, event: 0.3 }, { rest: 0.4, lab: 0.4, event: 0.2 }];

// `last` = bosses of the run before: they do not come again at once
export function newRun(skills, formation, seed, last = []) {
  const run = { v: 2, seed, rng: makeRng(hashSeed('cards', seed)), formation, hp: YOU.hp + (EXTRA_HP[formation] ?? 0), coins: 2, stageIdx: 0, phase: 'map', todo: [], next: null, won: 0, met: [], curses: [], seats: skills.map((skill) => ({ skill, learned: [], cards: packOf(skill) })) };
  run.bosses = BOSSES.map((L) => run.rng.pick(L.filter((b) => !last.includes(b.id))).id);
  startStage(run, 0);
  return run;
}
function startStage(run, i) {
  run.stageIdx = i; run.cur = null; run.visited = []; run.phase = 'map'; run.grown = false; // grown = the goal has been made stronger in this stage
  run.map = generateStageMap(run.seed, i, { kinds: PLACES });
  restock(run);
}
export const deckOf = (run) => run.seats.flatMap((s) => s.cards); // what the players have brought: always 40
export const fullDeck = (run) => [...deckOf(run), ...run.curses]; // what you play with
export function addCurse(run, type = run.rng.pick(CURSES)) { if (run.curses.length >= MAX_CURSES) return null; const c = curseCard(type); run.curses.push(c); return c; }
export const skillsAt = (run, seat) => [run.seats[seat].skill, ...run.seats[seat].learned];
export const posAt = (run, seat) => SKILLS[run.seats[seat].skill].pos;

// ---- the way ----
export function openNodes(run) { if (run.phase !== 'map' || run.todo.length) return []; return (run.cur ? run.map.byId[run.cur].next : run.map.floors[0].map((n) => n.id)).map((id) => run.map.byId[id]); }
export function goTo(run, id) {
  const n = openNodes(run).find((q) => q.id === id);
  if (!n) return false;
  run.cur = id; run.visited.push(id);
  if (FIGHTS.includes(n.kind)) run.phase = 'match';
  else if (n.kind === 'lab') run.todo.push({ kind: 'skill', skills: someSkills(run, 3), from: 'lab' });
  else if (n.kind === 'rest') run.todo.push({ kind: 'event', id: WORKSHOP.id });
  else run.todo.push({ kind: 'event', id: someEvent(run) });
  return true;
}
export const rival = (run) => rivalAt(run, run.map.byId[run.cur]);
// `cursed` = types of the curses this match has put into your deck
export function win(run, cursed = []) {
  for (const type of cursed) addCurse(run, type);
  const { kind } = run.map.byId[run.cur];
  run.won++; run.coins += PAY[kind]; run.next = null; run.phase = 'map'; run.leave = kind === 'boss' && run.stageIdx < STAGES.length - 1;
  if (kind === 'boss' && run.stageIdx === STAGES.length - 1) { run.phase = 'won'; return; }
  run.todo.push({ kind: 'card', cards: rares(run, 3) });
  if (kind === 'elite') run.todo.push({ kind: 'skill', skills: someSkills(run, 3), from: 'win' });
  if (kind === 'boss') { run.todo.push({ kind: 'card', cards: rares(run, 3) }, { kind: 'skill', skills: someSkills(run, 3), from: 'win' }); }
}
export function lost(run) { run.phase = 'over'; }
// What was on the screen is done. After a boss the next stage begins when everything has been picked.
export function done(run) { run.todo.shift(); if (!run.todo.length && run.leave) { run.leave = false; startStage(run, run.stageIdx + 1); } }

// ---- events ----
const EVENT = Object.fromEntries([WORKSHOP, ...EVENTS].map((e) => [e.id, e]));
export const eventOf = (t) => EVENT[t.id];
function someEvent(run) { let L = EVENTS.filter((e) => !run.met.includes(e.id)); if (!L.length) { run.met = []; L = EVENTS; } const e = run.rng.pick(L); run.met.push(e.id); return e.id; }
export const canChoose = (run, o) => run.coins >= (o.need?.coins ?? 0) && !(o.cure && !run.curses.length);
// Returns what came of it when chance has decided ({ card, was }) or a curse has come ({ curse }), else null.
export function choose(run, o) {
  if (!canChoose(run, o)) return null;
  let out = null;
  run.coins += (o.coins ?? 0) - (o.need?.coins ?? 0);
  if (o.next) { run.next = { ...run.next }; for (const [k, v] of Object.entries(o.next)) run.next[k] = (run.next[k] ?? 0) + v; }
  const after = [];
  if (o.free) after.push({ kind: 'free', ...o.free });
  if (o.gain === 'card') after.push({ kind: 'card', cards: rares(run, 3) });
  if (o.gain === 'skill') after.push({ kind: 'skill', skills: someSkills(run, 3), from: 'win' });
  if (o.gain === 'random') out = luck(run);
  if (o.cure) after.push({ kind: 'free', cure: 1 });
  if (o.curse) { const c = addCurse(run, o.curse === 'random' ? undefined : o.curse); if (c) out = { curse: c }; }
  run.todo.splice(1, 0, ...after);
  done(run);
  return out;
}
function luck(run) {
  const L = run.seats.flatMap((s, a) => s.cards.map((c, b) => [a, b, c])).filter(([, , c]) => !c.rare && !c.sig);
  if (!L.length) { run.coins += 2; return null; }
  const [a, b, c] = run.rng.pick(L), card = { ...c, rare: goldOf(c.type) };
  run.seats[a].cards[b] = card;
  return { card, seat: a, was: c };
}

// ---- skills ----
// Skills to choose from: only such that somebody in the team can still learn.
// Among three there is always one that helps against the boss of the stage (after a boss: of the next one).
export function someSkills(run, n, not = []) {
  const all = run.rng.shuffle(SKILL_IDS.filter((s) => !not.includes(s) && teachable(run, s))), L = all.slice(0, n), { against } = bossOf(run, run.stageIdx + (run.leave ? 1 : 0));
  if (n >= 3 && !L.some((s) => against.includes(s))) { const s = all.find((q) => against.includes(q)); if (s) L[run.rng.int(L.length)] = s; }
  return L;
}
export const teamSkills = (run) => run.seats.flatMap((_, i) => skillsAt(run, i));
export const cannotLearn = (run, seat, skill) => whyNotLearn(skill, posAt(run, seat), skillsAt(run, seat), teamSkills(run));
const teachable = (run, s) => run.seats.some((_, i) => !cannotLearn(run, i, s));
export const full = (run, seat) => run.seats[seat].learned.length >= SLOTS - 1;
// `forget` = place among the learnt ones when there is no room left
export function learn(run, seat, skill, forget = null) {
  const L = run.seats[seat].learned;
  if (cannotLearn(run, seat, skill) || (full(run, seat) && !L[forget])) return false;
  if (full(run, seat)) L[forget] = skill; else L.push(skill);
  freshBook(run);
  return true;
}
export function otherSkills(run) { const t = run.todo[0]; if (t?.kind !== 'skill' || t.from !== 'lab' || !pay(run, 'again')) return false; t.skills = someSkills(run, 3, t.skills); return true; }

// ---- the shop, open all the time ----
const rareCard = (run, id) => ({ type: RARES[id].type, suit: run.rng.pick(SUIT_IDS), n: 1 + run.rng.int(13), rare: id });
const rares = (run, n) => run.rng.shuffle(Object.keys(RARES)).slice(0, n).map((id) => rareCard(run, id));
function restock(run) {
  run.sale = rares(run, 3); run.book = someSkills(run, 1)[0] ?? null;
  const team = teamSkills(run); run.market = Object.fromEntries(['GK', 'DF', 'MF', 'FW'].map((pos) => [pos, run.rng.shuffle(GENERALS.filter((g) => g.pos === pos && !team.includes(g.skill))).slice(0, OFFERED).map((g) => g.skill)]));
}
// The book in the shop is about a skill the team has got elsewhere in the meantime: another one, for nothing
function freshBook(run) { if (run.book && !teachable(run, run.book)) run.book = someSkills(run, 1)[0] ?? null; }
export function newStock(run) { if (!pay(run, 'stock')) return false; restock(run); return true; }
export function pay(run, what) { if (run.coins < COST[what]) return false; run.coins -= COST[what]; return true; }
export function buyBook(run) { if (!run.book || !pay(run, 'skill')) return false; run.todo.unshift({ kind: 'skill', skills: [run.book], from: 'shop' }); run.book = null; return true; }

// A card may go if it is nobody's own card and enough defence stays in the deck.
export function whyNot(run, seat, i, card) {
  if (seat < 0) return 'A curse makes no room';
  const c = run.seats[seat].cards[i];
  if (c.sig) return 'His own card stays with him';
  if (isDefence(c) && !(card && isDefence(card)) && deckOf(run).filter(isDefence).length <= MIN_DEFENCE) return `Keep ${MIN_DEFENCE} defence cards`;
  return null;
}
export function swap(run, seat, i, card) { if (whyNot(run, seat, i, card)) return false; run.seats[seat].cards[i] = { ...card, own: true }; return true; }
// Improving a card costs coins, or nothing while a training or an event has given you some for free.
const free = (run, what) => (run.todo[0]?.kind === 'free' ? run.todo[0][what] ?? 0 : 0);
export const freeOf = free;
export const canImprove = (run, what) => (run.todo[0]?.kind === 'free' ? free(run, what) > 0 : run.coins >= COST[what]);
function spend(run, what) { const t = run.todo[0]; if (t?.kind !== 'free') return pay(run, what); if (!free(run, what)) return false; t[what]--; if (!t.gold && !t.suit && !t.cure) done(run); return true; }
export function cure(run, i) { if (!run.curses[i] || !spend(run, 'cure')) return false; run.curses.splice(i, 1); return true; } // a curse is taken out of the deck for good
export function gild(run, seat, i) { const c = run.seats[seat].cards[i]; if (c.rare || c.sig || !spend(run, 'gold')) return false; run.seats[seat].cards[i] = { ...c, rare: goldOf(c.type) }; return true; }
export function dye(run, seat, i, suit) { const c = run.seats[seat].cards[i]; if (c.suit === suit || !spend(run, 'suit')) return false; run.seats[seat].cards[i] = { ...c, suit, own: true }; return true; }
export function thicken(run) { if (run.grown || run.hp >= MAX_HP || !pay(run, 'hp')) return false; run.grown = true; run.hp++; return true; } // one HP more for your goal, once a stage

// Who could take his place: three for each position, new goods bring others. Nobody whose own skill a teammate has (his own place may know it: it is forgotten then).
export const candidates = (run, seat) => run.market[posAt(run, seat)].filter((s) => !run.seats.some((_, i) => (i === seat ? run.seats[i].skill === s : skillsAt(run, i).includes(s))));
// What his place would look like: what you have won, paid for or taught stays, his own cards fill the rest. (The old player takes his own card along.)
export function seatWith(run, seat, skill) {
  const old = run.seats[seat], kept = old.cards.filter((c) => special(c) && !c.sig), fresh = packOf(skill);
  for (const c of kept) { let k = fresh.findLastIndex((q) => !q.sig && !q.out && q.type === c.type); if (k < 0) k = fresh.findLastIndex((q) => !q.sig && !q.out && isDefence(q) === isDefence(c)); if (k < 0) k = fresh.findLastIndex((q) => !q.sig && !q.out); fresh[k] = { out: true, c }; }
  return { skill, learned: old.learned.filter((s) => s !== skill), cards: fresh.map((q) => (q.out ? q.c : q)) };
}
export function sign(run, seat, skill) { if (!candidates(run, seat).includes(skill) || !pay(run, 'sign')) return false; run.seats[seat] = seatWith(run, seat, skill); freshBook(run); return true; }

// ---- on disk ----
export function pack(run) { const { rng, ...rest } = run; return { ...rest, rs: rng.state() }; }
// every skill id in it that has a new name
const renamed = (d) => JSON.parse(JSON.stringify(d), (k, v) => (typeof v === 'string' && Object.hasOwn(RENAMED, v) ? RENAMED[v] : v));
export function unpack(d) { if (d?.v !== 2) return null; const { rs, ...rest } = renamed(d), run = { ...rest, rng: makeRng(0, rs) }; run.curses ??= []; run.bosses ??= BOSSES.map((L) => L[0].id); if (!run.market) restock(run); run.map = { ...run.map, floors: run.map.floors.map((L) => L.map((n) => run.map.byId[n.id])) }; return run; } // on disk a place is written twice; here it must be one thing again, or the map does not know its own open places; // an older run has neither
