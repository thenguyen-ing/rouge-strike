// Card mode: the pitch seen from the stand, and the ten players on it. Shows where the ball is and who stands in the way; knows no rules.
// Places: x 0 (your goal) .. 100 (theirs), d 0 (far touchline) .. 1 (near one); `proj` puts them on the screen. Moves run on a clock of their own (jobs).
import { fx } from '../fx.js';
import { figure, POSES } from '../figure.js';
import { lookOf } from '../look.js';
import { drawIcon } from '../icons.js';
import { noise, spare, focusLines } from '../manga.js';
import { px, py } from '../pitch.js';
import { drawSkillFx } from '../skill_fx.js';
import { reduced, pop } from '../motion.js';
import { guards, out as sitsOut } from '../../engine/cardmode/rules.js';
import { img } from './pictures.js';
import { glyphOf, kitOf } from './art.js';
import { N, toneOf, clamp, lerp, smooth, fade, txt, glow, hexa, view, width, plate, ball as drawBall } from './ink.js';

const F = 0.64, FAR = 53, NEAR = 205, HZ = (FAR - NEAR * F) / (1 - F);
export function proj(x, d, h = 0) { const s = 1 / ((1 - d) / F + d); return { x: 240 + (x - 50) * 4.55 * s, y: HZ + (NEAR - HZ) * s - h * s, s }; }
const AREA = [4.5, 24, 50, 76]; // keeper, then the areas from your end to theirs
const WARM = ['run', 'stand', 'down', 'slide', 'hit', 'kick', 'wind', 'dive', 'jump', 'cheer'], SIZE = 2.62; // in the order they are likely to be needed
const quad = (c, x0, x1, d0, d1) => { c.beginPath(); for (const [x, d] of [[x0, d0], [x1, d0], [x1, d1], [x0, d1]]) { const p = proj(x, d); c.lineTo(p.x, p.y); } c.closePath(); };

// The ground with its stand is one picture (assets/cards/arena.webp, painted for `proj`): x -154 .. 634, y -40 .. 290
const ground = (c) => { const i = img('arena'); if (i) { c.imageSmoothingEnabled = true; c.drawImage(i, -154, -40, 788, 330); } else { c.fillStyle = '#1c6a42'; c.fillRect(-160, -40, 800, 340); } };
function goal(c, side, shake = 0) {
  const X = side ? 100 : 0, B = side ? 105.5 + shake : -5.5 - shake, H = 27, P = (x, d, h) => { const p = proj(x, d, h); return [p.x, p.y]; }, d0 = 0.35, d1 = 0.65;
  const net = () => { c.beginPath();
  for (let i = 0; i <= 9; i++) { const d = lerp(d0, d1, i / 9); c.moveTo(...P(X, d, H)); c.lineTo(...P(B, d, H * 0.72)); c.lineTo(...P(B, d, 0)); }
  for (let i = 0; i <= 5; i++) { const h = (H * 0.72 * i) / 5; c.moveTo(...P(X, d0, h * 1.38)); c.lineTo(...P(B, d0, h)); c.lineTo(...P(B, d1, h)); c.lineTo(...P(X, d1, h * 1.38)); } c.stroke(); };
  c.strokeStyle = fade(N.ink, 0.5); c.lineWidth = 1.3; net(); c.strokeStyle = fade('#f2f6ff', 0.8); c.lineWidth = 0.5; net();
  // posts: ink, white, and the shade done with the pen
  c.lineCap = c.lineJoin = 'round'; const post = (e = 0) => { c.beginPath(); for (const [d, h] of [[d0, 0], [d0, H], [d1, H], [d1, 0]]) { const [u, v] = P(X, d, h); c.lineTo(u + e, v + e * 0.4); } c.stroke(); };
  c.strokeStyle = N.ink; c.lineWidth = 5; post(); c.strokeStyle = '#ffffff'; c.lineWidth = 3; post(); c.strokeStyle = '#a9b6d6'; c.lineWidth = 0.9; post(side ? 0.8 : -0.8);
  c.strokeStyle = fade(N.ink, 0.6); c.lineWidth = 0.5; c.beginPath(); for (let i = 1; i < 9; i++) for (const d of [d0, d1]) { const [u, v] = P(X, d, (H * i) / 9); c.moveTo(u - 1.2, v + 0.9); c.lineTo(u + 1.1, v - 0.5); } c.stroke();
}

