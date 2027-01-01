// The grass and everything painted on it. The turf itself (mowing pattern, blades, wear, light) is painted once
// into a bitmap; lines, nets and flags are drawn live, so they stay sharp when the camera comes closer.
// Everything here lies under the players. Coordinates are canvas units; the geometry comes from pitch.js.
import { layer, noise, mix, shade } from './layers.js';

const TAU = Math.PI * 2;
export const FIELD = { x0: -134, y0: -30, x1: 614, y1: 226 }; // what the camera can ever see on the longest screen, and a bit more; 17 blocks of fans wide

export const GRASS = { base: '#2a7d48', stripe: '#226c3d', line: '#e4f0e6' };

const ellipse = (c, x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
// a soft round spot, stretched to rx by ry
function glow(c, x, y, rx, ry, rgb, a) {
  c.save();
  c.translate(x, y); c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.5, `rgba(${rgb},${a * 0.45})`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function paint(c, P, skin, soft) {
  const { base, stripe } = skin, { x0, y0, x1, y1 } = FIELD, R = P.x + P.w, B = P.y + P.h;
  c.fillStyle = shade(base, -0.2); // the run-off round the pitch is a little darker
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  // mown in 20 lanes one way and 8 the other: broad stripes with a faint check in them
  const nx = 20, ny = 8, w = P.w / nx, h = P.h / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    c.fillStyle = mix(i % 2 ? stripe : base, j % 2 ? '#ffffff' : '#000000', 0.028);
    c.fillRect(P.x + i * w, P.y + j * h, w + 0.3, h + 0.3);
  }
  // blades: short strokes that lean with the mower
  c.lineWidth = 0.45;
  for (const [n, tone, a] of [[5200, '#ffffff', 0.07], [6200, '#000000', 0.1]]) {
    c.strokeStyle = tone; c.globalAlpha = a; c.beginPath();
    for (let i = 0; i < n; i++) {
      const x = x0 + noise(i + n) * (x1 - x0), y = y0 + noise(i * 1.7 + n) * (y1 - y0), lean = Math.floor((x - P.x) / w) % 2 ? 0.7 : -0.7;
      c.moveTo(x, y); c.lineTo(x + lean, y - 1.2 - noise(i * 3) * 1.4);
    }
    c.stroke();
  }
  c.globalAlpha = 1;
  // blotches: no lawn has one colour
  for (let i = 0; i < 46; i++) glow(c, P.x + noise(i + 70) * P.w, P.y + noise(i + 170) * P.h, 16 + noise(i + 7) * 34, 8 + noise(i + 17) * 15, i % 2 ? '255,255,220' : '0,20,10', 0.05);
  if (soft) { // worn where people stand: goalmouths, centre, the linesmen's paths
    for (const [x, d] of [[P.x, 1], [R, -1]]) {
      glow(c, x + d * 10, P.cy, 17, 27, '146,120,66', 0.34);
      glow(c, x + d * P.spot, P.cy, 6, 4, '146,120,66', 0.3);
    }
    glow(c, P.cx, P.cy, 13, 9, '146,120,66', 0.24);
    c.fillStyle = 'rgba(120,130,70,0.55)';
    for (let i = 0; i < 260; i++) { const s = i % 2 ? 1 : -1, u = noise(i + 900) ** 2; c.fillRect((s > 0 ? P.x : R) + s * u * 30, P.cy + (noise(i + 500) - 0.5) * 52, 0.7, 0.7); }
  }
  // floodlight pools from the four corners, and the far edges falling off into the dark
  for (const x of [P.x + 78, R - 78]) for (const y of [P.y + 30, B - 34]) glow(c, x, y, 150, 74, '255,255,224', 0.13);
  glow(c, P.cx, P.cy, 170, 70, '255,255,224', 0.06);
  for (const [gx, gy, gw, gh, X0, Y0, X1, Y1, a] of [[x0, y0, P.x - x0 + 34, y1 - y0, P.x + 34, 0, P.x - 14, 0, 0.3], [R - 34, y0, x1 - R + 34, y1 - y0, R - 34, 0, R + 14, 0, 0.3], [x0, y0, x1 - x0, P.y - y0 + 16, 0, P.y + 16, 0, P.y - 8, 0.26], [x0, B - 18, x1 - x0, y1 - B + 18, 0, B - 18, 0, B + 8, 0.3]]) {
    const g = c.createLinearGradient(X0, Y0, X1, Y1);
    g.addColorStop(0, 'rgba(0,12,8,0)'); g.addColorStop(1, `rgba(0,12,8,${a})`);
    c.fillStyle = g; c.fillRect(gx, gy, gw, gh);
  }
}

// P = the pitch in canvas units: { x, y, w, h, cx, cy, spot, arc, box: {w, y0, y1}, six: {w, y0, y1}, goal: {y0, y1} }
export function drawTurf(r, P, skin, natural) {
  const S = { ...GRASS, ...skin }, { x0, y0, x1, y1 } = FIELD;
  if (!layer(r, 'turf', `${S.base}${S.stripe}`, x0, y0, x1 - x0, y1 - y0, (c) => paint(c, P, S, natural))) r.rect(x0, y0, x1 - x0, y1 - y0, S.base);
}

export function drawMarkings(r, P, skin, t) { drawLines(r, P, skin); drawFlags(r, P, t); }
export function drawFlags({ ctx }, P, t) { for (const x of [P.x, P.x + P.w]) for (const y of [P.y, P.y + P.h]) flag(ctx, x, y, t); }
export function drawLines(r, P, skin) {
  const L = skin?.line ?? GRASS.line, { ctx } = r, R = P.x + P.w, B = P.y + P.h;
  ctx.save();
  // chalk: a wide faint edge under a clean line
  for (const [w, a] of [[2.2, 0.22], [1.15, 0.92]]) {
    ctx.globalAlpha = a; ctx.strokeStyle = L; ctx.lineWidth = w; ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.rect(P.x, P.y, P.w, P.h);
    ctx.moveTo(P.cx, P.y); ctx.lineTo(P.cx, B);
    ctx.moveTo(P.cx + 20, P.cy); ctx.arc(P.cx, P.cy, 20, 0, TAU);
    for (const [x, d] of [[P.x, 1], [R, -1]]) {
      for (const b of [P.box, P.six]) { ctx.moveTo(x, b.y0); ctx.lineTo(x + d * b.w, b.y0); ctx.lineTo(x + d * b.w, b.y1); ctx.lineTo(x, b.y1); }
      const a0 = Math.acos((P.box.w - P.spot) / P.arc), mid = d > 0 ? 0 : Math.PI; // the arc of the D, outside the box only
      ctx.moveTo(x + d * P.spot + Math.cos(mid - a0) * P.arc, P.cy + Math.sin(mid - a0) * P.arc);
      ctx.arc(x + d * P.spot, P.cy, P.arc, mid - a0, mid + a0);
      for (const [y, q] of [[P.y, 1], [B, -1]]) { ctx.moveTo(x + d * 5, y); ctx.arc(x, y, 5, d > 0 ? 0 : Math.PI, q * Math.PI / 2, (d > 0) !== (q > 0)); }
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 0.95;
  ellipse(ctx, P.cx, P.cy, 1.7, 1.5, L);
  for (const x of [P.x + P.spot, R - P.spot]) ellipse(ctx, x, P.cy, 1.3, 1.1, L);
  ctx.restore();
}

function flag(ctx, x, y, t) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 0.6, 3, 0.8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f4f1dc'; ctx.fillRect(x - 0.4, y - 9, 0.8, 9);
  const w = Math.sin(t * 3 + x) * 0.8;
  ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.moveTo(x + 0.4, y - 9); ctx.quadraticCurveTo(x + 3, y - 9 + w, x + 5.5, y - 7.2 + w); ctx.quadraticCurveTo(x + 3, y - 6.4 + w, x + 0.4, y - 5.4); ctx.fill();
}

// The small goals. During a shot shot_anim.js draws its own, deeper net over the one being aimed at.
export function drawNets(r, P) {
  const { ctx } = r, { y0, y1 } = P.goal, h = y1 - y0;
  for (const [x, d] of [[P.x, -1], [P.x + P.w, 1]]) {
    const deep = 6, X = (v) => x + d * v;
    ctx.fillStyle = 'rgba(0,18,8,0.45)'; ctx.fillRect(Math.min(x, X(deep)), y0, deep, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.4; ctx.beginPath();
    for (let v = 1.5; v < deep; v += 1.5) { ctx.moveTo(X(v), y0); ctx.lineTo(X(v), y1); }
    for (let y = y0 + 2; y < y1; y += 2) { ctx.moveTo(x, y); ctx.lineTo(X(deep), y); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + 1.2, y0 + 1.2); ctx.lineTo(x + 1.2, y1 + 1.2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.1; ctx.beginPath();
    ctx.moveTo(X(deep), y0); ctx.lineTo(x, y0); ctx.moveTo(X(deep), y1); ctx.lineTo(x, y1); ctx.stroke();
    for (const y of [y0, y1]) { r.circle(x, y, 1.5, '#ffffff'); r.circle(x + 0.4, y + 0.4, 0.7, '#c4ccd2'); }
  }
}
