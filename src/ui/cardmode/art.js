// Card mode: how a card and a general look.
import { COAL, WHITE, UI, mixed, OPP } from '../theme.js';
import { cutPath, panel, halftone } from '../chrome.js';
import { kindGlyph } from '../kind_icons.js';
import { drawIcon } from '../icons.js';
import { stamp } from '../manga.js';
import { face, football } from '../common.js';
import { lookOf } from '../look.js';
import { homeKit, keeperKit } from '../kits.js';
import { feel, moved } from '../motion.js';
import { SUITS, TYPES } from '../../data/cardmode.js';

export const KIND = { attack: '#c9402c', defence: '#2f6596', tactic: '#8a6a12' };
const GOLD = '#e0a21c';
const ART = { coach: 'tactician', fast: 'sports_drink', restrict: 'heavy_legs', foresee: 'glass_ball', exhaust: 'short_breath' };

export function suitIcon(r, suit, x, y, s) { stamp(r.ctx, `suit ${suit}`, x, y, s, s, 6, (q) => drawIcon(r.on(q), SUITS[suit].icon, x, y, s)); }

export function cardBack(r, b, home) {
  const { ctx } = r, { x, y, w, h } = b, col = home ? UI.main : '#416f9f';
  cutPath(ctx, x + 1.2, y + 1.7, w, h, 3); ctx.fillStyle = UI.shadow; ctx.fill();
  cutPath(ctx, x, y, w, h, 3); ctx.fillStyle = WHITE; ctx.fill(); ctx.strokeStyle = COAL; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.save(); cutPath(ctx, x + 1.8, y + 1.8, w - 3.6, h - 3.6, 3); ctx.clip(); ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
  halftone(ctx, x, y + h * 0.3, w, h * 0.7, mixed(col, '#ffffff', 0.25), { step: 4, max: 1.4 }); ctx.restore();
  football(r, x + w / 2, y + h / 2, Math.min(w, h) * 0.2, 0.4);
}

// Number and suit in the corner like a playing card, what it does in the middle, its name below.
export function drawCard(r, c, b, { on = false, lit = false, known = false, off = false, dead = false, as = null, name = null, star = false, num = false, seen = b.w } = {}) {
  const { ctx } = r, { x, y, w, h } = b, T = TYPES[as ?? c.type], su = SUITS[c.suit], tone = KIND[T.kind], k = w / 44;
  const f = name ? feel(name, { hot: lit || on }) : { up: 0, down: 0 };
  moved(ctx, b, f, () => {
    ctx.save();
    if (dead) ctx.globalAlpha *= 0.55;
    panel(r, x, y, w, h, { tone: off ? UI.off : WHITE, edge: on ? UI.main : COAL, cut: 4, shadow: on ? 3.2 : 1.8, drop: on ? UI.main : c.rare || star ? GOLD : UI.shadow, line: on ? 1.8 : 0.9 });
    if (off) ctx.globalAlpha *= 0.5;
    ctx.save(); cutPath(ctx, x + 0.9, y + 0.9, w - 1.8, h - 1.8, 4); ctx.clip(); ctx.fillStyle = mixed(su.color, '#ffffff', 0.86); ctx.fillRect(x, y, w, h * 0.3); ctx.fillStyle = num ? '#8d8b84' : tone; ctx.fillRect(x, y + h * 0.78, w, h); ctx.restore();
    if (c.rare || star) { cutPath(ctx, x + 1.6, y + 1.6, w - 3.2, h - 3.2, 4); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5 + k * 0.6; ctx.stroke(); }
    if (!num) r.text(c.n, x + 5.4 * k, y + h * 0.045, { c: su.color, bold: true, size: 11 * k });
    suitIcon(r, c.suit, x + Math.min(w - 15.5 * k, seen - 13 * k), y + 2.4 * k, 12.5 * k);
    const s = 25 * k, X = x + w / 2, Y = y + h * 0.54;
    if (num) r.text(c.n, X, y + h * 0.3, { c: su.color, bold: true, size: 25 * k, align: 'center' });
    else if (c.man) { const q = 24 * k; mug(r, c.man, X - q / 2, Y - q / 2, q, c.man.side === 1); ctx.strokeStyle = tone; ctx.lineWidth = 1.2; ctx.strokeRect(X - q / 2, Y - q / 2, q, q); }
    else if (ART[c.type] && !as) stamp(ctx, `duel ${c.type}`, X - s / 2, Y - s / 2, s, s, 4, (q) => drawIcon(r.on(q), ART[c.type], X - s / 2, Y - s / 2, s));
    else { ctx.fillStyle = tone; ctx.beginPath(); ctx.arc(X, Y, s * 0.47, 0, 7); ctx.fill(); kindGlyph(r, T.glyph, X - s * 0.35, Y - s * 0.35, s * 0.7); }
    r.text(T.name, X - 0.6, y + h * 0.8, { c: WHITE, bold: true, size: Math.max(6, 8 * k), align: 'center', max: w - 5 });
    if (known) { r.circle(x + 7 * k, y + h * 0.68, 5.6 * k, WHITE); drawIcon(r, 'hawk_eye', x + 2 * k, y + h * 0.68 - 5 * k, 10 * k); } // the other side has seen it
    ctx.restore();
    if (dead) { ctx.strokeStyle = UI.main; ctx.lineWidth = 2.6 * k + 0.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + w * 0.2, y + h * 0.24); ctx.lineTo(x + w * 0.8, y + h * 0.76); ctx.moveTo(x + w * 0.8, y + h * 0.24); ctx.lineTo(x + w * 0.2, y + h * 0.76); ctx.stroke(); }
  }, { lift: 5, grow: 0.02 });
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
export function mug(r, m, x, y, s, flip = false) { r.rect(x, y, s, s, m.side === 1 ? '#d5e2f1' : UI.blush); face(r, lookOf(m.p), kitOf(m), x, y, s, s, { s: s / 120, flip }); }
