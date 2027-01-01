// Card mode: the pitch between the two benches. Shows where the ball is and who stands in the way; knows no rules.
import { homeKit, keeperKit } from '../kits.js';
import { OPP } from '../theme.js';
import { px, py, drawPlayer, drawBall, GROUND } from '../pitch.js';
import { drawTurf, drawLines, drawNets, drawFlags } from '../turf.js';
import { layer } from '../layers.js';
import { lookOf } from '../look.js';
import { figure, POSES } from '../figure.js';
import { spare } from '../manga.js';
import { Stadium } from '../stadium.js';
import { pushTrail, drawTrail, drawSkillFx } from '../skill_fx.js';
import { fx } from '../fx.js';
import { reduced, pop } from '../motion.js';
import { focusLines } from '../manga.js';
import { drawIcon } from '../icons.js';
import { guards, out as sitsOut } from '../../engine/cardmode/rules.js';

export const BOX = { x: 66, y: 20, w: 348, h: 129 }; // where the pitch is on the screen
const S = BOX.w / 480, TOP = 9; // scale; the first line of the scene that is seen
const SEEN = { x: 0, y: TOP - 2, w: 480, h: BOX.h / S + 4 };
const AREA_X = [3, 21, 46, 71]; // keeper and the three areas, for the side that plays to the right
const WARM = ['run', 'stand', 'down', 'slide', 'hit', 'kick', 'wind', 'dive', 'jump', 'cheer']; // in the order they are likely to be needed
const kitFor = (m) => (m.side === 0 ? (m.pos === 'GK' ? keeperKit() : homeKit()) : m.pos === 'GK' ? '#9cf07a' : OPP);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => { const q = clamp(k, 0, 1); return q * q * (3 - 2 * q); }, lerp = (a, b, k) => a + (b - a) * k;
export const toScreen = (x, y) => ({ x: BOX.x + px(x) * S, y: BOX.y + (py(y) - TOP) * S });

