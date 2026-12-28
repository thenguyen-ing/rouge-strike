// The cards you collect: players, skills, relics and the rest. One frame for all: the portrait on the colour of its rarity, what it is
// in the corners, the name on a dark band. Something you have not found yet keeps its place, its type and its rarity, and nothing more:
// an unknown card is never given the item itself to draw, only `veiled(item)`.
import { C, UI, CUT, WHITE, POS_COLOR, RARITY_EDGE, FAINT, mixed } from './theme.js';
import { backdrop, editionSheen, face, sprite, OVER } from './common.js';
import { cutPath, shade, chosen, chip } from './chrome.js';
import { feel, heldOn, moved, reduced } from './motion.js';
import { drawIcon, rankChip, star, KIND_STYLE } from './icons.js';
import { kindBadge } from './kind_icons.js';
import { drawFlag } from './flags.js';
import { lookOf, shadowOf } from './look.js';
import { homeKit, keeperKit } from './kits.js';
import { ovr } from '../data/tactics.js';
import { shortName } from '../data/nations.js';
import { RANKS } from '../data/skills.js';
import { SKILL_KINDS, kindOf } from '../data/skill_kinds.js';

// All an unknown card may know.
export const veiled = (o) => (o.pos ? { pos: o.pos, rarity: o.rarity } : o.rank ? { kind: kindOf(o), rank: o.rank } : {});

const GHOST_KIT = { main: '#0c1326', alt: '#0c1326', pattern: 'plain', shorts: '#0c1326', socks: '#0c1326' };
const GHOST = shadowOf('#0c1326');

// The body of a card: it rises when chosen; the rim is a gradient of its rarity.
function base(r, b, { lit, rim, name, glow = 0 }, inside) {
  const { ctx } = r, q = CUT.m;
  moved(ctx, b, feel(name ?? `c ${b.x} ${b.y}`, { hot: lit, held: lit && heldOn(b) }), () => {
    if (glow && !reduced()) { cutPath(ctx, b.x - 1.6, b.y - 1.6, b.w + 3.2, b.h + 3.2, q); ctx.save(); ctx.globalAlpha *= glow; ctx.fillStyle = rim[0]; ctx.fill(); ctx.restore(); }
    cutPath(ctx, b.x + 0.6, b.y + 2.4, b.w, b.h, q); ctx.fillStyle = UI.shadow; ctx.fill();
    cutPath(ctx, b.x, b.y, b.w, b.h, q); ctx.fillStyle = shade(ctx, b.y, b.h, UI.panel); ctx.fill();
    ctx.save(); ctx.clip();
    inside();
    ctx.restore();
    cutPath(ctx, b.x + 0.7, b.y + 0.7, b.w - 1.4, b.h - 1.4, q); ctx.strokeStyle = shade(ctx, b.y, b.h, rim); ctx.lineWidth = 1.4; ctx.stroke();
    if (lit) chosen(r, b.x - 0.8, b.y - 0.8, b.w + 1.6, b.h + 1.6, { cut: q });
  }, { lift: 1.6, grow: 0.03 });
}

// The slanted flag with his position
export function posTag(r, pos, x, y, { w = 17, h = 9, size = 7.4 } = {}) {
  const { ctx } = r;
  ctx.fillStyle = shade(ctx, y, h, [mixed(POS_COLOR[pos], '#ffffff', 0.18), POS_COLOR[pos]]);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w + h * 0.45, y); ctx.lineTo(x + w - h * 0.1, y + h); ctx.lineTo(x, y + h); ctx.fill();
  r.text(pos, x + w / 2 + 0.8, y + h / 2 - size * 0.56, { c: WHITE, size, bold: true, align: 'center', max: w });
}

export function stars(r, n, x, y, { size = 2.6, gap = 5.6, color } = {}) { for (let i = 0; i < n; i++) star(r.ctx, x + i * gap, y, size, color); }

const fresh = (r, b) => chip(r, 'New', b.x + b.w - 1, b.y + 1, { color: C.green, w: 18, h: 8.5, size: 6.8, align: 'right' });
const unknown = (r, x, y, size) => r.text('?', x, y - size * 0.55, { c: '#ffffff', size, bold: true, align: 'center' });

