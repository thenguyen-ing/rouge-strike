// Card mode: something happens on the way (data/cardevents.js): a text, two to four answers, and what chance has made of it.
import { drawIcon } from '../icons.js';
import { general, tapScreen } from './people.js';
import { drawCard, heart, mug } from './art.js';
import { TYPES, cardName, extra } from '../../data/cardmode.js';
import { audio } from '../../audio.js';
import * as R from '../../engine/cardmode/run.js';
import { room, purse, keys, board, title, over } from './frame.js';
import { N, txt, lines, plate, glow } from './ink.js';

const OPT = (i, n) => ({ x: 174, y: (n > 3 ? 84 : 92) + i * (n > 3 ? 42 : 48), w: 298, h: n > 3 ? 39 : 43 });
export const event = tapScreen({
  open(run, { leave, exit, save }) { Object.assign(this, { run, leave, exit, save, e: R.eventOf(run.todo[0]), out: null, t: 0, focus: null }); },
  spots() {
    if (this.out) return [{ id: 'on', x: 350, y: 226, w: 124, h: 40, label: 'Go on', main: true, hot: true, act: () => this.leave() }];
    return [
      ...this.e.options.map((o, i) => ({ id: `o${i}`, ...OPT(i, this.e.options.length), o, main: !i, off: !R.canChoose(this.run, o), act: () => { this.out = R.choose(this.run, o); this.save(); if (this.out) audio.play(this.out.curse ? 'concede' : 'shine'); else this.leave(); } })),
      { id: 'exit', x: 270, y: 4, w: 62, h: 36, label: 'Exit', tone: 'navy', back: true, act: () => this.exit() },
    ];
  },
  draw(q, r) {
    const { ctx } = r, { run, e } = this, L = this.spots(), work = e.id === 'workshop'; room(r, 0.25); purse(r, run); title(ctx, e.name, 250, N.gold);
    board(ctx, 8, 46, 156, 216, { fill: work ? ['#2f8a5c', '#0c3a2a'] : ['#6a3aa8', '#1d0f3a'] }); glow(ctx, 86, 124, 86, work ? '#8dffb4' : '#c58bff', 0.6); drawIcon(r, work ? 'node_rest' : 'node_event', 30, 66, 112);
    mug(r, general(run.ace, 0), 14, 222, 34); txt(ctx, general(run.ace, 0).short, 56, 236, 14, { italic: 1, line: 3, max: 100 }); for (let i = 0; i < run.hp; i++) heart(ctx, 62 + i * 14, 248, 5.4, '#ff4354', '#ffffff');
    lines(ctx, e.text, 12.5, 292).slice(0, 3).forEach((l, i) => txt(ctx, l, 176, 58 + i * 13.5, 12.5, { w: 500, line: 2.6 }));
    const say = (a, b, y) => { txt(ctx, a, 320, 104, 18, { align: 'center', italic: 1, line: 4, max: 290 }); lines(ctx, b, 12, 280).slice(0, 3).forEach((s, i) => txt(ctx, s, 320, y + i * 13, 12, { align: 'center', line: 2.8 })); };
    if (this.out?.curse) { const c = this.out.curse; say('A curse goes into your deck', `${cardName(c)}: ${TYPES[c.type].text} Training and the shop can take it out.`, 212); drawCard(r, c, { x: 288, y: 110, w: 64, h: 90 }); } else if (this.out) {
      const { card, was } = this.out; say('One of your cards is special now', `${cardName(card)}: ${extra(card)}`, 212); drawCard(r, was, { x: 232, y: 112, w: 60, h: 84 }); drawCard(r, card, { x: 342, y: 110, w: 64, h: 90 }, { lit: N.gold }); ctx.beginPath(); for (const [u, v] of [[306, 142], [326, 154], [306, 166]]) ctx.lineTo(u, v); ctx.closePath(); ctx.strokeStyle = N.ink; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = N.gold; ctx.fill();
    }
    for (const s of L) if (s.o) {
      const on = (this.focus === s.id || over(s)) && !s.off; ctx.save(); if (s.off) ctx.globalAlpha = 0.5; plate(ctx, s.x, s.y, s.w, s.h, { l: 6, r: 6, fill: on ? ['#ff7a5c', '#a3142a'] : ['#2c3c70', '#141f42'], rim: on ? '#ffffff' : null, brush: on });
      txt(ctx, s.o.label, s.x + 16, s.y + 17, 15.5, { italic: 1, line: 3, max: 268 }); txt(ctx, s.o.cure && !run.curses.length ? 'You have no curse in your deck.' : s.o.note, s.x + 15, s.y + s.h - 8.5, 11.5, { c: on ? '#ffe3a0' : N.gold, max: 272 }); ctx.restore();
    }
    keys(r, L, this.focus);
  },
});
