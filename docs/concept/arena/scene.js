// Arena demo: the pitch seen from the stand, and the ten players on it. Knows where everybody is, no rules.
// Places: x 0 (your goal) .. 100 (theirs), d 0 (far touchline) .. 1 (near one). `proj` puts them on the screen.
import { img } from './art.js';
import { noise } from '../../../src/ui/manga.js';
import { figure } from '../../../src/ui/figure.js';
import { lookOf } from '../../../src/ui/look.js';
import { drawIcon } from '../../../src/ui/icons.js';
import { guards, out as sitsOut, zoneFor } from '../../../src/engine/cardmode/rules.js';
import { kitOf, glyphOf } from './cards.js';
import { N, toneOf, clamp, lerp, ease, smooth, fade, mixed, txt, glow, hexa, view, width, plate, ball as drawBall } from './look.js';

const F = 0.64, FAR = 53, NEAR = 205, HZ = (FAR - NEAR * F) / (1 - F);
export function proj(x, d, h = 0) { const s = 1 / ((1 - d) / F + d); return { x: 240 + (x - 50) * 4.55 * s, y: HZ + (NEAR - HZ) * s - h * s, s }; }
const AREA = [4.5, 24, 50, 76]; // keeper, then the areas from your end to theirs
const quad = (c, x0, x1, d0, d1) => { c.beginPath(); for (const [x, d] of [[x0, d0], [x1, d0], [x1, d1], [x0, d1]]) { const p = proj(x, d); c.lineTo(p.x, p.y); } c.closePath(); };
const line = (c, P) => { c.beginPath(); P.forEach(([x, d, h]) => { const p = proj(x, d, h); c.lineTo(p.x, p.y); }); c.stroke(); };
const arc = (cx, cd, rx, rd, a0, a1) => Array.from({ length: 37 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 36; return [cx + Math.cos(a) * rx, cd + Math.sin(a) * rd]; });

// The ground with its stand is one picture (art/arena.webp, painted for `proj`): x -154 .. 634, y -40 .. 290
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

