// The Skill Coach: one player makes a skill stronger, or learns one of three.
import { List, Cards } from './widgets.js';
import { C, D, header, coinsBar, squadLine, playerColor, avatarIcon, portrait, hints, wrapped, sprite } from './common.js';
import { UI, WHITE, SLAB, FAINT, OPP, accent } from './theme.js';
import { panel } from './chrome.js';
import { homeKit } from './kits.js';
import { lookOf } from './look.js';
import { iconTile, skillSlots } from './icons.js';
import { SKILL_USE } from './tips.js';
import { forgetList, drawForget } from './screens_run.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { kindName } from '../data/skill_kinds.js';
import { SKILLS, SKILL_SLOTS, skillOf, canLearn } from '../data/skills.js';
import { skillTargets, slotsFull } from '../engine/shop.js';
import { canUpgrade, DUEL, startDuel, answerDuel, finishDuel, duelOver, duelWins, isSigPlan, duelNeed } from '../engine/lab.js';
import { completeNode } from '../engine/run.js';

const goesOn = (ev) => ev.type === 'click' || (ev.type === 'key' && ev.action === 'ok' && !ev.repeat);
const NAME = { dribble: 'Dribble', pass: 'Pass', shoot: 'Shot' };
const X = 262, SKIP = 'Skip the lesson';

