// DEMO of the Ace mode: the shop. Three pages: Upgrade (the deck: make a card special, change its suit, take a curse out), Cards (what can be bought), Ace (skills, HP).
import { drawIcon } from '../../../src/ui/icons.js';
import { reduced, pop } from '../../../src/ui/motion.js';
import { audio } from '../../../src/audio.js';
import { fx } from '../../../src/ui/fx.js';
import { general, tapScreen } from '../../../src/ui/cardmode/people.js';
import { drawCard, mug, typeBadge, suitIcon, turning, heart } from '../../../src/ui/cardmode/art.js';
import { SORTS, sorted, tally, TYPE_IDS } from '../../../src/ui/cardmode/deck.js';
import { room, keys, board, title, over } from '../../../src/ui/cardmode/frame.js';
import { shade, cross } from '../../../src/ui/cardmode/pages.js';
import { N, toneOf, fade, txt, lines, plate, coin, hexa, glow, view, ease, clamp, lerp } from '../../../src/ui/cardmode/ink.js';
import { SKILLS, SUITS, SUIT_IDS, OWN, RARES, TYPES, cardName, isCurse } from '../../../src/data/cardmode.js';
import { WHEN } from '../../../src/data/cardskills.js';
import * as C from './camp.js';
import { RIVAL, MAX_SKILLS, MAX_COPIES, DECK } from './team.js';

const PAGES = [['deck', 'Upgrade'], ['cards', 'Cards'], ['ace', 'Ace']], SIDE = { x: 328, y: 46, w: 148, h: 174 }, MAIN = { x: 328, y: 225, w: 148, h: 41 }, GO = { x: 196, y: 228, w: 124, h: 38 };
const CELL = (k, n) => { const c = n > 21 ? 8 : 7, w = 317 / c; return { x: 4 + (k % c) * w, y: 45 + Math.floor(k / c) * 60, w, h: 60 }; }, GOOD = (i) => ({ x: 14 + i * 116, y: 46, w: 104, h: 136 }), BOOK = (i) => ({ x: 180, y: 46 + i * 56, w: 296, h: 53 }), SLOT = (i) => ({ x: 6, y: 86 + i * 33.5, w: 168, h: 33.5 });

