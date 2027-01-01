// Card mode: how a run begins (engine/cardmode/draft.js): one of three formations, then your players position by position, five on offer for each.
// A tap only shows a player, the button takes him. The deck they make is counted all the time.
import { C, COAL, UI, WHITE, LINE } from '../theme.js';
import { page, banner, button, panel, popup, heading, veil } from '../chrome.js';
import { posTag } from '../cards.js';
import { enter } from '../motion.js';
import { drawIcon } from '../icons.js';
import { cardName, extra, FORMATIONS, SHAPES, SKILLS, STAGES, SUIT_IDS, TYPES } from '../../data/cardmode.js';
import { WHEN } from '../../data/cardskills.js';
import { packOf } from '../../engine/cardmode/cards.js';
import * as D from '../../engine/cardmode/draft.js';
import { general, tapScreen } from './people.js';
import { drawCard, mug, suitIcon } from './art.js';
import { TYPE_IDS, tally } from './deck.js';

const WORD = { GK: 'keeper', DF: 'defender', MF: 'midfielder', FW: 'forward' };
const SHAPE = (i) => ({ x: 24 + i * 147, y: 50, w: 138, h: 168 }), SEAT = (i) => ({ x: 12 + i * 92, y: 34, w: 88, h: 104 }), CARD = (i) => ({ x: 12 + i * 43, y: 161, w: 40, h: 53 });
const EXIT = { x: 434, y: 5, w: 38, h: 15 }, GO = { x: 366, y: 236, w: 102, h: 26 }, BACK = { x: 12, y: 245, w: 62, h: 17 }, MINE = (i) => ({ x: 268 + i * 31, y: 3, w: 27, h: 27 });
let kept = null; // the draft on the table: leaving the screen and coming back deals nothing new

