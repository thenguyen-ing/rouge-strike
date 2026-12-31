// DEMO, "generals" version: a run of three matches. Five players put one deck of 40 together, eight cards each. Pure, no screen.
import { makeRng } from '../../../src/rng.js';
import { GENERALS, RUN_RIVALS, SKILLS, SUIT_IDS, TYPES, PACKS, RARES, YOU, goldOf } from './cards.js';

export const PATH = ['normal', 'elite', 'boss'];
export const COST = { suit: 1, gold: 3, rare: 2, sign: 4, hp: 5 };
export const PAY = [6, 8]; // coins after the first and the second match
export const MIN_DEFENCE = 8; // a deck keeps at least this many defence cards

const LETTER = { r: 'red', y: 'yellow', g: 'green', p: 'purple' };
// The eight cards of a player; the first is his own.
export function packOf(skill) {
  const g = GENERALS.findIndex((q) => q.skill === skill);
  return PACKS[skill].split(' ').map((s, k) => { const [type, l] = s.split(':'); return { type, suit: LETTER[l], n: 1 + ((g * 5 + k * 8) % 13), ...(k ? {} : { sig: skill }) }; });
}
export function newRun(skills, formation, seed) {
  return { rng: makeRng(seed), formation, hp: YOU.hp, stage: 0, coins: 0, seats: skills.map((skill) => ({ skill, cards: packOf(skill) })) };
}
export const deckOf = (run) => run.seats.flatMap((s) => s.cards);
export const special = (c) => !!(c.rare || c.own);
const isDefence = (c) => TYPES[c.type].kind === 'defence';

const rareCard = (run, id) => ({ type: RARES[id].type, suit: run.rng.pick(SUIT_IDS), n: 1 + run.rng.int(13), rare: id });
const rares = (run, n) => run.rng.shuffle(Object.keys(RARES)).slice(0, n).map((id) => rareCard(run, id));
// Won a match: twice one of three cards, coins, and one rare card in the shop.
export function win(run) {
  run.coins += PAY[run.stage] ?? 0;
  const L = rares(run, 7);
  run.prizes = [L.slice(0, 3), L.slice(3, 6)];
  run.sale = L[6]; run.wall = true; run.stage++;
}

// A card may go if it is nobody's own card and enough defence stays in the deck.
export function whyNot(run, seat, i, card) {
  const c = run.seats[seat].cards[i];
  if (c.sig) return 'His own card stays with him';
  if (isDefence(c) && !(card && isDefence(card)) && deckOf(run).filter(isDefence).length <= MIN_DEFENCE) return `Keep ${MIN_DEFENCE} defence cards`;
  return null;
}
export function swap(run, seat, i, card) { if (whyNot(run, seat, i, card)) return false; run.seats[seat].cards[i] = { ...card, own: true }; return true; }
export function pay(run, what) { if (run.coins < COST[what]) return false; run.coins -= COST[what]; return true; }
export function gild(run, seat, i) { const c = run.seats[seat].cards[i]; if (c.rare || c.sig || !pay(run, 'gold')) return false; run.seats[seat].cards[i] = { ...c, rare: goldOf(c.type) }; return true; }
export function dye(run, seat, i, suit) { const c = run.seats[seat].cards[i]; if (c.suit === suit || !pay(run, 'suit')) return false; run.seats[seat].cards[i] = { ...c, suit, own: true }; return true; }

export function thicken(run) { if (!run.wall || !pay(run, 'hp')) return false; run.wall = false; run.hp++; return true; } // one HP more for your goal, once a visit
export const candidates = (run, seat) => GENERALS.filter((g) => g.pos === SKILLS[run.seats[seat].skill].pos && !run.seats.some((s) => s.skill === g.skill)).map((g) => g.skill);
// What his place would look like: what you have won or paid for stays, his own cards fill the rest. (The old player takes his own card along.)
export function seatWith(run, seat, skill) {
  const kept = run.seats[seat].cards.filter((c) => special(c) && !c.sig), fresh = packOf(skill);
  for (const c of kept) { let k = fresh.findLastIndex((q) => !q.sig && !q.out && q.type === c.type); if (k < 0) k = fresh.findLastIndex((q) => !q.sig && !q.out && isDefence(q) === isDefence(c)); if (k < 0) k = fresh.findLastIndex((q) => !q.sig && !q.out); fresh[k] = { out: true, c }; }
  return { skill, cards: fresh.map((q) => (q.out ? q.c : q)) };
}
export function sign(run, seat, skill) { if (!pay(run, 'sign')) return false; run.seats[seat] = seatWith(run, seat, skill); return true; }

// The other side: the cards of its five, better from match to match.
export function rivalDeck(id) {
  const f = RUN_RIVALS[id], deck = f.skills.flatMap(packOf);
  for (const [k, how] of Object.entries(f.better ?? {})) deck[k] = { ...deck[k], ...how, ...(how.rare ? { type: RARES[how.rare].type } : {}) };
  return deck;
}
