// "Match cover" look: the front page of a football manga. Warm paper, white slabs that lean forward, one loud red, charcoal letters.
// Every colour, size and duration the interface uses is a token in this file; the shapes made of them (panels, buttons, chips) are in
// chrome.js, the movement in motion.js.
import { homeKit } from './kits.js';

// For drawings (manga scenes, icons, players): ink on paper. The interface has its own charcoal (COAL) and its own paper (UI.page).
export const INK = '#101613', PAPER = '#f1f3ee', WHITE = '#ffffff';
export const OPP = '#2f6bff'; // the shirts of the opponents, always; their plates in the interface: sideTone(false)
export const COAL = '#292929'; // letters, the rim of what can be pressed, small parts that need contrast

// Text on a light surface (C) and on a charcoal, red or coloured one (D). `gold` = coins, Fame, rewards; `red` = bad or too dear.
export const C = { text: COAL, dim: '#66645e', gold: '#85600a', red: '#c01f31', green: '#1b7546', blue: '#2c5f95', purple: '#7339ab' };
export const D = { text: '#ffffff', dim: '#d0cec6', gold: '#f4d77a', red: '#ff9aa0', green: '#86e0ac', blue: '#a9c7e8', purple: '#dfbcff' };
export const SLAB = '#ebeae4', LINE = '#d8d6ce', FAINT = '#87857e'; // a well in a surface, a rule, text of what is not available

// Surfaces: a colour, or [top, bottom] of a gradient (only for drawings)
export const UI = {
  page: '#f8f7f2', deep: '#e8e7e3',
  panel: '#ffffff', raised: '#ffffff', sel: COAL, off: '#efeee9', lit: '#fff4f1',
  edge: '#d8d6ce', edgeHi: COAL, shadow: 'rgba(41,41,41,0.17)', veil: 'rgba(248,247,242,0.84)',
  main: '#e63946', onMain: '#ffffff', // the one main action, what is chosen, what is active
  sun: '#f4d77a', onSun: COAL, // coins, Fame, rewards, news that matters
  blush: '#f7d6d0', sky: '#a9c7e8', // quiet decoration; defending
  green: '#2f9a61', red: '#c01f31', pitch: '#e3f0e4',
};
export const CUT = { s: 3, m: 6, l: 10 }; // how far small things, panels and posters lean
export const MOTION = { hover: 0.15, press: 0.085, release: 0.22, open: 0.2, reveal: 0.34, score: 0.9 }; // seconds

// One colour per position, one frame per rarity (1 common .. 4 legendary) and per edition of cards
export const POS_COLOR = { GK: '#f08a24', DF: '#2f7bf0', MF: '#2fae5b', FW: '#e2385c' };
export const RARITY_EDGE = { 1: ['#c3cee2', '#76859f'], 2: ['#8fd2ff', '#2c79e0'], 3: ['#e2b0ff', '#8a3fe0'], 4: ['#fff0b0', '#f0a51c'] };

const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const lum = (v) => { const [r, g, b] = v.map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const memo = new Map();

const hex = (v) => `#${v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`;
export const mixed = (a, b, k) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * k)); };

// The same hue, dark enough to read as text on a light surface. On charcoal the colour itself is used.
export function inkOf(c) {
  if (!c) return C.text;
  const own = Object.keys(D).find((k) => D[k] === c);
  if (own) return C[own];
  if (c.startsWith('hsl')) return c.replace(/,\s*\d+%\)$/, ',36%)');
  if (!/^#[0-9a-f]{6}$/i.test(c)) return c;
  if (!memo.has(c)) {
    let v = rgb(c);
    while (lum(v) > 0.165) v = v.map((x) => x * 0.95);
    memo.set(c, hex(v));
  }
  return memo.get(c);
}

export const dimmed = (c, k) => hex(rgb(c).map((v) => v * k)); // the same hue, darker
export const brightness = (c) => lum(rgb(c)); // 0..1
export const onColor = (c) => (lum(rgb(c)) > 0.28 ? COAL : WHITE);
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
