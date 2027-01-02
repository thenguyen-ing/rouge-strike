// Card mode: brush and ink. Colours, letters and the shapes every screen of the mode is made of, in the style of the pictures on the cards
// (docs/ART_STYLE.md). Night match: the pitch and the cards are the brightest things on the screen, everything else steps back.
import { FONT, view } from '../renderer.js';
import { keyText } from '../keys.js';
import { mixed } from '../theme.js';
import { stamp, noise } from '../manga.js';
import { img } from './pictures.js';

export const N = { ink: '#070b18', navy: '#0e1630', plate: '#141f42', rim: '#33457c', dim: '#9fb0d8', text: '#f4f7ff', gold: '#ffd15c', danger: '#ff4b55', good: '#6dffb0', you: '#ff5a4a', them: '#3f8bff' };
// one family of colour for each kind of card: [light, main, deep]
export const TONE = { attack: ['#ffd27a', '#f2542d', '#5a0f1c'], defence: ['#a8ecff', '#2a7de0', '#0b1c56'], tactic: ['#c8ffe6', '#159a80', '#06343c'], own: ['#ffe1ff', '#9a4bea', '#2a0c55'] };
// the colour of a card says what it does, whatever its class: [light, main, deep]
const ACTION = { shoot: ['#ffc0a8', '#e8412a', '#4a0d10'], dribble: ['#ffe0a8', '#f28a1a', '#4d2203'], onetwo: ['#bdf7c9', '#27a557', '#06371c'], block: ['#bfe1ff', '#2f86ea', '#0a2350'], tackle: ['#b4c4ff', '#2b49b8', '#0b1440'], intercept: ['#bdf8ff', '#10b0d2', '#04343f'] }, TACTIC = ['#fff0b8', '#d79a14', '#452c02'], CURSE = ['#dcc4f2', '#5b3a78', '#170d24'];
export const toneOf = (type) => ACTION[type] ?? (type === 'confuse' || type === 'injure' ? CURSE : TACTIC);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
export const ease = (k) => 1 - (1 - clamp(k)) ** 3, smooth = (k) => { const q = clamp(k); return q * q * (3 - 2 * q); };
export const back = (k) => { const q = clamp(k) - 1; return 1 + 2.4 * q ** 3 + 1.4 * q ** 2; }; // goes a little too far and comes back
export const fade = (c, a) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return `rgba(${v},${clamp(a)})`; };
export { mixed, view };

