// DEMO of the card mode: how a card looks. One colour per family, the side that counts now large, the other one small in the corner.
import { C, D, COAL, WHITE, UI, FAINT, mixed } from '../../../src/ui/theme.js';
import { cutPath, panel, halftone } from '../../../src/ui/chrome.js';
import { kindGlyph } from '../../../src/ui/kind_icons.js';
import { rankChip, drawIcon } from '../../../src/ui/icons.js';
import { stamp } from '../../../src/ui/manga.js';
import { football } from '../../../src/ui/common.js';
import { feel, moved } from '../../../src/ui/motion.js';
import { faceOf, bonusOf, isSkill, canPay, keeperFace } from './rules.js';

export const FAMILY = { S: { name: 'Speed', color: '#1d8f78' }, P: { name: 'Power', color: '#cf5a1c' }, T: { name: 'Technique', color: '#6a45b0' } };
export const HANDS = { cat: 'Catch', pun: 'Punch' }, KEEPER = '#a87508';
export const NAME = { a: { S: 'Dribble', P: 'Shoot', T: 'Pass' }, d: { S: 'Tackle', P: 'Block', T: 'Intercept' } };
const GLYPH = { a: { S: 'dribble', P: 'shoot', T: 'pass' }, d: { S: 'tackle', P: 'block', T: 'intercept' } };
export const wordOf = (c, side) => (c.hand ? HANDS[c.hand] : side === 'a' && c.wall ? '1-2' : NAME[side][c.fam]);
export const glyphOf = (c, side) => (c.hand ? (c.hand === 'cat' ? 'save' : 'rush') : side === 'a' && c.wall ? 'wall' : GLYPH[side][c.fam]);
export const toneOf = (c) => (c.hand ? KEEPER : FAMILY[c.fam].color);

// What a skill card does beyond its number, in a few words.
export function keyword(c, side) {
  if (!isSkill(c, side)) return '';
  if (side === 'd') return 'Counter';
  if (c.fam === 'S') return 'Next card +4';
  if (c.curve) return `Blockers -${c.curve}`;
  if (c.wobble) return `Keeper -${c.wobble}`;
  if (c.setup) return `His shot +${c.setup}`;
  return '';
}

export function cardBack(r, x, y, w, h, home) {
  const { ctx } = r, col = home ? UI.main : '#416f9f';
  cutPath(ctx, x + 1.4, y + 2, w, h, 4); ctx.fillStyle = UI.shadow; ctx.fill();
  cutPath(ctx, x, y, w, h, 4); ctx.fillStyle = WHITE; ctx.fill(); ctx.strokeStyle = COAL; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.save(); cutPath(ctx, x + 2, y + 2, w - 4, h - 4, 3); ctx.clip(); ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
  halftone(ctx, x, y + h * 0.3, w, h * 0.7, mixed(col, '#ffffff', 0.25), { step: 4, max: 1.4 });
  ctx.restore();
  football(r, x + w / 2, y + h / 2, Math.min(w, h) * 0.2, 0.4);
}

