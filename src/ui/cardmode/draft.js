// Card mode: how a run begins (engine/cardmode/draft.js): one of three formations, then your players position by position, five on offer for each.
// A tap only shows a player, the button takes him. The deck they make is counted all the time.
import { enter } from '../motion.js';
import { drawIcon } from '../icons.js';
import { cardName, extra, FORMATIONS, SHAPES, SKILLS, STAGES, SUIT_IDS, TYPES } from '../../data/cardmode.js';
import { WHEN } from '../../data/cardskills.js';
import { packOf } from '../../engine/cardmode/cards.js';
import * as D from '../../engine/cardmode/draft.js';
import { general, tapScreen } from './people.js';
import { drawCard, mug, picture, suitIcon, typeBadge } from './art.js';
import { TYPE_IDS, tally } from './deck.js';
import { room, keys, board, title, over } from './frame.js';
import { shade } from './pages.js';
import { N, fade, txt, lines, plate } from './ink.js';

const WORD = { GK: 'keeper', DF: 'defender', MF: 'midfielder', FW: 'forward' };
const SHAPE = (i) => ({ x: 14 + i * 153, y: 46, w: 146, h: 176 }), SEAT = (i) => ({ x: 6 + i * 94, y: 42, w: 91, h: 98 }), CARD = (i) => ({ x: 10 + i * 38, y: 184, w: 36, h: 51 });
const EXIT = { x: 412, y: 4, w: 62, h: 34 }, GO = { x: 360, y: 226, w: 114, h: 40 }, BACK = { x: 316, y: 226, w: 42, h: 40 }, MINE = (i) => ({ x: 236 + i * 34, y: 6, w: 31, h: 31 });
let kept = null; // the draft on the table: leaving the screen and coming back deals nothing new

