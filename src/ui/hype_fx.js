// What the world does during and right after a hold (hype_timeline.js): darkness, focus lines, heat, a glint
// in the eye, shock waves, torn grass, and for skills and keepers one black and one white manga frame.
// People who ask their system for less motion get the holds without the frames and the shaking.
import { INK } from './theme.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { SKILLS } from '../data/skills.js';
import { focusLines } from './manga.js';
import { px, py } from './pitch.js';
import { warp } from './hype_timeline.js';

const TAU = Math.PI * 2;
const DARK = { coil: 0.62, strike: 0.7, meet: 0.62, save: 0.5, smash: 0.3 };
const PUNCH = { coil: 0.45, strike: 0.6, meet: 0.45, save: 0.35, smash: 0.2 };
const FRAME = [0.05, 0.09]; // seconds: black until, white until
const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const noise = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const out = (u) => 1 - (1 - u) ** 3;

// Before the choreography runs: its clock, and how much closer the camera wants to be.
export function hypeClock(an) {
  const w = warp(an.holds, Math.max(0, an.t - an.intro - an.pre));
  an.punch = w.hold ? PUNCH[w.hold.kind] * w.hold.power : 0;
  return w;
}

// After it: remembers where it happened, shakes the bodies, plays the sounds. Fills O.hype for the drawing.
export function hypeFrame(an, O, w, dt) {
  const { hold } = w, quiet = calm();
  O.held = !!hold;
  const colorOf = (h) => SKILLS[h.skillId]?.color ?? an.sk?.color ?? '#ffffff';
  if (hold && !an.skipped) {
    if (!hold.pt) { // it begins
      const p = O.players[hold.who[0]], b = O.ball ?? p;
      hold.pt = hold.kind === 'coil' ? { x: p.x, y: p.y, h: p.h ?? 0 } : { x: b.x, y: b.y, h: b.h ?? 0 };
      hold.color = colorOf(hold);
      begin(hold, an.res.side === 'home' ? 1 : -1, quiet);
    }
    if (hold.frame && !quiet && w.s < FRAME[1]) O.lines = null; // the frame has its own
    if (!quiet) {
      const j = (Math.floor(an.t * 45) % 2 ? 1 : -1) * 0.16 * hold.power * (hold.kind === 'save' ? 0.4 : 1);
      for (const id of hold.who) if (O.players[id]?.x != null) O.players[id].x += j;
    }
  }
  // it stays dark from the coil to the kick
  const coil = an.holds[0]?.kind === 'coil' ? an.holds[0] : null, winding = coil && w.te >= coil.at && w.te < an.holds[1].at;
  const want = hold ? DARK[hold.kind] * hold.power : winding ? DARK.coil * coil.power : 0;
  an.dark = (an.dark ?? 0) + (want - (an.dark ?? 0)) * (1 - Math.exp(-dt * 16));
  const dim = Math.max(O.dim ?? 0, an.dark);
  O.dim = dim > 0.03 ? dim : 0;
  O.hype = { hold, s: w.s, quiet, waves: an.holds.filter((h) => h.pt && h !== hold && h.kind !== 'coil' && w.te - h.at < 0.45).map((h) => ({ h, age: w.te - h.at })) };
}

function begin(h, dir, quiet) {
  const X = px(h.pt.x), Y = py(h.pt.y);
  if (h.kind === 'coil') { audio.play('heart'); return; }
  if (h.kind === 'strike' && h.power === 1) audio.play('clash');
  if (h.kind === 'save') audio.play('crowd');
  if (h.kind === 'smash') audio.play('smash');
  if (!quiet) fx.shake(1.5 + 2.5 * h.power, h.dur + 0.12);
  if (h.kind === 'strike' || h.kind === 'smash') { // clods of grass and earth
    fx.burst(X, Y + 7, { n: Math.round(16 * h.power), colors: ['#2f7a3c', '#8fc88a', '#5b3d25'], speed: 120 * h.power, life: 0.6, gravity: 190, size: 2.6, spread: 1.7, angle: -Math.PI / 2 - dir * 0.4 });
  }
}

// Behind the players: focus lines and the heat of the man who is about to shoot.
export function drawHypeBack(r, O, t) {
  const o = O?.hype, h = o?.hold;
  if (!h?.pt) return;
  const { ctx } = r, X = px(h.pt.x), Y = py(h.pt.y) - h.pt.h, k = Math.min(1, o.s / 0.08);
  ctx.save();
  ctx.globalAlpha = 0.75 * k * Math.max(0.5, h.power);
  focusLines(ctx, X, Y - 4, t, { inner: 44 + 14 * (1 - k), color: h.kind === 'save' ? '#ffe9a0' : '#ffffff', n: 54, wide: 1.25 });
  ctx.restore();
  if (h.kind === 'coil' && h.power === 1) heat(ctx, X, py(h.pt.y) + 9 - h.pt.h, Math.min(1, (o.s / h.dur) * 2.5) * h.power, Math.floor(t * 20), h.color);
}

