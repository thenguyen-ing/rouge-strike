// Card mode: between two matches. The deck lies open, a row for each player; you win cards, buy, improve and sign.
import { W } from '../renderer.js';
import { C, COAL, UI, WHITE, LINE } from '../theme.js';
import { page, banner, button, panel, popup, veil } from '../chrome.js';
import { posTag } from '../cards.js';
import { coin } from '../common.js';
import { enter } from '../motion.js';
import { general, tapScreen } from './people.js';
import { drawCard, heart, mug, suitIcon } from './art.js';
import { cardName, extra, goldOf, RIVALS, SKILLS, SUITS, SUIT_IDS, TYPES } from '../../data/cardmode.js';
import { audio } from '../../audio.js';
import * as R from '../../engine/cardmode/run.js';

const ROW = (i) => 32 + i * 46, CARD = { w: 31, h: 41 }, SIDE = { x: 358, y: 32, w: 114, h: 230 }, IN = SIDE.x + 7;
const LAID = [0, 1, 2].map((i) => ({ x: 70 + i * 116, y: 64, w: 108, h: 136 }));
const key = (w, y, h = 18, x = 0) => ({ x: IN + x, y, w, h });

export const club = tapScreen({
  // run = state of run.js, next = what happens when you go on
  open(run, next, exit, save) { Object.assign(this, { run, next, exit, save, mode: run.prizes?.length ? 'prize' : 'shop', card: null, sel: null, seat: null, look: null, buying: false, t: 0, since: 0, focus: null, n: run.prizes?.length ?? 0 }); },
  to(mode, o = {}) { Object.assign(this, { mode, sel: null, seat: null, look: null, since: this.t, focus: null }, o); },
  press(s) { if (s.off) { audio.play('error'); return; } audio.play(s.cost ? 'coin' : 'ok'); s.act(); if (!s.leaves) this.save(); },
  placed() { if (this.buying) { this.run.sale = null; this.buying = false; this.to('shop', { card: null }); return; } this.run.prizes.shift(); this.to(this.run.prizes.length ? 'prize' : 'shop', { card: null }); },
  rows() { return this.run.seats.map((s, i) => (this.look && this.seat === i ? R.seatWith(this.run, i, this.look) : s)); },
  spots() {
    const { run, mode } = this, L = [], add = (id, b, act, o = {}) => L.push({ id, ...b, act, ...o });
    if (mode === 'prize') {
      run.prizes[0].forEach((c, i) => add(`p${i}`, LAID[i], () => this.to('swap', { card: c }), { main: i === 1 }));
      add('skip', { x: 196, y: 210, w: 88, h: 18 }, () => this.placed(), { label: 'Take none' });
      add('exit', { x: 372, y: 210, w: 40, h: 18 }, () => this.exit(), { label: 'Exit', back: true, leaves: true });
      return L;
    }
    run.seats.forEach((s, i) => {
      if (mode === 'shop') add(`s${i}`, { x: 8, y: ROW(i), w: 66, h: CARD.h }, () => this.to('shop', { seat: i }));
      if (!this.look) s.cards.forEach((c, j) => add(`c${i},${j}`, { x: 80 + j * 34, y: ROW(i), ...CARD }, () => { this.sel = [i, j]; this.seat = null; }, { main: !i && !j }));
    });
    if (mode === 'swap') {
      const why = this.sel && R.whyNot(run, ...this.sel, this.card);
      if (this.sel) add('swap', key(100, 218), () => { if (this.buying && !R.pay(run, 'rare')) return; R.swap(run, ...this.sel, this.card); this.placed(); }, { label: 'Swap', primary: true, off: !!why });
      add('back', key(100, 239), () => { if (this.buying) { this.buying = false; this.to('shop', { card: null }); } else this.to('prize', { card: null }); }, { label: 'Back', back: true });
    } else if (this.sel) {
      const c = run.seats[this.sel[0]].cards[this.sel[1]], poor = (w) => run.coins < R.COST[w];
      if (!c.sig && !c.rare) add('gold', key(100, 148), () => R.gild(run, ...this.sel), { label: 'Make it gold', cost: R.COST.gold, off: poor('gold') });
      SUIT_IDS.forEach((s, i) => add(`d${s}`, key(23, 186, 22, i * 25.6), () => R.dye(run, ...this.sel, s), { suit: s, off: c.suit === s || poor('suit') }));
      add('back', key(100, 239), () => { this.sel = null; }, { label: 'Back', back: true });
    } else if (this.seat !== null) {
      if (this.look) add('sign', key(100, 218), () => { R.sign(run, this.seat, this.look); this.to('shop'); }, { label: 'Sign him', primary: true, cost: R.COST.sign, off: run.coins < R.COST.sign });
      else R.candidates(run, this.seat).forEach((s, i) => add(`n${s}`, key(100, 132 + i * 30, 27), () => { this.look = s; }, { man: s }));
      add('back', key(100, 239), () => { if (this.look) this.look = null; else this.seat = null; }, { label: 'Back', back: true });
    } else {
      if (run.sale) add('buy', key(100, 105), () => { this.buying = true; this.to('swap', { card: run.sale }); }, { label: 'Buy', cost: R.COST.rare, off: run.coins < R.COST.rare });
      add('hp', key(100, 127), () => R.thicken(run), { label: 'Goal +1 HP', cost: run.wall ? R.COST.hp : 0, off: !run.wall || run.coins < R.COST.hp });
      add('go', key(100, 236, 21), () => this.next(), { label: 'Next match', primary: true, main: true, leaves: true });
    }
    if (mode === 'shop') add('exit', { x: 316, y: 6, w: 38, h: 15 }, () => this.exit(), { label: 'Exit', back: !this.sel && this.seat === null, leaves: true });
    return L;
  },
  draw(q, p) {
    const { run, mode } = this, T = (s, x, y, o = {}) => p.text(s, x, y, { size: 7.6, ...o }), wrap = (s, n, x, y, o = {}, max = 9) => { const L = p.wrap(s, n).slice(0, max); L.forEach((t, i) => T(t, x, y + i * 8.6, { c: C.dim, max: SIDE.w - 12, ...o })); return y + L.length * 8.6; };
    const spots = this.spots(), F = spots.find((s) => s.id === this.focus);
    page(p); banner(p, 'Your deck', 13, 3, 15);
    T(mode === 'swap' ? 'Which card makes room for the new one?' : 'Five players, eight cards each, one hand for all.', 112, 11, { c: C.dim, size: 8.2 });
    for (let i = 0; i < run.hp; i++) heart(p.ctx, 370 + i * 11, 14, 4.6, UI.main);
    coin(p, 444, 14, 6); T(run.coins, W - 12, 8.4, { bold: true, size: 11, align: 'right' });
    this.rows().forEach((s, i) => {
      const m = general(s.skill, 0), y = ROW(i), on = this.seat === i, lit = F?.id === `s${i}`;
      panel(p, 8, y, 66, CARD.h, { tone: on ? UI.lit : WHITE, edge: on || lit ? UI.main : COAL, cut: 4, shadow: 1.6, line: on || lit ? 1.5 : 0.8 });
      mug(p, m, 11, y + 4, 26); posTag(p, m.pos, 39.5, y + 5, { w: 15, h: 8 }); T(m.short, 39.5, y + 16, { bold: true, size: 7.6, max: 32 }); T(SKILLS[s.skill].name, 11, y + 31.6, { bold: true, size: 6.8, c: C.red, max: 60 });
      s.cards.forEach((c, j) => {
        const b = { x: 80 + j * 34, y, ...CARD }, sel = this.sel?.[0] === i && this.sel[1] === j;
        drawCard(p, c.sig ? { ...c, man: m } : c, b, { on: sel, lit: F?.id === `c${i},${j}`, off: mode === 'swap' && !!R.whyNot(run, i, j, this.card), name: `deck ${i} ${j}` });
      });
    });
    panel(p, SIDE.x, SIDE.y, SIDE.w, SIDE.h, { tone: WHITE, edge: COAL, cut: 7, shadow: 2.4 });
    const about = (c, y, who) => { T(cardName(c), IN, y, { bold: true, size: 10, max: 100 }); const e = extra(c, who); let k = y + 14; if (e) k = wrap(e, 27, IN, k, { c: C.red }, 5) + 2; return wrap(`${TYPES[c.type].name}. ${TYPES[c.type].text}`, 27, IN, k, {}, 6); };
    if (mode === 'swap') {
      drawCard(p, this.card, { x: IN, y: 40, w: 38, h: 50 }); T('New card', IN + 45, 44, { c: C.dim }); T(cardName(this.card), IN + 45, 54, { bold: true, size: 8.4, max: 56 }); wrap(extra(this.card) || TYPES[this.card.type].text, 15, IN + 45, 66, { max: 56 }, 5);
      p.rect(IN, 114, 100, 0.8, LINE);
      if (this.sel) { const s = run.seats[this.sel[0]], c = s.cards[this.sel[1]], why = R.whyNot(run, ...this.sel, this.card); T('Goes out', IN, 119, { c: C.dim }); about(c, 129, general(s.skill, 0).short); if (why) T(why, IN, 208, { c: C.red, bold: true, max: 100 }); } else wrap('Tap a card of your deck. The deck always has 40.', 27, IN, 120);
    } else if (this.sel) {
      const s = run.seats[this.sel[0]]; about(s.cards[this.sel[1]], 38, general(s.skill, 0).short);
      { const c = s.cards[this.sel[1]]; if (!c.sig && !c.rare) { const k = { type: c.type, rare: goldOf(c.type) }; T(`Gold: ${cardName(k)}`, IN, 118, { bold: true, max: 100, size: 8.4 }); wrap(extra(k), 27, IN, 129, { c: C.red }, 2); } } T('Other suit', IN, 173, { bold: true, size: 8.4 }); coin(p, IN + 84, 178, 4); T(R.COST.suit, IN + 100, 173.6, { bold: true, align: 'right', size: 8.4 });
    } else if (this.seat !== null) {
      const s = this.look ?? run.seats[this.seat].skill, m = general(s, 0);
      mug(p, m, IN, 40, 28); T(m.short, IN + 34, 41, { bold: true, size: 9.4, max: 66 }); T(SKILLS[s].name, IN + 34, 54, { bold: true, c: C.red, size: 8.4, max: 66 }); wrap(SKILLS[s].text, 27, IN, 74, { c: C.text }, 4);
      if (this.look) wrap('His cards are in the row. Cards you have won or paid for stay, the rest leaves with the old player.', 27, IN, 124); else T('Sign instead of him', IN, 120, { bold: true, size: 8.4 });
    } else {
      if (run.sale) { drawCard(p, run.sale, { x: IN, y: 46, w: 38, h: 50 }); T(cardName(run.sale), IN + 45, 46, { bold: true, size: 8.4, max: 56 }); wrap(extra(run.sale), 15, IN + 45, 58, { max: 56 }, 5); T('For sale', IN, 36, { c: C.dim, size: 7 }); } else T('Sold out', IN + 50, 66, { c: C.dim, align: 'center' });
      wrap('Tap a card to make it gold or change its suit. Tap a player to sign another.', 27, IN, 151);
      const f = RIVALS[R.PATH[run.stage]]; p.rect(IN, 187, 100, 0.8, LINE); T(f.name, IN, 192, { bold: true, size: 9, max: 100 }); for (let i = 0; i < f.hp; i++) heart(p.ctx, IN + 5 + i * 10.4, 208.5, 4.2, UI.main); wrap(f.note, 30, IN, 216, { size: 6.8 }, 2);
    }
    for (const s of spots) {
      const focus = F === s;
      if (s.suit) { panel(p, s.x, s.y, s.w, s.h, { tone: s.off ? UI.off : WHITE, edge: focus ? UI.main : COAL, cut: 4, shadow: 1.2 }); p.ctx.globalAlpha = s.off ? 0.4 : 1; suitIcon(p, s.suit, s.x + 4.5, s.y + 4, 14); p.ctx.globalAlpha = 1; } else if (s.man) { const m = general(s.man, 0); panel(p, s.x, s.y, s.w, s.h, { tone: WHITE, edge: focus ? UI.main : COAL, cut: 4, shadow: 1.4 }); mug(p, m, s.x + 2.5, s.y + 2.5, 22); T(m.short, s.x + 28, s.y + 4, { bold: true, size: 8, max: 50 }); T(SKILLS[s.man].name, s.x + 28, s.y + 15, { size: 6.8, c: C.red, max: 50, bold: true }); coin(p, s.x + 84, s.y + 9, 3.6); T(R.COST.sign, s.x + 96, s.y + 4.6, { bold: true, align: 'right' }); } else if (s.label && mode !== 'prize') { button(p, s, s.cost ? `${s.label}: ${s.cost}` : s.label, { primary: s.primary, disabled: s.off, focus, size: 8.8, name: s.id }); }
    }
    if (mode !== 'prize') return;
    veil(p, 1);
    popup(p, 58, 30, 364, 206, enter(this.t - this.since, 0.2), () => {
      p.text('Pick a card for your deck', 240, 38, { bold: true, size: 13, align: 'center' }); if (this.n > 1) T(`${this.n - run.prizes.length + 1} of ${this.n}`, 410, 41, { align: 'right', c: C.dim });
      run.prizes[0].forEach((c, i) => {
        const b = LAID[i], lit = this.focus === `p${i}`; panel(p, b.x, b.y, b.w, b.h, { tone: lit ? UI.lit : WHITE, edge: lit ? UI.main : COAL, cut: 6, shadow: 2, line: lit ? 1.6 : 0.8 });
        drawCard(p, c, { x: b.x + 30, y: b.y + 7, w: 48, h: 63 }, { name: `prize ${i}` }); T(cardName(c), b.x + b.w / 2, b.y + 76, { bold: true, size: 9.6, align: 'center', max: 100 });
        p.wrap(extra(c), 26).slice(0, 3).forEach((t, k) => T(t, b.x + b.w / 2, b.y + 90 + k * 8.6, { c: C.red, align: 'center', max: 100 })); T(`${TYPES[c.type].name}, ${SUITS[c.suit].name}, ${c.n}`, b.x + b.w / 2, b.y + 122, { c: C.dim, align: 'center', size: 7.2 });
      });
      for (const s of spots) if (s.label) button(p, s, s.label, { focus: F === s, size: 8.6 });
    });
  },
});
