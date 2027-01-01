// Card mode: the picture of the match. Pitch in the middle, five players at each side, table and hands below. Part of table.js.
import { C, COAL, WHITE, UI, LINE, OPP, accent, slab } from '../theme.js';
import { panel, button, display, page, popup, veil, sideTone } from '../chrome.js';
import { posTag } from '../cards.js';
import { football } from '../common.js';
import { enter, pointer, reduced } from '../motion.js';
import { guards, out } from '../../engine/cardmode/rules.js';
import { SKILLS, TYPES, cardName, suitTag, extra } from '../../data/cardmode.js';
import { WHEN } from '../../data/cardskills.js';
import { BOSS_SKILLS } from '../../data/cardbosses.js';
import { drawIcon } from '../icons.js';
import { BOX } from './stage.js';
import { drawCard, cardBack, turning, heart, mug, whoIs } from './art.js';
import { keep, ahead } from './kept.js';
import { drawRules } from './help.js';
import { PILES } from './flights.js';
import { DONE, GOAL, GO_ON, TOPS } from './table_input.js';
import { skillsOf } from '../../engine/cardmode/skills.js';

const HAND_X = 46;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const PHASES = [['start', 'Start'], ['judge', 'Judgement'], ['draw', 'Draw'], ['play', 'Play'], ['end', 'Pass on']];

