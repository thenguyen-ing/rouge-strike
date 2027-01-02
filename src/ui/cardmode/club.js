// Card mode: the shop, on three pages: Upgrade (your deck: make a card special, change its suit, take a curse out), Cards (what can be bought), Ace (skills and HP).
// The same screen lets you pick a card you have won (`card` waits in run.todo) and improve cards for nothing (`free`). A new card always takes the place of another.
import { drawIcon } from '../icons.js';
import { reduced, stir, pop } from '../motion.js';
import { audio } from '../../audio.js';
import { fx } from '../fx.js';
import { view } from '../renderer.js';
import { general, tapScreen } from './people.js';
import { drawCard, heart, mug, turning, typeBadge, suitIcon } from './art.js';
import { SORTS, sorted, tally, TYPE_IDS } from './deck.js';
import { cardName, isCurse, SKILLS, SUITS, SUIT_IDS, TYPES, OWN, RARES } from '../../data/cardmode.js';
import { WHEN } from '../../data/cardskills.js';
import { DECK, MAX_COPIES, better } from '../../engine/cardmode/cards.js';
import { SLOTS } from '../../engine/cardmode/skills.js';
import * as R from '../../engine/cardmode/run.js';
import { room, purse, keys, board, title, over } from './frame.js';
import { shade, cross } from './pages.js';
import { N, toneOf, fade, txt, lines, plate, coin, hexa, glow, clamp, lerp, ease } from './ink.js';

const PAGES = [['deck', 'Upgrade'], ['cards', 'Cards'], ['ace', 'Ace']], SIDE = { x: 328, y: 46, w: 148, h: 174 }, MAIN = { x: 328, y: 225, w: 148, h: 41 };
// always the whole deck: 20 cards, and up to eight curses
const CELL = (k, n) => { const c = n > 24 ? 10 : n > 21 ? 8 : 7, w = 317 / c; return { x: 4 + (k % c) * w, y: 45 + Math.floor(k / c) * 60, w, h: 60 }; }, WIDE = (n) => (n > 24 ? 29.5 : n > 21 ? 37.5 : 41.5);
const GOOD = (i) => ({ x: 14 + i * 116, y: 46, w: 104, h: 136 }), BOOK = (i) => ({ x: 180, y: 46 + i * 56, w: 296, h: 53 }), SLOT = (i) => ({ x: 6, y: 86 + i * 33.5, w: 168, h: 33.5 });

