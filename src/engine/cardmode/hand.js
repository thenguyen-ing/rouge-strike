// Card mode: what happens to the cards of a side, and to men who have lost a challenge. Used by everything that carries out the rules.
import { isCurse, curseCard } from '../../data/cardmode.js';
import { trait, idOf, sum, rule, ruleId } from './skills.js';

export const N = { start: 4, draw: 2, guard: 1, turns: 3, full: 10, floor: 2, stun: 1 };
// start = cards at kick-off (one more for the side that waits), draw = per turn, guard = for the side without the ball at every attack, turns of an attack,
// full = most cards you may hold at any time (no drawing in circles), floor = you always keep this many after a turn, stun = turns that whoever loses a challenge sits out

export function take(M, T) { if (!T.draw.length) { T.draw = M.rng.shuffle(T.disc); T.disc = []; } return T.draw.pop() ?? null; }
export const real = (T) => T.hand.filter((c) => !isCurse(c)); // the hand without curses: they have no suit and no number
export const keeper = (T) => T.men[0];
export const out = (M, m) => m.stun > 0 && m.stun >= M.count; // he has lost a challenge: no part in this turn (m.stun = the last turn he misses)
export const steady = (M, m) => m.pos === 'GK' || !!trait(m, 'steady') || !!rule(M.teams[m.side], 'steadyAll'); // never stunned
export function* stun(M, L, side) {
  const all = L.filter(Boolean), men = all.filter((m) => !steady(M, m)), firm = all.filter((m) => m.pos !== 'GK' && trait(m, 'steady'));
  for (const m of men) m.stun = M.count + N.stun;
  const T = M.teams[side]; if (!men.length && all.some((m) => m.pos !== 'GK') && rule(T, 'steadyAll') && !M.span.has('steadyAll')) { M.span.add('steadyAll'); yield bossEvent(T, 'steadyAll'); } // said once an attack
  if (men.length || firm.length) yield { ev: 'stun', side, men, skills: firm.map((m) => [m, idOf(m, 'steady')]) };
}
// A skill that works by itself does so once a turn: true the first time
export function once(M, m, key) { const k = `${m.side}${m.i}${key}`; if (M.auto.has(k)) return false; M.auto.add(k); return true; }
// Something a boss has for his whole team. `more` = what it did
export const bossEvent = (T, key, more = {}) => ({ ev: 'rule', side: T.side, who: T.captain, rule: ruleId(T, key), ...more });

// `T.open` = cards of this hand the other side has seen. A card goes to the discards of the side it belongs to, whoever holds it.
const home = (T, c) => (c.side === undefined || c.side === T.side ? T : T.foe);
export const drop = (T, c) => { T.hand.splice(T.hand.indexOf(c), 1); T.open.delete(c); home(T, c).disc.push(c); };
export function* draw(M, side, n, why, skills) {
  const T = M.teams[side], got = [];
  for (let i = 0; i < n && T.hand.length < N.full; i++) { const c = take(M, T); if (c) { T.hand.push(c); got.push(c); } }
  if (got.length) yield { ev: 'draw', side, cards: got, why, skills };
}
// Cards a side loses, whichever they are
export function* rob(M, side, n, why) {
  const O = M.teams[side], L = [];
  for (let i = 0; i < n && O.hand.length; i++) { const c = O.hand[M.rng.int(O.hand.length)]; drop(O, c); L.push(c); }
  if (L.length) yield { ev: 'discard', side, cards: L, why };
}
// `side` gets a card of the other side: out of its hand, or (from = 'pile') the one that has just been played. It knows what it has lost.
export function* grab(M, side, c, from, by) {
  const T = M.teams[side], O = T.foe, L = from === 'pile' ? home(O, c).disc : O.hand;
  if (T.hand.length >= N.full || !L.includes(c)) return;
  L.splice(L.indexOf(c), 1); O.open.delete(c); T.hand.push(c); T.open.add(c);
  yield { ev: 'grab', side, card: c, from, ...by };
}
// `side` has to show `n` of `cards`, which ones it says itself. `who` and `skill` ask for it. then(list) = does a question about them follow?
export function* show(M, side, cards, n, who, skill, then = () => false) {
  const T = M.teams[side], good = cards.filter((c) => !isCurse(c)); if (good.length) cards = good; // a curse is only shown when there is nothing else
  const list = cards.length <= n ? cards.slice() : yield { ask: 'show', side, cards: cards.slice(), n, who, skill };
  for (const m of T.men) if (!out(M, m) && trait(m, 'showDraw') && once(M, m, 'showDraw')) { yield { ev: 'skill', who: m, skill: idOf(m, 'showDraw') }; yield* draw(M, side, sum(m, 'showDraw'), 'skill'); }
  for (const c of list) T.open.add(c);
  yield { ev: 'show', side, cards: list, who, skill, then: then(list) };
  return list;
}
// A curse goes into the deck of `side`, at a place nobody knows, and stays there for the whole run (`M.cursed` is what the run takes over)
export function* curse(M, side, type, by) {
  const T = M.teams[side], card = { ...curseCard(type), id: `c${side}${M.cursed.length}`, side };
  M.cursed.push({ side, type }); T.draw.splice(M.rng.int(T.draw.length + 1), 0, card);
  yield { ev: 'curse', side, card, ...by };
}
