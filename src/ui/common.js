// Shared UI helpers and drawing routines used by every screen.
import { W } from './renderer.js';
import { C, D, UI, INK, WHITE, SLAB, LINE, FAINT, inkOf, slab } from './theme.js';
import { header, button, night, panel, shade, cutPath, gauge } from './chrome.js';
import { spring, stir } from './motion.js';
import { lite } from './quality.js';
import { RARITY_COLOR, RARITY_NAME } from '../data/players.js';
import { drawFlag } from './flags.js';
import { skillOf, RANKS } from '../data/skills.js';
import { EDITIONS } from '../data/editions.js';
import { slotsOf } from '../data/tactics.js';
import { STAT_NAME, STAT_HELP, PHYSICAL, SOFT, worthOf, coef, statKeys, boxText } from '../data/stats.js';
import { lookOf, LOOKS } from './look.js';
import { homeKit, keeperKit } from './kits.js';
import { figure } from './figure.js';
import { ball } from './manga.js';
import { bust } from './manga_people.js';
import { kindBadge } from './kind_icons.js';
import { kindOf } from '../data/skill_kinds.js';
import { tagChips } from './synergy_ui.js';
import { tip, skillTip, ED_NOTE, ED_SHORT } from './tips.js';

export { C, D, header, button, night, panel };
// for the strips where nine numbers share a line
export const STAT_TINY = { ...STAT_NAME, int: 'Interc.', tec: 'Tech.' };
// the stat a player is best at, coefficients aside: what a shop card shows
export const bestStat = (p) => statKeys(p).filter((k) => !PHYSICAL.includes(k)).reduce((a, k) => (p.stats[k] > p.stats[a] ? k : a));
export const KIND_COLOR = {
  match: '#e8ecff', elite: '#ff9a4a', lab: '#6ad0ff', rest: '#7aff8a', event: '#d28aff', wager: '#ff8ad8', market: '#c05aff', boss: '#ff5a5a',
};

// The clock of everything that shimmers. On a weak device it stands still, elsewhere it tells the loop to go on drawing.
export const now = () => { if (lite()) return 0.6; stir(); return performance.now() / 1000; };

// What you have to spend, in the top right corner of every screen of a run. The number swells for a moment when it changes.
export function coinsBar(g, r) {
  const shown = Math.round(g.coinsShown ?? g.run.coins), k = spring('coins', shown === g.run.coins ? 0 : 1, { settle: 0.2 }), { ctx } = r;
  slab(r, W - 76, 0, 80, 23, '#050914', { l: 7 });
  ctx.fillStyle = shade(ctx, 0, 22, UI.panel); ctx.beginPath(); ctx.moveTo(W - 74, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 21.6); ctx.lineTo(W - 80.5, 21.6); ctx.fill();
  r.rect(W - 80, 21.4, 80, 1.2, C.gold);
  coin(r, W - 63, 10.8, 6);
  r.text(shown, W - 9, 3 - k, { c: C.gold, align: 'right', size: 16 + k * 1.5, bold: true });
}

export function coin(r, x, y, rad) {
  r.circle(x, y, rad, '#6b430b');
  r.circle(x, y - rad * 0.08, rad * 0.9, '#f0ad2c');
  r.circle(x, y - rad * 0.08, rad * 0.66, '#ffd968');
  r.rect(x - rad * 0.14, y - rad * 0.48, rad * 0.28, rad * 0.8, '#a86c12');
}

// Key help along the bottom edge.
export const hints = (r, text, c = C.dim) => r.text(text, 12, 258, { c, size: 7 });

export const fmt = (v) => String(Math.round(v * 10) / 10);

const statTip = (r, k, v, x, y, w, h, hidden) => tip(r, { name: STAT_NAME[k], kind: PHYSICAL.includes(k) ? `x${coef(v).toFixed(2)}` : 'Stat', desc: STAT_HELP[k] + (v > SOFT.from && !PHYSICAL.includes(k) && !hidden ? ` Points above ${SOFT.from} count half: ${fmt(v)} plays like ${fmt(worthOf(v))}.` : '') }, x, y, w, h);

