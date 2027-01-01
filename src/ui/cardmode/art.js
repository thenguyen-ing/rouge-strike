// Card mode: how a card and a general look.
import { COAL, WHITE, UI, mixed, OPP } from '../theme.js';
import { cutPath, panel, halftone } from '../chrome.js';
import { kindGlyph } from '../kind_icons.js';
import { drawIcon } from '../icons.js';
import { face, football } from '../common.js';
import { lookOf } from '../look.js';
import { homeKit, keeperKit } from '../kits.js';
import { kitId } from '../parts.js';
import { feel, moved } from '../motion.js';
import { keep, sizeOf } from './kept.js';
import { SUITS, TYPES, isCurse } from '../../data/cardmode.js';

export const KIND = { attack: '#c9402c', defence: '#2f6596', tactic: '#8a6a12', curse: '#3a3540' };
const GOLD = '#e0a21c';
const ART = { coach: 'tactician', fast: 'sports_drink', restrict: 'heavy_legs', foresee: 'glass_ball', exhaust: 'short_breath', poach: 'poach', confuse: 'curse_confuse', injure: 'curse_injure' };

export const suitIcon = (r, suit, x, y, s) => drawIcon(r, SUITS[suit].icon, x, y, s);

export function cardBack(r, b, home) { const col = home ? UI.main : '#416f9f'; keep(r, `back ${col}`, b, 3, (q, c) => paintBack(q, c, col), sizeOf(b)); }
function paintBack(r, b, col) {
  const { ctx } = r, { x, y, w, h } = b;
  cutPath(ctx, x + 1.2, y + 1.7, w, h, 3); ctx.fillStyle = UI.shadow; ctx.fill();
  cutPath(ctx, x, y, w, h, 3); ctx.fillStyle = WHITE; ctx.fill(); ctx.strokeStyle = COAL; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.save(); cutPath(ctx, x + 1.8, y + 1.8, w - 3.6, h - 3.6, 3); ctx.clip(); ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
  halftone(ctx, x, y + h * 0.3, w, h * 0.7, mixed(col, '#ffffff', 0.25), { step: 4, max: 1.4 }); ctx.restore();
  football(r, x + w / 2, y + h / 2, Math.min(w, h) * 0.2, 0.4);
}