export const club = tapScreen({
  sort: 'type',
  // run = state of engine/cardmode/run.js, leave = back to the way, exit = to the title, save = after every change
  open(run, { leave, exit, save }) { Object.assign(this, { run, leave, exit, save, said: null, show: null, t: 0 }); this.to(this.first(), 'deck'); },
  first() { return { card: 'prize', free: 'free' }[this.run.todo[0]?.kind] ?? 'shop'; },
  // mode: shop | prize (which card do you take?) | swap (which one goes out for `card`?) | free. goods = `card` comes out of the shop
  to(mode, page = this.page, o = {}) { Object.assign(this, { mode, page, sel: null, card: null, goods: false, zoom: false, forget: null, read: null, focus: null }, o); },
  press(s) { if (s.off) { audio.play('error'); this.say(s.why ?? (s.cost ? 'Not enough coins' : 'Not now')); return; } audio.play(s.cost ? 'coin' : 'ok'); s.act(); if (!s.leaves) this.save(); },
  say(text, good = false) { this.said = { text, good, at: this.t }; },
  // what was to do here is done: the next thing that waits, or the way
  after() { this.save(); if (['card', 'free'].includes(this.run.todo[0]?.kind)) this.to(this.first(), 'deck'); else this.leave(); },
  // the deck in order: { c, i } = place in run.deck; i = -1: a curse, j = which
  cards() { return sorted([...this.run.deck.map((c, i) => ({ c, i })), ...this.run.curses.map((c, j) => ({ c, i: -1, j }))], this.sort, (q) => q.c); },
  picked() { const s = this.sel; return (s && (s.i < 0 ? this.run.curses[s.j] : this.run.deck[s.i])) || null; },
  is(q) { return !!this.sel && this.sel.i === q.i && this.sel.j === q.j; },
  why() { return !this.sel ? 'Tap a card first' : this.sel.i < 0 ? 'A curse makes no room' : R.whyNot(this.run, this.sel.i, this.card); },
  free() { return this.mode === 'free' ? this.run.todo[0] : null; },
  upgrade() { const was = this.picked(), to = better(was), free = this.mode === 'free'; if (!R.gild(this.run, this.sel.i)) return; this.zoom = false; this.show = { was, to, at: this.t, then: free && this.run.todo[0]?.kind !== 'free' ? () => this.after() : null }; audio.play('shine'); },

  spots() {
    const { run, mode, page } = this, L = [], K = R.COST, add = (id, b, act, o = {}) => L.push({ id, ...b, act, ...o }), poor = (w) => run.coins < K[w], all = { x: view.x0, y: 0, w: view.w, h: 270 };
    if (this.show) { add('on', all, () => { const f = this.show.then; this.show = null; f?.(); }, { main: true, back: true, leaves: !!this.show.then }); return L; }
    if (this.zoom) { // large: as it is, and as it would be
      add('shut', all, () => { this.zoom = false; }, { back: true }); if (better(this.picked())) this.upKey(add, { x: 166, y: 226, w: 148, h: 40 }, true); return L;
    }
    if (mode === 'prize') {
      (run.todo[0]?.cards ?? []).forEach((c, i) => { const no = R.noMore(run, c); add(`p${i}`, { x: 30 + i * 146, y: 44, w: 128, h: 178 }, () => this.to('swap', 'deck', { card: c }), { main: i === 1, prize: c, off: !!no, why: no }); });
      add('skip', { x: 180, y: 228, w: 120, h: 38 }, () => { R.done(run); this.after(); }, { label: 'Take none', tone: 'navy', leaves: true }); add('exit', { x: 412, y: 228, w: 62, h: 38 }, () => this.exit(), { label: 'Exit', tone: 'navy', back: true, leaves: true }); return L;
    }
    if (mode === 'swap') {
      const why = this.why(), w = this.goods ? R.priceOf(this.card) : null, dear = !!w && poor(w); this.cells(add);
      add('back', { x: 4, y: 228, w: 88, h: 38 }, () => (this.goods ? this.to('shop', 'cards') : this.to('prize')), { label: 'Back', tone: 'navy', back: true });
      add('swap', MAIN, () => { const c = this.card; if (this.goods) { if (!R.buy(run, this.sel.i, c)) return; this.to('shop', 'cards'); this.say(`${cardName(c)} is in your deck`, true); this.save(); } else if (R.swap(run, this.sel.i, c)) { R.done(run); this.after(); } }, { label: 'Swap', cost: w ? K[w] : 0, off: !!why || dear, why, hot: !why && !dear, main: true, leaves: true }); return L;
    }
    if (mode === 'shop') {
      PAGES.forEach(([id, label], i) => add(id, { x: 6 + i * 84, y: 4, w: 80, h: 36 }, () => this.to('shop', id), { label, tone: page === id ? 'red' : 'navy', size: 15 }));
      add('exit', { x: 260, y: 4, w: 60, h: 36 }, () => this.exit(), { label: 'Exit', tone: 'navy', size: 14, leaves: true });
    }
    if (page === 'deck') this.deckSpots(add); else {
      if (page === 'cards') this.goodSpots(add, poor); else this.aceSpots(add, poor);
      add('stock', page === 'ace' ? { x: 114, y: 228, w: 136, h: 38 } : { x: 6, y: 228, w: 136, h: 38 }, () => { R.newStock(run); this.forget = null; }, { label: 'New goods', cost: K.stock, tone: 'navy', size: 14, off: poor('stock') });
      add('go', MAIN, () => this.leave(), { label: 'To the map', hot: true, main: true, back: true, leaves: true });
    }
    return L;
  },
  cells(add) { this.cards().forEach((q, k, A) => add(`c${k}`, CELL(k, A.length), () => { this.sel = this.is(q) ? null : q; }, { cell: q, main: !k && this.mode !== 'shop' })); },
  upKey(add, b, hot = false) { const up = better(this.picked()), free = this.mode === 'free', can = R.canImprove(this.run, 'gold'); add('up', b, () => this.upgrade(), up ? { label: 'Upgrade', cost: free ? 0 : R.COST.gold, off: !can, hot: hot && can, main: hot } : { label: 'At its best', off: true, why: this.picked().sig ? 'His own card is special already' : 'It is special already' }); },
  deckSpots(add) {
    const { run } = this, c = this.picked(), free = this.free(), K = R.COST, done = () => { if (free && run.todo[0]?.kind !== 'free') this.after(); }; this.cells(add);
    Object.keys(SORTS).forEach((by, n) => add(`by ${by}`, { x: 4 + n * 63, y: 228, w: 60, h: 38 }, () => { this.sort = by; }, { label: SORTS[by], tone: this.sort === by ? 'red' : 'navy', size: 12.5 }));
    if (c && isCurse(c)) { if (!free || free.cure) add('cure', MAIN, () => { if (!R.cure(run, this.sel.j)) return; this.sel = null; this.say('It is gone', true); done(); }, { label: 'Take it out', cost: free ? 0 : K.cure, off: !R.canImprove(run, 'cure') }); } else if (c) {
      add('look', { x: SIDE.x + 4, y: 50, w: 140, h: 92 }, () => { this.zoom = true; });
      if (!free || free.suit) SUIT_IDS.forEach((s, n) => add(`d${s}`, { x: SIDE.x + 3 + n * 35.6, y: 184, w: 35, h: 35 }, () => { R.dye(run, this.sel.i, s); done(); }, { suit: s, cost: free ? 0 : K.suit, off: c.suit === s || !R.canImprove(run, 'suit'), why: c.suit === s ? 'It has this suit' : null }));
      if (!free || free.gold) this.upKey(add, MAIN);
    }
    if (c) add('none', { x: 479, y: 1, w: 1, h: 1 }, () => { this.sel = null; }, { back: true }); // the key Back; a finger taps the card again
    const GO = { x: 196, y: 228, w: 124, h: 38 }; if (free) add('stop', GO, () => { R.done(run); this.after(); }, { label: 'That is enough', tone: 'navy', leaves: true }); else add('go', GO, () => this.leave(), { label: 'To the map', hot: true, main: true, back: !c, leaves: true });
  },
  goodSpots(add, poor) {
    const { run } = this; [...run.sale, run.own].forEach((c, i) => {
      if (!c) return; const k = c === run.own ? 3 : i, b = GOOD(k), w = R.priceOf(c), no = R.noMore(run, c), act = () => this.to('swap', 'deck', { card: c, goods: true });
      add(`g${k}`, b, act, { good: c, off: !!no, why: no }); add(`b${k}`, { x: b.x + 4, y: 184, w: b.w - 8, h: 36 }, act, { label: no ?? 'Buy', cost: no ? 0 : R.COST[w], off: !!no || poor(w), why: no });
    });
  },
  aceSpots(add, poor) {
    const { run } = this, full = R.full(run), need = full && !this.forget, top = run.hp >= R.MAX_HP;
    run.skills.forEach((s, i) => add(`s${i}`, SLOT(i), () => { this.read = s; this.forget = full && i && this.forget !== i ? i : null; }));
    run.books.forEach((s, i) => { const b = BOOK(i); add(`k${i}`, { x: b.x + b.w - 84, y: b.y + 7, w: 78, h: 38 }, () => { if (R.buyBook(run, s, this.forget)) { this.forget = null; this.read = s; this.say(`He knows ${SKILLS[s].name}`, true); } }, { label: 'Learn', size: 14.5, cost: R.COST.skill, off: need || poor('skill'), why: need ? 'Tap a skill he forgets' : null }); });
    add('hp', { x: 6, y: 228, w: 104, h: 38 }, () => { if (R.thicken(run)) this.say('1 HP more', true); }, { label: top ? 'HP at most' : run.grown ? 'Next stage' : '+1 HP', cost: top || run.grown ? 0 : R.COST.hp, tone: 'navy', size: 14, off: top || run.grown || poor('hp'), why: top ? 'At its best' : run.grown ? 'Once a stage' : null });
  },

  // ---- the picture ----
  draw(q, r) {
    const { ctx } = r, { run, mode, page } = this, S = this.spots(), F = S.find((s) => s.id === this.focus)?.id, free = this.free(); room(r, 0.25);
    if (mode === 'prize') this.drawPrize(r, S, F); else {
      purse(r, run); if (mode !== 'shop') title(ctx, mode === 'swap' ? 'Which card goes out?' : free?.cure ? 'Take out a curse' : free?.gold ? 'Make a card special' : `Change the suit: ${free?.suit ?? 0} left`, 320, N.gold);
      if (mode === 'swap' || page === 'deck') this.drawDeck(r, S, F); else if (page === 'cards') this.drawGoods(r, S, F); else this.drawAce(r, F);
    }
    if (this.zoom) this.drawZoom(r); if (this.show) { this.drawShow(r); return; } keys(r, S, F, 0);
    const W = this.said, a = W ? this.t - W.at : 9; if (a > 1.7) return;
    stir(); const k = reduced() ? 1 : clamp(a / 0.16), w = Math.max(230, W.text.length * 9.4); ctx.save(); ctx.globalAlpha = clamp((1.7 - a) / 0.3); ctx.translate(240 - (1 - k) * 40, 140); plate(ctx, -w / 2, -21, w, 42, { l: 10, r: 10, fill: W.good ? ['#35b26c', '#12663a'] : ['#ff7a5c', '#a3142a'], brush: true }); txt(ctx, W.text, 0, 7.5, 21, { align: 'center', italic: 1, line: 4, max: w - 24 }); ctx.restore();
  },
  lay(r, c, x, y, w, o = {}) { drawCard(r, c.sig ? { ...c, man: general(c.sig, 0) } : c, { x: x - w / 2, y: y - w * 0.7, w, h: w * 1.4 }, o); },
  arrow(ctx, x, y, s = 1) { ctx.beginPath(); for (const [u, v] of [[-8, -4], [0, -4], [0, -10], [10, 0], [0, 10], [0, 4], [-8, 4]]) ctx.lineTo(x + u * s, y + v * s); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = N.ink; ctx.lineWidth = 4 * s; ctx.stroke(); ctx.fillStyle = N.gold; ctx.fill(); },
  words(c) { return c.sig ? `${general(c.sig, 0).short} plays it: ${OWN[c.sig].text}` : c.rare ? RARES[c.rare].text : TYPES[c.type].text; },
  drawPrize(r, S, F) {
    const { ctx } = r, have = tally(this.run.deck), more = this.run.todo.filter((k) => k.kind === 'card').length; title(ctx, 'Pick a card for your deck', 340, N.gold); if (more > 1) txt(ctx, `${more} to pick`, 470, 30, 14, { align: 'right', line: 3 });
    for (const b of S) if (b.prize) { const c = b.prize, on = F === b.id || over(b) || (!F && b.main), x = b.x + 64; glow(ctx, x, 126, 100, toneOf(c.type)[1], on ? 0.7 : 0.35); this.lay(r, c, x, 128 - (on ? 4 : 0), 122, { read: true, on, off: b.off }); txt(ctx, c.sig ? `His own card: ${R.copies(this.run)} of ${MAX_COPIES}` : `You have ${have.type[c.type]} ${TYPES[c.type].name}`, x, 224, 10.5, { align: 'center', c: c.sig ? '#e9c8ff' : N.dim, line: 2 }); }
  },
  drawDeck(r, S, F) {
    const { ctx } = r, { run, mode } = this, free = this.free(), A = S.filter((b) => b.cell), c = this.picked(), list = A.length ? A : this.cards().map((q, k, L) => ({ ...CELL(k, L.length), cell: q })), w = WIDE(list.length), swap = mode === 'swap'; board(ctx, 1, 43, 321, 182, { fill: fade(N.navy, 0.72) });
    const off = (q) => (swap ? q.i < 0 || !!R.whyNot(run, q.i, this.card) : free?.gold ? !better(q.c) : free?.suit ? q.i < 0 : free?.cure ? q.i >= 0 : false); let mine = null;
    for (const b of list) { if (this.is(b.cell)) { mine = b; continue; } this.lay(r, b.cell.c, b.x + b.w / 2, b.y + 30, w, { lit: F === b.id ? '#ffffff' : null, off: off(b.cell) }); }
    if (mine) this.lay(r, c, mine.x + mine.w / 2, mine.y + 30, w + 5, { on: true }); // over its neighbours
    board(ctx, SIDE.x, SIDE.y, SIDE.w, swap ? 168 : SIDE.h); if (swap) this.drawSwap(ctx, r, c); else if (c) this.drawPicked(r, S, F, c); else this.drawCounts(r);
  },
  drawSwap(ctx, r, c) {
    const why = c ? this.why() : null; if (c) this.lay(r, c, 363, 103, 62, { off: !!why }); else { ctx.setLineDash([5, 4]); ctx.strokeStyle = fade('#ffffff', 0.5); ctx.lineWidth = 1.4; ctx.strokeRect(333, 61, 60, 84); ctx.setLineDash([]); txt(ctx, 'Tap a', 363, 101, 13, { align: 'center', c: N.dim }); txt(ctx, 'card', 363, 115, 13, { align: 'center', c: N.dim }); }
    this.lay(r, this.card, 441, 103, 62); this.arrow(ctx, 402, 103, 0.8); txt(ctx, why || `${cardName(this.card)} comes in`, 402, 166, 12.5, { align: 'center', c: why ? '#ff8d8f' : N.good, max: 138 }); lines(ctx, this.words(this.card), 10.4, 136).slice(0, 3).forEach((s, i) => txt(ctx, s, 334, 182 + i * 11, 10.4, { w: 500 }));
  },
  drawCounts(r) {
    const { ctx } = r, { deck } = this.run, T = tally(deck), n = deck.filter((q) => q.rare || q.sig).length; txt(ctx, 'Tap a card', 402, 64, 15, { align: 'center', italic: 1, line: 2.6, c: N.gold }); txt(ctx, `${n} of ${DECK} are special`, 402, 78, 11, { align: 'center', c: N.dim });
    [...TYPE_IDS, ...SUIT_IDS].forEach((t, i) => { const X = SIDE.x + 6 + (i % 4) * 35.5, Y = 84 + Math.floor(i / 4) * 33, s = SUITS[t], v = s ? T.suits[t] : T.type[t]; ctx.globalAlpha = v ? 1 : 0.35; if (s) suitIcon(r, t, X, Y + 8, 16); else typeBadge(r, t, X + 8, Y + 16, 8.6); txt(ctx, v, X + 19.5, Y + 20.6, 12.5); ctx.globalAlpha = 1; });
  },
  drawPicked(r, S, F, c) {
    const { ctx } = r, free = this.free();
    if (isCurse(c)) { this.lay(r, c, 402, 102, 70); txt(ctx, `${cardName(c)}, a curse`, 402, 168, 13, { align: 'center', c: '#dcc4f2', italic: 1 }); lines(ctx, `${TYPES[c.type].text} It stays until you take it out.`, 10.4, 134).slice(0, 4).forEach((s, i) => txt(ctx, s, 334, 183 + i * 11, 10.4, { w: 500 })); return; }
    const up = !free || free.gold ? better(c) : null; if (up) { glow(ctx, 441, 97, 52, toneOf(c.type)[1], 0.75); this.lay(r, c, 363, 97, 60); this.lay(r, up, 441, 97, 62); this.arrow(ctx, 402, 97, 0.8); } else this.lay(r, c, 402, 97, 62);
    txt(ctx, cardName(up ?? c), 334, 156, 13.5, { c: N.gold, italic: 1, max: 136 }); lines(ctx, this.words(up ?? c), 10.2, 138).slice(0, 2).forEach((s, i) => txt(ctx, s, 334, 167.5 + i * 10.4, 10.2, { w: 500 }));
    for (const b of S) if (b.suit) { const own = c.suit === b.suit, paid = !own && b.cost; plate(ctx, b.x, b.y, b.w - 1, b.h - 2, { l: 3, r: 3, fill: own ? '#ffffff' : ['#33457c', '#1a2650'], rim: (over(b) || F === b.id) && !b.off ? '#ffffff' : null }); ctx.globalAlpha = b.off && !own ? 0.4 : 1; drawIcon(r, SUITS[b.suit].icon, b.x + (paid ? 2.5 : 7), b.y + 6, 20); if (paid) { coin(ctx, b.x + 27, b.y + 12, 4); txt(ctx, b.cost, b.x + 27, b.y + 27, 10.5, { align: 'center', c: N.gold }); } ctx.globalAlpha = 1; }
  },
  drawZoom(r) {
    const { ctx } = r, c = this.picked(), up = better(c); shade(ctx, 0.92); cross(ctx);
    if (!up) { glow(ctx, 240, 128, 150, toneOf(c.type)[1], 0.6); this.lay(r, c, 240, 128, 146, { read: true }); return; }
    glow(ctx, 340, 124, 140, toneOf(c.type)[1], 0.7); txt(ctx, 'Now', 140, 24, 15, { align: 'center', italic: 1, line: 3, c: N.dim }); txt(ctx, 'Upgraded', 340, 24, 17, { align: 'center', italic: 1, line: 3, c: N.gold }); this.lay(r, c, 140, 126, 124, { read: true }); this.lay(r, up, 340, 126, 134, { read: true }); this.arrow(ctx, 237, 126, 2);
  },
  // the plain card turns over and comes back as a special one; it stays until you tap
  drawShow(r) {
    const { ctx } = r, { was, to, at } = this.show, a = this.t - at, k = reduced() ? 1 : clamp((a - 0.25) / 0.5), T = toneOf(to.type), done = k >= 1, w = reduced() ? 150 : lerp(112, 150, ease(a / 0.8)), b = { x: 240 - w / 2, y: 122 - w * 0.7, w, h: w * 1.4 }, side = (c) => () => drawCard(r, c, b, { read: done }); if (a < 1.6 && !reduced()) stir();
    shade(ctx, 0.9); if (k > 0.5) { glow(ctx, 240, 122, 190 * Math.min(1, reduced() ? 1 : pop(a - 0.5, 0.3)), T[1], 0.9); ctx.save(); ctx.translate(240, 122); ctx.rotate(reduced() ? 0 : Math.min(a, 1.6) * 0.25); ctx.fillStyle = fade(T[0], 0.16); for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, -250); ctx.lineTo(14, -250); ctx.fill(); } ctx.restore(); }
    turning(r, k, b, side(was), side(to)); if (!this.show.lit && k > 0.5) { this.show.lit = true; fx.flash('#ffffff', 0.16); audio.play('smash'); } if (done) txt(ctx, cardName(to), 240, 254, 24, { align: 'center', italic: 1, line: 5, c: N.gold });
  },
  drawGoods(r, S, F) {
    const { ctx } = r, { run } = this; board(ctx, 358, 43, 116, 181, { fill: ['#3a1d66', N.navy] });
    for (const b of S) if (b.good) { const on = over(b) || F === b.id; glow(ctx, b.x + 52, 112, 82, toneOf(b.good.type)[1], on ? 0.75 : 0.45); this.lay(r, b.good, b.x + 52, 116, b.good.sig ? 84 : 92, { lit: on, off: b.off }); }
    if (!run.sale.length) txt(ctx, 'Sold out', 180, 120, 24, { align: 'center', italic: 1, line: 4 }); if (!run.own) txt(ctx, 'Sold', 416, 120, 20, { align: 'center', italic: 1, c: N.dim });
    txt(ctx, `His card: ${R.copies(run)} of ${MAX_COPIES}`, 416, 55, 10.4, { align: 'center', c: '#e9c8ff' }); txt(ctx, 'It takes the place of another', 150, 244, 10.5, { c: N.dim, line: 2, max: 170 }); txt(ctx, `card: a deck has ${DECK}.`, 150, 256, 10.5, { c: N.dim, line: 2 });
  },
  drawAce(r, F) {
    const { ctx } = r, { run } = this, m = general(run.ace, 0), s = this.read; board(ctx, 6, 44, 168, 40); mug(r, m, 10, 47, 34); txt(ctx, m.short, 50, 61, 15, { italic: 1, line: 3, max: 118 }); for (let i = 0; i < R.MAX_HP; i++) heart(ctx, 57 + i * 15, 73, 5.8, i < run.hp ? '#ff4354' : '#2a3350', i < run.hp ? '#ffffff' : null);
    for (let i = 0; i < SLOTS; i++) skillSlot(r, run.skills[i], SLOT(i), { own: !i, gone: this.forget === i, on: run.skills[i] && (s === run.skills[i] || over(SLOT(i)) || F === `s${i}`) });
    run.books.forEach((q, i) => { const b = BOOK(i), K = SKILLS[q]; board(ctx, b.x, b.y, b.w, b.h); glow(ctx, b.x + 22, b.y + 26, 24, '#b46bff', 0.6); drawIcon(r, K.icon, b.x + 7, b.y + 11, 30); txt(ctx, K.name, b.x + 44, b.y + 15, 14, { italic: 1, line: 2.6, c: '#e9c8ff', max: 90 }); txt(ctx, WHEN[K.when], b.x + 208, b.y + 14, 9.8, { align: 'right', c: N.dim }); lines(ctx, K.text, 10, 164).slice(0, 3).forEach((l, k) => txt(ctx, l, b.x + 44, b.y + 26.5 + k * 10, 10, { w: 500 })); });
    if (!run.books.length) txt(ctx, 'Sold out', 328, 120, 24, { align: 'center', italic: 1, line: 4 });
    txt(ctx, s ? `${SKILLS[s].name}: ${SKILLS[s].text}` : R.full(run) ? 'He is full: tap the skill he forgets, then Learn' : 'Tap a skill to read it', 240, 223.5, 10.6, { align: 'center', line: 2.4, c: s ? N.text : N.dim, max: 466 });
  },
});
// One of the places the Ace has for a skill; also used by the teaching (learn.js). gone = he forgets it, next = the one that comes in
export function skillSlot(r, s, b, { own = false, gone = false, on = false, next = null } = {}) {
  const { ctx } = r, id = s ?? next; plate(ctx, b.x, b.y, b.w, b.h - 2, { l: 3, r: 3, fill: gone ? ['#ff7a5c', '#a3142a'] : s ? ['#26356a', N.navy] : next ? ['#ffe28a', '#e39a14'] : fade(N.ink, 0.5), rim: on ? '#ffffff' : null });
  if (!id) { txt(ctx, 'Free', b.x + 36, b.y + 20, 12, { c: N.dim }); ctx.setLineDash([3, 2]); hexa(ctx, b.x + 18, b.y + 16, 11); ctx.strokeStyle = fade('#ffffff', 0.4); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); return; }
  hexa(ctx, b.x + 18, b.y + 16, 13); ctx.fillStyle = '#9a4bea'; ctx.fill(); drawIcon(r, SKILLS[id].icon, b.x + 9, b.y + 7, 18); const dark = !s ? '#3a1d00' : null; txt(ctx, SKILLS[id].name, b.x + 36, b.y + 15, 13, { italic: 1, line: dark ? 0 : 2.2, c: dark ?? N.text, max: b.w - 44 }); txt(ctx, gone ? 'He forgets this one' : dark ? 'New' : own ? 'His own, it stays' : WHEN[SKILLS[s].when], b.x + 36, b.y + 26, 9.8, { c: dark ?? (gone ? '#ffe3a0' : N.dim) });
}