export const shop = tapScreen({
  still: false, sort: 'type',
  // camp = camp.js; leave = back to the choice of the Ace, go = to the match, foes() = how many Aces they have
  open(camp, o) { Object.assign(this, o, { camp, page: 'deck', t: 0, focus: null, said: null, show: null }); this.to('deck'); },
  to(page, o = {}) { Object.assign(this, { page, sel: null, card: null, zoom: null, forget: null, read: null, focus: null }, o); },
  press(s) { if (s.off) { audio.play('error'); this.say(s.why ?? (this.camp.coins < (s.cost ?? 0) ? 'Not enough coins' : 'Not now')); return; } audio.play(s.cost ? 'coin' : 'ok'); s.act(); },
  say(text, good = false) { this.said = { text, good, at: this.t }; },
  // the deck in order; i = -1: a curse
  cards() { return sorted([...this.camp.deck.map((c, i) => ({ c, i })), ...this.camp.curses.map((c, j) => ({ c, i: -1, j }))], this.sort, (q) => q.c); },
  picked() { const s = this.sel; return s && (s.i < 0 ? this.camp.curses[s.j] : this.camp.deck[s.i]) || null; },
  upgrade() { const c = this.picked(), to = C.better(c); if (!C.gild(this.camp, this.sel.i)) return; this.zoom = false; this.show = { from: c, to, at: this.t }; audio.play('shine'); },

  spots() {
    const { camp, page } = this, L = [], K = C.COST, add = (id, b, act, o = {}) => L.push({ id, ...b, act, ...o }), poor = (w) => camp.coins < K[w], c = this.picked(), all = { x: view.x0, y: 0, w: view.w, h: 270 };
    if (this.show) { add('on', all, () => { this.show = null; }, { main: true, back: true }); return L; }
    if (this.zoom) { // large: as it is, and as it would be
      const up = C.better(c); add('shut', all, () => { this.zoom = false; }, { back: true });
      if (up) add('up', { x: 166, y: 226, w: 148, h: 40 }, () => this.upgrade(), { label: 'Upgrade', cost: K.gold, hot: !poor('gold'), off: poor('gold'), main: true }); return L;
    }
    if (this.card) { // bought: which one goes out?
      const why = this.sel && (this.sel.i < 0 ? 'A curse makes no room' : C.whyNot(camp, this.sel.i, this.card)), w = C.priceOf(this.card);
      this.cards().forEach((q, k, A) => add(`c${k}`, CELL(k, A.length), () => { this.sel = q; }, { cell: q }));
      add('back', { x: 4, y: 228, w: 88, h: 38 }, () => this.to('cards'), { label: 'Back', tone: 'navy', back: true });
      add('swap', MAIN, () => { const q = this.card; if (C.swap(camp, this.sel.i, q)) { this.to('cards'); this.say(`${cardName(q)} is in your deck`, true); } }, { label: 'Swap', cost: K[w], off: !this.sel || !!why || poor(w), why: !this.sel ? 'Tap a card first' : why || null, hot: !!this.sel && !why && !poor(w), main: true }); return L;
    }
    PAGES.forEach(([id, label], i) => add(id, { x: 6 + i * 84, y: 4, w: 80, h: 36 }, () => this.to(id), { label, tone: page === id ? 'red' : 'navy', size: 15 }));
    add('exit', { x: 260, y: 4, w: 60, h: 36 }, () => this.leave(), { label: 'Back', tone: 'navy', size: 14, back: !this.sel });
    add('more', { x: 434, y: 4, w: 42, h: 36 }, () => { camp.coins += 10; }, { label: '+10', tone: 'navy', size: 14 }); // only in the demo
    if (page === 'deck') {
      this.cards().forEach((q, k, A) => add(`c${k}`, CELL(k, A.length), () => { this.sel = this.sel && this.sel.i === q.i && this.sel.j === q.j ? null : q; }, { cell: q }));
      Object.keys(SORTS).forEach((by, n) => add(`by ${by}`, { x: 4 + n * 63, y: 228, w: 60, h: 38 }, () => { this.sort = by; }, { label: SORTS[by], tone: this.sort === by ? 'red' : 'navy', size: 12.5 }));
      if (c && isCurse(c)) add('cure', MAIN, () => { if (C.cure(camp, this.sel.j)) { this.sel = null; this.say('It is gone', true); } }, { label: 'Take it out', cost: K.cure, off: poor('cure') });
      else if (c) {
        add('look', { x: SIDE.x + 4, y: 50, w: 140, h: 92 }, () => { this.zoom = true; });
        SUIT_IDS.forEach((s, n) => add(`d${s}`, { x: SIDE.x + 3 + n * 35.6, y: 184, w: 35, h: 35 }, () => C.dye(camp, this.sel.i, s), { suit: s, cost: K.suit, off: c.suit === s || poor('suit'), why: c.suit === s ? 'It has this suit' : null }));
        const up = C.better(c); add('up', MAIN, () => this.upgrade(), up ? { label: 'Upgrade', cost: K.gold, off: poor('gold') } : { label: 'At its best', off: true, why: c.sig ? 'His own card is special already' : 'It is special already' });
      }
      if (c) add('none', { x: 479, y: 1, w: 1, h: 1 }, () => { this.sel = null; }, { back: true });
      add('go', GO, () => this.go(), { label: 'Kick off', sub: `against ${RIVAL[this.foes()].label}`, hot: true, main: true });
    } else {
      if (page === 'cards') [...camp.sale, camp.own].forEach((q, i) => {
        if (!q) return; const b = GOOD(camp.sale.includes(q) ? i : 3), w = C.priceOf(q), no = C.noMore(camp, q), act = () => this.to('cards', { card: q });
        add(`g${i}`, b, act, { good: q, off: !!no, why: no, cost: 0 }); add(`b${i}`, { x: b.x + 4, y: 184, w: b.w - 8, h: 36 }, act, { label: no ?? 'Buy', cost: no ? 0 : K[w], off: !!no || poor(w), why: no });
      });
      if (page === 'ace') {
        camp.skills.forEach((s, i) => add(`s${i}`, SLOT(i), () => { this.read = s; this.forget = C.full(camp) && i && this.forget !== i ? i : null; }, { slot: i }));
        camp.books.forEach((s, i) => { const b = BOOK(i), need = C.full(camp) && !this.forget; add(`k${i}`, { x: b.x + b.w - 84, y: b.y + 7, w: 78, h: 38 }, () => { if (C.learn(camp, s, this.forget)) { this.forget = null; this.read = s; this.say(`He knows ${SKILLS[s].name}`, true); } }, { label: 'Learn', size: 14.5, cost: K.skill, off: need || poor('skill'), why: need ? 'Tap a skill he forgets' : null }); });
        const top = camp.hp >= C.MAX_HP; add('hp', { x: 6, y: 228, w: 104, h: 38 }, () => { if (C.thicken(camp)) this.say('1 HP more', true); }, { label: top ? 'HP at most' : camp.grown ? 'Next match' : '+1 HP', cost: top || camp.grown ? 0 : K.hp, tone: 'navy', size: 14, off: top || camp.grown || poor('hp'), why: camp.grown ? 'Once between matches' : top ? 'At its best' : null });
      }
      add('stock', page === 'ace' ? { x: 114, y: 228, w: 136, h: 38 } : { x: 6, y: 228, w: 136, h: 38 }, () => { C.newStock(camp); }, { label: 'New goods', cost: K.stock, tone: 'navy', size: 14, off: poor('stock') });
      add('go', MAIN, () => this.go(), { label: 'Kick off', sub: `against ${RIVAL[this.foes()].label}`, hot: true, main: true });
    }
    return L;
  },

  // ---- the picture ----
  lay(r, c, x, y, w, o = {}) { drawCard(r, c.sig ? { ...c, man: general(c.sig, 0) } : c, { x: x - w / 2, y: y - w * 0.7, w, h: w * 1.4 }, o); },
  draw(q, r) {
    const { ctx } = r, { camp, page } = this, S = this.spots(), F = S.find((s) => s.id === this.focus)?.id; room(r, 0.25);
    if (this.card) title(ctx, 'Which card goes out?', 320, N.gold);
    plate(ctx, 326, 5, this.card ? 148 : 104, 33, { l: 9, r: 0, fill: { h: [N.navy, '#c4182f', '#ff6a52'] }, brush: true }); coin(ctx, 352, 21.5, 8.5); txt(ctx, camp.coins, 365, 28, 19, { c: '#fff2c0', line: 3 });
    if (page === 'deck' || this.card) this.drawDeck(r, S, F); else if (page === 'cards') this.drawGoods(r, S, F); else this.drawAce(r, S, F);
    if (this.zoom) this.drawZoom(r);
    if (!this.show) keys(r, S, this.focus, this.t); else this.drawShow(r);
    const W = this.said, a = W ? this.t - W.at : 9; if (a > 1.7 || this.show) return;
    const k = reduced() ? 1 : clamp(a / 0.16), w = Math.max(230, W.text.length * 9.4); ctx.save(); ctx.globalAlpha = clamp((1.7 - a) / 0.3); ctx.translate(240 - (1 - k) * 40, 140); plate(ctx, -w / 2, -21, w, 42, { l: 10, r: 10, fill: W.good ? ['#35b26c', '#12663a'] : ['#ff7a5c', '#a3142a'], brush: true }); txt(ctx, W.text, 0, 7.5, 21, { align: 'center', italic: 1, line: 4, max: w - 24 }); ctx.restore();
  },
  arrow(ctx, x, y, s = 1) { ctx.beginPath(); for (const [u, v] of [[-8, -4], [0, -4], [0, -10], [10, 0], [0, 10], [0, 4], [-8, 4]]) ctx.lineTo(x + u * s, y + v * s); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = N.ink; ctx.lineWidth = 4 * s; ctx.stroke(); ctx.fillStyle = N.gold; ctx.fill(); },
  drawDeck(r, S, F) {
    const { ctx } = r, { camp } = this, A = S.filter((b) => b.cell), c = this.picked(), list = A.length ? A : this.cards().map((q, k, L) => ({ ...CELL(k, L.length), cell: q })), w = list.length > 21 ? 37.5 : 41.5; board(ctx, 1, 43, 321, 182, { fill: fade(N.navy, 0.72) });
    let mine = null; for (const b of list) { const q = b.cell; if (this.sel?.i === q.i && this.sel?.j === q.j) { mine = b; continue; } this.lay(r, q.c, b.x + b.w / 2, b.y + 30, w, { lit: F === b.id ? '#ffffff' : null, off: !!this.card && (q.i < 0 || !!C.whyNot(camp, q.i, this.card)) }); }
    if (mine) this.lay(r, c, mine.x + mine.w / 2, mine.y + 30, w + 5, { on: true }); // over its neighbours
    board(ctx, SIDE.x, SIDE.y, SIDE.w, this.card ? 168 : SIDE.h);
    if (this.card) {
      const why = this.sel && (this.sel.i < 0 ? 'A curse makes no room' : C.whyNot(camp, this.sel.i, this.card)); if (c) this.lay(r, c, 363, 103, 62, { off: !!why }); else { ctx.setLineDash([5, 4]); ctx.strokeStyle = fade('#ffffff', 0.5); ctx.lineWidth = 1.4; ctx.strokeRect(333, 61, 60, 84); ctx.setLineDash([]); txt(ctx, 'Tap a', 363, 101, 13, { align: 'center', c: N.dim }); txt(ctx, 'card', 363, 115, 13, { align: 'center', c: N.dim }); }
      this.lay(r, this.card, 441, 103, 62); this.arrow(ctx, 402, 103, 0.8); txt(ctx, why || `${cardName(this.card)} comes in`, 402, 166, 12.5, { align: 'center', c: why ? '#ff8d8f' : N.good, max: 138 }); lines(ctx, this.words(this.card), 10.4, 136).slice(0, 3).forEach((s, i) => txt(ctx, s, 334, 182 + i * 11, 10.4, { w: 500 })); return;
    }
    if (!c) {
      const T = tally(camp.deck), n = camp.deck.filter((q) => q.rare || q.sig).length; txt(ctx, 'Tap a card', 402, 64, 15, { align: 'center', italic: 1, line: 2.6, c: N.gold }); txt(ctx, `${n} of ${DECK} are special`, 402, 78, 11, { align: 'center', c: N.dim });
      [...TYPE_IDS, ...SUIT_IDS].forEach((t, i) => { const X = SIDE.x + 6 + (i % 4) * 35.5, Y = 84 + Math.floor(i / 4) * 33, s = SUITS[t], v = s ? T.suits[t] : T.type[t]; ctx.globalAlpha = v ? 1 : 0.35; if (s) suitIcon(r, t, X, Y + 8, 16); else typeBadge(r, t, X + 8, Y + 16, 8.6); txt(ctx, v, X + 19.5, Y + 20.6, 12.5); ctx.globalAlpha = 1; }); return;
    }
    if (isCurse(c)) { this.lay(r, c, 402, 102, 70); txt(ctx, `${cardName(c)}, a curse`, 402, 168, 13, { align: 'center', c: '#dcc4f2', italic: 1 }); lines(ctx, `${TYPES[c.type].text} It stays until you take it out.`, 10.4, 134).slice(0, 4).forEach((s, i) => txt(ctx, s, 334, 183 + i * 11, 10.4, { w: 500 })); return; }
    const up = C.better(c); if (up) { glow(ctx, 441, 97, 52, toneOf(c.type)[1], 0.75); this.lay(r, c, 363, 97, 60); this.lay(r, up, 441, 97, 62); this.arrow(ctx, 402, 97, 0.8); } else this.lay(r, c, 402, 97, 62);
    txt(ctx, cardName(up ?? c), 334, 156, 13.5, { c: N.gold, italic: 1, max: 136 }); lines(ctx, this.words(up ?? c), 10.2, 138).slice(0, 2).forEach((s, i) => txt(ctx, s, 334, 167.5 + i * 10.4, 10.2, { w: 500 }));
    for (const b of S) if (b.suit) { const own = c.suit === b.suit; plate(ctx, b.x, b.y, b.w - 1, b.h - 2, { l: 3, r: 3, fill: own ? '#ffffff' : ['#33457c', '#1a2650'], rim: (over(b) || F === b.id) && !b.off ? '#ffffff' : null }); ctx.globalAlpha = b.off && !own ? 0.4 : 1; drawIcon(r, SUITS[b.suit].icon, b.x + (own ? 7 : 2.5), b.y + 6, own ? 20 : 19); if (!own) { coin(ctx, b.x + 26, b.y + 12, 4); txt(ctx, b.cost, b.x + 26, b.y + 27, 10.5, { align: 'center', c: N.gold }); } ctx.globalAlpha = 1; }
  },
  words(c) { return c.sig ? `${general(c.sig, 0).short} plays it: ${OWN[c.sig].text}` : c.rare ? RARES[c.rare].text : TYPES[c.type].text; },
  drawZoom(r) {
    const { ctx } = r, c = this.picked(), up = C.better(c); shade(ctx, 0.92); cross(ctx);
    if (!up) { glow(ctx, 240, 128, 150, toneOf(c.type)[1], 0.6); this.lay(r, c, 240, 128, 146, { read: true, t: this.t }); return; }
    glow(ctx, 340, 124, 140, toneOf(c.type)[1], 0.7); txt(ctx, 'Now', 140, 24, 15, { align: 'center', italic: 1, line: 3, c: N.dim }); txt(ctx, 'Upgraded', 340, 24, 17, { align: 'center', italic: 1, line: 3, c: N.gold }); this.lay(r, c, 140, 126, 124, { read: true }); this.lay(r, up, 340, 126, 134, { read: true, t: this.t }); this.arrow(ctx, 237, 126, 2);
  },
  // the plain card turns over and comes back as a special one
  drawShow(r) {
    const { ctx } = r, a = this.t - this.show.at, k = reduced() ? 1 : clamp((a - 0.25) / 0.5), T = toneOf(this.show.to.type), done = k >= 1, w = reduced() ? 150 : lerp(112, 150, ease(a / 0.8)), b = { x: 240 - w / 2, y: 122 - w * 0.7, w, h: w * 1.4 }, man = (c) => () => drawCard(r, c, b, { read: done, t: a });
    shade(ctx, 0.9); if (k > 0.5) { glow(ctx, 240, 122, 190 * Math.min(1, pop(a - 0.5, 0.3)), T[1], 0.9); ctx.save(); ctx.translate(240, 122); ctx.rotate(reduced() ? 0 : a * 0.25); for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.fillStyle = fade(T[0], 0.16); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, -250); ctx.lineTo(14, -250); ctx.fill(); } ctx.restore(); }
    turning(r, k, b, man(this.show.from), man(this.show.to)); if (!this.show.lit && k > 0.5) { this.show.lit = true; fx.flash('#ffffff', 0.16); audio.play('smash'); }
    if (done) txt(ctx, `${cardName(this.show.to)}`, 240, 254, 24, { align: 'center', italic: 1, line: 5, c: N.gold });
  },
  drawGoods(r, S, F) {
    const { ctx } = r, { camp } = this; board(ctx, 358, 43, 116, 181, { fill: ['#3a1d66', N.navy] });
    for (const b of S) if (b.good) { const on = over(b) || F === b.id; glow(ctx, b.x + 52, 112, 82, toneOf(b.good.type)[1], on ? 0.75 : 0.45); this.lay(r, b.good, b.x + 52, 116, b.good.sig ? 84 : 92, { lit: on, off: b.off }); }
    if (!camp.sale.length) txt(ctx, 'Sold out', 180, 120, 24, { align: 'center', italic: 1, line: 4 }); if (!camp.own) txt(ctx, 'Sold', 416, 120, 20, { align: 'center', italic: 1, c: N.dim });
    txt(ctx, `His card: ${C.copies(camp)} of ${MAX_COPIES}`, 416, 55, 10.4, { align: 'center', c: '#e9c8ff' }); txt(ctx, 'It takes the place of another', 150, 244, 10.5, { c: N.dim, line: 2, max: 170 }); txt(ctx, `card: a deck has ${DECK}.`, 150, 256, 10.5, { c: N.dim, line: 2 });
  },
  drawAce(r, S, F) {
    const { ctx } = r, { camp } = this, m = general(camp.ace, 0), full = C.full(camp); board(ctx, 6, 44, 168, 40); mug(r, m, 10, 47, 34); txt(ctx, m.short, 50, 61, 15, { italic: 1, line: 3, max: 118 }); for (let i = 0; i < C.MAX_HP; i++) heart(ctx, 57 + i * 15, 73, 5.8, i < camp.hp ? '#ff4354' : '#2a3350', i < camp.hp ? '#ffffff' : null);
    for (let i = 0; i < MAX_SKILLS; i++) {
      const b = SLOT(i), s = camp.skills[i], gone = this.forget === i; plate(ctx, b.x, b.y, b.w, b.h - 2, { l: 3, r: 3, fill: gone ? ['#ff7a5c', '#a3142a'] : s ? ['#26356a', N.navy] : fade(N.ink, 0.5), rim: s && (this.read === s || over(b) || F === `s${i}`) ? '#ffffff' : null });
      if (!s) { txt(ctx, 'Free', b.x + 36, b.y + 20, 12, { c: N.dim }); ctx.setLineDash([3, 2]); hexa(ctx, b.x + 18, b.y + 16, 11); ctx.strokeStyle = fade('#ffffff', 0.4); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); continue; }
      hexa(ctx, b.x + 18, b.y + 16, 13); ctx.fillStyle = '#9a4bea'; ctx.fill(); drawIcon(r, SKILLS[s].icon, b.x + 9, b.y + 7, 18); txt(ctx, SKILLS[s].name, b.x + 36, b.y + 15, 13, { italic: 1, line: 2.2, max: 124 }); txt(ctx, gone ? 'He forgets this one' : i ? WHEN[SKILLS[s].when] : 'His own, it stays', b.x + 36, b.y + 26, 9.8, { c: gone ? '#ffe3a0' : N.dim });
    }
    camp.books.forEach((s, i) => { const b = BOOK(i), K = SKILLS[s]; board(ctx, b.x, b.y, b.w, b.h); glow(ctx, b.x + 22, b.y + 26, 24, '#b46bff', 0.6); drawIcon(r, K.icon, b.x + 7, b.y + 11, 30); txt(ctx, K.name, b.x + 44, b.y + 15, 14, { italic: 1, line: 2.6, c: '#e9c8ff', max: 90 }); txt(ctx, WHEN[K.when], b.x + 208, b.y + 14, 9.8, { align: 'right', c: N.dim }); lines(ctx, K.text, 10, 164).slice(0, 3).forEach((l, k) => txt(ctx, l, b.x + 44, b.y + 26.5 + k * 10, 10, { w: 500 })); });
    if (!camp.books.length) txt(ctx, 'Sold out', 328, 120, 24, { align: 'center', italic: 1, line: 4 });
    const s = this.read; txt(ctx, s ? `${SKILLS[s].name}: ${SKILLS[s].text}` : full ? 'He is full: tap the skill he forgets, then Learn' : 'Tap a skill to read it', 240, 223.5, 10.6, { align: 'center', line: 2.4, c: s ? N.text : N.dim, max: 466 });
  },
});
