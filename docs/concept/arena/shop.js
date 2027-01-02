// Arena demo: the shop in the look of the match. Coins, goods, prices and what may be done with a card are the game's own (engine/cardmode/run.js).
// Three pages: Shop (special cards, a skill, the goal), Deck (all 40, improve one), Players (who they are, sign another). Everything to press is 34 units or more.
import { audio } from '../../../src/audio.js';
import * as R from '../../../src/engine/cardmode/run.js';
import { homeSide } from '../../../src/engine/cardmode/rivals.js';
import { SKILLS, SUITS, SUIT_IDS, TYPES, OWN, RARES, cardName, goldOf } from '../../../src/data/cardmode.js';
import { general } from '../../../src/ui/cardmode/people.js';
import { sorted, SORTS } from '../../../src/ui/cardmode/deck.js';
import { drawIcon } from '../../../src/ui/icons.js';
import { drawCard, picture, typeBadge } from './cards.js';
import { img } from './art.js';
import { N, toneOf, clamp, ease, fade, txt, lines, plate, key, coin, heart, hexa, glow, view } from './look.js';

const over = (p, b) => !!p && p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h;
const named = (c) => (c.sig ? { ...c, man: general(c.sig, 0) } : c);
const CELL = (k) => ({ x: 4 + (k % 8) * 39.6, y: 46 + Math.floor(k / 8) * 44, w: 39.6, h: 44 }), SEAT = (i) => ({ x: 6 + i * 63, y: 48, w: 60, h: 172 }), SIDE = { x: 328, y: 47, w: 148 };
const TABS = [['shop', 'Shop'], ['deck', 'Deck'], ['team', 'Players']];

export class Shop {
  // play(home) = on to the match with this side
  constructor(run, play) { Object.assign(this, { run, play, t: 0, page: 'shop', sel: null, seat: null, buy: null, look: null, hire: null, sort: 'type', said: null, point: null, since: 0 }); }
  say(text, good = false) { this.said = { text, good, at: this.t }; audio.play(good ? 'coin' : 'error'); }
  to(page, o = {}) { Object.assign(this, { page, sel: null, seat: null, look: null, hire: null, since: this.t }, o); }
  get teach() { return this.run.todo[0]?.kind === 'skill' ? this.run.todo[0].skills[0] : null; }
  // your side as the rules want it, with faces
  home() { const { run } = this, men = run.seats.map((s) => ({ ...general(s.skill, 0), skills: [s.skill, ...s.learned] })), h = homeSide(run); return { ...h, name: 'Rogue Strikers', men, deck: h.deck.map((c) => (c.sig ? { ...c, man: men.find((m) => m.skill === c.sig) ?? general(c.sig, 0) } : c)) }; }
  cards() { return sorted(this.run.seats.flatMap((s, i) => s.cards.map((c, j) => ({ c, i, j }))), this.sort, (q) => q.c); }
  picked() { return this.sel && this.run.seats[this.sel[0]].cards[this.sel[1]]; }