// The stats in three columns, each over the physical stat that multiplies it: Dribble and Tackle over Speed, Shot and
// Block over Power, Pass and Intercept over Technique. Keepers have Catch and Punch over the same three.
// `compact`: name and number on one line, for tight places. Returns where the next line would go.
export function statGrid(r, p, x, y, w, { rowH, size, dark = false, hl = null, stats = p.stats, compact = false } = {}) {
  const keeper = stats.cat > 0, rows = keeper ? [['cat', 'pun'], PHYSICAL] : [['dri', 'sho', 'pas'], ['tac', 'blk', 'int'], PHYSICAL];
  const h = rowH ?? (compact ? 9 : 17.5), z = size ?? (compact ? 8.5 : 9.8), cw = w / 3, last = rows.length - 1;
  const top = p.masked ? NaN : Math.max(...rows.slice(0, last).flat().map((k) => stats[k]));
  rows.forEach((row, j) => row.forEach((k, i) => {
    const X = x + i * cw, Y = y + j * h, phys = j === last, on = hl ? hl[k] !== undefined : stats[k] === top && !phys;
    const c = on ? (dark ? D.gold : C.text) : dark ? D.dim : C.dim, q = dark ? D.dim : C.dim;
    if (phys) r.rect(X, Y - 1, cw - 5, 0.7, dark ? '#ffffff44' : LINE);
    statTip(r, k, stats[k], X, Y, cw - 4, h, p.masked);
    if (compact) {
      r.text(STAT_NAME[k], X, Y + 0.8, { c: q, size: 6.8, max: cw - 22 });
      r.text(p.masked ? '?' : fmt(stats[k]), X + cw - 6, Y, { c, size: z, bold: true, align: 'right' });
      return;
    }
    const nw = r.text(p.masked ? '?' : fmt(stats[k]), X, Y, { c, size: z, bold: true, measure: true });
    if (phys && !p.masked && cw > nw + 24) r.text(`x${coef(stats[k]).toFixed(2)}`, X + nw + 3, Y + z * 0.32, { c: q, size: 6.5 });
    r.text(STAT_NAME[k], X, Y + z - 0.5, { c: q, size: 6.3, max: cw - 2 });
  }));
  return y + rows.length * h;
}

// "High balls +20%": what makes a player special in the box. Returns its width, 0 for everybody else.
export function boxTag(r, p, x, y, { max = 200 } = {}) {
  const list = boxText(p);
  if (!list.length) return 0;
  const t = list.length > 1 && p.box.high === p.box.low ? list[0].replace('High', 'High and low') : list.join(', '), w = Math.min(max, t.length * 3.9 + 9);
  cutPath(r.ctx, x, y, w, 9.5, 2.4); r.ctx.fillStyle = '#3a2a08'; r.ctx.fill();
  r.rect(x, y, 2, 7.2, D.gold);
  r.text(t, x + 5, y + 0.8, { c: D.gold, size: 7.2, bold: true, max: w - 7 });
  tip(r, { name: 'Strong in the box', kind: 'Special', desc: `${list.join(', ')} to everything he does for such a ball in the penalty box, attacking or defending.` }, x, y, w, 9.5);
  return w;
}

// returns where the next line would go
export function wrapped(r, text, x, y, maxChars, color = C.text, lh = 10) {
  const lines = r.wrap(text, maxChars);
  lines.forEach((l, i) => r.text(l, x, y + i * lh, { c: color }));
  return y + lines.length * lh;
}

export const squadLine = (p, i, formation) => `${slotsOf(formation)[i]?.role ?? 'BN'} ${p.name}`;

// Colour of an edition; poly cycles through the rainbow.
export function editionColor(ed, t = now()) {
  if (ed === 'poly') return `hsl(${Math.floor((t * 120) % 360)},90%,65%)`;
  return EDITIONS[ed]?.color ?? '#c8c8d8';
}

// Names take the colour of the rarity; the edition shows in the backdrop, aura and tag.
export const playerColor = (p) => RARITY_COLOR[p.rarity ?? 1];
export const rarityInk = (p) => ((p.rarity ?? 1) === 1 ? C.dim : inkOf(playerColor(p)));

// List-row icon: his face on the colour of his rarity.
export const avatarIcon = (p) => (r, x, y) => { r.rect(x - 7, y - 6.5, 14, 13, playerColor(p)); face(r, lookOf(p), shirtOf(p), x - 7, y - 6.5, 14, 13, { s: 0.13 }); };


