// Card mode: your deck and the shop, on three pages: Shop (special cards, a skill, the goal), Deck (all of it in order, improve one; a tap on a count picks those
// cards out), Players (who they are, sign another). The same screen lets you pick a special card (`card` waits in run.todo) and improve cards for nothing (`free`).
import { drawIcon } from '../icons.js';
import { reduced, stir } from '../motion.js';
import { audio } from '../../audio.js';
import { general, tapScreen } from './people.js';
import { drawCard, mug, picture, typeBadge, suitIcon } from './art.js';
import { SORTS, sorted, tally, TYPE_IDS } from './deck.js';
import { cardName, goldOf, isCurse, SKILLS, SUITS, SUIT_IDS, TYPES, OWN, RARES } from '../../data/cardmode.js';
import * as R from '../../engine/cardmode/run.js';
import { room, purse, keys, board, title, over } from './frame.js';
import { shade, cross } from './pages.js';
import { N, toneOf, fade, txt, lines, plate, coin, hexa, glow } from './ink.js';

const PAGES = [['shop', 'Shop'], ['deck', 'Deck'], ['team', 'Players']], SIDE = { x: 328, y: 47, w: 148 }, GO = { x: 350, y: 226, w: 124, h: 40 };
// up to 48 cards, always all of them: eight in a row, ten when there are curses
const CELL = (k, n) => { const c = n > 40 ? 10 : 8, w = 317 / c; return { x: 4 + (k % c) * w, y: 46 + Math.floor(k / c) * 44, w, h: 44 }; }, SEAT = (i) => ({ x: 6 + i * 63, y: 48, w: 60, h: 172 });
const key = (y, h = 36, x = SIDE.x + 4, w = SIDE.w - 8) => ({ x, y, w, h }), COUNT = (i) => ({ x: SIDE.x + 3 + (i % 4) * 36, y: 50 + Math.floor(i / 4) * 32.5, w: 35, h: 32 });

