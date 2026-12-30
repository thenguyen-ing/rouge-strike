// Part of the match screen (screens_match.js). Menus: what the cards of every mode are and what choosing one does (`submit` plays the exchange in the engine).
import { D } from '../theme.js';
import { audio } from '../../audio.js';
import { SKILLS } from '../../data/skills.js';
import { COACHES } from '../../data/coaches.js';
import {
  step, useCoach, canShoot, usableSkills, beginBattle, wallPartner, passTargets, passRange, actionCost, BASE_COST, skillCost, receptionCmds,
  setCmds, cmdOfSkill, saveStat, saveSkills, canHold, recvSkills,
} from '../../engine/match.js';
import { isAble } from '../../engine/rules.js';
import { dist } from '../../engine/field.js';
import { estimateAttack, estimateDefense, estimateSave, countersOf } from '../../engine/preview.js';
import { makeAnim } from '../match_anim.js';
import { coachItem, pct, pctColor, CMD_NAME, nameOf } from './words.js';

export const menus = {
  // `fromAi`: he plays the ball with nobody in front of him. No menu then: whoever is in its path goes for it by himself.
  startBattle(g, { def = null, fromAi = false } = {}) {
    const m = g.m;
    this.free = false;
    if (fromAi) { this.submit(g, { cmd: 'auto' }); return; }
    beginBattle(m, g.run.rng, def);
    this.camera.bump(0.018);
    audio.play('dribble');
    if (m.poss === 'home') this.openAtk(g); else this.openDef(g);
    this.tut?.onBattle(this);
  },

  openFree(g) {
    const m = g.m;
    if (m.poss !== 'home') return;
    beginBattle(m, g.run.rng, null);
    this.free = true;
    this.openAtk(g);
  },

  // a menu the player opened himself (V), not a face-off, a reception or a set piece
  get closable() { return this.free && !this._g.m.set && ['atk', 'skill', 'aim', 'wallpick'].includes(this.mode); },

  closeFree(g) {
    g.m.eng = null;
    g.m.open = false; // the countdown goes on where it was
    this.mode = 'field';
    this.free = false;
    this.msg = '';
  },

  openAtk(g) {
    const m = g.m;
    this.mode = 'atk';
    const c = m.home.field[m.carrier];
    const gk = c.pos === 'GK';
    const sk = usableSkills(m, 'home');
    const partner = wallPartner(m, 'home');
    const corner = m.set?.type === 'corner';
    const odds = (cmd) => estimateAttack(m, { cmd }).p;
    const items = [
      { id: 'dribble', text: 'DRIBBLE', disabled: gk || this.free, why: gk ? 'KEEPERS CANNOT' : 'NEEDS A DEFENDER' },
      { id: 'pass', text: 'SHORT PASS', right: 'Aim' },
      { id: 'long', text: 'LONG PASS', right: 'Aim' },
      { id: 'wall', text: 'ONE-TWO', disabled: gk || !!m.set || partner === null, why: gk ? 'KEEPERS CANNOT' : m.set ? 'NOT FROM A SET PIECE' : 'NO TEAMMATE CLOSE' },
      { id: 'shoot', text: 'SHOOT', disabled: gk || !canShoot(m) || corner, why: corner ? 'NOT FROM A CORNER' : 'TOO FAR FROM GOAL' },
      { id: 'skill', text: 'SKILL', disabled: gk || !sk.some((u) => u.ok), why: 'NO USABLE SKILL' },
      coachItem(m),
    ];
    for (const it of items) {
      if (BASE_COST[it.id]) it.cost = actionCost(m.home, it.id);
      if (['dribble', 'wall', 'shoot'].includes(it.id) && !it.disabled) {
        const p = odds(it.id);
        it.right = pct(p);
        it.rightColor = pctColor(p);
      }
    }
    this.mk(items);
  },

  // A foul or a ball behind: the menu opens straight away, nobody runs in between.
  announceSet(g) {
    const m = g.m;
    this.free = m.set.type !== 'penalty'; // no defender to take on
    if (m.poss === 'home') this.openSet(g);
    else { m.f.ctrl = m.set.marker; this.openDef(g); }
  },

  openSet(g) {
    const m = g.m;
    this.mode = 'atk';
    m.f.ctrl = m.carrier;
    if (m.set.type !== 'penalty') { this.openAtk(g); return; }
    this.mk(setCmds(m).map((cmd) => {
      const p = estimateAttack(m, { cmd }).p;
      return { id: cmd, cmd, text: CMD_NAME[cmd], cost: actionCost(m.home, cmd), right: pct(p), rightColor: pctColor(p) };
    }));
  },

  // A pass has reached the box: the receiver plays the ball before the turn is over.
  openRecv(g) {
    const m = g.m;
    const high = m.recv.height === 'high';
    this.free = false;
    this.gkPick = null;
    if (m.poss === 'away') { // the keeper decides first, then the marker, if there is one
      this.openDef(g);
      return;
    }
    this.mode = 'atk';
    m.f.ctrl = m.carrier;
    const skills = recvSkills(m, 'home');
    const items = [];
    for (const cmd of receptionCmds(m)) {
      const text = high && cmd === 'trap' ? 'CHEST TRAP' : high && cmd === 'lay' ? 'HEAD IT ON' : CMD_NAME[cmd];
      items.push({ id: cmd, cmd, text, cost: actionCost(m.home, cmd), right: cmd === 'lay' ? 'Aim' : undefined });
      for (const u of skills) {
        if (u.cmd === cmd) items.push({ id: `${cmd}:${u.skill.id}`, cmd, skillId: u.skill.id, skill: u.skill, text: u.skill.name, cost: actionCost(m.home, cmd) + u.cost, disabled: !u.ok, why: u.why });
      }
    }
    for (const it of items) {
      if (it.disabled || it.cmd === 'lay') continue;
      const p = estimateAttack(m, { cmd: it.cmd, skillId: it.skillId }).p;
      it.right = pct(p);
      it.rightColor = pctColor(p);
    }
    items.push(coachItem(m));
    this.mk(items);
  },

  // the ball is on its way down to somebody (the scoreboard says HIGH / LOW BALL)
  announceRecv(g) {
    audio.play('dribble');
    this.openRecv(g);
  },

  openDef(g) {
    const m = g.m;
    this.mode = 'def';
    if (!m.recv) this.gkPick = null;
    else if (!this.gkPick) { this.openKeeper(g); return; }
    else m.f.ctrl = m.recv.marker;
    const items = countersOf(m).map((id) => {
      const text = nameOf(m, id);
      const e = estimateDefense(m, id, { gk: this.gkPick ?? 'stay' });
      return { id, text, cost: e.cost, right: pct(e.stop), rightColor: pctColor(e.stop) };
    });
    if (canHold(m)) { const e = estimateDefense(m, 'hold', { gk: this.gkPick ?? 'stay' }); items.push({ id: 'hold', text: CMD_NAME.hold, right: pct(e.stop), rightColor: pctColor(e.stop) }); }
    items.push(coachItem(m));
    this.mk(items);
  },

  // A shot has come through to our keeper: time stands still until you have chosen.
  openSave(g, skills = false) {
    const m = g.m, list = saveSkills(m), best = saveStat(m.home.field[0]) === 'pun' ? 'punch' : 'catch';
    this.mode = 'save';
    this.saveSkills = skills;
    const card = (it, choice) => { const e = estimateSave(m, choice); return { ...it, choice, e, right: pct(e.stop), rightColor: pctColor(e.stop) }; };
    this.mk(skills ? list.map(({ skill, cost, ok }) => card({ id: skill.id, text: skill.name, skill, cost, disabled: !ok, why: 'NO GUTS' }, { cmd: best, skillId: skill.id }))
      : [...['catch', 'punch'].map((id) => card({ id, text: CMD_NAME[id] }, { cmd: id })), { id: 'skill', text: 'SKILL', right: 'Choose', disabled: !list.some((s) => s.ok), why: list.length ? 'NO GUTS' : 'HE KNOWS NO SAVE' }]);
    if (!skills && best === 'punch') this.list.idx = 1;
  },

  // The same picture goes on from where it stopped, now that the end is known.
  submitSave(g, choice) {
    const was = this.an;
    this.submit(g, choice);
    if (was) Object.assign(this.an, { t: was.t, fired: was.fired, trail: was.trail, cam: was.cam });
  },

  // a match that was left with the ball in front of the keeper
  resumeSave(g) {
    const an = makeAnim(g.m, g.m.save.res);
    Object.assign(an, { score: { ...g.m.score }, skipped: true, t: an.askAt - 0.05 });
    this.an = an;
    this.tick(0.05);
    an.skipped = false;
  },

  // A ball in our box: does the keeper come out for it? The odds count on the marker's best answer.
  openKeeper(g) {
    const m = g.m, marked = m.recv.marker != null, gk = m.home.field[0];
    if (m.f.p.home[0].stun > 0 && marked) { this.gkPick = 'stay'; this.openDef(g); return; } // he is on the ground: it is up to the marker
    m.f.ctrl = 0;
    const punch = gk.skills.map((id) => SKILLS[id]).find((s) => s.type === 'rush' && gk.guts >= skillCost(m.home, s));
    this.mk([...(m.f.p.home[0].stun > 0 ? ['stay'] : ['rush', 'stay']).map((id) => {
      const all = (marked ? countersOf(m) : ['press']).map((c) => estimateDefense(m, c, { gk: id }));
      const e = all.reduce((a, b) => (b.stop > a.stop ? b : a));
      return { id, gk: true, e, text: id === 'rush' && punch ? punch.name : CMD_NAME[id], cost: id === 'rush' ? actionCost(m.home, 'rush') + (punch ? skillCost(m.home, punch) : 0) : 0, right: pct(e.stop), rightColor: pctColor(e.stop) };
    }), coachItem(m)]);
    if (this.list.items[1].e?.stop > this.list.items[0].e.stop) this.list.idx = 1;
  },

  openSkill(g) {
    const m = g.m;
    this.mode = 'skill';
    this.mk(usableSkills(m, 'home').map((u) => {
      const cmd = cmdOfSkill(u.skill), aimed = cmd === 'pass' || cmd === 'long';
      const no = this.free && cmd === 'dribble' ? 'NEEDS A DEFENDER' : m.set && cmd === 'wall' ? 'NOT FROM A SET PIECE' : m.set?.type === 'corner' && cmd === 'shoot' ? 'NOT FROM A CORNER' : '';
      let right = 'Aim', rc;
      if (u.ok && !no && !aimed) {
        const e = estimateAttack(m, { cmd, skillId: u.skill.id });
        right = pct(e.p);
        rc = pctColor(e.p);
      } else if (!aimed) right = '';
      return { id: u.skill.id, text: u.skill.name, cost: actionCost(m.home, cmd) + u.cost, right, rightColor: rc, disabled: !u.ok || !!no, why: u.why || no, skill: u.skill, cmd };
    }));
  },

  openAim(g, cmd, skillId = null) {
    const m = g.m;
    const c = m.f.p.home[m.carrier];
    // start the cursor on the most advanced teammate that is in range
    const t = passTargets(m, 'home').map((o) => o.pos).sort((a, b) => b.x - a.x)[0];
    const r0 = passRange(cmd, skillId ? SKILLS[skillId] : null);
    const start = t && dist(t, c) <= r0 ? { x: t.x + 3, y: t.y } : { x: Math.min(98, c.x + 20), y: c.y };
    this.aim = { cmd, skillId, x: start.x, y: start.y, snap: -1, armed: null };
    this.mode = 'aim';
    this.aimMouse = { ...this.mouse };
    this.est = null;
    this.estKey = null;
    this.estAt = 0;
  },

  openWallPick(g, skillId = null) {
    const m = g.m;
    const c = m.f.p.home[m.carrier];
    const cands = m.home.field.map((_, i) => i).filter((i) => i && i !== m.carrier && isAble(m, 'home', i) && dist(m.f.p.home[i], c) <= 38)
      .sort((a, b) => dist(m.f.p.home[a], c) - dist(m.f.p.home[b], c));
    if (!cands.length) { this.msg = 'NO TEAMMATE CLOSE'; return; }
    this.wp = { skillId, cands, i: 0 };
    this.mode = 'wallpick';
    this.est = null;
  },

  coachToast(g) {
    const c = COACHES[g.m.home.coach];
    g.toast(c.done, D.green);
  },

  useCoachNow(g) {
    if (useCoach(g.m, 'home')) {
      audio.play('coach');
      this.coachToast(g);
      if (this.mode === 'atk') { if (g.m.recv) this.openRecv(g); else if (g.m.set) this.openSet(g); else this.openAtk(g); } else if (this.mode === 'def') this.openDef(g);
    }
  },

  submit(g, choice) {
    const m = g.m;
    const scoreBefore = { ...m.score };
    const res = step(m, choice, g.run.rng);
    if (!res) return;
    g.autosave(); // decided, whatever the player does during the animation
    if (res.held) { // he ran on: nothing to see, play goes on in the same turn
      this.mk([]);
      this.mode = 'field';
      return;
    }
    this.mode = 'result';
    this.an = makeAnim(m, res);
    this.an.cam = { x: this.camera.x, y: this.camera.y, z: this.camera.z }; // it moves on from where it is
    this.an.score = scoreBefore;
    this.over = null;
    audio.play(res.shot ? 'shoot' : res.cmd === 'long' || res.cmd === 'wall' || res.path ? 'pass' : res.height ? 'dribble' : res.cmd);
    if (res.skillId || res.dSkillId) audio.play('coach');
    if (res.side === 'home' ? res.skillId : res.dSkillId) audio.skillMusic(); // one of yours
    this.mk([]);
    m.f.goto = null;
  },
};