  // ---- what can be pressed: { x, y, w, h, act }, those with a label are keys ----
  spots() {
    const { run, page } = this, L = [], add = (b, act, o = {}) => L.push({ ...b, act, ...o }), cost = R.COST, poor = (n) => run.coins < n, box = (y, h = 36, x = SIDE.x + 4, w = SIDE.w - 8) => ({ x, y, w, h });
    if (this.look) { // a card of the shop, large
      add({ x: 438, y: 6, w: 38, h: 36 }, () => { this.look = null; }, { close: true });
      add({ x: 306, y: 178, w: 150, h: 42 }, () => { const c = this.look; if (poor(cost.rare)) { this.say('Not enough coins'); return; } this.to('deck', { buy: c }); }, { label: 'Buy', cost: cost.rare, off: poor(cost.rare) }); return L;
    }
    if (this.teach) {
      run.seats.forEach((_, i) => add(SEAT(i), () => { this.seat = i; }, { seat: i })); const s = this.teach; if (this.seat === null) return L;
      const no = R.cannotLearn(run, this.seat, s), learn = (f) => () => { if (!R.learn(run, this.seat, s, f)) return; R.done(run); this.say(`${general(run.seats[this.seat].skill, 0).short} has learnt it`, true); this.to('team', { seat: this.seat }); };
      if (!no && R.full(run, this.seat)) run.seats[this.seat].learned.forEach((k, j) => add(box(178 + j * 42), learn(j), { label: `Forget ${SKILLS[k].name}`, tone: 'navy' })); else add(box(222, 40), learn(null), { label: 'Teach him', off: !!no });
      return L;
    }
    if (!this.buy) TABS.forEach(([id, label], i) => add({ x: 6 + i * 84, y: 4, w: 80, h: 36 }, () => this.to(id), { label, tone: page === id ? 'red' : 'navy', size: 16 }));
    if (page === 'shop') {
      run.sale.forEach((c, i) => { const x = 10 + i * 98; add({ x, y: 48, w: 88, h: 124 }, () => { this.look = c; audio.play('ok'); }, { good: c }); add({ x: x + 2, y: 177, w: 84, h: 36 }, () => { this.look = c; audio.play('ok'); }, { label: 'Buy', cost: cost.rare, off: poor(cost.rare) }); });
      add({ x: 10, y: 222, w: 136, h: 40 }, () => { if (R.newStock(run)) this.say('Fresh goods', true); else this.say('Not enough coins'); }, { label: 'New goods', cost: cost.stock, tone: 'navy', off: poor(cost.stock) });
      const best = run.hp >= R.MAX_HP; add({ x: 152, y: 222, w: 150, h: 40 }, () => { if (R.thicken(run)) this.say('Your goal is stronger', true); else this.say(best ? 'At its best' : run.grown ? 'Once a stage' : 'Not enough coins'); }, { label: best ? 'Goal at its best' : run.grown ? 'Next stage' : 'Goal +1 HP', cost: best || run.grown ? 0 : cost.hp, tone: 'navy', off: best || run.grown || poor(cost.hp) });
      if (run.book) add({ x: 316, y: 175, w: 152, h: 38 }, () => { if (R.buyBook(run)) { this.to('team'); this.say('Who learns it?', true); } else this.say('Not enough coins'); }, { label: 'Teach', cost: cost.skill, off: poor(cost.skill) });
    }
    if (page === 'deck') {
      this.cards().forEach(({ i, j }, k) => add(CELL(k), () => { this.sel = this.sel?.[0] === i && this.sel[1] === j ? null : [i, j]; audio.play('move'); }, { cell: [i, j] }));
      const c = this.picked();
      if (this.buy) {
        const why = this.sel && R.whyNot(run, ...this.sel, this.buy); if (this.sel) add(box(180, 38), () => { if (why) { this.say(why); return; } if (!R.pay(run, 'rare')) { this.say('Not enough coins'); return; } R.swap(run, ...this.sel, this.buy); run.sale = run.sale.filter((q) => q !== this.buy); this.buy = null; this.to('shop'); this.say('In your deck', true); }, { label: 'Swap', cost: cost.rare, hot: !why, off: !!why });
        add(box(224, 38), () => { this.buy = null; this.to('shop'); }, { label: 'Back', tone: 'navy' }); return L;
      }
      if (c) {
        SUIT_IDS.forEach((s, n) => add({ x: 405 + (n % 2) * 36, y: 64 + Math.floor(n / 2) * 37, w: 35, h: 35 }, () => { if (R.dye(run, ...this.sel, s)) this.say(`Now ${SUITS[s].name}`, true); else this.say('Not enough coins'); }, { suit: s, off: c.suit === s || poor(cost.suit) }));
        if (!c.sig && !c.rare) add(box(182, 38), () => { if (R.gild(run, ...this.sel)) this.say(`${cardName(this.picked())}!`, true); else this.say('Not enough coins'); }, { label: 'Make special', cost: cost.gold, off: poor(cost.gold) });
      } else Object.keys(SORTS).forEach((by, n) => add({ x: 330 + n * 49, y: 182, w: 47, h: 36 }, () => { this.sort = by; audio.play('move'); }, { label: SORTS[by], tone: this.sort === by ? 'red' : 'navy', size: 11.5 }));
    }
    if (page === 'team') {
      run.seats.forEach((_, i) => add(SEAT(i), () => { this.seat = this.seat === i ? null : i; this.hire = null; audio.play('move'); }, { seat: i }));
      if (this.seat !== null && this.hire === null && R.candidates(run, this.seat).length) add(box(182, 38), () => { this.hire = false; audio.play('ok'); }, { label: 'Sign another', tone: 'navy' });
      if (this.hire === false) { R.candidates(run, this.seat).forEach((s, n) => add(box(66 + n * 38, 36), () => { this.hire = s; audio.play('ok'); }, { man: s })); add(box(184, 36), () => { this.hire = null; }, { label: 'Back', tone: 'navy' }); }
      if (this.hire) { add(box(184, 36, SIDE.x + 4, 92), () => { if (R.sign(run, this.seat, this.hire)) { this.say('Signed', true); this.hire = null; } else this.say('Not enough coins'); }, { label: 'Sign', cost: cost.sign, off: poor(cost.sign) }); add(box(184, 36, SIDE.x + 100, 44), () => { this.hire = false; }, { label: 'Back', tone: 'navy', size: 12 }); }
    }
    add({ x: 356, y: 226, w: 118, h: 40 }, () => this.play(this.home()), { label: 'Kick off', hot: true, main: true });
    return L;
  }
  // ---- input, the same as in the match ----
  down(p) { this.point = p; }
  drag(p) { this.point = p; }
  up_(p) { this.point = p; const s = this.spots().findLast((b) => over(p, b)); if (s) { if (s.label) audio.play('ok'); s.act(); } else if (this.look) this.look = null; if (p.touch) this.point = null; }
  key(k) { if (k === 'Escape') { if (this.look) this.look = null; else this.sel = this.seat = this.hire = null; } const i = TABS.findIndex((q) => q[0] === this.page); if (!this.buy && !this.teach && !this.look && (k === 'ArrowLeft' || k === 'ArrowRight')) this.to(TABS[(i + (k === 'ArrowLeft' ? 2 : 1)) % 3][0]); if (k === 'Enter') this.spots().find((s) => s.main)?.act(); }
  update(dt) { this.t += dt; }

