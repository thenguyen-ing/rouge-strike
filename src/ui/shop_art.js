// Drawings of the shop: the hall with its four windows, the rooms behind them, chalk boards and packs. Still pictures are painted
// once (layers.js), the rest every frame.
import { W, H } from './renderer.js';
import { C, WHITE, mixed, brightness } from './theme.js';
import { shade, display } from './chrome.js';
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
  players: { name: 'Transfer market', short: 'Players', color: '#8f63f2', dark: '#1b1340' },
  tactics: { name: 'Tactics room', short: 'Tactics', color: '#35b36a', dark: '#0f3325' },
  store: { name: 'Club store', short: 'Store', color: '#e08a3c', dark: '#35200f' },
  training: { name: 'Training centre', short: 'Training', color: '#2fa9dc', dark: '#0c2c44' },
};

export const poly = (c, pts, fill) => { c.fillStyle = fill; c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); };
const box = (c, x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
export const glow = (c, x, y, rad, color, a) => {
  const g = c.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(10,16,34,0)');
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
  c.strokeStyle = 'rgba(0,0,0,0.13)'; c.lineWidth = 0.5;
  for (let i = 0; i * grain < h; i++) { c.beginPath(); for (let k = 0; k <= w; k += 12) c.lineTo(x + k, y + i * grain + 3 + Math.sin(k * 0.05 + i * 2.3) * 1.3); c.stroke(); }
  c.restore();
}
// the little ball on the wall behind somebody who is presented
function mark(c, x, y, s, a) {
  c.save(); c.globalAlpha *= a; c.strokeStyle = c.fillStyle = WHITE; c.lineWidth = s * 0.16;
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
  box(c, x + 1, y + 2.5, w, h, 'rgba(3,6,16,0.5)');
  box(c, x, y, w, h, '#8a5a30'); box(c, x, y, w, 0.8, '#c08a50'); box(c, x, y + h - 0.8, w, 0.8, '#4a2c14');
  c.fillStyle = shade(c, y, h, ['#1f5a40', '#143c2c']); c.fillRect(x + frame, y + frame, w - frame * 2, h - frame * 2);
  poly(c, [[x + w * 0.2, y + frame], [x + w * 0.5, y + frame], [x + w * 0.3, y + h - frame], [x + frame, y + h - frame]], 'rgba(255,255,255,0.05)');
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
  if (!tear && shadow) { c.fillStyle = 'rgba(3,6,15,0.45)'; c.beginPath(); c.ellipse(cx, y + h, w * 0.52, h * 0.035, 0, 0, 7); c.fill(); }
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
    box(c, -s * 0.36, -s * 0.52, s * 0.72, s * 1.04, '#0a1022'); box(c, -s * 0.31, -s * 0.47, s * 0.62, s * 0.94, mixed(k.tone[1], '#ffffff', 0.12));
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
const PAINT = {
  // the wall where new players are shown to the press, and the counter with the packs
  players(c) {
    c.fillStyle = shade(c, 0, H, ['#231a52', '#0b0a1e']); c.fillRect(0, 0, W, H);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 15; i++) mark(c, 12 + i * 34 + (j % 2) * 17, 38 + j * 19, 5, 0.07);
    for (const x of [60, 162, 264]) beam(c, x, 26, 134, 7, 52, '#cbb8ff', 0.26);
    wood(c, 0, 218, 318, 24, ['#4a3a86', '#271d55'], 30); box(c, 0, 215, 318, 4, '#7a63c8'); box(c, 0, 215, 318, 0.8, '#b9a6ff');
    glow(c, 160, 200, 150, '#8f63f2', 0.35);
    box(c, 0, 242, W, 30, '#080716');
  },
  tactics(c) {
    c.fillStyle = shade(c, 0, H, ['#1d3b3a', '#0a1a1c']); c.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 13; j++) box(c, j * 40 + (i % 2) * 20, 27 + i * 24, 39.2, 23.2, `rgba(255,255,255,${0.012 + ((i * 7 + j * 5) % 4) * 0.006})`); // bricks
    for (const x of [54, 142, 253]) beam(c, x, 26, 170, 10, 62, '#fff3cf', 0.14);
    box(c, 0, 242, W, 30, '#071012');
  },
  store(c) {
    c.fillStyle = shade(c, 0, H, ['#3a2618', '#140c08']); c.fillRect(0, 0, W, H);
    wood(c, 4, 28, 312, 214, ['#4b2f1a', '#2a180d'], 9);
    for (const x of [4, 312]) box(c, x, 28, 4, 214, '#6d4526');
    for (const y of [106, 210]) {
      const g = c.createLinearGradient(0, y - 76, 0, y); g.addColorStop(0, 'rgba(255,205,130,0.34)'); g.addColorStop(1, 'rgba(255,190,110,0.03)');
      c.fillStyle = g; c.fillRect(8, y - 76, 304, 76); box(c, 8, y - 76, 304, 1.2, '#ffe2a8');
      box(c, 8, y - 5, 304, 5, 'rgba(0,0,0,0.22)');
      wood(c, 2, y, 316, 13, ['#a86a35', '#6e4220'], 5); box(c, 2, y, 316, 1, '#dc9a58'); box(c, 2, y + 13, 316, 5, 'rgba(0,0,0,0.35)');
    }
    box(c, 0, 242, W, 30, '#0d0805');
  },
  training(c) {
    c.fillStyle = shade(c, 0, 110, ['#123a58', '#0c2338']); c.fillRect(0, 0, W, 110);
    for (let i = 0; i < 8; i++) poly(c, [[i * 64 - 8, 26], [i * 64 - 2, 26], [i * 64 + 8, 74], [i * 64 + 2, 74]], 'rgba(150,215,255,0.08)');
    box(c, 0, 72, W, 1, 'rgba(160,220,255,0.35)');
    for (const x of [60, 160, 260]) { box(c, x - 16, 27, 32, 2.4, '#dff4ff'); beam(c, x, 29, 150, 16, 50, '#bfe8ff', 0.2); }
    net(c, 112, 62, 96, 28, 0.8);
    c.fillStyle = shade(c, 90, 180, ['#1d6b46', '#0c3626']); c.fillRect(0, 90, W, 180);
    for (let i = -6; i < 8; i += 2) poly(c, [[160 + i * 22, 90], [160 + (i + 1) * 22, 90], [160 + (i + 1) * 74, H], [160 + i * 74, H]], 'rgba(255,255,255,0.035)');
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 90.5); c.lineTo(W, 90.5); c.moveTo(84, 90); c.lineTo(66, 104); c.lineTo(254, 104); c.lineTo(236, 90); c.stroke();
    box(c, 0, 153, W, 120, 'rgba(6,14,28,0.72)'); box(c, 0, 153, W, 0.8, 'rgba(160,220,255,0.3)');
    box(c, 0, 242, W, 30, '#060d18');
  },
};
function net(c, x, y, w, h, a) {
  c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 0.5; c.beginPath();
  for (let i = 6; i < w; i += 6) { c.moveTo(x + i, y); c.lineTo(x + i, y + h); }
  for (let i = 5.6; i < h; i += 5.6) { c.moveTo(x, y + i); c.lineTo(x + w, y + i); }
  c.stroke();
  c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h); c.stroke();
}
export const roomOf = (r, id) => layer(r, 'shop room', id, 0, 0, W, H, PAINT[id]);