// Player facts on paper: name, line of origin, his stats, Guts and tags, his strength in the box, skills.
// `note`: say under the skills what the edition gives. Returns where the next line would go.
export function drawCard(r, p, x, y, w, { showSkills = true, note = false } = {}) {
  const ed = p.edition && p.edition !== 'base' ? EDITIONS[p.edition] : null;
  r.text(p.name, x, y, { size: 10, bold: true, max: w - 14 });
  drawFlag(r, p.nation, x + w - 11, y + 1);
  const line = r.text(`${p.pos}, ${RARITY_NAME[p.rarity ?? 1].toLowerCase()}`, x, y + 12, { c: rarityInk(p), size: 7.5, measure: true });
  if (ed) tip(r, { name: ed.name[0] + ed.name.slice(1).toLowerCase(), kind: 'Edition', desc: ED_NOTE[p.edition] }, x + line + 5, y + 11, 24, 10);
  if (ed) r.text(ed.name[0] + ed.name.slice(1).toLowerCase(), x + line + 5, y + 12, { c: inkOf(editionColor(p.edition)), size: 7.5, bold: true });
  statGrid(r, p, x, y + 23, w);
  const keeper = p.stats.cat > 0, gy = y + (keeper ? 59 : 75.5);
  if (p.guts) r.text(`${p.guts} guts`, x, gy + 1, { c: C.dim, size: 7.5 });
  tagChips(r, p.tags, x + w, gy, { icons: w < 120 });
  if (!showSkills) return gy + 11;
  let yy = gy + 11;
  if (boxTag(r, p, x, yy, { max: w })) yy += 11;
  const free = new Set(p.freeSkills || []);
  if (!p.skills.length) { r.text('No skills yet', x, yy, { c: FAINT, size: 7.5 }); yy += 9.5; }
  const cols = w < 110 && p.skills.length < 3 ? 1 : 2, cw = w / cols; // two by two: four slots take two lines
  p.skills.forEach((id, i) => {
    const s = skillOf(p, id), sx = x + (i % cols) * cw, sy = yy + Math.floor(i / cols) * 9.5;
    kindBadge(r, kindOf(s), sx, sy + 0.5, 8.6, { rim: RANKS[s.rank].color });
    tip(r, skillTip(p, id), sx, sy, cw - 2, 9.5);
    const nw = r.text(s.name, sx + 11, sy, { c: free.has(id) ? inkOf(editionColor(p.edition)) : C.text, bold: !!s.signature, size: 8, max: cw - 28, measure: true });
    r.text(s.rank, sx + 13 + nw, sy + 1, { c: inkOf(RANKS[s.rank].color), bold: true, size: 6.5 });
  });
  yy += Math.ceil(p.skills.length / cols) * 9.5;
  if (note && ed) { r.text(ED_SHORT[p.edition], x, yy, { c: inkOf(editionColor(p.edition)), size: 7.5, bold: true, max: w }); yy += 9.5; }
  return yy;
}

// ---- the footballer used on the pitch, title, map and cards (drawn by figure.js) ----
// `look` (see look.js) gives every player their own skin / hair / build / boots / accessory;
// `edition` adds an aura (foil: icy glint, holo: purple orbiting sparkles, poly: rainbow aura + star crown).
const DEF_LOOK = LOOKS.fw5; // the striker of the title screen

function spark(r, x, y, col, s = 1) {
  r.rect(x, y, 1, 1, col);
  if (s > 0.5) {
    r.rect(x - 1, y, 1, 1, col);
    r.rect(x + 1, y, 1, 1, col);
    r.rect(x, y - 1, 1, 1, col);
    r.rect(x, y + 1, 1, 1, col);
  }
}

