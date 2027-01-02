// Card mode: a deck in order, and counted by type and by suit. Used by the shop (club.js) and by the draft (draft.js).
import { TYPES, SUIT_IDS, isCurse } from '../../data/cardmode.js';

export const TYPE_IDS = Object.keys(TYPES).filter((t) => TYPES[t].kind !== 'curse'), SORTS = { type: 'Type', suit: 'Suit', number: 'Number' };
const kind = (c) => (isCurse(c) ? 99 : TYPE_IDS.indexOf(c.type)), suit = (c) => (isCurse(c) ? 99 : SUIT_IDS.indexOf(c.suit)); // curses at the end
const ORDER = { type: [kind, suit, (c) => -c.n], suit: [suit, kind, (c) => -c.n], number: [(c) => -c.n, kind, suit] };
// `list` = anything with a card in it, `of` gets it out
export function sorted(list, by, of = (q) => q) { return list.slice().sort((a, b) => { for (const f of ORDER[by]) { const d = f(of(a)) - f(of(b)); if (d) return d; } return 0; }); }
export function tally(deck) {
  const type = Object.fromEntries(TYPE_IDS.map((t) => [t, 0])), suits = Object.fromEntries(SUIT_IDS.map((s) => [s, 0])), kinds = { attack: 0, defence: 0, tactic: 0 };
  for (const c of deck) if (!isCurse(c)) { type[c.type]++; suits[c.suit]++; kinds[TYPES[c.type].kind]++; }
  return { type, suits, kinds };
}