export const draft = tapScreen({
  touch: () => [['back', 'Back']],
  open(o, seed) { kept ??= D.newDraft(seed()); Object.assign(this, o, { d: kept, man: 0, card: 0, t: 0, focus: null }); },
  step() { return D.stepOf(this.d); },
  row() { return this.step() ? D.offerOf(this.d) : this.d.picks; }, // who lies on the table: the five on offer, at the end your own five
  // the first one who can still be taken
  fresh() { this.card = 0; this.focus = null; this.man = this.step() ? Math.max(0, this.row().findIndex((s) => !this.d.picks.includes(s))) : 0; },
  back() { D.undo(this.d); this.fresh(); },
  spots() {
    if (this.saved) {
      const b = (id, y, label, act, o = {}) => ({ id, x: 170, y, w: 140, h: 23, label, act, ...o });
      return [b('on', 126, 'Continue', () => this.resume(), { main: true }), b('new', 154, 'New run', () => { this.saved = null; this.focus = null; }), b('exit', 182, 'Back', () => this.exit(), { back: true })];
    }
    const { d } = this, step = this.step(), L = [];
    if (step === 'formation') {
      d.formations.forEach((f, i) => L.push({ id: f, ...SHAPE(i), main: !i, act: () => { D.chooseShape(d, f); this.fresh(); } }));
      return [...L, { id: 'exit', ...EXIT, back: true, act: () => this.exit() }];
    }
    this.row().forEach((s, i) => L.push({ id: `s${i}`, ...SEAT(i), act: () => { this.man = i; this.card = 0; } }));
    for (let i = 0; i < 8; i++) L.push({ id: `c${i}`, ...CARD(i), act: () => { this.card = i; } });
    L.push({ id: 'back', ...BACK, back: true, act: () => this.back() });
    const s = this.row()[this.man];
    if (step) L.push({ id: 'go', ...GO, main: true, off: d.picks.includes(s), act: () => { if (D.choosePlayer(d, s)) this.fresh(); } });
    else L.push({ id: 'go', ...GO, main: true, act: () => { kept = null; this.begin(d); } });
    return [...L, { id: 'exit', ...EXIT, act: () => this.exit() }];
  },
  draw(g, p) {
    const L = this.spots(), step = this.saved ? D.stepOf(this.d) : this.step();
    page(p); if (step === 'formation') this.drawShapes(p); else this.drawPlayers(p, step);
    button(p, EXIT, 'Exit', { focus: this.focus === 'exit', size: 7.8, name: 'exit' });
    if (!this.saved) return;
    veil(p, 1);
    popup(p, 140, 66, 200, 150, enter(this.t, 0.2), () => {
      const r = this.saved.run, T = (s, x, y, o) => p.text(s, x, y, { size: 7.8, ...o }); p.text('You have a run in progress', 240, 78, { bold: true, size: 12, align: 'center', max: 184 }); T(`${STAGES[r.stageIdx].name}, stage ${r.stageIdx + 1} of ${STAGES.length}, ${r.won} won`, 240, 98, { align: 'center', c: C.dim, max: 184 });
      if (this.saved.match) T('The match goes on where you left it.', 240, 109, { align: 'center', c: C.dim, max: 184 });
      L.forEach((b, i) => button(p, b, b.label, { primary: b.main, focus: this.focus === b.id || (!this.focus && !i), size: 10 }));
    });
  },
  drawShapes(p) {
    const T = (s, x, y, o = {}) => p.text(s, x, y, { size: 8.4, ...o });
    banner(p, 'Pick a formation', 13, 3, 17); T('Defenders, midfielders, forwards. Then you pick a keeper and four players to fill it.', 24, 34, { c: C.dim, max: 430 });
    this.d.formations.forEach((f, i) => {
      const b = SHAPE(i), lit = this.focus === f, [name, text] = SHAPES[f], F = { x: b.x + 10, y: b.y + 42, w: b.w - 20, h: 84 };
      panel(p, b.x, b.y, b.w, b.h, { tone: lit ? UI.lit : WHITE, edge: lit ? UI.main : COAL, cut: 8, shadow: 3, line: lit ? 1.8 : 0.9 });
      T(f, b.x + 10, b.y + 8, { bold: true, size: 19, c: C.red }); T(name, b.x + b.w - 10, b.y + 14, { bold: true, size: 9.4, align: 'right', max: 76 });
      // the pitch from above, your goal at the left
      p.rect(F.x, F.y, F.w, F.h, '#4f9d55'); p.outline(F.x + 3, F.y + 3, F.w - 6, F.h - 6, '#cfe8cf', 0.9); p.rect(F.x + F.w / 2 - 0.4, F.y + 3, 0.9, F.h - 6, '#cfe8cf'); p.circle(F.x + F.w / 2, F.y + F.h / 2, 11, '#cfe8cf', false);
      for (const x of [F.x + 3, F.x + F.w - 15]) p.outline(x, F.y + F.h / 2 - 17, 12, 34, '#cfe8cf', 0.9);
      const man = (x, y, t) => { p.circle(x + 0.8, y + 1.4, 8, 'rgba(0,0,0,0.3)'); p.circle(x, y, 8, t === 'GK' ? '#e0a21c' : UI.main); T(t, x, y - 3.6, { bold: true, size: 7, c: WHITE, align: 'center' }); };
      man(F.x + 10, F.y + F.h / 2, 'GK');
      FORMATIONS[f].forEach((n, a) => { for (let k = 0; k < n; k++) man(F.x + 34 + a * 31, F.y + (F.h * (k + 1)) / (n + 1), ['DF', 'MF', 'FW'][a]); });
      p.wrap(text, 31).slice(0, 3).forEach((t, k) => T(t, b.x + 10, b.y + 133 + k * 9.6, { size: 8, c: C.text, max: b.w - 18 }));
    });
  },
  drawPlayers(p, step) {
    const { d } = this, T = (s, x, y, o = {}) => p.text(s, x, y, { size: 7.8, ...o }), lit = (id) => this.focus === id, row = this.row(), left = D.leftOf(d);
    banner(p, step ? `Pick ${left > 1 ? left : 'a'} ${WORD[step]}${left > 1 ? 's' : ''}` : 'Your five', 13, 3, 16);
    // the five places of the formation, filled one after the other
    T(d.formation, 262, 11, { bold: true, size: 10, align: 'right' });
    D.seatsOf(d).forEach((pos, i) => { const b = MINE(i), s = d.picks[i], on = i === d.picks.length; panel(p, b.x, b.y, b.w, b.h, { tone: s ? WHITE : on ? UI.sun : UI.off, edge: on ? UI.main : s ? COAL : LINE, cut: 3, shadow: 0, line: on ? 1.5 : 0.8 }); if (s) mug(p, general(s, 0), b.x + 2, b.y + 2, 23); else posTag(p, pos, b.x + 5, b.y + 9, { w: 17, h: 9 }); });
    row.forEach((s, i) => {
      const m = general(s, 0), b = SEAT(i), on = this.man === i, hot = on || lit(`s${i}`), got = step && d.picks.includes(s);
      panel(p, b.x, b.y, b.w, b.h, { tone: got ? UI.off : on ? UI.lit : WHITE, edge: hot ? UI.main : COAL, cut: 6, shadow: 2.4, line: hot ? 1.6 : 0.9 });
      p.ctx.save(); if (got) p.ctx.globalAlpha *= 0.45;
      mug(p, m, b.x + 6, b.y + 5, 31); posTag(p, m.pos, b.x + 42, b.y + 7, { w: 17, h: 9 }); T(m.short, b.x + 42, b.y + 19, { bold: true, size: 8.4, max: 42 }); T(m.p.nation ?? '', b.x + 42, b.y + 29.5, { size: 6.8, c: C.dim });
      drawIcon(p, SKILLS[s].icon, b.x + 6, b.y + 40, 14); T(SKILLS[s].name, b.x + 23, b.y + 40, { bold: true, size: 8.6, c: C.red, max: 57 }); T(WHEN[SKILLS[s].when], b.x + 23, b.y + 49, { size: 6.4, c: C.dim, max: 61 });
      p.wrap(SKILLS[s].text, 23).slice(0, 5).forEach((t, k) => T(t, b.x + 6, b.y + 60 + k * 8, { size: 6.7, c: C.text, max: b.w - 9 }));
      p.ctx.restore();
      if (got) T('Picked', b.x + b.w - 7, b.y + 92, { bold: true, size: 8, c: C.red, align: 'right' });
    });
    const s = row[this.man], m = general(s, 0), own = packOf(s), c = own[this.card], got = d.picks.includes(s);
    heading(p, `${m.short} brings eight cards`, 12, 143, 340);
    own.forEach((k, i) => drawCard(p, k.sig ? { ...k, man: m } : k, CARD(i), { on: this.card === i, lit: lit(`c${i}`), name: `brings ${i}` }));
    T(cardName(c), 12, 218, { bold: true, size: 9.4 }); T(extra(c, m.short) || TYPES[c.type].text, 12, 229, { c: C.text, max: 344, size: 8 });
    button(p, BACK, 'Back', { focus: lit('back'), size: 8.4, name: 'back' }); T(step ? 'His skill stays with him. He can learn two more on the way.' : `Three stages: ${STAGES.map((q) => q.name).join(', ')}.`, 82, 249.5, { c: C.dim, max: 276, size: 7.6 });
    // the deck so far; what the player shown would add stands beside it
    const deck = d.picks.flatMap(packOf), n = tally(deck), plus = tally(step && !got ? own : []), more = (v, x, y) => { if (v) T(`+${v}`, x, y, { size: 6.4, bold: true, c: C.green }); };
    panel(p, 366, 143, 102, 89, { tone: WHITE, edge: COAL, cut: 6, shadow: 2 }); T(`Deck: ${deck.length} of 40`, 372, 146, { bold: true, size: 8.4 });
    TYPE_IDS.forEach((t, i) => { const X = 371 + (i % 2) * 49, Y = 157.5 + Math.floor(i / 2) * 8.8; T(TYPES[t].name, X, Y, { size: 6.6, c: C.dim, max: 29 }); T(n.type[t], X + 37, Y - 0.3, { size: 7.4, bold: true, align: 'right' }); more(plus.type[t], X + 38, Y + 0.3); });
    SUIT_IDS.forEach((k, i) => { const X = 370 + i * 24.4; suitIcon(p, k, X, 214, 9); T(n.suits[k], X + 9.6, 211.6, { bold: true, size: 7 }); more(plus.suits[k], X + 9.6, 219.6); });
    button(p, GO, step ? (got ? 'Already picked' : `Pick ${m.short}`) : 'Start the run', { primary: true, disabled: !!(step && got), focus: lit('go'), size: 10.5, name: 'go' });
  },
});
