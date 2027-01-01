// Card mode: something happens on the way (data/cardevents.js): a text, two or three answers, and what chance has made of it.
import { W } from '../renderer.js';
import { C, COAL, UI, WHITE } from '../theme.js';
import { page, banner, button, panel } from '../chrome.js';
import { coin } from '../common.js';
import { drawIcon } from '../icons.js';
import { general, tapScreen } from './people.js';
import { drawCard, mug } from './art.js';
import { TYPES, cardName, extra } from '../../data/cardmode.js';
import { audio } from '../../audio.js';
import * as R from '../../engine/cardmode/run.js';

const OPT = (i, n) => (n > 3 ? { x: 176, y: 88 + i * 41, w: 290, h: 36 } : { x: 176, y: 92 + i * 47, w: 290, h: 41 });
export const event = tapScreen({
  open(run, { leave, exit, save }) { Object.assign(this, { run, leave, exit, save, e: R.eventOf(run.todo[0]), out: null, t: 0, focus: null }); },
  spots() {
    if (this.out) return [{ id: 'on', x: 260, y: 214, w: 120, h: 26, label: 'Go on', main: true, act: () => this.leave() }];
    return [
      ...this.e.options.map((o, i) => ({ id: `o${i}`, ...OPT(i, this.e.options.length), o, main: !i, off: !R.canChoose(this.run, o), act: () => { this.out = R.choose(this.run, o); this.save(); if (this.out) audio.play(this.out.curse ? 'concede' : 'shine'); else this.leave(); } })),
      { id: 'exit', x: 392, y: 6, w: 34, h: 15, label: 'Exit', back: true, act: () => this.exit() },
    ];
  },
  draw(q, p) {
    const { run, e } = this, T = (s, x, y, o = {}) => p.text(s, x, y, { size: 8.4, ...o }), L = this.spots(), work = e.id === 'workshop';
    page(p); banner(p, e.name, 13, 3, 17); coin(p, 444, 14, 6); T(run.coins, W - 12, 8.4, { bold: true, size: 11, align: 'right' });
    panel(p, 14, 44, 148, 206, { tone: work ? '#e4f0e2' : '#efe6f8', edge: COAL, cut: 9, shadow: 3 });
    drawIcon(p, work ? 'node_rest' : 'node_event', 36, 62, 104);
    run.seats.forEach((s, i) => mug(p, general(s.skill, 0), 22 + i * 26.5, 214, 24));
    p.wrap(e.text, 62).slice(0, 3).forEach((l, i) => T(l, 178, 48 + i * 12, { size: 10, max: 286 }));
    if (this.out?.curse) {
      const c = this.out.curse; T('A curse goes into your deck', 320, 92, { bold: true, size: 11, align: 'center' }); drawCard(p, c, { x: 293, y: 110, w: 54, h: 71 });
      T(`${cardName(c)}: ${TYPES[c.type].text}`, 320, 188, { align: 'center', max: 290 }); T('It stays for the run. Training and the shop can take it out.', 320, 199, { align: 'center', max: 290, c: C.dim });
    } else if (this.out) {
      const { card, was, seat } = this.out, who = general(run.seats[seat].skill, 0);
      T(`One of the cards of ${who.short} is gold now`, 320, 98, { bold: true, size: 11, align: 'center' });
      drawCard(p, was, { x: 226, y: 118, w: 50, h: 66 }); T('>', 300, 138, { bold: true, size: 20, align: 'center', c: C.red }); drawCard(p, card, { x: 324, y: 116, w: 54, h: 71 });
      T(`${cardName(card)}: ${extra(card)}`, 320, 194, { align: 'center', max: 290 });
    }
    for (const s of L) {
      const f = this.focus === s.id;
      if (!s.o) { button(p, s, s.label, { focus: f || s.id === 'on', primary: s.id === 'on', size: s.id === 'on' ? 10 : 7.8, name: s.id }); continue; }
      panel(p, s.x, s.y, s.w, s.h, { tone: s.off ? UI.off : f ? UI.lit : WHITE, edge: f ? UI.main : COAL, cut: 7, shadow: 2.2, line: f ? 1.6 : 0.9 });
      const Y = s.y + (s.h < 40 ? 5 : 7); T(s.o.label, s.x + 12, Y, { bold: true, size: 11, c: s.off ? C.dim : C.text }); T(s.o.cure && !run.curses.length ? 'You have no curse in your deck.' : s.o.note, s.x + 12, Y + (s.h < 40 ? 15 : 16), { c: s.off ? C.dim : C.red, size: 8.6, max: s.w - 20 });
    }
  },
});
