// The Skill Coach: one player makes a skill stronger, or learns one of three.
import { List } from './widgets.js';
import { C, D, header, coinsBar, squadLine, playerColor, avatarIcon, portrait, hints, wrapped } from './common.js';
import { WHITE, INK, SLAB, accent } from './theme.js';
import { iconTile, skillSlots } from './icons.js';
import { SKILL_KIND, SKILL_USE } from './tips.js';
import { forgetList, drawForget } from './screens_run.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { SKILLS, SKILL_SLOTS, skillOf } from '../data/skills.js';
import { skillTargets, slotsFull } from '../engine/shop.js';
import { canUpgrade, upgradeSkill, learnInLab } from '../engine/lab.js';
import { completeNode } from '../engine/run.js';

const X = 262, SKIP = 'Skip the lesson';

export const lab = {
  touch() { return this.mode === 'player' ? [] : [['back', 'Back']]; },
  enter(g) { this.p = null; this.mkPlayers(g); },
  mkPlayers(g, idx = 0) {
    this.mode = 'player';
    this.list = new List({ x: 12, y: 62, w: 226, rows: 10, rowH: 17, size: 10,
      items: [...g.run.squad.map((p, i) => ({ text: squadLine(p, i, g.run.formation), right: `${p.skills.length} of ${SKILL_SLOTS} skills`, rightW: 60, color: playerColor(p), icon: avatarIcon(p), p })), { text: SKIP, skip: true }] });
    this.list.idx = Math.min(idx, this.list.items.length - 1);
    this.list.scroll();
  },
  mkOptions(g) {
    const p = this.p, icon = (id) => (r, x, y) => iconTile(r, id, x - 8, y - 7.5, 15, SKILLS[id].color, { tip: false });
    this.mode = 'option';
    this.list = new List({ x: 12, y: 62, w: 226, rows: 9, rowH: 19, size: 10, items: [
      ...p.skills.map((id) => {
        const s = skillOf(p, id), ok = canUpgrade(p, id);
        return { id, up: true, disabled: !ok, icon: icon(id), text: s.name, right: ok ? `x${s.mult} to x${skillOf({ plus: [id] }, id).mult}` : 'At its best', rightW: 80 };
      }),
      ...g.run.lab.skills.map((id) => {
        const ok = skillTargets(g.run, id).some((q) => q.uid === p.uid);
        return { id, disabled: !ok, icon: icon(id), text: `Learn ${SKILLS[id].name}`, right: ok ? (slotsFull(p) ? 'Forgets one' : 'Free slot') : p.skills.includes(id) ? 'Knows it' : 'Not for him', rightW: 60 };
      }),
    ] });
    this.list.idx = Math.max(0, this.list.items.findIndex((it) => !it.disabled));
  },
  finish(g, out) {
    audio.play(out.ok ? 'perk' : 'error');
    if (!out.ok) return;
    fx.sparks(120, 120, accent());
    g.toast(out.msg, D.green);
    g.route();
  },
  event(g, ev) {
    const res = this.list.handle(ev);
    if (res?.cancel) {
      if (this.mode === 'option') this.mkPlayers(g, g.run.squad.indexOf(this.p));
      else if (this.mode === 'forget') this.mkOptions(g);
      return;
    }
    if (res?.ok === undefined) return;
    const it = this.list.items[res.ok];
    if (it.disabled) { audio.play('error'); return; }
    if (it.skip) { audio.play('ok'); completeNode(g.run); g.route(); return; }
    if (this.mode === 'player') { audio.play('ok'); this.p = it.p; this.mkOptions(g); }
    else if (this.mode === 'forget') this.finish(g, learnInLab(g.run, this.p.uid, this.learn, it.id));
    else if (it.up) this.finish(g, upgradeSkill(g.run, this.p.uid, it.id));
    else if (slotsFull(this.p)) { audio.play('ok'); this.learn = it.id; this.mode = 'forget'; this.list = forgetList(this.p, { x: 12, y: 104, w: 226 }); }
    else this.finish(g, learnInLab(g.run, this.p.uid, it.id));
  },
  update() {},
  draw(g, r) {
    header(r, 'Skill Coach', 'One free lesson: a skill gets stronger, or a player learns a new one.');
    coinsBar(g, r);
    if (this.mode === 'forget') drawForget(r, this.list, this.p, this.learn, 12, 46);
    else {
      r.text(this.mode === 'player' ? 'Who takes the lesson?' : `What does ${this.p.name} work on?`, 12, 44, { size: 10.5, bold: true });
      this.list.draw(r);
    }
    r.rect(X, 46, 206, 200, WHITE);
    r.rect(X, 46, 206, 3, accent());
    const p = this.mode === 'player' ? this.list.cur.p : this.p, it = this.list.cur;
    if (p) {
      portrait(r, p, X, 49, 206, 56);
      r.text(p.name, X + 8, 109, { bold: true, size: 12, max: 190 });
      skillSlots(r, p, X + 8, 125, { names: 95, rowH: 15 });
    } else r.text('Nobody needs a lesson today', X + 8, 109, { bold: true, size: 11 });
    r.rect(X + 8, 159, 190, 1, SLAB);
    if (this.mode === 'player') { // what he teaches today
      r.text('He can teach', X + 8, 164, { c: C.dim, size: 7.5 });
      g.run.lab.skills.forEach((id, i) => {
        const y = 175 + i * 22;
        iconTile(r, id, X + 8, y, 18, SKILLS[id].color);
        r.text(SKILLS[id].name, X + 32, y, { bold: true, size: 9.5, max: 160 });
        r.text(`${SKILL_KIND[SKILLS[id].type]} skill, x${SKILLS[id].mult} for ${SKILLS[id].cost} guts`.replace(/^./, (c) => c.toUpperCase()), X + 32, y + 10, { c: C.dim, size: 7.5, max: 160 });
      });
    } else {
      const s = skillOf(p, this.mode === 'forget' ? this.learn : it.id);
      r.text(s.name, X + 8, 164, { bold: true, size: 12, c: INK, max: 190 });
      const y = wrapped(r, s.desc.replace('SIGNATURE. ', ''), X + 8, 181, 46, C.text) + 3;
      wrapped(r, it.up ? 'Each skill can be made stronger once.' : SKILL_USE[s.type], X + 8, y, 46, C.dim);
    }
    hints(r, `{ok}: select${this.mode === 'player' ? '' : '    {back}: back'}`);
  },
};
