// Tactics board: formation, lineup (mouse: drag to swap, click only selects; keyboard: pick + swap), per-player tendencies, bench.
// Enter with { view: opponent } (makeOpponent) to look at the other team: same board, nothing can be changed.
// Used for run.squad between matches, and at half time (enter with { match: true }) for the match team.
import { C, D, page, coinsBar, backdrop, face, playerColor, statGrid, boxTag, portrait, shapeIcon, button, editionFrame, editionSheen, OVER, editionTag, editionColor } from './common.js';
import { UI, POS_COLOR, RARITY_EDGE, COAL, WHITE, LINE, FAINT, slab, title as named, inkOf, sent } from './theme.js';
import { panel, plate, display, chosen, cutPath, shade, sideTone } from './chrome.js';
import { shortName } from '../data/nations.js';
import { drawFlag } from './flags.js';
import { boosted } from '../engine/squad_perks.js';
import { homeKit, keeperKit } from './kits.js';
import { tip, clearTips, ED_NOTE, ED_SHORT } from './tips.js';
import { ownedTiles, skillSlots } from './icons.js';
import { synergyRows, tagChips } from './synergy_ui.js';
import { lookOf } from './look.js';
import { isTouch } from './device.js';
import { confirms, inside } from './widgets.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { ownedFormations, canField, formationEdition, formationBonus } from '../engine/formations.js';
import { FORMATIONS, FORMATION_EDITIONS, sizeOf, TENDENCIES, TENDENCY_LIST, slotsOf, fitOf, ovr } from '../data/tactics.js';
import { swapPlayers, setFormation, setTendency, teamRatings } from '../engine/tactics.js';
import { swapInTeam, changeFormation } from '../engine/match.js';
import { aggOf } from '../engine/rules.js';
import { autoLineup, maxSquad, runMods } from '../engine/run.js';
import { SKILLS } from '../data/skills.js';
import { sellPlayer, sellValue, canSell } from '../engine/shop.js';

const GLYPH = {
  balanced: ['.......', '.#####.', '.......', '.......', '.#####.', '.......', '.......'],
  attack: ['...#...', '..###..', '.##.##.', '#..#..#', '..###..', '.##.##.', '#.....#'],
  defend: ['#######', '#.....#', '#.###.#', '#.###.#', '.#.#.#.', '..#.#..', '...#...'],
  counter: ['.#...#.', '###..#.', '.#...#.', '.#...#.', '.#...#.', '.#..###', '.#...#.'],
  press: ['...#...', '..###..', '.#...#.', '##.#.##', '.#...#.', '..###..', '...#...'],
};

function glyph(r, id, x, y, size, c) {
  const k = size / 7;
  GLYPH[id].forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') r.rect(x + i * k, y + j * k, k, k, c); });
}

// glyph on a small ink tile, so that its colour reads on paper too
export function tendencyIcon(r, id, x, y, size = 8) {
  if (!GLYPH[id]) return;
  tip(r, `ten_${id}`, x - 1.5, y - 1.5, size + 3, size + 3);
  r.rect(x - 1.5, y - 1.5, size + 3, size + 3, COAL);
  glyph(r, id, x, y, size, TENDENCIES[id].color);
}

const fitColor = (f, P = C) => (f >= 1 ? P.green : f >= 0.95 ? P.gold : P.red);
const inBox = (e, b) => e.x >= b.x && e.x < b.x + b.w && e.y >= b.y && e.y < b.y + b.h;

const CW = 48, CH = 41;
const PITCH = { x: 0, y: 0, w: 304, h: 206 };
const FORM = { x: 226, y: 3, w: 75, h: 21 }; // the formation, in the corner of the pitch
// formation slot -> top-left corner of its card (attack is up, slight perspective)
function slotPos(s) {
  const y = 161 - ((s.p - 4) / 58) * 137;
  const k = 0.82 + 0.18 * ((y - 24) / 137);
  return { x: PITCH.x + PITCH.w / 2 + ((s.y - 16) / 16) * 128 * k - CW / 2, y };
}

