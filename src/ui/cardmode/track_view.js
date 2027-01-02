// Card mode: what has been played before and still counts, where you need it (user's wish, 2027-01: nobody should have to remember it). A small tab at the edge of his side
// for a skill that looks back (drawTabs), a sign on every card in your hand that would be in vain or is worth more now (signOf), and the same in words
// when you touch the card or tap the player (whySign, stateOf). What counts: engine/cardmode/track.js. Part of the table (table.js).
import { drawIcon } from '../icons.js';
import { SKILLS, SUITS, TYPES } from '../../data/cardmode.js';
import { BOSS_SKILLS } from '../../data/cardbosses.js';
import { trackers, inVain, better } from '../../engine/cardmode/track.js';
import { cardsLeft } from '../../engine/cardmode/field.js';
import { suitIcon, badge } from './art.js';
import { txt, width, plate, view } from './ink.js';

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
drawTabs(r) {
    if (this.win !== null || !this.M.car) return;
    const rows = [0, 0], { ctx } = r;
    for (const t of trackers(this.M)) {
      if (!TAB[t.what] || t.done || !(t.suits?.length || t.types?.length || t.n)) continue;
      const s = t.m.side, L = t.suits ?? [], word = t.what === 'fee' ? `${t.n} of ${t.of}` : t.types ? t.types.map((k) => TYPES[k].name).join(', ') : t.of ? `${t.n}/${t.of}` : '', w = Math.round(28 + L.length * 15 + (word ? width(ctx, word, 11) + 6 : 0)), x = s ? view.r - w - 4 : view.l + 42, y = (s ? 68 : 34) + rows[s]++ * 20;
      plate(ctx, x, y, w, 18, { l: 3, r: 3, fill: ['#ffe28a', '#e39a14'] }); drawIcon(r, (SKILLS[t.id] ?? BOSS_SKILLS[t.rule]).icon, x + 5, y + 2, 14);
      L.forEach((k, i) => suitIcon(r, k, x + 23 + i * 15, y + 2.5, 13)); if (t.what === 'repeat') badge(r, x + 37, y + 14, 4, 'bad');
      if (word) txt(ctx, word, x + 23 + L.length * 15, y + 13, 11, { c: '#3a1d00' });
    }
  },
  // an Injure in your hand: how many cards are left
  limitNote() { const n = this.M.side === 0 ? cardsLeft(this.M) : Infinity; return n === Infinity ? null : n ? `Injure: ${n} more ${n === 1 ? 'card' : 'cards'} this turn` : 'Injure: no more cards this turn'; },
};
