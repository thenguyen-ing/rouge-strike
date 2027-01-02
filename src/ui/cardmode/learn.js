// Card mode: teaching. Above the skills to choose from, below your five; pick a skill, then the man who learns it, and what he forgets if he is full.
import { drawIcon } from '../icons.js';
import { general, tapScreen } from './people.js';
import { picture } from './art.js';
import { SKILLS } from '../../data/cardmode.js';
import { WHEN } from '../../data/cardskills.js';
import { audio } from '../../audio.js';
import * as R from '../../engine/cardmode/run.js';
import { room, purse, keys, board, title, over } from './frame.js';
import { N, fade, txt, lines, plate } from './ink.js';

const BOOK = (i, n) => ({ x: 240 - (n * 156 - 6) / 2 + i * 156, y: 44, w: 150, h: 74 }), MAN = (i) => ({ x: 6 + i * 94, y: 123, w: 91, h: 82 });
const SLOT = (i, k) => ({ x: MAN(i).x + 4 + k * 28, y: MAN(i).y + 44, w: 27, h: 34 });

export const learn = tapScreen({
  open(run, { leave, exit, save }) { Object.assign(this, { run, leave, exit, save, pick: run.todo[0].skills.length === 1 ? 0 : null, man: null, forget: null, look: null, t: 0, focus: null }); },
  chosen() { return this.run.todo[0]?.skills?.[this.pick] ?? null; },
  press(s) { if (s.off) { audio.play('error'); return; } audio.play(s.cost ? 'coin' : 'ok'); s.act(); if (!s.leaves) this.save(); },
  end() { R.done(this.run); this.save(); this.leave(); },
  spots() {
    const { run } = this, t = run.todo[0], L = [], add = (id, b, act, o = {}) => L.push({ id, ...b, act, ...o }), skill = this.chosen();
    if (!t?.skills) return L;
    const may = (i) => skill && !R.cannotLearn(run, i, skill), take = (i) => { if (may(i) && this.man !== i) { this.man = i; this.forget = null; } };
    t.skills.forEach((s, i) => add(`k${i}`, BOOK(i, t.skills.length), () => { this.pick = i; this.look = null; this.forget = null; if (this.man !== null && R.cannotLearn(run, this.man, s)) this.man = null; }, { main: !i && this.pick === null }));
    run.seats.forEach((s, i) => {
      add(`m${i}`, MAN(i), () => { this.look = null; take(i); }, { main: this.man === null && may(i) });
      R.skillsAt(run, i).forEach((k, n) => add(`o${i},${n}`, SLOT(i, n), () => { this.look = k; take(i); if (this.man === i && n && R.full(run, i)) this.forget = n - 1; }));
    });
    const full = this.man !== null && R.full(run, this.man) && this.forget === null, ready = skill && this.man !== null && !full;
    add('teach', { x: 346, y: 228, w: 128, h: 38 }, () => { if (R.learn(run, this.man, skill, this.forget)) this.end(); }, { label: full ? 'He is full' : 'Teach him', main: !!ready, hot: !!ready, off: !ready, leaves: true });
    add('none', { x: 262, y: 228, w: 80, h: 38 }, () => this.end(), { label: 'Nobody', tone: 'navy', leaves: true });
    if (t.from === 'lab') add('again', { x: 126, y: 228, w: 132, h: 38 }, () => { R.otherSkills(run); this.pick = null; this.man = null; this.forget = null; }, { label: 'Other skills', tone: 'navy', cost: R.COST.again, off: run.coins < R.COST.again });
    add('exit', { x: 6, y: 228, w: 62, h: 38 }, () => this.exit(), { label: 'Exit', tone: 'navy', back: true, leaves: true });
    return L;
  },
  draw(q, r) {
    const { ctx } = r, { run } = this, t = run.todo[0], S = this.spots(), lit = (id, b) => this.focus === id || (b && over(b)), skill = this.chosen();
    if (!t?.skills) return;
    room(r); purse(r, run); title(ctx, this.pick === null ? 'Choose a skill' : this.man === null ? 'Who learns it?' : R.full(run, this.man) && this.forget === null ? 'Tap a skill he forgets' : 'Ready', 320, N.gold);
    t.skills.forEach((s, i) => {
      const b = BOOK(i, t.skills.length), K = SKILLS[s], on = this.pick === i;
      plate(ctx, b.x, b.y, b.w, b.h, { l: 4, r: 4, fill: on ? ['#b46bff', '#5d1fb0'] : ['#26356a', N.navy], rim: on || lit(`k${i}`, b) ? '#ffffff' : null }); drawIcon(r, K.icon, b.x + 7, b.y + 5, 27);
      txt(ctx, K.name, b.x + 40, b.y + 17, 14.5, { italic: 1, line: 2.8, max: 102 }); txt(ctx, WHEN[K.when], b.x + 40, b.y + 29, 10, { c: on ? '#ffe3a0' : N.dim }); lines(ctx, K.text, 10.2, b.w - 16).slice(0, 4).forEach((l, k) => txt(ctx, l, b.x + 8, b.y + 42 + k * 10, 10.2, { w: 500 }));
    });
    run.seats.forEach((s, i) => {
      const m = general(s.skill, 0), b = MAN(i), no = skill && R.cannotLearn(run, i, skill), on = this.man === i, own = R.skillsAt(run, i); ctx.save(); if (no) ctx.globalAlpha = 0.5;
      plate(ctx, b.x, b.y, b.w, b.h, { l: 4, r: 4, fill: on ? ['#ff7a5c', '#a3142a'] : ['#26356a', N.navy], rim: on || lit(`m${i}`, b) ? '#ffffff' : null }); picture(r, m, 'hero', b.x + 5, b.y + 4, 36, 37); ctx.strokeStyle = N.ink; ctx.lineWidth = 2; ctx.strokeRect(b.x + 5, b.y + 4, 36, 37); txt(ctx, m.short, b.x + 45, b.y + 19, 13, { italic: 1, line: 2.6, max: 42 }); txt(ctx, m.pos, b.x + 45, b.y + 33, 11, { c: on ? '#ffe3a0' : N.dim });
      for (let k = 0; k < 3; k++) {
        const c = SLOT(i, k), id = own[k], gone = on && k > 0 && this.forget === k - 1, next = on && !id && k === own.length, seen = id && (this.focus === `o${i},${k}` || this.look === id);
        plate(ctx, c.x, c.y, c.w - 2, c.h - 3, { l: 0, r: 0, fill: gone ? '#ff4b55' : next ? ['#ffe28a', '#e39a14'] : id ? '#f4f7ff' : fade(N.ink, 0.45), rim: seen ? N.gold : null }); if (id ?? next) drawIcon(r, SKILLS[id ?? skill].icon, c.x + 2.5, c.y + 5, 20);
      }
      ctx.restore();
    });
    const at = /^o(\d),(\d)$/.exec(this.focus ?? ''), id = this.look ?? (at && R.skillsAt(run, +at[1])[+at[2]]), no = skill && this.man === null ? run.seats.map((_, i) => R.cannotLearn(run, i, skill)).filter(Boolean)[0] : null;
    board(ctx, 6, 208, 468, 17); if (id) { txt(ctx, `${SKILLS[id].name}: ${SKILLS[id].text}`, 14, 220, 10.8, { max: 452 }); } else txt(ctx, no ? `Pale: ${no.toLowerCase()}` : 'Tap an icon to read a skill. The first one is his own and stays.', 14, 220, 10.8, { c: N.dim, max: 452 });
    keys(r, S, this.focus);
  },
});