export const tableDraw = {
  draw(g, r) {
    page(r);
    const q = this.mine, M = this.M, rings = [];
    // your cards as they lie in the hand, all cards as they lie on the table, then the ten players: painted before they are needed
    const lay = (T, w, h) => [...T.hand, ...T.draw].map((c) => () => drawCard(r, c, { x: 0, y: 0, w, h }));
    this.soon ??= [...M.teams.flatMap((T) => lay(T, 29, 38)), ...lay(M.teams[0], 44, 58).reverse()];
    if (!this.stage.jobs.length && !this.air.length && !this.show && !this.cut && this.clock - Math.max(0, ...this.born.values()) > 0.4) { ahead(r, this.soon); this.stage.warm(r); } // only while nothing moves: nobody sees a late picture then
    this.topBox = this.top === null ? null : this.extras()[this.top];
    if (this.win === null && M.car) { rings.push([M.car, '#ffffff', true]); for (const m of guards(M)) rings.push([m, '#ff6a5a', false]); }
    if (q?.ask === 'next') for (const m of q.men) rings.push([m, '#8dffb4', true]);
    if (this.scene) { this.drawScene(r); return; }
    const lit = this.flares(); this.stage.draw(r, { rings, flares: lit });
    r.outline(BOX.x, BOX.y, BOX.w, BOX.h, COAL, 1);
    this.drawTop(r); const seats = this.seats(), hot = (s) => this.glowOf(s.man) > 0; for (const s of seats) if (!hot(s)) this.drawSeat(r, s);
    this.drawTabs(r, seats); this.drawText(r); this.drawPiles(r); this.drawShow(r); this.drawTable(r); this.drawZones(r); this.drawHand(r);
    if (q) this.drawLaid(r);
    this.drawKick(r); this.drawHex(r); this.drawAir(r); this.drawCut(r);
    for (const s of seats) if (hot(s)) this.liftSeat(r, s, () => this.drawSeat(r, s));
    this.drawHeld(r); if (this.about) this.drawAbout(r, this.about);
    if (this.win !== null) this.drawOver(r);
    if (this.view) this.drawView(r);
    if (this.pop) { veil(r, 1); popup(r, 12, 8, 456, 254, enter(this.t - this.pop.t, 0.18), () => drawRules(r, this.pop.page, 3)); }
  },
  drawTop(r) {
    const { M } = this;
    M.teams.forEach((T, s) => {
      const x = s === 0 ? 3 : 236, w = s ? 131 : 150, gap = T.max > 4 ? 8 : 10.4, hit = clamp01(1 - (this.t - this.hurt[s]) / 0.7);
      panel(r, x, 2, w, 15, { tone: WHITE, edge: COAL, cut: 6, shadow: 1.2 }); slab(r, x + 2.6, 2.5, 4, 14, s === 0 ? accent() : OPP, { l: 3, rt: 3 });
      r.text(s === 0 ? 'Your goal' : T.name, x + 11, 5.6, { bold: true, size: 8.4, max: 62 });
      for (let i = 0; i < T.max; i++) heart(r.ctx, x + 80 + i * gap + (i === this.hp[s] ? Math.sin(hit * 30) * 2 * hit : 0), 9, (T.max > 4 ? 3.8 : 4.4) * (i >= this.hp[s] && hit > 0 ? 1 + hit * 0.5 : 1), i < this.hp[s] ? UI.main : '#d8d6ce', i < this.hp[s] ? COAL : '#a9a69c');
    });
    panel(r, 157, 2, 75, 15, { tone: M.side === 0 ? sideTone(true) : sideTone(false), edge: null, cut: 6, shadow: 0 });
    r.text(M.side === 0 ? 'Your ball' : 'Their ball', 164, 5.6, { c: WHITE, bold: true, size: 8 });
    for (let i = 0, n = Math.max(M.turns, M.turn), x0 = n > 3 ? 203 : 206, gap = n > 3 ? 6.6 : 8; i < n; i++) { r.circle(x0 + i * gap, 9.6, 2.8, WHITE, false); if (i < M.turn) r.circle(x0 + i * gap, 9.6, 2.2, WHITE); }
    for (const b of TOPS) button(r, b, { speed: `x${this.speed}`, rules: 'Rules', exit: 'Exit', wait: `Stops: ${this.wait4}` }[b.id], { size: 7, on: (b.id === 'speed' && this.speed > 1) || (b.id === 'wait' && this.wait4 !== 'off'), focus: this.topBox?.id === b.id, name: `top ${b.id}` });
  },
  drawSeat(r, { man: m, x, y, w, h }) {
    const on = this.M.car === m, glow = this.glowOf(m), stunned = out(this.M, m), down = stunned || this.M.beaten.has(m), ask = ['next', 'target'].includes(this.mine?.ask) && this.mine.men.includes(m), sees = this.info === m || this.topBox?.id === m;
    const own = m.side === 0 && this.M.teams[0].hand.some((c) => c.sig === m.skill), has = !stunned && m.skills.length > 1, S = { on, glows: glow > 0, stunned, ask, sees, own, has };
    r.ctx.save(); if (down && !glow) r.ctx.globalAlpha = 0.45;
    keep(r, `seat ${whoIs(m)} ${m.short} ${m.pos} ${m.skills} ${Object.values(S)} ${!!m.off} ${!!m.tired}`, { x, y, w, h }, 2, (q, b) => paintSeat(q, m, b, S));
    r.ctx.restore();
  },
  // all he can do, over the pitch; for the team of a boss also what the boss has for all of them
  drawAbout(r, m) {
    const T = this.M.teams[m.side], now = skillsOf(m), L = [...new Set([...m.skills, m.lent, m.copy])].filter(Boolean), B = T.rules.map((id) => BOSS_SKILLS[id]), step = B.length ? 25 : 29, S = L.map((s) => !!this.stateOf(m, s)), SB = T.rules.map((s) => !!this.stateOf(T.captain, s)), tall = (A, n = A.length) => A.slice(0, n).filter(Boolean).length * 8; // a line more for each skill that looks back
    const w = 256, h = 26 + L.length * step + tall(S) + (B.length ? 12 + B.length * 20 + tall(SB) : 0), x = m.side === 0 ? BOX.x + 4 : BOX.x + BOX.w - w - 5, y = 21;
    panel(r, x, y, w, h, { tone: WHITE, edge: COAL, cut: 7, shadow: 3, drop: m.side === 0 ? UI.main : '#416f9f' });
    mug(r, m, x + 8, y + 5, 16, m.side === 1); r.text(m.short, x + 29, y + 7, { bold: true, size: 10.4, max: 150 }); posTag(r, m.pos, x + w - 26, y + 8, { w: 16, h: 8.6 });
    L.forEach((s, i) => {
      const k = SKILLS[s], Y = y + 24 + i * step + tall(S, i), W = r.wrap(k.text, 66).slice(0, 2), off = !now.includes(s), own = m.skills.includes(s);
      r.ctx.save(); if (off) r.ctx.globalAlpha *= 0.45;
      drawIcon(r, k.icon, x + 8, Y + 1, 19); r.text(k.name, x + 33, Y, { bold: true, size: 8.8, c: m.side === 0 ? C.red : C.blue }); r.text(off ? 'Switched off' : own ? WHEN[k.when] : 'Copied', x + w - 9, Y + 1, { size: 7, c: C.dim, align: 'right' });
      W.forEach((t, n) => r.text(t, x + 33, Y + 9.6 + n * 7.4, { size: 7, c: C.text, max: w - 40 })); this.stateLine(r, m, s, x + 33, Y + 9.6 + W.length * 7.4, w - 40); r.ctx.restore();
    });
    if (!B.length) return;
    const Y = y + 24 + L.length * step + tall(S); r.rect(x + 8, Y - 1.5, w - 18, 0.8, LINE); r.text(`The whole team of ${T.name}`, x + 8, Y + 1, { bold: true, size: 7.8, c: C.dim });
    B.forEach((b, i) => { const q = Y + 12 + i * 20 + tall(SB, i), W = r.wrap(b.text, 86).slice(0, 2); drawIcon(r, b.icon, x + 8, q, 16); r.text(b.name, x + 33, q - 1, { bold: true, size: 7.6 }); W.forEach((t, n) => r.text(t, x + 33, q + 6.6 + n * 6.4, { size: 6.8, c: C.text, max: w - 40 })); this.stateLine(r, T.captain, T.rules[i], x + 33, q + 6.6 + W.length * 6.6, w - 40); });
  },
  drawText(r) {
    const y0 = 150, m = this.info ?? (typeof this.topBox?.id === 'object' ? this.topBox.id : null), y = 163;
    PHASES.forEach(([id, label], i) => { const on = this.phase === id, w = 66, x = 68 + i * 69.4; slab(r, x + 3, y0 + 1.6, w, 9, on ? (this.M.side === 0 ? UI.main : '#416f9f') : UI.deep, { l: 3, rt: 3 }); r.text(label, x + w / 2 + 1.5, y0 + 2.9, { c: on ? WHITE : C.dim, size: 6.4, bold: on, align: 'center' }); });
    if (m) this.about = m; else this.about = null;
    { r.text(this.say, 6, y, { bold: true, size: 11, max: 226 }); r.wrap(this.sub, 62).slice(0, 2).forEach((t, i) => r.text(t, 6, y + 13.5 + i * 8.4, { size: 7.8, c: C.dim, max: 226 })); }
  },
  // the cards that were played, the latest at the right
  drawTable(r) {
    this.cards.forEach((q, i) => {
      const b = this.flyBox(q.from, q.at, this.slot(i)), k = (this.clock - q.at) / 0.34, face = () => drawCard(r, q.card, b, { dead: q.dead && this.clock - q.at > 0.35, as: q.as });
      if (k >= 1) slab(r, b.x + 2, 199.6, b.w - 2, 2, q.side === 0 ? accent() : OPP);
      if (q.side === 1 && k < 1) turning(r, k, b, () => cardBack(r, b, false), face); else face();
    });
  },
  drawPiles(r) {
    const { M } = this, count = (n, x, y, o = {}) => r.text(n, x, y, { bold: true, size: 9, ...o }), word = (s, x, y) => r.text(s, x, y, { size: 6.2, c: C.dim, align: 'center' });
    // yours: tap to look inside
    const pile = (id, b, n, cards) => {
      if (this.topBox?.id === id) r.outline(3, b.y - 2.5, 35, 32.4, UI.main, 1.4);
      if (n) { if (n > 1) cardBack(r, { ...b, x: b.x + 1.4, y: b.y - 1.2 }, true); if (cards) drawCard(r, cards.at(-1), b); else cardBack(r, b, true); } else r.outline(b.x, b.y, b.w, b.h, '#a9a69c', 0.8);
      count(n, b.x + 25, b.y + 7, { align: 'center' }); word(id === 'deck' ? 'Deck' : 'Discards', b.x + 13.5, b.y + 23.4);
    };
    const used = this.discards(0); pile('deck', PILES[0].deck, M.teams[0].draw.length, null); pile('disc', PILES[0].disc, used.length, used);
    // theirs: only how many
    const P = PILES[1], n = Math.max(0, this.theirHand()), fan = Math.min(5, n), theirs = this.discards(1), chip = (v, b) => { const w = v > 9 ? 13 : 10; panel(r, b.x + b.w / 2 - w / 2, b.y + 5, w, 10.4, { tone: WHITE, edge: COAL, cut: 2.5, shadow: 0, line: 0.7 }); r.text(v, b.x + b.w / 2, b.y + 6.2, { bold: true, size: 7.8, align: 'center' }); };
    const known = M.teams[1].hand.filter((c) => M.teams[1].open.has(c)).slice(-5); // what you have seen lies open in their fan
    panel(r, 388, 161, 87, 39, { tone: '#eaf1f8', edge: LINE, cut: 5, shadow: 0 });
    for (let i = 0; i < fan; i++) { const a = (i - (fan - 1) / 2) * 0.2, h = P.hand, seen = known[i - (fan - known.length)], b = { x: -h.w / 2, y: -34, w: h.w, h: h.h }; r.ctx.save(); r.ctx.translate(h.x + h.w / 2, h.y + 34); r.ctx.rotate(a); if (seen) drawCard(r, seen, b); else cardBack(r, b, false); r.ctx.restore(); }
    if (this.topBox?.id === 'open') r.outline(P.hand.x - 7, P.hand.y - 3, 29, 32, UI.main, 1.4);
    if (M.teams[1].draw.length) cardBack(r, P.deck, false); else r.outline(P.deck.x, P.deck.y, P.deck.w, P.deck.h, '#a9a69c', 0.8);
    if (theirs.length) drawCard(r, theirs.at(-1), P.disc); else r.outline(P.disc.x, P.disc.y, P.disc.w, P.disc.h, '#a9a69c', 0.8);
    chip(n, P.hand); chip(M.teams[1].draw.length, P.deck); chip(theirs.length, P.disc);
    word('Hand', P.hand.x + 7.5, 189.6); word('Deck', P.deck.x + 7.5, 189.6); word('Discards', P.disc.x + 6.5, 189.6);
  },
  drawHand(r) {
    const { ctx } = r, q = this.mine, L = this.hand(), B = this.boxes(L), K = this.buttons(), may = q?.ask === 'may', num = q?.ask === 'duel', still = !!this.show && !q;
    r.band(202.6, 0.8, LINE);
    if (this.win === null) { const over = this.over(); r.text(`Hand ${L.length}, you keep ${this.limit(0)} after a turn`, HAND_X, 195.2, { size: 7, bold: over > 0, c: over && this.M.side === 0 ? C.red : C.dim }); }
    L.forEach((c, i) => {
      const at = this.born.get(c) ?? -9, k = (this.clock - at) / 0.34, on = this.sel === c || this.many.includes(c), b = B[i];
      if (this.grab?.on && this.grab.c === c) { r.ctx.setLineDash([3, 3]); r.outline(b.x, b.y, b.w, b.h, UI.main, 1); r.ctx.setLineDash([]); return; } // in your fingers
      this.boxOf.set(c, b);
      if (k < 0) return;
      if (k < 1) { const from = this.comes.get(c), f = this.flyBox(from ?? PILES[0].deck, at, b); turning(r, k, f, () => cardBack(r, f, !from), () => drawCard(r, c, f)); return; }
      drawCard(r, c, b, { on, lit: !!q && this.keyed && this.top === null && !this.popCards() && this.focus === i && !on, off: (!!q && !this.can(c)) || still, star: this.star(c), num, mark: this.signOf(c), known: this.M.teams[0].open.has(c), seen: i < L.length - 1 ? B[i + 1].x - b.x : b.w, name: `hand ${c.id}` });
    });
    if (!L.length) r.text('No cards in hand', HAND_X, 232, { c: C.dim, size: 9 });
    if (still && this.show.kind !== 'reveal') { const w = 176; panel(r, HAND_X + 82, 229, w, 17, { tone: UI.sun, edge: COAL, cut: 6, shadow: 1.6 }); r.text(this.show.kind === 'judge' ? 'Judgement: nothing to play' : 'Duel: nothing to play', HAND_X + 82 + w / 2, 233, { bold: true, size: 8.6, align: 'center' }); }
    if (!may) this.drawHint(r, K.length < 3);
    K.forEach((b, i) => button(r, b.box, b.label, { icon: b.skill ? (p, x, y, z) => drawIcon(p, SKILLS[b.skill].icon, x, y, z) : undefined, primary: b.primary, disabled: b.off, focus: (this.keyed && this.top === null && this.focus === (this.popCards() ?? this.corners() ?? L).length + i) || (pointer.x >= b.box.x && pointer.y >= b.box.y && pointer.y < b.box.y + b.box.h), size: 8.4, name: `act ${b.label}` }));
    if (this.held) { const k = reduced() ? 0 : 1 + Math.sin(this.t * 5); r.outline(GO_ON.x - 2 - k, GO_ON.y - 2 - k, GO_ON.w + 4 + k * 2, GO_ON.h + 4 + k * 2, UI.sun, 1.6); button(r, GO_ON, 'Go on', { primary: true, focus: true, size: 11, sub: '', name: 'go on' }); r.text('Take your time', 433, 224, { size: 7.4, c: C.dim, align: 'center' }); } else if (!q) { r.text(this.M.side === 0 ? 'Your attack' : 'They attack', 433, 226, { size: 8.6, bold: true, align: 'center', c: this.M.side === 0 ? C.red : C.blue }); r.text('Tap to hurry', 433, 240, { size: 7, c: C.dim, align: 'center' }); }
    ctx.globalAlpha = 1;
  },
  drawLaid(r) {
    const q = this.mine, P = this.popCards(), Z = this.corners();
    if (P) {
      panel(r, 84, 44, 312, 104, { tone: WHITE, edge: COAL, cut: 8, shadow: 3, drop: UI.main });
      r.text({ take: q.why === 'stack' ? 'The top of your deck: which one comes first?' : 'The top of your deck: take one', pick: q.why === 'poach' ? 'Their hand: pick the card you take' : 'Their hand: pick the card they lose', look: 'Their hand: which one do you want to see?', target: q.ask === 'target' ? this.whom(q)[0] : '' }[q.ask], 240, 48, { bold: true, size: 9, align: 'center' });
      P.forEach((b, i) => { const f = this.keyed && this.focus === i; const o = this.M.teams[1]; if (q.ask === 'target') this.drawMan(r, q.men[i], b, f); else if (q.ask === 'take') drawCard(r, q.cards[i], b, { lit: f, name: `laid ${i}` }); else if (o.open.has(o.hand[i])) drawCard(r, o.hand[i], b, { off: q.ask === 'look' }); else cardBack(r, { ...b, y: b.y - (f ? 4 : 0) }, false); });
    }
    if (Z) {
      this.drawGoal(r);
      Z.forEach((b, i) => { if (i === q.out) { r.rect(b.x + 3, b.y + 3, b.w - 6, b.h - 4, 'rgba(41,41,41,0.6)'); r.text('Not here', b.x + b.w / 2, b.y + 30, { c: WHITE, bold: true, align: 'center', size: 9 }); return; } const f = this.keyed && this.focus === i; r.ctx.globalAlpha = f ? 0.9 : 0.55; r.circle(b.x + b.w / 2, b.y + b.h / 2, 15, UI.main); r.ctx.globalAlpha = 1; r.circle(b.x + b.w / 2, b.y + b.h / 2, 15, WHITE, false); r.text(['Left', 'Middle', 'Right'][i], b.x + b.w / 2, b.y + b.h / 2 - 5, { c: WHITE, bold: true, size: 9, align: 'center' }); });
    }
  },
  // one of the players to choose from
  drawMan(r, m, b, on) {
    const inWay = guards(this.M).includes(m), T = (s, y, o = {}) => r.text(s, b.x + b.w / 2, y, { align: 'center', size: 7, max: b.w - 6, ...o });
    panel(r, b.x, b.y, b.w, b.h, { tone: on ? UI.lit : WHITE, edge: on ? UI.main : COAL, cut: 5, shadow: 2, line: on ? 1.7 : 0.9 }); mug(r, m, b.x + b.w / 2 - 15, b.y + 5, 30, m.side === 1); posTag(r, m.pos, b.x + 4, b.y + 28, { w: 15, h: 7.6 });
    T(m.short, b.y + 38.5, { bold: true, size: 8.4 }); T(inWay ? 'In the way' : (m.side ? ['Keeper', 'Up front', 'Midfield', 'Defence'] : ['Keeper', 'Defence', 'Midfield', 'Up front'])[m.at] ?? '', b.y + 49.5, { c: inWay ? C.red : C.dim, bold: inWay }); m.skills.forEach((s, i) => drawIcon(r, SKILLS[s].icon, b.x + b.w / 2 - m.skills.length * 5.5 + i * 11, b.y + 60, 10));
  },
  drawGoal(r) {
    panel(r, GOAL.x - 26, GOAL.y - 20, GOAL.w + 52, GOAL.h + 34, { tone: '#2a7d48', edge: COAL, cut: 6, shadow: 3 });
    const { ctx } = r; ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 1; i < 24; i++) { ctx.moveTo(GOAL.x + (i * GOAL.w) / 24, GOAL.y); ctx.lineTo(GOAL.x + (i * GOAL.w) / 24, GOAL.y + GOAL.h); } for (let i = 1; i < 9; i++) { ctx.moveTo(GOAL.x, GOAL.y + (i * GOAL.h) / 9); ctx.lineTo(GOAL.x + GOAL.w, GOAL.y + (i * GOAL.h) / 9); } ctx.stroke();
    ctx.strokeStyle = WHITE; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(GOAL.x, GOAL.y + GOAL.h); ctx.lineTo(GOAL.x, GOAL.y); ctx.lineTo(GOAL.x + GOAL.w, GOAL.y); ctx.lineTo(GOAL.x + GOAL.w, GOAL.y + GOAL.h); ctx.stroke();
  },
  drawKick(r) {
    const e = this.ev; if (e?.ev !== 'kick') return;
    const k = clamp01(this.et / 0.42), mid = (i) => GOAL.x + ((i + 0.5) * GOAL.w) / 3, K = this.M.teams[1 - e.side].men[0], dx = mid(1) + (mid(e.dive) - mid(1)) * k;
    this.drawGoal(r);
    r.ctx.save(); r.ctx.translate(dx, GOAL.y + 40); r.ctx.rotate((e.dive - 1) * 0.5 * k); mug(r, K, -14, -14, 28); r.ctx.restore();
    football(r, mid(1) + (mid(e.at) - mid(1)) * k, GOAL.y + GOAL.h + 8 - (e.saved ? 38 : 48) * k, 7 - 2 * k, k * 8);
    if (k >= 1) display(r, e.saved ? 'Saved' : 'Goal', 240, GOAL.y - 16, 20, { align: 'center', fill: WHITE, drop: COAL });
  },
  // your deck or your discards, opened
  drawView(r) {
    const V = this.view, deck = V.pile === 'deck', open = V.pile === 'open', c = V.cards[V.focus], n = V.cards.length;
    veil(r, 1);
    popup(r, 14, 8, 452, 254, enter(this.t - V.at, 0.18), () => {
      r.text(deck ? 'Your deck' : open ? 'Cards of theirs you have seen' : 'Your discards', 28, 15, { bold: true, size: 14 }); r.text(`${n} ${n === 1 ? 'card' : 'cards'}. ${open ? 'They hold them now.' : deck ? 'Shuffled for this view: it does not tell what comes next.' : 'The latest first. When the deck is empty they become the new deck.'}`, deck ? 98 : open ? 226 : 116, 20, { c: C.dim, size: 8, max: open ? 200 : 336 });
      V.cards.forEach((k, i) => drawCard(r, k, this.viewBox(i), { on: V.focus === i, name: `view ${i}` }));
      if (!n) r.text(deck ? 'Empty: your discards are shuffled in when you draw' : 'Nothing here yet', 240, 116, { align: 'center', c: C.dim, size: 10 });
      if (c) { const own = c.sig && c.man; r.text(cardName(c), 28, 223, { bold: true, size: 10 }); r.text(`${suitTag(c)}. ${extra(c, own ? c.man.short : 'He') || TYPES[c.type].text}`, 28, 237, { c: C.text, size: 8, max: 330 }); }
      r.text('{back}: close', 452, 238, { c: UI.main, bold: true, size: 8, align: 'right' });
    });
  },
  drawOver(r) {
    const k = enter(this.t - this.t0, 0.4), won = this.win === 0;
    r.ctx.save(); r.ctx.globalAlpha = k; page(r, won ? UI.main : '#416f9f');
    display(r, won ? 'You win' : 'You lose', 240, 44, 46, { align: 'center', fill: won ? UI.main : '#416f9f' });
    this.M.teams.forEach((T, s) => { const x = s === 0 ? 130 : 270; r.text(s === 0 ? 'Your goal' : T.name, x + 40, 112, { bold: true, size: 10, align: 'center' }); for (let i = 0; i < T.max; i++) heart(r.ctx, x + 40 + (i - (T.max - 1) / 2) * 16, 138, 6.6, i < T.hp ? UI.main : '#d8d6ce'); });
    r.text(`${this.M.count} turns, ${this.M.goals} goals`, 240, 168, { size: 9, c: C.dim, align: 'center' });
    button(r, DONE, 'Go on', { primary: true, focus: true, size: 10 });
    r.ctx.restore();
  },
};