// Number and suit in the corner like a playing card, what it does in the middle, its name below. Two pictures that are kept (kept.js): the blank card,
// one for all of them in each state (chosen, pale, gold), and what is printed on it, the same in every state. So choosing a card or making forty of them
// pale paints nothing new. Live over it: the suit when the next card covers its corner, the eye, the cross. `seen` = how much of its width is free.
export function drawCard(r, c, b, { on = false, lit = false, known = false, off = false, dead = false, as = null, name = null, star = false, num = false, seen = b.w, mark = null } = {}) {
  const { ctx } = r, { x, y, w, h } = b, k = w / 44, black = isCurse(c), gold = !!(c.rare || star), man = !num && c.man ? c.man : null, apart = !black && seen < w - 2.5 * k;
  const key = `card ${as ?? c.type} ${!!as} ${c.suit} ${c.n} ${gold} ${num} ${apart} ${man ? whoIs(man) : ''}`, size = sizeOf(b);
  moved(ctx, b, name ? feel(name, { hot: lit || on }) : { up: 0, down: 0 }, () => {
    ctx.save();
    if (dead) ctx.globalAlpha *= 0.55;
    keep(r, `blank ${on} ${off} ${gold} ${black}`, b, 4, (q, a) => panel(q, a.x, a.y, a.w, a.h, { tone: black ? (off ? '#77727e' : '#2c2831') : off ? UI.off : WHITE, edge: on ? UI.main : COAL, cut: 4, shadow: on ? 3.2 : 1.8, drop: on ? UI.main : gold ? GOLD : UI.shadow, line: on ? 1.8 : 0.9 }), size);
    ctx.save(); if (off) ctx.globalAlpha *= 0.5;
    keep(r, key, b, 1, (q, a) => paintCard(q, c, a, { as, gold, num, man, apart }), size);
    if (apart) suitIcon(r, c.suit, x + seen - 13 * k, y + 2.4 * k, 12.5 * k);
    if (known) { r.circle(x + 7 * k, y + h * 0.68, 5.6 * k, WHITE); drawIcon(r, 'hawk_eye', x + 2 * k, y + h * 0.68 - 5 * k, 10 * k); } // the other side has seen it
    ctx.restore();
    if (mark) badge(r, x + Math.min(w, seen) - 8.5 * k, y + h * 0.66, 6.4 * k, mark);
    ctx.restore();
    if (dead) { ctx.strokeStyle = UI.main; ctx.lineWidth = 2.6 * k + 0.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + w * 0.2, y + h * 0.24); ctx.lineTo(x + w * 0.8, y + h * 0.76); ctx.moveTo(x + w * 0.8, y + h * 0.24); ctx.lineTo(x + w * 0.2, y + h * 0.76); ctx.stroke(); }
  }, { lift: 5, grow: 0.02 });
}
// On a card in the hand: played now it would be in vain ('bad'), or it is worth more than usual ('good')
export function badge(r, x, y, s, mark) {
  const { ctx } = r, q = s * 0.48; r.circle(x, y, s + 1, WHITE); r.circle(x, y, s, mark === 'bad' ? COAL : '#2c8f3c');
  ctx.strokeStyle = WHITE; ctx.lineWidth = s * 0.34; ctx.lineCap = 'round'; ctx.beginPath(); if (mark === 'bad') { ctx.moveTo(x - q, y - q); ctx.lineTo(x + q, y + q); ctx.moveTo(x + q, y - q); ctx.lineTo(x - q, y + q); } else { ctx.moveTo(x - q, y + q * 0.5); ctx.lineTo(x, y - q * 0.7); ctx.lineTo(x + q, y + q * 0.5); } ctx.stroke();
}
// A curse: black, no number, no suit
function paintCurse(r, c, { x, y, w, h }) {
  const k = w / 44, s = 29 * k; drawIcon(r, ART[c.type], x + w / 2 - s / 2, y + h * 0.42 - s / 2, s);
  r.text(TYPES[c.type].name, x + w / 2 - 0.6, y + h * 0.8, { c: WHITE, bold: true, size: Math.max(6, 8 * k), align: 'center', max: w - 5 });
}
// Everything it shows must be in `key` above.
function paintCard(r, c, { x, y, w, h }, { as, gold, num, man, apart }) {
  if (isCurse(c)) { paintCurse(r, c, { x, y, w, h }); return; }
  const { ctx } = r, T = TYPES[as ?? c.type], su = SUITS[c.suit], tone = KIND[T.kind], k = w / 44;
  ctx.save(); cutPath(ctx, x + 0.9, y + 0.9, w - 1.8, h - 1.8, 4); ctx.clip(); ctx.fillStyle = mixed(su.color, '#ffffff', 0.86); ctx.fillRect(x, y, w, h * 0.3); ctx.fillStyle = num ? '#8d8b84' : tone; ctx.fillRect(x, y + h * 0.78, w, h); ctx.restore();
  if (gold) { cutPath(ctx, x + 1.6, y + 1.6, w - 3.2, h - 3.2, 4); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5 + k * 0.6; ctx.stroke(); }
  if (!num) r.text(c.n, x + 5.4 * k, y + h * 0.045, { c: su.color, bold: true, size: 11 * k });
  if (!apart) suitIcon(r, c.suit, x + w - 15.5 * k, y + 2.4 * k, 12.5 * k);
  const s = 25 * k, X = x + w / 2, Y = y + h * 0.54;
  if (num) r.text(c.n, X, y + h * 0.3, { c: su.color, bold: true, size: 25 * k, align: 'center' });
  else if (man) { const q = 24 * k; mug(r, man, X - q / 2, Y - q / 2, q, man.side === 1); ctx.strokeStyle = tone; ctx.lineWidth = 1.2; ctx.strokeRect(X - q / 2, Y - q / 2, q, q); }
  else if (ART[c.type] && !as) drawIcon(r, ART[c.type], X - s / 2, Y - s / 2, s);
  else { ctx.fillStyle = tone; ctx.beginPath(); ctx.arc(X, Y, s * 0.47, 0, 7); ctx.fill(); kindGlyph(r, T.glyph, X - s * 0.35, Y - s * 0.35, s * 0.7); }
  r.text(T.name, X - 0.6, y + h * 0.8, { c: WHITE, bold: true, size: Math.max(6, 8 * k), align: 'center', max: w - 5 });
}
export function turning(r, k, b, back, front) {
  const { ctx } = r, s = Math.abs(Math.cos(Math.PI * Math.max(0, Math.min(1, k)))), cx = b.x + b.w / 2;
  ctx.save(); ctx.translate(cx, 0); ctx.scale(Math.max(0.02, s), 1); ctx.translate(-cx, 0); (k < 0.5 ? back : front)(); ctx.restore();
}

export function heart(ctx, x, y, s, color, rim = COAL) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.95); ctx.bezierCurveTo(x - s * 1.3, y + s * 0.1, x - s * 0.75, y - s * 0.85, x, y - s * 0.2); ctx.bezierCurveTo(x + s * 0.75, y - s * 0.85, x + s * 1.3, y + s * 0.1, x, y + s * 0.95);
  ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = rim; ctx.lineWidth = 0.9; ctx.stroke();
}
export const kitOf = (m) => (m.side === 1 ? (m.pos === 'GK' ? '#9cf07a' : OPP) : m.pos === 'GK' ? keeperKit() : homeKit());
export const whoIs = (m) => `${lookOf(m.p).key} ${kitId(kitOf(m))} ${m.side}`; // what his picture depends on
// His face on the colour of his side. New faces come one after the other, as there is time; until then his place shows the colour.
export function mug(r, m, x, y, s, flip = false) {
  const look = lookOf(m.p), kit = kitOf(m), paint = (q, b, o) => { q.rect(b.x, b.y, b.w, b.h, m.side === 1 ? '#d5e2f1' : UI.blush); face(q, look, kit, b.x, b.y, b.w, b.h, { s: b.w / 120, flip, ...o }); };
  if (s > 60) paint(r, { x, y, w: s, h: s }); else keep(r, `mug ${whoIs(m)} ${flip}`, { x, y, w: s, h: s }, 0, (q, b) => paint(q, b, q.ctx.canvas.base ? { kept: true } : { soon: true }));
}
