// DEMO of the card mode: the pitch. Where everybody stands in a play, how he gets there, and what is seen while the cards are compared.
// It only follows the list of `resolve` and never tells how a duel ends before `show` says so.
import { homeKit, keeperKit } from '../../../src/ui/kits.js';
import { OPP, accent } from '../../../src/ui/theme.js';
import { px, py, drawPlayer, drawBall, drawGrass } from '../../../src/ui/pitch.js';
import { lookOf } from '../../../src/ui/look.js';
import { Stadium } from '../../../src/ui/stadium.js';
import { MatchCamera } from '../../../src/ui/match_camera.js';
import { pushTrail, drawTrail } from '../../../src/ui/skill_fx.js';
import { fx } from '../../../src/ui/fx.js';
import { reduced } from '../../../src/ui/motion.js';
import { audio } from '../../../src/audio.js';

const AT = { 1: 20, 2: 43, 3: 67, 4: 85 }; // how far up the pitch the ball is in each zone, 0..100
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => { const q = clamp(k, 0, 1); return q * q * (3 - 2 * q); }, lerp = (a, b, k) => a + (b - a) * k;
const HAND = { x: 3.2, y: 2.2 }; // the ball at the feet of the man who has it

export class Stage {
  constructor() { this.stadium = new Stadium(); this.camera = new MatchCamera({ calm: reduced() }); this.men = new Map(); this.jobs = []; this.trail = []; this.t = 0; this.style = null; this.ball = { x: 50, y: 16, h: 0, by: null }; }

