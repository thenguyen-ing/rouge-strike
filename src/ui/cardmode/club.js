// Card mode: your deck and the shop. The deck of all five lies open in order, counted below by suit and type (a tap on a count picks those cards out);
// the players have a page of their own. The board at the right follows what is chosen: the shop, a card, a player. The same screen lets you pick a gold card (`card` waits in run.todo) and improve cards for nothing (`free`).
import { W } from '../renderer.js';
import { C, COAL, UI, WHITE, LINE } from '../theme.js';
import { page, banner, button, panel, popup, tab, veil } from '../chrome.js';
import { posTag } from '../cards.js';
import { coin } from '../common.js';
import { drawIcon } from '../icons.js';
import { enter } from '../motion.js';
import { general, tapScreen } from './people.js';
import { drawCard, heart, mug, suitIcon } from './art.js';
import { SORTS, sorted, tally, countSpots, drawCounts } from './deck.js';
import { cardName, extra, goldOf, isCurse, SKILLS, SUITS, SUIT_IDS, TYPES } from '../../data/cardmode.js';
import { audio } from '../../audio.js';
import * as R from '../../engine/cardmode/run.js';

const CARD = { w: 31, h: 41 }, PLACE = (k, n = 40) => { const cols = Math.max(10, Math.ceil(n / 4)); return { x: 8 + (k % cols) * (311.4 / (cols - 1)), y: 31 + Math.floor(k / cols) * 43, ...CARD }; }, COUNT = { x: 8, y: 205 };
const ROW = (i) => ({ x: 8, y: 31 + i * 35, w: 343, h: 32 }), HIS = (j) => ({ x: 74 + j * 34.6, y: 217, ...CARD });
const PAGES = [['deck', 'Deck'], ['team', 'Players']].map(([id, label], i) => ({ id, label, x: 146 + i * 60, y: 6, w: 57, h: 17 })), SORT = Object.keys(SORTS).map((by, i) => ({ by, x: 226 + i * 42.4, y: 205, w: 40, h: 13 }));
const SIDE = { x: 358, y: 32, w: 114, h: 230 }, IN = SIDE.x + 7;
const LAID = [0, 1, 2].map((i) => ({ x: 70 + i * 116, y: 64, w: 108, h: 136 }));
const key = (w, y, h = 18, x = 0) => ({ x: IN + x, y, w, h });
const GOOD = (i) => ({ x: IN + i * 34.5, y: 47, w: 31, h: 41 });

