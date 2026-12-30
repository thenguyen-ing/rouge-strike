// One icon per type of skill, so that you see what a skill does before you read its name: flat white signs in a 48x48 box, made to
// be read at 10 units. The drawing of the single skill (icon_art.js) stays its portrait, where there is room for it.
import { stamp, baseW } from './manga.js';
import { W } from './renderer.js';
import { SKILL_KINDS } from '../data/skill_kinds.js';
import { UI, WHITE, mixed } from './theme.js';

const GLYPH = {
  // the ball in the middle of a target
  shoot: (k) => { k.ring(24, 24, 15); k.line('M24 2 V11 M24 37 V46 M2 24 H11 M37 24 H46', 5); k.ball(24, 24, 7.5); },
  // a ball that comes down out of the air
  high: (k) => { k.line('M5 40 Q12 6 33 14', 4.6, [6, 5]); k.ball(35, 18, 8.5); k.line('M35 31 V42 M29 37 L35 43 L41 37', 4.6); },
  // a ball that skims the grass
  low: (k) => { k.ball(33, 27, 9.5); k.line('M4 20 H19 M9 28 H18 M4 36 H21', 4.6); k.line('M3 43 H45', 4); },
  // from here to there
  pass: (k) => { k.ball(10, 34, 7.5); k.line('M20 29 L40 15', 6); k.fill('M45 10 L41.5 25.5 L30.5 11.5Z'); },
  // two men, there and back
  wall: (k) => { k.man(9, 33, 1); k.man(24, 8, 1); k.line('M12 22 L17 16', 4.6); k.line('M30 17 L38 32', 5.4); k.fill('M43 43 L30.5 34.5 L43.5 28.5Z'); },
  // a man who runs with the ball at his feet
  dribble: (k) => { k.dot(27, 7.5, 5.8); k.line('M25 15 L20 28', 8.5); k.line('M24 17 L34 23 M21 17 L11 22', 4.4); k.line('M20 28 L29 34 L26 44 M19 28 L14 37 L4 38', 5.2); k.ball(40, 39, 6); },
  // the sliding leg takes the ball
  tackle: (k) => { k.dot(11, 13, 5.8); k.line('M13 21 L21 33', 8.5); k.line('M21 34 L40 36 M21 33 L31 25 L36 30', 5.4); k.line('M12 23 L5 34', 4.4); k.ball(41, 22, 6); k.line('M4 44 H42', 3.6); },
  // a wall of shields
  block: (k) => { k.fill('M24 3 L43 9 V24 Q42 38 24 46 Q6 38 5 24 V9Z'); k.cut('M24 10 V39 M11 20 H37 M14 30 H34', 3.6); },
  // the line of a pass, broken off
  intercept: (k) => { k.ball(7, 24, 5.6); k.line('M16 24 H27', 5, [5.5, 4.5]); k.line('M31 5 V43', 7); k.line('M31 24 L43 36', 0.1); k.fill('M35 14 L46 24 L35 34Z'); },
  // up to the ball with the head
  air: (k) => { k.ball(35, 9, 7); k.dot(22, 17, 5.8); k.line('M21 25 L19 35', 8.5); k.line('M22 25 L33 21 M19 25 L9 21', 4.4); k.line('M19 35 L26 44 M18 35 L11 43', 5); },
  // the glove
  save: (k) => { k.fill('M13 33 Q5 27 4 19 Q5 14 9 17 L14 22 V8 Q17 4 20 8 V18 L21.5 5 Q25 1.5 28 5 V18 L31 7 Q35 4.5 36.5 9 L35 22 L39 16 Q43 14 43.5 19 Q41 28 35 33Z'); k.fill('M13 36.5 H35 V45 H13Z'); },
  // the fist that comes out
  rush: (k) => { k.fill('M20 13 Q21 9 25 10 L39 11 Q45 12 45 18 V28 Q45 36 37 36 H26 Q19 36 19 29Z'); k.cut('M28 11 V21 M35.5 11.5 V21 M20 23.5 H33', 2.8); k.line('M3 15 H13 M6 24 H14 M3 33 H13', 4.8); },
};

function pen(ctx) {
  const path = (d) => new Path2D(d);
  ctx.lineCap = ctx.lineJoin = 'round';
  const k = {
    fill(d) { ctx.fillStyle = WHITE; ctx.fill(path(d)); },
    line(d, w, dash = null) { ctx.save(); if (dash) { ctx.setLineDash(dash); ctx.lineCap = 'butt'; } ctx.strokeStyle = WHITE; ctx.lineWidth = w; ctx.stroke(path(d)); ctx.restore(); },
    cut(d, w) { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.lineCap = 'butt'; ctx.strokeStyle = '#000'; ctx.lineWidth = w; ctx.stroke(path(d)); ctx.restore(); }, // a gap in the sign
    dot(x, y, r) { ctx.fillStyle = WHITE; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); },
    ring(x, y, r) { ctx.strokeStyle = WHITE; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); },
    ball(x, y, r) { k.dot(x, y, r); if (r < 7) return; ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; ctx.lineTo(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42); } ctx.fill(); ctx.restore(); },
    man(x, y, s) { k.dot(x, y - 5 * s, 4.6 * s); ctx.beginPath(); ctx.moveTo(x - 7 * s, y + 9 * s); ctx.quadraticCurveTo(x - 6 * s, y, x, y); ctx.quadraticCurveTo(x + 6 * s, y, x + 7 * s, y + 9 * s); ctx.fill(); },
  };
  return k;
}

export const hasKind = (kind) => Object.hasOwn(GLYPH, kind);

const SIZES = [24, 48, 96, 192]; // real pixels that are kept
// the bare sign, white
export function kindGlyph(r, kind, x, y, size, alpha = 1) {
  const { ctx } = r, t = ctx.getTransform(), need = Math.hypot(t.a, t.b) * size, px = SIZES.find((v) => v >= need * 0.9) ?? SIZES.at(-1);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y); ctx.scale(size / 48, size / 48);
  stamp(ctx, `kind ${kind}`, 0, 0, 48, 48, ((px / 48) * W) / baseW(ctx), (c) => GLYPH[kind](pen(c)));
  ctx.restore();
}

// The badge of a kind: six corners in its colour. `rim` = the colour of the rank around it.
export function kindBadge(r, kind, x, y, size, { rim = WHITE, off = false } = {}) {
  const { ctx } = r, color = off ? '#3a4766' : SKILL_KINDS[kind].color, c = size * 0.24;
  const hexa = (g) => { ctx.beginPath(); ctx.moveTo(x + c - g, y - g); ctx.lineTo(x + size - c + g, y - g); ctx.lineTo(x + size + g, y + c - g); ctx.lineTo(x + size + g, y + size - c + g); ctx.lineTo(x + size - c + g, y + size + g); ctx.lineTo(x + c - g, y + size + g); ctx.lineTo(x - g, y + size - c + g); ctx.lineTo(x - g, y + c - g); ctx.closePath(); };
  const w = Math.max(0.7, size * 0.07);
  hexa(0); ctx.fillStyle = '#050914'; ctx.fill();
  hexa(-w * 0.4); ctx.fillStyle = rim; ctx.fill();
  hexa(-w * 1.5);
  const g = ctx.createLinearGradient(0, y, 0, y + size);
  g.addColorStop(0, mixed(color, '#ffffff', 0.16)); g.addColorStop(1, mixed(color, UI.night[1], 0.42));
  ctx.fillStyle = g; ctx.fill();
  kindGlyph(r, kind, x + size * 0.17, y + size * 0.17, size * 0.66, off ? 0.45 : 1);
}