// The hall: four shop windows side by side.
export const BOOTH = Object.keys(ZONES).map((id, i) => ({ id, x: 10 + i * 116, y: 36, w: 112, h: 194 }));
export function hall(r) {
  layer(r, 'shop hall', 'hall', 0, 0, W, H, (c) => {
    c.fillStyle = shade(c, 0, H, ['#1a2747', '#0a1022']); c.fillRect(0, 0, W, H);
    box(c, 0, 26, W, 7, '#0b1226');
    for (let i = 0; i < 12; i++) { box(c, 16 + i * 40, 28.5, 22, 1.6, '#cfe0ff'); glow(c, 27 + i * 40, 30, 26, '#9fc0ff', 0.2); }
    c.fillStyle = shade(c, 230, 40, ['#223257', '#0a1022']); c.fillRect(0, 230, W, 40);
    c.strokeStyle = 'rgba(190,215,255,0.08)'; c.lineWidth = 0.7; c.beginPath();
    for (let i = -12; i <= 12; i++) { c.moveTo(240 + i * 26, 230); c.lineTo(240 + i * 58, H); }
    for (const y of [238, 252]) { c.moveTo(0, y); c.lineTo(W, y); }
    c.stroke();
    box(c, 0, 229.4, W, 1.4, '#4a5f96');
  });
}

