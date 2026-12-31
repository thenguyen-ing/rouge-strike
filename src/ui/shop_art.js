// Drawings of the shop: the hall with its four windows, the rooms behind them, chalk boards and packs. Still pictures are painted
// once (layers.js), the rest every frame.
import { H, view } from './renderer.js';
import { C, UI, COAL, WHITE, mixed, brightness } from './theme.js';
import { shade, display, halftone } from './chrome.js';
import { layer } from './layers.js';
import { football } from './common.js';
import { kindGlyph } from './kind_icons.js';
import { drawFlag } from './flags.js';
import { stamp } from './manga.js';
import { NATIONS } from '../data/nations.js';
import { slotsOf } from '../data/tactics.js';
import { PACKS, POS_WORD } from '../data/packs.js';
import { waresOf } from '../engine/shop.js';

export const ZONES = {
  players: { name: 'Transfer market', short: 'Players', color: '#7a52cc', light: '#efe9fa' },
  tactics: { name: 'Tactics room', short: 'Tactics', color: '#2f8f57', light: '#e8f2e6' },
  store: { name: 'Club store', short: 'Store', color: '#c86f22', light: '#faefdf' },
  training: { name: 'Training centre', short: 'Training', color: '#2f82b5', light: '#e6f1f8' },
};

export const poly = (c, pts, fill) => { c.fillStyle = fill; c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); };
const box = (c, x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
export const glow = (c, x, y, rad, color, a) => {
  const g = c.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, color); g.addColorStop(1, `${color}00`);
  c.save(); c.globalAlpha *= a; c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); c.restore();
};
export const beam = (c, x, y0, y1, w0, w1, color, a) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.save(); c.globalAlpha *= a; poly(c, [[x - w0, y0], [x + w0, y0], [x + w1, y1], [x - w1, y1]], g); c.restore();
};
function wood(c, x, y, w, h, [a, b], grain = 7) {
  c.fillStyle = shade(c, y, h, [a, b]); c.fillRect(x, y, w, h);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.strokeStyle = 'rgba(120,70,20,0.16)'; c.lineWidth = 0.5;
  for (let i = 0; i * grain < h; i++) { c.beginPath(); for (let k = 0; k <= w; k += 12) c.lineTo(x + k, y + i * grain + 3 + Math.sin(k * 0.05 + i * 2.3) * 1.3); c.stroke(); }
  c.restore();
}
// the little ball on the wall behind somebody who is presented
function mark(c, x, y, s, a, color = WHITE) {
  c.save(); c.globalAlpha *= a; c.strokeStyle = c.fillStyle = color; c.lineWidth = s * 0.16;
  c.beginPath(); c.arc(x, y, s, 0, 7); c.stroke();
  c.beginPath(); for (let i = 0; i < 5; i++) { const k = (i / 5) * Math.PI * 2 - Math.PI / 2; c.lineTo(x + Math.cos(k) * s * 0.45, y + Math.sin(k) * s * 0.45); } c.closePath(); c.fill();
  c.restore();
}