export const club = tapScreen({
  sort: 'type',
  // run = state of engine/cardmode/run.js, leave = back to the way, exit = to the title, save = after every change
  open(run, { leave, exit, save }) { Object.assign(this, { run, leave, exit, save, mode: this.first(run), card: null, sel: null, seat: null, look: null, signing: false, sale: null, page: 'deck', only: null, t: 0, since: 0, focus: null }); },
  first: (run) => ({ card: 'prize', free: 'free' }[run.todo[0]?.kind] ?? 'shop'),
  to(mode, o = {}) { Object.assign(this, { mode, sel: null, seat: null, look: null, signing: false, since: this.t, focus: null }, o); },
  press(s) { if (s.off) { audio.play('error'); return; } audio.play(s.cost ? 'coin' : 'ok'); s.act(); if (!s.leaves) this.save(); },
  // the card has its place (or none)
  placed() {
    if (this.sale) { this.run.sale = this.run.sale.filter((c) => c !== this.sale); this.sale = null; this.to('shop', { card: null }); this.save(); return; }
    R.done(this.run); this.after();
  },
  after() { this.save(); if (['card', 'free'].includes(this.run.todo[0]?.kind)) this.to(this.first(this.run), { card: null }); else this.leave(); },
  // the whole deck in order: { c, i: whose, j: which of his }; i = -1: a curse, which is nobody's
  cards() { return sorted([...this.run.seats.flatMap((s, i) => s.cards.map((c, j) => ({ c, i, j }))), ...this.run.curses.map((c, j) => ({ c, i: -1, j }))], this.sort, (q) => q.c); },
  team() { return this.mode === 'shop' && this.page === 'team'; },
  rows() { return this.run.seats.map((s, i) => (this.look && this.seat === i ? R.seatWith(this.run, i, this.look) : s)); },
  spots() {
    const { run, mode } = this, L = [], add = (id, b, act, o = {}) => L.push({ id, ...b, act, ...o }), exit = (b, back) => add('exit', b, () => this.exit(), { label: 'Exit', back, leaves: true });
    if (mode === 'prize') {
      (run.todo[0]?.cards ?? []).forEach((c, i) => add(`p${i}`, LAID[i], () => this.to('swap', { card: c }), { main: i === 1 }));
      add('skip', { x: 196, y: 210, w: 88, h: 18 }, () => this.placed(), { label: 'Take none', leaves: true });
      exit({ x: 372, y: 210, w: 40, h: 18 }, true);
      return L;
    }
    if (mode === 'shop') for (const b of PAGES) add(b.id, b, () => this.to('shop', { page: b.id }), { page: true });
    if (this.team()) run.seats.forEach((s, i) => add(`s${i}`, ROW(i), () => this.to('shop', { seat: i })));
    else {
      this.cards().forEach(({ i, j }, k, A) => add(`c${i},${j}`, PLACE(k, A.length), () => { this.sel = [i, j]; this.seat = null; this.signing = false; }, { main: !k && mode !== 'shop' }));
      for (const b of countSpots(COUNT.x, COUNT.y)) add(b.id, b, () => { this.only = this.only === b.only ? null : b.only; });
      for (const b of SORT) add(`by ${b.by}`, b, () => { this.sort = b.by; });
    }
    if (mode === 'swap') {
      const why = this.sel && R.whyNot(run, ...this.sel, this.card);
      if (this.sel) add('swap', key(100, 218), () => { if (this.sale && !R.pay(run, 'rare')) return; R.swap(run, ...this.sel, this.card); this.placed(); }, { label: this.sale ? 'Buy and swap' : 'Swap', cost: this.sale ? R.COST.rare : 0, primary: true, off: !!why, leaves: true });
      add('back', key(100, 239), () => { if (this.sale) { this.sale = null; this.to('shop', { card: null }); } else this.to('prize', { card: null }); }, { label: 'Back', back: true });
    } else if (this.sel?.[0] < 0) {
      const nothing = R.freeOf(run, 'cure') > 0; if (mode === 'shop' || nothing) add('cure', key(100, 218), () => { if (!R.cure(run, this.sel[1])) return; this.sel = null; if (nothing) this.after(); }, { label: 'Take it out', cost: nothing ? 0 : R.COST.cure, primary: true, off: !R.canImprove(run, 'cure') });
      add('back', key(100, 239), () => { this.sel = null; }, { label: 'Back', back: true });
    } else if (this.sel) {
      const c = run.seats[this.sel[0]].cards[this.sel[1]], free = mode === 'free', cost = (w) => (free ? 0 : R.COST[w]), work = (f) => () => { f(); if (free && run.todo[0]?.kind !== 'free') this.after(); };
      if (!c.sig && !c.rare && (!free || R.freeOf(run, 'gold'))) add('gold', key(100, 148), work(() => R.gild(run, ...this.sel)), { label: 'Make it gold', cost: cost('gold'), off: !R.canImprove(run, 'gold') });
      if (!free || R.freeOf(run, 'suit')) SUIT_IDS.forEach((s, i) => add(`d${s}`, key(23, 186, 22, i * 25.6), work(() => R.dye(run, ...this.sel, s)), { suit: s, off: c.suit === s || !R.canImprove(run, 'suit') }));
      add('back', key(100, 239), () => { this.sel = null; }, { label: 'Back', back: true });
    } else if (this.seat !== null) {
      if (this.look) add('sign', key(100, 218), () => { R.sign(run, this.seat, this.look); this.to('shop'); }, { label: 'Sign him', primary: true, cost: R.COST.sign, off: run.coins < R.COST.sign });
      else if (this.signing) R.candidates(run, this.seat).forEach((s, i) => { add(`n${s}`, key(100, 104 + i * 32, 28), () => { this.look = s; }, { man: s }); });
      else if (R.candidates(run, this.seat).length) add('other', key(100, 218), () => { this.signing = true; this.focus = null; }, { label: 'Sign another' });
      add('back', key(100, 239), () => { if (this.look) this.look = null; else if (this.signing) this.signing = false; else this.seat = null; }, { label: 'Back', back: true });
    } else if (mode === 'free') {
      add('stop', key(100, 239), () => { R.done(run); this.after(); }, { label: 'That is enough', leaves: true });
    } else {
      run.sale.forEach((c, i) => add(`g${i}`, GOOD(i), () => { this.sale = c; this.to('swap', { card: c }); }, { off: run.coins < R.COST.rare }));
      if (run.book) add('book', key(100, 117, 26), () => { R.buyBook(run); this.save(); this.leave(); }, { book: run.book, cost: R.COST.skill, off: run.coins < R.COST.skill, leaves: true });
      const best = run.hp >= R.MAX_HP;
      add('hp', key(100, 187), () => R.thicken(run), { label: best ? 'Goal: at its best' : run.grown ? 'Goal: next stage' : 'Goal +1 HP', cost: run.grown || best ? 0 : R.COST.hp, off: run.grown || best || run.coins < R.COST.hp });
      add('stock', key(100, 208), () => R.newStock(run), { label: 'New goods', cost: R.COST.stock, off: run.coins < R.COST.stock });
      add('go', key(100, 236, 21), () => this.leave(), { label: 'To the map', primary: true, main: true, back: true, leaves: true });
    }
    if (mode === 'shop' || mode === 'free') exit({ x: 316, y: 6, w: 38, h: 15 }, mode === 'free' && !this.sel);
    return L;
  },
  // the page of the players: who they are and what they know, below the eight cards of the one chosen
  drawTeam(p, F) {
    const T = (s, x, y, o = {}) => p.text(s, x, y, { size: 7.6, ...o }), L = this.rows(), who = L[this.seat];
    L.forEach((s, i) => {
      const m = general(s.skill, 0), b = ROW(i), on = this.seat === i, hot = on || F?.id === `s${i}`, own = [s.skill, ...s.learned];
      panel(p, b.x, b.y, b.w, b.h, { tone: on ? UI.lit : WHITE, edge: hot ? UI.main : COAL, cut: 5, shadow: 1.6, line: hot ? 1.5 : 0.8 });
      mug(p, m, b.x + 4, b.y + 3, 26); posTag(p, m.pos, b.x + 35, b.y + 5, { w: 17, h: 9 }); T(m.short, b.x + 35, b.y + 18, { bold: true, size: 8.4, max: 52 });
      for (let n = 0; n < 3; n++) { const x = b.x + 92 + n * 84, k = own[n]; if (k) { drawIcon(p, SKILLS[k].icon, x, b.y + 7, 18); T(SKILLS[k].name, x + 21, b.y + 12, { bold: true, size: 7.8, c: n ? C.text : C.red, max: 60 }); } else { p.outline(x + 1, b.y + 8, 16, 16, LINE, 0.8); T('Free', x + 21, b.y + 12, { c: C.dim }); } }
    });
    if (!who) { T('Tap a player: his skills, his cards, and who could take his place.', 12, 222, { c: C.dim, size: 8.2, max: 336 }); return; }
    const m = general(who.skill, 0); T('His eight', 12, 222, { bold: true, size: 8.4, max: 58 }); T('cards', 12, 233, { bold: true, size: 8.4 });
    who.cards.forEach((c, j) => drawCard(p, c.sig ? { ...c, man: m } : c, HIS(j), {}));
  },
  draw(q, p) {
    const { run, mode } = this, T = (s, x, y, o = {}) => p.text(s, x, y, { size: 7.6, ...o }), wrap = (s, n, x, y, o = {}, max = 9) => { const L = p.wrap(s, n).slice(0, max); L.forEach((t, i) => T(t, x, y + i * 8.6, { c: C.dim, max: SIDE.w - 12, ...o })); return y + L.length * 8.6; };
    const spots = this.spots(), F = spots.find((s) => s.id === this.focus), free = mode === 'free' ? run.todo[0] : null;
    page(p); banner(p, mode === 'shop' ? 'Deck and shop' : 'Your deck', 13, 3, 15);
    if (mode === 'shop') for (const b of PAGES) tab(p, b, b.label, { on: this.page === b.id, focus: F?.id === b.id });
    else T(mode === 'swap' ? 'Which card makes room for the new one?' : free?.cure ? 'Choose a curse: it leaves your deck.' : free?.gold ? 'Choose a plain card: it becomes gold.' : `Choose cards for another suit: ${free?.suit ?? 0} left.`, 112, 11, { c: free ? C.red : C.dim, bold: !!free, size: 8.2, max: 200 });
    for (let i = 0; i < run.hp; i++) heart(p.ctx, 370 + i * 11, 14, 4.6, UI.main);
    coin(p, 446, 14, 6); T(run.coins, W - 9, 8.4, { bold: true, size: 11, align: 'right' });
    if (this.team()) this.drawTeam(p, F);
    else {
      this.cards().forEach(({ c, i, j }, k, A) => {
        const sel = this.sel?.[0] === i && this.sel[1] === j, other = this.only && c.type !== this.only && c.suit !== this.only;
        drawCard(p, c.sig ? { ...c, man: general(c.sig, 0) } : c, PLACE(k, A.length), { on: sel, lit: F?.id === `c${i},${j}`, off: other || (mode === 'swap' && !!R.whyNot(run, i, j, this.card)) || (!!free?.gold && !!(c.rare || c.sig || isCurse(c))) || (!!free?.suit && isCurse(c)) || (!!free?.cure && !isCurse(c)), name: `deck ${i} ${j}` });
      });
      drawCounts(p, R.deckOf(run), COUNT.x, COUNT.y, { only: this.only, focus: F?.id });
      T('Sort by', 221, 207.5, { c: C.dim, align: 'right', size: 7.2 }); for (const b of SORT) tab(p, b, SORTS[b.by], { on: this.sort === b.by, focus: F?.id === `by ${b.by}`, size: 7.4 });
    }
    panel(p, SIDE.x, SIDE.y, SIDE.w, SIDE.h, { tone: WHITE, edge: COAL, cut: 7, shadow: 2.4 });
    const about = (c, y, who) => { T(cardName(c), IN, y, { bold: true, size: 10, max: 100 }); const e = extra(c, who); let k = y + 14; if (e) k = wrap(e, 27, IN, k, { c: C.red }, 5) + 2; return wrap(cardName(c) === TYPES[c.type].name ? TYPES[c.type].text : `${TYPES[c.type].name}. ${TYPES[c.type].text}`, 27, IN, k, {}, 6); };
    const price = (n, y) => { coin(p, IN + 84, y + 4.8, 4); T(n, IN + 100, y, { bold: true, align: 'right', size: 8.4 }); };
    if (mode === 'swap') {
      drawCard(p, this.card, { x: IN, y: 40, w: 38, h: 50 }); T('New card', IN + 45, 44, { c: C.dim }); T(cardName(this.card), IN + 45, 54, { bold: true, size: 8.4, max: 56 }); wrap(extra(this.card) || TYPES[this.card.type].text, 15, IN + 45, 66, { max: 56 }, 5);
      p.rect(IN, 114, 100, 0.8, LINE);
      if (this.sel?.[0] < 0) wrap('A curse makes no room for another card.', 27, IN, 120, { c: C.red }); else if (this.sel) { const s = run.seats[this.sel[0]], c = s.cards[this.sel[1]], why = R.whyNot(run, ...this.sel, this.card); T('Goes out', IN, 119, { c: C.dim }); about(c, 129, general(s.skill, 0).short); if (why) T(why, IN, 208, { c: C.red, bold: true, max: 100 }); } else wrap('Tap a card of your deck. The deck always has 40.', 27, IN, 120);
    } else if (this.sel?.[0] < 0) {
      const c = run.curses[this.sel[1]]; drawCard(p, c, { x: IN + 31, y: 42, w: 38, h: 50 }); T(cardName(c), IN, 100, { bold: true, size: 10 }); const y = wrap(TYPES[c.type].text, 27, IN, 114, { c: C.red });
      wrap('No suit and no number: a judgement with it fails. It stays until you take it out.', 27, IN, y + 4);
    } else if (this.sel) {
      const s = run.seats[this.sel[0]], c = s.cards[this.sel[1]]; about(c, 38, general(s.skill, 0).short);
      if (!c.sig && !c.rare) { const k = { type: c.type, rare: goldOf(c.type) }; T(`Gold: ${cardName(k)}`, IN, 118, { bold: true, max: 100, size: 8.4 }); wrap(extra(k), 27, IN, 129, { c: C.red }, 2); }
      if (!free || free.suit) { T('Other suit', IN, 173, { bold: true, size: 8.4 }); if (free) T(`${free.suit} left`, IN + 100, 173.6, { bold: true, align: 'right', c: C.red }); else price(R.COST.suit, 173.2); }
    } else if (this.seat !== null) {
      const s = this.look ? R.seatWith(run, this.seat, this.look) : run.seats[this.seat], m = general(s.skill, 0), pickNew = this.signing && !this.look;
      mug(p, m, IN, 38, 22); T(m.short, IN + 28, 40, { bold: true, size: 9.4, max: 70 }); T(pickNew ? 'Who comes instead?' : `${s.learned.length + 1} of 3 skills`, IN + 28, 51, { c: C.dim, max: 70 });
      if (pickNew) wrap('What you have taught, won and paid for stays. New goods bring other names.', 27, IN, 66, {}, 4);
      else [s.skill, ...s.learned].forEach((k, i) => { const y = 66 + i * 49; drawIcon(p, SKILLS[k].icon, IN, y, 12); T(SKILLS[k].name, IN + 16, y + 1, { bold: true, size: 8.6, c: C.red, max: 84 }); wrap(SKILLS[k].text, 28, IN, y + 14, { c: C.text, size: 7.2 }, 4); });
    } else if (free) {
      T('For nothing', IN, 40, { bold: true, size: 10 }); wrap(free.cure ? 'One curse leaves your deck for good. Tap a black card.' : free.gold ? 'One plain card becomes a gold card. It keeps its suit and its number.' : 'The suit decides judgements, and what your skills can do with a card.', 27, IN, 55);
    } else {
      T('Gold cards', IN, 35.5, { bold: true, size: 8.4 }); price(R.COST.rare, 35.5);
      if (!run.sale.length) T('Sold out', IN + 50, 62, { c: C.dim, align: 'center' });
      run.sale.forEach((c, i) => drawCard(p, c, GOOD(i), { lit: F?.id === `g${i}`, off: run.coins < R.COST.rare, name: `good ${i}` }));
      T('Skill to teach', IN, 104, { bold: true, size: 8.4 });
      if (run.book) { price(R.COST.skill, 104); wrap(SKILLS[run.book].text, 29, IN, 148, { size: 7.2 }, 4); } else wrap('Sold. New goods bring another.', 27, IN, 118);
    }
    for (const s of spots) {
      const focus = F === s;
      if (s.suit) { panel(p, s.x, s.y, s.w, s.h, { tone: s.off ? UI.off : WHITE, edge: focus ? UI.main : COAL, cut: 4, shadow: 1.2 }); p.ctx.globalAlpha = s.off ? 0.4 : 1; suitIcon(p, s.suit, s.x + 4.5, s.y + 4, 14); p.ctx.globalAlpha = 1; } else if (s.man) {
        const m = general(s.man, 0); panel(p, s.x, s.y, s.w, s.h, { tone: WHITE, edge: focus ? UI.main : COAL, cut: 4, shadow: 1.4 }); mug(p, m, s.x + 2.5, s.y + 1.5, s.h - 3); T(m.short, s.x + 28, s.y + s.h / 2 - 8.6, { bold: true, size: 7.8, max: 50 }); T(SKILLS[s.man].name, s.x + 28, s.y + s.h / 2 + 0.6, { size: 6.8, c: C.red, max: 50, bold: true }); coin(p, s.x + 84, s.y + s.h / 2, 3.6); T(R.COST.sign, s.x + 96, s.y + s.h / 2 - 4.4, { bold: true, align: 'right' });
      } else if (s.book) { panel(p, s.x, s.y, s.w, s.h, { tone: s.off ? UI.off : WHITE, edge: focus ? UI.main : COAL, cut: 4, shadow: 1.6 }); drawIcon(p, SKILLS[s.book].icon, s.x + 3, s.y + 3, 20); T(SKILLS[s.book].name, s.x + 27, s.y + 8, { bold: true, size: 9, max: 68 }); } else if (s.label && !s.page && mode !== 'prize') button(p, s, s.cost ? `${s.label}: ${s.cost}` : s.label, { primary: s.primary, disabled: s.off, focus, size: 8.8, name: s.id });
    }
    if (mode !== 'prize' || !run.todo[0]?.cards) return;
    veil(p, 1);
    popup(p, 58, 30, 364, 206, enter(this.t - this.since, 0.2), () => {
      const have = tally(R.deckOf(run)), more = run.todo.filter((k) => k.kind === 'card').length;
      p.text('Pick a card for your deck', 240, 38, { bold: true, size: 13, align: 'center' }); if (more > 1) T(`${more} to pick`, 410, 41, { align: 'right', c: C.dim });
      run.todo[0].cards.forEach((c, i) => {
        const b = LAID[i], lit = this.focus === `p${i}`; panel(p, b.x, b.y, b.w, b.h, { tone: lit ? UI.lit : WHITE, edge: lit ? UI.main : COAL, cut: 6, shadow: 2, line: lit ? 1.6 : 0.8 });
        drawCard(p, c, { x: b.x + 30, y: b.y + 7, w: 48, h: 63 }, { name: `prize ${i}` }); T(cardName(c), b.x + b.w / 2, b.y + 76, { bold: true, size: 9.6, align: 'center', max: 100 });
        p.wrap(extra(c), 26).slice(0, 3).forEach((t, k) => T(t, b.x + b.w / 2, b.y + 90 + k * 8.6, { c: C.red, align: 'center', max: 100 })); T(`You have ${have.type[c.type]} ${TYPES[c.type].name}, ${have.suits[c.suit]} ${SUITS[c.suit].name}`, b.x + b.w / 2, b.y + 122, { c: C.dim, align: 'center', size: 7.2, max: 102 });
      });
      for (const s of spots) if (s.label) button(p, s, s.label, { focus: F === s, size: 8.6 });
    });
  },
});
