// Card mode: how a run begins (engine/cardmode/draft.js): one Ace of five, then one of three formations round him. A tap only shows an Ace, the button takes him.
import { enter } from '../motion.js';
import { drawIcon } from '../icons.js';
import { cardName, extra, FORMATIONS, SHAPES, SKILLS, STAGES, TYPES, AREA_POS } from '../../data/cardmode.js';
import { WHEN } from '../../data/cardskills.js';
import { packOf, DECK } from '../../engine/cardmode/cards.js';
import * as D from '../../engine/cardmode/draft.js';
import { general, tapScreen } from './people.js';
import { drawCard, picture } from './art.js';
import { room, keys, board, title, over } from './frame.js';
import { shade, PLACE } from './pages.js';
import { N, txt, lines, plate } from './ink.js';

const SHAPE = (i) => ({ x: 14 + i * 153, y: 46, w: 146, h: 176 }), SEAT = (i) => ({ x: 6 + i * 94, y: 42, w: 91, h: 98 }), CARD = (i) => ({ x: 12 + i * 41.5, y: 187, w: 37.5, h: 52.5 });
const EXIT = { x: 412, y: 4, w: 62, h: 34 }, GO = { x: 352, y: 226, w: 122, h: 40 }, BACK = { x: 346, y: 4, w: 62, h: 34 };
let kept = null; // the draft on the table: leaving the screen and coming back deals nothing new

