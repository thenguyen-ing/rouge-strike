// "Night match" look: a stadium after dark. Navy surfaces, gold for what matters, pitch green for what is open to you, the
// colour of your kit for you and blue for them. Every colour, size and duration the interface uses is a token in this file; the
// shapes made of them (panels, buttons, chips) are in chrome.js, the movement in motion.js.
import { homeKit } from './kits.js';

// For drawings (manga scenes, icons, players): ink on paper. The interface does not use PAPER.
export const INK = '#101613', PAPER = '#f1f3ee', WHITE = '#ffffff';
export const OPP = '#2f6bff'; // opponents, always

// Text on any surface of the interface. D is the same set under its old name.
export const C = { text: '#eef3ff', dim: '#9fb1d4', gold: '#ffd24a', red: '#ff7a6b', green: '#5fe0a0', blue: '#7fb2ff', purple: '#d59aff' };
export const D = C;
export const SLAB = '#0d1530', LINE = '#33446f', FAINT = '#7283aa'; // a well in a surface, a rule, text of what is not available

// Surfaces: [top, bottom] of a soft gradient
export const UI = {
  night: ['#16223f', '#070b18'], deep: '#0b1226',
  panel: ['#1c294b', '#121b35'], raised: ['#2b3b68', '#1b274a'], sel: ['#3d5391', '#263666'], off: ['#161f39', '#121a30'],
  edge: '#3b4e80', edgeHi: '#6f86c0', shine: 'rgba(255,255,255,0.16)', shadow: 'rgba(3,6,16,0.45)', veil: 'rgba(5,9,20,0.74)',
  gold: ['#ffe69a', '#f0ad2c'], goldEdge: '#fff3c4', goldLip: '#8d5a10', goldInk: '#33210a',
  key: ['#44599a', '#2c3d73'], keyLip: '#0f1730',
  red: ['#ff7a66', '#c93a2c'], redLip: '#671811',
  green: ['#4fd08e', '#1f8a58'], pitch: ['#1f6a43', '#123f2b'],
};
export const CUT = { s: 3, m: 6, l: 10 }; // the slanted corner of small things, panels, posters
export const MOTION = { hover: 0.15, press: 0.085, release: 0.22, open: 0.2, reveal: 0.34, score: 0.9 }; // seconds

// One colour per position, one frame per rarity (1 common .. 4 legendary) and per edition of cards
export const POS_COLOR = { GK: '#f08a24', DF: '#2f7bf0', MF: '#2fae5b', FW: '#e2385c' };
export const RARITY_EDGE = { 1: ['#c3cee2', '#76859f'], 2: ['#8fd2ff', '#2c79e0'], 3: ['#e2b0ff', '#8a3fe0'], 4: ['#fff0b0', '#f0a51c'] };

const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const lum = (v) => { const [r, g, b] = v.map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const memo = new Map();

const hex = (v) => `#${v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`;
export const mixed = (a, b, k) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * k)); };

// The same hue, bright enough to read as text on a navy surface.
export function inkOf(c) {
  if (!c) return C.text;
  if (c.startsWith('hsl')) return c.replace(/,\s*\d+%\)$/, ',72%)');
  if (!/^#[0-9a-f]{6}$/i.test(c)) return c;
  if (!memo.has(c)) {
    let v = rgb(c);
    while (lum(v) < 0.3) v = v.map((x) => x + (255 - x) * 0.08);
    memo.set(c, hex(v));
  }
  return memo.get(c);
}

export const dimmed = (c, k) => hex(rgb(c).map((v) => v * k)); // the same hue, darker
export const brightness = (c) => lum(rgb(c)); // 0..1
export const onColor = (c) => (lum(rgb(c)) > 0.2 ? INK : WHITE);
export const accentOf = (kit) => kit.accent ?? kit.main;
export const accent = () => accentOf(homeKit());
export const onAccent = () => onColor(accent());

// 'NOT ENOUGH COINS' -> 'Not enough coins' (engine messages are upper case)
export const sent = (s) => { const t = String(s ?? ''); return t && t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase() : t; };

// Names stay names: 'ILYA VOSS' -> 'Ilya Voss'
export const title = (s) => { const t = String(s ?? ''); return t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : t; };

// Flat shape with slanted ends: `l` / `rt` = how far the bottom corners move to the left (negative: right).
export function slab(r, x, y, w, h, c, { l = 0, rt = 0 } = {}) {
  const { ctx } = r;
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - rt, y + h); ctx.lineTo(x - l, y + h);
  ctx.fill();
}

export const ease = (k) => 1 - (1 - Math.max(0, Math.min(1, k))) ** 3;