export class Stage {
  constructor() { this.stadium = new Stadium(); this.men = new Map(); this.jobs = []; this.trail = []; this.t = 0; this.ball = { x: 50, y: 16, h: 0, by: null }; this.zone = 0; this.tail = ['fire', '#ffd24a']; this.star = null; this.todo = null; }
  // Where everybody belongs now. A man stays where the last play has left him; only who has changed his area, who meets the man on the ball
  // and, after a goal or a ball in the keeper's hands (`M.resets`), everybody moves.
  places(M) {
    const d = M.side === 0 ? 1 : -1, foes = guards(M), all = this.resets !== M.resets, at = new Map(), free = new Set();
    this.resets = M.resets;
    for (const T of M.teams) for (const pos of ['GK', 'DF', 'MF', 'FW']) {
      const L = T.men.filter((m) => m.pos === pos);
      L.forEach((m, i) => {
        const was = this.men.get(m), lane = L.length === 1 ? (pos === 'GK' ? 16 : pos === 'FW' ? 14 : 17) : i ? 24.5 : 8;
        if (was && !all && was.at === m.at) { at.set(m, { x: was.x, y: was.y, at: m.at }); return; }
        free.add(m); at.set(m, { x: T.side === 0 ? AREA_X[m.at] : 100 - AREA_X[m.at && 4 - m.at], y: was && !all ? was.y : lane, at: m.at });
      });
    }
    const c = at.get(M.car), out = [...M.beaten].map((m) => at.get(m));
    if (out.length) c.x = clamp(Math.max(...out.map((q) => q.x * d)) * d + d * 6, 14, 86); // he has gone past them
    if (free.has(M.car)) c.y = clamp(c.y, 7, 25);
    foes.forEach((m, i) => { const q = at.get(m); free.add(m); q.x = clamp(c.x + d * (7.5 + i * 1.5), 9, 91); q.y = clamp(foes.length === 1 ? c.y + (c.y > 16 ? -1.5 : 1.5) : c.y + (i - (foes.length - 1) / 2) * 9, 3, 29); });
    const list = [...at.entries()];
    for (let n = 0; n < 8; n++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const [ma, a] = list[i], [mb, b] = list[j], dx = (b.x - a.x) * 1.1, dy = (b.y - a.y) * 1.25, w = Math.hypot(dx, dy);
      if (w >= 7) continue;
      const k = (7 - w) / 1.25, u = dy < 0 ? -1 : 1, may = (m) => free.has(m) && m !== M.car;
      if (may(mb)) b.y = clamp(b.y + u * k, 5, 27); else if (may(ma)) a.y = clamp(a.y - u * k, 5, 27);
    }
    return at;
  }
  // everybody to his place, on foot or at once
  setUp(M, d = 0.6, jump = false) {
    this.M = M; this.dir = M.side === 0 ? 1 : -1; this.trail = []; this.hot = false; this.zone = M.side === 0 ? M.z : 4 - M.z;
    if (!jump) this.settle();
    for (const [m, q] of this.places(M)) {
      const a = this.men.get(m) ?? { ...q, pose: 'stand', since: 0 };
      this.men.set(m, a); a.at = q.at;
      if (jump) Object.assign(a, q); else if (Math.hypot(a.x - q.x, a.y - q.y) > 0.4) this.go(m, q, 0, d); else if (!M.beaten.has(m)) this.pose(m, sitsOut(M, m) ? 'down' : 'stand');
    }
    if (this.ball.by !== M.car) { if (jump) this.ball.by = M.car; else this.fly(M.car, 0, d, 4); }
  }
  // He acts out his own card: the pitch goes dark, the camera comes closer, and his sign is round him (`look` = one of ACT in flare.js)
  act(m, look) { this.star = { m, look, at: this.t, end: null, pose: this.men.get(m).pose }; this.pose(m, look.pose); }
  endAct() { const S = this.star; if (S && S.end === null) { S.end = this.t; this.pose(S.m, S.pose); } }
  job(t0, d, step, end) { this.jobs.push({ t0: this.t + t0, d, step, end }); }
  settle() { for (let i = 0; i < 60 && this.jobs.length; i++) this.update(0.05, true); }
  pose(m, pose) { const q = this.men.get(m); if (q && q.pose !== pose) { q.pose = pose; q.since = this.t; } }
  go(m, to, t0, d, pose = 'run', then = 'stand') {
    let a = null;
    const q = this.men.get(m);
    this.job(t0, d, (k) => { if (!a) { a = { x: q.x, y: q.y }; if (Math.hypot(to.x - a.x, to.y - a.y) > 1.2 || pose !== 'run') this.pose(m, pose); q.dir = Math.abs(to.x - a.x) > 1.5 ? Math.sign(to.x - a.x) : null; } q.x = lerp(a.x, to.x, ease(k)); q.y = lerp(a.y, to.y, ease(k)); }, () => { if (then) this.pose(m, then); q.dir = null; });
  }
  at(t0, fn) { this.job(t0, 0, () => {}, fn); }
  spot(m) { return this.men.get(m); }
  foot(m) { const q = this.men.get(m); return { x: q.x + (m.side === 0 ? 3 : -3), y: q.y + 2.2, h: 0 }; }
  // the ball to a man (he then has it) or to a point
  fly(to, t0, d, high = 0, end = null) {
    let a = null;
    const man = !!to.skill;
    this.job(t0, d, (k) => { a ??= { ...this.ball }; this.ball.by = null; const b = man ? this.foot(to) : to; this.ball.x = lerp(a.x, b.x, k); this.ball.y = lerp(a.y, b.y, k); this.ball.h = lerp(a.h, b.h ?? 0, k) + Math.sin(Math.PI * k) * high; }, () => { if (man) this.ball.by = to; end?.(); });
  }
  get goal() { return { x: this.dir > 0 ? 100.8 : -0.8, y: 16 }; }
  sparks(m) { const q = this.spot(m), p = toScreen(q.x, q.y); fx.sparks(p.x, p.y - 3); }
  cheer(side) { this.stadium.goal = { side: side === 0 ? 'home' : 'away', age: 0 }; this.stadium.up[side === 0 ? 'home' : 'away'] = 1; for (const m of this.M.teams[side].men.slice(1)) this.pose(m, 'cheer'); const p = toScreen(this.goal.x, 16); fx.confetti(p.x, p.y); fx.shake(3, 0.3); }

