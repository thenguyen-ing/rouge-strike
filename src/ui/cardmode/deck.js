// Card mode: a deck to look at: in order, and counted by type and by suit. Used by the shop (club.js) and by the draft (draft.js).
import { C, COAL, UI, WHITE } from '../theme.js';
import { panel } from '../chrome.js';
import { KIND, suitIcon } from './art.js';
import { TYPES, SUIT_IDS, isCurse } from '../../data/cardmode.js';

export const TYPE_IDS = Object.keys(TYPES).filter((t) => TYPES[t].kind !== 'curse'), SORTS = { type: 'Type', suit: 'Suit', number: 'Number' };
const KINDS = { attack: 'Attack', defence: 'Defence', tactic: 'Tactics' };
const kind = (c) => (isCurse(c) ? 99 : TYPE_IDS.indexOf(c.type)), suit = (c) => (isCurse(c) ? 99 : SUIT_IDS.indexOf(c.suit)); // curses at the end
const ORDER = { type: [kind, suit, (c) => -c.n], suit: [suit, kind, (c) => -c.n], number: [(c) => -c.n, kind, suit] };
// `list` = anything with a card in it, `of` gets it out
export function sorted(list, by, of = (q) => q) { return list.slice().sort((a, b) => { for (const f of ORDER[by]) { const d = f(of(a)) - f(of(b)); if (d) return d; } return 0; }); }
export function tally(deck) {
  const type = Object.fromEntries(TYPE_IDS.map((t) => [t, 0])), suits = Object.fromEntries(SUIT_IDS.map((s) => [s, 0])), kinds = { attack: 0, defence: 0, tactic: 0 };
  for (const c of deck) if (!isCurse(c)) { type[c.type]++; suits[c.suit]++; kinds[TYPES[c.type].kind]++; }
  return { type, suits, kinds };
}
// The counts as places to tap: one line for the suits, one for every kind of card
export function countSpots(x, y) {
  const L = SUIT_IDS.map((s, i) => ({ id: `only ${s}`, only: s, x: x + i * 45, y, w: 42, h: 13 }));
  Object.keys(KINDS).forEach((k, row) => TYPE_IDS.filter((t) => TYPES[t].kind === k).forEach((t, i, A) => { const step = Math.min(57.4, 287 / A.length); L.push({ id: `only ${t}`, only: t, x: x + 58 + i * step, y: y + 15 + row * 14, w: step - 2.4, h: 12.6 }); }));
  return L;
}
export function drawCounts(p, deck, x, y, { only = null, focus = null } = {}) {
  const n = tally(deck), T = (s, a, b, o) => p.text(s, a, b, { size: 7.6, ...o });
  Object.entries(KINDS).forEach(([k, name], i) => { const Y = y + 15 + i * 14; p.rect(x, Y + 1, 2.4, 10.6, KIND[k]); T(name, x + 5, Y + 2.4, { bold: true }); T(n.kinds[k], x + 53, Y + 2.2, { bold: true, align: 'right', c: KIND[k], size: 8.2 }); });
  for (const b of countSpots(x, y)) {
    const on = only === b.only, s = n.suits[b.only], v = s ?? n.type[b.only];
    panel(p, b.x, b.y, b.w, b.h, { tone: on ? UI.lit : v ? WHITE : UI.off, edge: on || focus === b.id ? UI.main : COAL, cut: 3, shadow: 0, line: on || focus === b.id ? 1.4 : 0.6 });
    if (s !== undefined) suitIcon(p, b.only, b.x + 5, b.y + 1.3, 10.4); else T(TYPES[b.only].name, b.x + 4, b.y + 2.6, { c: v ? C.text : C.dim, size: 7.2, max: b.w - 19 });
    T(v, b.x + b.w - 5, b.y + 2, { bold: true, size: 8.6, align: 'right', c: v ? C.text : C.dim });
  }
}
