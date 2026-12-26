// Pixel effects that make each skill look like itself: ball trails and the shapes drawn on the pitch
// (barriers, giant hands, swirls, beams). Positions come in field units; no words here, ever.
import { px, py, drawBall } from './pitch.js';

const RAINBOW = ['#ff5a5a', '#ffb24a', '#ffe14a', '#7aff8a', '#6ad0ff', '#c08aff'];
const FIRE = ['#a82a1a', '#ff5a2a', '#ff9a3a', '#ffd24a', '#fff6c0'];
// how many pixels of its path a trail remembers
const LENGTH = { plain: 24, fire: 95, ribbon: 130, bolt: 90, rings: 120, dots: 80, rainbow: 120, beam: 460, needle: 170 };

// Adds the ball to the trail and cuts what is too old. Points are pixels.
export function pushTrail(pts, X, Y, style = 'plain') {
  const last = pts[pts.length - 1];
  if (last && Math.hypot(last.X - X, last.Y - Y) < 1.5) return;
  pts.push({ X, Y });
  let len = 0;
  for (let i = pts.length - 1; i > 0; i--) {
    len += Math.hypot(pts[i].X - pts[i - 1].X, pts[i].Y - pts[i - 1].Y);
    if (len > (LENGTH[style] ?? 24)) { pts.splice(0, i - 1); break; }
  }
}

export function drawTrail(r, pts, style, color, t) {
  const n = pts.length;
  if (n < 2) return;
  const { ctx } = r;
  // a line through the points, wider and stronger towards the ball
  const line = (col, width, alpha, off = () => [0, 0]) => {
    ctx.strokeStyle = col;
    for (let i = 1; i < n; i++) {
      const k = i / (n - 1);
      const [ax, ay] = off(i - 1), [bx, by] = off(i);
      ctx.globalAlpha = alpha * k;
      ctx.lineWidth = Math.max(0.5, width * k);
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].X + ax, pts[i - 1].Y + ay);
      ctx.lineTo(pts[i].X + bx, pts[i].Y + by);
      ctx.stroke();
    }
  };
  ctx.save();
  ctx.lineCap = 'round';
  if (style === 'fire') {
    pts.forEach((p, i) => {
      const k = i / (n - 1), lick = Math.sin(t * 40 + i * 2.1) * 2 * (1 - k);
      ctx.globalAlpha = 0.25 + k * 0.5;
      r.circle(p.X, p.Y + lick - (1 - k) * 3, 1.2 + k * 5, FIRE[Math.min(4, Math.floor(k * 5))]);
    });
  } else if (style === 'ribbon') { line(color, 6, 0.55); line('#ffffff', 2, 0.9); }
  else if (style === 'bolt') {
    const zig = (i) => (i === n - 1 ? [0, 0] : [0, (i % 2 ? 1 : -1) * (3 + ((i * 7 + Math.floor(t * 30)) % 4))]);
    line(color, 3.5, 0.8, zig);
    line('#ffffff', 1.2, 1, zig);
  } else if (style === 'rings') {
    line(color, 1.5, 0.6);
    pts.forEach((p, i) => { if (i % 3) return; const k = i / (n - 1); ctx.globalAlpha = k * 0.8; r.circle(p.X, p.Y, 3 + (1 - k) * 8, color, false); });
  } else if (style === 'dots') {
    pts.forEach((p, i) => { const k = i / (n - 1); ctx.globalAlpha = k * 0.8; const w = Math.sin(i * 1.7 + t * 25) * 4 * (1 - k * 0.5); r.rect(p.X, p.Y + w, 2, 2, color); r.rect(p.X, p.Y - w, 2, 2, '#ffffff'); });
  } else if (style === 'rainbow') RAINBOW.forEach((c, j) => line(c, 1.8, 0.9, () => [0, (j - 2.5) * 1.6]));
  else if (style === 'beam') { line(color, 7, 0.35); line(color, 3, 0.8); line('#ffffff', 1.2, 1); }
  else if (style === 'needle') {
    line(color, 1.6, 1);
    pts.forEach((p, i) => { if (i % 6) return; ctx.globalAlpha = i / n; const s = 2 + Math.sin(t * 12 + i); r.rect(p.X - s, p.Y, s * 2, 0.8, '#ffffff'); r.rect(p.X, p.Y - s, 0.8, s * 2, '#ffffff'); });
  } else line(color, 2.5, 0.5);
  ctx.restore();
}

