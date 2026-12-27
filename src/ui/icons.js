// Icons on screen: the tiles they sit in, rows of owned relics. The drawings are in icon_art.js.
import { stamp } from './manga.js';
import { W } from './renderer.js';
import { tip, skillTip } from './tips.js';
import { editionFrame } from './common.js';
import { C, FAINT, LINE } from './theme.js';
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
  stamp(ctx, `icon ${name}`, 0, 0, 48, 48, ((px / 48) * W) / ctx.canvas.width, (c) => paintIcon(c, name, px));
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

// tile: ink square with the icon and an edge in the colour of its kind. Hovering it explains it (`tip: false`
// where the text is already next to it).
export function iconTile(r, name, x, y, size, color = '#6ad0ff', { dim = false, tip: help = true } = {}) {
  if (help) tip(r, name, x, y, size, size);
  const ctx = r.ctx;
  ctx.save();
  const a = ctx.globalAlpha * (dim ? 0.45 : 1);
  ctx.globalAlpha = a;
  r.rect(x, y, size, size, '#101613');
  r.rect(x, y + size - Math.max(1, size / 12), size, Math.max(1, size / 12), color);
  const pad = size / 16;
  drawIcon(r, name, x + pad, y + pad * 0.6, size - pad * 2);
  const s = SKILLS[name];
  if (s) { const h = Math.max(6, size * 0.27); rankChip(r, s.rank, x + size, y + size - h, h); }
  ctx.restore();
}

// The rank of a skill (C to UR): a small label in the colour of the rank; `x` is its right edge.
export function rankChip(r, rank, x, y, h = 7) {
  const w = h * (0.66 + 0.36 * rank.length);
  r.rect(x - w, y, w, h, RANKS[rank].color);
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
  r.text(`+${list.length - max}`, tx, ty + 5, { c: '#56605a' });
  tip(r, { name: `${list.length - max} more`, desc: list.slice(max).map((e) => e.o.name).join(', ') }, tx, ty, size, size);
}

// The four skill slots of a player, the empty ones too: icons in a row, or two by two with names (`names` = width).
export function skillSlots(r, p, x, y, { size = 13, step = size + 3, names = 0, rowH = size + 1 } = {}) {
  for (let i = 0; i < Math.max(SKILL_SLOTS, p.skills.length); i++) {
    const id = p.skills[i], sx = names ? x + (i % 2) * names : x + i * step, sy = names ? y + Math.floor(i / 2) * rowH : y;
    if (!id) {
      r.outline(sx, sy, size, size, LINE);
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

