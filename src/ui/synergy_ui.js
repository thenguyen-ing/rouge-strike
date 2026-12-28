// Drawing of tag synergies (see engine/synergy.js).
import { synergies } from '../engine/synergy.js';
import { TAGS } from '../data/tags.js';
import { C, LINE, inkOf } from './theme.js';
import { iconTile } from './icons.js';
import { tip } from './tips.js';

// One line per tag: icon, name, count pips and (when wide enough) the active / next bonus.
export function synergyRows(r, run, x, y, { rowH = 11, wide = false, short = false } = {}) {
  synergies(run).forEach(({ tag, count, tier, next }, i) => {
    const yy = y + i * rowH;
    const on = !!tier;
    r.ctx.save();
    if (!on) r.ctx.globalAlpha = count ? 0.7 : 0.4;
    iconTile(r, tag.id, x, yy - 1, 10, tag.color);
    r.text(tag.name, x + 13, yy, { c: on ? C.text : C.dim, bold: on });
    for (let k = 0; k < 4; k++) {
      const px = x + 58 + k * 8;
      r.rect(px, yy + 2, 6, k === 1 || k === 3 ? 6 : 4, k < count ? inkOf(tag.color) : LINE); // tiers sit on the tall pips
    }
    r.ctx.restore();
    tip(r, tag.id, x, yy - 1.5, 90, 11);
    if (count > 4) r.text(`${count}`, x + 92, yy, { c: C.dim });
    if (short && on) r.text(tier.desc, x + 102, yy, { c: C.dim, size: 7, max: 60 });
    if (wide) r.text(on ? tier.desc : `${next.need - count} more: ${next.desc}`, x + 102, yy, { c: on ? C.text : C.dim, size: 7.5, max: 480 - x - 108 });
  });
}

// All five in a row for narrow places: the icon over its pips, bright when its bonus is on.
export function synergyDots(r, run, x, y, w) {
  const list = synergies(run), step = w / list.length;
  list.forEach(({ tag, count, tier }, i) => {
    const X = x + i * step, cx = X + step / 2;
    r.ctx.save();
    if (!tier) r.ctx.globalAlpha = count ? 0.65 : 0.35;
    iconTile(r, tag.id, cx - 7, y, 14, tag.color, { tip: false });
    for (let k = 0; k < 4; k++) r.rect(cx - 11 + k * 5.7, y + 17, 4.6, 3, k < count ? inkOf(tag.color) : LINE);
    r.ctx.restore();
    tip(r, tag.id, X, y, step, 22);
  });
}

// Right-aligned tag names (or just icons when there is little room).
export function tagChips(r, tags, right, y, { icons = false } = {}) {
  let x = right;
  for (const id of [...(tags || [])].reverse()) {
    const t = TAGS[id];
    if (icons) { x -= 11; iconTile(r, id, x, y - 1, 10, t.color); continue; }
    const w = r.text(t.name, x, y + 1, { c: C.dim, size: 7, align: 'right' });
    iconTile(r, id, x - w - 11, y, 9, t.color);
    tip(r, id, x - w - 11, y, w + 11, 9);
    x -= w + 16;
  }
}
