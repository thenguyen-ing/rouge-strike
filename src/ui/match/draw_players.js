// Part of the match screen (screens_match.js). Players, ball and referee on the pitch. No text here.
import { homeKit, keeperKit } from '../kits.js';
import { shortName } from '../../data/nations.js';
import { D, WHITE, OPP, accent, onAccent } from '../theme.js';
import { lookOf } from '../look.js';
import { SKILLS } from '../../data/skills.js';
import { newGait, stepGait } from '../gait.js';
import { lobHeight } from '../../engine/match.js';
import { dist } from '../../engine/field.js';
import { px, py, drawPlayer, drawBall } from '../pitch.js';
import { LOB_PX } from '../match_anim.js';
import { refOf, REF_KIT } from '../cutscene.js';
import { walkAt, WALK, kickAt, KICK_WIND, BLOW } from '../restart.js';
import { lowerThird } from '../manga.js';
import { inSight } from '../../engine/arena.js';
import { pushTrail, drawTrail, drawSkillFx } from '../skill_fx.js';
import { embers } from '../ball_fx.js';
import { PACE, lerp, clamp01, ease } from './words.js';

export const drawPlayers = {
  drawKick(g, r) {
    const m = g.m, { side, to } = m.kick, home = side === 'home', F = m[side].field;
    lowerThird(r, 1, { tag: 'Goal kick', note: `${shortName(F[0])} kicks it out`, color: home ? accent() : OPP, onTag: home ? onAccent() : WHITE, right: `${m.score.home} - ${m.score.away}`, skip: true, name: kickAt(this.kick, this.kick.t).u >= 1 ? F[to].name : 'Up it goes' });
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
};
