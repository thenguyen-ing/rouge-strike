// DEMO: the back of a player card. Its colour is the rarity, and the rarer he is, the richer the drawing:
// plain print, lattice and badge, cut crystal with wings, and a golden sun with crown and laurel.
import { WHITE, mixed } from '../../../src/ui/theme.js';
import { cutPath, shade } from '../../../src/ui/chrome.js';
import { stamp } from '../../../src/ui/manga.js';
import { football } from '../../../src/ui/common.js';
import { star } from '../../../src/ui/icons.js';
import { glow, poly } from './rooms.js';

// [light, colour, dark]
export const TONE = {
  1: ['#e3eaf6', '#8796b3', '#3b4763'], 2: ['#a9dcff', '#2f7fe6', '#0f2c68'],
  3: ['#f0d0ff', '#9a45ee', '#300d68'], 4: ['#fff6c8', '#f3a91f', '#6e3704'],
};

// a spark with four points
export function glint(c, x, y, s, a, color = WHITE) {
  if (s <= 0 || a <= 0) return;
  c.save(); c.globalAlpha *= Math.min(1, a); c.fillStyle = color; c.beginPath();
  for (let i = 0; i < 8; i++) { const k = (i / 8) * Math.PI * 2, q = i % 2 ? Math.min(s * 0.16, 1.6 + s * 0.035) : s; c.lineTo(x + Math.cos(k) * q, y + Math.sin(k) * q); }
  c.closePath(); c.fill(); c.restore();
}
const GLINTS = [[0.16, 0.13], [0.86, 0.3], [0.2, 0.72], [0.8, 0.88], [0.5, 0.08], [0.9, 0.6], [0.1, 0.42]];
export function glints(c, b, t, n, color) {
  for (let i = 0; i < n; i++) { const v = Math.sin(t * 2.6 + i * 2.1); glint(c, b.x + b.w * GLINTS[i][0], b.y + b.h * GLINTS[i][1], 6.5 * v, v, color); }
}

const line = (c, color, w) => { c.strokeStyle = color; c.lineWidth = w; c.stroke(); };
const gem = (c, x, y, s, [a, b, d]) => { poly(c, [[x, y - s], [x + s, y], [x, y + s], [x - s, y]], d); poly(c, [[x, y - s * 0.8], [x + s * 0.8, y], [x, y], [x - s * 0.8, y]], a); poly(c, [[x + s * 0.8, y], [x, y + s * 0.8], [x - s * 0.8, y], [x, y]], b); };

function wing(c, cx, cy, d, [a, b, dark]) { // five feathers
  for (let i = 0; i < 5; i++) {
    const L = 27 - i * 3.4, k = -0.62 + i * 0.3;
    c.save(); c.translate(cx + d * 12, cy + 1 + i * 2.6); c.scale(d, 1); c.rotate(k);
    c.beginPath(); c.moveTo(0, -2.6); c.quadraticCurveTo(L * 0.6, -4.6, L, 0); c.quadraticCurveTo(L * 0.5, 3.6, 0, 2.6); c.closePath();
    c.fillStyle = i % 2 ? b : a; c.fill(); line(c, dark, 0.7);
    c.restore();
  }
}
function laurel(c, cx, cy, d, [a, b, dark]) {
  for (let i = 0; i < 8; i++) {
    const k = 1.35 - i * 0.29, R = 29, x = cx + d * Math.cos(k) * R, y = cy + Math.sin(k) * R;
    for (const o of [-1, 1]) {
      c.save(); c.translate(x, y); c.scale(d, 1); c.rotate(k - Math.PI / 2 + o * 0.62);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(4.4, -3, 8.6, 0); c.quadraticCurveTo(4.4, 3, 0, 0); c.closePath(); c.fillStyle = o > 0 ? a : b; c.fill(); line(c, dark, 0.45);
      c.restore();
    }
  }
}
function crown(c, x, y, [a, b, dark]) {
  c.beginPath(); for (const [p, q] of [[-15, 8], [-17, -5], [-8.5, 1], [0, -10], [8.5, 1], [17, -5], [15, 8]]) c.lineTo(x + p, y + q); c.closePath();
  c.fillStyle = shade(c, y - 10, 18, [a, b]); c.fill(); c.lineJoin = 'round'; line(c, dark, 1.1);
  c.fillStyle = dark; c.fillRect(x - 15, y + 4.4, 30, 0.9);
  for (const [p, q] of [[-17, -6], [0, -11.4], [17, -6]]) { c.beginPath(); c.arc(x + p, y + q, 2.1, 0, 7); c.fillStyle = '#ff5a5a'; c.fill(); line(c, dark, 0.7); }
}