function auraBack(r, x, y, ed) {
  const t = now();
  const ctx = r.ctx;
  ctx.save();
  if (ed === 'foil') {
    ctx.globalAlpha = 0.16 + 0.05 * Math.sin(t * 3);
    r.circle(x, y - 1, 10, '#9ad8ff');
    ctx.globalAlpha = 0.5;
    r.circle(x, y - 1, 10, '#9ad8ff', false);
  } else if (ed === 'holo') {
    ctx.globalAlpha = 0.2 + 0.07 * Math.sin(t * 4);
    r.circle(x, y - 1, 11, '#d28aff');
    ctx.globalAlpha = 0.65;
    r.circle(x, y - 1, 11, '#e8baff', false);
    r.circle(x, y - 1, 8.5, '#b070ff', false);
  } else {
    ctx.globalAlpha = 0.24;
    r.circle(x, y - 1, 12, `hsl(${Math.floor((t * 140) % 360)},95%,60%)`);
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + t * 1.5;
      r.rect(x + Math.cos(a) * 12 - 0.5, y - 1 + Math.sin(a) * 12 - 0.5, 1.2, 1.2, `hsl(${Math.floor((t * 140 + i * 36) % 360)},95%,65%)`);
    }
  }
  ctx.restore();
}

function auraFront(r, x, y, ed) {
  const t = now();
  if (ed === 'foil') {
    if (Math.sin(t * 2.4) > 0.55) spark(r, x + 5, y - 6, '#ffffff', 1);
  } else if (ed === 'holo') {
    for (let i = 0; i < 2; i++) {
      const a = t * 2.2 + i * Math.PI;
      spark(r, Math.round(x + Math.cos(a) * 9), Math.round(y - 2 + Math.sin(a) * 8), i ? '#ffffff' : '#f0c8ff', Math.sin(t * 8 + i) > 0 ? 1 : 0);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const a = t * 2.6 + (i * Math.PI * 2) / 3;
      spark(r, Math.round(x + Math.cos(a) * 10), Math.round(y - 2 + Math.sin(a) * 9), `hsl(${Math.floor((t * 200 + i * 120) % 360)},100%,75%)`, Math.sin(t * 9 + i) > -0.2 ? 1 : 0);
    }
    // star crown
    const p = 0.6 + 0.4 * Math.sin(t * 6);
    r.rect(x - 0.5, y - 12, 1, 1, '#fff6a0');
    r.rect(x - 1.5, y - 11, 3, 1, '#ffd24a');
    r.rect(x - 0.5, y - 10.5 + (p > 0.8 ? -0.3 : 0), 1, 1, '#ffb020');
  }
}

// A full-body player around (x, y): the soles stand 6 units below, the hair ends about 12 above. `look.flat`
// turns him into a silhouette of that colour. Poses: see figure.js.
export function sprite(r, x, y, col, { frame = 0, age = null, dir = 1, pose = 'stand', look = null, edition = 'base', noShadow = false } = {}) {
  const { ctx } = r, ed = edition && edition !== 'base' ? edition : null;
  if (!noShadow) r.rect(x - 5, y + 5.6, 10, 1, 'rgba(0,0,0,0.3)');
  if (ed) auraBack(r, x, y - 2, ed);
  ctx.save();
  ctx.translate(x, pose === 'jump' ? y - 5 : y);
  if (dir < 0) ctx.scale(-1, 1);
  figure(ctx, look || DEF_LOOK, col, pose, frame, age);
  ctx.restore();
  if (ed) auraFront(r, x, y - 2, ed);
}

// A round ball, turned by `rot`.
export const football = (r, x, y, rad, rot) => ball(r.ctx, x, y, rad, rot);

