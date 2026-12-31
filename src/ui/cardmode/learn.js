// Card mode: teaching. Above the skills to choose from, below your five; pick a skill, then the man who learns it, and what he forgets if he is full.
import { W } from '../renderer.js';
import { C, COAL, UI, WHITE, LINE } from '../theme.js';
import { page, banner, button, panel } from '../chrome.js';
import { posTag } from '../cards.js';
import { coin } from '../common.js';
import { drawIcon } from '../icons.js';
import { general, tapScreen } from './people.js';
import { mug } from './art.js';
import { SKILLS } from '../../data/cardmode.js';
import { WHEN } from '../../data/cardskills.js';
import { audio } from '../../audio.js';
import * as R from '../../engine/cardmode/run.js';

const BOOK = (i, n) => ({ x: 240 - (n * 154 - 6) / 2 + i * 154, y: 34, w: 148, h: 78 }), MAN = (i) => ({ x: 8 + i * 93.4, y: 130, w: 90, h: 80 });
const SLOT = (i, k) => ({ x: MAN(i).x + 5 + k * 27.5, y: MAN(i).y + 34, w: 25, h: 25 });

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
    add('teach', { x: 326, y: 238, w: 146, h: 25 }, () => { if (R.learn(run, this.man, skill, this.forget)) this.end(); }, { label: full ? 'Tap what he forgets' : 'Teach him', primary: true, main: !!ready, off: !ready, leaves: true });
    add('none', { x: 246, y: 241, w: 74, h: 19 }, () => this.end(), { label: 'Nobody', leaves: true });
    if (t.from === 'lab') add('again', { x: 140, y: 241, w: 100, h: 19 }, () => { R.otherSkills(run); this.pick = null; this.man = null; this.forget = null; }, { label: `Other skills: ${R.COST.again}`, cost: 1, off: run.coins < R.COST.again });
    add('exit', { x: 392, y: 6, w: 34, h: 15 }, () => this.exit(), { label: 'Exit', back: true, leaves: true });
    return L;
  },
  draw(q, p) {
    const { run } = this, t = run.todo[0], T = (s, x, y, o = {}) => p.text(s, x, y, { size: 7.8, ...o }), spots = this.spots(), lit = (id) => this.focus === id, skill = this.chosen();
    if (!t?.skills) return;
    page(p); banner(p, 'Teach a skill', 13, 3, 16);
    T(this.pick === null ? 'Choose one skill.' : this.man === null ? 'Who learns it?' : R.full(run, this.man) && this.forget === null ? 'He knows three already: tap one he forgets.' : 'Ready.', 136, 11, { c: C.dim, size: 8.6 });
    coin(p, 444, 14, 6); T(run.coins, W - 12, 8.4, { bold: true, size: 11, align: 'right' });
    t.skills.forEach((s, i) => {
      const b = BOOK(i, t.skills.length), S = SKILLS[s], on = this.pick === i, hot = on || lit(`k${i}`);
      panel(p, b.x, b.y, b.w, b.h, { tone: on ? UI.lit : WHITE, edge: hot ? UI.main : COAL, cut: 7, shadow: 2.6, line: hot ? 1.6 : 0.9 });
      drawIcon(p, S.icon, b.x + 7, b.y + 7, 30); T(S.name, b.x + 43, b.y + 9, { bold: true, size: 11, max: 98 }); T(WHEN[S.when], b.x + 43, b.y + 23, { c: C.red, bold: true, size: 7.6 });
      p.wrap(S.text, 38).slice(0, 4).forEach((l, k) => T(l, b.x + 8, b.y + 42 + k * 8.8, { max: b.w - 14 }));
    });
    p.rect(10, 122, W - 20, 0.8, LINE);
    run.seats.forEach((s, i) => {
      const m = general(s.skill, 0), b = MAN(i), no = skill && R.cannotLearn(run, i, skill), on = this.man === i, hot = on || lit(`m${i}`), own = R.skillsAt(run, i);
      panel(p, b.x, b.y, b.w, b.h, { tone: on ? UI.lit : no ? UI.off : WHITE, edge: hot ? UI.main : COAL, cut: 6, shadow: 2.2, line: hot ? 1.6 : 0.9 });
      p.ctx.save(); if (no) p.ctx.globalAlpha = 0.5; mug(p, m, b.x + 5, b.y + 4, 26); posTag(p, m.pos, b.x + 36, b.y + 6, { w: 17, h: 9 }); T(m.short, b.x + 36, b.y + 18, { bold: true, size: 8.4, max: 50 }); p.ctx.restore();
      for (let k = 0; k < 3; k++) {
        const c = SLOT(i, k), id = own[k], gone = on && k > 0 && this.forget === k - 1, next = on && !id && k === own.length, seen = id && (lit(`o${i},${k}`) || this.look === id);
        panel(p, c.x, c.y, c.w, c.h, { tone: gone ? '#f6c9cc' : next ? UI.sun : id ? WHITE : UI.off, edge: gone || seen ? UI.main : id ? COAL : LINE, cut: 3, shadow: 0, line: 0.8 });
        if (id ?? next) drawIcon(p, SKILLS[id ?? skill].icon, c.x + 3, c.y + 3, 19);
      }
      T(no || (on ? (this.forget !== null ? `Forgets ${SKILLS[own[this.forget + 1]].name}` : R.full(run, i) ? 'Which one goes?' : 'There is room') : SKILLS[s.skill].name), b.x + 5, b.y + 65, { size: 6.8, c: on ? C.red : C.dim, bold: on, max: b.w - 9 });
    });
    const over = /^o(\d),(\d)$/.exec(this.focus ?? ''), id = this.look ?? (over && R.skillsAt(run, +over[1])[+over[2]]);
    if (id) { T(`${SKILLS[id].name}. ${WHEN[SKILLS[id].when]}`, 12, 215, { bold: true, size: 8.4 }); T(SKILLS[id].text, 12, 226, { max: 456 }); } else T('Tap an icon to read the skill. The first one is his own and stays, the other two places are yours to fill.', 12, 218, { c: C.dim, max: 456 });
    for (const s of spots) if (s.label) button(p, s, s.label, { primary: s.primary, disabled: s.off, focus: lit(s.id), size: s.primary ? 10 : 8.4, name: s.id });
  },
});