export const draft = tapScreen({
  touch: () => [],
  open(o, seed) { kept ??= D.newDraft(seed()); Object.assign(this, o, { d: kept, man: 0, card: 0, t: 0, focus: null }); this.man = Math.max(0, kept.offer.indexOf(kept.ace)); },
  step() { return D.stepOf(this.d); },
  back() { D.undo(this.d); this.focus = null; },
  spots() {
    if (this.saved) {
      const b = (id, y, label, act, o = {}) => ({ id, x: 160, y, w: 160, h: 38, label, act, ...o });
      return [b('on', 116, 'Continue', () => this.resume(), { main: true, hot: true }), b('new', 160, 'New run', () => { this.saved = null; this.focus = null; }, { tone: 'navy' }), b('exit', 204, 'Back', () => this.exit(), { back: true, tone: 'navy' })];
    }
    const { d } = this, L = [], exit = (o) => ({ id: 'exit', ...EXIT, label: 'Exit', tone: 'navy', act: () => this.exit(), ...o });
    if (this.step() === 'ace') {
      d.offer.forEach((s, i) => L.push({ id: `s${i}`, ...SEAT(i), act: () => { this.man = i; this.card = 0; } }));
      for (let i = 0; i < 8; i++) L.push({ id: `c${i}`, ...CARD(i), act: () => { this.card = i; } });
      const s = d.offer[this.man]; L.push({ id: 'go', ...GO, main: true, hot: true, label: `Pick ${general(s, 0).short}`, act: () => { D.chooseAce(d, s); this.focus = null; } });
      return [...L, exit({ back: true })];
    }
    D.shapesOf(d).forEach((f, i) => L.push({ id: f, ...SHAPE(i), main: !i, act: () => { D.chooseShape(d, f); kept = null; this.begin(d); } }));
    return [...L, { id: 'back', ...BACK, back: true, label: 'Back', tone: 'navy', act: () => this.back() }, exit()];
  },
  draw(g, r) {
    const { ctx } = r, L = this.spots(); room(r);
    if (this.step() === 'ace') this.drawAces(r); else this.drawShapes(r);
    if (this.saved) {
      shade(ctx, 0.86 * enter(this.t, 0.2)); const q = this.saved.run; txt(ctx, 'You have a run in progress', 240, 66, 26, { align: 'center', italic: 1, line: 5 }); txt(ctx, `${STAGES[q.stageIdx].name}, stage ${q.stageIdx + 1} of ${STAGES.length}, ${q.won} won`, 240, 84, 13, { align: 'center', line: 3 });
      if (this.saved.match) txt(ctx, 'The match goes on where you left it', 240, 101, 12, { align: 'center', c: N.dim, line: 3 });
    }
    keys(r, L, this.focus ?? (this.saved ? 'on' : null));
  },
  drawAces(r) {
    const { ctx } = r, { d } = this, lit = (id, b) => this.focus === id || over(b); title(ctx, 'Pick your Ace', 220); txt(ctx, 'Only he has skills. His HP are your HP.', 158, 29, 12, { c: N.dim, line: 3, max: 240 });
    d.offer.forEach((s, i) => {
      const m = general(s, 0), b = SEAT(i), on = this.man === i, y = b.y - (on ? 2 : 0); plate(ctx, b.x, y, b.w, b.h, { l: 5, r: 5, fill: on ? ['#ff7a5c', '#a3142a'] : ['#26356a', N.navy], rim: on || lit(`s${i}`, b) ? '#ffffff' : null }); picture(r, m, 'hero', b.x + 5, y + 5, b.w - 10, 56); ctx.strokeStyle = N.ink; ctx.lineWidth = 2; ctx.strokeRect(b.x + 5, y + 5, b.w - 10, 56);
      txt(ctx, m.pos, b.x + 11, y + 17, 11, { line: 2.6, c: N.gold }); txt(ctx, m.short, b.x + b.w / 2, y + 75, 14, { align: 'center', italic: 1, line: 3, max: b.w - 12 }); drawIcon(r, SKILLS[s].icon, b.x + 7, y + 79, 14); txt(ctx, SKILLS[s].name, b.x + 24, y + 90, 11, { c: on ? '#ffe3a0' : '#e9c8ff', max: b.w - 30 });
    });
    const s = d.offer[this.man], m = general(s, 0), own = packOf(s), c = own[this.card], K = SKILLS[s];
    board(ctx, 6, 144, 338, 122); drawIcon(r, K.icon, 12, 148, 26); txt(ctx, K.name, 43, 159, 14.5, { italic: 1, line: 2.4, c: '#e9c8ff' }); txt(ctx, WHEN[K.when], 337, 158, 10.5, { align: 'right', c: N.dim }); lines(ctx, K.text, 10.2, 294).slice(0, 2).forEach((q, i) => txt(ctx, q, 43, 168.5 + i * 9.8, 10.2, { w: 500 }));
    own.forEach((k, i) => drawCard(r, k.sig ? { ...k, man: m } : k, CARD(i), { on: this.card === i, lit: lit(`c${i}`, CARD(i)), name: `brings ${i}` }));
    txt(ctx, cardName(c), 12, 253, 12.5, { c: N.gold, italic: 1, max: 84 }); lines(ctx, extra(c, m.short) || TYPES[c.type].text, 9.8, 234).slice(0, 2).forEach((q, i) => txt(ctx, q, 101, 249 + i * 10.4, 9.8, { w: 500 }));
    board(ctx, 348, 144, 126, 78); txt(ctx, PLACE[m.pos], 411, 162, 15, { align: 'center', italic: 1, line: 2.6, c: N.gold }); lines(ctx, `He brings these 8 cards. The other ${DECK - 8} are plain ones of his teammates: they have no skills.`, 10.4, 112).slice(0, 5).forEach((q, i) => txt(ctx, q, 355, 175 + i * 10.6, 10.4, { w: 500 }));
  },
  drawShapes(r) {
    const { ctx } = r, { d } = this, mine = SKILLS[d.ace].pos; title(ctx, 'Pick a formation', 300);
    D.shapesOf(d).forEach((f, i) => {
      const b = SHAPE(i), lit = this.focus === f || over(b), [name, text] = SHAPES[f], F = { x: b.x + 9, y: b.y + 40, w: b.w - 18, h: 86 };
      board(ctx, b.x, b.y, b.w, b.h, { l: 4, r: 4, rim: lit ? '#ffffff' : null }); txt(ctx, f, b.x + 12, b.y + 29, 27, { italic: 1, line: 5, c: N.gold }); txt(ctx, name, b.x + b.w - 11, b.y + 27, 13, { align: 'right', max: 68 });
      // the pitch from above, your goal at the left
      ctx.save(); ctx.beginPath(); ctx.rect(F.x, F.y, F.w, F.h); ctx.clip(); for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#2f8a48' : '#3fa657'; ctx.fillRect(F.x + k * 16, F.y, 16.4, F.h); } for (let k = 0; k < 40; k++) { const a = (k * 37) % 128, c = (k * 53) % 86; ctx.fillStyle = k % 2 ? 'rgba(6,40,24,0.22)' : 'rgba(216,247,166,0.22)'; ctx.fillRect(F.x + a, F.y + c, 9, 0.9); } ctx.restore();
      ctx.strokeStyle = 'rgba(251,255,242,0.85)'; ctx.lineWidth = 1.2; ctx.strokeRect(F.x + 3, F.y + 3, F.w - 6, F.h - 6); ctx.beginPath(); ctx.moveTo(F.x + F.w / 2, F.y + 3); ctx.lineTo(F.x + F.w / 2, F.y + F.h - 3); ctx.moveTo(F.x + F.w / 2 + 12, F.y + F.h / 2); ctx.arc(F.x + F.w / 2, F.y + F.h / 2, 12, 0, 7); ctx.stroke(); for (const x of [F.x + 3, F.x + F.w - 16]) ctx.strokeRect(x, F.y + F.h / 2 - 18, 13, 36);
      ctx.strokeStyle = N.ink; ctx.lineWidth = 2; ctx.strokeRect(F.x, F.y, F.w, F.h);
      // a mystery player is dark, the Ace (first place of his position) stands out
      const man = (x, y, t, ace) => { const k = ace ? 1.35 : 1; for (const [q, c] of [[10.5, N.ink], [9, ace ? N.gold : '#ffffff'], [7.8, ace ? N.you : '#2b2a40']]) { ctx.beginPath(); ctx.arc(x, y, q * k, 0, 7); ctx.fillStyle = c; ctx.fill(); } txt(ctx, ace ? 'ACE' : t, x, y + 3.4, 9.5, { align: 'center', line: 1.8, max: 20 }); };
      man(F.x + 11, F.y + F.h / 2, 'GK'); FORMATIONS[f].forEach((n, a) => { for (let k = 0; k < n; k++) man(F.x + 35 + a * 33, F.y + (F.h * (k + 1)) / (n + 1), AREA_POS[a], AREA_POS[a] === mine && !k); });
      lines(ctx, text, 11.5, b.w - 22).slice(0, 3).forEach((t, k) => txt(ctx, t, b.x + 10, b.y + 141 + k * 12, 11.5, { w: 500 }));
    });
    txt(ctx, 'Defenders, midfielders, forwards. Tap one, and the run begins.', 16, 247, 13, { c: N.dim, line: 3 });
  },
});
