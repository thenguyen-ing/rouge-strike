// "Matchday" look: printed-programme paper, ink and one accent, the colour of the kit you wear.
// Flat slabs with diagonal cuts instead of frames; big numbers, quiet labels.
import { homeKit } from './kits.js';

// `ink` .. `line` are for paper; D holds the bright set for ink slabs and the pitch.
export const INK = '#101613', PAPER = '#f1f3ee', WHITE = '#ffffff', SLAB = '#dfe4db', LINE = '#cfd5cd', FAINT = '#929c95';
export const OPP = '#2f6bff'; // opponents, always
export const C = { text: INK, dim: '#56605a', gold: '#8a5a00', red: '#c3261b', green: '#0f7340', blue: '#1f55cc', purple: '#7133b5' };
export const D = { text: '#ffffff', dim: '#aeb9b2', gold: '#ffd24a', red: '#ff6a5a', green: '#6be39a', blue: '#7fb2ff', purple: '#d28aff' };

const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const lum = (v) => { const [r, g, b] = v.map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const memo = new Map();

// The same hue, dark enough to read on paper (content colours were picked for dark backgrounds).
export function inkOf(c) {
  if (!c) return INK;
  if (c.startsWith('hsl')) return c.replace(/,\s*\d+%\)$/, ',34%)');
  if (!/^#[0-9a-f]{6}$/i.test(c)) return c;
  if (!memo.has(c)) {
    let v = rgb(c);
    while ((0.88 + 0.05) / (lum(v) + 0.05) < 4.6) v = v.map((x) => x * 0.93);
    memo.set(c, `#${v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`);
  }
  return memo.get(c);
}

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
