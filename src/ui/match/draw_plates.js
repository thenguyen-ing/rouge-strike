// Part of the match screen (screens_match.js). Building blocks of the lower third: name plates, stats, info line, row of cards.
import { isTouch } from '../device.js';
import { view, H } from '../renderer.js';
import { statCard, fmt, STAT_TINY } from '../common.js';
import { statKeys } from '../../data/stats.js';
import { UI, C, D, COAL, WHITE, LINE, FAINT, accent, inkOf, sent, slab } from '../theme.js';
import { panel, sideTone } from '../chrome.js';
import { kindOf } from '../../data/skill_kinds.js';
import { kindBadge } from '../kind_icons.js';
import { isShotSkill } from '../../data/skills.js';
import { gutsF, idealFor, expects, readLevel } from '../../engine/match.js';
import { STAT_NAME } from '../../engine/preview.js';
import { rankChip } from '../icons.js';
import { tip } from '../tips.js';
import { STRIP_HOLD, CMD_KIND, KNOWN, hlOf, PLATE_Y, PLATE_H, INFO_Y, DUEL_Y } from './words.js';

export const drawPlates = {
  // Two name plates meeting on a diagonal: you on the left in your colour, them on the right in blue. Each
  // carries the number that decides the exchange. `L` / `R` = { p, tag, stat: [label, value], hl }.
  // `duel`: a taller strip with Guts and every stat instead, the ones in use (`hl`) underlined.
  plates(r, L, R, duel = false) {
    const y = duel ? DUEL_Y : PLATE_Y, h = PLATE_Y + PLATE_H - y;
    this.floor(r, y);
    slab(r, view.x0, y, 250 - view.x0, h, sideTone(true), { rt: 10 });
    slab(r, 253, y, view.x1 - 253, h, sideTone(false), { l: 10 });
    slab(r, 249, y, 5, h, WHITE, { l: 10, rt: 10 });
    r.band(y, 1.2, COAL);
    const half = (o, left) => {
      if (!o) return;
      const { p } = o, c = WHITE, q = 'rgba(255,255,255,0.88)', at = left ? view.l + 10 : view.r - 10, dir = left ? 1 : -1;
      const w = r.text(p.name, at, y + 4, { c, size: 12, bold: true, align: left ? 'left' : 'right', measure: true, max: 104 });
      r.text(o.tag, at + dir * (w + 5), y + 7.5, { c: q, size: 8, align: left ? 'left' : 'right', max: 60 });
      if (duel) {
        r.text(`${p.guts}/${p.maxGuts} guts`, left ? 234 : 262, y + 5.5, { c: p.guts < p.maxGuts * 0.3 ? UI.sun : c, size: 9, bold: true, align: left ? 'right' : 'left' });
        this.statRow(r, p, left ? view.l + 10 : 262, y + 20, left ? 222 - view.l : view.r - 268, { c, hl: o.hl, atk: o.atk });
      } else if (!o.stat) return;
      else this.mainStat(r, o.stat, left, y, c, q);
      const f = gutsF(p);
      const [a, b] = left ? [view.x0, view.l + 100] : [view.r - 100, view.x1]; // Guts, from the edge of the screen
      r.rect(a, y + h - 2, b - a, 2, 'rgba(41,41,41,0.45)');
      const g = (b - a) * Math.max(0, p.guts / p.maxGuts);
      r.rect(left ? a : b - g, y + h - 2, g, 2, p.guts < p.maxGuts * 0.3 || f < 0.7 ? UI.sun : c);
    };
    half(L, true);
    half(R, false);
  },

  mainStat(r, [label, value], left, y, c, q) {
    const nx = left ? 232 : 256, dir = left ? 1 : -1;
    const nw = r.text(value, nx, y + 0.5, { c, size: 19, bold: true, align: left ? 'right' : 'left', measure: true });
    r.text(label, nx - dir * (nw + 4), y + 7.5, { c: q, size: 8, align: left ? 'right' : 'left' });
  },

  // the stats that can matter for this side on one line; with a command chosen the ones it does not use step back
  statRow(r, p, x, y, w, { c, hl = {}, atk = true }) {
    const off = atk ? ['tac', 'blk', 'int'] : ['dri', 'sho', 'pas'];
    const keys = statKeys(p).filter((k) => !off.includes(k) || hl[k] !== undefined), cw = w / keys.length, any = Object.keys(hl).length > 0;
    keys.forEach((k, i) => {
      const X = x + i * cw, on = hl[k] !== undefined;
      r.ctx.save();
      if (any && !on) r.ctx.globalAlpha *= 0.72;
      const nw = r.text(p.masked ? '?' : fmt(p.stats[k]), X, y, { c, size: 11, bold: true, measure: true });
      const lw = r.text(STAT_TINY[k], X + nw + 2, y + 3.5, { c, size: 6.5, max: cw - nw - 5, measure: true });
      if (on) r.rect(X, y + 12.5, nw + 2 + Math.min(lw, cw - nw - 5), 1.5, c);
      r.ctx.restore();
    });
  },

  info(r, text, right = '', rightColor = C.dim) {
    const room = view.r - view.l - 20;
    r.text(text, view.l + 10, INFO_Y, { c: C.dim, size: 8, max: right ? room - 130 : room });
    if (right) r.text(right, view.r - 10, INFO_Y, { c: rightColor, size: 8, bold: true, align: 'right', max: 126 });
  },

  drawCards(r) {
    const lean = this._g?.m && (this.mode === 'atk' || this.mode === 'skill') ? expects(this._g.m) : null;
    const n = this.list.items.length, big = this.list.cw > 72;
    this.list.draw(r, (it, b, sel, k) => {
      const c = it.disabled ? FAINT : sel ? WHITE : C.text, x = b.x + 6, w = b.w - 9;
      if (!it.right && !it.cost && !it.disabled) { r.text(sent(it.text), x, b.y + 13, { c, size: 12, bold: true, max: w }); return; }
      const kind = it.skill ? kindOf(it.skill) : CMD_KIND[it.cmd ?? it.id], z = big ? 11 : 9.5;
      if (kind) kindBadge(r, kind, x - 1.5, b.y + 4, z, { off: !!it.disabled });
      r.text(sent(it.text), kind ? x + z + 1 : x, b.y + 5, { c, size: big ? 9 : 8.2, bold: true, max: kind ? w - z - 1 : w });
      if (it.disabled) { r.wrap(sent(it.why || 'Not available'), Math.max(11, Math.floor(w / 4))).slice(0, 2).forEach((l, i) => r.text(l, x, b.y + 18 + i * 8.5, { c: FAINT, size: 7, max: w })); return; }
      const m = /^(\d+)%$/.exec(it.right ?? '');
      const v = m ? `${Math.round(m[1] * k)}%` : it.right; // odds count up as the cards arrive
      if (v) r.text(v, x, b.y + 14, { c: it.rightColor ? (sel ? it.rightColor : inkOf(it.rightColor)) : c, size: m ? 18 : 14, bold: true, max: w });
      if (it.skill) { // his rank, and how well they know this shot by now
        const right = b.x + b.w - 5, level = readLevel(this._g.m.home, it.skill);
        rankChip(r, it.skill.rank, right, b.y + 17, 7);
        if (isShotSkill(it.skill)) tip(r, { name: `Seen ${level} of 3`, desc: KNOWN[level] }, right - 18, b.y + 15, 20, 17);
        if (isShotSkill(it.skill)) for (let i = 0; i < 3; i++) r.rect(right - 3 - (2 - i) * 5, b.y + 27, 3, 3, i < level ? (sel ? D.red : UI.main) : sel ? '#ffffff44' : LINE);
      }
      if (it.cost) r.text(`${it.cost} guts`, x, b.y + 34, { c: sel ? D.dim : C.dim, size: 7 });
      if (lean && idealFor(this._g.m, it.cmd ?? it.id) === lean) r.text('expected', b.x + b.w - 4, b.y + 34, { c: sel ? D.red : C.red, size: 7, bold: true, align: 'right' });
    });
    return n;
  },

  // F held: both players in full
  drawFullStats(g, r) {
    const f = g.input.finger, rest = f && !f.drag && f.y >= DUEL_Y && f.y < INFO_Y && g.input.heldSince(0) > STRIP_HOLD;
    if (!(g.input.stats || rest) || !this.pair) return;
    const { L, R, e } = this.pair;
    [[L, 92, accent()], [R, 242, sideTone(false)]].forEach(([o, x, c]) => {
      if (!o) return;
      panel(r, x, 38, 146, 142, { top: c, cut: 8, shadow: 4 });
      statCard(r, o.p, x + 10, 46, 126, { head: `${o.p.name}, ${o.p.role ?? o.p.pos}`, hl: o.hl ?? {}, form: gutsF(o.p), cost: o.cost ?? 0 });
    });
    void e;
  },

  // the players of an exchange, with the main stat each side uses
  setPair(r, L, R, duel = false) {
    const home = this._g.m.poss === 'home';
    const dress = (o, atk) => {
      if (!o) return null;
      const main = o.stats?.find(([k]) => k !== 'skill')?.[0];
      return { ...o, atk, hl: hlOf(o.stats ?? []), stat: main ? [STAT_NAME[main], o.p.masked ? '?' : fmt(o.p.stats[main])] : null };
    };
    this.pair = { L: dress(L, home), R: dress(R, !home) };
    this.plates(r, this.pair.L, this.pair.R, duel);
  },

  // the sheet of paper everything in the lower third stands on
  floor(r, y) {
    r.band(y, H - y, UI.page);
    r.band(y, 1.2, COAL);
  },

  // reminder of the way out, on the free space right of the cards or over the grass
  back(r, text, top = PLATE_Y) {
    const w = isTouch() ? 82 : 46;
    if (isTouch()) text = text.replace(/\{\w+\}/, 'Two fingers');
    panel(r, view.r - w, top - 14, view.x1 - view.r + w + 8, 13.5, { cut: 7, shadow: 0, edge: COAL });
    r.text(text, view.r - w / 2 + 1, top - 11, { size: 7.5, align: 'center' });
  },

  // blocks of big figures for the modes where you point at the pitch instead of picking a card
  figures(r, list) {
    const wide = (view.r - view.l) / 480;
    let x = view.l + 10;
    for (const [label, value, color = C.text, w0 = 90] of list) {
      const w = w0 * wide;
      r.text(label, x, 214, { c: C.dim, size: 7.5, max: w - 8 });
      r.text(value, x, 224, { c: color, size: /^\d+%$/.test(value) ? 24 : 14, bold: true, max: w - 8 });
      x += w;
    }
  },

  keys(r, text) { r.text(text, view.l + 10, 257, { c: C.dim, size: 7.5, max: view.r - view.l - 20 }); },
};
