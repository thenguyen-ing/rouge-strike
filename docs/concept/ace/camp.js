// DEMO of the Ace mode: what the Ace owns between matches, and what the shop does to it. Pure; the screen is shop.js. Prices are those of the game (run.js) as far as it has them.
import { RARES, EXTRA_HP, SUIT_IDS, goldOf, curseCard, TYPES } from '../../../src/data/cardmode.js';
import { SKILLS } from '../../../src/data/cardskills.js';
import { LEAST, MAX_SKILLS, MAX_COPIES, learnable, isDefence } from './team.js';

export const COST = { gold: 3, suit: 1, rare: 2, sig: 4, skill: 4, hp: 5, cure: 3, stock: 1 }, PAY = { 1: 4, 2: 6, 3: 8 }, START = 20, MAX_HP = 6;
// `team` = what setup.js has put together (team.js, yours)
export function newCamp(rng, team) {
  const main = team.seats.find((s) => s.main), C = { rng, team, ace: main.skill, skills: [...main.skills], deck: team.deck.map((c) => ({ ...c })), curses: [curseCard('confuse')], hp: team.hp - (EXTRA_HP[team.formation] ?? 0), grown: false, coins: START, wins: 0 };
  restock(C); return C;
}
const pay = (C, what) => { if (C.coins < COST[what]) return false; C.coins -= COST[what]; return true; };
export const copies = (C) => C.deck.filter((c) => c.sig === C.ace).length;
function restock(C) {
  const { rng } = C, suit = () => rng.pick(SUIT_IDS), n = () => 1 + rng.int(13);
  C.sale = rng.shuffle(Object.keys(RARES)).slice(0, 3).map((id) => ({ type: RARES[id].type, suit: suit(), n: n(), rare: id }));
  C.own = { ...C.deck.find((c) => c.sig === C.ace), suit: suit(), n: n() }; delete C.own.rare; // one more of the Ace's own card
  C.books = rng.shuffle(learnable(C.skills)).slice(0, 3);
}
export function newStock(C) { if (!pay(C, 'stock')) return false; restock(C); return true; }

// ---- cards ----
// what card `c` becomes, or null: an own card and a special one are as good as they get
export const better = (c) => (c.sig || c.rare || !goldOf(c.type) ? null : { ...c, rare: goldOf(c.type) });
export function gild(C, i) { const to = better(C.deck[i]); if (!to || !pay(C, 'gold')) return false; C.deck[i] = to; return true; }
export function dye(C, i, suit) { if (C.deck[i].suit === suit || !pay(C, 'suit')) return false; C.deck[i] = { ...C.deck[i], suit }; return true; }
export function cure(C, i) { if (!C.curses[i] || !pay(C, 'cure')) return false; C.curses.splice(i, 1); return true; }
// why card i cannot make room for `card` (null = it can): the deck always has 20 cards, and enough of what every deck needs
export function whyNot(C, i, card) {
  const c = C.deck[i]; if (c.sig) return 'His own card stays';
  const after = C.deck.map((q, k) => (k === i ? card : q)), low = (t, n) => after.filter(t).length < n && after.filter(t).length < C.deck.filter(t).length;
  for (const type of ['shoot', 'block']) if (low((q) => q.type === type, LEAST[type])) return `Keep ${LEAST[type]} ${TYPES[type].name}s`;
  return low(isDefence, LEAST.defence) ? `Keep ${LEAST.defence} defence cards` : null;
}
export const priceOf = (card) => (card.sig ? 'sig' : 'rare');
export const noMore = (C, card) => (card.sig && copies(C) >= MAX_COPIES ? `${MAX_COPIES} at most` : null);
export function swap(C, i, card) {
  if (whyNot(C, i, card) || noMore(C, card) || !pay(C, priceOf(card))) return false;
  C.deck[i] = { ...card }; if (card === C.own) C.own = null; else C.sale = C.sale.filter((q) => q !== card); return true;
}
// ---- the Ace ----
export const full = (C) => C.skills.length >= MAX_SKILLS;
export function learn(C, skill, forget = null) { // forget = place of the skill that goes when he is full; the first is his own
  if (!C.books.includes(skill) || C.skills.includes(skill) || (full(C) && !(forget > 0 && SKILLS[C.skills[forget]])) || !pay(C, 'skill')) return false;
  if (full(C)) C.skills[forget] = skill; else C.skills.push(skill); C.books = C.books.filter((s) => s !== skill); return true;
}
export function thicken(C) { if (C.grown || C.hp >= MAX_HP || !pay(C, 'hp')) return false; C.grown = true; C.hp++; return true; }
// the side for the next match, and what comes after it
export const sideFor = (C) => ({ ...C.team, seats: C.team.seats.map((s) => (s.main ? { ...s, skills: C.skills } : s)), deck: [...C.deck, ...C.curses], hp: C.hp + (EXTRA_HP[C.team.formation] ?? 0) });
export function won(C, foes) { C.coins += PAY[foes]; C.wins++; C.grown = false; restock(C); }
