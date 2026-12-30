// Icons on screen: the tiles they sit in, rows of owned relics. The drawings are in icon_art.js.
import { stamp, baseW } from './manga.js';
import { W } from './renderer.js';
import { tip, skillTip } from './tips.js';
import { editionFrame } from './common.js';
import { C, UI, FAINT, LINE, SLAB, mixed } from './theme.js';
import { cutPath, shade } from './chrome.js';
import { kindBadge } from './kind_icons.js';
import { kindOf } from '../data/skill_kinds.js';
import { hasArt, paintIcon } from './icon_art.js';
import { SKILLS, SKILL_SLOTS, RANKS, skillOf } from '../data/skills.js';
import { RELICS } from '../data/relics.js';
import { PERKS } from '../data/perks.js';
import { CURSES } from '../data/curses.js';

export const hasIcon = hasArt;

const SIZES = [16, 32, 64, 128, 256]; // real pixels that are kept
// raw icon (size x size)
export function drawIcon(r, name, x, y, size = 24) {
  if (!hasArt(name)) return;
  const { ctx } = r, t = ctx.getTransform(), need = Math.hypot(t.a, t.b) * size, px = SIZES.find((v) => v >= need * 0.9) ?? SIZES.at(-1);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 48, size / 48);
  if (ctx.canvas.base) paintIcon(ctx, name, px); // part of a picture that is kept as a whole
  else stamp(ctx, `icon ${name}`, 0, 0, 48, 48, ((px / 48) * W) / baseW(ctx), (c) => paintIcon(c, name, px));
  ctx.restore();
}

export const KIND_STYLE = {
  player: { color: '#ffd24a', label: 'PLAYER' },
  skill: { color: '#6ad0ff', label: 'SKILL' },
  relic: { color: '#ff9a3a', label: 'RELIC' },
  coach: { color: '#7aff8a', label: 'COACH' },
  perk: { color: '#d28aff', label: 'PERK' },
  curse: { color: '#ff5a5a', label: 'CURSE' },
};

// tile: a small dark case with the icon, its rim in the colour of its kind. Hovering it explains it (`tip: false` where the text is
// already next to it). A skill shows what it is for instead: the badge of its type, rimmed in the colour of its rank.
// `art`: the drawing of this very skill, with the badge in its corner, where there is room for a portrait.
export function iconTile(r, name, x, y, size, color = '#6ad0ff', { dim = false, tip: help = true, art = false } = {}) {
  if (help) tip(r, name, x, y, size, size);
  const { ctx } = r, s = SKILLS[name];
  ctx.save();
  ctx.globalAlpha *= dim ? 0.45 : 1;
  if (s && !art) {
    kindBadge(r, kindOf(s), x, y, size, { rim: RANKS[s.rank].color });
    if (size >= 14) rankChip(r, s.rank, x + size + size * 0.08, y + size - Math.max(6, size * 0.3), Math.max(6, size * 0.3));
    if (s.signature) star(ctx, x + size * 0.1, y + size * 0.1, Math.max(2, size * 0.13));
    ctx.restore();
    return;
  }
  const rim = s ? RANKS[s.rank].color : color, q = size * 0.18, lw = Math.max(0.7, size * 0.045);
  cutPath(ctx, x, y + size * 0.05, size, size, q); ctx.fillStyle = UI.shadow; ctx.fill();
  cutPath(ctx, x, y, size, size, q); ctx.fillStyle = shade(ctx, y, size, [mixed(rim, '#0d1530', 0.68), '#0a1022']); ctx.fill();
  cutPath(ctx, x + lw / 2, y + lw / 2, size - lw, size - lw, q); ctx.strokeStyle = rim; ctx.lineWidth = lw; ctx.stroke();
  const pad = size / 11;
  drawIcon(r, name, x + pad, y + pad, size - pad * 2);
  if (s) {
    kindBadge(r, kindOf(s), x - size * 0.08, y - size * 0.08, size * 0.4, { rim });
    rankChip(r, s.rank, x + size, y + size - size * 0.26, size * 0.26);
  }
  ctx.restore();
}

// a small gold star: a signature, a step of rarity
export function star(ctx, x, y, rad, color = '#ffd24a') {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? rad * 0.45 : rad; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath();
  ctx.strokeStyle = '#050914'; ctx.lineWidth = rad * 0.55; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.fillStyle = color; ctx.fill();
}

// The rank of a skill (C to UR): a small label in the colour of the rank; `x` is its right edge.
export function rankChip(r, rank, x, y, h = 7) {
  const w = h * (0.66 + 0.36 * rank.length);
  cutPath(r.ctx, x - w - 0.5, y - 0.5, w + 1, h + 1, h * 0.25); r.ctx.fillStyle = '#050914'; r.ctx.fill();
  cutPath(r.ctx, x - w, y, w, h, h * 0.25); r.ctx.fillStyle = RANKS[rank].color; r.ctx.fill();
  r.text(rank, x - w / 2, y + h / 2 - h * 0.47, { c: '#101613', size: Math.max(6, h * 0.82), bold: true, align: 'center', max: w - 1 });
  return w;
}

// Row(s) of relic / perk / curse tiles.
export function ownedTiles(r, run, x, y, { size = 18, gap = 2, perRow = 6, max = 99 } = {}) {
  const list = [
    ...run.relics.map((id) => ({ id, kind: 'relic', o: RELICS[id] })),
    ...run.perks.map((id) => ({ id, kind: 'perk', o: PERKS[id] })),
    ...run.curses.map((id) => ({ id, kind: 'curse', o: CURSES[id] })),
  ];
  list.slice(0, max).forEach((e, i) => {
    const tx = x + (i % perRow) * (size + gap), ty = y + Math.floor(i / perRow) * (size + gap);
    iconTile(r, e.id, tx, ty, size, KIND_STYLE[e.kind].color);
  });
  if (list.length <= max) return;
  const tx = x + (max % perRow) * (size + gap), ty = y + Math.floor(max / perRow) * (size + gap);
  r.text(`+${list.length - max}`, tx, ty + 5, { c: C.dim });
  tip(r, { name: `${list.length - max} more`, desc: list.slice(max).map((e) => e.o.name).join(', ') }, tx, ty, size, size);
}

// The four skill slots of a player, the empty ones too: icons in a row, or two by two with names (`names` = width).
export function skillSlots(r, p, x, y, { size = 13, step = size + 3, names = 0, rowH = size + 1 } = {}) {
  for (let i = 0; i < Math.max(SKILL_SLOTS, p.skills.length); i++) {
    const id = p.skills[i], sx = names ? x + (i % 2) * names : x + i * step, sy = names ? y + Math.floor(i / 2) * rowH : y;
    if (!id) {
      cutPath(r.ctx, sx, sy, size, size, size * 0.22); r.ctx.fillStyle = SLAB; r.ctx.fill(); r.ctx.strokeStyle = LINE; r.ctx.lineWidth = 0.6; r.ctx.stroke();
      if (names) r.text('Free slot', sx + size + 3, sy + size / 2 - 4.5, { c: FAINT, size: 8 });
      continue;
    }
    const s = skillOf(p, id);
    iconTile(r, id, sx, sy, size, s.color, { tip: false });
    if (p.freeSkills?.includes(id)) editionFrame(r, sx, sy, size, size, p.edition, { size: 1 }); // came with the edition
    if (names) r.text(s.name, sx + size + 3, sy + size / 2 - 4.5, { c: s.plus ? C.green : C.text, bold: !!s.signature, size: 8, max: names - size - 6 });
    tip(r, skillTip(p, id), sx, sy, names ? names - 3 : size, size);
  }
}