// Things nobody can make out yet: dark shapes with a question mark
const SHAPE = {
  box(c, x, y, z) { c.rect(x - z * 0.42, y - z * 0.58, z * 0.84, z * 0.58); c.rect(x - z * 0.5, y - z * 0.76, z, z * 0.2); c.moveTo(x, y - z * 0.76); c.quadraticCurveTo(x - z * 0.36, y - z * 1.08, x - z * 0.3, y - z * 0.76); c.quadraticCurveTo(x + z * 0.36, y - z * 1.08, x + z * 0.3, y - z * 0.76); },
  sack(c, x, y, z) { c.moveTo(x - z * 0.16, y - z * 0.72); c.bezierCurveTo(x - z * 0.62, y - z * 0.5, x - z * 0.6, y, x - z * 0.3, y); c.lineTo(x + z * 0.3, y); c.bezierCurveTo(x + z * 0.6, y, x + z * 0.62, y - z * 0.5, x + z * 0.16, y - z * 0.72); c.lineTo(x + z * 0.32, y - z * 0.98); c.lineTo(x, y - z * 0.88); c.lineTo(x - z * 0.32, y - z * 0.98); c.closePath(); },
  cup(c, x, y, z) { c.moveTo(x - z * 0.4, y - z); c.lineTo(x + z * 0.4, y - z); c.bezierCurveTo(x + z * 0.4, y - z * 0.5, x + z * 0.16, y - z * 0.42, x + z * 0.09, y - z * 0.34); c.lineTo(x + z * 0.12, y - z * 0.16); c.lineTo(x + z * 0.3, y - z * 0.14); c.lineTo(x + z * 0.3, y); c.lineTo(x - z * 0.3, y); c.lineTo(x - z * 0.3, y - z * 0.14); c.lineTo(x - z * 0.12, y - z * 0.16); c.lineTo(x - z * 0.09, y - z * 0.34); c.bezierCurveTo(x - z * 0.16, y - z * 0.42, x - z * 0.4, y - z * 0.5, x - z * 0.4, y - z); c.closePath(); },
  bottle(c, x, y, z) { c.moveTo(x - z * 0.13, y - z); c.lineTo(x + z * 0.13, y - z); c.lineTo(x + z * 0.13, y - z * 0.74); c.bezierCurveTo(x + z * 0.36, y - z * 0.64, x + z * 0.34, y - z * 0.5, x + z * 0.34, y - z * 0.4); c.lineTo(x + z * 0.34, y); c.lineTo(x - z * 0.34, y); c.lineTo(x - z * 0.34, y - z * 0.4); c.bezierCurveTo(x - z * 0.34, y - z * 0.5, x - z * 0.36, y - z * 0.64, x - z * 0.13, y - z * 0.74); c.closePath(); },
  cloth(c, x, y, z) { c.moveTo(x - z * 0.52, y); c.bezierCurveTo(x - z * 0.42, y - z * 0.4, x - z * 0.42, y - z * 0.92, x, y - z * 0.92); c.bezierCurveTo(x + z * 0.42, y - z * 0.92, x + z * 0.42, y - z * 0.4, x + z * 0.52, y); for (let i = 0; i < 4; i++) c.quadraticCurveTo(x + z * (0.52 - (i + 0.5) * 0.26), y - z * (i % 2 ? 0 : 0.14), x + z * (0.52 - (i + 1) * 0.26), y); c.closePath(); },
};
function mystery(r, kind, x, y, z, t, k, i) {
  const c = r.ctx, bob = k * Math.max(0, Math.sin(t * 3.4 + i * 1.3)) * 2.4, s = kind === 'cup' || kind === 'bottle' ? 0.62 : kind === 'box' ? 0.3 : 0.42;
  box(c, x - z * 0.4, y - 1.6, z * 0.8, 1.6, 'rgba(0,0,0,0.45)');
  glow(c, x, y - z * 0.5, z * 0.85, '#c79bff', 0.3 + 0.35 * k);
  c.beginPath(); SHAPE[kind](c, x, y - bob - 0.6, z); c.fillStyle = shade(c, y - z, z, ['#3b2a66', '#150d2c']); c.fill(); c.strokeStyle = '#c9a6ff'; c.lineWidth = 0.9; c.lineJoin = 'round'; c.stroke();
  r.text('?', x, y - bob - z * s - z * 0.24, { c: '#ffd86a', bold: true, size: z * 0.42, align: 'center' });
}