const CARD_BG = { 1: ['#8796b3', '#5c6b8a'], 2: ['#3f9bff', '#1d56cf'], 3: ['#b05cff', '#6426c4'], 4: ['#ffd04a', '#e8890c'] };
// The colour behind a player. The moving effect of an edition is `editionSheen`, drawn over the figure.
export function backdrop(r, x, y, w, h, { edition = 'base', rarity = 1 } = {}) {
  const ctx = r.ctx;
  const t = !ctx.canvas.base && (edition === 'poly' || (edition === 'base' && rarity >= 4)) ? now() : 0.6;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (edition === 'foil') { g.addColorStop(0, '#a9dcfa'); g.addColorStop(1, '#4f9fd6'); }
  else if (edition === 'holo') { g.addColorStop(0, '#f07ac8'); g.addColorStop(1, '#6a3cc8'); }
  else if (edition === 'poly') {
    const h0 = Math.floor((t * 50) % 360);
    g.addColorStop(0, `hsl(${h0},70%,42%)`); g.addColorStop(0.5, `hsl(${(h0 + 70) % 360},70%,35%)`); g.addColorStop(1, `hsl(${(h0 + 150) % 360},70%,25%)`);
  } else { g.addColorStop(0, CARD_BG[rarity][0]); g.addColorStop(1, CARD_BG[rarity][1]); }
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  if (edition === 'base') { // a second tone, cut on the diagonal
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    for (const [a, b] of [[0.05, 0.3], [0.42, 0.5], [0.62, 0.98]]) { ctx.beginPath(); ctx.moveTo(x + w * a, y); ctx.lineTo(x + w * b, y); ctx.lineTo(x + w * b - h * 0.55, y + h); ctx.lineTo(x + w * a - h * 0.55, y + h); ctx.fill(); }
  }
  if (edition === 'base' && rarity >= 3) {
    ctx.globalAlpha = 0.14;
    if (rarity >= 4) { // legendary: slow rays
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + t * 0.25, R = w + h;
        ctx.beginPath(); ctx.moveTo(x + w / 2, y + h * 0.6);
        ctx.lineTo(x + w / 2 + Math.cos(a) * R, y + h * 0.6 + Math.sin(a) * R);
        ctx.lineTo(x + w / 2 + Math.cos(a + 0.3) * R, y + h * 0.6 + Math.sin(a + 0.3) * R); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---- editions: what makes a foil, holo or poly card stand out ----
const ED_RING = {
  foil: ['#ffffff', '#6cc4ff', '#d8f1ff', '#2f8fdc', '#ffffff'],
  holo: ['#ff8af0', '#8a4dff', '#5ae0ff', '#c46bff', '#ff8af0'],
  poly: ['#ff5a5a', '#ffd23a', '#5ae07a', '#4ab8ff', '#c46bff', '#ff5a5a'],
};
export const editionName = (id) => EDITIONS[id].name[0] + EDITIONS[id].name.slice(1).toLowerCase();

// A shining frame whose colours run around the card, with a soft glow outside.
export function editionFrame(r, x, y, w, h, edition, { size = 2 } = {}) {
  if (!ED_RING[edition]) return;
  const { ctx } = r, t = now(), g = ctx.createConicGradient(t * (edition === 'foil' ? 1.1 : 1.8), x + w / 2, y + h / 2);
  ED_RING[edition].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c));
  ctx.save();
  ctx.strokeStyle = g;
  const a = ctx.globalAlpha;
  for (const [grow, alpha] of [[2.4, 0.22 + 0.1 * Math.sin(t * 3)], [1.2, 0.45]]) {
    ctx.globalAlpha = a * alpha;
    ctx.lineWidth = size + grow * 1.6;
    ctx.strokeRect(x - grow / 2, y - grow / 2, w + grow, h + grow);
  }
  ctx.globalAlpha = a;
  ctx.lineWidth = size;
  ctx.strokeRect(x + size / 2, y + size / 2, w - size, h - size);
  ctx.restore();
}

// The effect printed over the whole card, a different one per edition (the cards carry no name of it):
// foil = cold metal with flowing silver streaks, holo = a grid of diamonds glinting pink to cyan,
// poly = the picture itself runs through the rainbow in slow waves. `paper`: for a white card with text on it.
// Full strength behind a player, only `OVER` on top of him, so that his face stays clear.
export const OVER = 0.22;
export function editionSheen(r, x, y, w, h, edition, { paper = false, k = paper ? 0.4 : 1 } = {}) {
  if (!ED_RING[edition]) return;
  const { ctx } = r, t = now(), a = ctx.globalAlpha;
  const paint = (mode, alpha, fill) => { ctx.globalCompositeOperation = paper ? 'multiply' : mode; ctx.globalAlpha = a * alpha * k; ctx.fillStyle = fill; };
  // a slanted band with wavy edges
  const wave = (x0, bw, amp, len, phase) => {
    const at = (yy) => x0 + (h - yy) * 0.35 + Math.sin(yy / len + phase) * amp;
    ctx.beginPath();
    for (let yy = 0; yy <= h + 3; yy += 3) ctx.lineTo(x + at(yy), y + yy);
    for (let yy = h + 3; yy >= 0; yy -= 3) ctx.lineTo(x + at(yy) + bw, y + yy);
    ctx.fill();
  };
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (edition === 'foil') {
    paint('soft-light', 0.75, '#3aa0ff');
    ctx.fillRect(x, y, w, h);
    const span = w + h * 0.35 + 24;
    for (let i = 0; i * 9 < span; i++) {
      paint('screen', 0.2 + 0.16 * Math.sin(t * 1.6 + i * 2.1), paper ? '#8fcaf5' : i % 3 ? '#7cc4ff' : '#ffffff');
      wave(((i * 9 + t * 5) % span) - h * 0.35 - 12, i % 3 ? 4 : 1.6, 2.6, 6, t * 0.9 + i);
    }
    paint('screen', 0.55, paper ? '#8fcaf5' : '#ffffff');
    wave(((t * 38) % (span * 2.2)) - h * 0.35 - 12, 5, 0, 6, 0); // the glint
  } else if (edition === 'holo') {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${255 + 70 * Math.sin(i * 1.3 - t * 1.4)},100%,68%)`); // cyan to pink
    paint('hard-light', 0.3, g);
    ctx.fillRect(x, y, w, h);
    const d = 7;
    for (let row = -1; row * d / 2 < h + d; row++) for (let c = -1; c * d < w + d; c++) {
      const cx = c * d + (row % 2 ? d / 2 : 0), cy = row * d / 2, glow = Math.sin((cx + cy) * 0.13 - t * 2.4);
      if (glow < 0.1) continue;
      paint('screen', glow * 0.5, (c + row) % 2 ? '#ff7ad0' : '#5ae6ff');
      ctx.beginPath(); ctx.moveTo(x + cx, y + cy - d / 2 + 0.5); ctx.lineTo(x + cx + d / 2 - 0.5, y + cy); ctx.lineTo(x + cx, y + cy + d / 2 - 0.5); ctx.lineTo(x + cx - d / 2 + 0.5, y + cy); ctx.fill();
    }
  } else {
    const bw = Math.max(5, w / 9), n = Math.ceil((w + h * 0.35 + 24) / bw) + 1;
    for (const [mode, alpha] of paper ? [['multiply', 0.55]] : [['color', 0.6], ['overlay', 0.4]]) for (let i = 0; i < n; i++) {
      paint(mode, alpha, `hsl(${(i * 34 + t * 60) % 360},95%,${paper ? 75 : 55}%)`);
      wave(i * bw - h * 0.35 - 12, bw + 0.3, 5, 9, t * 0.8);
    }
  }
  ctx.restore();
}

// The name of an edition on a tag in the same colours. For info panels, never on a card.
export function editionTag(r, x, y, edition, { w = 24, h = 9 } = {}) {
  if (!ED_RING[edition]) return;
  const { ctx } = r, g = ctx.createLinearGradient(x, y, x + w, y), c = { foil: ['#bfe6ff', '#6cc4ff'], holo: ['#f0a8ff', '#b58aff'], poly: ['#ffb05a', '#ffe45a', '#7cf0a0'] }[edition];
  c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v));
  r.rect(x - 0.7, y - 0.7, w + 1.4, h + 1.4, INK);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  r.text(editionName(edition), x + w / 2, y + h / 2 - 4, { c: INK, bold: true, size: 7.5, align: 'center', max: w - 2 });
}

// A formation as a small pitch with a dot per player, attack to the top.
export function shapeIcon(r, id, x, y, size, edition = 'base') {
  r.rect(x, y, size, size, '#1b6a3c');
  r.rect(x, y + size * 0.48, size, size / 40, '#ffffff55');
  for (const s of slotsOf(id)) {
    const px = x + size * (0.5 + ((s.y - 16) / 32) * 0.95), py = y + size * (0.9 - ((s.p - 4) / 58) * 0.78);
    r.circle(px, py, size / 15, s.role === 'GK' ? '#ffd24a' : WHITE);
  }
  editionFrame(r, x, y, size, size, edition, { size: Math.max(1.2, size / 18) });
}

// a seat of the bench
export function seatIcon(r, x, y, size) {
  const k = size / 24, b = (...a) => r.rect(x + a[0] * k, y + a[1] * k, a[2] * k, a[3] * k, a[4]);
  r.rect(x, y, size, size, UI.deep);
  b(3, 6, 18, 6, '#e0a45a'); b(3, 14, 18, 3, '#c98a40'); b(5, 17, 2, 4, '#dfe4db'); b(17, 17, 2, 4, '#dfe4db'); b(5, 12, 2, 2, '#dfe4db'); b(17, 12, 2, 2, '#dfe4db');
}

const shirtOf = (p) => p.kit || (p.pos === 'GK' ? keeperKit() : homeKit());

// Head and shoulders in a box: the same drawing as in the cutscenes. `s` = size, `cy` = height of the face.
export function face(r, look, kit, x, y, w, h, { s = h / 138, cx = 0.5, cy = 0.59, mood = 'set', flip = false } = {}) {
  const { ctx } = r;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x + w * cx, y + h * cy);
  ctx.scale(flip ? -s : s, s);
  bust(ctx, look, mood, kit);
  ctx.restore();
}

// Portrait of a player on his backdrop. A wide box also shows him in action.
export function portrait(r, p, x, y, w, h) {
  backdrop(r, x, y, w, h, { edition: p.edition || 'base', rarity: p.rarity || 1 });
  editionSheen(r, x, y, w, h, p.edition);
  const look = lookOf(p), kit = shirtOf(p), wide = w > h * 2.2, { ctx } = r;
  if (wide) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.translate(x + w * 0.7, y + h * 0.76);
    ctx.scale(h / 17, h / 17);
    sprite(r, 0, 0, kit, { pose: { GK: 'ready', FW: 'kick' }[p.pos] ?? 'run', frame: 2, look, noShadow: true });
    ctx.restore();
  }
  face(r, look, kit, x, y, w, h, { cx: wide ? 0.28 : 0.5 });
  editionSheen(r, x, y, w, h, p.edition, { k: OVER });
}

// Every stat with its name, used ones marked with their weight or, for a physical one, the coefficient it gives; then
// Guts (form, cost of the command) and skills. The full view behind F in a match.
export function statCard(r, p, x, y, w, { hl = {}, form = 1, cost = 0, head = p.name, color = C.text } = {}) {
  r.text(head, x, y, { c: color, bold: true, size: 11, max: w });
  const keys = statKeys(p);
  keys.forEach((k, i) => {
    const yy = y + 15 + i * 8.7, used = hl[k] !== undefined, v = p.masked ? 0 : p.stats[k], phys = PHYSICAL.includes(k);
    if (used) r.rect(x - 3, yy - 0.5, w + 6, 8.7, SLAB);
    r.text(STAT_NAME[k], x, yy, { c: C.text, bold: used, size: 7.6 });
    gauge(r, x + 42, yy + 3, w - 88, 3, v / 20, used ? C.gold : '#7d90b8');
    r.text(p.masked ? '?' : fmt(v), x + w - 22, yy, { align: 'right', bold: true });
    if (phys || used) r.text(phys ? `x${coef(v).toFixed(2)}` : hl[k] === 1 ? 'used' : `x${hl[k]}`, x + w, yy, { c: C.dim, align: 'right', size: 7.2 });
  });
  const gy = y + 17 + keys.length * 8.7;
  r.text('Guts', x, gy);
  gauge(r, x + 42, gy + 3, w - 88, 3, p.maxGuts ? p.guts / p.maxGuts : 1, p.guts < p.maxGuts * 0.3 ? C.red : C.green);
  r.text(`${p.guts}/${p.maxGuts}`, x + w - 14, gy, { align: 'right', bold: true });
  if (cost) r.text(`-${cost}`, x + w, gy, { c: cost > p.guts ? C.red : C.dim, align: 'right' });
  const names = [...boxText(p), ...p.skills.map((id) => skillOf(p, id).name)];
  r.wrap(names.length ? names.join(', ') : 'No skills', Math.floor(w / 3.7)).slice(0, 2).forEach((l, i) => r.text(l, x, gy + 10 + i * 8, { c: C.dim, size: 7.2, max: w }));
  if (form < 0.995) r.text(`Tired: power x${form.toFixed(2)}`, x, gy + 27, { c: form < 0.8 ? C.red : C.gold, bold: true, size: 7.5 });
}
