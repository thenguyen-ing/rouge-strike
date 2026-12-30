// Part of the match screen (screens_match.js). What comes after an exchange: the clock of an animation and its sounds, cutscenes, waiting for kick-off, goal kick, half time, the end.
import { D } from '../theme.js';
import { noticeOf } from '../notices.js';
import { fx } from '../fx.js';
import { audio } from '../../audio.js';
import { TALKS } from '../../data/talks.js';
import { offerTalks } from '../../engine/talks.js';
import { makeRng, hashSeed } from '../../rng.js';
import { WAGERS } from '../../engine/wager.js';
import { finishMatch, matchPay, currentMatch } from '../../engine/run.js';
import { FLOORS } from '../../engine/map.js';
import { nearestDefender, attackP } from '../../engine/field.js';
import { px, py } from '../pitch.js';
import { frame as animFrame } from '../match_anim.js';
import { startScene, canSkip } from '../cutscene.js';
import { sceneList } from '../cutscene_timeline.js';
import { restartOf, refSpot, kickOut, KICK_WIND, BLOW } from '../restart.js';
import { SKIP_HOLD, clamp01, NEXT } from './words.js';

export const flow = {
  // Animations and cutscenes end early only when he holds the mouse, a finger or the ok button, never by a stray tap.
  updateSkip(g) {
    const { mode } = this, what = mode === 'scene' ? this.scene : mode === 'result' ? this.an : mode === 'kick' ? this.kick : null;
    if (what !== this.skipOf) { this.skipOf = what; this.skipFrom = performance.now(); } // each one needs a press of its own
    this.skipK = what ? clamp01(g.input.heldSince(this.skipFrom) / SKIP_HOLD) : 0;
    if (this.skipK < 1 || (mode === 'scene' && !canSkip(what))) return;
    g.input.usePress();
    this.skipK = 0;
    if (mode === 'scene') this.nextScene(g);
    else if (mode === 'kick') what.t = Math.max(what.t, what.dur - 0.004);
    else { what.skipped = true; what.t = Math.max(what.t, (what.askAt ?? what.dur) - 0.004); this.tick(0.004); }
  },

  tick(dt) {
    const an = this.an;
    if (!an) return;
    const ask = an.askAt != null && an.t + dt >= an.askAt;
    this.over = animFrame(an, this._g.m, ask ? Math.max(0, an.askAt - an.t) : dt);
    if (this.over.held) this.lag += dt;
    if (ask) this.openSave(this._g);
    else if (an.t >= an.dur) this.endAnim(this._g);
  },

  // The news of this exchange, once it is decided and never earlier.
  listen() {
    const { an } = this, { m } = this._g;
    if (!an || !m) return;
    if (this.suspense || this.news?.res === an.res || !(an.label || an.t > an.reveal + 0.15)) return;
    const n = noticeOf(m, an.res, an.label?.text);
    this.news = n && { ...n, res: an.res, at: this.t };
    this.broke = !!n && (m.poss === 'home') !== (an.res.side === 'home') && !an.res.foul && !m.kick && !m.set && !an.res.goal && attackP(m.poss, m.f.p[m.poss][m.carrier].x) > 48;
  },

  endAnim(g) {
    const res = this.an?.res;
    const hadGoal = res?.goal, before = this.an?.score;
    if (hadGoal) this.scoreT = 3; // the score lights up
    // a goal kick: they walk back from where the picture has left them
    if (g.m.kick?.from && this.over) for (const s of ['home', 'away']) g.m.kick.from[s].forEach((p, i) => { const o = this.over.players[`${s}${i}`]; if (o?.x !== undefined) Object.assign(p, { x: o.x, y: o.y ?? p.y }); });
    this.an = null;
    this.over = null;
    if (hadGoal) fx.fade(0.35);
    this.playScenes(g, res, before);
    if (res) this.tut?.onResult(res, this);
  },

  // the cutscenes that follow from what happened, one after the other, then the match goes on
  playScenes(g, res = null, before = null) {
    this.res = res;
    this.scenes = this.tut ? [] : sceneList(g.m, res).map((s) => () => startScene(g.m, res, before, s));
    this.scene = null;
    this.nextScene(g);
  },

  nextScene(g) {
    const was = this.scene;
    this.scene = this.scenes.shift()?.() ?? null;
    if (was) { fx.parts = []; fx.shakeT = 0; }
    if (was?.kind === 'goal') this.scoreT = 3;
    if (this.scene) { this.mode = 'scene'; this.mk([]); if (this.scene.kind !== 'card') fx.fade(0.25); return; } // a card follows its whistle with a hard cut
    if (was) fx.fade(0.35);
    this.carryOn(g);
  },

  // what comes next in the state the engine is in; `restart` = why play stands still, if it does
  carryOn(g, restart = restartOf(g.m, this.res)) {
    const m = g.m;
    if (m.phase === 'half') this.openHalf(g);
    else if (m.phase === 'ended') this.openEnd(g);
    else if (m.save) this.resumeSave(g);
    else if (m.recv) this.announceRecv(g);
    else if (m.set) this.announceSet(g);
    else if (restart && !this.tut) this.openReady(g, restart);
    else { m.kick = null; this.mode = 'field'; }
    m.f.goto = null;
  },

  // The ball is dead: both teams wait for the referee, and he waits for the player to press something.
  openReady(g, kind) {
    const m = g.m;
    m.f.ctrl = m.poss === 'home' ? (m.kick ? 0 : m.carrier) : nearestDefender(m, 'home', m.f.p.away[m.carrier]);
    m.f.goto = null;
    this.mode = 'ready';
    this.mk([]);
    this.wait = { kind, t: 0, blow: null, spot: refSpot(m), from: m.kick?.from ?? null }; // from: they walk back to their places first
  },

  // the clock of the referee: he blows, play starts, he fades from the pitch
  updateReady(dt) {
    const w = this.wait;
    if (!w) return;
    w.t += dt;
    if (w.blow === null) return;
    w.blow += dt;
    if (this.mode === 'ready' && w.blow >= BLOW) this.startPlay();
    if (w.blow >= BLOW + 0.4) this.wait = null;
  },

  // The whistle has gone. After a save or a wide shot the keeper first kicks the ball out to a teammate.
  startPlay() {
    const m = this._g.m;
    if (!m.kick) { this.mode = 'field'; return; }
    const P = m.f.p[m.kick.side], at = (p) => ({ x: p.x, y: p.y });
    this.kick = { ...kickOut(at(P[0]), at(P[m.kick.to])), t: 0 };
    this.mode = 'kick';
  },

  updateKick(g, dt) {
    const k = this.kick, m = g.m;
    if (k.t < KICK_WIND && k.t + dt >= KICK_WIND) { audio.play('pass'); fx.dust(px(k.from.x), py(k.from.y) + 5, m.kick.side === 'home' ? 1 : -1); }
    k.t += dt;
    if (k.t < k.dur) return;
    this.kick = null;
    if (m.kick.side === 'home') m.f.ctrl = m.carrier;
    m.kick = null;
    this.mode = 'field';
    g.autosave();
  },

  openHalf(g) {
    const m = g.m;
    if (m.home.talk === undefined) { // the team talk comes first; same seed, same plans
      this.mode = 'talk';
      this.halfAt = this.t;
      this.mk(offerTalks(m, makeRng(hashSeed('talk', g.run.seed, g.run.node.id))).map((id) => ({ talk: TALKS[id] })));
      this.list.cw = 154;
      return;
    }
    this.mode = 'half';
    this.halfAt ??= this.t;
    this.mk([{ text: 'START 2ND HALF' }, { text: 'TACTICS AND SUBS' }]);
  },

  openEnd(g) {
    const m = g.m, { run } = g, info = currentMatch(run), bet = run.wager;
    this.mode = 'end';
    this.mk([{ text: 'CONTINUE' }]);
    Object.assign(this.list, { x: NEXT.x, y: NEXT.y, cw: NEXT.w, h: NEXT.h, lift: 0 });
    this.sum = { at: this.t, pay: m.winner === 'home' ? matchPay(run, m, info) : null, wager: bet && m.winner === 'home' ? { hit: WAGERS[bet.id].check(m), pays: bet.pays, name: WAGERS[bet.id].name } : null, kind: info.kind, stage: info.stageIdx, floor: run.node.floor, floors: FLOORS };
  },

  finish(g) {
    const out = finishMatch(g.run, g.m);
    if (out.wager) g.toast(out.wager.hit ? `BET WON: +${out.wager.pays} COINS` : `BET LOST: ${out.wager.name}`, out.wager.hit ? D.green : D.red);
    audio.play(g.m.winner === 'home' ? 'win' : 'lose');
    g.m = null; // over and counted: the saved run must not hold it any more
    g.route();
  },
};