// ---- chalk ----
export function chalkPitch(c, x, y, w, h, a = 0.7) {
  c.save(); c.globalAlpha *= a; c.strokeStyle = '#e9f5ea'; c.lineWidth = Math.max(0.5, w / 130);
  c.strokeRect(x, y, w, h);
  c.beginPath(); c.moveTo(x, y + h / 2); c.lineTo(x + w, y + h / 2); c.stroke();
  c.beginPath(); c.arc(x + w / 2, y + h / 2, w * 0.15, 0, 7); c.stroke();
  for (const Y of [y, y + h - h * 0.13]) c.strokeRect(x + w * 0.24, Y, w * 0.52, h * 0.13);
  c.restore();
}
export const slotAt = (s, x, y, w, h) => [x + w * (0.5 + ((s.y - 16) / 32) * 0.92), y + h * (0.94 - ((s.p - 4) / 58) * 0.78)];
export function chalkArrow(c, x, y, dx, dy, a = 0.75) {
  c.save(); c.globalAlpha *= a; c.strokeStyle = '#fff2b8'; c.lineWidth = 1; c.lineCap = 'round'; c.setLineDash([3, 2.2]);
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dx * 0.1, y + dy * 0.6, x + dx, y + dy); c.stroke(); c.setLineDash([]);
  const k = Math.atan2(dy * 0.4, dx * 0.9);
  c.beginPath(); for (const o of [2.5, -2.5]) { c.moveTo(x + dx, y + dy); c.lineTo(x + dx + Math.cos(k + o) * 4, y + dy + Math.sin(k + o) * 4); } c.stroke();
  c.restore();
}
// a green board in a wooden frame
export function board(r, x, y, w, h, frame = 3) {
  const c = r.ctx;
  box(c, x + 2, y + 2.6, w, h, UI.shadow);
  box(c, x, y, w, h, COAL); box(c, x + 0.8, y + 0.8, w - 1.6, h - 1.6, '#e3b57e');
  c.fillStyle = '#2f7d55'; c.fillRect(x + frame, y + frame, w - frame * 2, h - frame * 2);
  poly(c, [[x + w * 0.2, y + frame], [x + w * 0.5, y + frame], [x + w * 0.3, y + h - frame], [x + frame, y + h - frame]], 'rgba(255,255,255,0.09)');
}
export function chalkShape(r, id, x, y, w, h, { arrows = false, dot = 2.4 } = {}) {
  const c = r.ctx;
  chalkPitch(c, x, y, w, h, 0.45);
  for (const s of slotsOf(id)) {
    const [px, py] = slotAt(s, x, y, w, h);
    if (arrows && s.role !== 'GK' && s.role !== 'DF') chalkArrow(c, px, py - dot, (s.y > 16 ? -1 : s.y < 16 ? 1 : 0) * w * 0.07, -h * 0.12);
    r.circle(px, py, dot, s.role === 'GK' ? '#ffd24a' : '#f4fbf4');
  }
}