const INSIDE = {
  // the packs, spread like a hand of cards; the hand opens when you point at it
  players(r, run, x, y, w, h, t, k) {
    const c = r.ctx, list = waresOf(run, 'players').filter((i) => i.kind === 'pack'), px = x + w / 2, py = y + 150, a = 0.17 + 0.07 * k;
    for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) mark(c, x + 8 + i * 20 + (j % 2) * 10, y + 9 + j * 17, 3.6, 0.09);
    for (const o of [-1, 0, 1]) beam(c, px + o * 34, y, y + 140, 5, 24, '#e0d4ff', 0.26 + 0.22 * k);
    glow(c, px, y + 78, 66, '#b48cff', 0.45 + 0.35 * k);
    c.fillStyle = '#241a58'; c.fillRect(x, y + 138, w, h); box(c, x, y + 137, w, 1.2, '#8a72dc'); // a stage under them
    c.fillStyle = '#4a38a0'; c.beginPath(); c.ellipse(px, y + 143, 43, 9, 0, 0, 7); c.fill(); c.fillStyle = '#7d66d8'; c.beginPath(); c.ellipse(px, y + 140.5, 43, 9, 0, 0, 7); c.fill(); c.fillStyle = '#5a46b8'; c.beginPath(); c.ellipse(px, y + 140.5, 36, 6.6, 0, 0, 7); c.fill();
    list.forEach((it, i) => { c.save(); c.translate(px, py); c.rotate((i - (list.length - 1) / 2) * a * 1.25); pack(r, it, 0, -55 - 3 * k, 70, { t: t + i * 0.25, lit: k > 0.5, off: it.sold, shadow: false }); c.restore(); });
  },
  tactics(r, run, x, y, w, h, t, k) {
    const c = r.ctx, f = waresOf(run, 'tactics').filter((i) => i.kind === 'formation');
    y += 8;
    beam(c, x + w / 2, y - 8, y + 120, 12, 54, '#fff3cf', 0.18 + 0.16 * k);
    board(r, x + 8, y + 6, w - 16, 94, 3);
    chalkShape(r, (f.find((i) => !i.sold) ?? f[0]).id, x + 27, y + 12, w - 54, 82, { arrows: true, dot: 3 });
    for (const q of [0.2, 0.8]) box(c, x + w * q - 2, y + 126, 4, 22, '#9fb0c8'); // the bench in front of it
    box(c, x + 10, y + 108, w - 20, 7, '#d59a52'); box(c, x + 10, y + 120, w - 20, 6, '#e8b06a'); box(c, x + 10, y + 125, w - 20, 1.6, '#8a5a28');
  },
  store(r, run, x, y, w, h, t, k) {
    const c = r.ctx;
    wood(c, x, y, w, h, ['#5a381f', '#2f1b0e'], 8);
    [['cloth', 'cup'], ['bottle', 'box', 'sack'], ['cup', 'cloth']].forEach((row, j) => {
      const Y = y + 49 + j * 54, g = c.createLinearGradient(0, Y - 46, 0, Y);
      g.addColorStop(0, `rgba(255,210,140,${0.3 + 0.22 * k})`); g.addColorStop(1, 'rgba(255,190,110,0.02)'); c.fillStyle = g; c.fillRect(x, Y - 47, w, 47);
      row.forEach((s, i) => mystery(r, s, x + (w / row.length) * (i + 0.5), Y, row.length > 2 ? 28 : 34, t, k, i + j * 2));
      box(c, x, Y, w, 5, '#b8763c'); box(c, x, Y, w, 0.9, '#efb070'); box(c, x, Y + 5, w, 2.5, 'rgba(0,0,0,0.4)');
    });
  },
  // nobody is here yet: only what people train with
  training(r, run, x, y, w, h, t, k) {
    const c = r.ctx, G = 78;
    box(c, x + w / 2 - 22, y + 3, 44, 2.4, '#e6f7ff'); beam(c, x + w / 2, y + 5, y + 160, 22, 62, '#bfe8ff', 0.2 + 0.2 * k);
    net(c, x + 18, y + 26, w - 36, G - 26, 0.85);
    for (const o of [0.31, 0.69]) { const a = x + w * o; for (const [q, col] of [[8.5, '#ff5a4a'], [5.6, WHITE], [2.8, '#ff5a4a']]) r.circle(a, y + 42, q, col); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(a, y + 26); c.lineTo(a, y + 33); c.stroke(); } // targets
    c.fillStyle = shade(c, y + G, 90, ['#247a50', '#0f4430']); c.fillRect(x, y + G, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(x, y + G); c.lineTo(x + w, y + G); c.stroke();
    // the ladder for quick feet
    const L = (q) => [x + 47 - 9 - q * 12, x + 47 + 9 + q * 4, y + 87 + q * q * 24 + q * 32];
    c.strokeStyle = '#ffd24a'; c.lineCap = 'round'; c.lineWidth = 1.5; c.beginPath();
    for (let i = 0; i <= 7; i++) { const [a, b, v] = L(i / 7); c.moveTo(a, v); c.lineTo(b, v); if (i) { const p = L((i - 1) / 7); c.moveTo(p[0], p[2]); c.lineTo(a, v); c.moveTo(p[1], p[2]); c.lineTo(b, v); } }
    c.stroke();
    // hurdles
    for (const [a, b, s] of [[84, 103, 0.8], [82, 121, 1]]) { const X = x + a, Y = y + b; c.strokeStyle = '#ff7a3a'; c.lineWidth = 2.2 * s; c.beginPath(); c.moveTo(X - 11 * s, Y); c.lineTo(X - 11 * s, Y - 13 * s); c.lineTo(X + 11 * s, Y - 13 * s); c.lineTo(X + 11 * s, Y); c.stroke(); box(c, X - 11 * s, Y - 14.6 * s, 22 * s, 3.2 * s, WHITE); box(c, X - 4 * s, Y - 14.6 * s, 8 * s, 3.2 * s, '#ff7a3a'); }
    for (const [a, b, s] of [[13, 104, 0.8], [11, 124, 1], [14, 152, 1.35]]) { const X = x + a, Y = y + b; poly(c, [[X, Y - 11 * s], [X + 4.6 * s, Y], [X - 4.6 * s, Y]], '#ff8a3a'); poly(c, [[X - 1.6 * s, Y - 7 * s], [X + 1.6 * s, Y - 7 * s], [X + 2.8 * s, Y - 4.2 * s], [X - 2.8 * s, Y - 4.2 * s]], WHITE); box(c, X - 6 * s, Y - 0.6, 12 * s, 1.8 * s, '#d8602a'); }
    // a dumbbell and the balls
    c.lineCap = 'butt'; box(c, x + 31, y + 156, 18, 2.6, '#c6d2e6'); for (const a of [27, 49]) { box(c, x + a - 1.5, y + 150.5, 5, 13.5, '#26324f'); box(c, x + a - 1.5, y + 150.5, 5, 1.2, '#6f86c0'); }
    const hop = k * Math.abs(Math.sin(t * 4.2)) * 26;
    for (const [a, b] of [[69, 152], [82, 153], [95, 152]]) football(r, x + a, y + b, 6.6, a);
    football(r, x + 82, y + 141.5 - hop, 6.6, hop * 0.1);
  },
};