const PAINT = {
  1(c, w, h, [a, b, d]) {
    c.fillStyle = shade(c, 0, h, [b, d]); c.fillRect(0, 0, w, h);
    for (let i = -h; i < w; i += 11) poly(c, [[i, h], [i + 4, h], [i + 4 + h * 0.6, 0], [i + h * 0.6, 0]], 'rgba(255,255,255,0.045)');
    cutPath(c, 6, 6, w - 12, h - 12, 5); line(c, mixed(b, a, 0.4), 0.8);
    c.beginPath(); c.arc(w / 2, h / 2, 22, 0, 7); line(c, mixed(b, a, 0.4), 0.9);
  },
  2(c, w, h, [a, b, d]) {
    c.fillStyle = shade(c, 0, h, [b, d]); c.fillRect(0, 0, w, h);
    c.beginPath(); for (let i = -h; i < w + h; i += 13) { c.moveTo(i, 0); c.lineTo(i + h * 0.7, h); c.moveTo(i, 0); c.lineTo(i - h * 0.7, h); } line(c, 'rgba(190,228,255,0.17)', 0.7);
    cutPath(c, 4.5, 4.5, w - 9, h - 9, 5.5); line(c, a, 1.5); cutPath(c, 8, 8, w - 16, h - 16, 4.5); line(c, mixed(b, a, 0.35), 0.7);
    for (const [x, y] of [[w / 2, 4.5], [w / 2, h - 4.5]]) gem(c, x, y, 5, [a, b, d]);
    const m = h / 2; // a badge behind the ball
    c.beginPath(); for (const [x, y] of [[-26, -30], [0, -37], [26, -30], [26, 8], [0, 36], [-26, 8]]) c.lineTo(w / 2 + x, m + y); c.closePath();
    c.fillStyle = shade(c, m - 37, 73, [mixed(b, a, 0.25), d]); c.fill(); line(c, a, 1.4);
    for (const o of [-1, 1]) star(c, w / 2 + o * 7, m + 24.5, 3.4, a);
  },
  3(c, w, h, [a, b, d]) {
    c.fillStyle = shade(c, 0, h, [b, d]); c.fillRect(0, 0, w, h);
    const x = w / 2, y = h / 2, P = [[0, 0], [w * 0.3, 0], [w * 0.72, 0], [w, 0], [w, h * 0.2], [w, h * 0.5], [w, h * 0.78], [w, h], [w * 0.66, h], [w * 0.28, h], [0, h], [0, h * 0.74], [0, h * 0.46], [0, h * 0.18]]; // cut crystal
    P.forEach((p, i) => { const q = P[(i + 1) % P.length], m = [(p[0] + q[0] + x) / 3, (p[1] + q[1] + y) / 3]; poly(c, [p, q, [x, y]], ['rgba(255,255,255,0.13)', 'rgba(10,0,40,0.2)', 'rgba(255,190,255,0.08)'][i % 3]); poly(c, [q, [x, y], m], 'rgba(255,255,255,0.07)'); });
    cutPath(c, 4.5, 4.5, w - 9, h - 9, 6); line(c, a, 2); cutPath(c, 9, 9, w - 18, h - 18, 5); line(c, mixed(b, a, 0.5), 0.8);
    for (const [p, q] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const X = p > 0 ? 0 : w, Y = q > 0 ? 0 : h; c.beginPath(); c.moveTo(X + p * 9, Y + q * 34); c.quadraticCurveTo(X + p * 12, Y + q * 12, X + p * 32, Y + q * 9); line(c, a, 1.2); gem(c, X + p * 13.5, Y + q * 13.5, 4.6, [a, b, d]); }
    c.beginPath(); c.arc(x, y, 25, 0, 7); c.fillStyle = d; c.fill(); line(c, a, 1.6);
    wing(c, x, y, 1, [a, mixed(a, b, 0.45), d]); wing(c, x, y, -1, [a, mixed(a, b, 0.45), d]);
    poly(c, [[x - 11, y - 28], [x, y - 44], [x + 11, y - 28], [x, y - 21]], a); poly(c, [[x, y - 40], [x + 7.5, y - 28.5], [x, y - 24]], b);
    for (const o of [-1, 0, 1]) star(c, x + o * 10, y + 37 - (o ? 2 : 0), 4, '#ffe27a');
  },
  4(c, w, h, [a, b, d]) {
    c.fillStyle = shade(c, 0, h, [mixed(b, a, 0.35), mixed(b, d, 0.35)]); c.fillRect(0, 0, w, h);
    cutPath(c, 7, 7, w - 14, h - 14, 7); c.fillStyle = shade(c, 0, h, ['#a35a0a', d]); c.fill(); line(c, d, 1);
    glow(c, w / 2, h / 2, 74, a, 0.75);
    for (let i = 0; i < 24; i++) { const k = (i / 24) * Math.PI * 2, L = i % 2 ? 48 : 60; poly(c, [[w / 2 + Math.cos(k - 0.055) * 24, h / 2 + Math.sin(k - 0.055) * 24], [w / 2 + Math.cos(k) * L, h / 2 + Math.sin(k) * L], [w / 2 + Math.cos(k + 0.055) * 24, h / 2 + Math.sin(k + 0.055) * 24]].map(([x, y]) => [Math.max(9, Math.min(w - 9, x)), y]), 'rgba(255,240,170,0.42)'); }
  },
};
// drawn over the turning sun of a legendary
function regalia(c, w, h, [a, b, d]) {
  const x = w / 2, y = h / 2;
  cutPath(c, 2.4, 2.4, w - 4.8, h - 4.8, 6); line(c, a, 1.4); cutPath(c, 8.5, 8.5, w - 17, h - 17, 6.5); line(c, a, 1.8); cutPath(c, 11.5, 11.5, w - 23, h - 23, 5.5); line(c, b, 0.7);
  for (const [p, q] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { // scrolls and a ruby in each corner
    const X = p > 0 ? 0 : w, Y = q > 0 ? 0 : h, at = (u, v) => [X + p * u, Y + q * v];
    c.beginPath(); c.moveTo(...at(12, 46)); c.bezierCurveTo(...at(24, 36), ...at(12, 28), ...at(20, 20)); c.bezierCurveTo(...at(28, 12), ...at(34, 24), ...at(42, 12)); line(c, a, 1.5);
    c.beginPath(); c.arc(...at(17, 38), 2.6, 0, 7); line(c, a, 1); c.beginPath(); c.arc(...at(36, 17), 2.6, 0, 7); line(c, a, 1);
    gem(c, ...at(13.5, 13.5), 6.4, [a, b, d]); gem(c, ...at(13.5, 13.5), 4, ['#ff9a8a', '#d8202c', '#6a0a10']);
  }
  c.beginPath(); c.arc(x, y, 23.5, 0, 7); c.fillStyle = d; c.fill(); line(c, a, 2);
  laurel(c, x, y, 1, [a, b, d]); laurel(c, x, y, -1, [a, b, d]);
  crown(c, x, y - 38, [a, b, d]);
  for (let i = 0; i < 4; i++) star(c, x + (i - 1.5) * 10.5, y + 48 - Math.abs(i - 1.5) * 1.6, 4.4, '#fff0a0');
}

// `glowing`: the light around a rare one, off while it is spinning in front of others
export function cardBack(r, b, rarity, t, { glowing = true } = {}) {
  const c = r.ctx, tone = TONE[rarity], { x, y, w, h } = b;
  if (glowing && rarity >= 3) glow(c, x + w / 2, y + h / 2, rarity === 4 ? 122 : 106, tone[1], (rarity === 4 ? 0.75 : 0.55) + 0.2 * Math.sin(t * (rarity === 4 ? 4 : 3)));
  cutPath(c, x, y + 4, w, h, 6); c.fillStyle = 'rgba(3,6,16,0.45)'; c.fill();
  c.save(); cutPath(c, x, y, w, h, 6); c.clip();
  c.save(); c.translate(x, y); stamp(c, `back ${rarity}`, 0, 0, w, h, 1.3, (q) => PAINT[rarity](q, w, h, tone)); c.restore();
  if (rarity === 4) { // the sun turns
    c.save(); cutPath(c, x + 9, y + 9, w - 18, h - 18, 6); c.clip(); c.fillStyle = 'rgba(255,236,150,0.2)'; c.beginPath();
    for (let i = 0; i < 12; i++) { const k = t * 0.35 + (i / 12) * Math.PI * 2; c.moveTo(x + w / 2, y + h / 2); c.lineTo(x + w / 2 + Math.cos(k - 0.11) * 120, y + h / 2 + Math.sin(k - 0.11) * 120); c.lineTo(x + w / 2 + Math.cos(k + 0.11) * 120, y + h / 2 + Math.sin(k + 0.11) * 120); }
    c.fill(); c.restore();
    c.save(); c.translate(x, y); regalia(c, w, h, tone); c.restore();
  }
  c.restore();
  football(r, x + w / 2, y + h / 2, rarity === 1 ? 15 : 17, 0.3);
  if (rarity >= 2) { // light that runs over it
    const q = ((t * (0.35 + rarity * 0.09)) % 1.9) * w * 1.5 - w * 0.4;
    c.save(); cutPath(c, x, y, w, h, 6); c.clip(); poly(c, [[x + q, y], [x + q + w * (0.06 + rarity * 0.04), y], [x + q - w * 0.3, y + h], [x + q - w * 0.5, y + h]], `rgba(255,255,255,${0.06 + rarity * 0.05})`); c.restore();
  }
  cutPath(c, x + 0.6, y + 0.6, w - 1.2, h - 1.2, 6); line(c, tone[0], rarity >= 3 ? 1.6 : 1);
  if (rarity >= 3) glints(c, b, t, rarity === 4 ? 7 : 4, rarity === 4 ? '#fffbe0' : '#ffe6ff');
}