export const club = tapScreen({
  sort: 'type',
  // run = state of engine/cardmode/run.js, leave = back to the way, exit = to the title, save = after every change
  open(run, { leave, exit, save }) { Object.assign(this, { run, leave, exit, save, mode: this.first(run), card: null, sel: null, seat: null, look: null, zoom: null, signing: false, sale: null, page: 'shop', only: null, said: null, t: 0, since: 0, focus: null }); },
  first: (run) => ({ card: 'prize', free: 'free' }[run.todo[0]?.kind] ?? 'shop'),
  to(mode, o = {}) { Object.assign(this, { mode, sel: null, seat: null, look: null, zoom: null, signing: false, since: this.t, focus: null }, o); },
  press(s) { if (s.off) { audio.play('error'); this.say(s.why ?? (s.cost ? 'Not enough coins' : 'Not now')); return; } audio.play(s.cost ? 'coin' : 'ok'); s.act(); if (!s.leaves) this.save(); },
  say(text, good = false) { this.said = { text, good, at: this.t }; },
  // the card has its place (or none)
  placed() {
    if (this.sale) { this.run.sale = this.run.sale.filter((c) => c !== this.sale); this.sale = null; this.to('shop', { card: null }); this.say('In your deck', true); this.save(); return; }
    R.done(this.run); this.after();
  },
  after() { this.save(); if (['card', 'free'].includes(this.run.todo[0]?.kind)) this.to(this.first(this.run), { card: null }); else this.leave(); },
  // the whole deck in order: { c, i: whose, j: which of his }; i = -1: a curse, which is nobody's
  cards() { return sorted([...this.run.seats.flatMap((s, i) => s.cards.map((c, j) => ({ c, i, j }))), ...this.run.curses.map((c, j) => ({ c, i: -1, j }))], this.sort, (q) => q.c); },
  shown() { return this.mode === 'shop' ? this.page : 'deck'; },
  picked() { return this.sel && (this.sel[0] < 0 ? this.run.curses[this.sel[1]] : this.run.seats[this.sel[0]].cards[this.sel[1]]); },

  spots() {
    const { run, mode } = this, L = [], add = (id, b, act, o = {}) => L.push({ id, ...b, act, ...o }), poor = (n) => run.coins < n, cost = R.COST;
    if (this.zoom) { // a card of the shop, large
      add('buy', { x: 300, y: 180, w: 156, h: 42 }, () => { const c = this.zoom; this.sale = c; this.to('swap', { card: c }); }, { label: 'Buy', cost: cost.rare, off: poor(cost.rare), main: true });
      add('back', { x: 438, y: 6, w: 38, h: 36 }, () => { this.zoom = null; }, { back: true, close: true }); return L;
    }
    if (mode === 'prize') {
      (run.todo[0]?.cards ?? []).forEach((c, i) => add(`p${i}`, { x: 30 + i * 146, y: 44, w: 128, h: 178 }, () => this.to('swap', { card: c }), { main: i === 1, prize: c }));
      add('skip', { x: 180, y: 228, w: 120, h: 38 }, () => this.placed(), { label: 'Take none', tone: 'navy', leaves: true }); add('exit', { x: 412, y: 228, w: 62, h: 38 }, () => this.exit(), { label: 'Exit', tone: 'navy', back: true, leaves: true });
      return L;
    }
    if (mode === 'shop') { PAGES.forEach(([id, label], i) => add(id, { x: 6 + i * 82, y: 4, w: 78, h: 36 }, () => this.to('shop', { page: id }), { label, tone: this.page === id ? 'red' : 'navy', size: 16 })); add('exit', { x: 256, y: 4, w: 62, h: 36 }, () => this.exit(), { label: 'Exit', tone: 'navy', size: 14, leaves: true }); }
    const page = this.shown();
    if (page === 'shop') {
      run.sale.forEach((c, i) => { const open = () => { this.zoom = c; }; add(`g${i}`, { x: 10 + i * 98, y: 48, w: 88, h: 124 }, open, { good: c }); add(`b${i}`, { x: 12 + i * 98, y: 177, w: 84, h: 36 }, open, { label: 'Buy', cost: cost.rare, off: poor(cost.rare) }); });
      add('stock', { x: 10, y: 226, w: 148, h: 40 }, () => { R.newStock(run); }, { label: 'New goods', cost: cost.stock, tone: 'navy', off: poor(cost.stock) });
      const best = run.hp >= R.MAX_HP; add('hp', { x: 164, y: 226, w: 162, h: 40 }, () => { if (R.thicken(run)) this.say('Your goal is stronger', true); }, { label: best ? 'Goal at its best' : run.grown ? 'Goal: next stage' : 'Goal +1 HP', cost: run.grown || best ? 0 : cost.hp, tone: 'navy', off: run.grown || best || poor(cost.hp), why: best ? 'At its best' : run.grown ? 'Once a stage' : null });
      if (run.book) add('book', { x: 316, y: 175, w: 152, h: 38 }, () => { R.buyBook(run); this.save(); this.leave(); }, { label: 'Teach', book: run.book, cost: cost.skill, off: poor(cost.skill), leaves: true });
    }
    if (page === 'deck') this.deckSpots(add, poor);
    if (page === 'team') this.teamSpots(add, poor);
    if (mode === 'shop') add('go', GO, () => this.leave(), { label: 'To the map', hot: true, main: true, back: this.sel === null && this.seat === null, leaves: true });
    return L;
  },
  deckSpots(add, poor) {
    const { run, mode } = this, cost = R.COST, c = this.picked(), none = () => { this.sel = null; }, free = mode === 'free';
    this.cards().forEach(({ i, j }, k, A) => add(`c${i},${j}`, CELL(k, A.length), () => { this.sel = [i, j]; }, { main: !k && mode !== 'shop', cell: [i, j] }));
    if (mode === 'swap') {
      const why = this.sel && R.whyNot(run, ...this.sel, this.card);
      if (this.sel) add('swap', key(182, 38), () => { if (this.sale && !R.pay(run, 'rare')) return; R.swap(run, ...this.sel, this.card); this.placed(); }, { label: 'Swap', cost: this.sale ? cost.rare : 0, hot: !why, off: !!why, why, leaves: true });
      add('back', GO, () => { if (this.sale) { this.sale = null; this.to('shop', { card: null }); } else this.to('prize', { card: null }); }, { label: 'Back', tone: 'navy', back: true }); return;
    }
    if (this.sel?.[0] < 0) {
      const nothing = R.freeOf(run, 'cure') > 0; if (mode === 'shop' || nothing) add('cure', key(182, 38), () => { if (!R.cure(run, this.sel[1])) return; this.sel = null; if (nothing) this.after(); else this.say('It is gone', true); }, { label: 'Take it out', cost: nothing ? 0 : cost.cure, off: !R.canImprove(run, 'cure') });
    } else if (c) {
      const pay = (w) => (free ? 0 : cost[w]), work = (f) => () => { f(); if (free && run.todo[0]?.kind !== 'free') this.after(); };
      if (!free || R.freeOf(run, 'suit')) SUIT_IDS.forEach((s, n) => add(`d${s}`, { x: 404 + (n % 2) * 36, y: 64 + Math.floor(n / 2) * 37, w: 35, h: 35 }, work(() => R.dye(run, ...this.sel, s)), { suit: s, cost: pay('suit'), off: c.suit === s || !R.canImprove(run, 'suit'), why: c.suit === s ? 'It has this suit' : null }));
      if (!c.sig && !c.rare && (!free || R.freeOf(run, 'gold'))) add('gold', key(182, 38), work(() => R.gild(run, ...this.sel)), { label: 'Make special', cost: pay('gold'), off: !R.canImprove(run, 'gold') });
    } else {
      [...TYPE_IDS, ...SUIT_IDS].forEach((t, i) => add(`only ${t}`, COUNT(i), () => { this.only = this.only === t ? null : t; }, { count: t }));
      Object.keys(SORTS).forEach((by, n) => add(`by ${by}`, { x: 330 + n * 49, y: 184, w: 47, h: 36 }, () => { this.sort = by; }, { label: SORTS[by], tone: this.sort === by ? 'red' : 'navy', size: 11.5 }));
    }
    if (this.sel) add('back', { x: 428, y: 4, w: 1, h: 1 }, none, { back: true }); // the key Back; a finger taps another card, or the same one again
    if (free) add('stop', GO, () => { R.done(run); this.after(); }, { label: 'That is enough', tone: 'navy', leaves: true });
  },
  teamSpots(add, poor) {
    const { run } = this, half = (x, w) => key(184, 36, SIDE.x + x, w);
    run.seats.forEach((s, i) => add(`s${i}`, SEAT(i), () => { this.seat = this.seat === i ? null : i; this.signing = false; this.look = null; }, { seat: i })); if (this.seat === null) return;
    if (this.look) add('sign', half(4, 92), () => { R.sign(run, this.seat, this.look); this.to('shop', { page: 'team' }); this.say('Signed', true); }, { label: 'Sign', cost: R.COST.sign, off: poor(R.COST.sign) });
    else if (this.signing) R.candidates(run, this.seat).forEach((s, i) => add(`n${s}`, key(66 + i * 38, 36), () => { this.look = s; }, { man: s }));
    else if (R.candidates(run, this.seat).length) add('other', key(184, 36), () => { this.signing = true; this.focus = null; }, { label: 'Sign another', tone: 'navy' });
    if (this.signing) add('back', this.look ? half(100, 44) : key(184, 36), () => { if (this.look) this.look = null; else this.signing = false; }, { label: 'Back', tone: 'navy', back: true, size: this.look ? 12 : 16 });
    else add('back', { x: 428, y: 4, w: 1, h: 1 }, () => { this.seat = null; }, { back: true });
  },

  // ---- the picture ----
  draw(q, r) {
    const { ctx } = r, { run, mode, t } = this, S = this.spots(), page = this.shown(), free = mode === 'free' ? run.todo[0] : null, F = S.find((s) => s.id === this.focus)?.id;
    room(r); if (mode === 'prize') this.drawPrize(r, S, F);
    else {
      purse(r, run); if (mode !== 'shop') title(ctx, mode === 'swap' ? 'Which card goes out?' : free?.cure ? 'Take out a curse' : free?.gold ? 'Make a card special' : `Change the suit: ${free?.suit ?? 0} left`, 320, N.gold);
      if (page === 'deck') this.drawDeck(r, S, F); else if (page === 'team') this.drawTeam(r, S, F); else this.drawGoods(r, S, F);
    }
    if (this.zoom) this.drawZoom(r, S, F); else keys(r, S, F, 0);
    const W = this.said; if (!W || t - W.at > 1.7) return;
    stir(); const a = t - W.at, k = reduced() ? 1 : Math.min(1, a / 0.16); ctx.save(); ctx.globalAlpha = Math.min(1, (1.7 - a) / 0.3); ctx.translate(240 - (1 - k) * 40, 140); plate(ctx, -115, -21, 230, 42, { l: 10, r: 10, fill: W.good ? ['#35b26c', '#12663a'] : ['#ff7a5c', '#a3142a'], brush: true }); txt(ctx, W.text, 0, 7.5, 21, { align: 'center', italic: 1, line: 4, max: 206 }); ctx.restore();
  },
  lay(r, c, x, y, w, o = {}) { drawCard(r, c.sig ? { ...c, man: general(c.sig, 0) } : c, { x: x - w / 2, y: y - w * 0.7, w, h: w * 1.4 }, o); },
  drawPrize(r, S, F) {
    const { ctx } = r, have = tally(R.deckOf(this.run)), more = this.run.todo.filter((k) => k.kind === 'card').length; title(ctx, 'Pick a card for your deck', 340, N.gold); if (more > 1) txt(ctx, `${more} to pick`, 470, 30, 14, { align: 'right', line: 3 });
    for (const b of S) if (b.prize) { const c = b.prize, on = F === b.id || over(b) || (!F && b.main), T = toneOf(c.type); glow(ctx, b.x + 64, 126, 100, T[1], on ? 0.7 : 0.35); this.lay(r, c, b.x + 64, 128 - (on ? 4 : 0), 122, { read: true, on }); txt(ctx, `You have ${have.type[c.type]} ${TYPES[c.type].name}`, b.x + 64, 224, 10.5, { align: 'center', c: N.dim, line: 2 }); }
  },
  drawGoods(r, S, F) {
    const { ctx } = r, s = this.run.book; if (!this.run.sale.length) { board(ctx, 20, 84, 266, 60); txt(ctx, 'Sold out', 153, 122, 24, { align: 'center', italic: 1, line: 4 }); }
    for (const b of S) if (b.good) { const on = over(b) || F === b.id; glow(ctx, b.x + 44, 112, 78, toneOf(b.good.type)[1], on ? 0.75 : 0.45); this.lay(r, b.good, b.x + 44, 110, 86, { name: `good ${b.id}`, lit: on }); }
    board(ctx, 312, 48, 160, 168); if (!s) { txt(ctx, 'Sold', 392, 120, 20, { align: 'center', italic: 1, c: N.dim }); txt(ctx, 'New goods bring another', 392, 138, 11, { align: 'center', c: N.dim }); return; }
    glow(ctx, 340, 76, 36, '#b46bff', 0.7); drawIcon(r, SKILLS[s].icon, 322, 58, 36); txt(ctx, 'Skill', 364, 69, 10, { c: '#d9b8ff' }); lines(ctx, SKILLS[s].name, 16, 100, 700).slice(0, 2).forEach((q, i) => txt(ctx, q, 364, 85 + i * 15, 16, { italic: 1, line: 3 })); lines(ctx, SKILLS[s].text, 11, 142).slice(0, 5).forEach((q, i) => txt(ctx, q, 321, 118 + i * 12, 11, { w: 500 }));
  },
  drawZoom(r, S, F) {
    const { ctx } = r, c = this.zoom, T = toneOf(c.type); shade(ctx, 0.93); glow(ctx, 160, 138, 150, T[1], 0.6); this.lay(r, c, 160, 136, 156); txt(ctx, cardName(c), 270, 74, 31, { italic: 1, line: 6, max: 160 }); typeBadge(r, c.type, 282, 96, 10); txt(ctx, TYPES[c.type].name, 298, 101, 15, { c: T[0] });
    lines(ctx, `${RARES[c.rare].text} ${TYPES[c.type].text}`, 12, 196).slice(0, 5).forEach((q, i) => txt(ctx, q, 270, 120 + i * 13, 12, { w: 500 })); keys(r, S, F); cross(ctx);
  },
  drawDeck(r, S, F) {
    const { ctx } = r, { run, mode, only } = this, A = this.cards(), B = S.filter((b) => b.cell), free = mode === 'free' ? run.todo[0] : null, n = A.length, c = this.picked(), big = n > 40 ? 27 : 31;
    board(ctx, 1, 43, 321, 223, { fill: fade(N.navy, 0.72) }); let mine = -1;
    A.forEach(({ c: q, i, j }, k) => { const b = B[k]; if (this.sel?.[0] === i && this.sel[1] === j) { mine = k; return; } const off = (only && q.type !== only && q.suit !== only) || (mode === 'swap' && !!R.whyNot(run, i, j, this.card)) || (!!free?.gold && !!(q.rare || q.sig || isCurse(q))) || (!!free?.suit && isCurse(q)) || (!!free?.cure && !isCurse(q)); this.lay(r, q, b.x + b.w / 2, b.y + 22, big, { lit: F === b.id ? '#ffffff' : null, off }); });
    if (mine >= 0) this.lay(r, c, B[mine].x + B[mine].w / 2, B[mine].y + 22, big + 5, { on: true }); // over its neighbours
    if (!c && mode !== 'swap') { const N_ = tally(R.deckOf(run)); board(ctx, SIDE.x, SIDE.y, SIDE.w, 134); for (const b of S) if (b.count) { const on = only === b.count, hot = F === b.id || over(b), s = SUITS[b.count], v = s ? N_.suits[b.count] : N_.type[b.count]; if (on || hot) { ctx.fillStyle = fade(on ? N.you : '#ffffff', on ? 0.9 : 0.16); ctx.fillRect(b.x, b.y + 1, b.w - 1, b.h - 2); } ctx.globalAlpha = v ? 1 : 0.35; if (s) suitIcon(r, b.count, b.x + 3, b.y + 8, 16); else typeBadge(r, b.count, b.x + 11, b.y + 16, 8.6); txt(ctx, v, b.x + 21.5, b.y + 20.6, 12.5); ctx.globalAlpha = 1; } return; }
    board(ctx, SIDE.x, SIDE.y, SIDE.w, 131);
    if (mode === 'swap') {
      this.lay(r, this.card, 438, 104, 68); if (c) this.lay(r, c, 366, 104, 68, { off: !!R.whyNot(run, ...this.sel, this.card) }); else { ctx.setLineDash([5, 4]); ctx.strokeStyle = fade('#ffffff', 0.5); ctx.lineWidth = 1.4; ctx.strokeRect(334, 57, 64, 92); ctx.setLineDash([]); txt(ctx, 'Tap a', 366, 100, 13, { align: 'center', c: N.dim }); txt(ctx, 'card', 366, 114, 13, { align: 'center', c: N.dim }); }
      ctx.beginPath(); for (const [u, v] of [[394, 95], [408, 104], [394, 113]]) ctx.lineTo(u, v); ctx.closePath(); ctx.strokeStyle = N.ink; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = N.gold; ctx.fill(); const why = this.sel && R.whyNot(run, ...this.sel, this.card); txt(ctx, why || `${cardName(this.card)} comes in`, SIDE.x + 74, 169, 11.5, { align: 'center', c: why ? '#ff8d8f' : N.good, max: 138 }); return;
    }
    this.lay(r, c, 365, 103, 68);
    if (isCurse(c)) { lines(ctx, `${cardName(c)}: a curse. A judgement with it fails.`, 11, 68).slice(0, 6).forEach((q, i) => txt(ctx, q, 404, 66 + i * 12, 11, { w: 500 })); } else if (S.some((b) => b.suit)) { txt(ctx, 'Suit', 405, 59, 11, { c: N.dim }); if (!free) { coin(ctx, 451, 55.5, 5); txt(ctx, R.COST.suit, 459, 59.5, 11, { c: N.gold }); } }
    for (const b of S) if (b.suit) { const own = c.suit === b.suit; plate(ctx, b.x, b.y, b.w - 2, b.h - 2, { l: 3, r: 3, fill: own ? '#ffffff' : ['#33457c', '#1a2650'], rim: (over(b) || F === b.id) && !b.off ? '#ffffff' : null }); ctx.globalAlpha = b.off && !own ? 0.4 : 1; drawIcon(r, SUITS[b.suit].icon, b.x + 6, b.y + 5, 22); ctx.globalAlpha = 1; }
    const s = isCurse(c) ? 'It stays in your deck until you take it out.' : c.sig ? `${general(c.sig, 0).short} plays it: ${OWN[c.sig].text}` : c.rare ? RARES[c.rare].text : `As special: ${RARES[goldOf(c.type)].name}. ${RARES[goldOf(c.type)].text}`; lines(ctx, s, 9.8, 138).slice(0, 2).forEach((q, i) => txt(ctx, q, 333, 162.5 + i * 10.4, 9.8, { w: 500 }));
  },
  drawTeam(r, S, F) {
    const { ctx } = r, { run, seat } = this, L = run.seats.map((s, i) => (this.look && i === seat ? R.seatWith(run, i, this.look) : s));
    L.forEach((s, i) => { const b = S.find((q) => q.seat === i); portrait(r, s, { ...b, y: b.y - (seat === i ? 4 : 0) }, { on: seat === i, lit: over(b) || F === b.id }); });
    const pick = this.signing && !this.look; board(ctx, SIDE.x, SIDE.y, SIDE.w, pick ? 16 : 132);
    if (pick) { txt(ctx, 'Who comes instead?', 334, 59, 11.5, { c: N.gold }); for (const b of S) if (b.man) { const m = general(b.man, 0); plate(ctx, b.x, b.y, b.w, b.h, { l: 4, r: 4, fill: [N.plate, N.navy], rim: over(b) || F === b.id ? '#ffffff' : null }); mug(r, m, b.x + 7, b.y + 3, 29); txt(ctx, m.short, b.x + 42, b.y + 15, 13, { italic: 1, max: 92 }); txt(ctx, SKILLS[b.man].name, b.x + 42, b.y + 28, 10, { c: '#e9c8ff', max: 92 }); } return; }
    if (seat === null) { lines(ctx, 'Tap a player to see what he can do and who could take his place.', 12, 134).forEach((q, i) => txt(ctx, q, 335, 74 + i * 14, 12, { c: N.dim, w: 500 })); return; }
    const A = [L[seat].skill, ...L[seat].learned]; let y = 51; for (const k of A) y = skillText(r, k, y, A.length > 2 ? 2 : A.length > 1 ? 3 : 6) + 2;
  },
});
// A player as a plate: his picture, his name and his three places for skills. Also used by the teaching (learn.js).
export function portrait(r, s, b, { on = false, lit = false, dim = false } = {}) {
  const { ctx } = r, m = general(s.skill, 0), y = b.y, x = b.x, pw = b.w - 8, ph = b.h - 85; ctx.save(); if (dim) ctx.globalAlpha = 0.45;
  plate(ctx, x, y, b.w, b.h, { l: 5, r: 5, fill: on ? ['#ff7a5c', '#a3142a'] : ['#26356a', N.navy], rim: on || lit ? '#ffffff' : null }); picture(r, m, 'hero', x + 4, y + 5, pw, ph); ctx.strokeStyle = N.ink; ctx.lineWidth = 2.2; ctx.strokeRect(x + 4, y + 5, pw, ph);
  const Y = y + ph; txt(ctx, m.short, x + b.w / 2, Y + 20, 13, { align: 'center', italic: 1, line: 3, max: b.w - 8 }); txt(ctx, { GK: 'Keeper', DF: 'Defender', MF: 'Midfield', FW: 'Forward' }[m.pos], x + b.w / 2, Y + 32, 9.6, { align: 'center', c: on ? '#ffe3a0' : N.dim });
  const P = [[0, 48], [-13, 68], [13, 68]], own = [s.skill, ...s.learned]; P.forEach(([dx, dy], j) => { const X = x + b.w / 2 + dx, k = own[j]; hexa(ctx, X, Y + dy, k ? 11 : 10); if (k) { ctx.fillStyle = '#9a4bea'; ctx.fill(); ctx.strokeStyle = N.ink; ctx.lineWidth = 2; ctx.stroke(); drawIcon(r, SKILLS[k].icon, X - 7.5, Y + dy - 7.5, 15); } else { ctx.setLineDash([3, 2]); ctx.strokeStyle = fade('#ffffff', 0.4); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); } });
  ctx.restore();
}
// icon, name and text of a skill on the board at the right; returns where it ends
function skillText(r, k, y, n) { const { ctx } = r, T = lines(ctx, SKILLS[k].text, 9.8, 138).slice(0, n); drawIcon(r, SKILLS[k].icon, 333, y, 17); txt(ctx, SKILLS[k].name, 355, y + 12.5, 13, { italic: 1, line: 2, c: '#e9c8ff', max: 116 }); T.forEach((q, i) => txt(ctx, q, 333, y + 26 + i * 9.6, 9.8, { w: 500 })); return y + 20 + T.length * 9.6; }
