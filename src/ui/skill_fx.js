// Pixel effects that make each skill look like itself: ball trails and the shapes drawn on the pitch
// (barriers, giant hands, swirls, beams). Positions come in field units; no words here, ever.
import { px, py, drawBall } from './pitch.js';
import { stamp, baseW } from './manga.js';
import { paintIcon } from './icon_art.js';
import { W } from './renderer.js';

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
  } else { line(color, 3.4, 0.28); line('#ffffff', 1.5, 0.6); }
  ctx.restore();
}

// ---- shapes of the looks in looks.js. (X, Y) = the man's middle or the ball, `r` = size in pixels, `dir` = the way it goes. ----
const TAU = Math.PI * 2, EMBLEM_PX = 192;
const poly = (ctx, pts, fill) => { ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
const PARTY = ['#ff5a5a', '#ffd24a', '#7aff8a', '#6ad0ff', '#c08aff'];
// one small thing in the air, drawn round 0,0
const MOTE = {
  card: (ctx, c, i) => { ctx.fillStyle = '#ffffff'; ctx.fillRect(-2.2, -3.2, 4.4, 6.4); ctx.fillStyle = i % 2 ? '#101613' : '#e2463a'; ctx.fillRect(-1, -1.2, 2, 2.4); },
  note: (ctx, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(-1, 2.6, 2, 1.5, -0.3, 0, TAU); ctx.fill(); ctx.fillRect(0.5, -4, 0.9, 6.6); ctx.fillRect(0.5, -4, 3, 1.4); },
  petal: (ctx, c, i) => { ctx.fillStyle = c === '#ffd050' ? PARTY[i % 5] : i % 3 ? c : '#ffffff'; ctx.beginPath(); ctx.ellipse(0, 0, 2.6, 1.3, 0, 0, TAU); ctx.fill(); },
  star: (ctx, c) => { ctx.fillStyle = '#ffffff'; for (const [w, h] of [[5, 0.9], [0.9, 5]]) ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = c; ctx.fillRect(-1, -1, 2, 2); },
  feather: (ctx, c, i) => { ctx.fillStyle = c === '#ffd050' ? PARTY[i % 5] : c; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.quadraticCurveTo(0, -2.4, 4, 0); ctx.quadraticCurveTo(0, 1.8, -4, 0); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.fillRect(-4, -0.3, 7, 0.6); },
  wisp: (ctx, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, -0.6, 2.4, Math.PI, 0); ctx.lineTo(2.4, 3.4); ctx.lineTo(0.9, 2); ctx.lineTo(0, 3.6); ctx.lineTo(-0.9, 2); ctx.lineTo(-2.4, 3.4); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#101613'; ctx.fillRect(-1.3, -1, 0.9, 1.1); ctx.fillRect(0.5, -1, 0.9, 1.1); },
  spark: (ctx, c, i) => { ctx.fillStyle = i % 2 ? '#ffffff' : c; ctx.fillRect(-2.6, -0.5, 5.2, 1); },
  snow: (ctx, c, i) => { ctx.fillStyle = i % 2 ? '#ffffff' : c; ctx.beginPath(); ctx.arc(0, 0, 1.2 + (i % 3) * 0.6, 0, TAU); ctx.fill(); },
  bubble: (ctx, c, i) => { ctx.strokeStyle = i % 2 ? '#ffffff' : c; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(0, 0, 1.6 + (i % 3) * 0.8, 0, TAU); ctx.stroke(); },
};
const UPRIGHT = ['note', 'wisp', 'star', 'snow', 'bubble'];
const SHAPES = {
  motes(r, ctx, f, X, Y, t) { // small things going round, each on a ring of its own
    for (let i = 0; i < f.n; i++) {
      const a = t * (2.4 + (i % 3) * 0.7) * (i % 2 ? 1 : -1) + (i / f.n) * TAU, R = f.r * (0.65 + ((i * 7) % 5) * 0.12);
      ctx.save();
      ctx.translate(X + Math.cos(a) * R, Y - 3 + Math.sin(a) * R * 0.6);
      if (!UPRIGHT.includes(f.kind)) ctx.rotate(f.kind === 'spark' ? Math.atan2(Math.sin(a) * 0.6, Math.cos(a)) : a * 1.5);
      MOTE[f.kind](ctx, f.color, i);
      ctx.restore();
    }
  },
  sun(r, ctx, f, X, Y, t) { // rays that turn, a pale core
    for (let i = 0; i < 12; i++) { const a = t * 1.6 + (i / 12) * TAU, l = f.r * (i % 2 ? 1 : 0.7); poly(ctx, [[X + Math.cos(a - 0.1) * f.r * 0.3, Y + Math.sin(a - 0.1) * f.r * 0.3], [X + Math.cos(a) * l, Y + Math.sin(a) * l], [X + Math.cos(a + 0.1) * f.r * 0.3, Y + Math.sin(a + 0.1) * f.r * 0.3]], i % 2 ? f.color : '#ffffff'); }
    ctx.globalAlpha *= 0.45; r.circle(X, Y, f.r * 0.45, f.color);
  },
  cone(r, ctx, f, X, Y) { // the air piles up in front and folds back
    ctx.lineCap = 'round';
    for (const [k, w, c] of [[1, 2.4, f.color], [0.68, 1.2, '#ffffff']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(X - f.dir * f.r * k, Y - f.r * 0.8 * k); ctx.quadraticCurveTo(X + f.dir * f.r * 1.1 * k, Y, X - f.dir * f.r * k, Y + f.r * 0.8 * k); ctx.stroke(); }
  },
  cracks(r, ctx, f, X, Y) { // the turf splits
    for (const [c, w, off] of [['#101613', 2.2, 0], [f.color, 0.9, -1]]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.3; ctx.beginPath(); ctx.moveTo(X, Y + 5 + off); for (let q = 1; q <= 3; q++) { const b = a + (((i * 5 + q * 3) % 5) - 2) * 0.13; ctx.lineTo(X + Math.cos(b) * f.r * (q / 3), Y + 5 + off + Math.sin(b) * f.r * 0.45 * (q / 3)); } ctx.stroke(); }
    }
  },
  train(r, ctx, f, X, Y, t) { // the lamp, and the carriages behind it
    for (let i = 1; i <= 4; i++) { ctx.globalAlpha = (f.a ?? 1) * (0.62 - i * 0.12); const x = X - f.dir * i * f.r * 1.25; r.rect(x - f.r * 0.55, Y - 6, f.r * 1.1, 10, f.color); for (const q of [-0.3, 0.1]) r.rect(x + q * f.r, Y - 4, 2.6, 3, '#ffffd0'); }
    ctx.globalAlpha = (f.a ?? 1) * 0.35; poly(ctx, [[X, Y], [X + f.dir * f.r * 2.6, Y - 9], [X + f.dir * f.r * 2.6, Y + 9]], '#ffffd0');
    ctx.globalAlpha = f.a ?? 1; r.circle(X, Y - 11 - Math.sin(t * 20) * 1.5, 2.2, '#ffffff');
  },
  wings(r, ctx, f, X, Y, t) {
    const beat = Math.sin(t * 16) * 0.35;
    for (const q of [-1, 1]) for (const [k, c] of [[1, f.color], [0.6, '#ffffff']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(X + f.dir * 2, Y); ctx.quadraticCurveTo(X - f.dir * f.r * 0.3 * k, Y + q * f.r * (1 + beat) * k, X - f.dir * f.r * 1.3 * k, Y + q * f.r * (0.9 + beat) * k); ctx.quadraticCurveTo(X - f.dir * f.r * 0.5 * k, Y + q * f.r * 0.3 * k, X - f.dir * 3, Y); ctx.fill(); }
  },
  blade(r, ctx, f, X, Y) { // a long thin cut along the grass
    poly(ctx, [[X + f.dir * f.r, Y], [X - f.dir * f.r * 1.6, Y - 3], [X - f.dir * f.r * 0.9, Y]], '#ffffff');
    poly(ctx, [[X + f.dir * f.r, Y], [X - f.dir * f.r * 1.6, Y + 3], [X - f.dir * f.r * 0.9, Y]], f.color);
  },
  heat(r, ctx, f, X, Y, t) { // the air shivers
    ctx.strokeStyle = f.color; ctx.lineWidth = 1.4;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); for (let q = 0; q <= 8; q++) { const y = Y + 9 - q * (f.r / 5); ctx[q ? 'lineTo' : 'moveTo'](X + i * f.r * 0.36 + Math.sin(t * 9 + q * 0.9 + i) * 2, y); } ctx.stroke(); }
  },
  moon(r, ctx, f, X, Y) { // a black disc with a bright edge
    ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(X, Y - 5, f.r, 0, TAU); ctx.fill();
    ctx.globalAlpha *= 0.85; ctx.fillStyle = '#0c0a1c'; ctx.beginPath(); ctx.arc(X + f.dir * f.r * 0.14, Y - 5 - f.r * 0.06, f.r * 0.9, 0, TAU); ctx.fill();
  },
  flames(r, ctx, f, X, Y, t) { for (let i = 0; i < 6; i++) { const x = X - f.dir * (i - 1) * f.r * 0.45, h = (7 + ((i * 5) % 7)) * (0.8 + Math.sin(t * 26 + i * 2) * 0.25); poly(ctx, [[x - 3, Y + 7], [x + Math.sin(t * 18 + i) * 2, Y + 7 - h], [x + 3, Y + 7]], i % 2 ? '#ffd24a' : f.color); } },
  orbit(r, ctx, f, X, Y, t) { // a ring round the ball and something small on it
    ctx.strokeStyle = f.color; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(X, Y, f.r, f.r * 0.4, 0.5, 0, TAU); ctx.stroke();
    const a = t * 9, x = Math.cos(a) * f.r, y = Math.sin(a) * f.r * 0.4; r.circle(X + x * Math.cos(0.5) - y * Math.sin(0.5), Y + x * Math.sin(0.5) + y * Math.cos(0.5), 1.8, '#ffffff');
  },
  board(r, ctx, f, X, Y) { const s = f.r / 2.5; for (let i = 0; i < 25; i++) { const x = (i % 5) - 2.5, y = Math.floor(i / 5) - 2.5; ctx.globalAlpha = (f.a ?? 1) * 0.55; r.rect(X + x * s, Y + 5 + y * s * 0.5, s, s * 0.5, i % 2 ? '#101613' : f.color); } },
  aurora(r, ctx, f, X, Y, t) { // curtains of light
    const own = f.a ?? 1;
    for (let i = -5; i <= 5; i++) { const y = Y + i * (f.r / 5), h = 24 + Math.sin(t * 5 + i) * 7; ctx.globalAlpha = own * 0.5; r.rect(X + f.dir * 4 + Math.sin(t * 3 + i * 0.8) * 3, y - h * 0.7, 3, h, i % 2 ? f.color : '#a0b0ff'); }
  },
  hole(r, ctx, f, X, Y, t) { // everything bends towards it
    ctx.fillStyle = '#06040e'; ctx.beginPath(); ctx.arc(X, Y - 4, f.r * 0.62, 0, TAU); ctx.fill();
    for (let i = 0; i < 3; i++) { ctx.strokeStyle = i ? f.color : '#ffffff'; ctx.lineWidth = 2 - i * 0.5; const a = t * (5 - i) + i * 2; ctx.beginPath(); ctx.ellipse(X, Y - 4, f.r * (0.75 + i * 0.2), f.r * (0.45 + i * 0.12), 0.3, a, a + 4); ctx.stroke(); }
  },
  // The sign of a national signature (emblems.js), see-through, over a glow of its colour. `rise`: it stands up behind the man; `behind`: it
  // follows the ball, which stays free in front of it; `spin`: turns (radians a second).
  emblem(r, ctx, f, X, Y, t) {
    const own = Math.max(0, Math.min(1, f.a ?? 1)), z = f.r * 2 * (1 + Math.sin(t * 13) * 0.03), x = f.behind ? X - f.dir * f.r * 0.8 : X - f.dir * f.r * 0.25, y = f.rise ? Y - f.r * (0.35 + 0.45 * own) : Y - 1;
    const g = ctx.createRadialGradient(x, y, 0, x, y, f.r * 1.35);
    g?.addColorStop(0, f.color); g?.addColorStop(1, `${f.color}00`);
    ctx.globalAlpha = own * 0.6; ctx.fillStyle = g ?? f.color; ctx.fillRect(x - f.r * 1.4, y - f.r * 1.4, f.r * 2.8, f.r * 2.8);
    if (!globalThis.document?.createElement) return;
    ctx.globalAlpha = own * (f.behind ? 0.88 : 0.72);
    ctx.translate(x, y); ctx.scale((f.dir < 0 ? -z : z) / 48, z / 48); ctx.rotate(f.spin ? t * f.spin : Math.sin(t * 9) * 0.05); ctx.translate(-24, -24);
    stamp(ctx, `emblem ${f.art}`, 0, 0, 48, 48, ((EMBLEM_PX / 48) * W) / baseW(ctx), (c) => paintIcon(c, f.art, EMBLEM_PX, true));
  },
  jaws(r, ctx, f, X, Y) { // iron teeth from above and below
    const gap = f.r * (1.15 - (f.a ?? 1) * 0.75);
    for (const q of [-1, 1]) { r.rect(X - f.r, Y + q * (gap + 5) - 1.5, f.r * 2, 3, '#667080'); for (let i = -2; i <= 2; i++) poly(ctx, [[X + i * f.r * 0.4 - 2.6, Y + q * (gap + 5)], [X + i * f.r * 0.4, Y + q * gap - q * 2], [X + i * f.r * 0.4 + 2.6, Y + q * (gap + 5)]], f.color); }
  },
};

export function drawSkillFx(r, list, t) {
  const { ctx } = r;
  for (const f of list ?? []) {
    const X = px(f.x), Y = py(f.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.a ?? 1));
    if (f.type === 'barrier') { // iron wall: steel plates; great wall: a tall golden rampart
      const w = f.big ? 9 : f.small ? 3 : 5, h = f.big ? 44 : f.small ? 16 : 28, x = X + f.dir * 3 - w / 2, y0 = Y + 8 - h * Math.min(1, f.a * 1.2);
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
    } else if (SHAPES[f.type]) SHAPES[f.type](r, ctx, f, X, Y - (f.h ?? 0), t);
    else if (f.type === 'ghostball') drawBall(r, X, Y, { h: f.h, glow: f.color });
    ctx.restore();
  }
}
