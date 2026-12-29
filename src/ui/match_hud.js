// What a match has to say, drawn: the panel after an exchange, half time and full time. It only reads the
// match. None of it is ever drawn on the pitch (user's rule): news belongs in the lower third.
import { W, H } from './renderer.js';
import { C, UI, WHITE, LINE, sent } from './theme.js';
import { panel, chip, display, rays, shade, night, sideTone } from './chrome.js';
import { enter, pop, reduced } from './motion.js';
import { sprite, coin } from './common.js';
import { kindGlyph } from './kind_icons.js';
import { star, drawIcon } from './icons.js';
import { lookOf } from './look.js';
import { homeKit, keeperKit } from './kits.js';
import { scorersOf } from './notices.js';

const TONES = { // [ground, letters, light]
  goal: [['#6b4708', '#1d1204'], UI.gold, C.gold], attack: [['#23407c', '#0b1430'], ['#ffffff', '#ffd98a'], '#ff9a4a'], defend: [['#1c4a4a', '#0a1a26'], ['#ffffff', '#9fe6d6'], '#5ad0c0'],
  warn: [['#5e1c2c', '#1b0a16'], ['#ffffff', '#ffb3a6'], C.red], lost: [['#4a1626', '#12060e'], ['#ffffff', '#ff9c8c'], C.red],
};
const toneOf = (n) => TONES[n.tone === 'goal' && !n.good ? 'lost' : n.tone] ?? TONES.attack;

function mark(r, good, x, y, rad) { // a tick for you, a cross against you
  const { ctx } = r, q = rad * 0.34;
  r.circle(x, y, rad + 1, '#050914'); r.circle(x, y, rad, good ? '#2fae5b' : '#d8412f');
  ctx.save();
  ctx.strokeStyle = WHITE; ctx.lineWidth = rad * 0.36; ctx.lineCap = 'round'; ctx.beginPath();
  if (good) { ctx.moveTo(x - rad * 0.45, y); ctx.lineTo(x - rad * 0.1, y + rad * 0.36); ctx.lineTo(x + rad * 0.48, y - rad * 0.36); } else { ctx.moveTo(x - q, y - q); ctx.lineTo(x + q, y + q); ctx.moveTo(x + q, y - q); ctx.lineTo(x - q, y + q); }
  ctx.stroke(); ctx.restore();
}

// The lower third after an exchange: what happened, who against whom, what it means for you. `t` = seconds since it was decided.
export function drawOutcome(r, n, t, { lines = [], y = 186, score = null } = {}) {
  const { ctx } = r, h = H - y, [ground, ink, light] = toneOf(n), loud = n.rank === 3, k = pop(t, loud ? 0.36 : 0.24), a = enter(t, 0.16), x = 124;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, y, W, h); ctx.clip();
  ctx.fillStyle = shade(ctx, y, h, ground); ctx.fillRect(0, y, W, h);
  if (loud) rays(r, 60, y + h / 2, t * 3, light, { alpha: 0.2, n: 14 });
  // the sign of the event on a slanted block in the colour of the side that did it
  const bw = 104 * a, z = (loud ? 60 : 50) * Math.max(0.2, k);
  ctx.fillStyle = shade(ctx, y, h, n.tone === 'goal' && n.good ? UI.gold : sideTone(n.side === 'home')); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(bw + 14, y); ctx.lineTo(bw - 12, H); ctx.lineTo(0, H); ctx.fill();
  ctx.fillStyle = light; ctx.beginPath(); ctx.moveTo(bw + 14, y); ctx.lineTo(bw + 17.5, y); ctx.lineTo(bw - 8.5, H); ctx.lineTo(bw - 12, H); ctx.fill();
  kindGlyph(r, n.icon, 47 - z / 2, y + h / 2 - z / 2, z);
  display(r, n.title, x, y + (loud ? 5 : 8), loud ? 33 : n.rank === 2 ? 27 : 21, { fill: ink, max: score || n.verdict ? 220 : 330, k: 0.6 + 0.4 * k });
  // the winner first
  const ny = y + (loud ? 44 : 41);
  let nx = x + 1;
  if (n.who) nx += r.text(n.who, nx, ny, { size: 10, bold: true, measure: true, max: 120 }) + 6;
  if (n.skill) nx += chip(r, n.skill, nx, ny + 1.6, { color: '#4b2f86', c: '#ecdcff', h: 10.5 }) + 6;
  if (n.foe && n.tone !== 'goal') r.text(`against ${n.foe}`, nx, ny + 1.2, { c: C.dim, size: 8.4, max: Math.max(40, 340 - nx) });
  lines.slice(0, 2).forEach((l, i) => r.text(l, x + 1, ny + 15 + i * 10, { c: C.dim, size: 8, max: 330 }));
  if (score) display(r, score, W - 16, y + 12, 40 * (0.7 + 0.3 * k), { align: 'right', fill: n.good ? UI.gold : ['#ffffff', '#ffb3a6'] });
  else if (n.verdict) {
    const w = Math.max(78, n.verdict.length * 4.9 + 30), X = W - 10 - w * a;
    panel(r, X, y + 12, w, 19, { tone: n.gain ? ['#1f6a4a', '#0f3a2a'] : ['#6b2030', '#380f1a'], edge: n.gain ? C.green : C.red, cut: 5 });
    mark(r, n.gain, X + 12, y + 21.5, 5.6);
    r.text(n.verdict, X + 22, y + 16.4, { size: 8.8, bold: true, max: w - 26 });
  }
  r.rect(0, y, W, 1.4, light);
  r.text('{hold}: skip', W - 10, 258, { c: C.dim, align: 'right', size: 7 });
  ctx.restore();
}