// ---- packs ----
// The position is part of the print: its sign as a watermark, its name along the slanted band, and again and again behind it.
const SIGN = { GK: 'save', DF: 'block', MF: 'pass', FW: 'shoot' };
function role(r, pos, cx, y, w, h, tone) {
  const c = r.ctx, word = POS_WORD[pos], tilt = Math.atan2(-0.16 * h, w), size = Math.min(h * 0.2, (w * 1.9) / word.length);
  c.save(); c.translate(cx, y + h * 0.455); c.rotate(tilt);
  kindGlyph(r, SIGN[pos], -h * 0.2, -h * 0.2, h * 0.4, 0.3);
  c.save(); c.globalAlpha *= 0.2; for (const [row, o] of [[-1.32, -0.3], [1.18, 0.24]]) for (const q of [-1, 0, 1]) r.text(word, (q + o) * size * word.length * 0.56, (row - 0.5) * size, { c: tone[0], bold: true, size: size * 0.8, align: 'center' }); c.restore();
  display(r, word, 0, -size * 0.52, size, { fill: [WHITE, tone[0]], align: 'center', max: w * 0.94, edge: '#06231f' });
  c.restore();
}
// A country pack: its flag across the band, its name on a strip.
function country(r, id, cx, y, w, h) {
  const c = r.ctx, { name } = NATIONS[id], fw = w * 0.62, fh = fw * 0.64;
  c.save(); c.translate(cx, y + h * 0.4); c.rotate(-0.17);
  drawFlag(r, id, -fw / 2, -fh / 2, fw, fh);
  poly(c, [[-fw * 0.3, -fh / 2], [-fw * 0.08, -fh / 2], [-fw * 0.3, fh / 2], [-fw * 0.5, fh / 2], [-fw * 0.5, fh * 0.3]], 'rgba(255,255,255,0.18)');
  c.restore();
  display(r, name, cx, y + h * 0.61, h * 0.13, { fill: [WHITE, '#ffe9d8'], align: 'center', max: w * 0.9, edge: '#3a0a14' });
}
// Packs stand still most of the time: painted once, then only the light runs over them.
const PACK_ZOOM = [0.75, 1, 1.6];
export function pack(r, it, cx, cy, h, o = {}) {
  const { t = 0, lit = false, off = false, tear = 0, shadow = true } = o, c = r.ctx;
  if (tear || !globalThis.document?.createElement || !r.on) { paintPack(r, it, cx, cy, h, o); return; }
  const H = 100, w = H * 0.68, k = h / H;
  c.save(); if (off) c.globalAlpha *= 0.25;
  c.translate(cx, cy); c.scale(k, k);
  stamp(c, `pack ${it.id} ${it.pos ?? ''} ${it.nation ?? ''} ${shadow}`, -40, -56, 80, 116, PACK_ZOOM.find((z) => z >= k * 0.95) ?? 1.6, (q) => paintPack(r.on(q), it, 0, 0, H, { shadow }));
  if (lit) { c.beginPath(); c.rect(-w / 2, -H / 2 + 9, w, H - 9); c.clip(); shimmer(c, -w / 2, -H / 2, w, H, t); }
  c.restore();
}
const shimmer = (c, x, y, w, h, t) => { const q = ((t * 0.7) % 1.8) * w * 1.6 - w * 0.5; poly(c, [[x + q, y], [x + q + w * 0.2, y], [x + q - w * 0.1, y + h], [x + q - w * 0.3, y + h]], 'rgba(255,255,255,0.4)'); };
function paintPack(r, it, cx, cy, h, { t = 0, lit = false, off = false, tear = 0, shadow = true } = {}) {
  const c = r.ctx, k = PACKS[it.id], w = h * 0.68, x = cx - w / 2, y = cy - h / 2, n = 11, z = w / n, crimp = h * 0.09;
  const body = (y0, y1) => { c.beginPath(); for (let i = 0; i <= n * 2; i++) c.lineTo(x + (i * z) / 2, y0 + (i % 2 ? 0 : z * 0.4)); for (let i = n * 2; i >= 0; i--) c.lineTo(x + (i * z) / 2, y1 - (i % 2 ? 0 : z * 0.4)); c.closePath(); };
  const metal = () => { const g = c.createLinearGradient(x, y, x + w, y + h * 0.2); [[0, 2], [0.12, 1], [0.32, 0], [0.5, 1], [0.86, 1], [1, 2]].forEach(([p, i]) => g.addColorStop(p, k.tone[i])); return g; };
  c.save();
  if (off) c.globalAlpha *= 0.25;
  if (!tear && shadow) { c.fillStyle = 'rgba(41,41,41,0.3)'; c.beginPath(); c.ellipse(cx, y + h, w * 0.52, h * 0.035, 0, 0, 7); c.fill(); }
  if (tear < 1) { // the strip that comes off
    c.save();
    c.translate(cx + tear * w * 0.9, y - tear * h * 0.35); c.rotate(tear * 0.7); c.translate(-cx, -y);
    c.globalAlpha *= 1 - tear;
    body(y, y + crimp + z * 0.4); c.fillStyle = metal(); c.fill();
    for (let i = 1; i < 14; i++) box(c, x + (i * w) / 14, y + z * 0.4, 0.5, crimp - z * 0.2, 'rgba(0,0,0,0.22)');
    c.restore();
  }
  body(y + crimp, y + h); c.fillStyle = metal(); c.fill();
  c.save(); c.clip();
  poly(c, [[x, y + h * 0.3], [x + w, y + h * 0.14], [x + w, y + h * 0.62], [x, y + h * 0.76]], 'rgba(6,10,26,0.55)');
  poly(c, [[x, y + h * 0.3], [x + w, y + h * 0.14], [x + w, y + h * 0.16], [x, y + h * 0.32]], k.tone[0]);
  poly(c, [[x, y + h * 0.75], [x + w, y + h * 0.61], [x + w, y + h * 0.63], [x, y + h * 0.77]], k.tone[0]);
  const m = it.pos || it.nation ? 0 : k.slots, s = h * 0.24;
  if (it.pos) role(r, it.pos, cx, y, w, h, k.tone);
  if (it.nation) country(r, it.nation, cx, y, w, h);
  // a fan with as many cards as there are inside
  for (let i = 0; i < m; i++) {
    c.save(); c.translate(cx, y + h * 0.64); c.rotate((i - (m - 1) / 2) * 0.27); c.translate(0, -s * 1.18);
    box(c, -s * 0.36, -s * 0.52, s * 0.72, s * 1.04, COAL); box(c, -s * 0.31, -s * 0.47, s * 0.62, s * 0.94, mixed(k.tone[1], '#ffffff', 0.12));
    mark(c, 0, 0, s * 0.18, 0.9);
    c.restore();
  }
  const g = c.createLinearGradient(0, y + h * 0.7, 0, y + h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.35)'); c.fillStyle = g; c.fillRect(x, y + h * 0.7, w, h * 0.3);
  if (lit) shimmer(c, x, y, w, h, t);
  for (let i = 1; i < 14; i++) box(c, x + (i * w) / 14, y + h - crimp, 0.5, crimp, 'rgba(0,0,0,0.22)');
  c.restore();
  r.text(k.name, cx, y + h * 0.765, { c: brightness(k.tone[1]) < 0.2 ? k.tone[0] : '#0a1022', bold: true, size: h * 0.115, align: 'center', max: w * 0.9 });
  c.restore();
}

