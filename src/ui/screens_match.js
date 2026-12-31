// The match screen. Captain-Tsubasa style: you run the ball carrier around the pitch in real time; touching a
// defender (probability shown) starts a battle where you pick a command and see the odds before you commit.
// Here: state, clock and the order of drawing. Everything else the screen can do is in match/, one topic per file; each file is a
// part of the same object, so `this` is the match screen everywhere.
import { Cards } from './widgets.js';
import { view, H } from './renderer.js';
import { button } from './chrome.js';
import { Scoreboard } from './scoreboard.js';
import { drawFullTime } from './match_hud.js';
import { flatOf } from './look.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { autoInitiate } from '../engine/auto.js';
import { startMatch } from '../engine/run.js';
import { passTime, aiInitiate } from '../engine/match.js';
import { stepField, FW, FH } from '../engine/field.js';
import { estimatePass } from '../engine/preview.js';
import { drawGrass, drawPlayer } from './pitch.js';
import { createTutorial } from './tutorial.js';
import { drawCutIn } from './match_anim.js';
import { withCamera, drawGoal, drawDim, drawSpeedLines } from './shot_anim.js';
import { drawHypeBack, drawHypeFront } from './hype_fx.js';
import { updateScene, drawScene } from './cutscene.js';
import { atKickoff } from './restart.js';
import { SKIN, drawGround, drawWeather } from './arena_fx.js';
import { MatchCamera } from './match_camera.js';
import { Stadium } from './stadium.js';
import { matchMusic, mapTrack } from './match_music.js';
import { BallFx } from './ball_fx.js';
import { PACE, WATCH_Y, CARD_Y, NEXT } from './match/words.js';
import { menus } from './match/menus.js';
import { flow } from './match/flow.js';
import { input } from './match/input.js';
import { auto } from './match/auto.js';
import { drawPlayers } from './match/draw_players.js';
import { drawAims } from './match/draw_aim.js';
import { drawBoard } from './match/draw_board.js';
import { drawPlates } from './match/draw_plates.js';
import { drawPanels } from './match/draw_panels.js';

export { PACE };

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
    this.list = new Cards({ x: view.l + 6, y: CARD_Y, w: view.r - view.l - 12, h: H - CARD_Y, maxW: 116, items });
    const first = items.findIndex((i) => !i.disabled);
    this.list.idx = first < 0 ? 0 : first;
    this.est = null;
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
    const cam = this.down ? { ...rest, cy: rest.cy + this.down } : rest;
    fx.cam = cam;
    if (this.down) r.band(0, H, '#0b120f'); // the dark above the stand and below the pitch
    withCamera(r, cam, () => {
      // everything up to drawActors lies under the players
      drawGrass(r, this.suspense ? { poss: this.an.res.side } : m, skin, this.t); // the bands must not give away who won it
      if (m.arena) drawGround(r, m, this.t);
      this.stadium.draw(r, cam, skin);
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
    if (!watching) withCamera(r, cam, () => { // what points at places on the pitch moves with it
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
};

// the other parts; defineProperties and not Object.assign, because some of them are getters
for (const part of [menus, flow, input, auto, drawPlayers, drawAims, drawBoard, drawPlates, drawPanels]) Object.defineProperties(match, Object.getOwnPropertyDescriptors(part));
