// Card mode: what the player would otherwise have to keep in mind (user's wish, 2027-01): skills that ask for what has been played before. Read only. Words are
// put to it in ui/cardmode/track_view.js. A new skill of this kind gets its line here.
import { trait, idOf, rule, ruleId, holder } from './skills.js';
import { guards, ghosts, fxOf, isSpecial } from './field.js';
import { keeper } from './hand.js';

// Everybody whose skill looks back: [{ m, id, rule, what, suits, types, n, of, done }]. m = the man (the captain for what a boss has).
export function trackers(M) {
  const L = [], car = M.car, D = M.teams[1 - M.side], add = (m, key, more) => L.push({ m, id: idOf(m, key), what: key, ...more });
  for (const T of M.teams) for (const m of T.men) {
    if (trait(m, 'repeat')) add(m, 'repeat', { suits: T.last ? [T.last] : [] });
    if (trait(m, 'extraLife')) add(m, 'extraLife', { done: M.once.has(`life${T.side}`) });
    if (trait(m, 'act') === 'heal' && M.once.has(`heal${T.side}`)) add(m, 'act', { what: 'heal', done: true });
    if (m !== car) continue;
    if (trait(m, 'colours')) add(m, 'colours', { suits: [...M.suits], n: M.suits.size, of: 3, done: M.auto.has(`${m.side}${m.i}colours`) });
    if (trait(m, 'show')) add(m, 'show', { done: M.auto.has(`${m.side}${m.i}show`) });
    if (trait(m, 'early')) add(m, 'early', { done: M.used });
  }
  const boss = (key, more) => { if (rule(D, key)) L.push({ m: D.captain, rule: ruleId(D, key), what: key, ...more }); };
  boss('learn', { types: [...M.types] }); boss('bait', { done: M.span.has('bait') }); boss('fee', { n: M.played, of: (rule(D, 'fee') ?? 0) - 1 }); boss('sheet', { done: D.conceded > 0 }); boss('homework', { done: M.auto.has(`${D.captain.side}${D.captain.i}homework`) });
  return L;
}
// Why playing it like this (one of `uses`) is in vain: { m, id | rule } = who sees to that, or null. Only what everybody can see: never what lies in a hand.
export function inVain(M, u) {
  if (!u.card) return null;
  const D = M.teams[1 - M.side], boss = (key) => ({ m: D.captain, rule: ruleId(D, key) });
  if (rule(D, 'bait') && !M.span.has('bait')) return boss('bait');
  if (rule(D, 'learn') && M.types.has(u.card.type)) return boss('learn');
  if (u.as !== 'shoot' || trait(M.car, 'silent') || fxOf(u.card, [M.car]).silent) return null;
  for (const m of [...guards(M), ...ghosts(M), keeper(D)]) { const id = holder(m, u.card, D.last); if (id) return { m, id }; }
  return null;
}
// ... or why it is worth more right now
export function better(M, u) {
  const { car } = M, mine = (key) => ({ m: car, id: idOf(car, key) }), fresh = (key) => trait(car, key) && !M.auto.has(`${car.side}${car.i}${key}`);
  if (!u.card) return null;
  if (u.as === 'shoot' && trait(car, 'early') && !M.used) return mine('early');
  if (fresh('colours') && M.suits.size > 0 && !M.suits.has(u.card.suit)) return mine('colours');
  if (fresh('show') && isSpecial(u.card)) return mine('show');
  return null;
}