// ---- rooms ----
// They are painted from edge to edge of the screen (`view`); the counters and shelves at the left go on to that edge.
const wall = (c, y, h, col) => box(c, view.x0, y, view.w, h, col), left = (c, y, w, h, col) => box(c, view.x0, y, w - view.x0, h, col);
const PAINT = {
  // the wall where new players are shown to the press, and the counter with the packs
  players(c) {
    wall(c, 0, H, '#f3effa');
    for (let j = 0; j < 6; j++) for (let i = -3; i < 18; i++) mark(c, 12 + i * 34 + (j % 2) * 17, 38 + j * 19, 5, 0.16, '#7a52cc');
    halftone(c, view.x0, 150, 320 - view.x0, 66, '#dfd4f3', { step: 6, max: 2.3 });
    left(c, 218, 318, 24, '#b9a2e6'); left(c, 214.5, 318, 4.5, '#7a52cc'); left(c, 214, 318, 0.9, COAL);
    wall(c, 242, 30, UI.page);
  },
  tactics(c) {
    wall(c, 0, H, '#dfe9dc');
    for (let i = 0; i < 9; i++) for (let j = -3; j < 16; j++) box(c, j * 40 - (i % 2) * 20, 27 + i * 24, 38.8, 22.8, mixed('#f1f6ee', '#e4eee0', ((i * 7 + (j + 4) * 5) % 4) / 3)); // bricks
    wall(c, 242, 30, UI.page);
  },
  store(c) {
    wall(c, 0, H, '#f6ead6');
    wood(c, view.x0, 28, 316 - view.x0, 214, ['#fbf1e0', '#f4e4c9'], 9);
    for (const x of view.x0 < 0 ? [view.x0, 4, 312] : [4, 312]) box(c, x, 28, 4, 214, '#d9a266');
    for (const y of [106, 210]) {
      const g = c.createLinearGradient(0, y - 76, 0, y); g.addColorStop(0, 'rgba(255,236,190,0.9)'); g.addColorStop(1, 'rgba(255,236,190,0)');
      c.fillStyle = g; c.fillRect(view.x0 + 8, y - 76, 304 - view.x0, 76); box(c, view.x0 + 8, y - 5, 304 - view.x0, 5, 'rgba(120,70,20,0.12)');
      wood(c, view.x0 + 2, y, 316 - view.x0, 13, ['#f0c795', '#e7b67c'], 5); left(c, y - 0.5, 318, 1, COAL); left(c, y + 13, 318, 3, 'rgba(120,70,20,0.2)');
    }
    wall(c, 242, 30, UI.page);
  },
  training(c) {
    wall(c, 0, 110, '#e2eff8');
    for (let i = -2; i < 10; i++) poly(c, [[i * 64 - 8, 26], [i * 64 - 2, 26], [i * 64 + 8, 74], [i * 64 + 2, 74]], '#f3f9fd');
    wall(c, 72, 1, '#a9c7e8');
    for (const x of [-40, 60, 160, 260, 360, 460, 560]) { box(c, x - 16, 27, 32, 2.4, '#8fb4cf'); }
    net(c, 112, 62, 96, 28, 0.8);
    wall(c, 90, 180, '#a9d6ae');
    for (let i = -10; i < 20; i += 2) poly(c, [[160 + i * 22, 90], [160 + (i + 1) * 22, 90], [160 + (i + 1) * 74, H], [160 + i * 74, H]], 'rgba(255,255,255,0.22)');
    c.strokeStyle = WHITE; c.lineWidth = 1; c.beginPath(); c.moveTo(view.x0, 90.5); c.lineTo(view.x1, 90.5); c.moveTo(84, 90); c.lineTo(66, 104); c.lineTo(254, 104); c.lineTo(236, 90); c.stroke();
    wall(c, 153, 120, UI.page); wall(c, 153, 1, COAL);
  },
};
function net(c, x, y, w, h, a) {
  c.strokeStyle = 'rgba(70,110,145,0.35)'; c.lineWidth = 0.5; c.beginPath();
  for (let i = 6; i < w; i += 6) { c.moveTo(x + i, y); c.lineTo(x + i, y + h); }
  for (let i = 5.6; i < h; i += 5.6) { c.moveTo(x, y + i); c.lineTo(x + w, y + i); }
  c.stroke();
  c.strokeStyle = `rgba(41,41,41,${a})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h); c.stroke();
}
export const roomOf = (r, id) => layer(r, 'shop room', id, view.x0, 0, view.w, H, PAINT[id]);

// The hall: four shop windows side by side.
export const BOOTH = Object.keys(ZONES).map((id, i) => ({ id, x: 10 + i * 116, y: 36, w: 112, h: 194 }));
export function hall(r) {
  layer(r, 'shop hall', 'hall', view.x0, 0, view.w, H, (c) => {
    wall(c, 0, H, UI.page);
    poly(c, [[300, 0], [view.x1, 0], [view.x1, 120]], UI.blush); halftone(c, view.x0, 0, 200 - view.x0, 34, '#efd9d3', { step: 5, max: 1.8, up: true });
    wall(c, 230, 40, '#eceae3');
    c.strokeStyle = '#d8d6ce'; c.lineWidth = 0.9; c.beginPath();
    for (let i = -14; i <= 14; i++) { c.moveTo(240 + i * 26, 230); c.lineTo(240 + i * 58, H); }
    for (const y of [238, 252]) { c.moveTo(view.x0, y); c.lineTo(view.x1, y); }
    c.stroke();
    wall(c, 229.4, 1.4, COAL);
  });
}

// Things nobody can make out yet: shapes under wraps with a question mark
const SHAPE = {
  box(c, x, y, z) { c.rect(x - z * 0.42, y - z * 0.58, z * 0.84, z * 0.58); c.rect(x - z * 0.5, y - z * 0.76, z, z * 0.2); c.moveTo(x, y - z * 0.76); c.quadraticCurveTo(x - z * 0.36, y - z * 1.08, x - z * 0.3, y - z * 0.76); c.quadraticCurveTo(x + z * 0.36, y - z * 1.08, x + z * 0.3, y - z * 0.76); },
  sack(c, x, y, z) { c.moveTo(x - z * 0.16, y - z * 0.72); c.bezierCurveTo(x - z * 0.62, y - z * 0.5, x - z * 0.6, y, x - z * 0.3, y); c.lineTo(x + z * 0.3, y); c.bezierCurveTo(x + z * 0.6, y, x + z * 0.62, y - z * 0.5, x + z * 0.16, y - z * 0.72); c.lineTo(x + z * 0.32, y - z * 0.98); c.lineTo(x, y - z * 0.88); c.lineTo(x - z * 0.32, y - z * 0.98); c.closePath(); },
  cup(c, x, y, z) { c.moveTo(x - z * 0.4, y - z); c.lineTo(x + z * 0.4, y - z); c.bezierCurveTo(x + z * 0.4, y - z * 0.5, x + z * 0.16, y - z * 0.42, x + z * 0.09, y - z * 0.34); c.lineTo(x + z * 0.12, y - z * 0.16); c.lineTo(x + z * 0.3, y - z * 0.14); c.lineTo(x + z * 0.3, y); c.lineTo(x - z * 0.3, y); c.lineTo(x - z * 0.3, y - z * 0.14); c.lineTo(x - z * 0.12, y - z * 0.16); c.lineTo(x - z * 0.09, y - z * 0.34); c.bezierCurveTo(x - z * 0.16, y - z * 0.42, x - z * 0.4, y - z * 0.5, x - z * 0.4, y - z); c.closePath(); },
  bottle(c, x, y, z) { c.moveTo(x - z * 0.13, y - z); c.lineTo(x + z * 0.13, y - z); c.lineTo(x + z * 0.13, y - z * 0.74); c.bezierCurveTo(x + z * 0.36, y - z * 0.64, x + z * 0.34, y - z * 0.5, x + z * 0.34, y - z * 0.4); c.lineTo(x + z * 0.34, y); c.lineTo(x - z * 0.34, y); c.lineTo(x - z * 0.34, y - z * 0.4); c.bezierCurveTo(x - z * 0.34, y - z * 0.5, x - z * 0.36, y - z * 0.64, x - z * 0.13, y - z * 0.74); c.closePath(); },
  cloth(c, x, y, z) { c.moveTo(x - z * 0.52, y); c.bezierCurveTo(x - z * 0.42, y - z * 0.4, x - z * 0.42, y - z * 0.92, x, y - z * 0.92); c.bezierCurveTo(x + z * 0.42, y - z * 0.92, x + z * 0.42, y - z * 0.4, x + z * 0.52, y); for (let i = 0; i < 4; i++) c.quadraticCurveTo(x + z * (0.52 - (i + 0.5) * 0.26), y - z * (i % 2 ? 0 : 0.14), x + z * (0.52 - (i + 1) * 0.26), y); c.closePath(); },
};
function mystery(r, kind, x, y, z, t, k, i) {
  const c = r.ctx, bob = k * Math.max(0, Math.sin(t * 3.4 + i * 1.3)) * 2.4, s = kind === 'cup' || kind === 'bottle' ? 0.62 : kind === 'box' ? 0.3 : 0.42;
  box(c, x - z * 0.4, y - 1.6, z * 0.8, 1.6, 'rgba(41,41,41,0.25)');
  if (k > 0.01) glow(c, x, y - z * 0.5, z * 0.85, '#ffd98a', k);
  c.beginPath(); SHAPE[kind](c, x, y - bob - 0.6, z); c.fillStyle = '#f7d6d0'; c.fill(); c.strokeStyle = COAL; c.lineWidth = 1.1; c.lineJoin = 'round'; c.stroke();
  r.text('?', x, y - bob - z * s - z * 0.24, { c: UI.main, bold: true, size: z * 0.42, align: 'center' });
}

const INSIDE = {
  // the packs, spread like a hand of cards; the hand opens when you point at it
  players(r, run, x, y, w, h, t, k) {
    const c = r.ctx, list = waresOf(run, 'players').filter((i) => i.kind === 'pack'), px = x + w / 2, py = y + 150, a = 0.17 + 0.07 * k;
    for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) mark(c, x + 8 + i * 20 + (j % 2) * 10, y + 9 + j * 17, 3.6, 0.2, '#7a52cc');
    glow(c, px, y + 78, 66, '#ffffff', 0.7 + 0.3 * k);
    box(c, x, y + 138, w, h, '#cdbcec'); box(c, x, y + 137, w, 1.2, COAL); // a stage under them
    c.fillStyle = '#5b3fa3'; c.beginPath(); c.ellipse(px, y + 143, 43, 9, 0, 0, 7); c.fill(); c.fillStyle = '#9a7ae0'; c.beginPath(); c.ellipse(px, y + 140.5, 43, 9, 0, 0, 7); c.fill(); c.fillStyle = '#c3aff0'; c.beginPath(); c.ellipse(px, y + 140.5, 36, 6.6, 0, 0, 7); c.fill();
    list.forEach((it, i) => { c.save(); c.translate(px, py); c.rotate((i - (list.length - 1) / 2) * a * 1.25); pack(r, it, 0, -55 - 3 * k, 70, { t: t + i * 0.25, lit: k > 0.5, off: it.sold, shadow: false }); c.restore(); });
  },
  tactics(r, run, x, y, w, h, t, k) {
    const c = r.ctx, f = waresOf(run, 'tactics').filter((i) => i.kind === 'formation');
    y += 8;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) box(c, x + j * 32 - (i % 2) * 16, y - 8 + i * 22, 31, 21, 'rgba(255,255,255,0.5)');
    board(r, x + 8, y + 6, w - 16, 94, 3);
    chalkShape(r, (f.find((i) => !i.sold) ?? f[0]).id, x + 27, y + 12, w - 54, 82, { arrows: true, dot: 3 });
    for (const q of [0.2, 0.8]) box(c, x + w * q - 2, y + 126, 4, 22, COAL); // the bench in front of it
    box(c, x + 10, y + 108, w - 20, 7, UI.main); box(c, x + 10, y + 120, w - 20, 6, UI.main); box(c, x + 10, y + 125, w - 20, 1.6, C.red);
  },
  store(r, run, x, y, w, h, t, k) {
    const c = r.ctx;
    wood(c, x, y, w, h, ['#fbf1e0', '#f4e4c9'], 8);
    [['cloth', 'cup'], ['bottle', 'box', 'sack'], ['cup', 'cloth']].forEach((row, j) => {
      const Y = y + 49 + j * 54, g = c.createLinearGradient(0, Y - 46, 0, Y);
      g.addColorStop(0, `rgba(255,226,160,${0.4 + 0.4 * k})`); g.addColorStop(1, 'rgba(255,226,160,0)'); c.fillStyle = g; c.fillRect(x, Y - 47, w, 47);
      row.forEach((s, i) => mystery(r, s, x + (w / row.length) * (i + 0.5), Y, row.length > 2 ? 28 : 34, t, k, i + j * 2));
      box(c, x, Y, w, 5, '#e7b67c'); box(c, x, Y - 0.4, w, 0.9, COAL); box(c, x, Y + 5, w, 2.5, 'rgba(120,70,20,0.2)');
    });
  },
  // nobody is here yet: only what people train with
  training(r, run, x, y, w, h, t, k) {
    const c = r.ctx, G = 78;
    box(c, x + w / 2 - 22, y + 3, 44, 2.4, '#8fb4cf');
    net(c, x + 18, y + 26, w - 36, G - 26, 0.85);
    for (const o of [0.31, 0.69]) { const a = x + w * o; for (const [q, col] of [[9.4, COAL], [8.5, UI.main], [5.6, WHITE], [2.8, UI.main]]) r.circle(a, y + 42, q, col); c.strokeStyle = COAL; c.lineWidth = 0.7; c.beginPath(); c.moveTo(a, y + 26); c.lineTo(a, y + 33); c.stroke(); } // targets
    box(c, x, y + G, w, h, '#a9d6ae');
    c.strokeStyle = WHITE; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y + G); c.lineTo(x + w, y + G); c.stroke();
    // the ladder for quick feet
    const L = (q) => [x + 47 - 9 - q * 12, x + 47 + 9 + q * 4, y + 87 + q * q * 24 + q * 32];
    c.strokeStyle = COAL; c.lineCap = 'round'; c.lineWidth = 1.5; c.beginPath();
    for (let i = 0; i <= 7; i++) { const [a, b, v] = L(i / 7); c.moveTo(a, v); c.lineTo(b, v); if (i) { const p = L((i - 1) / 7); c.moveTo(p[0], p[2]); c.lineTo(a, v); c.moveTo(p[1], p[2]); c.lineTo(b, v); } }
    c.stroke();
    // hurdles
    for (const [a, b, s] of [[84, 103, 0.8], [82, 121, 1]]) { const X = x + a, Y = y + b; c.strokeStyle = '#ff7a3a'; c.lineWidth = 2.2 * s; c.beginPath(); c.moveTo(X - 11 * s, Y); c.lineTo(X - 11 * s, Y - 13 * s); c.lineTo(X + 11 * s, Y - 13 * s); c.lineTo(X + 11 * s, Y); c.stroke(); box(c, X - 11 * s, Y - 14.6 * s, 22 * s, 3.2 * s, WHITE); box(c, X - 4 * s, Y - 14.6 * s, 8 * s, 3.2 * s, '#ff7a3a'); }
    for (const [a, b, s] of [[13, 104, 0.8], [11, 124, 1], [14, 152, 1.35]]) { const X = x + a, Y = y + b; poly(c, [[X, Y - 11 * s], [X + 4.6 * s, Y], [X - 4.6 * s, Y]], '#ff8a3a'); poly(c, [[X - 1.6 * s, Y - 7 * s], [X + 1.6 * s, Y - 7 * s], [X + 2.8 * s, Y - 4.2 * s], [X - 2.8 * s, Y - 4.2 * s]], WHITE); box(c, X - 6 * s, Y - 0.6, 12 * s, 1.8 * s, '#d8602a'); }
    // a dumbbell and the balls
    c.lineCap = 'butt'; box(c, x + 31, y + 156, 18, 2.6, '#8d8b84'); for (const a of [27, 49]) { box(c, x + a - 1.5, y + 150.5, 5, 13.5, COAL); }
    const hop = k * Math.abs(Math.sin(t * 4.2)) * 26;
    for (const [a, b] of [[69, 152], [82, 153], [95, 152]]) football(r, x + a, y + b, 6.6, a);
    football(r, x + 82, y + 141.5 - hop, 6.6, hop * 0.1);
  },
};

export function booth(r, run, b, t, k) {
  const { ctx: c } = r, z = ZONES[b.id], ix = b.x + 5, iy = b.y + 24, iw = b.w - 10, ih = b.h - 28;
  if (k > 0.01) { c.save(); c.globalAlpha *= 0.5 * k; poly(c, [[b.x + 4, 230], [b.x + b.w - 4, 230], [b.x + b.w + 12, H], [b.x - 12, H]], z.color); c.restore(); }
  box(c, b.x + 2, b.y + 2.4, b.w, b.h, UI.shadow); box(c, b.x, b.y, b.w, b.h, COAL); box(c, b.x + 1, b.y + 1, b.w - 2, b.h - 2, WHITE); box(c, ix - 1, iy - 1, iw + 2, ih + 2, COAL);
  c.save();
  c.beginPath(); c.rect(ix, iy, iw, ih); c.clip();
  box(c, ix, iy, iw, ih, z.light);
  INSIDE[b.id](r, run, ix, iy, iw, ih, t, k);
  if (k < 0.99) { c.globalAlpha *= 1 - k; box(c, ix, iy, iw, ih, 'rgba(248,247,242,0.28)'); }
  c.restore();
  poly(c, [[ix + iw * 0.55, iy], [ix + iw * 0.8, iy], [ix + iw * 0.35, iy + ih], [ix + iw * 0.1, iy + ih]], 'rgba(255,255,255,0.22)'); // glass
  box(c, b.x - 1.5, b.y, b.w + 3, 22, k > 0.5 ? UI.main : z.color); box(c, b.x - 1.5, b.y + 21, b.w + 3, 1.2, COAL);
}

// The sign of a room on its tab
export function sign(r, id, x, y, s, c = C.text) {
  const { ctx } = r, dot = (a, b, q) => { ctx.beginPath(); ctx.arc(a, b, q, 0, 7); ctx.fill(); };
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 12, s / 12);
  ctx.fillStyle = ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
  if (id === 'players') { dot(6, 3.4, 2.6); ctx.beginPath(); ctx.moveTo(1, 12); ctx.quadraticCurveTo(1.2, 7, 6, 7); ctx.quadraticCurveTo(10.8, 7, 11, 12); ctx.fill(); }
  if (id === 'tactics') { ctx.strokeRect(1, 1, 10, 10); dot(4, 8, 1.2); dot(8, 8, 1.2); dot(6, 4, 1.2); }
  if (id === 'store') { ctx.fillRect(0.5, 10, 11, 1.6); ctx.fillRect(1.5, 4.5, 3.6, 4.8); dot(8.4, 7, 2.5); ctx.fillRect(0.5, 0.6, 11, 1.4); }
  if (id === 'training') { ctx.beginPath(); ctx.moveTo(6, 0.8); ctx.lineTo(9.6, 9.4); ctx.lineTo(2.4, 9.4); ctx.closePath(); ctx.fill(); ctx.fillRect(0.6, 10, 10.8, 1.7); }
  ctx.restore();
}