  update(dt, still = false) {
    this.t += dt;
    const live = this.jobs; this.jobs = [];
    for (const j of live) {
      if (this.t < j.t0) { this.jobs.push(j); continue; }
      const k = j.d ? Math.min(1, (this.t - j.t0) / j.d) : 1;
      j.step(k);
      if (k < 1) this.jobs.push(j); else j.end?.();
    }
    if (this.ball.by) Object.assign(this.ball, this.foot(this.ball.by));
    if (!still) this.stadium.update(dt, { f: { ball: { x: this.ball.x } }, poss: this.M?.side === 1 ? 'away' : 'home' }, null, false);
  }

  draw(r, { rings = [], lit = null, flares = [] } = {}) {
    const { ctx } = r, A = this.star, near = A ? clamp((this.t - A.at) / 0.22, 0, 1) * (A.end === null ? 1 : 1 - clamp((this.t - A.end) / 0.25, 0, 1)) : 0, man = A && this.spot(A.m);
    if (A && A.end !== null && this.t > A.end + 0.25) this.star = null;
    ctx.save();
    ctx.beginPath(); ctx.rect(BOX.x, BOX.y, BOX.w, BOX.h); ctx.clip();
    ctx.translate(BOX.x, BOX.y - TOP * S); ctx.scale(S, S);
    if (near && !reduced()) { const z = 1 + 0.55 * ease(near), cx = clamp(px(man.x), 480 * 0.5 / z, 480 - 480 * 0.5 / z), h = BOX.h / S / 2, cy = clamp(py(man.y) - 6, TOP + h / z, TOP + h * 2 - h / z); ctx.translate(240, TOP + h); ctx.scale(z, z); ctx.translate(-240 - (cx - 240) * ease(near), -TOP - h - (cy - TOP - h) * ease(near)); }
    // Nothing of the ground moves, so it is one picture. The fans stand outside this window: they are not drawn at all.
    const ground = (q) => { drawTurf(q, GROUND, null, true); drawLines(q, GROUND); drawNets(q, GROUND); this.stadium.stands(q); };
    if (!layer(r, 'card pitch', '', SEEN.x, SEEN.y, SEEN.w, SEEN.h, (c) => ground(r.on(c)))) ground(r);
    drawFlags(r, GROUND, this.t); this.stadium.boards(r); this.stadium.atmosphere(r, true, SEEN);
    // the area the ball is in
    if (this.zone) { const a = px([0, 9, 36, 64][this.zone]), b = px([0, 36, 64, 91][this.zone]); ctx.fillStyle = 'rgba(255,255,255,0.17)'; ctx.beginPath(); ctx.moveTo(a + 8, py(0.4)); ctx.lineTo(b + 8, py(0.4)); ctx.lineTo(b - 8, py(31.6)); ctx.lineTo(a - 8, py(31.6)); ctx.fill(); }
    for (const [m, color, strong] of rings) { const q = this.spot(m); if (!q) continue; ctx.beginPath(); ctx.ellipse(px(q.x), py(q.y) + 8, 11, 4.8, 0, 0, 7); ctx.strokeStyle = color; ctx.lineWidth = strong ? 3.2 : 1.8; ctx.stroke(); if (strong) { ctx.globalAlpha = 0.3; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1; } }
    // who has just used a skill: light from the ground and a ring that spreads
    for (const f of flares) {
      const q = this.spot(f.m); if (!q) continue;
      const k = reduced() ? 1 : pop(f.age, 0.3), color = f.m.side === 0 ? '#ffd24a' : '#8dd0ff', o = { x: q.x, y: q.y, color, dir: 1 };
      drawSkillFx(r, [{ ...o, type: 'sun', r: 26 * k, a: 0.75 * f.k }, { ...o, type: 'shock', r: 10 + ((f.age * 1.3) % 1) * 24, a: (1 - ((f.age * 1.3) % 1)) * f.k }], this.t);
    }
    const sign = (q, L) => L.map(([type, o]) => ({ type, x: q.x, y: q.y, dir: A.m.side === 0 ? 1 : -1, color: A.look.color, a: near, ...o }));
    if (near) { ctx.fillStyle = `rgba(16,18,40,${0.62 * near})`; ctx.fillRect(0, 0, 480, 270); if (!reduced()) { ctx.globalAlpha = near; focusLines(ctx, px(man.x), py(man.y) - 4, this.t, { n: 44, inner: 46, color: '#ffffff', wide: 0.7 }); ctx.globalAlpha = 1; } drawSkillFx(r, sign(man, A.look.fx.slice(0, 1)), this.t); }
    for (const [m, q] of [...this.men.entries()].sort((a, b) => a[1].y - b[1].y)) {
      const col = kitFor(m);
      if (near && m !== A.m) ctx.globalAlpha = 1 - 0.65 * near;
      drawPlayer(r, px(q.x), py(q.y), { col, pose: q.pose, age: this.t - q.since, frame: Math.floor(this.t * (q.pose === 'run' ? 11 : 7)) + m.i * 2, dir: q.dir ?? (m.side === 0 ? 1 : -1), look: lookOf(m.p), scale: (lit === m ? 1.9 : 1.7) * (A?.m === m ? 1 + 0.25 * near : 1) }); ctx.globalAlpha = 1;
    }
    if (near) drawSkillFx(r, sign(man, A.look.fx.slice(1)), this.t);
    for (const f of flares) { const q = this.spot(f.m); if (!q || !f.icon || A?.m === f.m) continue; const k = reduced() ? 1 : pop(f.age, 0.3), z = 21 * k, x = px(q.x), y = py(q.y) - 29 - (reduced() ? 0 : Math.sin(f.age * 7) * 1.6); ctx.globalAlpha = f.k; r.circle(x, y, z * 0.62, '#292929'); r.circle(x, y, z * 0.54, '#ffffff'); drawIcon(r, f.icon, x - z * 0.4, y - z * 0.4, z * 0.8); ctx.globalAlpha = 1; }
    const X = px(this.ball.x), Y = py(this.ball.y) + 5;
    if (this.hot && !this.ball.by && !reduced()) { pushTrail(this.trail, X, Y - this.ball.h * 1.6, this.tail[0]); drawTrail(r, this.trail, this.tail[0], this.tail[1], this.t); }
    drawBall(r, X, Y, { h: this.ball.h * 1.6, spin: !this.ball.by, t: this.t, big: true });
    ctx.restore();
  }
  // Paints what the ten will need before they need it, one now and then: when everybody sets off at once, up to ten new pictures
  // would fall into one frame. Nothing of it is seen. The last ones are for the closer look at a man who plays his own card.
  warm(r) {
    if (!this.M) return;
    this.todo ??= [...WARM.flatMap((pose) => POSES[pose].flatMap((at, n) => this.M.teams.flatMap((T) => T.men.filter((m) => pose !== 'dive' || m.pos === 'GK').map((m) => [m, pose, n, at[2], 1])))), ...this.M.teams.flatMap((T) => T.men.map((m) => [m, 'stand', 0, 0, 1.55]))].reverse();
    if (!this.todo.length || !spare() || !r.on || !globalThis.document?.createElement) return;
    const { ctx } = r; ctx.save(); ctx.globalAlpha = 0;
    while (this.todo.length && spare()) { const [m, pose, n, age, z] = this.todo.at(-1); ctx.save(); ctx.scale(S * 1.7 * z, S * 1.7 * z); const done = figure(ctx, lookOf(m.p), kitFor(m), pose, n, age, true); ctx.restore(); if (!done) break; this.todo.pop(); }
    ctx.restore();
  }
  hit(x, y, men, reach = 14) { let best = null, d = reach; for (const m of men) { const q = this.spot(m), p = toScreen(q.x, q.y), k = Math.hypot(p.x - x, p.y - 4 - y); if (k < d) { d = k; best = m; } } return best; }
}