  // Everybody's place in this play.
  places(M) {
    const { play: P, teams } = M, s = P.side, A = teams[s], D = teams[1 - s], X = (p) => (s === 0 ? p : 100 - p), at = new Map(), put = (m, p, y) => at.set(m, { p: clamp(p, 2.5, 97.5), y: clamp(y, 2.5, 29.5) });
    const cp = AT[P.z], cy = P.z === 4 ? lerp(P.car.lane, 16, 0.45) : P.car.lane;
    put(P.car, cp, cy);
    put(P.ch, cp + 7.5, cy + (cy > 16 ? -1.5 : 1.5));
    for (const m of P.mates) {
      const p = m.p.pos === 'DF' ? cp - 20 : m.p.pos === 'FW' ? Math.max(cp + 15, Math.min(88, AT[m.z] + 2)) : m.z > P.z ? AT[m.z] - 3 : cp - 1;
      const y = Math.abs(m.p.lane - cy) < 7 && Math.abs(p - cp) < 24 ? cy + (m.p.lane >= cy ? 9 : -9) : m.p.lane;
      put(m.p, p, y);
      if (m.marker) { const q = at.get(m.p); put(m.marker, q.p + 4, q.y + (cy > q.y ? 3.6 : -3.6)); }
    }
    P.guards.forEach((g, i) => put(g, lerp(cp, 100, 0.5) + 2, lerp(cy, 16, 0.6) + i * 5));
    for (const m of D.men.slice(1)) if (!at.has(m)) put(m, m.out ? cp - 9 : m.pos === 'FW' ? cp - 17 : m.pos === 'DF' ? Math.min(86, cp + 27) : cp - 6, m.out ? cy + (cy > 16 ? 7 : -7) : m.lane);
    put(A.men[0], 3, 16); put(D.men[0], 97, lerp(16, cy, 0.14));
    // nobody stands on somebody else
    const all = [...at.entries()];
    for (let n = 0; n < 8; n++) for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i][1], b = all[j][1], dx = (b.p - a.p) * 1.1, dy = (b.y - a.y) * 1.25, d = Math.hypot(dx, dy);
      if (d >= 6.8 || all[j][0] === P.ch) continue;
      const k = (6.8 - d) / 2, ux = d ? dx / d : 0, uy = d ? dy / d : 1;
      if (all[i][0] !== P.car && all[i][0] !== P.ch) { a.p -= ux * k; a.y = clamp(a.y - uy * k, 2.5, 29.5); }
      b.p += ux * k; b.y = clamp(b.y + uy * k, 2.5, 29.5);
    }
    return new Map(all.map(([m, q]) => [m, { x: X(q.p), y: q.y }]));
  }

  // Sends everybody to his place; at once (`jump`) or on foot.
  setUp(M, jump = false) {
    const at = this.places(M);
    this.M = M; this.dir = M.play.side === 0 ? 1 : -1; this.jobs = []; this.trail = []; this.style = null;
    for (const [m, q] of at) {
      const a = this.men.get(m) ?? { ...q };
      this.men.set(m, a);
      Object.assign(a, { pose: 'stand', since: this.t, h: 0 });
      if (jump) Object.assign(a, q); else this.go(m, q, 0, 0.75);
    }
    const from = { ...this.ball }, car = this.men.get(M.play.car);
    this.ball.by = null;
    if (jump || !Number.isFinite(from.x)) this.ball.by = M.play.car;
    else this.fly(() => ({ x: car.x + HAND.x * this.dir, y: car.y + HAND.y }), 0, 0.75, 0, () => { this.ball.by = M.play.car; });
  }

  // ---- small movements: each job runs from t0 for d seconds ----
  job(t0, d, step, end) { this.jobs.push({ t0: this.t + t0, d, step, end }); }
  go(m, to, t0, d, pose = 'run', then = 'stand') {
    let a = null;
    const q = this.men.get(m);
    this.job(t0, d, (k) => { if (!a) { a = { x: q.x, y: q.y }; const far = Math.hypot(to.x - a.x, to.y - a.y) > 1.2; if (far || pose !== 'run') this.pose(m, pose); q.dir = Math.abs(to.x - a.x) > 1.5 ? Math.sign(to.x - a.x) : null; } q.x = lerp(a.x, to.x, ease(k)); q.y = lerp(a.y, to.y, ease(k)); }, () => { if (then) this.pose(m, then); q.dir = null; });
  }
  pose(m, pose) { const q = this.men.get(m); if (q.pose !== pose) { q.pose = pose; q.since = this.t; } }
  at(t0, fn) { this.job(t0, 0, () => {}, fn); }
  fly(to, t0, d, high = 0, end = null) { let a = null; this.job(t0, d, (k) => { a ??= { x: this.ball.x, y: this.ball.y, h: this.ball.h }; this.ball.by = null; const b = typeof to === 'function' ? to() : to; this.ball.x = lerp(a.x, b.x, k); this.ball.y = lerp(a.y, b.y, k); this.ball.h = lerp(a.h, b.h ?? 0, k) + Math.sin(Math.PI * k) * high; }, end); }
  get goal() { return { x: this.dir > 0 ? 100.8 : -0.8, y: 16 }; }
  spot(m) { return this.men.get(m); }

  // ---- one entry of the list: `d` = how long until its result is known, 0 = there is nothing to wait for ----
  begin(e, d, next) {
    const { car, ch } = this.M.play, C = this.spot(car), H = this.spot(ch), s = this.dir;
    if (e.t === 'clash' && e.kind === 'dribble') {
      this.go(car, { x: H.x - s * 4.5, y: lerp(C.y, H.y, 0.5) }, 0, Math.max(0.35, d * 0.9), 'run', null);
      if (e.defs.length) this.at(d * 0.75, () => { this.pose(ch, 'slide'); audio.play('tackle'); });
    } else if (e.t === 'clash') {
      this.pose(car, 'wind');
      if (e.defs.length) this.go(ch, { x: C.x + s * 5, y: C.y + 0.5 }, 0, d * 0.8, 'run', 'ready');
      if (e.skill) { fx.sparks(px(C.x), py(C.y) - 6, accent()); audio.skillMusic(); }
    } else if (e.t === 'away') this.kick(e, next);
    else if (e.t === 'flip') { // the ball comes to the man beside the play, and there it is decided
      const m = this.spot(e.who);
      this.fly(() => ({ x: m.x - s * 2.5, y: m.y, h: e.role === 'guard' ? 4 : 0 }), 0, d * 0.9);
      this.pose(e.who, 'ready');
    } else if (e.t === 'keeper') {
      const k = this.spot(e.who), up = this.ball.y > 16 ? -1 : 1;
      this.corner = { x: this.goal.x, y: 16 + up * 3 };
      this.fly({ x: k.x - s * 5, y: 16 + up * 2.2, h: 5 }, 0, d * 0.95);
      this.at(d * 0.55, () => { this.go(e.who, { x: k.x, y: 16 + up * 2.4 }, 0, d * 0.4, 'dive', null); });
      this.camera.bump(0.16);
    } else if (e.t === 'partner') { const p = this.spot(e.who); this.pose(e.who, 'run'); p.dir = s; }
  }

  kick(e, next) {
    const { car } = this.M.play, C = this.spot(car), s = this.dir, to = next?.who ? this.spot(next.who) : null;
    this.pose(car, 'kick');
    this.ball.by = null;
    if (e.act === 'shoot') {
      audio.play('shoot'); this.camera.kick(s, 0, clamp(e.w / 14, 0.2, 1)); fx.dust(px(C.x), py(C.y) + 8, s);
      if (to) this.fly(() => ({ x: lerp(C.x, to.x, 0.55), y: lerp(C.y, to.y, 0.55), h: 3 }), 0.05, 0.4);
    } else audio.play('pass');
  }

  // Now it may be seen how it ended.
  show(e) {
    const { car, ch } = this.M.play, C = this.spot(car), H = this.spot(ch), s = this.dir;
    if (e.t === 'clash' && e.kind === 'dribble') {
      if (e.win) {
        this.go(car, { x: H.x + s * 7, y: H.y + (H.y > 16 ? -2.5 : 2.5) }, 0, 0.4); audio.play('dribble');
        if (e.defs.length) this.at(0.18, () => this.pose(ch, 'down'));
      } else { this.pose(car, 'hit'); this.at(0.3, () => this.pose(car, 'down')); this.win(ch, 0.25); fx.sparks(px(H.x), py(H.y)); fx.shake(2, 0.2); }
    } else if (e.t === 'clash' && e.defs.length) {
      if (e.win) { this.pose(ch, 'down'); audio.play('clash'); } else {
        this.pose(car, 'kick'); this.pose(ch, e.kind === 'shoot' ? 'jump' : 'slide'); audio.play(e.kind === 'shoot' ? 'block' : 'intercept');
        fx.sparks(px(H.x), py(H.y) - 4);
      }
    } else if (e.t === 'dodge') { this.pose(ch, 'hit'); audio.play('dribble'); } else if (e.t === 'flip') {
      const m = this.spot(e.who);
      if (e.win) { this.pose(e.who, e.close || e.role === 'marker' ? 'slide' : 'hit'); this.at(0.3, () => this.pose(e.who, 'down')); if (e.close) { fx.sparks(px(m.x), py(m.y) - 4); audio.play('block'); } } else {
        this.pose(e.who, e.role === 'guard' ? 'jump' : 'slide'); audio.play(e.role === 'guard' ? 'block' : 'intercept'); fx.sparks(px(m.x), py(m.y) - 4); this.win(e.who, 0.2);
      }
    } else if (e.t === 'keeper') {
      if (e.win) { this.fly({ ...this.corner, h: 5 }, 0, 0.14, 0, () => this.score()); this.at(0.3, () => this.pose(e.who, 'down')); } else {
        const k = this.spot(e.who); audio.play('save'); fx.sparks(px(k.x), py(k.y) - 5); fx.shake(1.6, 0.18); this.crowd(0.6, 0.55);
        if (e.hand === 'cat') this.win(e.who, 0.05); else this.fly({ x: k.x - s * 20, y: 24 }, 0, 0.55, 9);
      }
    }
  }
  // the ball now belongs to him
  win(m, t0) { const q = this.spot(m); this.fly(() => ({ x: q.x + HAND.x * -this.dir, y: q.y + HAND.y }), t0, 0.22, 0, () => { this.ball.by = m; this.ball.flip = true; }); }
  score() {
    const { side, car } = this.M.goals.at(-1) ? { side: this.M.goals.at(-1).side, car: this.M.play.car } : this.M.play;
    this.stadium.goal = { side: side === 0 ? 'home' : 'away', age: 0 };
    this.crowd(1, 0); audio.play(side === 0 ? 'goal' : 'concede'); audio.play('crowd'); if (side === 0) audio.goalMusic();
    fx.shake(3.5, 0.35); fx.confetti(px(this.goal.x), py(16) - 10);
    for (const m of this.M.teams[side].men.slice(1)) this.pose(m, 'cheer');
    const c = this.spot(car); this.go(car, { x: c.x + this.dir * 4, y: c.y }, 0, 0.6, 'run', 'cheer');
  }
  crowd(own, others) { const side = this.M.play.side === 0; this.stadium.up.home = Math.max(this.stadium.up.home, side ? own : others); this.stadium.up.away = Math.max(this.stadium.up.away, side ? others : own); }

  // The end of a play, once the last duel is over: a pass arrives, a shot goes wide.
  close(e) {
    const s = this.dir, { car } = this.M.play;
    if (e.out === 'pass') { const q = this.spot(e.to); this.fly(() => ({ x: q.x + HAND.x * s, y: q.y + HAND.y }), 0, 0.5, 5, () => { this.ball.by = e.to; }); this.crowd(e.z >= 3 ? 0.35 : 0.1, 0); } else if (e.out === 'wall') {
      const m = this.spot(e.mate), C = this.spot(car), to = { x: C.x + s * 20, y: C.y };
      this.fly(() => ({ x: m.x, y: m.y + 1 }), 0, 0.32); this.go(car, to, 0, 0.75); this.at(0.32, () => { this.pose(e.mate, 'kick'); audio.play('pass'); });
      this.fly(() => ({ x: this.spot(car).x + HAND.x * s, y: this.spot(car).y + HAND.y }), 0.34, 0.42, 0, () => { this.ball.by = car; }); this.crowd(0.35, 0);
    } else if (e.out === 'lost' && e.how !== 'dribble' && e.how !== 'cut') this.win(e.by, 0); else if (e.out === 'wide') { this.fly({ x: this.goal.x + s * 5, y: 4 }, 0, 0.5, 8); this.crowd(0.4, 0.3); } else if (e.out === 'block') this.crowd(0.4, 0.45); else if (e.out === 'rebound') { const q = this.spot(e.to); this.fly(() => ({ x: q.x + HAND.x * s, y: q.y + HAND.y }), 0.5, 0.35, 3, () => { this.ball.by = e.to; }); }
  }

  update(dt) {
    this.t += dt;
    const live = this.jobs; this.jobs = [];
    for (const j of live) {
      if (this.t < j.t0) { this.jobs.push(j); continue; }
      const k = j.d ? Math.min(1, (this.t - j.t0) / j.d) : 1;
      j.step(k);
      if (k < 1) this.jobs.push(j); else j.end?.();
    }
    if (this.ball.by) { const q = this.spot(this.ball.by), side = this.M.teams[0].men.includes(this.ball.by) ? 1 : -1; this.ball.x = q.x + HAND.x * side; this.ball.y = q.y + HAND.y; this.ball.h = 0; }
    this.stadium.update(dt, { f: { ball: { x: this.ball.x } }, poss: this.M?.play?.side === 1 ? 'away' : 'home' }, null, false);
  }
  finishJobs() { for (let i = 0; i < 40 && this.jobs.length; i++) this.update(0.05); }

  // `marks(r)` draws the aids under the players
  draw(r, dt, marks = null) {
    const { ctx } = r, v = this.camera.update(dt, null, { X: px(this.ball.x), Y: py(this.ball.y) });
    fx.cam = v; this.view = v;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 480, 190); ctx.clip();
    ctx.translate(v.cx, v.cy); ctx.scale(v.z, v.z); ctx.translate(-v.x, -v.y);
    drawGrass(r, null, null, this.t);
    this.stadium.draw(r, v); this.stadium.atmosphere(r, true);
    marks?.(r);
    const list = [...this.men.entries()].sort((a, b) => a[1].y - b[1].y);
    for (const [m, q] of list) {
      const home = this.M.teams[0].men.includes(m), gk = m.pos === 'GK', col = home ? (gk ? keeperKit() : homeKit()) : gk ? '#9cf07a' : OPP;
      drawPlayer(r, px(q.x), py(q.y), { col, pose: q.pose, age: this.t - q.since, frame: Math.floor(this.t * (q.pose === 'run' ? 11 : 7)) + m.name.length, dir: q.dir ?? (home ? 1 : -1), look: lookOf(m.who) });
    }
    const X = px(this.ball.x), Y = py(this.ball.y) + (this.ball.by ? 4 : 5);
    if (this.style && !this.ball.by) { pushTrail(this.trail, X, Y - this.ball.h * 1.6, this.style); drawTrail(r, this.trail, this.style, '#ffd24a', this.t); }
    drawBall(r, X, Y, { h: this.ball.h * 1.6, spin: !this.ball.by, t: this.t });
    ctx.restore();
  }
  // which man is under a point of the screen
  hit(x, y, men, reach = 17) { const w = this.camera.toWorld(x, y); let best = null, d = reach; for (const m of men) { const q = this.spot(m), k = Math.hypot(px(q.x) - w.x, py(q.y) - 5 - w.y); if (k < d) { d = k; best = m; } } return best; }
}
