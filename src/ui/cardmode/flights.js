// Card mode: where the cards lie and how they travel: deck > hand > table > discards. Part of the table (table.js).
import { reduced } from '../motion.js';
import { drawCard, cardBack, turning } from './art.js';

export const HAND = { x: 43, y: 209, w: 44, h: 58, room: 341 };
const small = (x, y, w = 17) => ({ x, y, w, h: w * 1.32 });
// the piles of both sides, and the middle of their hand (backs in a fan)
export const PILES = [{ deck: small(6, 206), disc: small(6, 237.5) }, { deck: small(429, 166, 15), disc: small(454, 166, 15), hand: small(400, 166, 15) }];
const TABLE = { x: 238, y: 161.5, w: 29, h: 38, room: 140 };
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
  // cards drawn: yours fly up out of the deck and turn over (drawHand), theirs go to the fan
  deal(side, cards, wait = 0) {
    const T = this.M.teams[side], P = PILES[side];
    if (T.disc.length < this.used[side]) for (let i = 0; i < 4; i++) this.send(null, P.disc, P.deck, { side, wait: i * 0.05, d: 0.3, face: 'down', into: 'deck' }); // the discards are the new deck
    this.used[side] = T.disc.length;
    cards.forEach((c, i) => { if (side === 0) { this.born.set(c, this.clock + wait + i * STEP); this.comes.delete(c); } else this.send(c, P.deck, P.hand, { side, wait: wait + i * STEP, face: 'down', into: 'hand' }); });
  },
  // a card is played: out of the hand onto the table
  put(card, side, more = {}) { this.cards.push({ card, side, at: this.clock, from: side === 0 ? this.boxOf.get(card) ?? HAND : PILES[1].hand, ...more }); this.used[side] = this.M.teams[side].disc.length; },
  slot(i) { const n = this.cards.length, step = Math.min(TABLE.w + 4.5, (TABLE.room - TABLE.w) / Math.max(1, n - 1)); return { x: TABLE.x + i * step, y: TABLE.y, w: TABLE.w, h: TABLE.h }; },
  // what lies on the table goes to the discards of its side (but for what `keep` says)
  clear(keep = () => false) {
    this.cards.forEach((q, i) => { if (!keep(q)) this.send(q.card, this.slot(i), PILES[q.side].disc, { side: q.side, wait: i * 0.04, into: 'disc' }); });
    this.cards = this.cards.filter(keep);
  },
  // cards lost or put down: straight from the hand to the discards, never over the table
  throwAway(side, cards) {
    cards.forEach((c, i) => this.send(c, side === 0 ? this.boxOf.get(c) ?? HAND : PILES[1].hand, PILES[side].disc, { side, wait: i * 0.14, d: 0.6, into: 'disc', big: side ? 13 : 0 }));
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
