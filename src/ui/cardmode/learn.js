// Card mode: your Ace learns something: above the skills to choose from, below what he knows. Pick one; when he is full, tap the one he forgets.
import { drawIcon } from '../icons.js';
import { general, tapScreen } from './people.js';
import { heart, picture } from './art.js';
import { SKILLS } from '../../data/cardmode.js';
import { WHEN } from '../../data/cardskills.js';
import { SLOTS } from '../../engine/cardmode/skills.js';
import { audio } from '../../audio.js';
import * as R from '../../engine/cardmode/run.js';
import { skillSlot } from './club.js';
import { room, purse, keys, board, title, over } from './frame.js';
import { N, txt, lines, plate } from './ink.js';

const BOOK = (i, n) => ({ x: 240 - (n * 156 - 6) / 2 + i * 156, y: 44, w: 150, h: 80 }), SLOT = (i) => ({ x: 92 + (i % 2) * 193, y: 131 + Math.floor(i / 2) * 37, w: 188, h: 35 });

export const learn = tapScreen({
  open(run, { leave, exit, save }) { Object.assign(this, { run, leave, exit, save, pick: null, forget: null, look: null, t: 0, focus: null }); },
  chosen() { return this.run.todo[0]?.skills?.[this.pick] ?? null; },
  press(s) { if (s.off) { audio.play('error'); return; } audio.play(s.cost ? 'coin' : 'ok'); s.act(); if (!s.leaves) this.save(); },
  end() { R.done(this.run); this.save(); this.leave(); },
  spots() {
    const { run } = this, t = run.todo[0], L = [], add = (id, b, act, o = {}) => L.push({ id, ...b, act, ...o }), skill = this.chosen(), full = R.full(run);
    if (!t?.skills) return L;
    t.skills.forEach((s, i) => add(`k${i}`, BOOK(i, t.skills.length), () => { this.pick = i; this.look = null; }, { main: !i && this.pick === null }));
    run.skills.forEach((s, i) => add(`o${i}`, SLOT(i), () => { this.look = s; if (full && i) this.forget = this.forget === i ? null : i; }, { main: !!skill && full && i === 1 && !this.forget }));
    const ready = !!skill && (!full || !!this.forget);
    add('teach', { x: 346, y: 228, w: 128, h: 38 }, () => { if (R.learn(run, skill, this.forget)) this.end(); }, { label: skill && !ready ? 'He is full' : 'Learn it', main: ready, hot: ready, off: !ready, leaves: true });
    add('none', { x: 262, y: 228, w: 80, h: 38 }, () => this.end(), { label: 'Nothing', tone: 'navy', leaves: true });
    if (t.from === 'lab') add('again', { x: 126, y: 228, w: 132, h: 38 }, () => { R.otherSkills(run); this.pick = null; this.forget = null; }, { label: 'Other skills', tone: 'navy', cost: R.COST.again, off: run.coins < R.COST.again });
    add('exit', { x: 6, y: 228, w: 62, h: 38 }, () => this.exit(), { label: 'Exit', tone: 'navy', back: true, leaves: true });
    return L;
  },
  draw(q, r) {
    const { ctx } = r, { run } = this, t = run.todo[0], S = this.spots(), skill = this.chosen(), full = R.full(run), m = general(run.ace, 0);
    if (!t?.skills) return;
    room(r); purse(r, run); title(ctx, !skill ? 'Choose a skill' : full && !this.forget ? 'Tap a skill he forgets' : 'Ready', 320, N.gold);
    t.skills.forEach((s, i) => {
      const b = BOOK(i, t.skills.length), K = SKILLS[s], on = this.pick === i;
      plate(ctx, b.x, b.y, b.w, b.h, { l: 4, r: 4, fill: on ? ['#b46bff', '#5d1fb0'] : ['#26356a', N.navy], rim: on || this.focus === `k${i}` || over(b) ? '#ffffff' : null }); drawIcon(r, K.icon, b.x + 7, b.y + 5, 27);
      txt(ctx, K.name, b.x + 40, b.y + 17, 14.5, { italic: 1, line: 2.8, max: 102 }); txt(ctx, WHEN[K.when], b.x + 40, b.y + 29, 10, { c: on ? '#ffe3a0' : N.dim }); lines(ctx, K.text, 10.2, b.w - 16).slice(0, 4).forEach((l, k) => txt(ctx, l, b.x + 8, b.y + 43 + k * 10, 10.2, { w: 500 }));
    });
    picture(r, m, 'hero', 8, 131, 78, 72); ctx.strokeStyle = N.ink; ctx.lineWidth = 3; ctx.strokeRect(8, 131, 78, 72); txt(ctx, m.short, 47, 190, 13, { align: 'center', italic: 1, line: 3, max: 72 }); for (let i = 0; i < run.hp; i++) heart(ctx, 47 + (i - (run.hp - 1) / 2) * 11, 197, 4.2, '#ff4354', '#ffffff');
    for (let i = 0; i < SLOTS; i++) { const b = SLOT(i), s = run.skills[i]; skillSlot(r, s, b, { own: !i, gone: this.forget === i, next: !s && i === run.skills.length ? skill : null, on: !!s && (this.look === s || this.focus === `o${i}` || over(b)) }); }
    const at = /^o(\d)$/.exec(this.focus ?? ''), id = this.look ?? (at && run.skills[+at[1]]);
    board(ctx, 6, 208, 468, 17); txt(ctx, id ? `${SKILLS[id].name}: ${SKILLS[id].text}` : `Tap a skill he knows to read it. He has room for ${SLOTS}; the first one is his own and stays.`, 14, 220, 10.8, { c: id ? N.text : N.dim, max: 452 });
    keys(r, S, this.focus);
  },
});