export const squad = {
  still: true,
  enter(g, data = {}) {
    this.g = g;
    this.panel = false;
    this.inMatch = !!data.match;
    this.view = data.view || null; // the opponent, read only
    this.back = data.back || 'map';
    this.pick = -1;
    const n = this.size(g);
    this.sel = this.sel < n ? this.sel : n - 1;
    this.msg = this.view ? '' : this.inMatch ? 'Changes last for this match.' : isTouch() ? '' : 'Drag a card onto another to swap. Click a card for info.';
    this.drag = null;
    this.armed = null;
    this.skipClick = false;
    this.sellArmed = null;
    this.slide = {};
    this.mk(g);
    this.foc = this.nodes.findIndex((n) => n.kind === 'slot' && n.i === this.sel);
  },

  touch() { return [['back', 'Back']]; },

  list(g) { return this.view ? this.view.players : this.inMatch ? [...g.m.home.field, ...g.m.home.bench] : g.run.squad; },
  formation(g) { return this.view ? this.view.formation : this.inMatch ? g.m.home.formation : g.run.formation; },

  size(g) { return sizeOf(this.formation(g)); }, // starters
  edition(g, id = this.formation(g)) { return this.view ? 'base' : formationEdition(g.run, id); },
  flex(g) { return FORMATION_EDITIONS[this.edition(g)].flex; }, // no loss out of position
  // seats next to the pitch: everybody who does not start, plus the free places of the squad
  benchSpots(g) { return (this.inMatch || this.view ? this.list(g).length : Math.max(maxSquad(g.run), this.list(g).length)) - this.size(g); },
  benchX(g, k) { return 6 + k * Math.min(CW + 3, 246 / Math.max(1, this.benchSpots(g) - 1)); },

  mk(g) {
    const list = this.list(g), n0 = this.size(g);
    const nodes = slotsOf(this.formation(g)).map((s, i) => ({ kind: 'slot', i, role: s.role, ...slotPos(s), w: CW, h: CH }));
    for (let i = n0; i < list.length; i++) nodes.push({ kind: 'slot', i, role: null, x: this.benchX(g, i - n0), y: 209, w: CW, h: CH });
    if (!this.view) nodes.push({ kind: 'form', ...FORM });
    if (this.panel) {
      const own = this.choices(g), cols = Math.ceil(own.length / 6), w = (160 - (cols - 1) * 4) / cols;
      own.forEach((f, i) => nodes.push({ kind: 'pick', id: f.id, short: !this.inMatch && !canField(g.run.squad, f.id), x: 312 + (i % cols) * (w + 4), y: 28 + Math.floor(i / cols) * 24, w, h: 22 }));
    } else if (!this.view) TENDENCY_LIST.forEach((t, i) => nodes.push({ kind: 'ten', id: t.id, x: 312 + i * 32.5, y: 217, w: 30, h: 17 }));
    const btn = (action, label, x, w) => nodes.push({ kind: 'btn', action, label, x, y: 251.5, w, h: 17 });
    if (this.panel) btn('close', 'Player info', 312, 70);
    else if (!this.inMatch && !this.view) { btn('auto', 'Best team', 312, 50); btn('sell', 'Sell', 365, 50); }
    const wide = this.inMatch && !this.panel;
    btn('back', wide ? 'Back to the match' : 'Back', wide ? 312 : 418, wide ? 160 : 54);
    this.nodes = nodes;
    if (this.foc >= nodes.length) this.foc = nodes.length - 1;
  },

  nav(dx, dy) {
    const cur = this.nodes[this.foc];
    const cx = cur.x + cur.w / 2, cy = cur.y + cur.h / 2;
    let best = -1, bs = Infinity;
    this.nodes.forEach((n, i) => {
      if (i === this.foc) return;
      const ox = n.x + n.w / 2 - cx, oy = n.y + n.h / 2 - cy;
      const along = dx ? ox * dx : oy * dy;
      if (along <= 4) return;
      const sc = along + Math.abs(dx ? oy : ox) * 1.8;
      if (sc < bs) { bs = sc; best = i; }
    });
    if (best >= 0) this.focus(best);
  },

  focus(i) {
    if (i === this.foc) return;
    this.foc = i;
    this.sellArmed = null;
    const n = this.nodes[i];
    if (n.kind === 'slot') { this.sel = n.i; this.toggle(this.g, false, false); } // the slots come first, so the index stays right
    audio.play('move');
  },

  // mouse click on a card: show the player, never move him
  select(g, i) {
    this.toggle(g, false, false);
    const p = this.list(g)[i];
    this.sel = i;
    this.pick = -1;
    this.msg = this.view ? '' : p.pos === 'GK' ? `${p.name} selected.` : `${p.name} selected: his tendency is on the right.`;
  },

  leave(g) {
    audio.play('ok');
    if (this.inMatch) g.go('match', { resume: true });
    else g.go(this.back, { keep: true });
  },

  swap(g, a, b) {
    this.armed = null;
    const res = this.inMatch ? swapInTeam(g.m.home, a, b) : swapPlayers(g.run.squad, a, b, this.size(g));
    this.msg = res.msg;
    audio.play(res.ok ? 'coin' : 'error');
    if (res.ok) {
      const n = this.nodes.find((k) => k.kind === 'slot' && k.i === b);
      this.sel = b;
      this.foc = this.nodes.indexOf(n);
      fx.sparks(n.x + CW / 2, n.y + CH / 2, UI.main);
    }
    this.pick = -1;
  },

  // the formations he owns; at half time only those with the same number of men
  choices(g) { return ownedFormations(g.run).filter((f) => !this.inMatch || sizeOf(f.id) === this.size(g)); },

  // opens or closes the list of formations, which takes the place of the player info
  toggle(g, on = !this.panel, focus = true) {
    if (this.panel === on) return;
    this.panel = on;
    this.sellArmed = null;
    this.mk(g);
    if (focus) this.foc = this.nodes.findIndex((n) => (on ? n.kind === 'pick' && n.id === this.formation(g) : n.kind === 'form'));
  },

  // the next formation he owns and has the players for
  shiftFormation(g, d) {
    const own = this.choices(g), at = own.findIndex((f) => f.id === this.formation(g));
    let short = null;
    for (let k = 1; k < own.length; k++) {
      const f = own[(at + d * k + own.length * k) % own.length];
      if (this.inMatch || canField(g.run.squad, f.id)) return this.useFormation(g, f.id, short);
      short ??= f;
    }
    this.msg = short ? this.lacking(short) : 'The shop sells more formations.';
    return audio.play('error');
  },

  lacking: (f) => `${f.id} needs ${sizeOf(f.id)} players.`,

  useFormation(g, id, short = null) {
    if (this.inMatch) changeFormation(g.m.home, id, { mods: runMods(g.run, id), flex: formationBonus(g.run, id).flex }); else setFormation(g.run, id);
    const foc = this.nodes[this.foc];
    this.pick = -1;
    this.msg = `${id}: ${FORMATIONS[id].desc}${short ? ` ${this.lacking(short)}` : ''}`;
    audio.play('perk');
    this.mk(g);
    this.foc = Math.max(0, this.nodes.findIndex((n) => (foc.kind === 'pick' ? n.kind === 'pick' && n.id === id : n.kind === foc.kind && ['i', 'id', 'action'].every((k) => n[k] === foc[k]))));
  },

  activate(g, n) {
    if (n.kind === 'form' || n.action === 'close') { audio.play(this.panel ? 'cancel' : 'ok'); return this.toggle(g); }
    if (n.kind === 'pick') {
      if (n.id === this.formation(g)) { audio.play('ok'); return this.toggle(g, false); }
      if (n.short) { this.msg = this.lacking(n); return audio.play('error'); }
      return this.useFormation(g, n.id);
    }
    if (n.kind === 'ten') {
      const res = setTendency(this.list(g)[this.sel], n.id);
      this.msg = res.msg;
      return audio.play(res.ok ? 'ok' : 'error');
    }
    if (n.kind === 'slot') {
      if (this.view) return this.select(g, n.i);
      if (this.pick < 0) { this.pick = n.i; this.msg = 'Now choose who to swap with.'; return audio.play('ok'); }
      if (this.pick === n.i) { this.pick = -1; this.msg = ''; return audio.play('cancel'); }
      return this.swap(g, this.pick, n.i);
    }
    if (n.action === 'back') return this.leave(g);
    if (n.action === 'auto') {
      autoLineup(g.run);
      this.pick = -1;
      this.msg = `Best line-up for ${g.run.formation}.`;
      return audio.play('ok');
    }
    // sell: asks for a second press
    const p = g.run.squad[this.sel];
    const chk = canSell(g.run, p.uid);
    if (!chk.ok) { this.msg = chk.msg; return audio.play('error'); }
    if (this.sellArmed !== p.uid) { this.sellArmed = p.uid; this.msg = `Press Sell again to sell ${p.name} for ${sellValue(p)}.`; return audio.play('ok'); }
    this.msg = sellPlayer(g.run, p.uid).msg;
    this.sellArmed = null;
    this.pick = -1;
    this.sel = Math.min(this.sel, g.run.squad.length - 1);
    this.mk(g);
    this.foc = this.nodes.findIndex((k) => k.action === 'sell');
    return audio.play('sell');
  },

  event(g, ev) {
    if (ev.type === 'key') {
      if (ev.action === 'left') this.nav(-1, 0);
      else if (ev.action === 'right') this.nav(1, 0);
      else if (ev.action === 'up') this.nav(0, -1);
      else if (ev.action === 'down') this.nav(0, 1);
      else if (ev.action === 'ok') this.activate(g, this.nodes[this.foc]);
      else if (ev.action === 'cancel') {
        if (this.pick >= 0) { this.pick = -1; this.msg = ''; audio.play('cancel'); } else if (this.panel) { audio.play('cancel'); this.toggle(g, false); } else this.leave(g);
      }
      return;
    }
    if (ev.type === 'char') {
      const k = ev.key.toLowerCase();
      if (this.view) return;
      if (k === 'q') this.shiftFormation(g, -1);
      else if (k === 'e') this.shiftFormation(g, 1);
      return;
    }
    const at = this.nodes.findIndex((n) => (['btn', 'ten', 'form'].includes(n.kind) ? inside : inBox)(ev, n)); // small keys give a finger more room
    const node = this.nodes[at];
    if (ev.type === 'drag') {
      if (this.drag) { this.drag.on = true; this.pick = -1; this.armed = null; }
    } else if (ev.type === 'down') {
      this.skipClick = false;
      if (node?.kind === 'slot' && !this.view) this.drag = { i: node.i, x: ev.x, y: ev.y, on: false };
    } else if (ev.type === 'move') {
      if (this.drag && Math.hypot(ev.x - this.drag.x, ev.y - this.drag.y) > 4) { this.drag.on = true; this.pick = -1; }
      // hovering must not steal the selected player while you head for the tendency buttons
      if (at >= 0 && !this.drag?.on && node.kind !== 'slot') this.focus(at);
    } else if (ev.type === 'up') {
      if (this.drag?.on) {
        this.skipClick = true;
        if (node?.kind === 'slot' && node.i !== this.drag.i) this.swap(g, this.drag.i, node.i);
      }
      this.drag = null;
    } else if (ev.type === 'click') {
      if (this.skipClick) { this.skipClick = false; return; }
      if (at < 0) return;
      this.focus(at);
      if (ev.touch) return this.tapped(g, node, ev);
      if (node.kind === 'slot') this.select(g, node.i); else this.activate(g, node);
    }
  },

  // Finger: tap a card to look at him, again to pick him up, then tap who he swaps with.
  tapped(g, n, ev) {
    if (n.kind === 'slot') {
      if (this.view) return this.select(g, n.i);
      if (this.pick >= 0) { this.armed = null; this.toggle(g, false, false); return this.activate(g, n); }
      if (confirms(this, `slot${n.i}`, ev)) return this.activate(g, n);
      this.select(g, n.i);
      this.msg = `${this.list(g)[n.i].name}. Tap him again to swap him.`;
      return null;
    }
    const leads = n.kind === 'form' || ['close', 'back', 'sell'].includes(n.action); // Sell asks by itself
    return leads || confirms(this, `${n.kind}${n.id ?? n.action}`, ev) ? this.activate(g, n) : null;
  },

  update(g, dt) {
    // cards glide to their slot when the formation or lineup changes
    const list = this.list(g);
    const seen = new Set();
    for (const n of this.nodes) {
      const uid = n.kind === 'slot' && list[n.i]?.uid;
      if (!uid) continue;
      seen.add(String(uid));
      const s = (this.slide[uid] ||= { x: n.x, y: n.y });
      const k = Math.min(1, dt * 14);
      s.x += (n.x - s.x) * k;
      s.y += (n.y - s.y) * k;
    }
    for (const k of Object.keys(this.slide)) if (!seen.has(k)) delete this.slide[k];
  },

  // ---- drawing -----------------------------------------------------------------------------------

  drawPitch(r) {
    const { x, y, w, h } = PITCH, ctx = r.ctx, cx = x + w / 2;
    r.rect(x, y, w, h, '#dfeadb');
    const half = (t) => (w / 2) * (0.84 + 0.16 * t); // half width at depth t (0 top .. 1 bottom)
    for (let i = 0; i < 8; i++) {
      const a = i / 8, b = (i + 1) / 8;
      ctx.fillStyle = i % 2 ? '#8ecb9b' : '#83c391';
      ctx.beginPath();
      ctx.moveTo(cx - half(a), y + h * a); ctx.lineTo(cx + half(a), y + h * a);
      ctx.lineTo(cx + half(b), y + h * b + 0.3); ctx.lineTo(cx - half(b), y + h * b + 0.3);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.2;
    const quad = (t0, t1, k) => {
      ctx.beginPath();
      ctx.moveTo(cx - half(t0) * k, y + h * t0); ctx.lineTo(cx + half(t0) * k, y + h * t0);
      ctx.lineTo(cx + half(t1) * k, y + h * t1); ctx.lineTo(cx - half(t1) * k, y + h * t1);
      ctx.closePath(); ctx.stroke();
    };
    quad(0.01, 0.99, 0.98);
    quad(0.8, 0.99, 0.42);
    ctx.beginPath(); ctx.moveTo(cx - half(0.22) * 0.98, y + h * 0.22); ctx.lineTo(cx + half(0.22) * 0.98, y + h * 0.22); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, y + h * 0.22, 40, 24, 0, 0, Math.PI * 2); ctx.stroke();
  },

  // match players already include perk bonuses; run players get them here so the board shows the real numbers
  shown(g, p) { return this.inMatch || this.view ? p : boosted(g.run, p); },

  drawPlayerCard(r, p, x, y, { role, focused, picked, ghost = false, flex = false }) {
    const ctx = r.ctx;
    ctx.save();
    if (ghost) ctx.globalAlpha = 0.35;
    cutPath(ctx, x + 1.8, y + 2.6, CW, CH, 5); ctx.fillStyle = focused || picked ? COAL : 'rgba(41,41,41,0.3)'; ctx.fill();
    ctx.save(); cutPath(ctx, x, y, CW, CH, 5); ctx.clip();
    backdrop(r, x, y, CW, CH, { edition: p.edition || 'base', rarity: p.rarity || 1 });
    if (!p.off) editionSheen(r, x, y, CW, CH, p.edition);
    face(r, lookOf(p), this.kitOf(p), x + 17, y, CW - 17, CH - 11, { s: 0.27, cy: 0.62 });
    const f = role ? fitOf(p.pos, role, flex) : 1, on = picked || focused;
    r.rect(x, y, 18, CH - 11, WHITE);
    r.rect(x, y, 18, 1.8, POS_COLOR[p.pos]);
    r.rect(x, y + CH - 11, CW, 11, on ? UI.main : WHITE);
    if (!p.off) editionSheen(r, x, y, CW, CH, p.edition, { k: OVER });
    r.text(p.masked ? '?' : ovr(p, role ?? p.pos, flex), x + 9.7, y + 0.8, { size: 11, bold: true, align: 'center' });
    r.text(role ?? p.pos, x + 9, y + 11.8, { bold: true, size: 7, c: role ? fitColor(f) : C.dim, align: 'center' });
    if (p.pos !== 'GK') tendencyIcon(r, p.tendency || 'balanced', x + 5, y + 21, 7);
    if (!p.yellow) drawFlag(r, p.nation, x + CW - 13, y + 3, 10, 7);
    r.text(shortName(p), x + CW / 2, y + CH - 10, { bold: true, c: on ? UI.onMain : p.rarity > 1 ? inkOf(playerColor(p)) : COAL, align: 'center', max: CW - 4 });
    ctx.restore();
    cutPath(ctx, x + 0.5, y + 0.5, CW - 1, CH - 1, 5); ctx.strokeStyle = shade(ctx, y, CH, RARITY_EDGE[p.rarity || 1]); ctx.lineWidth = 1.1; ctx.stroke();
    if (!p.off) editionFrame(r, x, y, CW, CH, p.edition);
    if (this.inMatch) {
      const g = p.guts / p.maxGuts;
      r.rect(x, y + CH - 13, CW, 2, COAL);
      r.rect(x, y + CH - 13, CW * g, 2, g < 0.3 ? D.red : D.green);
    }
    if (p.off) {
      r.rect(x, y, CW, CH, 'rgba(248,247,242,0.86)');
      r.rect(x + CW / 2 - 4, y + 8, 8, 12, '#ff2a2a');
      r.text('Sent off', x + CW / 2, y + 25, { c: C.red, bold: true, size: 7, align: 'center' });
    } else if (p.yellow) r.rect(x + CW - 8, y + 3, 5, 7, '#ffd800');
    if (focused || picked) chosen(r, x - 0.8, y - 0.8, CW + 1.6, CH + 1.6, { cut: 5, color: picked ? COAL : UI.main, line: picked ? 2.2 : 1.6 });
    ctx.restore();
  },

  // everything about the selected player: the whole right side
  drawDetail(g, r, p) {
    const i = this.sel, X = 312, WD = 160;
    const flex = this.flex(g), role = i < this.size(g) ? slotsOf(this.formation(g))[i].role : null;
    const f = role ? fitOf(p.pos, role, flex) : 1;
    portrait(r, this.view ? { ...p, kit: this.kitOf(p) } : p, X, 28, WD, 40);
    slab(r, X, 28, 34, 40, WHITE, { rt: 8 }); r.outline(X, 28, WD, 40, COAL, 0.9);
    r.text(p.masked ? '?' : ovr(p, role ?? p.pos, flex), X + 13, 31, { size: 19, bold: true, align: 'center' });
    r.text(role ?? p.pos, X + 13, 54, { size: 8, bold: true, c: role ? fitColor(f) : C.dim, align: 'center' });
    const ed = p.edition && p.edition !== 'base' ? p.edition : null;
    if (ed) {
      editionTag(r, X + WD - 27, 31, ed, { w: 24, h: 10 });
      tip(r, { name: `${ED_NOTE[ed].split(':')[0]} edition`, kind: 'Edition', desc: `${ED_NOTE[ed].split(': ')[1]}${ED_SHORT[ed].includes(',') ? ' Free skills have the same frame and are never forgotten.' : ''}` }, X + WD - 27, 31, 24, 10);
    }
    const w = r.text(p.name, X, 71, { bold: true, size: 12, max: 140, measure: true });
    drawFlag(r, p.nation, X + w + 5, 75);
    if (p.rarity > 1) r.rect(X, 69.5, 14, 2, inkOf(playerColor(p)));
    r.text(!role ? `${p.pos}, on the bench` : p.pos !== role && f === 1 ? `${p.pos} playing ${role}: no loss` : f === 1 ? `${p.pos}, natural position` : `${p.pos} playing ${role}: stats -${Math.round((1 - f) * 100)}%`, X, 85, { c: role ? fitColor(f) : C.dim, size: 7.5, bold: f < 1 });
    if (p.boosted) r.text('with perk bonus', X + WD, 85, { c: C.green, size: 7.5, bold: true, align: 'right' });
    const st = Object.fromEntries(Object.entries(p.base || p.stats).map(([k, v]) => [k, v * f]));
    let y = statGrid(r, p, X, 98, WD, { stats: st, size: 10.3, rowH: 18.5 }) + 1;
    const agg = aggOf(p), rough = p.pos !== 'GK' && (agg >= 1.2 || agg <= 0.7);
    const gw = r.text(this.inMatch ? `${p.guts}/${p.maxGuts} guts` : `${p.guts} guts`, X, y, { size: 8, bold: true, measure: true });
    if (rough) r.text(agg >= 1.2 ? 'rough' : 'clean', X + gw + 7, y + 0.3, { c: agg >= 1.2 ? C.red : C.green, size: 7.5 });
    tagChips(r, p.tags, X + WD, y - 1, { icons: rough || this.inMatch });
    y += 12;
    if (boxTag(r, p, X, y, { max: WD })) y += 12;
    if (this.view) { this.drawScout(r, p, y); return; }
    skillSlots(r, p, X, y - (p.box ? 1 : 0), { names: WD / 2, size: p.box ? 11 : 13, rowH: p.box ? 12.5 : 14 });
  },

  // read only: the opponent's rule under the pitch, and his skills explained where our players have their tendencies
  drawScout(r, p, y) {
    const { rule } = this.view, t = TENDENCIES[p.tendency] || TENDENCIES.balanced;
    r.text(rule ? 'Special rule' : 'No special rule', 8, 212, { c: C.dim, size: 7.5 });
    if (rule) r.wrap(rule, 56).slice(0, 2).forEach((l, i) => r.text(l, 8, 222 + i * 11, { size: 9, bold: true, max: 290 }));
    const w = r.text(p.mystery ? p.style : p.pos === 'GK' ? 'Stays in goal' : t.name, 312, y, { bold: true, measure: true });
    if (p.mystery) r.text(p.pos === 'GK' ? 'Stays in goal' : `${t.name}: ${t.desc}`, 312 + w + 5, y + 0.5, { c: C.dim, size: 7, max: 155 - w });
    else if (p.pos !== 'GK') r.text(t.desc, 312 + w + 5, y + 0.5, { c: C.dim, size: 7, max: 155 - w });
    if (p.masked) { r.text('A mystery player', 312, y + 14, { bold: true }); r.text('Nobody knows what he can do.', 312, y + 25, { c: C.dim, max: 160 }); return; }
    p.skills.slice(0, 3).forEach((id, i) => {
      const yy = y + 13 + i * 19;
      tip(r, id, 312, yy, 162, 17);
      r.text(SKILLS[id].name, 312, yy + 1, { bold: true, max: 50 });
      r.wrap(SKILLS[id].desc, 27).slice(0, 2).forEach((l, k) => r.text(l, 366, yy - 1 + k * 8, { c: C.dim, size: 7, max: 108 }));
    });
  },

  kitOf(p) { return this.view ? (p.pos === 'GK' ? '#9cf07a' : this.view.boss ? sideTone(false) : '#4a4a52') : p.pos === 'GK' ? keeperKit() : homeKit(); },

  // the formation in the corner of the pitch: a button that opens the list
  drawFormButton(g, r) {
    const id = this.formation(g), fe = this.edition(g), { x, y, w, h } = FORM, n = this.nodes.find((k) => k.kind === 'form');
    const on = this.panel || (n && this.nodes[this.foc] === n);
    panel(r, x, y, w, h, { tone: on ? UI.main : UI.raised, edge: COAL, cut: 4 });
    shapeIcon(r, id, x + 2, y + 2, h - 4, fe);
    r.text(id, x + h + 2, y + 1, { c: on ? UI.onMain : COAL, size: 10.5, bold: true, max: w - h - (n ? 13 : 4) });
    r.text(FORMATIONS[id].name, x + h + 2, y + 12.5, { c: on ? UI.onMain : fe === 'base' ? C.dim : inkOf(editionColor(fe)), size: 6.5, max: w - h - 4 });
    if (n) r.text(this.panel ? '<' : '>', x + w - 5, y + 1.5, { c: on ? UI.onMain : C.red, size: 9, bold: true, align: 'right' });
    if (!this.panel) tip(r, { name: `${id} ${FORMATIONS[id].name}`, kind: `${this.size(g)} players`, desc: `${FORMATIONS[id].desc} ${FORMATION_EDITIONS[fe].desc}` }, x, y, w, h);
  },

  // the open list: every formation he owns, what the marked one does, and the bonuses of the whole team
  drawFormPanel(g, r) {
    const now = this.formation(g), f = this.nodes[this.foc], show = f.kind === 'pick' ? f.id : now, fe = this.edition(g, show);
    for (const n of this.nodes) {
      if (n.kind !== 'pick') continue;
      const e = this.edition(g, n.id), foc = n === f, cur = n.id === now, small = n.w < 100;
      panel(r, n.x, n.y, n.w, n.h - 1, { tone: n.short ? UI.off : foc ? UI.sel : UI.raised, edge: n.short ? LINE : cur ? UI.green : COAL, drop: foc ? UI.main : UI.shadow, line: cur ? 1.4 : 0.8, cut: 6, shadow: 1.2 });
      shapeIcon(r, n.id, n.x + 5, n.y + 2, n.h - 4, e);
      const c = n.short ? FAINT : foc ? WHITE : C.text, tx = n.x + n.h + 5;
      r.text(n.id, tx, n.y + 1, { c, bold: true, size: 10.5, max: n.w - n.h - 8 });
      r.text(n.short ? `needs ${sizeOf(n.id)} men` : small ? `${sizeOf(n.id)} men` : FORMATIONS[n.id].name, tx, n.y + 12.5, { c: n.short ? (foc ? D.red : C.red) : foc ? D.dim : C.dim, size: 6.8, max: n.w - n.h - 8 });
      if (!small) r.text(cur ? 'in use' : `${sizeOf(n.id)} men`, n.x + n.w - 6, n.y + 6, { c: foc ? D.dim : cur ? C.text : C.dim, bold: cur, size: 8, align: 'right' });
    }
    r.wrap(`${FORMATIONS[show].desc}${fe === 'base' ? '' : ` ${FORMATION_EDITIONS[fe].desc}`}`, 42).slice(0, 2).forEach((l, i) => r.text(l, 312, 175 + i * 9, { c: C.text, size: 7.8, max: 160 }));
    synergyRows(r, g.run, 312, 197, { rowH: 11, short: true });
  },

  draw(g, r) {
    const list = this.list(g), form = this.formation(g);
    page(r);
    this.drawPitch(r);
    display(r, this.view ? named(this.view.name) : this.inMatch ? `Half time, ${g.m.score.home} - ${g.m.score.away}` : 'Line-up', 313, 4, 17, { max: 155 });
    if (!this.inMatch && !this.view) coinsBar(g, r);
    const rt = teamRatings(list.map((p) => this.shown(g, p)), form, this.flex(g));
    [['Attack', rt.att], ['Midfield', rt.mid], ['Defense', rt.def]].forEach(([k, v], i) => {
      r.text(v ?? '-', 8, 5 + i * 17, { bold: true, size: 13 });
      r.text(k, 30, 11 + i * 17, { size: 7 });
    });
    this.drawFormButton(g, r);
    // cards
    const mouse = g.input.mouse;
    const drop = this.drag?.on ? this.nodes.find((n) => n.kind === 'slot' && inBox(mouse, n)) : null;
    const n0 = this.size(g), spots = this.benchSpots(g), flex = this.flex(g);
    for (let i = list.length; i < n0 + spots; i++) {
      const x = this.benchX(g, i - n0);
      cutPath(r.ctx, x, 209, CW, CH, 5); r.ctx.fillStyle = 'rgba(255,255,255,0.7)'; r.ctx.fill();
      r.ctx.save(); r.ctx.setLineDash([3, 3]); r.ctx.strokeStyle = FAINT; r.ctx.lineWidth = 0.8; r.ctx.stroke(); r.ctx.restore();
      r.text('Bench', x + CW / 2, 225, { c: FAINT, align: 'center' });
    }
    const slots = this.nodes.filter((n) => n.kind === 'slot');
    for (const n of slots) {
      const p = list[n.i], s = this.slide[p.uid] || n;
      const focused = this.nodes[this.foc] === n || this.sel === n.i || drop === n;
      this.drawPlayerCard(r, this.shown(g, p), s.x, s.y, { role: n.role, flex, focused, picked: this.pick === n.i || drop === n, ghost: this.drag?.on && this.drag.i === n.i });
    }
    const itemsX = spots ? this.benchX(g, spots - 1) + CW + 7 : 6, perRow = Math.floor((302 - itemsX) / 20);
    if (!this.view && perRow > 0) ownedTiles(r, g.run, itemsX, 210, { size: 18, gap: 2, perRow, max: perRow * 2 - 1 });
    const p = list[this.sel];
    if (this.panel) this.drawFormPanel(g, r); else this.drawDetail(g, r, this.shown(g, p));
    if (!this.view && !this.panel) {
      const focN = this.nodes[this.foc], shownT = TENDENCIES[focN.kind === 'ten' ? focN.id : p.tendency] || TENDENCIES.balanced;
      r.rect(312, 203.5, 160, 0.7, LINE);
      r.text(p.pos === 'GK' ? 'Keepers stay in goal' : shownT.name, 312, 206, { bold: true, c: p.pos === 'GK' ? C.dim : C.text });
      if (p.pos !== 'GK') r.wrap(shownT.desc, 42).slice(0, 2).forEach((l, i) => r.text(l, 312, 236.5 + i * 8, { c: C.dim, max: 160, size: 7 }));
    }
    // buttons
    this.nodes.forEach((n, i) => {
      if (['slot', 'form', 'pick'].includes(n.kind)) return;
      const foc = i === this.foc;
      if (n.kind === 'ten') {
        const on = p.pos !== 'GK' && (p.tendency || 'balanced') === n.id;
        r.ctx.globalAlpha = p.pos === 'GK' ? 0.3 : 1;
        plate(r, n, { lit: foc || on, tone: on ? UI.sel : UI.panel, cut: 6, lift: 0.6, name: `ten ${n.id}` });
        glyph(r, n.id, n.x + n.w / 2 - 6, n.y + 2.5, 11, on ? TENDENCIES[n.id].color : foc ? UI.main : FAINT);
        r.ctx.globalAlpha = 1;
        return;
      }
      const label = n.action === 'sell' ? `Sell ${sellValue(p)}` : n.label;
      button(r, n, label, { focus: foc, primary: n.action === 'back', danger: n.action === 'sell', disabled: n.action === 'sell' && !canSell(g.run, p.uid).ok, size: 8.6 });
    });
    r.text(sent(this.msg) || (isTouch() ? (this.view ? 'Tap a player to look at him' : 'Tap: info    Tap again or drag: swap') : this.view ? 'Arrows or click: look at a player    {back}: back' : 'Drag or {ok}: swap    {prev} {next}: formation    {back}: back'), 6, 255, { bold: !!this.msg, c: this.msg ? C.text : C.dim, max: 294 });
    if (this.drag?.on) this.drawPlayerCard(r, this.shown(g, list[this.drag.i]), mouse.x - CW / 2, mouse.y - CH / 2, { role: drop ? drop.role : null, flex, picked: true });
    if (this.drag?.on) clearTips();
  },
};