// `p` = a player, or veiled(player) with `found: false`
export function playerCard(r, p, b, { found = true, lit = false, isNew = false, name = null } = {}) {
  const { x, y, w, h } = b, { ctx } = r, band = h > 56 ? 11.5 : 10, ph = h - band, ed = p.edition && p.edition !== 'base' ? p.edition : null;
  base(r, b, { lit, rim: found ? RARITY_EDGE[p.rarity] : [mixed(RARITY_EDGE[p.rarity][1], '#0a1022', 0.35), mixed(RARITY_EDGE[p.rarity][1], '#0a1022', 0.6)], name, glow: found && p.rarity === 4 ? 0.3 : 0 }, () => {
    backdrop(r, x, y, w, ph, { edition: ed ?? 'base', rarity: p.rarity });
    if (ed) editionSheen(r, x, y, w, ph, ed);
    if (found) {
      face(r, lookOf(p), p.kit || (p.pos === 'GK' ? keeperKit() : homeKit()), x, y, w, ph, { s: ph / 128, cy: 0.62, cx: 0.52 });
      if (ed) editionSheen(r, x, y, w, ph, ed, { k: OVER });
    } else {
      r.rect(x, y, w, ph, 'rgba(6,10,24,0.66)');
      ctx.save(); ctx.translate(x + w / 2, y + ph * 0.7); ctx.scale(ph / 19, ph / 19);
      sprite(r, 0, 0, GHOST_KIT, { look: GHOST, noShadow: true });
      ctx.restore();
      unknown(r, x + w / 2, y + ph * 0.5, ph * 0.42);
    }
    if (found) {
      ctx.fillStyle = 'rgba(5,9,20,0.78)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 16, y); ctx.lineTo(x + 12, y + 12); ctx.lineTo(x, y + 12); ctx.fill();
      r.text(ovr(p, p.pos), x + 7, y + 1.6, { size: 9.2, bold: true, align: 'center', c: p.rarity === 4 ? C.gold : C.text });
      if (p.nation && !isNew) drawFlag(r, p.nation, x + w - 14, y + 5, 10, 6.6);
    }
    r.rect(x, y + ph, w, band, '#070c1c');
    posTag(r, p.pos, x, y + ph - 9);
    stars(r, p.rarity, x + w - 5 - (p.rarity - 1) * 5.4, y + ph - 4.4, { size: 2.7, gap: 5.4, color: found ? undefined : '#8a7a4a' });
    r.text(found ? (p.nation ? shortName(p) : p.name) : '???', x + w / 2, y + ph + band / 2 - 4.2, { c: found ? p.rarity === 4 ? C.gold : C.text : FAINT, size: 7.6, bold: true, align: 'center', max: w - 6 });
  });
  if (isNew) fresh(r, b);
}

// `s` = a skill, or veiled(skill): its kind and its rank are no secret, its drawing and its name are.
export function skillCard(r, s, b, { found = true, lit = false, isNew = false } = {}) {
  const { x, y, w, h } = b, kind = found ? kindOf(s) : s.kind, color = SKILL_KINDS[kind].color, rank = RANKS[s.rank].color, band = 17, ph = h - band, { ctx } = r;
  base(r, b, { lit, rim: [found ? rank : mixed(rank, '#0a1022', 0.45), mixed(rank, '#0a1022', found ? 0.35 : 0.6)], glow: found && s.rank === 'UR' ? 0.28 : 0 }, () => {
    ctx.fillStyle = shade(ctx, y, ph, [mixed(color, '#0a1022', found ? 0.35 : 0.72), mixed(color, '#0a1022', 0.82)]); ctx.fillRect(x, y, w, ph);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.moveTo(x + w * 0.5, y); ctx.lineTo(x + w * 0.85, y); ctx.lineTo(x + w * 0.45, y + ph); ctx.lineTo(x + w * 0.1, y + ph); ctx.fill();
    const z = ph - 5;
    if (found) drawIcon(r, s.id, x + (w - z) / 2 + 3, y + 2.5, z); else unknown(r, x + w / 2 + 3, y + ph * 0.54, ph * 0.62);
    r.rect(x, y + ph, w, band, '#070c1c');
    if (found) {
      const lines = r.wrap(s.name, 11).slice(0, 2), one = lines.length === 1;
      lines.forEach((l, i) => r.text(l, x + w / 2, y + ph + (one ? 4 : 0.6) + i * 7.6, { c: s.signature ? C.gold : C.text, size: 7, bold: true, align: 'center', max: w - 5 }));
    } else r.text('???', x + w / 2, y + ph + 4, { c: FAINT, size: 7.6, bold: true, align: 'center' });
  });
  const f = lit ? -1.6 : 0;
  kindBadge(r, kind, x + 1.5, y + 1.5 + f, 12.5, { rim: found ? rank : mixed(rank, '#0a1022', 0.4) });
  ctx.save(); if (!found) ctx.globalAlpha = 0.6; rankChip(r, s.rank, x + w - 2, y + ph - 4.5 + f, 8.4); ctx.restore();
  if (isNew) fresh(r, b);
}

// Relics, perks, coaches and curses: no rarity in this game, so the rim has the colour of their kind.
export function itemCard(r, o, kind, b, { found = true, lit = false, isNew = false } = {}) {
  const { x, y, w, h } = b, color = KIND_STYLE[kind].color, band = 17, ph = h - band, { ctx } = r;
  base(r, b, { lit, rim: found ? [color, mixed(color, '#0a1022', 0.5)] : [mixed(color, '#0a1022', 0.6), mixed(color, '#0a1022', 0.75)] }, () => {
    ctx.fillStyle = shade(ctx, y, ph, [mixed(color, '#0a1022', found ? 0.6 : 0.82), '#0a1022']); ctx.fillRect(x, y, w, ph);
    const z = ph - 5;
    if (found) drawIcon(r, o.id, x + (w - z) / 2, y + 2.5, z); else unknown(r, x + w / 2, y + ph * 0.54, ph * 0.62);
    r.rect(x, y + ph, w, band, '#070c1c');
    if (!found) { r.text('???', x + w / 2, y + ph + 4, { c: FAINT, size: 7.6, bold: true, align: 'center' }); return; }
    const lines = r.wrap(o.name, 11).slice(0, 2), one = lines.length === 1;
    lines.forEach((l, i) => r.text(l, x + w / 2, y + ph + (one ? 4 : 0.6) + i * 7.6, { size: 7, bold: true, align: 'center', max: w - 5 }));
  });
  if (isNew) fresh(r, b);
}


