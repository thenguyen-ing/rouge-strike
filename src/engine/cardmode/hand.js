// Card mode: what happens to the cards of a side, and to men who have lost a challenge. Used by rules.js (a match) and acts.js (skills he uses himself).
import { trait, idOf, sum, rule } from './skills.js';

export const N = { start: 4, draw: 2, guard: 1, turns: 3, full: 10, floor: 2, stun: 1 };
// start = cards at kick-off (one more for the side that waits), draw = per turn, guard = for the side without the ball at every attack, turns of an attack,
// full = most cards you may hold at any time (no drawing in circles), floor = you always keep this many after a turn, stun = turns that whoever loses a challenge sits out

export function take(M, T) { if (!T.draw.length) { T.draw = M.rng.shuffle(T.disc); T.disc = []; } return T.draw.pop() ?? null; }
export const keeper = (T) => T.men[0];
export const out = (M, m) => m.stun > 0 && m.stun >= M.count; // he has lost a challenge: no part in this turn (m.stun = the last turn he misses)
export const steady = (M, m) => m.pos === 'GK' || !!trait(m, 'steady') || !!rule(M.teams[m.side], 'steadyAll'); // never stunned
export function* stun(M, L, side) {
  const all = L.filter(Boolean), men = all.filter((m) => !steady(M, m)), firm = all.filter((m) => m.pos !== 'GK' && trait(m, 'steady'));
  for (const m of men) m.stun = M.count + N.stun;
  if (men.length || firm.length) yield { ev: 'stun', side, men, skills: firm.map((m) => [m, idOf(m, 'steady')]) };
}
// `T.open` = cards of this hand the other side has seen
export const drop = (T, c) => { T.hand.splice(T.hand.indexOf(c), 1); T.open.delete(c); T.disc.push(c); };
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
// `side` has to show `n` of `cards`, which ones it says itself. `who` and `skill` ask for it. then(list) = does a question about them follow?
export function* show(M, side, cards, n, who, skill, then = () => false) {
  const T = M.teams[side], list = cards.length <= n ? cards.slice() : yield { ask: 'show', side, cards: cards.slice(), n, who, skill };
  for (const m of T.men) if (!out(M, m) && trait(m, 'showDraw')) { yield { ev: 'skill', who: m, skill: idOf(m, 'showDraw') }; yield* draw(M, side, sum(m, 'showDraw'), 'skill'); }
  for (const c of list) T.open.add(c);
  yield { ev: 'show', side, cards: list, who, skill, then: then(list) };
  return list;
}
