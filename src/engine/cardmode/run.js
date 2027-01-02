// Card mode: a run of three stages, a map in each like the main game's. One Ace with skills and HP, mystery players round him, a deck of 20; on the way he
// learns skills and the cards get better. Pure, no screen. `run` is plain data but for run.rng.
//   run.ace = the skill he comes with (that is who he is), run.skills = all he knows (the first is his own), run.deck = 20 cards, run.curses = what comes on top
//   run.phase  map | match | over | won     run.todo = what waits for you before the map, the first one is on the screen:
//   { kind: 'card', cards }  { kind: 'skill', skills, from }  { kind: 'free', gold | suit | cure: n }  { kind: 'event', id }
import { makeRng, hashSeed } from '../../rng.js';
import { generateStageMap } from '../map.js';
import { SKILLS, SUIT_IDS, RARES, STAGES, YOU, EXTRA_HP, CURSES, MAX_CURSES, curseCard } from '../../data/cardmode.js';
import { SKILL_IDS } from '../../data/cardskills.js';
import { BOSSES } from '../../data/cardbosses.js';
import { EVENTS, WORKSHOP } from '../../data/cardevents.js';
import { buildDeck, better, whyStays, MAX_COPIES } from './cards.js';
import { SLOTS, whyNotLearn, RENAMED } from './skills.js';
import { rivalAt, bossOf, yourSeats, aceSeat } from './rivals.js';

export const COST = { suit: 1, gold: 3, rare: 2, sig: 4, hp: 5, skill: 4, stock: 1, again: 1, cure: 3 };
export const PAY = { match: 4, elite: 6, boss: 8 }; // coins for a win
export const MAX_HP = 6, BOOKS = 3; // BOOKS = skills on offer in the shop
export const FIGHTS = ['match', 'elite', 'boss'];
// play, grow, play, grow, get ready, boss
const PLACES = [{ match: 0.8, elite: 0.2 }, { lab: 0.4, rest: 0.3, event: 0.3 }, { match: 0.45, elite: 0.35, event: 0.2 }, { lab: 0.35, rest: 0.35, event: 0.3 }, { rest: 0.4, lab: 0.4, event: 0.2 }];

// `last` = bosses of the run before: they do not come again at once
export function newRun(ace, formation, seed, last = []) {
  const run = { v: 3, seed, rng: makeRng(hashSeed('cards', seed)), formation, ace, skills: [ace], deck: [], hp: YOU.hp + (EXTRA_HP[formation] ?? 0), coins: 2, stageIdx: 0, phase: 'map', todo: [], next: null, won: 0, met: [], curses: [] };
  run.deck = buildDeck(run.rng, yourSeats(run), aceSeat(run));
  run.bosses = BOSSES.map((L) => run.rng.pick(L.filter((b) => !last.includes(b.id))).id);
  startStage(run, 0);
  return run;
}
function startStage(run, i) {
  run.stageIdx = i; run.cur = null; run.visited = []; run.phase = 'map'; run.grown = false; // grown = the Ace has got an HP more in this stage
  run.map = generateStageMap(run.seed, i, { kinds: PLACES });
  restock(run);
}
export const fullDeck = (run) => [...run.deck, ...run.curses]; // what you play with
export function addCurse(run, type = run.rng.pick(CURSES)) { if (run.curses.length >= MAX_CURSES) return null; const c = curseCard(type); run.curses.push(c); return c; }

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
  const own = kind === 'match' || copies(run) >= MAX_COPIES ? [] : [ownCard(run)]; // an elite and a boss also have a card of the Ace's own kind
  run.todo.push({ kind: 'card', cards: [...rares(run, 3 - own.length), ...own] });
  if (kind === 'boss') run.todo.push({ kind: 'card', cards: rares(run, 3) });
  if (kind !== 'match') run.todo.push({ kind: 'skill', skills: someSkills(run, 3), from: 'win' });
  restock(run);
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
  const L = run.deck.map((_, i) => i).filter((i) => better(run.deck[i]));
  if (!L.length) { run.coins += 2; return null; }
  const i = run.rng.pick(L), was = run.deck[i]; run.deck[i] = better(was);
  return { card: run.deck[i], was };
}