// ---- half time, full time ----

// Both sides and the score on one slanted band; `t` = seconds since it came up
function band(r, m, y, h, t, title) {
  const { ctx } = r, k = enter(t, 0.28), mid = W / 2;
  r.rect(0, y + 3, W, h, 'rgba(3,6,14,0.5)');
  for (const home of [true, false]) {
    const off = (1 - k) * (home ? -200 : 200);
    ctx.fillStyle = shade(ctx, y, h, sideTone(home)); ctx.beginPath();
    if (home) { ctx.moveTo(0, y); ctx.lineTo(182 + off, y); ctx.lineTo(148 + off, y + h); ctx.lineTo(0, y + h); } else { ctx.moveTo(W, y); ctx.lineTo(332 + off, y); ctx.lineTo(298 + off, y + h); ctx.lineTo(W, y + h); }
    ctx.fill();
  }
  ctx.fillStyle = shade(ctx, y, h, ['#16203f', '#050914']); ctx.beginPath(); ctx.moveTo(182, y); ctx.lineTo(332, y); ctx.lineTo(298, y + h); ctx.lineTo(148, y + h); ctx.fill();
  ctx.fillStyle = shade(ctx, y, h, UI.gold);
  for (const X of [180, 330]) { ctx.beginPath(); ctx.moveTo(X, y); ctx.lineTo(X + 3, y); ctx.lineTo(X - 31, y + h); ctx.lineTo(X - 34, y + h); ctx.fill(); }
  r.rect(0, y, W, 1, 'rgba(255,255,255,0.35)');
  r.text('You', 16, y + h / 2 - 13, { size: 21, bold: true });
  r.text(m.away.name, W - 14, y + h / 2 - 12, { size: 19, bold: true, align: 'right', max: 134 });
  chip(r, title, mid, y + 4, { color: C.gold, align: 'center', h: 11, size: 8 });
  display(r, `${m.score.home} - ${m.score.away}`, mid, y + h / 2 - 14, 42 * (0.7 + 0.3 * pop(t - 0.1, 0.36)), { align: 'center', fill: ['#ffffff', '#ffe7a8'] });
}

export const drawHalfTime = (r, m, t) => band(r, m, 74, 92, t, 'Half time');

