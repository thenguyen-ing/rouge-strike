// The match screen. Captain-Tsubasa style: you run the ball carrier around the pitch in real time; touching a
// defender (probability shown) starts a battle where you pick a command and see the odds before you commit.
import { homeKit, keeperKit, levelBadge } from './kits.js';
import { shortName } from '../data/nations.js';
import { Cards, confirms } from './widgets.js';
import { isTouch, modeOf } from './device.js';
import { keyText } from './keys.js';
import { W, H } from './renderer.js';
import { statCard, statGrid, boxTag, fmt, STAT_TINY } from './common.js';
import { statKeys, passing } from '../data/stats.js';
import { UI, C, D, WHITE, LINE, FAINT, OPP, accent, onAccent, inkOf, sent, slab } from './theme.js';
import { panel, plate, chip, gauge, button, chosen, shade, sideTone } from './chrome.js';
import { Scoreboard } from './scoreboard.js';
import { noticeOf } from './notices.js';
import { drawOutcome, drawHalfTime, drawFullTime } from './match_hud.js';
import { kindOf } from '../data/skill_kinds.js';
import { kindBadge } from './kind_icons.js';
import { lookOf, flatOf } from './look.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { SKILLS, skillOf, isShotSkill } from '../data/skills.js';
import { COACHES } from '../data/coaches.js';
import { TALKS } from '../data/talks.js';
import { newGait, stepGait } from './gait.js';
import { offerTalks, giveTalk } from '../engine/talks.js';
import { autoAttack, autoInitiate, autoDefend, autoSave, autoCoach, pickTalk } from '../engine/auto.js';
import { makeRng, hashSeed } from '../rng.js';
import { WAGERS } from '../engine/wager.js';
import { startMatch, finishMatch, matchPay, currentMatch } from '../engine/run.js';
import { FLOORS } from '../engine/map.js';
import {
  lobHeight, step, startSecondHalf, useCoach, canShoot, usableSkills, getTell, passTime, beginBattle, aiInitiate,
  wallPartner, passTargets, passRange, gutsF, actionCost, BASE_COST, skillCost, INTENT_TEXT, idealFor, receptionCmds, inBox, setCmds, expects, readLevel,
  cmdOfSkill, isLob, saveStat, saveSkills, canHold, recvSkills, wallEnd, wallHeight,
} from '../engine/match.js';
import { isAble, offCount, aggOf } from '../engine/rules.js';
import { stepField, TURN_TIME, nearestDefender, dist, clampPitch, attackP, FW, FH } from '../engine/field.js';
import { estimateAttack, estimateDefense, estimatePass, estimateSave, aiCounterWeights, countersOf, statsUsed, STAT_NAME } from '../engine/preview.js';
import { PXL, PYT, PWP, PHP, SX, SY, px, py, ux, uy, inPitch, drawGrass, drawPlayer, drawBall } from './pitch.js';
import { TENDENCIES } from '../data/tactics.js';
import { createTutorial } from './tutorial.js';
import { makeAnim, frame as animFrame, drawCutIn, LOB_PX } from './match_anim.js';
import { withCamera, drawGoal, drawDim, drawSpeedLines, drawCloseUp } from './shot_anim.js';
import { drawHypeBack, drawHypeFront } from './hype_fx.js';
import { startScene, updateScene, drawScene, canSkip, refOf, REF_KIT } from './cutscene.js';
import { sceneList } from './cutscene_timeline.js';
import { restartOf, atKickoff, walkAt, WALK, refSpot, isTrigger, kickOut, kickAt, KICK_WIND, READY_AFTER, BLOW } from './restart.js';
import { iconTile, rankChip } from './icons.js';
import { tip, skillTip } from './tips.js';
import { lowerThird } from './manga.js';
import { SKIN, drawGround, drawWeather } from './arena_fx.js';
import { ARENAS } from '../data/arenas.js';
import { highTide, tideLeft, tremorIn, inSight } from '../engine/arena.js';
import { pushTrail, drawTrail, drawSkillFx } from './skill_fx.js';
import { MatchCamera } from './match_camera.js';
import { Stadium } from './stadium.js';
import { matchMusic, mapTrack } from './match_music.js';
import { BallFx, embers } from './ball_fx.js';

// Speed of the running game: field seconds per real second. Everything on the pitch (runs, AI decisions,
// stun, the idle clock) slows down together, so it changes the pace but not the balance.
export const PACE = 0.6;

// the coach card says what it does: short effect on the card, the full line underneath
const coachItem = (m) => ({ id: 'coach', text: 'COACH', right: COACHES[m.home.coach]?.short, disabled: !m.home.coach || m.home.coachUsed, why: 'NO COACH ABILITY LEFT' });
const coachText = (id) => `${COACHES[id].name}: ${COACHES[id].desc.replace('Active: ', '')}`;

const SKIP_HOLD = 0.6; // seconds to hold before an animation or a cutscene is skipped
// Auto Mode is for watching: seconds until the AI answers. Just a beat, there is no menu to read.
const AUTO_WAIT = { ready: 0.6, atk: 0.25, skill: 0.25, aim: 0.25, wallpick: 0.25, def: 0.25, save: 0.2, talk: 1.2, half: 1.4 };
const WATCH_Y = 32; // ... and the pitch moves down to the middle of the screen, which it has for itself
const AUTO_BOX = { x: 7, y: 22, w: 62, h: 12 }; // the switch, under the scoreboard
const STRIP_HOLD = 0.35; // seconds a finger rests on the names until all stats show

const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const ease = (k) => k * k * (3 - 2 * k);
const pct = (v) => `${Math.round(v * 100)}%`;
// ring around an opponent who can get to the ball: thicker and stronger the likelier it is
const threat = (r, pl, p) => {
  const rad = 9 + p * 4;
  for (let k = 0; k <= Math.min(4, p * 8); k++) r.circle(px(pl.x), py(pl.y) - 2, rad + k * 0.7, `rgba(255,80,60,${0.45 + p * 0.5})`, false);
};
const pctColor = (v) => (v >= 0.6 ? D.green : v >= 0.35 ? D.gold : D.red);
const CMD_NAME = { dribble: 'DRIBBLE', pass: 'SHORT PASS', long: 'LONG PASS', wall: 'ONE-TWO', shoot: 'SHOOT', tackle: 'TACKLE', intercept: 'INTERCEPT', block: 'BLOCK',
  header: 'HEADER', volley: 'VOLLEY', lay: 'FIRST-TIME PASS', first: 'FIRST-TIME SHOT', dummy: 'DUMMY', trap: 'TRAP', air: 'AIR DUEL', press: 'CLOSE DOWN',
  rush: 'COME OUT', stay: 'STAY ON HIS LINE', hold: 'DO NOTHING', catch: 'CATCH', punch: 'PUNCH',
  pk_top: 'TOP CORNER', pk_mid: 'DOWN THE MIDDLE', pk_bot: 'BOTTOM CORNER', dive_top: 'DIVE TOP', dive_mid: 'STAY CENTRAL', dive_bot: 'DIVE BOTTOM' };
// the defence's calls at a set piece
const SET_NAME = {
  freekick: { block: 'SET THE WALL', intercept: 'MARK RUNNERS' },
  corner: { air: 'PACK THE BOX', intercept: 'WATCH SHORT' },
};
// a keeper in a face-off: his three answers
const GK_NAME = { tackle: 'STOP THE DRIBBLE', intercept: 'STOP THE PASS', block: 'STOP THE SHOT' };
const nameOf = (m, cmd) => SET_NAME[m.set?.type]?.[cmd] ?? (m.eng === 0 && !m.recv && !m.set ? GK_NAME[cmd] : null) ?? CMD_NAME[cmd];
// the sign on a command card: the same one its skills have
const CMD_KIND = { dribble: 'dribble', pass: 'pass', long: 'pass', lay: 'pass', wall: 'wall', shoot: 'shoot', first: 'shoot', header: 'high', volley: 'high', dummy: 'dribble', trap: 'low', tackle: 'tackle', press: 'tackle', intercept: 'intercept', block: 'block', air: 'air', rush: 'rush', catch: 'save', punch: 'rush', stay: 'save', pk_top: 'shoot', pk_mid: 'shoot', pk_bot: 'shoot', dive_top: 'save', dive_mid: 'save', dive_bot: 'save' };
const SET_TITLE = { freekick: 'FREE KICK', corner: 'CORNER', penalty: 'PENALTY' };
const SET_HELP = {
  shoot: 'Strike it at goal from the dead ball.',
  pass: 'Play it short along the ground.',
  long: 'Swing it in. A ball into the box arrives HIGH: header or volley.',
};
const SHORT = { dribble: 'dribble', pass: 'pass', long: 'long pass', wall: '1-2', shoot: 'shot', header: 'header', volley: 'volley', first: 'first time', lay: 'pass', dummy: 'dummy', trap: 'trap', pk_top: 'top', pk_mid: 'middle', pk_bot: 'bottom' };
const RECV_HELP = {
  header: 'Attack it with the head. Quick and hard to block: Shot and some Block, both with Power.',
  volley: 'Hit it out of the air. Very powerful, but easy to put wide.',
  first: 'Shoot before he settles. The keeper has little time.',
  lay: 'Pass it on with the first touch. Short range, less exact. In the box the next man can shoot, but not pass it on again.',
  dummy: 'Let it run through your legs and leave the marker behind.',
  trap: 'Bring it down and keep the ball. Slow: a keeper who comes out gets there first.',
  rush: 'Your keeper clears it first. Good for a close ball; if he is late, the goal is empty.',
  stay: 'Your keeper waits for the shot. Your marker has to win the ball.',
  air: 'Jump with him. Beats a HEADER.',
  block: 'Get in the way. Beats a VOLLEY and anything played FIRST TIME.',
  press: 'Stick to him. Beats a TRAP and a DUMMY.',
};