// ---- skills: only the Ace has any ----
export const cannotLearn = (run, skill) => (SKILLS[skill].pos === 'GK' ? 'Only for a keeper' : SKILLS[skill].echo ? 'Nobody to learn it from' : whyNotLearn(skill, SKILLS[run.ace].pos, run.skills)); // echo = it takes the own skill of a teammate, and they have none
// Skills to choose from. Among three there is always one that helps against the boss of the stage (after a boss: of the next one).
export function someSkills(run, n, not = []) {
  const all = run.rng.shuffle(SKILL_IDS.filter((s) => !not.includes(s) && !cannotLearn(run, s))), L = all.slice(0, n), { against } = bossOf(run, run.stageIdx + (run.leave ? 1 : 0));
  if (n >= 3 && !L.some((s) => against.includes(s))) { const s = all.find((q) => against.includes(q)); if (s) L[run.rng.int(L.length)] = s; }
  return L;
}
export const full = (run) => run.skills.length >= SLOTS;
// `forget` = place of the skill that goes when there is no room left; the first one is his own and stays
export function learn(run, skill, forget = null) {
  if (cannotLearn(run, skill) || (full(run) && !(forget > 0 && run.skills[forget]))) return false;
  if (full(run)) run.skills[forget] = skill; else run.skills.push(skill);
  run.books = run.books.filter((s) => s !== skill);
  return true;
}
export function otherSkills(run) { const t = run.todo[0]; if (t?.kind !== 'skill' || t.from !== 'lab' || !pay(run, 'again')) return false; t.skills = someSkills(run, 3, t.skills); return true; }

// ---- the shop, open all the time ----
const dice = (run) => ({ suit: run.rng.pick(SUIT_IDS), n: 1 + run.rng.int(13) });
const rares = (run, n) => run.rng.shuffle(Object.keys(RARES)).slice(0, n).map((id) => ({ type: RARES[id].type, ...dice(run), rare: id }));
export const copies = (run) => run.deck.filter((c) => c.sig === run.ace).length;
const ownCard = (run) => ({ type: run.deck.find((c) => c.sig === run.ace).type, ...dice(run), sig: run.ace }); // one more of the card that is named after him
function restock(run) { run.sale = rares(run, 3); run.own = ownCard(run); run.books = someSkills(run, BOOKS); }
export function newStock(run) { if (!pay(run, 'stock')) return false; restock(run); return true; }
export function pay(run, what) { if (run.coins < COST[what]) return false; run.coins -= COST[what]; return true; }
export const buyBook = (run, skill, forget = null) => run.books.includes(skill) && run.coins >= COST.skill && learn(run, skill, forget) && pay(run, 'skill');

// A new card always takes the place of another one: a deck has 20. Why not (null = it can)?
export const noMore = (run, card) => (card.sig && copies(run) >= MAX_COPIES ? `${MAX_COPIES} at most` : null);
export const whyNot = (run, i, card) => noMore(run, card) ?? whyStays(run.deck, i, card);
export function swap(run, i, card) { if (whyNot(run, i, card)) return false; run.deck[i] = { ...card }; return true; }
export const priceOf = (card) => (card.sig ? 'sig' : 'rare');
export function buy(run, i, card) { // one of run.sale, or run.own
  if (run.coins < COST[priceOf(card)] || !swap(run, i, card)) return false;
  pay(run, priceOf(card)); if (card === run.own) run.own = null; else run.sale = run.sale.filter((c) => c !== card); return true;
}
// Improving a card costs coins, or nothing while a training or an event has given you some for free.
export const freeOf = (run, what) => (run.todo[0]?.kind === 'free' ? run.todo[0][what] ?? 0 : 0);
export const canImprove = (run, what) => (run.todo[0]?.kind === 'free' ? freeOf(run, what) > 0 : run.coins >= COST[what]);
function spend(run, what) { const t = run.todo[0]; if (t?.kind !== 'free') return pay(run, what); if (!freeOf(run, what)) return false; t[what]--; if (!t.gold && !t.suit && !t.cure) done(run); return true; }
export function cure(run, i) { if (!run.curses[i] || !spend(run, 'cure')) return false; run.curses.splice(i, 1); return true; } // a curse is taken out of the deck for good
export function gild(run, i) { const to = better(run.deck[i]); if (!to || !spend(run, 'gold')) return false; run.deck[i] = to; return true; }
export function dye(run, i, suit) { if (run.deck[i].suit === suit || !spend(run, 'suit')) return false; run.deck[i] = { ...run.deck[i], suit }; return true; }
export function thicken(run) { if (run.grown || run.hp >= MAX_HP || !pay(run, 'hp')) return false; run.grown = true; run.hp++; return true; } // one HP more for the Ace, once a stage

// ---- on disk ----
export function pack(run) { const { rng, ...rest } = run; return { ...rest, rs: rng.state() }; }
// every skill id in it that has a new name
const renamed = (d) => JSON.parse(JSON.stringify(d), (k, v) => (typeof v === 'string' && Object.hasOwn(RENAMED, v) ? RENAMED[v] : v));
// A run with five players (v 2, before the Ace) cannot go on: null
export function unpack(d) {
  if (d?.v !== 3) return null;
  const { rs, ...rest } = renamed(d), run = { ...rest, rng: makeRng(0, rs) };
  run.map = { ...run.map, floors: run.map.floors.map((L) => L.map((n) => run.map.byId[n.id])) }; // on disk a place is written twice; here it must be one thing again, or the map does not know its own open places
  return run;
}