// The end of a match takes the whole screen. `pay` = matchPay() of run.js, `wager` = { hit, pays, name } or null,
// `kind` of the match, `stage` and `floor` of it, `floors` before the boss.
export function drawFullTime(r, m, t, { pay, wager, kind, stage, floor, floors }) {
  const { ctx } = r, win = m.winner === 'home', S = scorersOf(m);
  night(r, win ? '#d99a1c' : '#7a2030');
  rays(r, W / 2, 44, t, win ? C.gold : '#ff5a4a', { alpha: win ? 0.15 : 0.07, n: 18 });
  const cap = m.home.field.find((p, i) => i && !p.off) ?? m.home.field[0];
  for (const d of [-1, 1]) { // your men take it their way
    const p = d < 0 ? cap : m.home.field[0];
    ctx.save(); ctx.translate(W / 2 + d * 176, 50 - (win && !reduced() ? Math.abs(Math.sin(t * 5 + d)) * 5 : 0)); ctx.scale(d * -3.1, 3.1);
    sprite(r, 0, 0, p.pos === 'GK' ? keeperKit() : homeKit(), { pose: win ? 'cheer' : 'stand', look: lookOf(p), noShadow: true }); ctx.restore();
  }
  display(r, win ? 'VICTORY' : 'DEFEAT', W / 2, 5, 44, { align: 'center', fill: win ? UI.gold : ['#ffffff', '#ff8a78'], k: 0.7 + 0.3 * pop(t, 0.4) });
  const how = m.forfeit ? 'The match was abandoned' : m.mercy !== undefined ? 'The referee stopped the match early' : m.pens ? `Level after full time, ${m.pens.home} - ${m.pens.away} on penalties` : win ? { boss: 'The boss of the stage is beaten', elite: 'An elite team is beaten' }[kind] ?? 'You are through' : 'Lose one match and the run is over';
  r.text(how, W / 2, 55, { c: win ? C.text : '#ffc0b6', size: 9.5, align: 'center', bold: true });
  band(r, m, 72, 62, t, m.pens ? 'Draw, then penalties' : m.forfeit ? 'Abandoned' : 'Full time');
  const names = (list) => list.map((s) => `${s.name.split(' ').pop()}${s.n > 1 ? ` x${s.n}` : ''}`).join(', ');
  for (const [side, x, align] of [['home', 14, 'left'], ['away', W - 14, 'right']]) if (S[side].length) r.text(names(S[side]), x, 138, { c: C.dim, size: 8, align, max: 200 });
  const a = enter(t - 0.35, 0.25), y = 152 + (1 - a) * 12;
  ctx.save(); ctx.globalAlpha = a;
  panel(r, 12, y, 220, 78, { cut: 10, shadow: 3, top: win ? C.gold : C.red });
  if (win) { // what it is worth
    coin(r, 33, y + 31, 10);
    display(r, `+${Math.round(pay.coins * enter(t - 0.5, 0.8))}`, 49, y + 15, 31);
    r.text('coins', 51, y + 46, { c: C.dim, size: 7.6 });
    [[{ boss: 'Boss', elite: 'Elite win' }[kind] ?? 'Win', pay.base], ['Goals', pay.goals], ['Bonuses', pay.extra], ['Early finish', m.mercy ?? 0]].filter(([, v]) => v)
      .forEach(([w, v], i) => { r.text(w, 134, y + 9 + i * 12, { c: C.dim, size: 8 }); r.text(`${v > 0 ? '+' : ''}${v}`, 222, y + 9 + i * 12, { size: 8.4, bold: true, align: 'right' }); });
    if (wager) r.text(wager.hit ? `Bet won: +${wager.pays} coins` : `Bet lost: ${sent(wager.name)}`, 22, y + 61, { c: wager.hit ? C.green : C.red, size: 8.6, bold: true, max: 200 });
  } else {
    r.text('The run ends here', 22, y + 10, { size: 13, bold: true });
    r.wrap('Every win, boss and goal of this run pays Fame. Spend it in the club and come back stronger.', 48).forEach((l, i) => r.text(l, 22, y + 32 + i * 10.5, { c: C.dim, size: 8.5, max: 202 }));
  }
  // the way ahead
  panel(r, 242, y, 226, 78, { cut: 10, shadow: 3 });
  r.text(`Stage ${stage + 1} of 5`, 252, y + 8, { c: C.dim, size: 8 });
  const step = 196 / floors, at = kind === 'boss' ? floors : floor, X = (i) => 257 + i * step, ly = y + 34;
  r.rect(X(0), ly - 1, step * floors, 2, LINE); r.rect(X(0), ly - 1, step * at, 2, win ? C.gold : C.red);
  for (let i = 0; i <= floors; i++) {
    const last = i === floors, rad = last ? 8.5 : 5;
    r.circle(X(i), ly, rad + 1.4, '#050914'); r.circle(X(i), ly, rad, i < at || (i === at && win) ? '#2fae5b' : i === at ? '#d8412f' : '#2a3557');
    if (last) drawIcon(r, 'node_boss', X(i) - 6.5, ly - 6.5, 13);
  }
  if (win) star(ctx, 257, y + 63, 4.6);
  r.text(!win ? 'Out of the cup' : kind === 'boss' && stage === 4 ? 'Next: the cup is yours' : { boss: 'Next: the boss pack and a perk', elite: 'Next: an elite pack and a relic' }[kind] ?? 'Next: open your pack', win ? 267 : 252, y + 58, { size: 9.6, bold: true, c: win ? C.gold : C.red, max: 190 });
  ctx.restore();
}