const HOLD_HELP = 'Stay out of it: no Guts, no stun. If he dribbles he just runs on; a pass or a shot is up to the others.';
// the keeper in front of a shot
const SAVE_HELP = {
  catch: 'Hold it with both hands (Catch). It rarely comes back into play.',
  punch: 'Beat it away (Punch). A little stronger, but it often stays in play or goes behind for a corner.',
  skill: 'Use one of his saving skills. It costs Guts.',
};

// how well they know a skill shot (readLevel)
const KNOWN = ['A surprise: they have not seen this shot lately. It has its full bonus.', 'They have seen it: 75% of its bonus is left.', 'They know it: half of its bonus is left.', 'They have worked it out: 25% of its bonus is left. Try something else.'];
// why a shot is weaker from here, or null
const viewNote = (v) => { if (!v || v.power > 0.95) return null; return `${v.angle < v.dist ? 'Narrow angle' : 'Long range'} -${Math.round((1 - v.power) * 100)}%`; };
const hlOf = (list) => Object.fromEntries(list.filter(([k]) => k !== 'skill'));

// The lower third of the screen: name plate, one line of facts, then the cards.
const PLATE_Y = 186, PLATE_H = 23, INFO_Y = 211, CARD_Y = 226;
const NEXT = { x: 336, y: 238, w: 132, h: 25 }; // on, after full time
const DUEL_Y = PLATE_Y - 15; // top of the name plates in a face-off: one more line, for the stats of both players

