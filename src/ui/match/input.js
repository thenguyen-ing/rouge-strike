// Part of the match screen (screens_match.js). Keys, mouse and touch in every mode, and what lies under a point of the screen.
import { confirms } from '../widgets.js';
import { audio } from '../../audio.js';
import { giveTalk } from '../../engine/talks.js';
import { startSecondHalf, useCoach, passTargets } from '../../engine/match.js';
import { isAble } from '../../engine/rules.js';
import { dist, clampPitch } from '../../engine/field.js';
import { px, py, ux, uy, inPitch } from '../pitch.js';
import { view } from '../renderer.js';
import { isTrigger, READY_AFTER } from '../restart.js';
import { inSight } from '../../engine/arena.js';
import { AUTO_WAIT, AUTO_BOX } from './words.js';

export const input = {
  // Two fingers at once: the menu while he has the ball, the next defender while he has not, one step back elsewhere.
  twoFingers(g) {
    if (this.mode !== 'field') return ['atk', 'def', 'skill', 'aim', 'wallpick', 'talk', 'save'].includes(this.mode) ? this.event(g, { type: 'key', action: 'cancel' }) : null;
    if (g.m.poss === 'away') this.switchDefender(g);
    else { audio.play('ok'); this.openFree(g); }
    return null;
  },

  eventWallPick(g, ev) {
    const W_ = this.wp;
    const turn = (d) => { W_.i = (W_.i + d + W_.cands.length) % W_.cands.length; this.est = null; audio.play('move'); };
    if (ev.type === 'key') {
      if (ev.action === 'left' || ev.action === 'up') turn(-1);
      else if (ev.action === 'right' || ev.action === 'down') turn(1);
      else if (ev.action === 'ok') { audio.play('ok'); this.submit(g, { cmd: 'wall', skillId: W_.skillId ?? undefined, target: W_.cands[W_.i] }); }
      else if (ev.action === 'cancel') { audio.play('cancel'); this.openAtk(g); }
    } else if (ev.type === 'char') {
      const k = ev.key.toLowerCase();
      if (k === 'q') turn(-1); else if (k === 'e') turn(1);
    } else if ((ev.type === 'click' || ev.type === 'move') && this.onPitch(ev)) {
      const at = this.sceneAt(ev), on = this.playerAt(g, at.x, at.y);
      const hit = on?.side === 'home' ? W_.cands.indexOf(on.idx) : -1;
      if (hit >= 0 && ev.type === 'move') { if (hit !== W_.i) turn(hit - W_.i); } // hovering shows his card
      else if (hit >= 0 && !confirms(W_, hit, ev)) turn(hit - W_.i); // first tap: his odds
      else if (hit >= 0) { W_.i = hit; audio.play('ok'); this.submit(g, { cmd: 'wall', skillId: W_.skillId ?? undefined, target: W_.cands[hit] }); }
    }
  },

  eventReady(ev) {
    const w = this.wait;
    if (w.blow !== null || w.t < READY_AFTER || !isTrigger(ev)) return;
    w.blow = 0;
    audio.play('whistle');
  },

  event(g, ev) {
    this._g = g;
    if (ev.type === 'move') this.mouse = { x: ev.x, y: ev.y };
    if ((ev.type === 'char' && ev.key.toLowerCase() === 't') || (ev.type === 'click' && this.mode !== 'scene' && !this.tut && this.onAuto(ev))) { this.toggleAuto(g); return null; }
    // the scoreboard is the pause button for a finger
    if (ev.type === 'click' && ev.touch && this.mode !== 'scene' && ev.y < 22 && ev.x < view.l + 200) { g.pause(); return null; }
    if (this.tut?.event(ev, this)) return null;
    if (ev.type === 'two') return this.twoFingers(g);
    if (ev.type === 'char' && ev.key.toLowerCase() === 'v' && this.closable) { audio.play('cancel'); this.closeFree(g); return null; }
    if (g.m.auto && AUTO_WAIT[this.mode] && ev.type !== 'move') return null; // the AI answers this one
    switch (this.mode) {
      case 'field': return this.eventField(g, ev);
      case 'ready': return this.eventReady(ev);
      case 'kick': case 'result': case 'scene': return null; // updateSkip
      case 'aim': return this.eventAim(g, ev);
      case 'wallpick': return this.eventWallPick(g, ev);
      default: return this.eventMenu(g, ev);
    }
  },

  // (a finger needs a little more room)
  onAuto(ev) {
    const { x, y, w, h } = AUTO_BOX, more = ev.touch ? 6 : 0;
    return ev.x >= x - more && ev.x < x + w + more && ev.y >= y - more / 2 && ev.y < y + h + more;
  },

  eventField(g, ev) {
    const m = g.m;
    if (m.auto) return; // a spectator
    if (ev.type === 'key' && ev.action === 'ok' && ev.main) { // with the ball it does nothing here: the menu key opens the menu
      if (m.poss === 'away') this.switchDefender(g);
    } else if (ev.type === 'click' && ev.touch && m.poss === 'away' && this.takeOver(g, ev)) {
      m.f.goto = null; // tapped a teammate: he is the one to defend with now
    } else if (ev.type === 'drag' ? this.onPitch({ x: ev.x0, y: ev.y0 }) : ev.type === 'click' && this.onPitch(ev)) { // he follows a finger
      m.f.goto = clampPitch(this.unitsAt(ev));
    } else if (ev.type === 'char') {
      const k = ev.key.toLowerCase();
      if (k === 'v') { if (m.poss === 'home') { audio.play('ok'); this.openFree(g); } }
      else if (k === 'q' || k === 'e') this.cycleInspect(g, k === 'e' ? 1 : -1);
      else if (k === 'c' && useCoach(m, 'home')) { audio.play('coach'); this.coachToast(g); }
    }
  },

  // A point of the screen (mouse, finger) seen through the camera: in the scene, and in field units.
  sceneAt(ev) { return this.camera.toWorld(ev.x, ev.y); },
  unitsAt(ev) { const p = this.sceneAt(ev); return { x: ux(p.x), y: uy(p.y) }; },
  onPitch(ev) { const p = this.sceneAt(ev); return inPitch(p.x, p.y); },

  takeOver(g, ev) {
    const m = g.m, at = this.sceneAt(ev), on = this.playerAt(g, at.x, at.y);
    if (on?.side !== 'home' || !on.idx || on.idx === m.f.ctrl || !isAble(m, 'home', on.idx)) return false;
    m.f.ctrl = on.idx;
    audio.play('move');
    return true;
  },

  switchDefender(g) {
    const m = g.m, F = m.f;
    const car = F.p.away[m.carrier];
    const order = F.p.home.map((pl, i) => ({ i, d: dist(pl, car) })).filter((o) => o.i !== 0 && isAble(m, 'home', o.i)).sort((a, b) => a.d - b.d);
    if (!order.length) return;
    const cur = order.findIndex((o) => o.i === F.ctrl);
    F.ctrl = order[(cur + 1) % order.length].i;
    audio.play('move');
  },

  cycleInspect(g, d) {
    const all = [];
    for (const s of ['home', 'away']) for (let i = 0; i < g.m[s].field.length; i++) if (!g.m[s].field[i].off) all.push({ side: s, idx: i });
    const cur = this.inspect ? all.findIndex((o) => o.side === this.inspect.side && o.idx === this.inspect.idx) : -1;
    this.inspect = all[(cur + d + all.length) % all.length];
    audio.play('move');
  },

  eventMenu(g, ev) {
    const m = g.m;
    const res = this.list.handle(ev);
    if (!res) return;
    if (res.cancel) {
      if (this.mode === 'talk') { giveTalk(m.home, null); this.openHalf(g); }
      else if (this.mode === 'skill') this.openAtk(g);
      else if (this.mode === 'save') { if (this.saveSkills) this.openSave(g); }
      else if (this.mode === 'def' && this.gkPick) { this.gkPick = null; this.openDef(g); }
      else if (this.closable) this.closeFree(g);
      return;
    }
    if (this.mode === 'talk' && performance.now() - this.list.t0 < 400) return; // the press that skipped the cutscene
    const it = this.list.items[res.ok];
    if (it.disabled) { audio.play('error'); this.msg = it.why || 'NOT AVAILABLE'; return; }
    this.msg = '';
    audio.play('ok');
    switch (this.mode) {
      case 'atk':
        if (m.recv) {
          if (it.id === 'coach') this.useCoachNow(g);
          else if (it.id === 'lay') this.openAim(g, 'lay');
          else this.submit(g, { cmd: it.cmd, skillId: it.skillId });
        } else if (m.set?.type === 'penalty') this.submit(g, { cmd: it.cmd });
        else if (it.id === 'dribble') this.submit(g, { cmd: 'dribble' });
        else if (it.id === 'pass' || it.id === 'long') this.openAim(g, it.id);
        else if (it.id === 'wall') this.openWallPick(g);
        else if (it.id === 'shoot') this.submit(g, { cmd: 'shoot' });
        else if (it.id === 'skill') this.openSkill(g);
        else this.useCoachNow(g);
        break;
      case 'skill': {
        const sk = it.skill;
        if (it.cmd === 'pass' || it.cmd === 'long') this.openAim(g, it.cmd, sk.id);
        else if (it.cmd === 'wall') this.openWallPick(g, sk.id);
        else this.submit(g, { cmd: it.cmd, skillId: sk.id });
        break;
      }
      case 'def':
        if (it.id === 'coach') this.useCoachNow(g);
        else if (it.gk && m.recv.marker != null) { this.gkPick = it.id; this.openDef(g); }
        else if (it.gk) this.submit(g, { cmd: 'press', gk: it.id }); // nobody near the receiver
        else this.submit(g, { cmd: it.id, gk: this.gkPick ?? undefined });
        break;
      case 'save': if (it.id === 'skill') this.openSave(g, true); else this.submitSave(g, it.choice); break;
      case 'talk': giveTalk(m.home, it.talk.id); this.openHalf(g); break;
      case 'half':
        if (res.ok === 0) { startSecondHalf(m, g.run.rng); this.openReady(g, 'kickoff'); }
        else g.go('squad', { match: true });
        break;
      case 'end': this.finish(g); break;
      default: break;
    }
  },

  eventAim(g, ev) {
    const m = g.m;
    const A = this.aim;
    if (ev.type === 'move') {
      const lm = this.aimMouse || { x: -99, y: -99 };
      if (Math.hypot(ev.x - lm.x, ev.y - lm.y) > 2 && this.onPitch(ev)) { Object.assign(A, this.unitsAt(ev), { snap: -1 }); this.aimMouse = { x: ev.x, y: ev.y }; }
    }
    else if (ev.type === 'drag') { // pull the cursor, then tap it
      if (!this.onPitch({ x: ev.x0, y: ev.y0 })) return;
      const p = clampPitch(this.unitsAt(ev));
      Object.assign(A, { x: p.x, y: p.y, snap: -1, armed: 'here' });
    } else if (ev.type === 'click' && ev.touch) { // the first tap aims and shows the odds, a second one there kicks
      if (!this.onPitch(ev)) return;
      const at = this.sceneAt(ev);
      if (A.armed && Math.hypot(px(A.x) - at.x, py(A.y) - at.y) < 18) { this.confirmAim(g); return; }
      Object.assign(A, this.unitsAt(ev), { snap: -1, armed: 'here' });
      audio.play('move');
    } else if (ev.type === 'click') {
      if (this.onPitch(ev)) { Object.assign(A, this.unitsAt(ev)); this.confirmAim(g); }
    } else if (ev.type === 'key') {
      if (ev.action === 'ok') this.confirmAim(g);
      else if (ev.action === 'cancel') { audio.play('cancel'); if (m.recv) this.openRecv(g); else this.openAtk(g); }
    } else if (ev.type === 'char') {
      const k = ev.key.toLowerCase();
      if (k === 'q' || k === 'e') {
        const ts = passTargets(m, 'home').map((o) => o.i);
        const cur = ts.indexOf(A.snap);
        A.snap = ts[(cur + (k === 'e' ? 1 : -1) + ts.length) % ts.length];
        const p = m.f.p.home[A.snap];
        A.x = Math.min(99, p.x + 3);
        A.y = p.y;
        A.armed = 'here';
        audio.play('move');
      }
    }
  },

  confirmAim(g) {
    const A = this.aim;
    audio.play('ok');
    this.submit(g, { cmd: A.cmd, skillId: A.skillId ?? undefined, aim: { x: A.x, y: A.y } });
  },

  // The player under the pass cursor (mouse or keys), or the teammate Q / E jumped to.
  aimedPlayer(g) {
    const A = this.aim;
    if (A.snap >= 0) return { side: 'home', idx: A.snap };
    return this.playerAt(g, px(A.x), py(A.y), 14);
  },

  playerAt(g, X, Y, reach = 12) {
    let best = null;
    for (const side of ['home', 'away']) g.m.f.p[side].forEach((pl, i) => {
      if (g.m[side].field[i].off || (side === 'away' && !inSight(g.m, pl))) return;
      const d = Math.hypot(px(pl.x) - X, py(pl.y) - 4 - Y);
      if (d < reach && (!best || d < best.d)) best = { side, idx: i, d };
    });
    return best;
  },
};
