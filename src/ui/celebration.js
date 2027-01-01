// The breather after a goal of yours, as a manga page: the scorer runs to the stand, a splash of him and the
// crowd, then a panel for every teammate who piles in. Only for show.
import { D, INK, WHITE, PAPER, accent, onAccent, title } from './theme.js';
import { homeKit, keeperKit, kitMain } from './kits.js';
import { lookOf, SKINS, HAIRS } from './look.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { view } from './renderer.js';
import { DUR, SKIP_AFTER, SPLASH_AT, MATES_AT, moveFor, mateK, meaning } from './celebration_timeline.js';
import { PANEL_Y, clamp01, beat, slam, noise, focusLines, speedLines, tone, panel, path, stamp, shout, limb, person, jitter, lowerThird } from './manga.js';
import { arm, fist, openHand, pointing, bust } from './manga_people.js';

const HAIR = Object.values(HAIRS).slice(0, 5);
const kitOf = (p) => (p.pos === 'GK' ? keeperKit() : homeKit());

export function startCelebration(m, res, before) {
  const scorer = m.home.field[res.carrierIdx];
  audio.play('crowd');
  return {
    t: 0, scorer, score: { ...m.score }, note: meaning(before, m.score), fired: new Set(),
    move: moveFor(scorer.name, m.score.home),
    mates: m.home.field.filter((p) => p !== scorer && p.pos !== 'GK' && !p.off),
  };
}

export const canSkip = (c) => c.t >= SKIP_AFTER;

// returns true when it is over
export function updateCelebration(c, dt) {
  c.t += dt;
  const at = (t, name, fn) => { if (c.t >= t && !c.fired.has(name)) { c.fired.add(name); fn(); } };
  const paper = (x) => fx.burst(x, 6, { n: 26, colors: [accent(), kitMain(homeKit()), WHITE, D.gold], speed: 70, life: 2, gravity: 55, size: 2.4 });
  at(SPLASH_AT, 'splash', () => { audio.play('smash'); audio.play('crowd'); fx.flash('#ffffff', 0.18); fx.shake(4, 0.3); paper(100); paper(240); paper(380); });
  c.mates.forEach((p, i) => at(MATES_AT + i * 0.22 + 0.1, `m${i}`, () => { audio.play('block'); fx.shake(2, 0.12); }));
  at(MATES_AT + 0.6, 'more', () => { paper(90); paper(330); });
  return c.t >= DUR;
}

// Rows of fans on their feet, inked like everybody else; the front row is the biggest.
const KINDS = 24; // different fans
function fans(ctx, x0, w, y0, y1, t, rows = 4) {
  const kit = homeKit(), team = [accent(), kitMain(kit), kit.alt].join();
  for (let j = 0; j < rows; j++) {
    const s = 0.75 + (j / Math.max(1, rows - 1)) * 0.6, gap = 25 * s, y = y0 + ((y1 - y0) * (j + 0.4)) / rows;
    for (let i = -1; i <= w / gap + 1; i++) {
      const n = Math.floor(noise(i, j) * KINDS), b = noise(i + 57, j);
      const hop = Math.abs(Math.sin(t * (5 + b * 2.5) + n)) * 7 * s;
      ctx.save();
      ctx.translate(x0 + (i + (j % 2) / 2) * gap, y - hop);
      ctx.scale(s, s);
      stamp(ctx, `fan${n},${team}`, -21, -20, 42, 72, s, (c) => fan(c, n, kit));
      ctx.restore();
    }
  }
}

function fan(ctx, n, kit) {
  const a = noise(n, 3), b = noise(n, 11), shirts = [accent(), accent(), kitMain(kit), kit.alt, '#d9ddd6', '#39443e'];
  const skin = SKINS[Math.floor(b * SKINS.length)], hair = HAIR[Math.floor(a * 53) % HAIR.length], shirt = shirts[n % shirts.length], dark = 'rgba(16,16,40,0.34)';
  const shape = (pts, c, w = 1.3) => { path(ctx, pts); ctx.fillStyle = c; ctx.fill(); if (w) { ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.stroke(); } };
  ctx.lineJoin = 'round';
  if (b > 0.25) for (const d of [-1, 1]) { // arms up: bare forearm, short sleeve, fist
    const x = 13 + a * 3, y = -9 - b * 6;
    shape([[d * 9, 9], [d * (x - 2), y + 4], [d * (x + 2), y + 4], [d * 14, 12]], skin);
    shape([[d * (x - 2.8), y + 5], [d * (x - 2.6), y - 1], [d * (x + 2.4), y - 1.4], [d * (x + 2.8), y + 4.6]], skin);
    shape([[d * 7, 16], [d * 9.4, 4], [d * 15, 5], [d * 13.5, 20]], shirt);
  }
  shape([[-4, 8], [-12, 12], [-13.5, 50], [13.5, 50], [12, 12], [4, 8]], shirt);
  shape([[-12, 12], [-5, 11], [-7, 50], [-13.5, 50]], dark, 0);
  shape([[-2.6, 5], [2.6, 5], [3, 10], [0, 13], [-3, 10]], skin);
  shape([[-4.8, -5], [-4.6, 3], [-2, 7.6], [1.8, 7.8], [4.6, 3.4], [5, -5], [0, -8]], skin);
  shape([[-4.8, -4], [-1.8, -2], [-2.4, 7], [-4.6, 3]], dark, 0);
  shape([[-5.6, 0], [-6.4, -6], [-3, -10.5], [2, -11], [6, -7.5], [5.4, -1], [3.6, -4], [1.4, -1.8], [-0.6, -4.4], [-3, -1.6], [-4.4, -4]], hair, 1.1);
  shape([[-0.6, 3], [3, 2.8], [2.4, 6], [0, 6]], '#2a0a12', 0);
  shape([[-2.8, -0.6], [-0.4, 0.4], [-0.4, 1.2], [-2.8, 0.4]], INK, 0); shape([[4.2, -0.6], [1.8, 0.4], [1.8, 1.2], [4.2, 0.4]], INK, 0);
}