export const lab = {
  touch() { return ['player', 'duel', 'verdict'].includes(this.mode) ? [] : [['back', 'Back']]; },
  enter(g) {
    this.p = null;
    this.t = 0;
    this.said = null;
    if (g.run.lab.duel) this.mkDuel(g); else this.mkPlayers(g); // back in the middle of it
  },
  mkPlayers(g, idx = 0) {
    this.mode = 'player';
    this.list = new List({ x: 12, y: 60, w: 232, rows: 10, rowH: 18, size: 9.6,
      items: [...g.run.squad.map((p, i) => ({ text: squadLine(p, i, g.run.formation), right: `${p.skills.length} of ${SKILL_SLOTS} skills`, rightW: 60, color: playerColor(p), icon: avatarIcon(p), p })), { text: SKIP, skip: true }] });
    this.list.idx = Math.min(idx, this.list.items.length - 1);
    this.list.scroll();
  },
  mkOptions(g) {
    const p = this.p, icon = (id) => (r, x, y) => iconTile(r, id, x - 8, y - 7.5, 15, SKILLS[id].color, { tip: false });
    this.mode = 'option';
    this.list = new List({ x: 12, y: 60, w: 232, rows: 9, rowH: 20, size: 9.6, items: [
      ...p.skills.map((id) => {
        const s = skillOf(p, id), ok = canUpgrade(p, id);
        return { id, up: true, disabled: !ok, icon: icon(id), text: s.name, right: ok ? `x${s.mult} to x${skillOf({ plus: [id] }, id).mult}` : 'At its best', rightW: 80 };
      }),
      ...g.run.lab.skills.map((id) => {
        const ok = skillTargets(g.run, id).some((q) => q.uid === p.uid);
        return { id, disabled: !ok, icon: icon(id), text: `Learn ${SKILLS[id].name}`, right: ok ? (slotsFull(p) ? 'Forgets one' : 'Free slot') : p.skills.includes(id) ? 'Knows it' : canLearn(p, SKILLS[id]) ? 'Not for him' : `Rank ${SKILLS[id].rank}: too high`, rightW: 60 };
      }),
      ...(g.run.lab.sig?.uid === p.uid && !p.skills.includes(g.run.lab.sig.id) ? [{ id: g.run.lab.sig.id, icon: icon(g.run.lab.sig.id), text: `Learn ${SKILLS[g.run.lab.sig.id].name}`, right: slotsFull(p) ? 'His own, forgets one' : 'His own', rightW: 76 }] : []),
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
    if (this.mode === 'verdict') { if (goesOn(ev)) this.end(g); return; }
    if (this.mode === 'duel') { this.duelEvent(g, ev); return; }
    const res = this.list.handle(ev);
    if (res?.cancel) {
      if (this.mode === 'how') { this.mkOptions(g); return; }
      if (this.mode === 'option') this.mkPlayers(g, g.run.squad.indexOf(this.p));
      else if (this.mode === 'forget') this.mkOptions(g);
      return;
    }
    if (res?.ok === undefined) return;
    const it = this.list.items[res.ok];
    if (it.disabled) { audio.play('error'); return; }
    if (it.skip) { audio.play('ok'); completeNode(g.run); g.route(); return; }
    if (this.mode === 'how') {
      audio.play('ok');
      startDuel(g.run, this.plan);
      if (it.pay) this.finish(g, finishDuel(g.run, { pay: true })); else this.mkDuel(g);
      return;
    }
    if (this.mode === 'player') { audio.play('ok'); this.p = it.p; this.mkOptions(g); }
    else if (this.mode === 'forget') this.ask(g, { uid: this.p.uid, id: this.learn, up: false, forget: it.id });
    else if (it.up) this.ask(g, { uid: this.p.uid, id: it.id, up: true, forget: null });
    else if (slotsFull(this.p)) { audio.play('ok'); this.learn = it.id; this.mode = 'forget'; this.list = forgetList(this.p, { x: 12, y: 104, w: 226 }); }
    else this.ask(g, { uid: this.p.uid, id: it.id, up: false, forget: null });
  },
  update(g, dt) { this.t += dt; },

  // ---- the duel ----
  ask(g, plan) {
    audio.play('ok');
    this.plan = plan;
    this.mode = 'how';
    this.list = new Cards({ x: 12, y: 176, w: 238, h: 62, gap: 6, items: [
      { text: 'Beat the coach', desc: isSigPlan(plan) ? `A signature takes all ${DUEL.rounds} rounds.` : `${DUEL.need} of ${DUEL.rounds} rounds. All ${DUEL.rounds}: +${DUEL.bonus} to every stat too.` },
      { text: `Pay ${DUEL.fee} coins`, desc: isSigPlan(plan) ? 'A signature is not for sale.' : 'The lesson without the duel.', pay: true, disabled: isSigPlan(plan) || g.run.coins < DUEL.fee },
    ] });
  },
  mkDuel(g) {
    const d = g.run.lab.duel;
    this.p = g.run.squad.find((p) => p.uid === d.plan.uid);
    this.mode = duelOver(d) ? 'verdict' : 'duel';
    this.t = 0;
    this.list = new Cards({ x: 12, y: 182, w: 456, h: 56, gap: 6, items: [['tackle', 'Tackle', 'Stops a dribble'], ['intercept', 'Intercept', 'Stops a pass'], ['block', 'Block', 'Stops a shot']].map(([id, text, desc]) => ({ id, text, desc })) });
  },
  duelEvent(g, ev) {
    if (this.said) { // look at what happened, then the next round
      if (this.t > 0.5 && goesOn(ev)) { this.said = null; this.mkDuel(g); }
      return;
    }
    const res = this.list.handle(ev);
    if (res?.ok === undefined) return;
    this.said = answerDuel(g.run, this.list.items[res.ok].id);
    this.t = 0;
    audio.play(this.said.won ? 'tackle' : 'dribble');
    if (this.said.won) fx.sparks(270, 120, accent());
  },
  end(g) {
    const out = finishDuel(g.run);
    if (!out.lost) { this.finish(g, out); return; }
    audio.play('error');
    g.toast(out.msg, D.red);
    g.route();
  },
  drawDuel(g, r) {
    const d = g.run.lab.duel, n = d.won.length, now = this.said ? d.rounds[n - 1] : d.rounds[n], over = this.mode === 'verdict';
    panel(r, 12, 42, 456, 134, { cut: 12, shadow: 3, top: C.gold, tone: ['#1f6a43', '#0c2c22'] });
    for (let i = 0; i < DUEL.rounds; i++) { // the rounds so far
      const done = i < n, x = 24 + i * 40;
      panel(r, x, 54, 36, 24, { tone: done ? (d.won[i] ? UI.green : UI.red) : UI.off, edge: i === n ? C.gold : 'rgba(255,255,255,0.3)', cut: 4, shadow: 1.5 });
      r.text(done ? NAME[d.rounds[i].move] : `${i + 1}`, x + 18, 61, { c: done ? WHITE : C.dim, size: 8, bold: true, align: 'center', max: 34 });
    }
    const pose = over ? 'stand' : this.said ? { dribble: 'run', pass: 'kick', shoot: 'kick' }[now.move] : { dribble: 'run', pass: 'stand', shoot: 'wind' }[now.tell];
    const man = (x, kit, look, dir, p) => { r.ctx.save(); r.ctx.translate(x, 146); r.ctx.scale(5, 5); sprite(r, 0, 0, kit, { look, dir, pose: p, frame: Math.floor(this.t * 8), age: this.t, noShadow: true }); r.ctx.restore(); };
    man(210, homeKit(), lookOf(this.p), 1, this.said?.won ? 'slide' : 'stand');
    man(330, OPP, lookOf({ name: 'Skill Coach', pos: 'MF' }), -1, pose);
    const say = (text, note, c) => {
      r.text(text, 24, 98, { c, size: 17, bold: true, max: 140 });
      r.text(note, 24, 120, { c: D.dim, size: 9, max: 150 });
      hints(r, '{tap}: continue');
    };
    if (over) {
      const w = duelWins(d);
      if (w < duelNeed(d.plan)) say('The coach wins', isSigPlan(d.plan) ? 'His own skill takes all three' : 'No lesson this time', D.red);
      else say(w === DUEL.rounds ? 'Perfect!' : 'Lesson earned', w === DUEL.rounds && !isSigPlan(d.plan) ? `and +${DUEL.bonus} to every stat` : `${w} of ${DUEL.rounds} rounds`, D.green);
      return;
    }
    if (this.said) { say(this.said.won ? 'You read him!' : 'He got past you', `It was a ${NAME[now.move].toLowerCase()}`, this.said.won ? D.green : D.red); return; }
    r.text('It looks like a', 370, 84, { c: D.dim, size: 8 });
    r.text(NAME[now.tell], 370, 94, { c: WHITE, size: 18, bold: true });
    r.text(`true ${Math.round(DUEL.tell * 100)}% of the time`, 370, 116, { c: D.dim, size: 7.5 });
    r.text('He never makes the', 24, 98, { c: WHITE, size: 9, bold: true });
    r.text('same move twice running.', 24, 109, { c: WHITE, size: 9, bold: true });
    if (n) r.text(`Last one: ${NAME[d.rounds[n - 1].move].toLowerCase()}`, 24, 124, { c: D.gold, size: 8.5, bold: true });
    this.drawChoices(r);
    hints(r, 'Left / Right: choose    {ok}: call it');
  },
  drawChoices(r) {
    this.list.draw(r, (it, b, sel) => {
      const c = it.disabled ? FAINT : sel ? WHITE : C.text;
      r.text(it.text, b.x + 9, b.y + 9, { c, size: 12, bold: true, max: b.w - 14 });
      r.wrap(it.desc, Math.floor(b.w / 4.2)).slice(0, 3).forEach((l, i) => r.text(l, b.x + 9, b.y + 26 + i * 9.5, { c: it.disabled ? FAINT : sel ? D.dim : C.dim, max: b.w - 14 }));
    });
  },

  draw(g, r) {
    header(r, 'Skill Coach', 'One free lesson: a skill gets stronger, or a player learns a new one.');
    coinsBar(g, r);
    if (this.mode === 'duel' || this.mode === 'verdict') { this.drawDuel(g, r); return; }
    if (this.mode === 'how') {
      r.text('How do you want the lesson?', 12, 43, { size: 10.5, bold: true, c: C.gold });
      wrapped(r, `The coach attacks ${DUEL.rounds} times and you call the counter. What his body says is true ${Math.round(DUEL.tell * 100)}% of the time, and he never makes the same move twice running. Lose, and there is no lesson.`, 12, 62, 50, C.dim);
      this.drawChoices(r);
    } else if (this.mode === 'forget') drawForget(r, this.list, this.p, this.learn, 12, 46);
    else {
      r.text(this.mode === 'player' ? 'Who takes the lesson?' : `What does ${this.p.name} work on?`, 12, 43, { size: 10.5, bold: true, c: C.gold });
      this.list.draw(r);
    }
    panel(r, X, 44, 206, 204, { cut: 10, shadow: 3, top: C.gold });
    const p = this.mode === 'player' ? this.list.cur.p : this.p, it = this.mode === 'how' ? this.plan : this.list.cur;
    if (p) {
      portrait(r, p, X + 1, 54, 204, 51);
      r.text(p.name, X + 8, 109, { bold: true, size: 12, max: 190 });
      skillSlots(r, p, X + 8, 125, { names: 95, rowH: 15 });
    } else r.text('Nobody needs a lesson today', X + 8, 109, { bold: true, size: 11 });
    r.rect(X + 8, 159, 190, 1, SLAB);
    if (this.mode === 'player') { // what he teaches today
      r.text('He can teach', X + 8, 164, { c: C.dim, size: 7.5 });
      const { skills, sig } = g.run.lab, star = sig && g.run.squad.find((q) => q.uid === sig.uid), step = star ? 18.4 : 22;
      [...skills, ...(star ? [sig.id] : [])].forEach((id, i) => {
        const y = (star ? 172.5 : 175) + i * step;
        iconTile(r, id, X + 8, y, star ? 16 : 18, SKILLS[id].color);
        r.text(SKILLS[id].name, X + 32, y - (star ? 1.5 : 0), { bold: true, size: star ? 8.5 : 9.5, max: 160 });
        if (i === skills.length) r.text(`Signature, only for ${star.name}`, X + 32, y + 8.5, { c: C.gold, size: 7.5, bold: true, max: 160 });
        else r.text(`${kindName(SKILLS[id])} skill, x${SKILLS[id].mult} for ${SKILLS[id].cost} guts`.replace(/^./, (c) => c.toUpperCase()), X + 32, y + (star ? 8.5 : 10), { c: C.dim, size: 7.5, max: 160 });
      });
    } else {
      const s = skillOf(p, this.mode === 'forget' ? this.learn : it.id);
      r.text(s.name, X + 8, 164, { bold: true, size: 12, c: C.text, max: 190 });
      const y = wrapped(r, s.desc.replace('SIGNATURE. ', ''), X + 8, 181, 46, C.text) + 3;
      wrapped(r, it.up ? 'Each skill can be made stronger once.' : SKILL_USE[s.type], X + 8, y, 46, C.dim);
    }
    hints(r, `{ok}: select${this.mode === 'player' ? '' : '    {back}: back'}`);
  },
};
