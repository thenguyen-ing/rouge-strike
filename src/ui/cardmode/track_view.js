// Card mode: what has been played before and still counts, where you need it (user's wish, 2027-01: nobody should have to remember it). A small tab at the place of
// the player whose skill looks back (drawTabs), a sign on every card in your hand that would be in vain or is worth more now (signOf), and the same in words
// when you touch the card or tap the player (whySign, stateOf). What counts: engine/cardmode/track.js. Part of the table (table.js).
import { C, COAL, WHITE, UI } from '../theme.js';
import { panel } from '../chrome.js';
import { drawIcon } from '../icons.js';
import { SKILLS, SUITS, TYPES } from '../../data/cardmode.js';
import { BOSS_SKILLS } from '../../data/cardbosses.js';
import { trackers, inVain, better } from '../../engine/cardmode/track.js';
import { cardsLeft } from '../../engine/cardmode/field.js';
import { suitIcon, badge } from './art.js';

const names = (L) => L.map((s) => SUITS[s].name).join(', ');
// in words: what it stands at now
const STATE = {
  repeat: (t) => (t.suits.length ? `The last Shoot at his goal was ${names(t.suits)}: he stops that suit.` : 'No Shoot at his goal yet: he stops no suit.'),
  extraLife: (t) => (t.done ? 'Used up in this match.' : 'Not used yet.'), heal: () => 'Used up in this match.',
  colours: (t) => (t.done ? 'Done for this turn.' : t.n ? `${t.n} of ${t.of} this turn: ${names(t.suits)}.` : 'No suit played yet this turn.'),
  show: (t) => (t.done ? 'Done for this turn.' : 'No special card played yet this turn.'), early: (t) => (t.done ? 'Too late: he has played a card.' : 'He has played no card yet.'),
  learn: (t) => (t.types.length ? `Played this turn: ${t.types.map((k) => TYPES[k].name).join(', ')}.` : 'Nothing played yet this turn.'),
  bait: (t) => (t.done ? 'Your first card of this attack is over.' : 'Your next card does nothing.'), fee: (t) => (t.n < t.of ? `${t.of - t.n} more without a fee.` : 'Every further card: he draws 1.'),
  sheet: (t) => (t.done ? 'Over: they have let a goal in.' : 'Still holds: no goal yet.'), homework: (t) => (t.done ? 'Done for this turn.' : 'Your next special card: he draws 1.'),
};
const TAB = { repeat: 1, colours: 1, learn: 1, fee: 1 }; // those with something to show at his place

export const trackView = {
  // what the skill (or boss rule) `id` of man `m` stands at, in a sentence; '' = it does not look back
  stateOf(m, id) { const t = trackers(this.M).find((q) => q.m === m && (q.id ?? q.rule) === id); return t ? STATE[t.what](t) : ''; },
  // for a card in your hand, when it is your turn to play: 'bad' (however it is played, it is in vain) | 'good' | null
  signOf(c) {
    const q = this.mine; if (q?.ask !== 'play') return null;
    const L = q.uses.filter((u) => u.card === c); if (!L.length) return null;
    return L.every((u) => inVain(this.M, u)) ? 'bad' : L.some((u) => !inVain(this.M, u) && better(this.M, u)) ? 'good' : null;
  },
  // the same in words, for one way to play it
  whySign(u) {
    if (this.mine?.ask !== 'play') return null;
    const no = inVain(this.M, u), w = no ?? better(this.M, u); if (!w) return null;
    const S = SKILLS[w.id] ?? BOSS_SKILLS[w.rule], now = this.stateOf(w.m, w.id ?? w.rule);
    return { bad: !!no, short: no ? (w.id ? `${w.m.short} stops it` : 'Does nothing') : S.name, text: no ? (w.id ? `${w.m.short} would stop it (${S.name}). ${now || S.text}` : `It would do nothing (${S.name}). ${now}`) : `${S.name}: ${S.text}` };
  },
  drawTabs(r, seats) {
    if (this.win !== null || !this.M.car) return;
    const used = new Map();
    for (const t of trackers(this.M)) {
      if (!TAB[t.what] || t.done || !(t.suits?.length || t.types?.length || t.n)) continue;
      const s = seats.find((q) => q.man === t.m), right = t.m.side === 1, row = used.get(t.m) ?? 0; used.set(t.m, row + 1);
      const L = t.suits ?? [], word = t.what === 'fee' ? `${t.n} of ${t.of}` : t.types ? t.types.map((k) => TYPES[k].name).join(', ') : t.of ? `${t.n}/${t.of}` : '';
      const w = 14 + L.length * 10 + (word ? r.text(word, -999, 0, { size: 6.8, bold: true, measure: true }) + 3 : 0), h = 12, x = right ? s.x - w + 1 : s.x + s.w - 1, y = s.y + 1 + row * 12.4;
      panel(r, x, y, w, h, { tone: UI.sun, edge: COAL, cut: 2.5, shadow: 1, line: 0.8 }); drawIcon(r, (SKILLS[t.id] ?? BOSS_SKILLS[t.rule]).icon, x + 2, y + 1.6, 9);
      L.forEach((k, i) => suitIcon(r, k, x + 12.4 + i * 10, y + 1.3, 9.4)); if (t.what === 'repeat') badge(r, x + 22.5, y + 9.4, 3, 'bad');
      if (word) r.text(word, x + 12.6 + L.length * 10, y + 2.2, { size: 6.8, bold: true });
    }
  },
  // an Injure in your hand: how many cards are left
  limitNote() { const n = this.M.side === 0 ? cardsLeft(this.M) : Infinity; return n === Infinity ? null : n ? `Injure: ${n} more ${n === 1 ? 'card' : 'cards'} this turn` : 'Injure: no more cards this turn'; },
  dropNote(r, z) {
    if (!z.sign) return; const w = Math.min(z.w - 12, 24 + r.text(z.sign.short, -999, 0, { size: 9, bold: true, measure: true })), x = z.x + (z.w - w) / 2;
    panel(r, x, 142, w, 16, { tone: WHITE, edge: COAL, cut: 4, shadow: 1.4 }); badge(r, x + 9.5, 150, 5, z.sign.bad ? 'bad' : 'good'); r.text(z.sign.short, x + 17, 145.4, { bold: true, size: 9, max: w - 22 });
  },
  stateLine(r, m, id, x, y, max) { const s = this.stateOf(m, id); if (s) r.text(`Now: ${s}`, x, y, { size: 7, bold: true, c: C.green, max }); },
};