export const draft = tapScreen({
  touch: () => [],
  open(o, seed) { kept ??= D.newDraft(seed()); Object.assign(this, o, { d: kept, man: 0, card: 0, t: 0, focus: null }); },
  step() { return D.stepOf(this.d); },
  row() { return this.step() ? D.offerOf(this.d) : this.d.picks; }, // who lies on the table: the five on offer, at the end your own five
  // the first one who can still be taken
  fresh() { this.card = 0; this.focus = null; this.man = this.step() ? Math.max(0, this.row().findIndex((s) => !this.d.picks.includes(s))) : 0; },
  back() { D.undo(this.d); this.fresh(); },
  spots() {
    if (this.saved) {
      const b = (id, y, label, act, o = {}) => ({ id, x: 160, y, w: 160, h: 38, label, act, ...o });
      return [b('on', 116, 'Continue', () => this.resume(), { main: true, hot: true }), b('new', 160, 'New run', () => { this.saved = null; this.focus = null; }, { tone: 'navy' }), b('exit', 204, 'Back', () => this.exit(), { back: true, tone: 'navy' })];
    }
    const { d } = this, step = this.step(), L = [], exit = (o) => ({ id: 'exit', ...EXIT, label: 'Exit', tone: 'navy', act: () => this.exit(), ...o });
    if (step === 'formation') {
      d.formations.forEach((f, i) => L.push({ id: f, ...SHAPE(i), main: !i, act: () => { D.chooseShape(d, f); this.fresh(); } }));
      return [...L, exit({ back: true })];
    }
    this.row().forEach((s, i) => L.push({ id: `s${i}`, ...SEAT(i), act: () => { this.man = i; this.card = 0; } }));
    for (let i = 0; i < 8; i++) L.push({ id: `c${i}`, ...CARD(i), act: () => { this.card = i; } });
    L.push({ id: 'back', ...BACK, back: true, label: 'Back', tone: 'navy', size: 11.5, act: () => this.back() });
    const s = this.row()[this.man], got = d.picks.includes(s);
    if (step) L.push({ id: 'go', ...GO, main: true, off: got, hot: !got, label: got ? 'Picked' : `Pick ${general(s, 0).short}`, act: () => { if (D.choosePlayer(d, s)) this.fresh(); } });
    else L.push({ id: 'go', ...GO, main: true, hot: true, label: 'Start the run', act: () => { kept = null; this.begin(d); } });
    return [...L, exit()];
  },
  draw(g, r) {
    const { ctx } = r, L = this.spots(), step = this.saved ? D.stepOf(this.d) : this.step(); room(r);
    if (step === 'formation') this.drawShapes(r); else this.drawPlayers(r, step);
    if (this.saved) {
      shade(ctx, 0.86 * enter(this.t, 0.2)); const q = this.saved.run; txt(ctx, 'You have a run in progress', 240, 66, 26, { align: 'center', italic: 1, line: 5 }); txt(ctx, `${STAGES[q.stageIdx].name}, stage ${q.stageIdx + 1} of ${STAGES.length}, ${q.won} won`, 240, 84, 13, { align: 'center', line: 3 });
      if (this.saved.match) txt(ctx, 'The match goes on where you left it', 240, 101, 12, { align: 'center', c: N.dim, line: 3 });
    }
    keys(r, L, this.focus ?? (this.saved ? 'on' : null));
  },
  drawShapes(r) {
    const { ctx } = r; title(ctx, 'Pick a formation');
    this.d.formations.forEach((f, i) => {
      const b = SHAPE(i), lit = this.focus === f || over(b), [name, text] = SHAPES[f], F = { x: b.x + 9, y: b.y + 40, w: b.w - 18, h: 86 };
      board(ctx, b.x, b.y, b.w, b.h, { l: 4, r: 4, rim: lit ? '#ffffff' : null }); txt(ctx, f, b.x + 12, b.y + 29, 27, { italic: 1, line: 5, c: N.gold }); txt(ctx, name, b.x + b.w - 11, b.y + 27, 13, { align: 'right', max: 68 });
      // the pitch from above, your goal at the left
      ctx.save(); ctx.beginPath(); ctx.rect(F.x, F.y, F.w, F.h); ctx.clip(); for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#2f8a48' : '#3fa657'; ctx.fillRect(F.x + k * 16, F.y, 16.4, F.h); } for (let k = 0; k < 40; k++) { const a = (k * 37) % 128, c = (k * 53) % 86; ctx.fillStyle = k % 2 ? 'rgba(6,40,24,0.22)' : 'rgba(216,247,166,0.22)'; ctx.fillRect(F.x + a, F.y + c, 9, 0.9); } ctx.restore();
      ctx.strokeStyle = 'rgba(251,255,242,0.85)'; ctx.lineWidth = 1.2; ctx.strokeRect(F.x + 3, F.y + 3, F.w - 6, F.h - 6); ctx.beginPath(); ctx.moveTo(F.x + F.w / 2, F.y + 3); ctx.lineTo(F.x + F.w / 2, F.y + F.h - 3); ctx.moveTo(F.x + F.w / 2 + 12, F.y + F.h / 2); ctx.arc(F.x + F.w / 2, F.y + F.h / 2, 12, 0, 7); ctx.stroke(); for (const x of [F.x + 3, F.x + F.w - 16]) ctx.strokeRect(x, F.y + F.h / 2 - 18, 13, 36);
      ctx.strokeStyle = N.ink; ctx.lineWidth = 2; ctx.strokeRect(F.x, F.y, F.w, F.h);
      const man = (x, y, t) => { for (const [q, c] of [[10.5, N.ink], [9, '#ffffff'], [7.8, t === 'GK' ? '#e0a21c' : N.you]]) { ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.fillStyle = c; ctx.fill(); } txt(ctx, t, x, y + 3.4, 9.5, { align: 'center', line: 1.8 }); };
      man(F.x + 11, F.y + F.h / 2, 'GK'); FORMATIONS[f].forEach((n, a) => { for (let k = 0; k < n; k++) man(F.x + 35 + a * 33, F.y + (F.h * (k + 1)) / (n + 1), ['DF', 'MF', 'FW'][a]); });
      lines(ctx, text, 11.5, b.w - 22).slice(0, 3).forEach((t, k) => txt(ctx, t, b.x + 10, b.y + 141 + k * 12, 11.5, { w: 500 }));
    });
    txt(ctx, 'Defenders, midfielders, forwards. Then you pick the players.', 16, 247, 13, { c: N.dim, line: 3 });
  },
  drawPlayers(r, step) {
    const { ctx } = r, { d } = this, lit = (id, b) => this.focus === id || over(b), row = this.row(), left = D.leftOf(d);
    title(ctx, step ? `Pick ${left > 1 ? left : 'a'} ${WORD[step]}${left > 1 ? 's' : ''}` : 'Your five', 215);
    // the five places of the formation, filled one after the other
    D.seatsOf(d).forEach((pos, i) => { const b = MINE(i), s = d.picks[i], on = i === d.picks.length; if (s) mug(r, general(s, 0), b.x, b.y, 31); else { plate(ctx, b.x, b.y, b.w, b.h, { l: 0, r: 0, fill: on ? ['#ffe28a', '#e39a14'] : [N.plate, N.navy] }); txt(ctx, pos, b.x + 15.5, b.y + 20, 12, { align: 'center', c: on ? '#3a1d00' : N.dim }); } });
    row.forEach((s, i) => {
      const m = general(s, 0), b = SEAT(i), on = this.man === i, got = step && d.picks.includes(s), y = b.y - (on ? 2 : 0); ctx.save(); if (got) ctx.globalAlpha *= 0.5;
      plate(ctx, b.x, y, b.w, b.h, { l: 5, r: 5, fill: on ? ['#ff7a5c', '#a3142a'] : ['#26356a', N.navy], rim: on || lit(`s${i}`, b) ? '#ffffff' : null }); picture(r, m, 'hero', b.x + 5, y + 5, b.w - 10, 56); ctx.strokeStyle = N.ink; ctx.lineWidth = 2; ctx.strokeRect(b.x + 5, y + 5, b.w - 10, 56);
      txt(ctx, m.short, b.x + b.w / 2, y + 75, 14, { align: 'center', italic: 1, line: 3, max: b.w - 12 }); drawIcon(r, SKILLS[s].icon, b.x + 7, y + 79, 14); txt(ctx, SKILLS[s].name, b.x + 24, y + 90, 11, { c: on ? '#ffe3a0' : '#e9c8ff', max: b.w - 30 }); if (got) txt(ctx, 'Picked', b.x + b.w / 2, y + 40, 18, { align: 'center', italic: 1, line: 4, c: N.gold }); ctx.restore();
    });
    const s = row[this.man], m = general(s, 0), own = packOf(s), c = own[this.card], K = SKILLS[s], got = d.picks.includes(s);
    board(ctx, 6, 144, 306, 122); drawIcon(r, K.icon, 12, 148, 24); txt(ctx, K.name, 41, 158, 14, { italic: 1, line: 2.4, c: '#e9c8ff' }); txt(ctx, WHEN[K.when], 305, 157, 10.5, { align: 'right', c: N.dim }); lines(ctx, K.text, 10.2, 262).slice(0, 2).forEach((q, i) => txt(ctx, q, 41, 168.5 + i * 9.8, 10.2, { w: 500 }));
    own.forEach((k, i) => drawCard(r, k.sig ? { ...k, man: m } : k, CARD(i), { on: this.card === i, lit: lit(`c${i}`, CARD(i)), name: `brings ${i}` }));
    txt(ctx, cardName(c), 12, 249, 12.5, { c: N.gold, italic: 1, max: 78 }); lines(ctx, extra(c, m.short) || TYPES[c.type].text, 9.8, 212).slice(0, 2).forEach((q, i) => txt(ctx, q, 94, 247 + i * 10.4, 9.8, { w: 500 }));
    // the deck so far; what the player shown would add stands beside it
    const deck = d.picks.flatMap(packOf), n = tally(deck), plus = tally(step && !got ? own : []); board(ctx, 316, 144, 158, 78);
    [...TYPE_IDS, ...SUIT_IDS].forEach((t, i) => { const X = 320 + (i % 6) * 25.6, Y = 148 + Math.floor(i / 6) * 24, v = n.type[t] ?? n.suits[t], p = plus.type[t] ?? plus.suits[t]; if (n.suits[t] !== undefined) suitIcon(r, t, X, Y + 2, 13); else typeBadge(r, t, X + 7, Y + 8.5, 7); txt(ctx, v, X + 15, Y + 11, 10.5); if (p) txt(ctx, `+${p}`, X + 15, Y + 20, 8.6, { c: N.good }); });
    txt(ctx, `${deck.length} of 40`, 470, 214, 12, { align: 'right', c: fade('#ffffff', 0.8) });
  },
});
