// Pitch geometry (field units -> canvas pixels) and the drawing of grass, players and ball.
import { sprite, football } from './common.js';
import { W, H } from './renderer.js';
import { FW, FH, GOAL_Y0, GOAL_Y1, BOX_P, BOX_Y0, BOX_Y1, attackP } from '../engine/field.js';

export const PXL = 10, PYT = 21, PWP = 460, PHP = 158;
export const SX = PWP / FW, SY = PHP / FH;
export const px = (x) => PXL + x * SX;
export const py = (y) => PYT + y * SY;
export const ux = (X) => (X - PXL) / SX;
export const uy = (Y) => (Y - PYT) / SY;
export const inPitch = (X, Y) => X >= PXL && X <= PXL + PWP && Y >= PYT && Y <= PYT + PHP;

const half = (v) => Math.round(v * 2) / 2;

// `skin`: the colours of another ground (arena_fx.js)
export function drawGrass(r, m, skin = null) {
  r.rect(-60, -60, W + 120, H + 120, skin?.base ?? '#24774a'); // the grass runs off every edge of the screen
  for (let i = 0; i < 10; i++) if (i % 2) r.rect(PXL + (i * PWP) / 10, -60, PWP / 10, H + 120, skin?.stripe ?? '#20703f');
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
  const L = skin?.line ?? '#c3dccb';
  r.outline(PXL, PYT, PWP, PHP, L);
  r.rect(px(50), PYT, 1, PHP, L);
  r.circle(px(50), py(16), 20, L, false);
  r.rect(px(50) - 1, py(16) - 1, 2, 2, L);
  for (const s of ['home', 'away']) {
    const bx = s === 'home' ? px(100 - (100 - BOX_P)) : px(0);
    const bw = (100 - BOX_P) * SX;
    r.outline(bx, py(BOX_Y0), bw, (BOX_Y1 - BOX_Y0) * SY, L);
    const sw = 6 * SX;
    r.outline(s === 'home' ? px(100) - sw : px(0), py(10), sw, 12 * SY, L);
  }
  for (const gx of [PXL - 6, PXL + PWP]) {
    r.rect(gx, py(GOAL_Y0), 6, (GOAL_Y1 - GOAL_Y0) * SY, '#164d2e');
    for (let i = 0; i < (GOAL_Y1 - GOAL_Y0) * SY; i += 3) r.rect(gx, py(GOAL_Y0) + i, 6, 1, '#ffffff44');
    r.outline(gx, py(GOAL_Y0), 6, (GOAL_Y1 - GOAL_Y0) * SY, '#fff');
  }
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
  r.rect(half(x) - 2, half(y) + 3, 4 - Math.min(1.5, h / 14), 1.5, 'rgba(0,0,0,0.4)');
  if (glow) { r.ctx.globalAlpha = 0.35; r.circle(x, y - h, 5.5, glow); r.ctx.globalAlpha = 1; }
  football(r, x, y - h, s / 2 + 0.4, spin ? t * 16 : x * 0.25); // it rolls with the distance
}

export { attackP, FW, FH };