export class Scene {
  constructor() { this.men = new Map(); this.jobs = []; this.t = 0; this.cam = { x: 240, y: 130, z: 1 }; this.to = { x: 240, y: 130, z: 1 }; this.ball = { x: 50, d: 0.5, h: 0, by: null, hot: null }; this.trail = []; this.bits = []; this.net = [0, 0]; this.jolt = 0; }
  places(M) {
    const L = [];
    for (const T of M.teams) for (const m of T.men) {
      if (!m.at) { L.push([m, { x: T.side ? 100 - AREA[0] : AREA[0], d: 0.5 }]); continue; }
      const mates = T.men.filter((q) => q.at === m.at), i = mates.indexOf(m), n = mates.length, car = m === M.car;
      L.push([m, { x: AREA[m.at] + (T.side ? 6.4 : -6.4) + (car ? (T.side ? -1 : 1) * 1.5 : 0) - (n > 2 && i % 2 ? (T.side ? -5 : 5) : 0), d: n === 1 ? (T.side ? 0.56 : 0.48) : n === 2 ? (T.side ? 0.3 : 0.2) + i * (T.side ? 0.52 : 0.58) : (T.side ? 0.16 : 0.08) + (i * 0.8) / (n - 1) }]);
    }
    return L;
  }
  set(M, d = 0.55, jump = false) {
    this.M = M;
    for (const [m, q] of this.places(M)) { const a = this.men.get(m) ?? { ...q, pose: 'stand', since: 0, dir: m.side ? -1 : 1 }; this.men.set(m, a); if (jump) Object.assign(a, q); else if (Math.hypot(a.x - q.x, (a.d - q.d) * 40) > 0.5) this.run(m, q, d); else this.pose(m, sitsOut(M, m) || M.beaten.has(m) ? 'down' : 'stand'); }
    if (M.car && this.ball.by !== M.car) { if (jump) this.ball.by = M.car; else this.pass(M.car, d, 6); }
  }
  at(t0, fn) { this.jobs.push({ t0: this.t + t0, d: 0, end: fn }); }
  job(d, step, end, t0 = 0) { this.jobs.push({ t0: this.t + t0, d, step, end }); }
  pose(m, p) { const q = this.men.get(m); if (q && q.pose !== p) { q.pose = p; q.since = this.t; } }
  run(m, to, d) { const q = this.men.get(m), a = { x: q.x, d: q.d }; this.pose(m, 'run'); if (Math.abs(to.x - a.x) > 2) q.dir = Math.sign(to.x - a.x); this.job(d, (k) => { q.x = lerp(a.x, to.x, smooth(k)); q.d = lerp(a.d, to.d, smooth(k)); }, () => { q.dir = m.side ? -1 : 1; this.pose(m, sitsOut(this.M, m) ? 'down' : 'stand'); }); }
  foot(m) { const q = this.men.get(m); return { x: q.x + q.dir * 2.6, d: q.d + 0.035 }; }
  // the ball flies to a man or to a place; `up` = how high, hot = its tail
  pass(to, d = 0.5, up = 8, { hot = null, t0 = 0, end } = {}) {
    let a = null; const man = to.pos ? to : null;
    this.job(d, (k) => { if (!a) { a = this.where(); this.ball.by = null; this.ball.hot = hot; } const b = man ? this.foot(man) : to; Object.assign(this.ball, { x: lerp(a.x, b.x, k), d: lerp(a.d, b.d, k), h: lerp(a.h, b.h ?? 0, k) + Math.sin(Math.PI * k) * up }); }, () => { if (man) this.ball.by = man; this.ball.hot = null; end?.(); }, t0);
  }
  where() { return this.ball.by ? { ...this.foot(this.ball.by), h: 0 } : { x: this.ball.x, d: this.ball.d, h: this.ball.h }; }
  look(x, d, z) { const p = proj(x, d); this.to = { x: clamp(p.x, 150, 330), y: clamp(p.y, 100, 150), z }; }
  rest() { this.to = { x: 240, y: 130, z: 1 }; }
  burst(x, d, h, c, n = 18, v = 60) { const p = proj(x, d, h); for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, q = v * (0.3 + Math.random()); this.bits.push({ x: p.x, y: p.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q * 0.7 - v * 0.4, c: Array.isArray(c) ? c[i % c.length] : c, t: 0, l: 0.4 + Math.random() * 0.5, s: 0.8 + Math.random() * 1.6 }); } }
  spot(m) { const q = this.men.get(m); return proj(q.x, q.d); }
  settle() { for (let i = 0; i < 80 && this.jobs.length; i++) this.update(0.06); }
  update(dt) {
    this.t += dt;
    for (const j of this.jobs.slice()) { if (this.t < j.t0) continue; const k = j.d ? clamp((this.t - j.t0) / j.d) : 1; j.step?.(k); if (k >= 1) { this.jobs.splice(this.jobs.indexOf(j), 1); j.end?.(); } }
    const q = 1 - Math.exp(-dt * 5); for (const k of ['x', 'y', 'z']) this.cam[k] += (this.to[k] - this.cam[k]) * q;
    this.trail.push({ ...this.where(), hot: this.ball.hot }); if (this.trail.length > 14) this.trail.shift();
    for (const b of this.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 130 * dt; } this.bits = this.bits.filter((b) => b.t < b.l);
    this.net = this.net.map((v) => Math.max(0, v - dt * 1.6)); this.jolt = Math.max(0, this.jolt - dt * 3);
  }
  // o: rings = Map(man -> colour), tags = Map(man -> name colour), marks = Map(man -> card type that could stop it), path, dir (side with the ball), dark
  draw(r, o) {
    const { ctx } = r, { x, y, z } = this.cam, J = this.jolt * 4;
    ctx.save(); ctx.translate(240 + Math.sin(this.t * 71) * J, 130 + Math.cos(this.t * 83) * J); ctx.scale(z, z); ctx.translate(-x, -y);
    ground(ctx); this.flashes(ctx);
    if (o.zone) { const X = AREA[o.zone]; quad(ctx, X - 13, X + 13, 0, 1); ctx.fillStyle = fade(o.dir ? N.them : N.you, 0.16 + Math.sin(this.t * 2.4) * 0.035); ctx.fill(); }
    if (o.dir !== null) for (let i = 0; i < 3; i++) { const k = (this.t * 0.35 + i / 3) % 1, X = o.dir ? 100 - k * 100 : k * 100, e = o.dir ? -1 : 1; ctx.fillStyle = fade('#ffffff', 0.1 * Math.sin(k * Math.PI)); ctx.beginPath(); for (const [a, d] of [[0, 0.02], [5, 0.02], [11, 0.5], [5, 0.98], [0, 0.98], [6, 0.5]]) { const p = proj(X + a * e, d); ctx.lineTo(p.x, p.y); } ctx.fill(); }
    goal(ctx, 0, this.net[0] * Math.sin(this.t * 30) * 3); goal(ctx, 1, this.net[1] * Math.sin(this.t * 30) * 3);
    if (o.path) this.drawPath(ctx, o.path);
    const L = [...this.men].sort((a, b) => a[1].d - b[1].d), B = this.where(), car = this.ball.by; let balled = false;
    for (const [m, q] of L) this.disc(ctx, m, q, o);
    for (const [m, q] of L) { if (!balled && (car ? car === m : B.d < q.d)) { if (car) { this.man(ctx, m, q, o); this.drawBall(ctx, B); balled = true; continue; } this.drawBall(ctx, B); balled = true; } this.man(ctx, m, q, o); }
    if (!balled) this.drawBall(ctx, B);
    for (const [m, q] of L) this.over(r, m, q, o);
    for (const b of this.bits) { ctx.fillStyle = b.c; ctx.globalAlpha = 1 - b.t / b.l; ctx.fillRect(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s); } ctx.globalAlpha = 1;
    ctx.restore();
    if (o.dark) { ctx.fillStyle = fade(N.ink, o.dark); ctx.fillRect(view.x0, 0, view.w, 270); }
  }
  // somebody in the stand takes a photograph
  flashes(ctx) { const n = Math.floor(this.t * 2.5); for (let i = 0; i < 3; i++) { const k = this.t * 2.5 - n, x = noise(n + i * 13, 3) * view.w + view.x0, y = -2 + noise(n + i * 7, 5) * 34, s = Math.sin(clamp(k * 1.6 - i * 0.2) * Math.PI) * 5; if (s < 0.3) continue; ctx.fillStyle = '#ffffff'; ctx.beginPath(); for (let a = 0; a < 8; a++) { const g = (a / 8) * Math.PI * 2, u = a % 2 ? s * 0.16 : s; ctx.lineTo(x + Math.cos(g) * u, y + Math.sin(g) * u); } ctx.fill(); } }
  disc(ctx, m, q, o) {
    const p = proj(q.x, q.d), s = p.s, c = m.side ? N.them : N.you, ring = o.rings.get(m), sun = this.ball.by === m;
    ctx.fillStyle = fade('#02060f', 0.45); ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + 2.6 * s, 18 * s, 7.4 * s, 0, 0, 7); ctx.fill();
    const i = img(`ui_ring${m.side}`); if (i) { ctx.imageSmoothingEnabled = true; ctx.drawImage(i, p.x - 21 * s, p.y - 9.6 * s, 42 * s, 19.5 * s); } else { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(p.x, p.y, 16 * s, 6.3 * s, 0, 0, 7); ctx.fill(); }
    if (sun) { ctx.strokeStyle = fade('#ffffff', 0.9); ctx.lineWidth = 1.3; for (let i = 0; i < 4; i++) { const a = this.t * 1.5 + (i * Math.PI) / 2; ctx.beginPath(); ctx.ellipse(p.x, p.y, 20.5 * s, 8.3 * s, 0, a, a + 0.9); ctx.stroke(); } }
    if (ring) { const k = 1 + Math.sin(this.t * 6) * 0.07; ctx.strokeStyle = ring; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y, 20 * s * k, 8.4 * s * k, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 0.25; ctx.fillStyle = ring; ctx.fill(); ctx.globalAlpha = 1; }
  }
  man(ctx, m, q, o) {
    const p = proj(q.x, q.d), k = 2.62 * p.s, out = q.pose === 'down';
    ctx.save(); if (out) ctx.globalAlpha = 0.72; ctx.translate(p.x, p.y - 6 * k); ctx.scale(k * q.dir, k); figure(ctx, lookOf(m.p), kitOf(m), q.pose, this.t * (q.pose === 'run' ? 15 : 6), this.t - q.since); ctx.restore();
  }
  // what floats over a man: dizzy stars, a tired sign, the card that could stop you, his name when it matters
  over(r, m, q, o) {
    const { ctx } = r, p = proj(q.x, q.d), s = p.s, mark = o.marks?.get(m), tag = o.tags.get(m), lift = Math.sin(this.t * 5) * 1.2;
    if (this.M && sitsOut(this.M, m)) for (let i = 0; i < 3; i++) { const a = this.t * 3.4 + i * 2.1; txt(ctx, '★', p.x + Math.cos(a) * 10 * s, p.y - 17 * s + Math.sin(a) * 3, 6.5, { c: N.gold, align: 'center', line: 1.4 }); }
    if (m.tired) drawIcon(r, 'short_breath', p.x + 8 * s, p.y - 46 * s, 12);
    if (mark) { const Y = p.y - 54 * s + lift, T = toneOf(mark.type); hexa(ctx, p.x, Y, 9.5); ctx.fillStyle = mark.off ? '#55607e' : T[1]; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke(); glyphOf(r, mark.type, p.x, Y, 11); if (mark.off) { ctx.strokeStyle = N.danger; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x - 8, Y - 7); ctx.lineTo(p.x + 8, Y + 7); ctx.stroke(); } }
    if (tag) { const w = Math.round(width(ctx, m.short, 8.8)) + 14, Y = p.y + 8.6 * s; plate(ctx, p.x - w / 2, Y, w, 11.5, { l: 3, r: 3, fill: tag === N.good ? '#1d7a4c' : m.side ? '#1f4fb4' : '#b3202f' }); txt(ctx, m.short, p.x, Y + 8.8, 8.8, { align: 'center', line: 1.6 }); }
  }
  drawBall(ctx, b) {
    const p = proj(b.x, b.d), hot = b.hot ?? this.ball.hot;
    if (hot) this.trail.forEach((q, i) => { const e = proj(q.x, q.d, q.h + 3), k = i / this.trail.length; ctx.fillStyle = fade(hot, k * 0.55); ctx.beginPath(); ctx.arc(e.x, e.y, 1 + k * 5.4, 0, 7); ctx.fill(); });
    ctx.fillStyle = fade('#02060f', 0.4); ctx.beginPath(); ctx.ellipse(p.x, p.y, 3.8 * p.s, 1.6 * p.s, 0, 0, 7); ctx.fill();
    drawBall(ctx, p.x, p.y - (b.h + 3.4) * p.s, 3.9 * p.s, this.ball.by && this.men.get(this.ball.by).pose !== 'run' ? 0.3 : this.t * 9);
  }
  // where a card in your fingers would take the ball: [{ x, d, h }] with a head at its end
  drawPath(ctx, P) {
    const a = this.where(), { to, up = 0, c = '#ffffff', far } = P, n = 26, pts = Array.from({ length: n + 1 }, (_, i) => { const k = i / n; return proj(lerp(a.x, to.x, k), lerp(a.d, to.d, k), lerp(0, to.h ?? 0, k) + Math.sin(k * Math.PI) * up); });
    ctx.save(); ctx.lineCap = 'round'; for (const [w, col, al] of [[7, c, 0.25], [3, c, 1], [1.2, '#ffffff', 1]]) { ctx.strokeStyle = fade(col, al); ctx.lineWidth = w; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -this.t * 46; ctx.beginPath(); pts.forEach((p) => ctx.lineTo(p.x, p.y)); ctx.stroke(); } ctx.setLineDash([]);
    const e = pts.at(-1), b = pts.at(-3), g = Math.atan2(e.y - b.y, e.x - b.x); ctx.translate(e.x, e.y); ctx.rotate(g); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -6.5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 6.5); ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
  }
}
export const areaX = (at) => AREA[at];
export { zoneFor, guards };