export function booth(r, run, b, t, k) {
  const { ctx: c } = r, z = ZONES[b.id], ix = b.x + 5, iy = b.y + 24, iw = b.w - 10, ih = b.h - 28;
  if (k > 0.01) { c.save(); c.globalAlpha *= 0.5 * k; poly(c, [[b.x + 4, 230], [b.x + b.w - 4, 230], [b.x + b.w + 12, H], [b.x - 12, H]], shade(c, 230, 40, [z.color, '#0a1022'])); c.restore(); }
  box(c, b.x, b.y, b.w, b.h, '#0d1530'); box(c, b.x, b.y, 1, b.h, '#4a5f96'); box(c, b.x + b.w - 1, b.y, 1, b.h, '#060a18');
  c.save();
  c.beginPath(); c.rect(ix, iy, iw, ih); c.clip();
  c.fillStyle = shade(c, iy, ih, [mixed(z.dark, z.color, 0.3), z.dark]); c.fillRect(ix, iy, iw, ih);
  INSIDE[b.id](r, run, ix, iy, iw, ih, t, k);
  if (k < 0.99) { c.globalAlpha *= 1 - k; box(c, ix, iy, iw, ih, 'rgba(6,10,24,0.3)'); }
  c.restore();
  poly(c, [[ix + iw * 0.55, iy], [ix + iw * 0.8, iy], [ix + iw * 0.35, iy + ih], [ix + iw * 0.1, iy + ih]], 'rgba(255,255,255,0.07)'); // glass
  if (k > 0.01) glow(c, b.x + b.w / 2, b.y + 10, 70, z.color, 0.5 * k);
  c.fillStyle = shade(c, b.y, 21, [mixed(z.color, '#ffffff', 0.12 + 0.14 * k), mixed(z.color, '#0a1022', 0.3 - 0.2 * k)]); c.fillRect(b.x - 1.5, b.y, b.w + 3, 21);
  box(c, b.x - 1.5, b.y, b.w + 3, 1, 'rgba(255,255,255,0.55)'); box(c, b.x - 1.5, b.y + 21, b.w + 3, 2, 'rgba(0,0,0,0.5)');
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
