// Card mode: where the cards lie and how they travel: deck > hand > table > discards. Part of the table (table.js).
import { view } from '../renderer.js';
import { reduced } from '../motion.js';
import { drawCard, cardBack, turning } from './art.js';

export const HAND_W = 51, READ_W = 98, TOUCH = 34; // a card in the hand, a card being read, the least a key measures: 45 px on a phone 360 px high
export const HAND = { x: 215, y: 196, w: HAND_W, h: HAND_W * 1.4 }; // where a card comes from when nobody knows its place
const small = (x, y, w) => ({ x, y, w, h: w * 1.4 });
// Your two piles stand beside the man in the corner: the keys they lie on, and the cards on them. Everything at an edge hangs on `view`, which is wider on a long phone.
export const pileKey = (i) => ({ x: view.l + 68, y: 199 + i * 35, w: 36, h: TOUCH });
export const PILES = [
  { get deck() { const b = pileKey(0); return small(b.x + 3, b.y + 3, 20); }, get disc() { const b = pileKey(1); return small(b.x + 3, b.y + 3, 20); } },
  { get deck() { return small(view.r - 14, 34, 8); }, get disc() { return small(view.r - 14, 34, 8); }, get hand() { return small(view.r - 46, 33, 14); } },
];
const GO = 0.34, STEP = 0.11; // seconds of a flight, and between two cards
const ease = (k) => { const q = Math.max(0, Math.min(1, k)); return 1 - (1 - q) ** 3; };
export const between = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k });

export const flights = {
  // a card on its way that belongs to no other list. face: up | down | flip (turns over on the way)
  send(card, from, to, { side = 0, wait = 0, d = GO, face = 'up', into = null, big = 0 } = {}) { this.air.push({ card, from, to, side, face, into, big, at: this.clock + wait, d: reduced() ? 0.01 : d }); },
  fly() {
    this.air = this.air.filter((f) => this.clock < f.at + f.d);
    this.cards = this.cards.filter((q) => !q.gone);
  },
  // the cards of the hand glide to their places (`ents`: where each of them is now)
  glide(dt) {
    const L = this.hand(), B = this.boxes(L), k = reduced() ? 1 : 1 - Math.exp(-dt * 15);
    L.forEach((c, i) => { const b = B[i], e = this.ents.get(c); if (!e || this.clock - (this.born.get(c) ?? -9) < GO) { this.ents.set(c, { ...b }); return; } for (const q of ['x', 'y', 'w', 'h', 'rot']) e[q] += (b[q] - e[q]) * k; });
    for (const c of this.ents.keys()) if (!L.includes(c)) this.ents.delete(c);
  },
  // cards drawn: yours fly up out of the deck and turn over (drawHand), theirs go to the fan
  deal(side, cards, wait = 0) {
    const T = this.M.teams[side], P = PILES[side];
    if (T.disc.length < this.used[side]) for (let i = 0; i < 4; i++) this.send(null, P.disc, P.deck, { side, wait: i * 0.05, d: 0.3, face: 'down', into: 'deck' }); // the discards are the new deck
    this.used[side] = T.disc.length;
    cards.forEach((c, i) => { if (side === 0) { this.born.set(c, this.clock + wait + i * STEP); this.comes.delete(c); } else this.send(c, P.deck, P.hand, { side, wait: wait + i * STEP, face: 'down', into: 'hand' }); });
  },
  // a card is played: out of the hand onto the table
  put(card, side, more = {}) { this.cards.push({ card, side, at: this.clock, from: side === 0 ? this.boxOf.get(card) ?? HAND : PILES[1].hand, ...more }); this.used[side] = this.M.teams[side].disc.length; },
// Never over the place where the ball is, and out of the way when something is shown in the middle.
  slot(i) {
    const at = this.M.car?.at, [a, b, w] = this.show ? [72, 408, 46] : at === 1 ? [292, 362, 62] : at === 3 ? [118, 188, 62] : [88, 392, 62], q = this.cards[i] ?? { side: 0 }, after = this.cards.filter((k, j) => j > i && k.side === q.side).length, e = q.side ? 1 : -1, x = (q.side ? b : a) + e * after * 22;
    return { x: x - w / 2, y: 106 - w * 0.7, w, h: w * 1.4 };
  },
  // what lies on the table goes to the discards of its side (but for what `keep` says)
  clear(keep = () => false) {
    this.cards.forEach((q, i) => { if (!keep(q)) this.send(q.card, this.slot(i), PILES[q.side].disc, { side: q.side, wait: i * 0.04, into: 'disc' }); });
    this.cards = this.cards.filter(keep);
  },
  // cards lost or put down: straight from the hand to the discards, never over the table
  throwAway(side, cards) {
    cards.forEach((c, i) => this.send(c, side === 0 ? this.boxOf.get(c) ?? HAND : PILES[1].hand, PILES[side].disc, { side, wait: i * 0.14, d: 0.6, into: 'disc', big: 16 }));
    this.used[side] = this.M.teams[side].disc.length;
  },
  // the discards as they are seen: without what still lies on the table or is on its way there
  discards(side) {
    const out = new Set([...this.cards.map((q) => q.card), ...this.air.filter((f) => f.into === 'disc').map((f) => f.card), ...(this.show?.cards ?? []).filter(Boolean).map((q) => q.card)]);
    return this.M.teams[side].disc.filter((c) => !out.has(c));
  },
  theirHand() { const T = this.M.teams[1]; return T.hand.length - this.air.filter((f) => f.into === 'hand').length; },
  flyBox(from, at, to, d = GO) { return between(from, to, ease(reduced() ? 1 : (this.clock - at) / d)); },
  drawAir(r) {
    for (const f of this.air) {
      const k = (this.clock - f.at) / f.d; if (k < 0) { if (f.into === 'disc' && f.side === 0 && f.card) drawCard(r, f.card, f.from); continue; }
      const b = between(f.from, f.to, ease(k)), g = f.big * Math.sin(Math.PI * Math.min(1, k)); if (g) { b.x -= g; b.w += g; b.h += g * 1.32; b.y += g * 0.4; }
      const back = () => cardBack(r, b, f.side === 0), up = () => drawCard(r, f.card, b);
      if (f.face === 'down') back(); else if (f.face === 'flip') turning(r, k, b, back, up); else up();
    }
  },
};