export function drawSkillFx(r, list, t) {
  const { ctx } = r;
  for (const f of list ?? []) {
    const X = px(f.x), Y = py(f.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.a ?? 1));
    if (f.type === 'barrier') { // iron wall: steel plates; great wall: a tall golden rampart
      const w = f.big ? 9 : 5, h = f.big ? 44 : 28, x = X + f.dir * 3 - w / 2, y0 = Y + 8 - h * Math.min(1, f.a * 1.2);
      r.rect(x, y0, w, Y + 8 - y0, f.color);
      for (let y = y0, i = 0; y < Y + 8; y += 5, i++) { r.rect(x, y, w, 0.8, '#0a0e22'); r.rect(x + (i % 2 ? w * 0.3 : w * 0.65), y, 0.8, Math.min(5, Y + 8 - y), '#0a0e22'); }
      r.rect(x + (f.dir > 0 ? w - 1 : 0), y0, 1, Y + 8 - y0, '#ffffff');
    } else if (f.type === 'hands') { // gloves in front of the keeper
      for (let i = 0; i < f.n; i++) {
        const a = f.n > 1 ? Math.floor(t * 30 + i * 3) * 1.9 : 0;
        const hx = X + f.dir * 5 + (f.n > 1 ? Math.cos(a) * 5 : 0), hy = Y - 4 + (f.n > 1 ? Math.sin(a) * 11 : 0);
        for (const q of [-1, 1]) {
          const s = f.size, gx = hx - 1.5 * s, gy = hy + q * 2.6 * s - 1.5 * s;
          r.rect(gx, gy, 3 * s, 3 * s, f.color);
          for (let j = 0; j < 3; j++) r.rect(gx + (f.dir > 0 ? 3 * s : -1.4 * s), gy + j * s + 0.15 * s, 1.4 * s, 0.7 * s, f.color);
          r.outline(gx, gy, 3 * s, 3 * s, '#ffffff', 0.5);
        }
      }
    } else if (f.type === 'swirl') { // wind going round somebody
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const a = t * 14 + i * 2.1;
        ctx.beginPath();
        ctx.ellipse(X, Y - i * 6 + 4, f.r, f.r * 0.42, 0, a, a + 3.6);
        ctx.stroke();
      }
    } else if (f.type === 'eye') { // the reader sees it coming: a flash of light and rings closing in
      for (let i = 0; i < 2; i++) { const k = (t * 1.6 + i / 2) % 1; ctx.globalAlpha = (f.a ?? 1) * k; r.circle(X, Y - 4, 24 * (1 - k) + 3, f.color, false); }
      ctx.globalAlpha = f.a ?? 1;
      const s = 4 + Math.sin(t * 20) * 1.5;
      r.rect(X - s, Y - 10, s * 2, 1, '#ffffff'); r.rect(X - 0.5, Y - 10 - s, 1, s * 2, '#ffffff');
    } else if (f.type === 'lane') { // lane reader: he already knows the line of the ball
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 3]);
      ctx.lineDashOffset = -t * 40;
      ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(px(f.x1), py(f.y1)); ctx.stroke();
    } else if (f.type === 'shock') { // a ring of pressed air on the grass
      ctx.strokeStyle = f.color;
      for (const [k, w] of [[1, 2.6], [0.72, 1.2]]) { ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(X, Y + 3, f.r * k, f.r * 0.45 * k, 0, 0, Math.PI * 2); ctx.stroke(); }
    } else if (f.type === 'lightning') { // out of a clear sky
      const zig = (seed) => { ctx.beginPath(); ctx.moveTo(X + seed * 9, Y - 110); for (let i = 1; i < 8; i++) ctx.lineTo(X + seed * 9 * (1 - i / 8) + ((i * 5 + Math.floor(t * 24) * 3 + seed) % 9) - 4, Y - 110 + i * 14); ctx.lineTo(X, Y); ctx.stroke(); };
      for (const [col, w] of [[f.color, 4], ['#ffffff', 1.5]]) { ctx.strokeStyle = col; ctx.lineWidth = w; zig(1); }
      ctx.strokeStyle = f.color; ctx.lineWidth = 1.2; zig(-1);
    } else if (f.type === 'horns') { // the ram's head round the ball
      ctx.strokeStyle = f.color;
      ctx.lineCap = 'round';
      ctx.lineWidth = 3;
      for (const q of [-1, 1]) { ctx.beginPath(); ctx.moveTo(X - f.dir * 3, Y - f.h + q * 4); ctx.quadraticCurveTo(X - f.dir * 10, Y - f.h + q * 15, X + f.dir * 6, Y - f.h + q * 12); ctx.stroke(); }
    } else if (f.type === 'ice') { // it grows from both posts to the middle
      const k = Math.min(1, f.a), x = X + f.dir * 3;
      for (let i = -3; i <= 3; i++) {
        const h = (26 - Math.abs(i) * 3) * k, y = Y + 6 + i * 5;
        ctx.fillStyle = i % 2 ? f.color : '#d8f5ff';
        ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x - 1 + i * 0.6, y - h); ctx.lineTo(x + 4, y); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.7; ctx.stroke();
      }
    } else if (f.type === 'ghostball') drawBall(r, X, Y, { h: f.h, glow: f.color });
    ctx.restore();
  }
}
