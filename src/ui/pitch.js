// Pitch geometry (field units -> canvas pixels) and the drawing of grass, players and ball.
import { sprite, football } from './common.js';
import { PEN_P } from '../engine/setpiece.js';
import { drawTurf, drawMarkings, drawNets } from './turf.js';
import { FW, FH, GOAL_Y0, GOAL_Y1, BOX_P, BOX_Y0, BOX_Y1, attackP } from '../engine/field.js';

export const PXL = 10, PYT = 21, PWP = 460, PHP = 158;
export const SX = PWP / FW, SY = PHP / FH;
export const px = (x) => PXL + x * SX;
export const py = (y) => PYT + y * SY;
export const ux = (X) => (X - PXL) / SX;
export const uy = (Y) => (Y - PYT) / SY;
export const inPitch = (X, Y) => X >= PXL && X <= PXL + PWP && Y >= PYT && Y <= PYT + PHP;

const half = (v) => Math.round(v * 2) / 2;

// the same geometry in canvas units, for turf.js
const wide = (p) => (100 - p) * SX;
export const GROUND = {
  x: PXL, y: PYT, w: PWP, h: PHP, cx: px(50), cy: py(16), spot: wide(PEN_P), arc: 30,
  box: { w: wide(BOX_P), y0: py(BOX_Y0), y1: py(BOX_Y1) }, six: { w: 6 * SX, y0: py(10), y1: py(22) }, goal: { y0: py(GOAL_Y0), y1: py(GOAL_Y1) },
};

// `skin`: the colours of another ground (arena_fx.js); t: seconds
export function drawGrass(r, m, skin = null, t = 0) {
  drawTurf(r, GROUND, skin, !skin);
  // shooting bands for the side that has the ball: it helps to see where a shot has full power
  if (m) {
    const s = m.poss;
    const band = (p0, p1, col) => {
      const a = s === 'home' ? px(p0) : px(100 - p1), b = s === 'home' ? px(p1) : px(100 - p0);
      r.rect(a, PYT, b - a, PHP, col);
    };
    band(50, 72, 'rgba(255,255,255,0.045)');
    band(72, 86, 'rgba(255,230,120,0.055)');
    band(86, 100, 'rgba(255,230,120,0.12)'); // VIEW.near: no loss over distance from here
  }
  drawMarkings(r, GROUND, skin, t);
  drawNets(r, GROUND);
}

export function drawPlayer(r, x, y, { col, pose = 'stand', frame = 0, age = null, dir = 1, h = 0, alpha = 1, scale = 1.5, look = null, edition = 'base', rot = 0 }) {
  const ctx = r.ctx;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;
  const sw = 8.5 - Math.min(4, h / 5);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(half(x), half(y) + 9, sw, 1.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;
  ctx.translate(half(x), half(y - h));
  if (rot) ctx.rotate(rot);
  ctx.scale(scale, scale);
  sprite(r, 0, 0, col, { pose, frame, age, dir, noShadow: true, look, edition });
  ctx.restore();
}

export function drawBall(r, x, y, { h = 0, spin = false, t = 0, glow = null, big = false } = {}) {
  const s = big ? 4 : 3.5;
  // its shadow stays on the grass: the higher the ball, the wider, softer and further away from the lamps
  const { ctx } = r, up = Math.min(1, h / 36);
  ctx.save();
  for (const [k, a] of [[1.5, 0.16], [1, 0.3]]) {
    ctx.fillStyle = `rgba(0,14,6,${a * (1 - up * 0.45)})`;
    ctx.beginPath(); ctx.ellipse(x + 0.6 + up * 3, y + 3.4, (2.3 + up * 2) * k, (1 + up * 0.8) * k, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (glow) for (const [q, a] of [[8.5, 0.16], [5.5, 0.35]]) { ctx.globalAlpha = a; r.circle(x, y - h, q, glow); ctx.globalAlpha = 1; }
  r.circle(x, y - h, s / 2 + 0.95, 'rgba(8,20,14,0.55)'); // a dark edge: white on chalk and on white boots
  football(r, x, y - h, s / 2 + 0.4, spin ? t * 16 : x * 0.25); // it rolls with the distance
}

export { attackP, FW, FH };