function flag(ctx, x, y, t, c1, c2) {
  const sway = Math.sin(t * 2.4) * 6, top = [], mid = [], low = [];
  for (let i = 0; i <= 9; i++) { const w = Math.sin(t * 8 - i * 0.8) * i * 0.8, X = x + sway + i * 8; top.push([X, y + w]); mid.unshift([X, y + 18 + w]); low.unshift([X, y + 36 + w]); }
  limb(ctx, [[x, y + 90], [x + sway, y - 5]], 2.5, WHITE);
  for (const [p, c] of [[[...top, ...low], c2], [[...top, ...mid], c1]]) { path(ctx, p); ctx.fillStyle = c; ctx.fill(); }
  path(ctx, [...top, ...low]); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
}

// The scorer from the chest up, with the gesture of this goal.
function hero(ctx, c, t) {
  const { move, scorer: p } = c, look = lookOf(p), kit = kitOf(p), hand = look.gloves ? '#ff8a2a' : look.skin;
  const pump = Math.sin(t * 13) * 4;
  bust(ctx, look, move === 'arms' || t > MATES_AT ? 'joy' : 'shout', kit, { arms: true });
  const up = (d) => arm(ctx, look, kit, d, [d * 88, 34 + pump * 0.5], [d * 74, -34 + pump]);
  if (move === 'arms') for (const d of [-1, 1]) openHand(ctx, ...up(d), hand, -d);
  else if (move === 'fist') {
    const [x, y] = up(-1);
    fist(ctx, x, y - 6, hand, 1.15);
    fist(ctx, ...arm(ctx, look, kit, 1, [90, 112], [52, 78 + pump]), hand, 1.15);
  } else {
    const [x, y] = up(-1);
    pointing(ctx, x, y - 6, hand);
    openHand(ctx, ...arm(ctx, look, kit, 1, [106, 52], [112, 0 + pump]), hand, -1);
  }
}

// He comes running at the reader, and the stand gets up.
function drawRun(r, c) {
  const { ctx } = r, { t } = c, col = accent();
  r.band(-10, 230, WHITE, 10);
  const a = (1 - slam(t / 0.2)) * (view.x0 - 320), b = (1 - slam((t - 0.4) / 0.2)) * (view.x1 - 220), look = lookOf(c.scorer), kit = kitOf(c.scorer);
  panel(ctx, [[view.x0 - 6 + a, -6], [306 + a, -6], [242 + a, PANEL_Y + 6], [view.x0 - 6 + a, PANEL_Y + 6]], () => {
    r.rect(view.x0 - 10 + a, -10, 330 - view.x0, 230, PAPER);
    tone(ctx, view.x0 + a, 60, 320 - view.x0, 150, { color: col, gap: 8 });
    speedLines(ctx, view.x0 + a, 0, 320 - view.x0, 210, t, INK, 44);
    const f = beat(t, 9) % 2 ? 1 : -1; // elbows pumping
    person(ctx, 134 + a, 108 + f * 3, 1.3 + t * 0.12, () => {
      bust(ctx, look, 'shout', kit, { arms: true });
      for (const d of [-1, 1]) {
        const front = d === f, bend = [d * 92, front ? 104 : 114], end = front ? [d * 60, 62] : [d * 78, 132];
        fist(ctx, ...arm(ctx, look, kit, d, bend, end), look.gloves ? '#ff8a2a' : look.skin, 1.15);
      }
    }, f * 0.05);
  });
  if (t > 0.4) panel(ctx, [[316 + b, -6], [view.x1 + 6 + b, -6], [view.x1 + 6 + b, PANEL_Y + 6], [252 + b, PANEL_Y + 6]], () => {
    r.rect(240 + b, -10, view.x1 - 220, 230, '#cfe9f5');
    focusLines(ctx, 376 + b, 70, t, { inner: 40, color: WHITE, n: 40 });
    fans(ctx, 246 + b, view.x1 - 240, 30, 214, t, 4);
  });
}