  // ---- the picture ----
  draw(r) {
    const { ctx } = r, { run, t } = this, S = this.spots(), bg = img('room'), hot = (b) => over(this.point, b);
    ctx.fillStyle = '#0e1426'; ctx.fillRect(view.x0, 0, view.w, 270); if (bg) { ctx.imageSmoothingEnabled = true; ctx.drawImage(bg, -90, 0, 660, 270); }
    const g = ctx.createLinearGradient(0, 0, 0, 60); g.addColorStop(0, fade(N.ink, 0.8)); g.addColorStop(1, fade(N.ink, 0)); ctx.fillStyle = g; ctx.fillRect(view.x0, 0, view.w, 60);
    // what you have
    plate(ctx, 346, 5, 128, 33, { l: 9, r: 0, fill: { h: ['#141f42', '#c4182f', '#ff6a52'] }, brush: true }); for (let i = 0; i < run.hp; i++) heart(ctx, 364 + i * 12.5, 21.5, 5.8, '#ff4354', '#ffffff'); coin(ctx, 444, 21.5, 7.5); txt(ctx, run.coins, 454, 27.5, 17, { c: '#fff2c0', line: 3 });
    if (this.teach || this.buy) txt(ctx, this.teach ? `Who learns ${SKILLS[this.teach].name}?` : 'Which card goes out?', 10, 30, 20, { italic: 1, line: 4, c: N.gold, max: 322 });
    if (this.teach || this.page === 'team') this.drawTeam(r, S, hot); else if (this.page === 'deck') this.drawDeck(r, S, hot); else this.drawGoods(r, S, hot);
    for (const b of S) if (b.label && !this.look) key(ctx, b, hot(b), t);
    if (this.look) this.drawLook(r, S, hot);
    if (this.said && t - this.said.at < 1.6) { const a = t - this.said.at, o = clamp((1.6 - a) / 0.3); ctx.save(); ctx.globalAlpha = o; ctx.translate(240 - (1 - ease(a / 0.18)) * 40, 140); plate(ctx, -110, -21, 220, 42, { l: 10, r: 10, fill: this.said.good ? ['#35b26c', '#12663a'] : ['#ff7a5c', '#a3142a'], brush: true }); txt(ctx, this.said.text, 0, 7.5, 21, { align: 'center', italic: 1, line: 4, max: 196 }); ctx.restore(); }
  }
  put(r, c, x, y, w, o = {}) { const { ctx } = r; ctx.save(); ctx.translate(x, y); drawCard(r, named(c), w, { t: this.t, ...o }); ctx.restore(); }
  drawGoods(r, S, hot) {
    const { ctx } = r, { run } = this;
    if (!run.sale.length) { plate(ctx, 20, 80, 270, 60, { fill: fade(N.navy, 0.85) }); txt(ctx, 'Sold out', 155, 118, 24, { align: 'center', italic: 1, line: 4 }); }
    for (const b of S) if (b.good) { const on = hot(b); glow(ctx, b.x + 44, 112, 78, toneOf(RARES[b.good.rare].type)[1], on ? 0.75 : 0.45); this.put(r, b.good, b.x + 44, 110 - (on ? 4 : 0) + Math.sin(this.t * 1.6 + b.x) * 1.2, 86); }
    plate(ctx, 312, 48, 160, 168, { l: 0, r: 0, fill: ['#1d2a58', '#0e1630'] }); const s = run.book;
    if (!s) { txt(ctx, 'Skill sold', 392, 130, 17, { align: 'center', italic: 1, c: N.dim }); return; }
    glow(ctx, 340, 76, 36, '#b46bff', 0.7); drawIcon(r, SKILLS[s].icon, 322, 58, 36); txt(ctx, 'Skill', 364, 69, 10, { c: '#d9b8ff' }); lines(ctx, SKILLS[s].name, 16, 100, 700).slice(0, 2).forEach((q, i) => txt(ctx, q, 364, 85 + i * 15, 16, { italic: 1, line: 3 })); lines(ctx, SKILLS[s].text, 11, 142).slice(0, 5).forEach((q, i) => txt(ctx, q, 321, 118 + i * 12, 11, { w: 500 }));
  }
  drawLook(r, S, hot) {
    const { ctx } = r, c = this.look, T = toneOf(c.type); ctx.fillStyle = fade(N.ink, 0.93); ctx.fillRect(view.x0, 0, view.w, 270); glow(ctx, 160, 138, 150, T[1], 0.6); this.put(r, c, 160, 136, 156);
    txt(ctx, cardName(c), 270, 74, 31, { italic: 1, line: 6, max: 160 }); typeBadge(r, c.type, 282, 96, 10); txt(ctx, TYPES[c.type].name, 298, 101, 15, { c: T[0] });
    lines(ctx, `${RARES[c.rare].text} ${TYPES[c.type].text}`, 12, 196).slice(0, 5).forEach((q, i) => txt(ctx, q, 270, 120 + i * 13, 12, { w: 500 }));
    for (const b of S) if (b.label) key(ctx, b, hot(b), this.t); else { plate(ctx, b.x, b.y, b.w, b.h, { l: 6, r: 6, fill: ['#2c3c70', '#141f42'], rim: hot(b) ? '#ffffff' : null }); cross(ctx, b); }
  }
  drawDeck(r, S, hot) {
    const { ctx } = r, { run } = this, A = this.cards(), B = S.filter((b) => b.cell);
    plate(ctx, 1, 43, 321, 223, { l: 0, r: 0, fill: fade(N.navy, 0.72) });
    A.forEach(({ c, i, j }, k) => { const b = B[k], on = this.sel?.[0] === i && this.sel[1] === j; this.put(r, c, b.x + b.w / 2, b.y + 22 - (hot(b) && !on ? 1.5 : 0), on ? 34 : 30, { lit: on ? '#ffffff' : null, dim: !!this.buy && !!R.whyNot(run, i, j, this.buy) }); });
    const k = B.findIndex((b) => this.sel && b.cell[0] === this.sel[0] && b.cell[1] === this.sel[1]); if (k >= 0) this.put(r, this.picked(), B[k].x + B[k].w / 2, B[k].y + 22, 36, { lit: '#ffffff' }); // the chosen one lies over its neighbours
    plate(ctx, SIDE.x, SIDE.y, SIDE.w, 131, { l: 0, r: 0, fill: ['#1d2a58', '#0e1630'] }); const c = this.picked();
    if (this.buy) { this.put(r, this.buy, 438, 112, 70); if (c) { this.put(r, c, 366, 112, 70, { dim: !!R.whyNot(run, ...this.sel, this.buy) }); } else { ctx.setLineDash([5, 4]); ctx.strokeStyle = fade('#ffffff', 0.5); ctx.lineWidth = 1.4; ctx.strokeRect(333, 65, 66, 94); ctx.setLineDash([]); txt(ctx, 'Tap a', 366, 108, 13, { align: 'center', c: N.dim }); txt(ctx, 'card', 366, 122, 13, { align: 'center', c: N.dim }); } ctx.beginPath(); for (const [u, v] of [[394, 103], [408, 112], [394, 121]]) ctx.lineTo(u, v); ctx.closePath(); ctx.strokeStyle = N.ink; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = N.gold; ctx.fill(); return; }
    if (c) {
      this.put(r, c, 366, 105, 70); txt(ctx, 'Suit', 406, 59, 11, { c: N.dim }); coin(ctx, 451, 55.5, 5); txt(ctx, R.COST.suit, 459, 59.5, 11, { c: N.gold });
      for (const b of S) if (b.suit) { const mine = c.suit === b.suit; plate(ctx, b.x, b.y, b.w - 2, b.h - 2, { l: 3, r: 3, fill: mine ? '#ffffff' : ['#33457c', '#1a2650'], rim: hot(b) && !b.off ? '#ffffff' : null }); ctx.globalAlpha = b.off && !mine ? 0.4 : 1; drawIcon(r, SUITS[b.suit].icon, b.x + 6, b.y + 5, 22); ctx.globalAlpha = 1; }
      const s = c.sig ? `${general(c.sig, 0).short} plays it: ${OWN[c.sig].text}` : c.rare ? RARES[c.rare].text : `As special: ${RARES[goldOf(c.type)].name}. ${RARES[goldOf(c.type)].text}`; lines(ctx, s, 9.6, 138).slice(0, 2).forEach((q, i) => txt(ctx, q, 333, 163.5 + i * 10, 9.6, { w: 500 })); return;
    }
    const n = {}; for (const q of A) n[q.c.type] = (n[q.c.type] ?? 0) + 1; txt(ctx, `${A.length} cards`, 336, 63, 14, { italic: 1 });
    Object.keys(TYPES).filter((q) => TYPES[q].kind !== 'curse').forEach((q, i) => { const x = 345 + (i % 4) * 35, y = 84 + Math.floor(i / 4) * 34; ctx.globalAlpha = n[q] ? 1 : 0.35; typeBadge(r, q, x, y, 9.5); txt(ctx, n[q] ?? 0, x + 11, y + 5, 13); ctx.globalAlpha = 1; });
  }
  drawTeam(r, S, hot) {
    const { ctx } = r, { run } = this, now = this.teach, L = run.seats.map((s, i) => (this.hire && i === this.seat ? R.seatWith(run, i, this.hire) : s));
    L.forEach((s, i) => {
      const b = S.find((q) => q.seat === i), m = general(s.skill, 0), on = this.seat === i, no = now && R.cannotLearn(run, i, now), y = b.y - (on ? 4 : 0); ctx.save(); ctx.globalAlpha = no ? 0.45 : 1;
      plate(ctx, b.x, y, b.w, b.h, { l: 5, r: 5, fill: on ? ['#ff7a5c', '#a3142a'] : ['#26356a', '#0e1630'], rim: on || hot(b) ? '#ffffff' : null }); ctx.save(); ctx.beginPath(); for (const [u, v] of [[8, 5], [56, 5], [52, 92], [4, 92]]) ctx.lineTo(b.x + u, y + v); ctx.closePath(); ctx.save(); ctx.clip(); ctx.translate(b.x + 4, y + 5); picture(r, m, 'hero', 0, 0, 52, 87); ctx.restore(); ctx.strokeStyle = N.ink; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
      txt(ctx, m.short, b.x + 30, y + 107, 13, { align: 'center', italic: 1, line: 3, max: 52 }); txt(ctx, { GK: 'Keeper', DF: 'Defender', MF: 'Midfield', FW: 'Forward' }[m.pos], b.x + 29, y + 119, 9.6, { align: 'center', c: on ? '#ffe3a0' : N.dim });
      [s.skill, ...s.learned].forEach((k, j) => { const X = b.x + [29, 16, 42][j], Y = y + [135, 155, 155][j]; hexa(ctx, X, Y, 11); ctx.fillStyle = '#9a4bea'; ctx.fill(); ctx.strokeStyle = N.ink; ctx.lineWidth = 2; ctx.stroke(); drawIcon(r, SKILLS[k].icon, X - 7.5, Y - 7.5, 15); }); for (let j = s.learned.length + 1; j < 3; j++) { hexa(ctx, b.x + [29, 16, 42][j], y + 155, 10); ctx.setLineDash([3, 2]); ctx.strokeStyle = fade('#ffffff', 0.4); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); } ctx.restore();
    });
    const H = now ? 168 : this.hire === false ? 15 : 131; plate(ctx, SIDE.x, SIDE.y, SIDE.w, H, { l: 0, r: 0, fill: ['#1d2a58', '#0e1630'] });
    const skill = (k, y, n = 3) => { drawIcon(r, SKILLS[k].icon, 333, y, 18); txt(ctx, SKILLS[k].name, 355, y + 12.5, 13, { italic: 1, line: 2, c: '#e9c8ff', max: 116 }); const T = lines(ctx, SKILLS[k].text, 9.6, 138).slice(0, n); T.forEach((q, i) => txt(ctx, q, 333, y + 28 + i * 10, 9.6, { w: 500 })); return y + 31 + T.length * 10; };
    if (now) { const y = skill(now, 54, 5), no = this.seat !== null && R.cannotLearn(run, this.seat, now); txt(ctx, this.seat === null ? 'Tap a player' : no || (R.full(run, this.seat) ? 'He has no free place' : 'He has a free place'), 333, Math.max(y + 12, 130), 12, { c: no ? '#ff8d8f' : N.good, max: 138 }); return; }
    if (this.hire === false) { txt(ctx, 'Who comes instead?', 334, 58, 11, { c: N.gold }); for (const b of S) if (b.man) { const m = general(b.man, 0); plate(ctx, b.x, b.y, b.w, b.h, { l: 4, r: 4, fill: ['#2c3c70', '#141f42'], rim: hot(b) ? '#ffffff' : null }); ctx.save(); ctx.translate(b.x + 6, b.y + 3); picture(r, m, 'hero', 0, 0, 30, 30); ctx.restore(); txt(ctx, m.short, b.x + 42, b.y + 15, 13, { italic: 1, max: 92 }); txt(ctx, SKILLS[b.man].name, b.x + 42, b.y + 28, 10, { c: '#e9c8ff', max: 92 }); } return; }
    if (this.seat === null) { lines(ctx, 'Tap a player to see what he can do and who could take his place.', 12, 134).forEach((q, i) => txt(ctx, q, 335, 74 + i * 14, 12, { c: N.dim, w: 500 })); return; }
    const who = L[this.seat], A = [who.skill, ...who.learned]; let y = 52; for (const k of A) y = skill(k, y, A.length > 2 ? 1 : A.length > 1 ? 3 : 5) + 3;
  }
}
function cross(ctx, b) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); for (const e of [1, -1]) { ctx.moveTo(b.x + b.w / 2 - 6, b.y + b.h / 2 - 6 * e); ctx.lineTo(b.x + b.w / 2 + 6, b.y + b.h / 2 + 6 * e); } ctx.stroke(); }