// `y` = the line the letters stand on; line = a rim of ink
export function txt(ctx, text, x, y, size, { c = N.text, align = 'left', w = 700, italic = 0, line = 0, edge = N.ink, max } = {}) {
  const s = keyText(String(text)); ctx.save(); ctx.translate(x, y); if (italic) ctx.transform(1, 0, -0.2 * italic, 1, 0, 0);
  ctx.font = `${w} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  if (line) { ctx.strokeStyle = edge; ctx.lineWidth = line; ctx.strokeText(s, 0, 0, max); }
  ctx.fillStyle = c; ctx.fillText(s, 0, 0, max); ctx.restore();
}
export const width = (ctx, s, size, w = 700) => { ctx.save(); ctx.font = `${w} ${size}px ${FONT}`; const v = ctx.measureText(String(s)).width; ctx.restore(); return v; };
export function lines(ctx, s, size, max, w = 500) { const L = ['']; for (const q of String(s).split(' ')) { const t = L.at(-1) ? `${L.at(-1)} ${q}` : q; if (L.at(-1) && width(ctx, t, size, w) > max) L.push(q); else L[L.length - 1] = t; } return L; }

export function round(ctx, x, y, w, h, q) { ctx.beginPath(); ctx.moveTo(x + q, y); ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q); ctx.arcTo(x, y + h, x, y, q); ctx.arcTo(x, y, x + w, y, q); ctx.closePath(); }
// A plate that leans forward, done with brush and pen like the pictures on the cards: edges that are never quite straight, the hairs of the brush in the
// colour, hatching in the shade, a line of ink round it. Painted once for each size and colour. `l`, `r` = how far its ends lean; fill = a colour,
// [top, bottom] or { h: [left, right] }; brush = the colour runs out beyond both ends (health bars, main keys)
export function plate(ctx, x, y, w, h, { l = 6, r = 6, fill = fade(N.navy, 0.88), rim = null, line = 1, brush = false } = {}) {
  const P = 12; stamp(ctx, `ink ${w.toFixed(1)} ${h.toFixed(1)} ${l} ${r} ${JSON.stringify(fill)} ${rim} ${line} ${brush}`, x - P, y - P, w + P * 2, h + P * 2, 1, (c) => { c.translate(x, y); paintPlate(c, w, h, l, r, fill, rim, line, brush); });
}
function paintPlate(c, w, h, l, r, fill, rim, line, brush) {
  const seed = w * 7 + h * 3 + l, rough = Math.min(0.9, h * 0.03), C = [[Math.max(0, l), 0], [w + Math.min(0, r), 0], [w - Math.max(0, r), h], [-Math.min(0, l), h]];
  const shape = (j, s, dx = 0, dy = 0) => { c.beginPath(); C.forEach(([ax, ay], i) => { const [bx, by] = C[(i + 1) % 4], n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 11)); for (let k = 0; k < n; k++) { const t = k / n, e = (noise(seed + i * 31 + k, s) - 0.5) * 2 * j; c.lineTo(ax + (bx - ax) * t + e + dx, ay + (by - ay) * t + (noise(seed + k, s + i) - 0.5) * 2 * j + dy); } }); c.closePath(); };
  const paint = () => { if (typeof fill === 'string') return fill; const v = fill.h ?? fill, g = fill.h ? c.createLinearGradient(0, 0, w, 0) : c.createLinearGradient(0, 0, 0, h); v.forEach((q, i) => g.addColorStop(i / (v.length - 1), q)); return g; }, hair = (X, Y, n, th, col, a) => { c.fillStyle = fade(col, a); c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + n * 0.5, Y - th, X + n, Y + th * 0.2); c.quadraticCurveTo(X + n * 0.5, Y + th, X, Y); c.fill(); };
  c.lineJoin = c.lineCap = 'round'; shape(rough, 1, 1.4, 2.4); c.fillStyle = fade(N.ink, 0.55); c.fill();
  if (brush) { const col = [].concat(fill.h ?? fill); for (let i = 0; i < 13; i++) { const e = i % 2, Y = h * (0.06 + 0.88 * noise(i, seed)), n = 5 + noise(i, seed + 2) * 7; hair(e ? w - Math.max(0, r) * (Y / h) - 4 : Math.max(0, l) * (1 - Y / h) + 4, Y, e ? n + 3 : -n - 3, h * 0.05, i % 3 ? col.at(-1) : N.ink, 0.95); } }
  shape(rough, 1); c.fillStyle = paint(); c.fill(); c.save(); c.clip();
  for (let i = 0, n = Math.round(h / 2.2) + 3; i < n; i++) hair(-8 + noise(i, seed + 4) * w * 0.7, noise(i, seed + 5) * h, w * (0.25 + noise(i, seed + 6) * 0.5), 0.25 + noise(i, seed + 7) * h * 0.03, i % 2 ? '#ffffff' : N.ink, 0.07 + noise(i, seed + 8) * 0.09);
  c.strokeStyle = fade(N.ink, 0.42); for (let i = 0, n = Math.min(26, Math.round(w / 5)); i < n; i++) { const X = w * (0.45 + 0.6 * (i / n)) + noise(i, seed) * 3, q = h * (0.16 + 0.34 * (i / n) * noise(i, seed + 9) + 0.08); c.lineWidth = 0.35 + noise(i, seed + 3) * 0.4; c.beginPath(); c.moveTo(X, h + 0.5); c.lineTo(X + q * 0.75, h - q); c.stroke(); }
  c.restore();
  if (rim) { c.save(); shape(rough, 1); c.clip(); shape(rough, 1); c.strokeStyle = rim; c.lineWidth = 2.4 + line * 1.3; c.stroke(); c.restore(); }
  shape(rough, 1); c.strokeStyle = N.ink; c.lineWidth = Math.min(1.9, 0.9 + h * 0.03); c.stroke(); shape(rough * 1.5, 7); c.lineWidth = 0.45; c.stroke();
}
// the ball of the pictures
export function ball(ctx, x, y, s, rot = 0) { const i = img('ui_ball'); ctx.save(); ctx.translate(x, y); ctx.rotate(rot); if (i) { ctx.imageSmoothingEnabled = true; ctx.drawImage(i, -s * 1.02, -s * 1.02, s * 2.04, s * 2.04); } else { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.fill(); } ctx.restore(); }
// A key: { x, y, w, h, label, sub, cost, hot, off, tone }. on = somebody points at it
export const KEYS = { red: ['#ff7a5c', '#c3192f'], gold: ['#ffe28a', '#e39a14'], blue: ['#6aa9ff', '#1f55c4'], navy: ['#2c3c70', '#141f42'], off: ['#4a5577', '#2a3350'] };
export function key(ctx, b, on, t = 0) {
  const tone = b.off ? 'off' : b.hot ? 'gold' : b.tone ?? 'red', k = (b.hot && !b.off ? 1 + Math.sin(t * 5) * 0.025 : 1) * (on && !b.off ? 1.04 : 1), cx = b.x + b.w / 2, cy = b.y + b.h / 2, dark = tone === 'gold';
  ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy); plate(ctx, b.x, b.y, b.w, b.h, { l: 7, r: 7, fill: KEYS[tone], rim: on && !b.off ? '#ffffff' : null, brush: tone !== 'navy' && tone !== 'off' });
  const size = b.size ?? Math.min(19, (b.w - 16 - (b.cost ? 26 : 0)) / (String(b.label).length * 0.46)), c = b.off ? N.dim : dark ? '#3a1d00' : '#ffffff', x = b.cost ? cx - 13 : cx;
  txt(ctx, b.label, x, cy + size * 0.35 - (b.sub ? 4 : 0), size, { align: 'center', italic: 1, c, line: dark || b.off ? 0 : size * 0.2 }); if (b.sub) txt(ctx, b.sub, cx, cy + 13, 8.8, { align: 'center', c: '#ffe3a0', line: 2 });
  if (b.cost) { coin(ctx, b.x + b.w - 27, cy, 7); txt(ctx, b.cost, b.x + b.w - 18, cy + 5, 14, { c: b.off ? N.dim : dark ? '#3a1d00' : N.gold, line: dark || b.off ? 0 : 2.6 }); } ctx.restore();
}
export function coin(ctx, x, y, s) { ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fillStyle = '#e0a21c'; ctx.fill(); ctx.strokeStyle = N.ink; ctx.lineWidth = s * 0.24; ctx.stroke(); ctx.beginPath(); ctx.arc(x - s * 0.06, y - s * 0.06, s * 0.64, 0, 7); ctx.fillStyle = '#ffe28a'; ctx.fill(); ctx.strokeStyle = '#9a6508'; ctx.lineWidth = s * 0.12; ctx.stroke(); for (const k of [0, 0.28, 0.56]) { ctx.beginPath(); ctx.moveTo(x + s * (0.1 + k * 0.8), y + s * 0.5); ctx.lineTo(x + s * (0.34 + k * 0.6), y + s * 0.1); ctx.strokeStyle = fade(N.ink, 0.5); ctx.stroke(); } }
export function hexa(ctx, x, y, s) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 - Math.PI / 2; ctx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); } ctx.closePath(); }
export function glow(ctx, x, y, rad, c, a = 1) { const g = ctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, fade(c, a)); g.addColorStop(1, fade(c, 0)); ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
export function heart(ctx, x, y, s, fill, rim) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.95); ctx.bezierCurveTo(x - s * 1.35, y + s * 0.05, x - s * 0.75, y - s * 0.95, x, y - s * 0.25); ctx.bezierCurveTo(x + s * 0.75, y - s * 0.95, x + s * 1.35, y + s * 0.05, x, y + s * 0.95);
  ctx.lineJoin = 'round'; ctx.strokeStyle = N.ink; ctx.lineWidth = s * 0.42; ctx.stroke(); ctx.fillStyle = fill; ctx.fill(); if (!rim) return;
  ctx.strokeStyle = fade(N.ink, 0.55); ctx.lineWidth = s * 0.09; ctx.lineCap = 'round'; for (const k of [0, 1, 2]) { ctx.beginPath(); ctx.moveTo(x + s * (0.06 + k * 0.2), y + s * (0.72 - k * 0.22)); ctx.lineTo(x + s * (0.3 + k * 0.18), y + s * (0.36 - k * 0.2)); ctx.stroke(); }
  ctx.fillStyle = rim; ctx.beginPath(); ctx.ellipse(x - s * 0.48, y - s * 0.24, s * 0.2, s * 0.13, -0.7, 0, 7); ctx.fill();
}
// "look at it": the pitch below everything, the team behind a place on the map
export function eye(ctx, x, y, c = '#ffffff', k = 1) { ctx.beginPath(); ctx.moveTo(x - 10 * k, y); ctx.quadraticCurveTo(x, y - 11 * k, x + 10 * k, y); ctx.quadraticCurveTo(x, y + 11 * k, x - 10 * k, y); ctx.closePath(); ctx.strokeStyle = c; ctx.lineWidth = 2 * k; ctx.lineJoin = 'round'; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 3.2 * k, 0, 7); ctx.fillStyle = c; ctx.fill(); }