// His place at the side, a picture that is kept: whatever it shows stands in its key (drawSeat).
function paintSeat(r, m, { x, y, w, h }, { on, glows, stunned, ask, sees, own, has }) {
  const right = m.side === 1, fx0 = right ? x + w - 21 : x + 2.5, tx = right ? x + 3.5 : x + 22.5;
  panel(r, x, y, w, h - 1.5, { tone: glows ? UI.sun : on ? UI.lit : WHITE, edge: ask || sees ? UI.main : on ? COAL : LINE, cut: 3, shadow: on || ask ? 1.8 : 0.8, line: ask || on || sees ? 1.3 : 0.8, drop: ask ? UI.main : UI.shadow });
  mug(r, m, fx0, y + 2.4, 18.5, right);
  r.text(m.short, tx, y + 3.2, { bold: true, size: 7.2, max: 35 });
  if (has) m.skills.forEach((s, i) => drawIcon(r, SKILLS[s].icon, tx + i * 11, y + 12, 9.6)); else r.text(stunned ? 'Stunned' : SKILLS[m.skill].name, tx, y + 13, { size: stunned ? 7 : 6, c: stunned ? C.text : right ? C.blue : C.red, max: 35, bold: true });
  posTag(r, m.pos, fx0 - 1, y + 15.6, { w: 12.5, h: 6.4, size: 6 });
  if (m.off) { r.circle(fx0 + 14, y + 6, 5.4, WHITE); drawIcon(r, 'total_eclipse', fx0 + 9.4, y + 1.4, 9.2); } // his skills (or his own one) are switched off
  if (m.tired) drawIcon(r, 'short_breath', fx0 + 9.5, y + 1, 10); // an Exhausted waits on him
  if (own) { const X = x + w - 8; r.rect(X, y + 14.6, 4.6, 6.4, UI.sun); r.outline(X, y + 14.6, 4.6, 6.4, COAL, 0.7); } // his own card is in your hand
}