export class Stage {
  constructor() { Object.assign(this, { men: new Map(), jobs: [], t: 0, cam: { x: 240, y: 130, z: 1 }, to: { x: 240, y: 130, z: 1 }, ball: { x: 50, d: 0.5, h: 0, by: null }, trail: [], bits: [], net: [0, 0], jolt: 0, zone: 0, hot: false, tail: ['fire', '#ff8a2a'], star: null, todo: null, dir: 1 }); }
  // Where everybody belongs now: in his area, the men of one side below each other. Who has beaten somebody stands behind him.
  places(M) {
    const L = new Map(), e = M.side ? -1 : 1;
    for (const T of M.teams) for (const m of T.men) {
      if (!m.at) { L.set(m, { x: T.side ? 100 - AREA[0] : AREA[0], d: 0.5 }); continue; }
      const mates = T.men.filter((q) => q.at === m.at), i = mates.indexOf(m), n = mates.length, s = T.side ? 1 : -1;
      L.set(m, { x: AREA[m.at] + s * (m === M.car ? 4.9 : 6.4) - (n > 2 && i % 2 ? s * 5 : 0), d: n === 1 ? (T.side ? 0.56 : 0.48) : n === 2 ? (T.side ? 0.3 : 0.2) + i * (T.side ? 0.52 : 0.58) : (T.side ? 0.16 : 0.08) + (i * 0.8) / (n - 1) });
    }
    const past = [...M.beaten].map((m) => L.get(m)).filter(Boolean), c = L.get(M.car); if (past.length && c) { c.x = clamp(Math.max(...past.map((q) => q.x * e)) * e + e * 5, 8, 92); c.d = clamp(c.d + 0.1, 0.1, 0.86); }
    return L;
  }
  // everybody to his place, on foot or at once
  setUp(M, d = 0.6, jump = false) {
    this.M = M; this.dir = M.side === 0 ? 1 : -1; this.hot = false; this.zone = M.side === 0 ? M.z : 4 - M.z; this.rest(); if (!jump) this.settle();
    for (const [m, q] of this.places(M)) { const a = this.men.get(m) ?? { ...q, pose: 'stand', since: 0, dir: m.side ? -1 : 1 }; this.men.set(m, a); if (jump) { Object.assign(a, q); this.pose(m, this.lies(m)); } else if (Math.hypot(a.x - q.x, (a.d - q.d) * 40) > 0.6) this.go(m, q, d); else this.pose(m, this.lies(m)); }
    if (M.car && this.ball.by !== M.car) { if (jump) this.ball.by = M.car; else this.fly(M.car, 0, d, 6); }
  }
  lies(m) { return sitsOut(this.M, m) || this.M.beaten.has(m) ? 'down' : 'stand'; }
  // He acts out his own card: it gets dark round him, the camera comes closer, and his sign is round him (`look` = one of ACT in flare.js)
  act(m, look) { const q = this.men.get(m); this.star = { m, look, at: this.t, end: null, pose: q.pose }; this.pose(m, look.pose); this.look(q.x, q.d, 1.4); }
  endAct() { const S = this.star; if (S && S.end === null) { S.end = this.t; this.pose(S.m, S.pose); this.rest(); } }
  job(t0, d, step, end) { this.jobs.push({ t0: this.t + t0, d, step, end }); }
  at(t0, fn) { this.job(t0, 0, () => {}, fn); }
  settle() { for (let i = 0; i < 60 && this.jobs.length; i++) this.update(0.05); }
  pose(m, pose) { const q = this.men.get(m); if (q && q.pose !== pose) { q.pose = pose; q.since = this.t; } }
  go(m, to, d) { const q = this.men.get(m); let a = null; this.job(0, d, (k) => { if (!a) { a = { x: q.x, d: q.d }; this.pose(m, 'run'); if (Math.abs(to.x - a.x) > 2) q.dir = Math.sign(to.x - a.x); } q.x = lerp(a.x, to.x, smooth(k)); q.d = lerp(a.d, to.d, smooth(k)); }, () => { q.dir = m.side ? -1 : 1; this.pose(m, this.lies(m)); }); }
  // he throws himself at man `c` (a Tackle, an Intercept)
  dash(m, c) { const q = this.men.get(m), t = this.men.get(c), a = { x: q.x, d: q.d }; if (!t) return; this.pose(m, 'slide'); this.job(0, 0.25, (k) => { q.x = lerp(a.x, t.x, 0.62 * k); q.d = lerp(a.d, t.d, 0.62 * k); }, () => this.burst(m, 4, ['#8fe07a', '#ffffff'], 24, 80)); }
  spot(m) { return this.men.get(m); }
  foot(m) { const q = this.men.get(m); return { x: q.x + q.dir * 2.6, d: q.d + 0.035, h: 0 }; }
  where() { return this.ball.by ? this.foot(this.ball.by) : this.ball; }
  // the ball to a man (he then has it) or to a point { x, d, h }
  fly(to, t0, d, high = 0, end = null) {
    let a = null; const man = !!to.pos;
    this.job(t0, d, (k) => { a ??= { ...this.where() }; this.ball.by = null; const b = man ? this.foot(to) : to; Object.assign(this.ball, { x: lerp(a.x, b.x, k), d: lerp(a.d, b.d, k), h: lerp(a.h, b.h ?? 0, k) + Math.sin(Math.PI * k) * high }); }, () => { if (man) this.ball.by = to; end?.(); });
  }
  get goal() { return { x: this.dir > 0 ? 103.5 : -3.5, d: 0.44, h: 15 }; }
  // the camera comes closer to a place, and goes back to the whole pitch
  look(x, d, z) { if (reduced()) return; const p = proj(x, d); this.to = { x: clamp(p.x, 150, 330), y: clamp(p.y, 100, 150), z }; }
  rest() { this.to = { x: 240, y: 130, z: 1 }; }
  burst(at, h, c, n = 18, v = 60) { const q = at.pos ? this.men.get(at) : at, p = proj(q.x, q.d, h); if (reduced()) return; for (let i = 0; i < n; i++) { const a = noise(i, this.t) * 6.3, s = v * (0.3 + noise(i, this.t + 1)); this.bits.push({ x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7 - v * 0.4, c: c[i % c.length], t: 0, l: 0.4 + noise(i, 2) * 0.5, s: 0.8 + noise(i, 3) * 1.6 }); } }
  sparks(m) { this.jolt = 1; this.burst(m, 12, ['#ffffff', '#8fd8ff', N.gold], 24, 80); }
  cheer(side) { const g = this.goal; this.net[side === 0 ? 1 : 0] = 1; this.jolt = 1.6; this.burst(g, 14, side ? ['#8fbcff', '#ffffff'] : ['#ffb02e', N.you, '#ffffff'], 60, 130); for (const m of this.M.teams[side].men.slice(1)) this.pose(m, 'cheer'); const p = proj(g.x, g.d, g.h); fx.confetti(p.x, p.y); }