// `p` = whose card (for the total), `side` = 'a' | 'd', `plus` = more Power from the situation, `off` = cannot be used now, `counts` = the number to show instead, `spent` = has done its work
export function drawCard(r, c, p, side, b, { lit = false, on = false, off = false, spent = false, plus = 0, name = null, bare = false, counts = null } = {}) {
  const { ctx } = r, { x, y, w, h } = b, tone = toneOf(c), skill = c.hand ? !!c.guts : isSkill(c, side), poor = skill && !canPay(p, c);
  const base = c.hand ? keeperFace(p, c) : faceOf(p, c, side), bonus = (c.hand ? p.b[c.hand] : bonusOf(p, c, side)) + plus, k = w / 47;
  const f = name ? feel(name, { hot: lit || on }) : { up: 0, down: 0 };
  moved(ctx, b, f, () => {
    ctx.save();
    if (spent) ctx.globalAlpha *= 0.45;
    panel(r, x, y, w, h, { tone: off ? UI.off : WHITE, edge: on ? UI.main : COAL, cut: 4, shadow: on ? 3.4 : 2, drop: on ? UI.main : UI.shadow, line: on ? 1.8 : 0.9 });
    ctx.save(); cutPath(ctx, x + 0.9, y + 0.9, w - 1.8, h - 1.8, 4); ctx.clip();
    ctx.fillStyle = off ? '#b9b6ad' : tone; ctx.fillRect(x, y, w, h * 0.235);
    if (skill && !off) { ctx.fillStyle = mixed(tone, '#ffffff', 0.86); ctx.fillRect(x, y + h * 0.235, w, h); }
    ctx.restore();
    r.text(skill ? c.name : wordOf(c, side), x + w / 2 + 0.6, y + h * 0.04, { c: WHITE, size: 7.6 * k, bold: true, align: 'center', max: w - 5 });
    // the sign and the total
    if (skill) stamp(ctx, `demo ${c.id}`, x + 2.5 * k, y + h * 0.28, 19 * k, 19 * k, 4, (q) => { const s = 19 * k; q.fillStyle = mixed(tone, '#ffffff', 0.62); q.fillRect(x + 2.5 * k, y + h * 0.28, s, s); drawIcon(r.on(q), c.id, x + 2.5 * k + 1, y + h * 0.28 + 1, s - 2); });
    else { ctx.fillStyle = off ? '#b9b6ad' : tone; ctx.beginPath(); ctx.arc(x + 12 * k, y + h * 0.43, 8.6 * k, 0, 7); ctx.fill(); kindGlyph(r, glyphOf(c, side), x + 5.8 * k, y + h * 0.43 - 6.2 * k, 12.4 * k); }
    r.text(counts ?? (bare ? base : base + bonus), x + w * 0.745, y + h * 0.245, { c: off ? FAINT : poor ? C.red : COAL, size: 17.5 * k, bold: true, align: 'center' });
    if (!bare && k > 0.75) r.text(`${base} ${bonus < 0 ? '-' : '+'} ${Math.abs(bonus)}`, x + w * 0.745, y + h * 0.545, { c: off ? FAINT : C.dim, size: 6.4 * k, align: 'center' });
    if (skill) {
      const say = poor ? 'No Guts' : c.reads ? `Read -${c.reads}` : keyword(c, side);
      if (say) r.text(say, x + w / 2, y + h * 0.665, { c: poor || c.reads ? C.red : C.text, size: 6 * k, bold: true, align: 'center', max: w - 5 });
      r.text(`${c.guts}`, x + 4 * k, y + h * 0.82, { c: poor ? C.red : C.green, size: 6.6 * k, bold: true }); r.text('Guts', x + 13 * k, y + h * 0.825, { c: C.dim, size: 6 * k });
      rankChip(r, c.rank, x + w - 6.5 * k, y + h * 0.82, 7 * k);
    } else if (!c.hand) { // the other side of the card
      const o = side === 'a' ? 'd' : 'a';
      ctx.globalAlpha *= 0.75;
      ctx.fillStyle = off ? '#b9b6ad' : tone; ctx.beginPath(); ctx.arc(x + 7.5 * k, y + h * 0.86, 4.2 * k, 0, 7); ctx.fill(); kindGlyph(r, glyphOf(c, o), x + 4.4 * k, y + h * 0.86 - 3.1 * k, 6.2 * k);
      r.text(`${wordOf(c, o)} ${c[o]}`, x + 13.6 * k, y + h * 0.805, { c: C.dim, size: 6 * k, max: w - 17 * k });
    }
    ctx.restore();
    if (on) { const X = x + w - 4, Y = y + 1.5; ctx.fillStyle = COAL; ctx.beginPath(); ctx.arc(X, Y, 5, 0, 7); ctx.fill(); ctx.strokeStyle = D.gold; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X - 2.2, Y); ctx.lineTo(X - 0.5, Y + 1.9); ctx.lineTo(X + 2.5, Y - 2); ctx.stroke(); }
  }, { lift: 3, grow: 0.015 });
}

// A card that turns over around its long axis; `k` 0..1
export function turning(r, k, b, back, front) {
  const { ctx } = r, s = Math.abs(Math.cos(Math.PI * Math.max(0, Math.min(1, k)))), cx = b.x + b.w / 2;
  ctx.save(); ctx.translate(cx, 0); ctx.scale(Math.max(0.02, s), 1); ctx.translate(-cx, 0);
  (k < 0.5 ? back : front)();
  ctx.restore();
}