function drawSplash(r, c) {
  const { ctx } = r, { t } = c, u = t - SPLASH_AT, kit = homeKit();
  const close = c.mates.length ? slam((t - MATES_AT) / 0.25) : 0; // makes room for the others
  r.band(-10, 230, PAPER, 10);
  tone(ctx, view.x0, 0, view.w, 130, { color: accent(), gap: 9, up: true, max: 0.7 });
  const covered = c.mates.length && mateK(c.mates.length - 1, t) === 1; // the panels hide the right half
  fans(ctx, view.x0 - 10, covered ? 290 - view.x0 : view.w + 20, 62, 214, t, 4);
  const veil = ctx.createLinearGradient(0, 20, 0, 90); // the stand steps back behind him
  veil.addColorStop(0, 'rgba(18,14,44,0)');
  veil.addColorStop(1, 'rgba(18,14,44,0.32)');
  ctx.fillStyle = veil;
  ctx.fillRect(view.x0 - 10, 20, view.w + 20, 200);
  flag(ctx, view.l + 24, 22, t, accent(), WHITE);
  if (!covered) flag(ctx, view.r - 88, 104, t + 1.3, kit.alt === kit.main ? WHITE : kit.alt, accent());
  const x = 176 - close * 52;
  focusLines(ctx, x, 104, t, { inner: 122, color: INK, n: 56 });
  const [jx, jy] = jitter(t, Math.max(0, 1 - u / 0.4) * 2.5), hop = Math.abs(Math.sin(u * 5.2)) * 10;
  person(ctx, x + jx, 122 - hop + jy, 0.7 + 0.48 * slam(u / 0.18) + u * 0.02, () => hero(ctx, c, t), Math.sin(u * 5.2) * 0.03);
  if (close < 1) shout(ctx, 'Goooal!', 366, 66, 42, u / 0.16, t, { fill: D.gold, rot: -0.14 });
}

function drawMates(r, c) {
  const { ctx } = r, { t } = c, n = c.mates.length, x0 = 262, w = (view.x1 - x0) / n, cut = 26;
  const cols = [accent(), D.gold, '#cfe9f5'];
  c.mates.forEach((p, i) => {
    const k = mateK(i, t);
    if (k <= 0) return;
    const y = (1 - slam(k)) * (i % 2 ? 240 : -240), X = x0 + i * w, last = i === n - 1;
    const [ra, rb] = last ? [view.x1 + 8, view.x1 + 8] : [X + w + cut / 2, X + w - cut / 2];
    path(ctx, [[X + cut / 2 - 7, -6 + y], [ra + 4, -6 + y], [rb + 4, PANEL_Y + 6 + y], [X - cut / 2 - 7, PANEL_Y + 6 + y]]); ctx.fillStyle = WHITE; ctx.fill(); // gutter
    panel(ctx, [[X + cut / 2, -6 + y], [ra - 3, -6 + y], [rb - 3, PANEL_Y + 6 + y], [X - cut / 2, PANEL_Y + 6 + y]], () => {
      const cx = X + w / 2 - 1;
      r.rect(X - 20, -10 + y, w + 50, 230, cols[i % cols.length]);
      tone(ctx, X - 16, 60 + y, w + 40, 150, { color: INK, gap: 7, max: 0.5 });
      focusLines(ctx, cx, 96 + y, t + i, { inner: 64, color: WHITE, n: 40, wide: 0.8 });
      const hop = Math.abs(Math.sin((t + i * 0.3) * 6)) * 7;
      person(ctx, cx, 104 + y - hop, Math.min(1.2, w / 66), () => bust(ctx, lookOf(p), i === 1 ? 'shout' : 'joy', kitOf(p)), (i % 2 ? 1 : -1) * 0.04, true);
    });
  });
}

export function drawCelebration(r, c) {
  const { t, scorer } = c, { ctx } = r;
  ctx.save();
  if (t < SPLASH_AT) drawRun(r, c);
  else { drawSplash(r, c); drawMates(r, c); }
  ctx.restore();
  lowerThird(r, clamp01((t - 0.1) / 0.3), {
    tag: 'Goal!', color: accent(), onTag: onAccent(), name: title(scorer.name), note: c.note,
    right: c.right ?? `${c.score.home} - ${c.score.away}`, skip: canSkip(c) && (c.skip ?? true), // the card mode has words of its own
  });
}
