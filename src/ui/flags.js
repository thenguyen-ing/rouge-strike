// Small flags drawn from the data in nations.js.
import { NATIONS } from '../data/nations.js';

const STAR = [[0, -1], [0.24, -0.31], [0.95, -0.31], [0.38, 0.12], [0.59, 0.81], [0, 0.38], [-0.59, 0.81], [-0.38, 0.12], [-0.95, -0.31], [-0.24, -0.31]];

function poly(r, pts, cx, cy, sx, sy, c) {
  const ctx = r.ctx;
  ctx.fillStyle = c;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(cx + px * sx, cy + py * sy) : ctx.moveTo(cx + px * sx, cy + py * sy)));
  ctx.fill();
}

export function drawFlag(r, id, x, y, w = 12, h = 8) {
  const n = NATIONS[id];
  if (!n) return;
  const f = n.flag, cx = x + w / 2, cy = y + h / 2;
  r.rect(x - 0.5, y - 0.5, w + 1, h + 1, '#0a0e22');
  const cols = f.h || f.v, k = cols.length;
  cols.forEach((c, i) => (f.h ? r.rect(x, y + (h * i) / k, w, h / k, c) : r.rect(x + (w * i) / k, y, w / k, h, c)));
  switch (f.mark) {
    case 'dot': r.circle(f.v && k === 5 ? x + w * 0.4 : cx, cy, h * (k === 1 ? 0.3 : 0.17), f.c); break;
    case 'star': poly(r, STAR, cx, cy, h * 0.36, h * 0.36, f.c); break;
    case 'diamond':
      poly(r, [[0, -1], [1, 0], [0, 1], [-1, 0]], cx, cy, w * 0.42, h * 0.42, f.c);
      r.circle(cx, cy, h * 0.2, f.c2);
      break;
    case 'cross': r.rect(cx - h * 0.1, y, h * 0.2, h, f.c); r.rect(x, cy - h * 0.1, w, h * 0.2, f.c); break;
    case 'nordic':
      for (const [c, t] of [[f.c, 0.34], [f.c2, 0.16]]) { r.rect(x + w * 0.36 - (h * t) / 2, y, h * t, h, c); r.rect(x, cy - (h * t) / 2, w, h * t, c); }
      break;
    case 'canton': r.rect(x, y, w * 0.45, h * 0.6, f.c); break;
    case 'cross_canton': { const a = w * 0.42, b = h * 0.6; r.rect(x, y, a, b, f.c); r.rect(x + a * 0.4, y, a * 0.2, b, f.c2); r.rect(x, y + b * 0.39, a, b * 0.22, f.c2); break; }
    case 'taegeuk': {
      const ctx = r.ctx, q = h * 0.28;
      for (const [c, a] of [[f.c, Math.PI], [f.c2, 0]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx, cy, q, a, a + Math.PI); ctx.fill(); }
      break;
    }
    default:
  }
}