  update(dt) {
    this.t += dt; const live = this.jobs; this.jobs = [];
    for (const j of live) { if (this.t < j.t0) { this.jobs.push(j); continue; } const k = j.d ? Math.min(1, (this.t - j.t0) / j.d) : 1; j.step(k); if (k < 1) this.jobs.push(j); else j.end?.(); }
    const q = 1 - Math.exp(-dt * 5); for (const k of ['x', 'y', 'z']) this.cam[k] += (this.to[k] - this.cam[k]) * q;
    if (this.men.size) { this.trail.push({ ...this.where(), hot: this.hot && !this.ball.by }); if (this.trail.length > 14) this.trail.shift(); }
    for (const b of this.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 130 * dt; } if (this.bits.length) this.bits = this.bits.filter((b) => b.t < b.l);
    for (const i of [0, 1]) this.net[i] = Math.max(0, this.net[i] - dt * 1.6); this.jolt = Math.max(0, this.jolt - dt * 3);
  }

  // rings = Map(man -> colour), tags = Map(man -> true | 'good'), marks = Map(man -> { type, off }): the card that could stop you, path = where the ball would go,
  // idle = nothing is being played, dark 0..1, flares = who has just used a skill (flare.js)
  draw(r, { rings = new Map(), tags = new Map(), marks = null, path = null, idle = false, dark = 0, flares = [] } = {}) {
    const { ctx } = r, A = this.star, near = A ? clamp((this.t - A.at) / 0.22) * (A.end === null ? 1 : 1 - clamp((this.t - A.end) / 0.25)) : 0, { x, y, z } = this.cam, J = reduced() ? 0 : this.jolt * 4, o = { rings, tags, marks };
    if (A && A.end !== null && this.t > A.end + 0.25) this.star = null;
    ctx.save(); ctx.translate(240 + Math.sin(this.t * 71) * J, 130 + Math.cos(this.t * 83) * J); ctx.scale(z, z); ctx.translate(-x, -y);
    ground(ctx); if (!reduced()) this.flashes(ctx);
    if (this.zone && !idle) { const X = AREA[this.zone]; quad(ctx, X - 13, X + 13, 0, 1); ctx.fillStyle = fade(this.dir < 0 ? N.them : N.you, 0.16 + Math.sin(this.t * 2.4) * 0.035); ctx.fill(); }
    if (!idle && !reduced()) for (let i = 0; i < 3; i++) { const k = (this.t * 0.35 + i / 3) % 1, e = this.dir, X = e < 0 ? 100 - k * 100 : k * 100; ctx.fillStyle = fade('#ffffff', 0.1 * Math.sin(k * Math.PI)); ctx.beginPath(); for (const [a, d] of [[0, 0.02], [5, 0.02], [11, 0.5], [5, 0.98], [0, 0.98], [6, 0.5]]) { const p = proj(X + a * e, d); ctx.lineTo(p.x, p.y); } ctx.fill(); }
    goal(ctx, 0, this.net[0] * Math.sin(this.t * 30) * 3); goal(ctx, 1, this.net[1] * Math.sin(this.t * 30) * 3);
    if (path) this.drawPath(ctx, path);
    for (const f of flares) this.effect(r, f.m, [{ type: 'sun', r: 26 * (reduced() ? 1 : pop(f.age, 0.3)), a: 0.75 * f.k }, { type: 'shock', r: 10 + ((f.age * 1.3) % 1) * 24, a: (1 - ((f.age * 1.3) % 1)) * f.k }], f.m.side === 0 ? '#ffd24a' : '#8dd0ff');
    const L = [...this.men].sort((a, b) => a[1].d - b[1].d), B = this.where(), car = this.ball.by; let balled = false;
    for (const [m, q] of L) this.disc(ctx, m, q, o);
    if (near) { ctx.fillStyle = fade(N.ink, 0.62 * near); ctx.fillRect(view.x0 - 80, -60, view.w + 160, 420); const p = proj(this.spot(A.m).x, this.spot(A.m).d); if (!reduced()) { ctx.globalAlpha = near; focusLines(ctx, p.x, p.y - 20, this.t, { n: 44, inner: 60, color: '#ffffff', wide: 0.7 }); ctx.globalAlpha = 1; } this.effect(r, A.m, A.look.fx.slice(0, 1).map(([type, q]) => ({ type, a: near, ...q })), A.look.color); }
    for (const [m, q] of L) { const dim = near && m !== A.m; if (dim) { ctx.save(); ctx.globalAlpha = 1 - 0.65 * near; } if (!balled && (car ? car === m : B.d < q.d)) { if (car) this.man(ctx, m, q); this.drawBall(ctx, B); balled = true; if (!car) this.man(ctx, m, q); } else this.man(ctx, m, q); if (dim) ctx.restore(); }
    if (!balled) this.drawBall(ctx, B);
    if (near) this.effect(r, A.m, A.look.fx.slice(1).map(([type, q]) => ({ type, a: near, ...q })), A.look.color);
    for (const [m, q] of L) this.over(r, m, q, o);
    for (const f of flares) { const q = this.spot(f.m); if (!q || !f.icon || A?.m === f.m) continue; const p = proj(q.x, q.d), k = reduced() ? 1 : pop(f.age, 0.3), s = 13 * k, X = p.x + 19 * p.s, Y = p.y - 40 * p.s; ctx.save(); ctx.globalAlpha = f.k; glow(ctx, X, Y, 26, '#d58bff', 0.8); hexa(ctx, X, Y, s); ctx.fillStyle = '#9a4bea'; ctx.fill(); ctx.strokeStyle = N.ink; ctx.lineWidth = 2.6; ctx.stroke(); drawIcon(r, f.icon, X - s * 0.72, Y - s * 0.72, s * 1.44); ctx.restore(); }
    for (const b of this.bits) { ctx.fillStyle = b.c; ctx.globalAlpha = 1 - b.t / b.l; ctx.fillRect(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s); } ctx.globalAlpha = 1;
    ctx.restore();
    if (dark) { ctx.fillStyle = fade(N.ink, dark); ctx.fillRect(view.x0, 0, view.w, 270); }
  }
  // the effects of the main game (skill_fx.js counts in places of its flat pitch), put where he stands
  effect(r, m, list, color) { const q = this.spot(m); if (!q) return; const { ctx } = r, p = proj(q.x, q.d), k = 1.35 * p.s; ctx.save(); ctx.translate(p.x, p.y); ctx.scale(k, k); ctx.translate(-px(50), -py(16)); drawSkillFx(r, list.map((e) => ({ x: 50, y: 14.5, dir: m.side ? -1 : 1, color, ...e })), this.t); ctx.restore(); }
  // somebody in the stand takes a photograph
  flashes(ctx) { const n = Math.floor(this.t * 2.5); for (let i = 0; i < 3; i++) { const k = this.t * 2.5 - n, x = noise(n + i * 13, 3) * view.w + view.x0, y = -2 + noise(n + i * 7, 5) * 34, s = Math.sin(clamp(k * 1.6 - i * 0.2) * Math.PI) * 5; if (s < 0.3) continue; ctx.fillStyle = '#ffffff'; ctx.beginPath(); for (let a = 0; a < 8; a++) { const g = (a / 8) * Math.PI * 2, u = a % 2 ? s * 0.16 : s; ctx.lineTo(x + Math.cos(g) * u, y + Math.sin(g) * u); } ctx.fill(); } }
  disc(ctx, m, q, o) {
    const p = proj(q.x, q.d), s = p.s, c = m.side ? N.them : N.you, ring = o.rings.get(m), sun = this.ball.by === m;
    ctx.fillStyle = fade('#02060f', 0.45); ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + 2.6 * s, 18 * s, 7.4 * s, 0, 0, 7); ctx.fill();
    const i = img(`ui_ring${m.side}`); if (i) { ctx.imageSmoothingEnabled = true; ctx.drawImage(i, p.x - 21 * s, p.y - 9.6 * s, 42 * s, 19.5 * s); } else { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(p.x, p.y, 16 * s, 6.3 * s, 0, 0, 7); ctx.fill(); }
    if (sun) { ctx.strokeStyle = fade('#ffffff', 0.9); ctx.lineWidth = 1.3; for (let i = 0; i < 4; i++) { const a = this.t * 1.5 + (i * Math.PI) / 2; ctx.beginPath(); ctx.ellipse(p.x, p.y, 20.5 * s, 8.3 * s, 0, a, a + 0.9); ctx.stroke(); } }
    if (ring) { const k = 1 + Math.sin(this.t * 6) * 0.07; ctx.strokeStyle = ring; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y, 20 * s * k, 8.4 * s * k, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 0.25; ctx.fillStyle = ring; ctx.fill(); ctx.globalAlpha = 1; }
  }
  man(ctx, m, q) {
    const p = proj(q.x, q.d), k = SIZE * p.s, out = q.pose === 'down';
    ctx.save(); if (out) ctx.globalAlpha = 0.72; ctx.translate(p.x, p.y - 6 * k); ctx.scale(k * q.dir, k); figure(ctx, lookOf(m.p), kitOf(m), q.pose, this.t * (q.pose === 'run' ? 15 : 6), this.t - q.since); ctx.restore();
  }
  // what floats over a man: dizzy stars, a tired sign, the card that could stop you, his name when it matters
  over(r, m, q, o) {
    const { ctx } = r, p = proj(q.x, q.d), s = p.s, mark = o.marks?.get(m), tag = o.tags.get(m), lift = Math.sin(this.t * 5) * 1.2;
    if (this.M && sitsOut(this.M, m)) for (let i = 0; i < 3; i++) { const a = this.t * 3.4 + i * 2.1; txt(ctx, '★', p.x + Math.cos(a) * 10 * s, p.y - 17 * s + Math.sin(a) * 3, 6.5, { c: N.gold, align: 'center', line: 1.4 }); }
    [m.off && 'total_eclipse', m.tired && 'short_breath'].filter(Boolean).forEach((k, i) => { const X = p.x + 15 * s, Y = p.y - (36 - i * 17) * s; ctx.beginPath(); ctx.arc(X, Y, 7.6, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = N.ink; ctx.lineWidth = 1.5; ctx.stroke(); drawIcon(r, k, X - 6, Y - 6, 12); }); // his skills are switched off; an Exhausted waits on him
    if (mark) { const Y = p.y - 54 * s + lift, T = toneOf(mark.type); hexa(ctx, p.x, Y, 9.5); ctx.fillStyle = mark.off ? '#55607e' : T[1]; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke(); glyphOf(r, mark.type, p.x, Y, 11); if (mark.off) { ctx.strokeStyle = N.danger; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x - 8, Y - 7); ctx.lineTo(p.x + 8, Y + 7); ctx.stroke(); } }
    if (tag === 'good') { const Y = p.y - 50 * s - Math.abs(lift) * 2.4; ctx.beginPath(); ctx.moveTo(p.x - 6.5, Y - 8); ctx.lineTo(p.x + 6.5, Y - 8); ctx.lineTo(p.x, Y); ctx.closePath(); ctx.strokeStyle = N.ink; ctx.lineWidth = 3.4; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = '#5ee08f'; ctx.fill(); } // one of those you can choose
    if (tag) { const w = Math.round(width(ctx, m.short, 8.8)) + 14, Y = p.y + 8.6 * s; plate(ctx, p.x - w / 2, Y, w, 11.5, { l: 3, r: 3, fill: tag === 'good' ? '#1d7a4c' : m.side ? '#1f4fb4' : '#b3202f' }); txt(ctx, m.short, p.x, Y + 8.8, 8.8, { align: 'center', line: 1.6 }); }
  }
  drawBall(ctx, b) {
    const p = proj(b.x, b.d), hot = this.tail[1];
    if (this.hot) this.trail.forEach((q, i) => { if (!q.hot) return; const e = proj(q.x, q.d, q.h + 3), k = i / this.trail.length; ctx.fillStyle = fade(hot, k * 0.55); ctx.beginPath(); ctx.arc(e.x, e.y, 1 + k * 5.4, 0, 7); ctx.fill(); });
    ctx.fillStyle = fade('#02060f', 0.4); ctx.beginPath(); ctx.ellipse(p.x, p.y, 3.8 * p.s, 1.6 * p.s, 0, 0, 7); ctx.fill();
    drawBall(ctx, p.x, p.y - (b.h + 3.4) * p.s, 3.9 * p.s, this.ball.by && this.men.get(this.ball.by).pose !== 'run' ? 0.3 : this.t * 9);
  }
  // where a card in your fingers would take the ball: [{ x, d, h }] with a head at its end
  drawPath(ctx, P) {
    const a = this.where(), { to, up = 0, c = '#ffffff', far } = P, n = 26, pts = Array.from({ length: n + 1 }, (_, i) => { const k = i / n; return proj(lerp(a.x, to.x, k), lerp(a.d, to.d, k), lerp(0, to.h ?? 0, k) + Math.sin(k * Math.PI) * up); });
    ctx.save(); ctx.lineCap = 'round'; for (const [w, col, al] of [[7, c, 0.25], [3, c, 1], [1.2, '#ffffff', 1]]) { ctx.strokeStyle = fade(col, al); ctx.lineWidth = w; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -this.t * 46; ctx.beginPath(); pts.forEach((p) => ctx.lineTo(p.x, p.y)); ctx.stroke(); } ctx.setLineDash([]);
    const e = pts.at(-1), b = pts.at(-3), g = Math.atan2(e.y - b.y, e.x - b.x); ctx.translate(e.x, e.y); ctx.rotate(g); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -6.5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 6.5); ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
  }
  // Paints what the ten will need before they need it, one now and then: when everybody sets off at once, up to ten new pictures would fall into one frame.
  warm(r) {
    if (!this.M) return;
    this.todo ??= WARM.flatMap((pose) => POSES[pose].flatMap((at, n) => this.M.teams.flatMap((T) => T.men.filter((m) => pose !== 'dive' || m.pos === 'GK').map((m) => [m, pose, n, at[2]])))).slice(0, Math.floor(12e6 / (700 * ([4, 8, 16, 32].find((v) => v >= SIZE * 0.72 * (r.scale ?? 2)) ?? 48) ** 2))).reverse(); // at most 12 million pixels: the cards need their place too
    if (!this.todo.length || !spare() || !r.on || !globalThis.document?.createElement) return;
    const { ctx } = r; ctx.save(); ctx.globalAlpha = 0;
    while (this.todo.length && spare()) { const [m, pose, n, age] = this.todo.at(-1); ctx.save(); ctx.scale(SIZE * 0.9, SIZE * 0.9); const done = figure(ctx, lookOf(m.p), kitOf(m), pose, n, age, true); ctx.restore(); if (!done) break; this.todo.pop(); }
    ctx.restore();
  }
  // who of `men` stands under a finger
  hit(x, y, men = [...this.men.keys()], reach = 24) { let best = null, far = reach; for (const m of men) { const q = this.spot(m), p = proj(q.x, q.d), k = Math.hypot(x - p.x, (y - (p.y - 18)) * 0.72); if (k < far) { far = k; best = m; } } return best; }
}
export const areaX = (at) => AREA[at];