function heat(ctx, X, base, a, tick, color) { // tongues of flame, and grit that lifts off the grass
  ctx.save();
  for (const [k, c, o] of [[1.15, color, 0.6], [0.8, '#fff3c4', 0.6]]) {
    const W = 15 * k, H = 40 * a * k, n = 6;
    ctx.globalAlpha = o * a; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(X, base);
    ctx.quadraticCurveTo(X - W, base, X - W, base - H * 0.25);
    for (let i = 0; i < n; i++) {
      const x0 = X - W + (2 * W * i) / n, x1 = x0 + (2 * W) / n, q = 1 - Math.abs((i + 0.5) / n - 0.5) * 1.3;
      const tip = base - H * (0.6 + 0.4 * q) - 6 * noise(i * 3 + tick), notch = base - H * (i === n - 1 ? 0.25 : 0.2 + 0.35 * q);
      ctx.quadraticCurveTo(x0 - 1.5, (tip + base - H * 0.4) / 2, (x0 + x1) / 2 + (noise(i + tick * 3) - 0.5) * 4, tip);
      ctx.quadraticCurveTo(x1 - 2, (tip + notch) / 2 + 2, x1, notch);
    }
    ctx.quadraticCurveTo(X + W, base, X, base); ctx.fill();
  }
  ctx.globalAlpha = 1; ctx.fillStyle = INK;
  for (let i = 0; i < 10; i++) { const v = (tick * 0.06 + noise(i)) % 1, s = 0.8 + noise(i * 5) * 1.2; ctx.fillRect(X + (noise(i * 3) - 0.5) * 44, base - v * 34 * a, s, s); }
  ctx.restore();
}

function star(ctx, X, Y, R, a, color) {
  ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const q = a + (i / 8) * TAU, l = i % 2 ? R * 0.12 : i % 4 ? R * 0.5 : R; ctx.lineTo(X + Math.cos(q) * l, Y + Math.sin(q) * l); }
  ctx.fill();
}

// In front of them. `body(id, color)` paints that player as a silhouette of one colour.
export function drawHypeFront(r, O, t, dir, body) {
  const o = O?.hype;
  if (!o) return;
  const { ctx } = r, h = o.hold;
  ctx.save();
  for (const { h: w, age } of o.waves) wave(ctx, w, age, dir);
  if (h?.pt) {
    const X = px(h.pt.x), Y = py(h.pt.y) - h.pt.h;
    if (h.kind === 'coil' && h.power === 1) { // the glint: he has seen the gap
      const u = (o.s - 0.12) / 0.24;
      if (u > 0 && u < 1) { const R = 15 * Math.sin(Math.PI * u); star(ctx, X + dir * 4, Y - 11, R * 1.3, u, h.color); star(ctx, X + dir * 4, Y - 11, R, u, '#ffffff'); }
    }
    if (h.kind === 'strike' || h.kind === 'meet') { const R = 9 + 7 * h.power + Math.sin(t * 60) * 2; star(ctx, X, Y, R * 1.3, 0.4, h.color); star(ctx, X, Y, R, 0.4, '#ffffff'); }
    if (h.frame && !o.quiet && o.s < FRAME[1]) {
      const one = o.s < FRAME[0], ink = one ? '#ffffff' : '#0c0a12';
      ctx.fillStyle = one ? '#0c0a12' : '#ffffff'; ctx.fillRect(-120, -120, 720, 520);
      focusLines(ctx, X, Y, t, { inner: 40, color: ink, n: 60, wide: 1.2 });
      star(ctx, X, Y, 46, 0.4, one ? h.color : '#e0301e'); star(ctx, X, Y, 26, 0.8, '#ffffff');
      for (const id of h.who) body(id, ink);
    }
  }
  ctx.restore();
}

function wave(ctx, h, age, dir) {
  const X = px(h.pt.x), Y = py(h.pt.y) - h.pt.h, ground = h.kind === 'strike' || h.kind === 'smash', u = age / 0.4;
  if (u < 1) for (const [k, w] of ground ? [[1, 4], [0.62, 2]] : [[1, 2.2]]) { // ink with white in it; thin in the air, it must not hide the ball
    const R = 5 + out(u) * 46 * h.power * k;
    ctx.beginPath(); ctx.ellipse(X, ground ? py(h.pt.y) + 8 : Y, ground ? R : R * 0.55, ground ? R * 0.28 : R, 0, 0, TAU);
    ctx.lineWidth = w * (1 - u) + 1; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = Math.max(0.3, w * (1 - u)); ctx.strokeStyle = '#ffffff'; ctx.stroke();
  }
  if (age < 0.2) { // splinters of light
    const v = age / 0.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + noise(i) * 0.4, R = 7 + out(v) * (14 + 34 * noise(i * 3)) * h.power;
      ctx.strokeStyle = i % 2 ? '#ffffff' : h.color; ctx.lineWidth = 2.4 * (1 - v);
      ctx.beginPath(); ctx.moveTo(X + Math.cos(a) * R * 0.7, Y + Math.sin(a) * R * 0.7); ctx.lineTo(X + Math.cos(a) * R * 1.25, Y + Math.sin(a) * R * 1.25); ctx.stroke();
    }
  }
  if (h.swing && age < 0.13) { // the blade of light behind the boot
    const v = 1 - age / 0.13, cx = X - dir * 3, cy = Y - 8;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(dir, 1);
    for (const [c, w] of [[h.color, 1], ['#ffffff', 0.55]]) {
      ctx.globalAlpha = 0.9 * v; ctx.fillStyle = c; ctx.beginPath();
      ctx.arc(0, 0, 16, 2.5, -0.35, true); ctx.arc(-1.5 * w, -4 * w, 16 - 3 * w, -0.35, 2.5); ctx.fill();
    }
    ctx.restore();
  }
}