export const match = {
  enter(g, data) {
    if (data?.resume) { this.openHalf(g); return; } // back from the half-time tactics board
    this.tut = data?.tutorial ? createTutorial(g, data.lesson) : null;
    if (!data?.restored) g.m = this.tut ? this.tut.m : startMatch(g.run); // restored: a saved match goes on
    g.m.live = true;
    g.m.askSave = !this.tut; // you decide what your keeper does with a shot
    if (!data?.restored) g.m.auto = !this.tut && !!g.run.auto; // as you left it in the last match
    this.down = 0; // how far the picture has moved down, see WATCH_Y
    this.autoT = 0;
    this.autoOf = null;
    this.mode = 'field';
    this.msg = '';
    this.scoreT = 0;
    this.t = 0;
    this.poses = {};
    this.gaits = {};
    this.lag = 0; // seconds the players stood still in a hold: their poses run on this.t - this.lag
    this.an = null;
    this.scene = null;
    this.scenes = [];
    this.res = null;
    this.wait = null;
    this.kick = null;
    this.camera = new MatchCamera({ calm: !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches });
    this.stadium = new Stadium();
    this.board = new Scoreboard();
    this.news = null; // the notice of the exchange on screen, { ...noticeOf(), res, at }
    this.broke = false; // the ball was won far up the pitch
    this.tune = undefined;
    this.ballFx = new BallFx();
    this.over = null;
    this.cutin = null;
    this.free = false;
    this.inspect = null;
    this.mouse = { x: -1, y: -1 };
    this.aim = null;
    this.est = null;
    this._g = g;
    this.mk([]);
    if (this.tut) { audio.play('whistle'); this.tut.setup(this); }
    else if (data?.restored) this.carryOn(g, g.m.kick ? 'goalkick' : atKickoff(g.m) ? 'kickoff' : 'resume');
    else this.openReady(g, 'kickoff');
  },

  mk(items) {
    this.list = new Cards({ x: 6, y: CARD_Y, w: 468, h: H - CARD_Y, maxW: 116, items });
    const first = items.findIndex((i) => !i.disabled);
    this.list.idx = first < 0 ? 0 : first;
    this.est = null;
  },

  // Two fingers at once: the menu while he has the ball, the next defender while he has not, one step back elsewhere.
  twoFingers(g) {
    if (this.mode !== 'field') return ['atk', 'def', 'skill', 'aim', 'wallpick', 'talk', 'save'].includes(this.mode) ? this.event(g, { type: 'key', action: 'cancel' }) : null;
    if (g.m.poss === 'away') this.switchDefender(g);
    else { audio.play('ok'); this.openFree(g); }
    return null;
  },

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

  drawSkip(r) {
    if (!(this.skipK > 0.15)) return; // an ordinary tap shows nothing
    gauge(r, W - 72, H - 5, 60, 3, this.skipK);
  },

  // ---- Auto Mode --------------------------------------------------------------------------------

  // Works at any moment. What has been decided plays to its end; only who makes the next decision changes. A menu that is open stays
  // open: the AI answers it a moment later, or it is yours at once.
  toggleAuto(g) {
    const m = g.m;
    if (!m || this.tut || this.mode === 'end') return;
    m.auto = g.run.auto = !m.auto;
    m.f.goto = null;
    this.autoT = 0;
    this.msg = '';
    audio.play(m.auto ? 'coach' : 'ok');
    g.toast(m.auto ? 'Auto Mode on: the AI plays' : 'Auto Mode off: you play', m.auto ? D.green : D.gold);
  },

  // You are a spectator: no cards, no names and numbers, no arrows. Only the play, the score and the switch.
  get watching() { const m = this._g?.m; return !!m?.auto && !this.tut && this.mode !== 'end'; },

  updateAuto(g, dt) {
    const m = g.m, { mode } = this, wait = AUTO_WAIT[mode];
    if (!m.auto || this.tut || !wait) { this.autoT = 0; this.autoOf = null; return; }
    if (this.autoOf !== this.list && mode !== 'ready') { this.autoOf = this.list; this.autoT = 0; } // a new menu: a moment to read it
    if ((this.autoT += dt) < wait) return;
    this.autoT = 0;
    this.autoOf = null;
    const { rng } = g.run;
    if (mode === 'ready') { this.eventReady({ type: 'other' }); return; }
    if (mode === 'talk') { giveTalk(m.home, pickTalk(m, this.list.items.map((it) => it.talk.id))); this.openHalf(g); return; }
    if (mode === 'half') { startSecondHalf(m, rng); this.openReady(g, 'kickoff'); return; }
    if (mode === 'save') { this.submitSave(g, autoSave(m)); return; }
    if (autoCoach(m)) audio.play('coach');
    if (mode === 'def') { this.submit(g, autoDefend(m, rng)); return; }
    if (this.closable) { // the action menu you had opened yourself: he may also just run on
      const choice = autoInitiate(m, rng);
      if (choice) this.submit(g, choice); else this.closeFree(g);
    } else this.submit(g, autoAttack(m, rng));
  },

  // ---- battle menus -----------------------------------------------------------------------------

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

  // ---- resolving --------------------------------------------------------------------------------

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

  eventReady(ev) {
    const w = this.wait;
    if (w.blow !== null || w.t < READY_AFTER || !isTrigger(ev)) return;
    w.blow = 0;
    audio.play('whistle');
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

  drawKick(g, r) {
    const m = g.m, { side, to } = m.kick, home = side === 'home', F = m[side].field;
    lowerThird(r, 1, { tag: 'Goal kick', note: `${shortName(F[0])} kicks it out`, color: home ? accent() : OPP, onTag: home ? onAccent() : WHITE, right: `${m.score.home} - ${m.score.away}`, skip: true, name: kickAt(this.kick, this.kick.t).u >= 1 ? F[to].name : 'Up it goes' });
  },

  drawReady(g, r) {
    const m = g.m, { kind, blow, t } = this.wait, home = m.poss === 'home', who = home ? 'You' : m.away.name;
    const [tag, note] = {
      kickoff: [m.half === 2 && m.turn === 0 ? '2nd half' : 'Kick-off', `${who} kick off`],
      goalkick: ['Goal kick', `${who} kick it out from the back`],
      saved: ['Saved', `${who} kick it out from the back`],
      resume: ['Ready?', home ? 'You have the ball' : `${who} have the ball`],
    }[kind];
    lowerThird(r, 1, { tag, note, color: home ? accent() : OPP, onTag: home ? onAccent() : WHITE, right: `${m.score.home} - ${m.score.away}`, skip: false, name: blow === null ? 'Press any button' : 'Play!' });
    if (blow === null) r.rect(146, H - 10, 60 + Math.sin(t * 4) * 20, 2, home ? accent() : OPP); // he is waiting for you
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

  // ---- input ------------------------------------------------------------------------------------

  event(g, ev) {
    this._g = g;
    if (ev.type === 'move') this.mouse = { x: ev.x, y: ev.y };
    if ((ev.type === 'char' && ev.key.toLowerCase() === 't') || (ev.type === 'click' && this.mode !== 'scene' && !this.tut && this.onAuto(ev))) { this.toggleAuto(g); return null; }
    // the scoreboard is the pause button for a finger
    if (ev.type === 'click' && ev.touch && this.mode !== 'scene' && ev.y < 22 && ev.x < 200) { g.pause(); return null; }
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

  // ---- update -----------------------------------------------------------------------------------

  update(g, dt) {
    this._g = g;
    const m = g.m;
    this.t += dt;
    if (this.scoreT > 0) this.scoreT -= dt;
    if (this.tut?.reading) return;
    this.updateSkip(g);
    if (this.mode === 'kick') this.updateKick(g, dt);
    this.updateReady(dt);
    this.updateAuto(g, dt);
    if (this.mode === 'field' && m.phase === 'play') this.updateField(g, dt);
    else if (this.mode === 'aim') this.updateAim(g, dt);
    else if (this.mode === 'scene') { if (updateScene(this.scene, dt)) this.nextScene(g); }
    if (this.mode === 'save') this.lag += dt; // everybody hangs in the air
    else this.tick(dt);
    this.listen();
    this.stadium.update(dt, m, this.an, this.suspense);
    this.music(g);
  },

  // the music follows the play; the player changes it on the next bar
  music(g) {
    const m = g.m;
    if (!m) return;
    const kind = g.run?.node?.kind, special = kind === 'boss' || kind === 'elite' ? kind : null;
    const now = matchMusic(m, { mode: this.mode, scene: this.scene, tutorial: !!this.tut, special }, this.tune);
    if (audio.wanted === now.track && this.tune?.pressure === now.pressure) return;
    if (this.jingle && this.tune?.track === now.track) return; // it has played, the map music is on
    this.jingle = m.phase === 'ended' && !!now.track && now.track !== this.tune?.track;
    this.tune = now;
    audio.setMusic(now.track, { pressure: now.pressure, then: this.jingle ? mapTrack(g.run) : null, ring: !now.track });
  },

  updateField(g, dt) {
    const m = g.m;
    const inp = g.input.dir();
    this.tut?.onMove(dt, !!(inp.dx || inp.dy || m.f.goto), this);
    if (this.tut?.reading) return;
    const evs = stepField(m, dt * PACE, m.auto ? {} : inp, g.run.rng);
    for (const e of evs) {
      if (this.mode !== 'field') break;
      if (e.type === 'rumble') { audio.play('heart'); fx.shake(1.2, 1); } // the warning
      else if (e.type === 'tremor') { audio.play('smash'); fx.shake(7, 0.7); }
      else if (e.type === 'contact') this.startBattle(g, { def: e.def });
      else if (e.type === 'think') {
        if (this.tut && !e.must) continue; // the lesson is about face-offs
        if (m.poss === 'home') { // only in Auto Mode
          const choice = autoInitiate(m, g.run.rng, e.must);
          if (choice) { this.free = false; this.submit(g, choice); }
        } else if (aiInitiate(m, g.run.rng, e.must)) this.startBattle(g, { fromAi: true });
      } else if (e.type === 'clock') {
        passTime(m, g.run.rng);
        g.autosave();
        if (m.phase !== 'play') this.playScenes(g);
      }
    }
  },

  updateAim(g, dt) {
    const A = this.aim;
    const { dx, dy } = g.input.dir();
    if (dx || dy) {
      const l = Math.hypot(dx, dy);
      A.x = Math.max(0.5, Math.min(FW - 0.5, A.x + (dx / l) * 38 * dt));
      A.y = Math.max(0.5, Math.min(FH - 0.5, A.y + (dy / l) * 38 * dt));
      A.snap = -1;
    }
    const key = `${A.cmd}${A.skillId}${A.x.toFixed(1)}${A.y.toFixed(1)}`;
    if (key !== this.estKey && this.t - this.estAt > 0.06) {
      this.est = estimatePass(g.m, A.cmd, A.skillId, { x: A.x, y: A.y });
      this.estKey = key;
      this.estAt = this.t;
    }
  },

  // ---- drawing ----------------------------------------------------------------------------------

  draw(g, r, dt) {
    const m = g.m;
    if (this.mode === 'scene') { drawScene(r, this.scene); this.drawSkip(r); return; }
    if (this.mode === 'end') { // the whole screen is for the result
      drawFullTime(r, m, this.t - this.sum.at, this.sum);
      button(r, NEXT, m.winner === 'home' ? 'Continue' : 'See your run', { primary: true, focus: true, size: 11, name: 'match end' });
      return;
    }
    const { watching } = this, rest = this.camera.update(dt, this.over?.cam, this.ballFx.at, this.mode === 'ready' && this.wait?.blow === null && !watching), skin = SKIN[m.arena];
    this.down += ((watching ? WATCH_Y : 0) - this.down) * (1 - Math.exp(-dt * 10));
    if (Math.abs(this.down - (watching ? WATCH_Y : 0)) < 0.3) this.down = watching ? WATCH_Y : 0;
    const view = this.down ? { ...rest, cy: rest.cy + this.down } : rest;
    fx.cam = view;
    if (this.down) r.rect(0, 0, W, H, '#0b120f'); // the dark above the stand and below the pitch
    withCamera(r, view, () => {
      // everything up to drawActors lies under the players
      drawGrass(r, this.suspense ? { poss: this.an.res.side } : m, skin, this.t); // the bands must not give away who won it
      if (m.arena) drawGround(r, m, this.t);
      this.stadium.draw(r, view, skin);
      this.stadium.atmosphere(r, !m.arena);
      if (this.an?.tl) drawGoal(r, this.an, this.over);
      drawDim(r, this.over);
      drawHypeBack(r, this.over, this.t);
      this.ballFx.drawUnder(r, this.t);
      this.drawActors(g, r, dt);
      if (m.arena && !this.over?.dim) drawWeather(r, m, this.t);
      drawHypeFront(r, this.over, this.t, this.an?.res.side === 'away' ? -1 : 1, (id, color) => { const p = this.cast[id]; if (p) drawPlayer(r, p.X, p.Y, { ...p.o, look: flatOf(p.o.look, color), edition: 'base' }); });
      drawSpeedLines(r, this.over, this.t);
    }, watching || ['ready', 'kick'].includes(this.mode) ? H : undefined); // these two have a low panel: the picture goes on behind it
    if (!watching) withCamera(r, view, () => { // what points at places on the pitch moves with it
      if (this.mode === 'atk' || this.mode === 'skill') this.drawLane(g, r);
      if (this.mode === 'aim') this.drawAim(g, r);
      if (this.mode === 'wallpick') this.drawWallOverlay(g, r);
    });
    this.drawScoreboard(g, r);
    drawCutIn(r, this.an);
    if (!watching || ['talk', 'half'].includes(this.mode)) this.drawBottom(g, r); // (news too: a spectator has asked for the play and nothing else)
    if (!watching) this.drawFullStats(g, r);
    this.drawSkip(r);
    this.tut?.draw(r);
  },

  // an open duel must not give its result away
  get suspense() { return !!this.an && this.an.t < this.an.reveal; },

  // choosing a shot: the line it will take and who can throw himself in the way (thicker ring = more likely)
  drawLane(g, r) {
    const e = this.est?.e;
    if (!e?.shot || !e.lane) return;
    const { from, to } = e.lane, { ctx } = r;
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = pctColor(e.goal);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px(from.x), py(from.y));
    ctx.lineTo(px(to.x), py(to.y));
    ctx.stroke();
    ctx.restore();
    for (const b of e.blockBy) {
      const pl = g.m.f.p.away[b.idx];
      if (b.p < 0.01 || !inSight(g.m, pl)) continue;
      threat(r, pl, b.p);
    }
  },

  // team-wide states that change the odds (relics, bet), as small tags in the top right corner
  drawTeamState(g, r) {
    const m0 = g.m, T = m0.home, bits = [], ground = ARENAS[m0.arena];
    if (ground) {
      const shake = tremorIn(m0), tide = m0.arena === 'ocean' ? `${highTide(m0) ? 'High' : 'Low'} tide: ${tideLeft(m0)}` : null;
      bits.push([shake !== null ? 'Stand still!' : tide ?? ground.short, shake !== null || (tide && highTide(m0)) ? D.red : D.blue, `${ground.name}. ${ground.desc}`]);
    }
    if (g.run.wager) bits.push([`Bet: ${sent(WAGERS[g.run.wager.id].name)}`, D.purple, WAGERS[g.run.wager.id].desc]);
    const lean = m0.poss === 'home' && !this.suspense ? expects(m0) : null;
    if (lean) bits.push([`They expect ${{ tackle: 'a dribble', intercept: 'a pass', block: 'a shot' }[lean]}`, D.red, `They have learned your habits here${lean === 'block' ? ', and the keeper is ready too' : ''}. Do something else and they lose the thread; the odds on the cards include it.`]);
    for (const [T1, who] of [[T, 'Plan'], [m0.away, 'Theirs']]) if (T1.talk && m0.half === 2) bits.push([`${who}: ${TALKS[T1.talk].tag}`, who === 'Plan' ? D.green : OPP, `${TALKS[T1.talk].name}. ${TALKS[T1.talk].good}. ${TALKS[T1.talk].bad}.`]);
    // coach effects still running, with the exchanges they have left
    if (T.buff.turns > 0) bits.push([`Coach +25%: ${T.buff.turns}`, D.gold]);
    if (T.mind > 0) bits.push([`Coach reads them: ${T.mind}`, D.gold]);
    if (T.decoy > 0) bits.push([`Coach tricks them: ${T.decoy}`, D.gold]);
    if (T.hot > 0) bits.push([`Hot ${T.hot}`, '#ff9a3a']);
    if (T.edge > 1) bits.push(['12th man', D.green]);
    if (T.chain > 0 && T.mods.add('passChain')) bits.push([`Chain ${Math.min(5, T.chain)}`, D.blue]);
    const wait = this.suspense || this.an?.res.foul; // a red card is shown in its cutscene
    if (offCount(T) && !wait) bits.push([`You: ${T.field.length - offCount(T)} men`, D.red]);
    if (offCount(g.m.away) && !wait) bits.push([`Them: ${g.m.away.field.length - offCount(g.m.away)} men`, D.green]);
    const more = Math.round(((T.men ?? 1) - (g.m.away.men ?? 1)) * 100);
    if (more && !wait) bits.push([more > 0 ? `More men +${more}%` : `Outnumbered: they get +${-more}%`, more > 0 ? D.green : D.red, 'The team with more players on the pitch gets +4% power for each extra man (up to 12%).']);
    let x = W - 8, y = 4;
    for (const [t, c, desc] of bits) {
      const w = t.length * 4.1 + 10;
      if (x - w < this.edge) { x = W - 8; y += 14; } // next row: the scoreboard starts there
      x -= w;
      if (desc) tip(r, { name: t, desc }, x, y, w, 12);
      panel(r, x, y - 0.5, w, 12.5, { tone: UI.panel, edge: 'rgba(120,140,190,0.6)', cut: 3, shadow: 1 });
      r.rect(x, y - 0.5, 2, 9.5, c);
      r.text(t, x + 6, y + 2, { c: WHITE, size: 7.5, max: w - 8 });
      x -= 3;
    }
  },

  // the scoreboard over the stand, the switch of Auto Mode and what kind of match it is under it
  drawScoreboard(g, r) {
    const m = g.m, score = this.suspense ? this.an.score : m.score, home = (this.suspense ? this.an.res.side : m.poss) === 'home', running = m.phase === 'play' && !this.watching && !this.tut;
    if (isTouch()) { r.rect(0, 3, 7, 15, UI.deep); r.rect(1.6, 7, 1.5, 6.5, WHITE); r.rect(4.4, 7, 1.5, 6.5, WHITE); } // tap: pause
    const k = clamp01(1 - m.f.idle / TURN_TIME), secs = Math.max(0, Math.ceil((k * TURN_TIME) / PACE - 0.01));
    const set = this.an ? null : m.set ? SET_TITLE[m.set.type] : m.recv ? (m.recv.height === 'high' ? 'HIGH BALL' : 'LOW BALL') : null, away = !this.an && this.broke && this.mode === 'field' && m.f.since < 3;
    const status = !running ? null : set ? { text: `${sent(set)}!`, home, loud: true } : away ? { text: home ? 'Counter attack!' : 'They break!', home, loud: home } : { text: home ? 'Your ball' : 'Their ball', home };
    this.edge = Math.max(300, this.board.draw(r, this.t, { score, home, name: m.away.name, half: m.half, turn: m.turn, tph: m.tph, left: k, secs: running ? secs : null, status }));
    if (this.tut) return;
    const b = AUTO_BOX, on = !!m.auto, special = { boss: ['Boss', '#a3283a'], elite: ['Elite', '#b3591c'] }[g.run.node?.kind];
    panel(r, b.x, b.y, b.w, b.h, { tone: on ? UI.gold : UI.panel, edge: on ? UI.goldEdge : UI.edge, cut: 3, shadow: 1.4 });
    r.text(`Auto ${on ? 'on' : 'off'}${isTouch() ? '' : ' ({auto})'}`, b.x + b.w / 2, b.y + 1.8, { c: on ? UI.goldInk : C.dim, size: 7.5, bold: on, align: 'center', max: b.w - 4 });
    tip(r, { name: 'Auto Mode', desc: 'The AI plays for you: it runs, passes, shoots and defends with what you can see. Switch it on or off at any time; what has been decided is played to its end.' }, b.x, b.y, b.w, b.h);
    if (this.watching) return;
    levelBadge(r, g.run.level, b.x + b.w + 5, b.y + 0.7);
    if (special) chip(r, special[0], b.x + b.w + 33, b.y, { color: special[1], c: WHITE, w: 30, h: 12, size: 8 });
    this.drawTeamState(g, r);
  },

  // players + ball, with the animation overrides applied
  drawActors(g, r, dt) {
    const m = g.m, F = m.f;
    const O = this.over, an = this.an;
    // (a goal, a foul or a ball behind: the scene that follows puts them in their places, until then everybody stays where he is)
    const stays = an && (an.res.goal || an.res.foul || an.res.corner);
    const settle = stays ? 0 : an ? ease(clamp01((an.t - (an.dur - 0.35)) / 0.35)) : 1;
    const clock = this.t - this.lag, frameN = Math.floor(clock * (an ? 10 : 10 * PACE));
    // legs move with the game: while a menu is open everybody is frozen in mid-stride
    const gdt = ['field', 'ready', 'kick'].includes(this.mode) ? Math.max(0, clock - (this.gaitT ?? clock)) * PACE : 0;
    this.gaitT = clock;
    const drawn = {};
    this.cast = {}; // how everybody was drawn, for the impact frames
    const spots = [];
    for (const side of ['home', 'away']) {
      const T = side === 'home' ? m.home : m.away;
      T.field.forEach((p, i) => {
        const cur = F.p[side][i];
        const key = `${side}${i}`;
        if (side === 'away' && !an && !(m.poss === 'away' && i === m.carrier) && !inSight(m, cur)) return; // lost in the fog
        if (p.off && !(an?.res.foul?.by === i && an.res.side !== side)) return; // gone, unless this is his red card
        let x = cur.x, y = cur.y;
        const gait = this.gaits[key] ??= newGait();
        let vx = cur.vx, vy = cur.vy;
        if (an) { // after a goal kick was given they stay where the ball left them, until the walk back
          const pre = an.res.pos0[side][i], to = m.kick?.from?.[side][i] ?? cur;
          x = lerp(pre.x, to.x, settle);
          y = lerp(pre.y, to.y, settle);
        } else if (this.wait?.from && this.mode === 'ready') {
          const w = walkAt(this.wait.from[side][i], cur, this.wait);
          ({ x, y, vx, vy } = w);
        }
        if (!an) stepGait(gait, vx, vy, gdt, PACE);
        let ov = O?.players[key];
        if (ov?.x !== undefined) x = ov.x;
        if (ov?.y !== undefined) y = ov.y;
        const after = an && m.poss === side && m.carrier === i && an.res.outcome === 'shot_rebound' ? clamp01((an.t - an.reveal) / Math.max(0.1, an.dur - an.reveal - 0.1)) : 0;
        if (after > 0) { // the rebound: he runs onto it
          const pre = an.res.pos0[side][i];
          x = lerp(pre.x, cur.x, ease(after)); y = lerp(pre.y, cur.y, ease(after));
          ov = { ...ov, h: 0, pose: after < 1 && dist(pre, cur) > 2 ? 'run' : 'stand', dir: cur.x > pre.x ? 1 : -1 };
        }
        const moving = !an && gait.run;
        const pose = ov?.pose || (moving ? 'run' : 'stand');
        const dir = ov?.dir ?? (moving && gait.dir ? gait.dir : (side === 'home' ? 1 : -1));
        const col = side === 'home' ? (p.pos === 'GK' ? keeperKit() : homeKit()) : (p.pos === 'GK' ? '#9cf07a' : OPP);
        // Whoever is stunned lies on the ground, whatever the player is choosing and whatever the ball does meanwhile: an exchange only gets
        // him up when it says so (`ov.pose`), or when the engine has him on his feet afterwards (a kick-off, a goal kick).
        // Who has lost this exchange goes down a moment after it is decided, and stays there.
        const lost = an && cur.stun > 0 && an.t > an.reveal + 0.3 && ov?.pose === 'stand';
        const stunned = an ? lost || (an.res.pos0[side][i].stun > 0 && !ov?.pose && (cur.stun > 0 || settle === 0)) : cur.stun > 0;
        drawn[key] = { x, y, pose, dir, col, p, side, i, h: ov?.h || 0, rot: ov?.rot || 0, alpha: ov?.alpha ?? 1, stunned, frame: moving ? Math.floor(gait.phase) + i * 3 : frameN + i };
        spots.push(drawn[key]);
      });
    }
    if (m.kick && !an && !(this.wait?.from && this.wait.blow === null && this.wait.t < WALK)) { // the keeper has the ball in his hands, then kicks it
      const s = drawn[`${m.kick.side}0`], t = this.kick?.t ?? 0;
      s.dir = m.kick.side === 'home' ? 1 : -1;
      s.pose = !this.kick || t > KICK_WIND + 0.35 ? 'ready' : t < KICK_WIND ? 'wind' : 'kick';
    }
    if (this.wait && !an) spots.push({ ...this.wait.spot, ref: true });
    spots.sort((a, b) => a.y - b.y);
    drawSkillFx(r, O?.fxs?.filter((f) => f.rise || f.behind), this.t); // the signs of the national signatures: behind the players, whom they must not hide
    for (const s of spots) {
      const X = px(s.x), Y = py(s.y);
      if (s.ref) { this.drawRef(g, r, X, Y); continue; }
      const pose = s.stunned ? 'down' : s.pose, id = `${s.side}${s.i}`, was = this.poses[id];
      const since = was?.pose === pose ? was.since : clock; // when he took up this pose: the picture depends on it
      this.poses[id] = { pose, since };
      const o = { col: s.col, pose, age: clock - since, frame: s.frame, dir: s.dir, h: s.h, look: lookOf(s.p), edition: s.p.edition, rot: s.rot, alpha: s.alpha };
      this.cast[id] = { X, Y, o };
      drawPlayer(r, X, Y, o);
      if (this.over?.dim) continue; // only bodies and the ball in slow motion
      const frac = s.p.guts / s.p.maxGuts;
      if (!this.watching) {
        r.rect(X - 5, Y - 21 - s.h, 10, 1.5, '#0c2e1c');
        r.rect(X - 5, Y - 21 - s.h, 10 * frac, 1.5, frac < 0.3 ? '#ff4a4a' : D.green);
      }
      if (s.p.yellow && !(an?.res.foul?.by === s.i && an.res.side !== s.side)) r.rect(X + 6, Y - 23 - s.h, 3, 4, '#ffd800');
      if (s.stunned) { // stars circle his head: he lies on his back
        for (let k = 0; k < 3; k++) {
          const a = this.t * 5 + (k * Math.PI * 2) / 3;
          r.rect(X - s.dir * 11 + Math.cos(a) * 7 - 1, Y + Math.sin(a) * 2.5, 2, 2, D.gold);
        }
      }
    }
    for (const gh of O?.ghosts || []) {
      const s = drawn[`${gh.side}${gh.idx}`];
      drawPlayer(r, px(gh.x), py(gh.y), { col: s.col, pose: gh.pose, dir: gh.dir, alpha: Math.max(0.1, gh.alpha), frame: frameN, look: lookOf(s.p), edition: s.p.edition, rot: gh.rot || 0 });
    }
    drawSkillFx(r, O?.fxs?.filter((f) => !f.rise && !f.behind), this.t);
    for (const a of O?.auras || []) {
      r.ctx.globalAlpha = a.a;
      r.circle(px(a.x), py(a.y) - 6, a.r, a.color, false);
      r.circle(px(a.x), py(a.y) - 6, a.r * 0.6, a.color, false);
      r.ctx.globalAlpha = 1;
    }
    for (const rg of O?.rings || []) {
      r.ctx.globalAlpha = Math.max(0, 1 - rg.t);
      r.circle(px(rg.x), py(rg.y), 6 + rg.t * 40, '#fff', false);
      r.ctx.globalAlpha = 1;
    }
    // ball
    let ball;
    const holder = drawn[`${m.poss}${m.carrier}`];
    if (O?.ball) ball = O.ball;
    else if (an) ball = { x: an.res.pos0[an.res.side][an.res.carrierIdx].x + 1, y: an.res.pos0[an.res.side][an.res.carrierIdx].y + 0.6, h: 0 };
    else if (m.kick && this.kick && this.kick.t >= KICK_WIND) {
      const k = kickAt(this.kick, this.kick.t);
      ball = { x: k.x, y: k.y + 0.6, h: lobHeight(k.u, this.kick.len) * LOB_PX, spin: k.u < 1 };
    } else if (m.kick) {
      const s = drawn[`${m.kick.side}0`];
      ball = { x: s.x + 1.1 * s.dir, y: s.y + 0.6, h: this.kick ? 3 * (1 - this.kick.t / KICK_WIND) : 5 };
    } else if (holder) ball = { x: holder.x + 1.1 * (holder.dir || 1), y: holder.y + 0.6, h: m.recv?.height === 'high' ? 16 + Math.sin(this.t * 6) * 2 : holder.h * 0.5 };
    if (ball) {
      this.drawBallAt(r, ball, dt);
    }
    // who you control
    if (!this.watching && (this.mode === 'field' || this.mode === 'ready' || this.mode === 'atk' || this.mode === 'def')) this.drawMarkers(g, r, drawn);
  },

  // `ball` = where the match or the choreography has it, in field units
  drawBallAt(r, ball, dt) {
    const an = this.an, B = this.ballFx, special = an?.sk && ball.trail ? an.sk.color : null;
    const { X, Y, h, hit } = B.move(px(ball.x), py(ball.y), ball.h || 0, dt, !!an || !!this.kick);
    B.glow = an?.res.shot ? special : null;
    if (hit && !an?.skipped) { B.struck(hit, special); this.camera.kick(hit.dx, hit.dy, special ? 1 : hit.force); }
    if (special && an.res.shot && B.speed > 200) embers(X, Y, special);
    if (an && !this.suspense && B.told !== an.res) { // it is decided
      B.told = an.res;
      if (!an.skipped) this.decided(an.res);
    }
    if (an && ball.trail) {
      const style = ball.style ?? 'plain';
      pushTrail(an.trail, X, Y - h, style);
      drawTrail(r, an.trail, style, ball.trail[0], this.t);
    } else if (an) an.trail.length = 0;
    B.drawOver(r, !special);
    if (an?.look === 'twin' && ball.trail) drawBall(r, X - 6, Y + 7, { h, spin: true, t: this.t + 0.3, glow: an.sk.color });
    drawBall(r, X, Y, { h, spin: ball.spin, t: this.t, glow: special });
  },

  // what the ball and the camera do at the moment an exchange is decided (the fans: stadium.js)
  decided(res) {
    if (res.goal) this.camera.bump(0.03);
    else if (['shot_saved', 'shot_rebound', 'shot_blocked'].includes(res.outcome)) { this.ballFx.stopped(SKILLS[res.gkSkillId]?.color ?? '#ffe9a0'); this.camera.bump(0.015); }
  },

  drawRef(g, r, X, Y) {
    const { blow } = this.wait, on = blow !== null, dir = px(g.m.f.ball.x) < X ? -1 : 1;
    const alpha = on ? clamp01(1 - (blow - BLOW) / 0.4) : 1;
    drawPlayer(r, X, Y, { col: REF_KIT, pose: on ? 'whistle' : 'stand', dir, look: refOf(g.m), alpha });
    if (!on || blow > BLOW) return;
    for (let k = 0; k < 3; k++) { // the blast, spreading from his mouth
      const q = (blow / BLOW + k / 3) % 1;
      r.ctx.globalAlpha = 1 - q;
      r.circle(X + dir * 5, Y - 11, 4 + q * 16, WHITE, false);
    }
    r.ctx.globalAlpha = 1;
  },

  drawMarkers(g, r, drawn) {
    const m = g.m, F = m.f;
    const ctrl = drawn[`home${F.ctrl}`];
    if (ctrl) {
      const X = px(ctrl.x), Y = py(ctrl.y) - 26;
      const bob = Math.sin(this.t * 8) * 1.2;
      r.rect(X - 3, Y + bob, 7, 2, D.gold);
      r.rect(X - 2, Y + 2 + bob, 5, 2, D.gold);
      r.rect(X - 1, Y + 4 + bob, 3, 2, D.gold);
    }
    // goto marker
    if (F.goto && this.mode === 'field') {
      r.circle(px(F.goto.x), py(F.goto.y), 3 + Math.sin(this.t * 10), D.gold, false);
    }
  },

  drawAim(g, r) {
    const m = g.m, A = this.aim, e = this.est;
    const c = m.f.p.home[m.carrier];
    const sk = A.skillId ? SKILLS[A.skillId] : null;
    const range = passRange(A.cmd, sk);
    const cx = px(c.x), cy = py(c.y);
    r.ctx.save();
    r.ctx.beginPath();
    r.ctx.rect(PXL, PYT, PWP, PHP);
    r.ctx.clip();
    r.ctx.setLineDash([3, 4]);
    r.ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    r.ctx.lineWidth = 1;
    r.ctx.beginPath();
    r.ctx.ellipse(cx, cy, range * SX, range * SY, 0, 0, Math.PI * 2);
    r.ctx.stroke();
    r.ctx.setLineDash([]);
    // line (clamped to range)
    const d = Math.hypot(A.x - c.x, A.y - c.y);
    const k = d > range ? range / d : 1;
    const ex = c.x + (A.x - c.x) * k, ey = c.y + (A.y - c.y) * k;
    const p = e ? e.p : 0.5;
    const col = pctColor(p);
    r.ctx.strokeStyle = col;
    r.ctx.lineWidth = 2;
    r.ctx.beginPath();
    r.ctx.moveTo(cx, cy);
    if (isLob(A.cmd, sk)) { // solid where a jump can reach the ball, faint where it is too high for anybody
      const len = Math.hypot(ex - c.x, ey - c.y), N = 40;
      const pt = (t) => [cx + (px(ex) - cx) * t, cy + (py(ey) - cy) * t - lobHeight(t, len) * 24];
      for (let i = 0; i < N; i++) {
        r.ctx.globalAlpha = lobHeight((i + 0.5) / N, len) < 1 ? 1 : 0.3;
        r.ctx.beginPath();
        r.ctx.moveTo(...pt(i / N));
        r.ctx.lineTo(...pt((i + 1) / N));
        r.ctx.stroke();
      }
      r.ctx.globalAlpha = 1;
    } else { r.ctx.lineTo(px(ex), py(ey)); r.ctx.stroke(); }
    r.ctx.restore();
    // reticle
    const rx = px(ex), ry = py(ey);
    const pulse = 5 + Math.sin(this.t * 10);
    r.circle(rx, ry, pulse, col, false);
    r.rect(rx - 8, ry, 5, 1, col); r.rect(rx + 4, ry, 5, 1, col); r.rect(rx, ry - 8, 1, 5, col); r.rect(rx, ry + 4, 1, 5, col);
    // green rings: who gets to the ball; red rings: who can cut it out. The numbers are in the panel.
    for (const o of e?.recv ?? []) {
      const pl = m.f.p.home[o.idx];
      r.ctx.globalAlpha = 0.35 + o.p * 0.65;
      r.circle(px(pl.x), py(pl.y) - 2, 10, D.green, false);
      r.ctx.globalAlpha = 1;
    }
    for (const cu of e?.cutBy || []) if (cu.p >= 0.03 && inSight(m, m.f.p.away[cu.idx])) threat(r, m.f.p.away[cu.idx], cu.p);
    const on = this.aimedPlayer(g);
    if (on) { // the player whose card is open: corner brackets
      const pl = m.f.p[on.side][on.idx], X = px(pl.x), Y = py(pl.y) - 3, q = 13 + Math.sin(this.t * 6);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        r.rect(X + sx * q - (sx > 0 ? 4 : 0), Y + sy * q, 4, 1, '#ffffff');
        r.rect(X + sx * q, Y + sy * q - (sy > 0 ? 4 : 0), 1, 4, '#ffffff');
      }
    }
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

  // ---- lower third -------------------------------------------------------------------------------

  // Two name plates meeting on a diagonal: you on the left in your colour, them on the right in ink. Each
  // carries the number that decides the exchange. `L` / `R` = { p, tag, stat: [label, value], hl }.
  // `duel`: a taller strip with Guts and every stat instead, the ones in use (`hl`) underlined.
  plates(r, L, R, duel = false) {
    const y = duel ? DUEL_Y : PLATE_Y, h = PLATE_Y + PLATE_H - y;
    this.floor(r, y);
    const { ctx } = r;
    slab(r, 0, y, 250, h, shade(ctx, y, h, sideTone(true)), { rt: 10 });
    slab(r, 253, y, W - 253, h, shade(ctx, y, h, sideTone(false)), { l: 10 });
    slab(r, 250, y, 3, h, C.gold, { l: 10, rt: 10 });
    r.rect(0, y, W, 0.8, 'rgba(255,255,255,0.35)');
    const half = (o, left) => {
      if (!o) return;
      const { p } = o, c = WHITE, q = 'rgba(255,255,255,0.78)', at = left ? 10 : W - 10, dir = left ? 1 : -1;
      const w = r.text(p.name, at, y + 4, { c, size: 12, bold: true, align: left ? 'left' : 'right', measure: true, max: 104 });
      r.text(o.tag, at + dir * (w + 5), y + 7.5, { c: q, size: 8, align: left ? 'left' : 'right', max: 60 });
      if (duel) {
        r.text(`${p.guts}/${p.maxGuts} guts`, left ? 234 : 262, y + 5.5, { c: p.guts < p.maxGuts * 0.3 ? '#ffc9bf' : c, size: 9, bold: true, align: left ? 'right' : 'left' });
        this.statRow(r, p, left ? 10 : 262, y + 20, 212, { c, hl: o.hl, atk: o.atk });
      } else if (!o.stat) return;
      else this.mainStat(r, o.stat, left, y, c, q);
      const f = gutsF(p);
      r.rect(left ? 0 : W - 100, y + h - 2, 100, 2, '#00000055'); // Guts
      const g = 100 * Math.max(0, p.guts / p.maxGuts);
      r.rect(left ? 0 : W - g, y + h - 2, g, 2, p.guts < p.maxGuts * 0.3 || f < 0.7 ? (left ? UI.deep : D.red) : c);
    };
    half(L, true);
    half(R, false);
  },

  mainStat(r, [label, value], left, y, c, q) {
    const nx = left ? 232 : 256, dir = left ? 1 : -1;
    const nw = r.text(value, nx, y + 0.5, { c, size: 19, bold: true, align: left ? 'right' : 'left', measure: true });
    r.text(label, nx - dir * (nw + 4), y + 7.5, { c: q, size: 8, align: left ? 'right' : 'left' });
  },

  // the stats that can matter for this side on one line; with a command chosen the ones it does not use step back
  statRow(r, p, x, y, w, { c, hl = {}, atk = true }) {
    const off = atk ? ['tac', 'blk', 'int'] : ['dri', 'sho', 'pas'];
    const keys = statKeys(p).filter((k) => !off.includes(k) || hl[k] !== undefined), cw = w / keys.length, any = Object.keys(hl).length > 0;
    keys.forEach((k, i) => {
      const X = x + i * cw, on = hl[k] !== undefined;
      r.ctx.save();
      if (any && !on) r.ctx.globalAlpha *= 0.72;
      const nw = r.text(p.masked ? '?' : fmt(p.stats[k]), X, y, { c, size: 11, bold: true, measure: true });
      const lw = r.text(STAT_TINY[k], X + nw + 2, y + 3.5, { c, size: 6.5, max: cw - nw - 5, measure: true });
      if (on) r.rect(X, y + 12.5, nw + 2 + Math.min(lw, cw - nw - 5), 1.5, c);
      r.ctx.restore();
    });
  },

  info(r, text, right = '', rightColor = C.dim) {
    r.text(text, 10, INFO_Y, { c: C.dim, size: 8, max: right ? 330 : 460 });
    if (right) r.text(right, W - 10, INFO_Y, { c: rightColor, size: 8, bold: true, align: 'right', max: 126 });
  },

  drawTalks(r) {
    this.back(r, '{back}: no plan');
    this.list.draw(r, ({ talk }, b, sel) => {
      r.text(talk.name, b.x + 6, b.y + 4, { c: sel ? WHITE : C.text, size: 10, bold: true, max: b.w - 12 });
      const good = r.wrap(talk.good, 38).slice(0, 2);
      good.forEach((l, i) => r.text(l, b.x + 6, b.y + 17 + i * 8, { c: sel ? D.green : C.green, size: 7, bold: true, max: b.w - 12 }));
      r.text(talk.bad, b.x + 6, b.y + 18 + good.length * 8, { c: sel ? D.red : C.red, size: 7, bold: true, max: b.w - 12 });
    });
  },

  drawCards(r) {
    const lean = this._g?.m && (this.mode === 'atk' || this.mode === 'skill') ? expects(this._g.m) : null;
    const n = this.list.items.length, big = this.list.cw > 72;
    this.list.draw(r, (it, b, sel, k) => {
      const c = it.disabled ? FAINT : sel ? WHITE : C.text, x = b.x + 6, w = b.w - 9;
      if (!it.right && !it.cost && !it.disabled) { r.text(sent(it.text), x, b.y + 13, { c, size: 12, bold: true, max: w }); return; }
      const kind = it.skill ? kindOf(it.skill) : CMD_KIND[it.cmd ?? it.id], z = big ? 11 : 9.5;
      if (kind) kindBadge(r, kind, x - 1.5, b.y + 4, z, { off: !!it.disabled });
      r.text(sent(it.text), kind ? x + z + 1 : x, b.y + 5, { c, size: big ? 9 : 8.2, bold: true, max: kind ? w - z - 1 : w });
      if (it.disabled) { r.wrap(sent(it.why || 'Not available'), Math.max(11, Math.floor(w / 4))).slice(0, 2).forEach((l, i) => r.text(l, x, b.y + 18 + i * 8.5, { c: FAINT, size: 7, max: w })); return; }
      const m = /^(\d+)%$/.exec(it.right ?? '');
      const v = m ? `${Math.round(m[1] * k)}%` : it.right; // odds count up as the cards arrive
      if (v) r.text(v, x, b.y + 14, { c: it.rightColor ? (sel ? it.rightColor : inkOf(it.rightColor)) : c, size: m ? 18 : 14, bold: true, max: w });
      if (it.skill) { // his rank, and how well they know this shot by now
        const right = b.x + b.w - 5, level = readLevel(this._g.m.home, it.skill);
        rankChip(r, it.skill.rank, right, b.y + 17, 7);
        if (isShotSkill(it.skill)) tip(r, { name: `Seen ${level} of 3`, desc: KNOWN[level] }, right - 18, b.y + 15, 20, 17);
        if (isShotSkill(it.skill)) for (let i = 0; i < 3; i++) r.rect(right - 3 - (2 - i) * 5, b.y + 27, 3, 3, i < level ? (sel ? D.red : C.red) : sel ? '#ffffff44' : LINE);
      }
      if (it.cost) r.text(`${it.cost} guts`, x, b.y + 34, { c: sel ? D.dim : C.dim, size: 7 });
      if (lean && idealFor(this._g.m, it.cmd ?? it.id) === lean) r.text('expected', b.x + b.w - 4, b.y + 34, { c: sel ? D.red : C.red, size: 7, bold: true, align: 'right' });
    });
    return n;
  },

  // F held: both players in full
  drawFullStats(g, r) {
    const f = g.input.finger, rest = f && !f.drag && f.y >= DUEL_Y && f.y < INFO_Y && g.input.heldSince(0) > STRIP_HOLD;
    if (!(g.input.stats || rest) || !this.pair) return;
    const { L, R, e } = this.pair;
    [[L, 92, accent()], [R, 242, OPP]].forEach(([o, x, c]) => {
      if (!o) return;
      panel(r, x, 38, 146, 142, { top: c, cut: 8, shadow: 4 });
      statCard(r, o.p, x + 10, 46, 126, { head: `${o.p.name}, ${o.p.role ?? o.p.pos}`, hl: o.hl ?? {}, form: gutsF(o.p), cost: o.cost ?? 0 });
    });
    void e;
  },

  // the players of an exchange, with the main stat each side uses
  setPair(r, L, R, duel = false) {
    const home = this._g.m.poss === 'home';
    const dress = (o, atk) => {
      if (!o) return null;
      const main = o.stats?.find(([k]) => k !== 'skill')?.[0];
      return { ...o, atk, hl: hlOf(o.stats ?? []), stat: main ? [STAT_NAME[main], o.p.masked ? '?' : fmt(o.p.stats[main])] : null };
    };
    this.pair = { L: dress(L, home), R: dress(R, !home) };
    this.plates(r, this.pair.L, this.pair.R, duel);
  },

  drawBottom(g, r) {
    const m = g.m, { mode } = this;
    this.pair = null;
    if (mode === 'field') return this.drawFieldPanels(g, r);
    if (mode === 'ready') return this.drawReady(g, r);
    if (mode === 'kick') return this.drawKick(g, r);
    if (mode === 'atk' || mode === 'skill') return this.drawAtkPanels(g, r);
    if (mode === 'def') return this.drawDefPanels(g, r);
    if (mode === 'save') return this.drawSavePanels(g, r);
    if (mode === 'aim') return this.drawAimPanels(g, r);
    if (mode === 'wallpick') return this.drawWallPanels(g, r);
    if (mode === 'result') {
      if (this.suspense) { drawCloseUp(r, this.an, this.over, this.t); return null; }
      const n = this.news?.res === this.an?.res ? this.news : null;
      if (!n) { this.floor(r, PLATE_Y); return null; }
      const goal = n.res.goal ? `${m.score.home} - ${m.score.away}` : null;
      drawOutcome(r, n, this.t - n.at, { lines: n.res.foul ? [] : m.last?.lines, score: goal, y: PLATE_Y }); // (a card is shown in its cutscene)
      return null;
    }
    // half time: the score takes over
    const talk = mode === 'talk', theirs = TALKS[m.away.talk];
    drawHalfTime(r, m, this.t - (this.halfAt ?? this.t));
    if (this.watching) return null; // a spectator sees the score, and the AI goes on by itself
    this.floor(r, PLATE_Y);
    r.text(talk ? 'Choose a plan' : 'Second half to come', 12, 191, { size: 16, bold: true, c: C.gold });
    const note = talk ? (theirs ? `They play: ${theirs.name}. ${theirs.good}. ${theirs.bad}.` : 'For the second half only.') : 'Everyone recovers Guts. Your coach is ready again. They kick off.';
    r.text(note, W - 12, 197, { c: C.dim, align: 'right', max: talk ? 320 : 270 });
    if (talk) this.drawTalks(r); else this.drawCards(r);
    return null;
  },

  // the dark board everything in the lower third stands on
  floor(r, y) {
    const { ctx } = r;
    ctx.fillStyle = shade(ctx, y, H - y, ['#18234a', '#090f22']); ctx.fillRect(0, y, W, H - y);
    r.rect(0, y, W, 1, UI.edgeHi);
  },

  inspected(g) {
    const m = g.m, F = m.f;
    if (this.inspect) return { ...this.inspect, locked: true };
    if (this.onPitch(this.mouse)) {
      const at = this.sceneAt(this.mouse), best = this.playerAt(g, at.x, at.y);
      if (best) return best;
    }
    if (m.poss === 'home') {
      const car = F.p.home[m.carrier];
      let b = null;
      F.p.away.forEach((pl, i) => { const d = dist(pl, car); if (!b || d < b.d) b = { side: 'away', idx: i, d }; });
      return b;
    }
    return { side: 'away', idx: m.carrier };
  },

  drawFieldPanels(g, r) {
    const m = g.m, home = m.poss === 'home', ctrl = m.home.field[m.f.ctrl];
    const ins = this.inspected(g), p = m[ins.side].field[ins.idx], mate = ins.side === 'home';
    // the stat that counts when these two meet: dribbling for the man on the ball, tackling (a keeper: his better hand) for the other
    const key = (q, ball) => (q.stats.cat > 0 ? saveStat(q) : ball ? 'dri' : 'tac'), num = (q, ball) => { const k = key(q, ball); return [STAT_NAME[k], q.masked ? '?' : fmt(q.stats[k])]; };
    const L = { p: ctrl, tag: ctrl.role, stat: num(ctrl, home) }, R = { p, tag: `${p.role}${mate ? ', yours' : ''}`, stat: num(p, !home && ins.idx === m.carrier) };
    this.pair = { L, R };
    this.plates(r, L, R);
    const side = (q, x) => {
      statGrid(r, q, x, 213, 148, { compact: true });
      const t = TENDENCIES[q.tendency] || TENDENCIES.balanced;
      r.text(`${q.guts}/${q.maxGuts} guts`, x, 241, { size: 8, bold: true, c: q.guts < q.maxGuts * 0.3 ? C.red : C.text });
      r.text(q.pos === 'GK' ? 'Keeper' : t.name, x + 60, 241, { c: C.dim, size: 8 });
      const agg = aggOf(q);
      if (q.pos !== 'GK' && (agg >= 1.2 || agg <= 0.7)) r.text(agg >= 1.2 ? 'Rough' : 'Clean', x + 104, 241, { c: agg >= 1.2 ? C.red : C.green, size: 8 });
      if (q.pos !== 'GK') tip(r, `ten_${t.id}`, x + 60, 240, 40, 11);
      if (q.masked) { r.text('Skills unknown', x, 253, { c: C.dim, size: 8 }); return; }
      if (!q.skills.length) r.text('No skills', x, 253, { c: FAINT, size: 8 });
      let sx = x; // icon and name; only the icons when he knows many
      for (const id of q.skills) {
        const s = skillOf(q, id);
        iconTile(r, id, sx, 252, 12, s.color, { tip: false });
        const w = q.skills.length > 2 || q.box ? 0 : r.text(s.name, sx + 15, 253.5, { size: 8, measure: true, max: 56 });
        tip(r, skillTip(q, id), sx, 252, w ? w + 15 : 12, 12);
        sx += w ? w + 21 : 15;
      }
      if (q.box) boxTag(r, q, q.skills.length ? sx + 2 : x + 40, 253, { max: x + 146 - sx });
    };
    side(ctrl, 10);
    side(p, 328);
    r.rect(166, 215, 1, 48, LINE);
    r.rect(318, 215, 1, 48, LINE);
    const tips = isTouch() ? [['2 fingers', home ? 'Pass, shoot, skill' : 'Next defender'], ['Tap', home ? 'Run there' : 'Run, or take a man'], ['Drag', 'He follows'], ['Score', 'Tap it to pause'], ['Names', 'Hold for all stats']] : home ? [['{menu}', 'Pass, shoot, skill'], ['Arrows', 'Run with the ball'], ['{prev} {next}', 'Look at players'], ['{stats}', 'Hold for all stats'], ['{pause}', 'Pause']]
      : [['{ok}', 'Switch defender'], ['Arrows', 'Close him down'], ['{prev} {next}', 'Look at players'], ['{stats}', 'Hold for all stats'], ['{pause}', 'Pause']];
    tips.forEach(([key, t], i) => {
      const k = key === 'Arrows' && modeOf() === 'pad' ? 'Stick' : keyText(key), y = 212 + i * 11, w = k.length * 4.3 + 7;
      chip(r, '', 174, y, { color: i ? '#33446f' : C.gold, w, h: 10 });
      r.text(k, 174 + w / 2, y + 0.8, { c: i ? C.text : UI.goldInk, size: 7.5, bold: true, align: 'center' });
      const x = isTouch() ? 224 : 212;
      r.text(t, x, y + 0.8, { size: 8, bold: !i, max: 314 - x });
    });
  },

  drawAtkPanels(g, r) {
    const m = g.m, it = this.list.cur, c = m.home.field[m.carrier];
    let e = null;
    if (it && !it.disabled) {
      const key = `${this.mode}${it.id}`;
      if (!this.est || this.est.key !== key) {
        let choice = null;
        if ((m.recv || m.set) && this.mode === 'atk' && it.cmd) choice = { cmd: it.cmd, skillId: it.skillId };
        else if (this.mode === 'atk' && ['dribble', 'pass', 'long', 'wall', 'shoot'].includes(it.id)) choice = { cmd: it.id };
        else if (this.mode === 'skill') choice = { cmd: it.cmd, skillId: it.id };
        this.est = { key, e: choice ? estimateAttack(m, choice) : null };
      }
      e = this.est.e;
    }
    // a shot is against the keeper as much as against the man in front
    const keeper = e?.shot || (m.recv && m.recv.marker == null) || m.set?.type === 'penalty';
    const them = m.away.field[keeper ? 0 : e?.eng ?? m.recv?.marker ?? m.eng ?? 1];
    this.setPair(r, { p: c, tag: c.role, stats: e?.atkStats, cost: e?.guts.cost }, this.free && !keeper && !e?.eng ? null : { p: them, tag: them.role, stats: keeper && e?.gk ? e.gk.stats : e?.defStats }, true);
    if (this.msg) this.info(r, sent(this.msg));
    else if (e?.shot) {
      const segs = [['Goal', e.goal, C.green], ...(e.tackled ? [['Tackled', e.tackled, '#c2447c']] : []), ['Blocked', e.blocked, '#2f6bff'], ['Saved', e.saved + e.rebound, '#a878f0'], ...(e.cleared ? [['Keeper first', e.cleared, '#c2447c']] : []), ['Wide', e.miss, '#7283aa']];
      let x = 10;
      for (const [n, v, col] of segs) { r.rect(x, INFO_Y + 3, 150 * v, 5, col); x += 150 * v; }
      x = 170;
      const gap = e.tackled ? 6 : 10;
      for (const [n, v, col] of segs) { r.rect(x, INFO_Y + 3, 5, 5, col); x += 8 + r.text(`${n} ${pct(v)}`, x + 8, INFO_Y, { size: 8, bold: n === 'Goal', measure: true }) + gap; }
      const why = viewNote(e.view);
      if (why && x < W - 80) r.text(why, W - 10, INFO_Y, { c: C.red, size: 8, bold: true, align: 'right', max: W - 16 - x });
    } else if (e) this.info(r, it.skill && this.mode === 'skill' ? it.skill.desc : this.helpText(it, m), e.rush ? `Keeper comes out: ${pct(e.rush)}` : e.engName ? '' : 'Nobody marks him', e.rush ? C.gold : C.green);
    else this.info(r, it?.disabled ? sent(it.why || 'NOT AVAILABLE') : this.helpText(it, m));
    this.drawCards(r);
    if (this.mode === 'skill' || this.closable) this.back(r, this.mode === 'skill' ? '{back}: back' : '{menu}: close', DUEL_Y);
  },

  // reminder of the way out, on the free space right of the cards or over the grass
  back(r, text, top = PLATE_Y) {
    const w = isTouch() ? 82 : 46;
    if (isTouch()) text = text.replace(/\{\w+\}/, 'Two fingers');
    panel(r, W - w, top - 14, w + 8, 13.5, { cut: 3, shadow: 0 });
    r.text(text, W - w / 2, top - 11, { c: WHITE, size: 7.5, align: 'center' });
  },

  helpText(it, m) {
    if (!it) return '';
    if (m.recv && RECV_HELP[it.id]) return RECV_HELP[it.id];
    if (m.set && SET_HELP[it.id]) return SET_HELP[it.id];
    const o = {
      dribble: 'Run at the defender. Beats TACKLE least often; he may guess your move.',
      pass: 'Pass along the ground. Only opponents in its path can cut it out.',
      long: 'Lob over defenders. Longer range, less accurate, can be cut while the ball is low.',
      wall: this.free ? '1-2: play it off a teammate and run on. In the box the return is a high or a low ball.' : '1-2: give-and-go past the defender. Great against a tackle, weak against an intercept.',
      shoot: 'The closer and the straighter, the harder the shot.',
      skill: 'Special moves cost extra Guts but add big power.',
      coach: m.home.coach ? `${coachText(m.home.coach)} Once per half, takes no turn.` : '',
    };
    return o[it.id] || it.skill?.desc || '';
  },

  drawSavePanels(g, r) {
    const m = g.m, it = this.list.cur, e = it?.e, gk = m.home.field[0], A = m.away.field[m.carrier], S = m.save;
    const hand = it?.choice?.cmd ?? (saveStat(gk) === 'pun' ? 'punch' : 'catch');
    this.setPair(r, { p: gk, tag: 'GK', stats: statsUsed(hand, 'def', { p: gk }), cost: it?.cost }, { p: A, tag: A.role, stats: statsUsed(S.cmd, 'atk', { p: A }) }, true);
    const t = S.skillId ? SKILLS[S.skillId].name : 'Shot on goal', w = t.length * 6 + 20;
    slab(r, W - w, DUEL_Y - 20, w, 20, shade(r.ctx, DUEL_Y - 20, 20, sideTone(false)), { l: 8 });
    r.rect(W - w, DUEL_Y - 20, w, 0.8, '#ffffff66');
    r.text(t, W - w + 8, DUEL_Y - 17.5, { c: WHITE, size: 12, bold: true });
    if (this.msg) this.info(r, sent(this.msg));
    else if (it?.disabled) this.info(r, sent(it.why));
    else this.info(r, it?.skill ? it.skill.desc : SAVE_HELP[it?.id] ?? '', e ? `Loose ball ${pct(e.loose)}, goal ${pct(e.goal)}` : '', C.dim);
    this.drawCards(r);
    if (this.saveSkills) this.back(r, '{back}: back', DUEL_Y - 20);
  },

  drawDefPanels(g, r) {
    const m = g.m, it = this.list.cur, tell = getTell(m);
    const key = `def${it?.id}`;
    if (it && it.id !== 'coach' && (!this.est || this.est.key !== key)) this.est = { key, e: it.e ?? estimateDefense(m, it.id, { gk: this.gkPick ?? 'stay' }) };
    const e = it && it.id !== 'coach' ? this.est.e : null;
    const keeper = m.recv && !this.gkPick;
    const A = m.away.field[m.carrier], mine = m.home.field[keeper ? 0 : e?.eng ?? m.eng ?? 1];
    this.setPair(r, { p: mine, tag: mine.role, stats: keeper && it?.gk ? statsUsed(it.id, 'def', { p: mine }) : e?.defStats, cost: keeper ? it?.cost : e?.cost }, { p: A, tag: A.role, stats: tell ? e?.atkStats : null }, true);
    if (tell) { // what he seems to be up to
      const t = sent(INTENT_TEXT[tell.cmd]) + (tell.sure ? '' : '?'), w = t.length * 6 + 78;
      slab(r, W - w, DUEL_Y - 20, w, 20, shade(r.ctx, DUEL_Y - 20, 20, sideTone(false)), { l: 8 });
    r.rect(W - w, DUEL_Y - 20, w, 0.8, '#ffffff66');
      r.text(t, W - w + 8, DUEL_Y - 17.5, { c: WHITE, size: 12, bold: true });
      r.text(tell.sure ? 'certain' : `true ${pct(tell.acc)} of the time`, W - 6, DUEL_Y - 13, { c: '#d5e2ff', size: 7, align: 'right' });
    }
    if (this.msg) this.info(r, sent(this.msg));
    else if (it?.id === 'hold') this.info(r, HOLD_HELP);
    else if (it?.gk) this.info(r, RECV_HELP[it.id], m.recv.marker == null ? 'Nobody marks him' : 'Your marker is next', m.recv.marker == null ? C.red : C.dim);
    else if (e) {
      const bits = Object.entries(e.byCmd).map(([c, v]) => `${SHORT[c]} ${pct(v.stop)}`).join(', ');
      this.info(r, `Stops ${bits}`, e.foul ? `Foul risk ${pct(e.foul)}` : '', e.foul >= 0.2 ? C.red : C.gold);
    } else if (it) this.info(r, this.helpText(it, m));
    this.drawCards(r);
    if (this.gkPick) this.back(r, '{back}: back', DUEL_Y - 20);
    if (tell && !m.set) { // the counter that beats the tell gets a mark
      const i = this.list.items.findIndex((k) => k.id === idealFor(m, tell.cmd)), b = i >= 0 && this.list.box(i);
      if (b) r.text('Beats this', b.x + b.w - 5, b.y + (i === this.list.idx ? 29 : 34), { c: i === this.list.idx ? D.gold : C.gold, size: 7, bold: true, align: 'right' });
    }
  },

  drawWallOverlay(g, r) {
    const m = g.m, W_ = this.wp;
    const c = m.f.p.home[m.carrier];
    W_.cands.forEach((i, k) => {
      const pl = m.f.p.home[i];
      const sel = k === W_.i;
      const col = sel ? D.gold : '#ffffff';
      r.circle(px(pl.x), py(pl.y) - 2, sel ? 9 + Math.sin(this.t * 10) : 7, col, false);
      if (sel) {
        r.ctx.save();
        r.ctx.setLineDash([3, 3]);
        r.ctx.strokeStyle = D.gold;
        r.ctx.beginPath();
        r.ctx.moveTo(px(c.x), py(c.y));
        r.ctx.lineTo(px(pl.x), py(pl.y));
        r.ctx.stroke();
        r.ctx.restore();
      }
    });
    const e = this.est, i = W_.cands[W_.i];
    if (e) { // where he gets it back
      const pl = m.f.p.home[i], to = wallEnd(m, 'home', e.eng), { ctx } = r;
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = D.gold;
      ctx.beginPath(); ctx.moveTo(px(pl.x), py(pl.y)); ctx.lineTo(px(to.x), py(to.y)); ctx.stroke();
      ctx.restore();
      r.circle(px(to.x), py(to.y), 4 + Math.sin(this.t * 8), D.green, false);
      r.circle(px(to.x), py(to.y), 1.5, D.green);
    }
    const eng = e?.eng != null ? m.f.p.away[e.eng] : null;
    if (eng) r.circle(px(eng.x), py(eng.y) - 2, 8, D.red, false);
  },

  // blocks of big figures for the modes where you point at the pitch instead of picking a card
  figures(r, list) {
    let x = 10;
    for (const [label, value, color = C.text, w = 90] of list) {
      r.text(label, x, 214, { c: C.dim, size: 7.5, max: w - 8 });
      r.text(value, x, 224, { c: color, size: /^\d+%$/.test(value) ? 24 : 14, bold: true, max: w - 8 });
      x += w;
    }
  },

  keys(r, text) { r.text(text, 10, 257, { c: C.dim, size: 7.5, max: 460 }); },

  drawWallPanels(g, r) {
    const m = g.m, W_ = this.wp, idx = W_.cands[W_.i];
    if (!this.est) this.est = estimateAttack(m, { cmd: 'wall', skillId: W_.skillId ?? undefined, target: idx });
    const e = this.est, c = m.home.field[m.carrier], pm = m.home.field[idx], them = m.away.field[e.eng ?? 1];
    this.setPair(r, { p: c, tag: c.role, stats: e.atkStats, cost: e.guts.cost }, { p: them, tag: them.role, stats: e.defStats });
    this.figures(r, [['Success', pct(e.p), inkOf(pctColor(e.p)), 78], ['Partner', pm.name, C.text, 118], ['His passing', fmt(passing(pm)), C.text, 78], ['Cost', `${e.guts.cost} guts`, C.text, 90]]);
    const box = !m.noRecv && inBox('home', wallEnd(m, 'home', e.eng));
    const note = box ? `You get it back in the box as a ${wallHeight(m, 'home', idx, e.eng, W_.skillId ? SKILLS[W_.skillId] : null)} ball.` : m.eng == null ? 'You run on and get it back further up.' : 'Beats a tackle, loses to an intercept.';
    r.wrap(note, 26).forEach((l, i) => r.text(l, 380, 226 + i * 10, { c: C.dim }));
    this.keys(r, isTouch() ? 'Tap a partner to see the odds, tap him again to play it    Two fingers: back' : 'Left / Right: partner    {ok}: play it    {back}: back    {stats}: all stats');
  },

  drawAimPanels(g, r) {
    const m = g.m, A = this.aim, e = this.est, c = m.home.field[m.carrier];
    const on = this.aimedPlayer(g);
    const rc = e?.recv[0], cut = e?.cutBy.find((o) => o.p >= 0.03 && inSight(m, m.f.p.away[o.idx]));
    // the man under the cursor, else whoever threatens the pass
    const other = on ? m[on.side].field[on.idx] : cut ? m.away.field[cut.idx] : null;
    this.setPair(r, { p: c, tag: c.role, stats: e?.atkStats, cost: e?.guts.cost },
      other && { p: other, tag: on ? (on.side === 'home' ? `${other.role}, yours` : other.role) : `${other.role}, threat`, stats: on?.side === 'home' ? null : statsUsed('intercept', 'def', { p: other }) });
    if (!e) return;
    const skill = A.skillId ? SKILLS[A.skillId] : null, sk = skill ? skill.name : A.cmd === 'lay' ? 'First-time pass' : A.cmd === 'long' ? 'Long pass' : 'Short pass';
    this.figures(r, [[sk, pct(e.p), inkOf(pctColor(e.p)), 78],
      ['Gets it', rc ? `${shortName(rc)} ${pct(rc.p)}` : 'Nobody', rc ? UI.deep : C.red, 128],
      ['Can cut it out', cut ? `${shortName(cut)} ${pct(cut.p)}` : m.arena === 'fog' ? 'Nobody you see' : 'Nobody', cut ? C.red : C.text, 128],
      ['Cost', `${e.guts.cost} guts`, C.text, 60]]);
    const box = !m.noRecv && inBox('home', A);
    const note = e.outOfRange ? 'Too far: it will fall short.' : box ? ((skill?.height ?? (isLob(A.cmd, skill) ? 'high' : 'low')) === 'high' ? 'In the box: a high ball.' : 'In the box: a low ball.') : on && other.skills.length && !other.masked ? `Skills: ${other.skills.map((id) => SKILLS[id].name).join(', ')}` : 'Lead a runner into space.';
    r.wrap(note, 16).slice(0, 3).forEach((l, i) => r.text(l, 408, 214 + i * 10, { c: e.outOfRange ? C.red : C.text, max: 66 }));
    this.keys(r, isTouch() ? 'Tap or drag to aim, then tap the cursor to kick    Two fingers: back' : `Arrows / mouse: aim    {prev} {next}: next teammate    {ok}: kick    ${this.closable ? '{back}: back    {menu}: close' : '{back}: back'}    {stats}: all stats`);
  },
};
