// Cutscenes between two moments of a match, drawn like manga pages: the referee's whistle, cards, corners, the
// end of a half. A scene is { kind, t, ... } from sceneList(); the goal celebration is one of them.
import { D, INK, WHITE, PAPER, OPP, accent, onAccent, title } from './theme.js';
import { homeKit, keeperKit } from './kits.js';
import { lookOf, REFEREES } from './look.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { view } from './renderer.js';
import { startCelebration, updateCelebration, drawCelebration, canSkip as canSkipGoal } from './celebration.js';
import { SKIP_AFTER, TWEETS, CARD_AT, RED_AT, durOf, blowAt, armAt, cardShown } from './cutscene_timeline.js';
import { PANEL_Y, clamp01, beat, slam, focusLines, speedLines, tone, panel, path, shout, limb, person, jitter, lowerThird } from './manga.js';
import { shoulder, arm, fist, openHand, bust, whistle } from './manga_people.js';

export const REF_KIT = '#27302c';
export const refOf = (m) => REFEREES[m.away.name.length % REFEREES.length];
const CARD = { yellow: '#ffd800', red: '#f0291c' };
const kitOf = (side, p) => (side === 'home' ? (p.pos === 'GK' ? keeperKit() : homeKit()) : p.pos === 'GK' ? '#9cf07a' : OPP);
const colOf = (side) => (side === 'home' ? accent() : OPP);
const onOf = (side) => (side === 'home' ? onAccent() : WHITE);
const teamName = (m, side) => (side === 'home' ? 'Your team' : m.away.name);

export function startScene(m, res, before, s) {
  if (s.kind === 'goal') return { ...startCelebration(m, res, before), kind: 'goal' };
  const c = { ...s, t: 0, dur: durOf(s), fired: new Set(), score: `${m.score.home} - ${m.score.away}`, ref: refOf(m) };
  if (s.by != null) c.p = m[s.side].field[s.by];
  if (s.kind === 'whistle') c.text = {
    tag: 'Foul!', name: title(c.p.name),
    note: m.forfeit && !m.set ? `${teamName(m, s.side)}: too few players left` : `${s.penalty ? 'Penalty' : 'Free kick'} for ${s.side === 'home' ? m.away.name : 'you'}`,
  };
  if (s.kind === 'card') c.text = { yellow: { tag: 'Booked', note: 'One more and it is over for him' }, red: { tag: 'Sent off!', note: `${teamName(m, s.side)} must go on without him` }, second: { tag: 'Sent off!', note: 'Second yellow card' } }[s.card];
  if (s.kind === 'corner') c.text = { tag: 'Corner', name: title(c.p.name), note: s.side === 'home' ? 'You put it into the box' : 'Get ready to defend it' };
  if (s.kind === 'half' || s.kind === 'full') {
    const T = m.home.field, won = m.winner === 'home';
    c.p = T.find((p, i) => i && !p.off && lookOf(p).captain) ?? T.find((p, i) => i && !p.off) ?? T[0];
    c.side = 'home';
    c.mood = s.kind === 'half' || m.pens ? 'set' : won ? 'shout' : 'sad';
    c.text = { tag: s.kind === 'half' ? 'Half time' : 'Full time', name: `You against ${m.away.name}`, right: c.score,
      note: s.kind === 'half' ? 'Catch your breath' : m.mercy !== undefined ? 'The referee has seen enough' : m.forfeit ? 'The match is abandoned' : m.pens ? 'Level: penalties decide' : won ? 'You are through' : 'The run ends here' };
  }
  return c;
}

export const canSkip = (c) => (c.kind === 'goal' ? canSkipGoal(c) : c.t >= SKIP_AFTER);

// returns true when it is over
export function updateScene(c, dt) {
  if (c.kind === 'goal') return updateCelebration(c, dt);
  c.t += dt;
  const at = (t, name, fn) => { if (c.t >= t && !c.fired.has(name)) { c.fired.add(name); fn(); } };
  if (c.kind === 'whistle') at(0.12, 'w', () => { audio.play('whistle'); fx.shake(3, 0.35); });
  if (c.kind === 'half' || c.kind === 'full') TWEETS.forEach((t, i) => at(t, `w${i}`, () => { audio.play(i === 2 ? 'whistle' : 'tweet'); fx.shake(i === 2 ? 4 : 2, 0.15 + i * 0.1); }));
  if (c.kind === 'half' || c.kind === 'full') at(1.2, 'crowd', () => audio.play(c.mood === 'sad' ? 'lose' : 'crowd'));
  if (c.kind === 'corner') { at(0.02, 'a', () => audio.play('whistle')); at(0.45, 'b', () => { audio.play('block'); fx.shake(2, 0.15); }); }
  if (c.kind === 'card') {
    const slap = () => { audio.play('smash'); fx.flash('#ffffff', 0.16); fx.shake(4, 0.25); };
    at(CARD_AT, 'c', slap);
    if (c.card === 'second') at(RED_AT, 'r', slap);
  }
  return c.t >= c.dur;
}

function drawWhistle(r, c) {
  const { ctx } = r, { t } = c, blow = blowAt('whistle', t);
  r.band(-10, 230, PAPER, 10);
  tone(ctx, view.x0, 90, view.w, 120, { color: colOf(c.side), gap: 8 });
  focusLines(ctx, 190, 100, t, { inner: 92 });
  const [jx, jy] = jitter(t, blow * 1.6), s = 1.15 + 0.6 * slam(t / 0.18) + t * 0.05;
  person(ctx, 180 + jx, 104 + jy, s, () => { bust(ctx, c.ref, 'blow', REF_KIT, { arms: true }); whistle(ctx, c.ref, REF_KIT, blow); }, -0.05);
  shout(ctx, 'Tweeeet!', 368, 70, 32, (t - 0.12) / 0.16, t, { fill: WHITE });
}

function drawCard(r, c) {
  const { ctx } = r, { t } = c, col = cardShown(c.card, t), up = armAt(t), shown = up >= 1;
  r.band(-10, 230, WHITE, 10);
  panel(ctx, [[view.x0 - 6, -6], [318, -6], [262, PANEL_Y + 6], [view.x0 - 6, PANEL_Y + 6]], () => {
    r.rect(view.x0 - 10, -10, 340 - view.x0, 230, shown ? CARD[col] : '#39443e');
    tone(ctx, view.x0, 60, 330 - view.x0, 150, { color: INK, gap: 7, max: 0.5 });
    if (shown) focusLines(ctx, 88, 42, t, { inner: 62, color: WHITE, n: 60, wide: 1 });
    const hit = c.card === 'second' && t >= RED_AT ? RED_AT : CARD_AT, pulse = shown ? Math.max(0, 1 - (t - hit) / 0.25) : 0;
    person(ctx, 168, 128, 1.28 + pulse * 0.08, () => {
      bust(ctx, c.ref, 'stern', REF_KIT, { arms: true });
      const a = -2.5 * (1 - up), [sx, sy] = shoulder(c.ref, -1), hx = sx - 16 + Math.sin(a) * 88, hy = sy - Math.cos(a) * 88; // swings up from the hip
      arm(ctx, c.ref, REF_KIT, -1, [sx - 30 + Math.sin(a) * 34, sy - Math.cos(a) * 34], [hx, hy]);
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(a + 0.1 + pulse * 0.12);
      const g = 1 + pulse * 0.25;
      ctx.scale(g, g);
      ctx.beginPath(); ctx.roundRect(-13, -42, 27, 38, 3); ctx.fillStyle = CARD[col]; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; path(ctx, [[-10, -18], [-10, -28], [2, -39], [10, -39]]); ctx.fill();
      ctx.restore();
      fist(ctx, hx, hy, c.ref.skin);
    });
  });
  const k = clamp01((t - 0.62) / 0.2), dx = (1 - slam(k)) * (view.x1 - 240); // the man who has to look at it
  if (k > 0) panel(ctx, [[328 + dx, -6], [view.x1 + 6 + dx, -6], [view.x1 + 6 + dx, PANEL_Y + 6], [272 + dx, PANEL_Y + 6]], () => {
    r.rect(260 + dx, -10, view.x1 - 240, 230, colOf(c.side));
    tone(ctx, 262 + dx, 0, view.x1 - 250, 210, { color: INK, gap: 7, max: 0.55 });
    focusLines(ctx, 392 + dx, 92, t, { inner: 88, color: col === 'red' ? INK : 'rgba(255,255,255,0.75)', n: 46, wide: 1 });
    const [jx] = jitter(t, col === 'red' ? 1.2 : 0);
    person(ctx, 392 + dx + jx, 94, 1.32, () => bust(ctx, lookOf(c.p), col === 'red' ? 'shock' : 'sad', kitOf(c.side, c.p)), 0, true);
  });
}

function drawCorner(r, c) {
  const { ctx } = r, { t } = c, col = colOf(c.side);
  r.band(-10, 230, WHITE, 10);
  const a = (1 - slam(t / 0.22)) * (view.x0 - 300);
  panel(ctx, [[view.x0 - 6 + a, -6], [300 + a, -6], [236 + a, PANEL_Y + 6], [view.x0 - 6 + a, PANEL_Y + 6]], () => { // worm's eye view of the flag and the ball
    r.rect(view.x0 - 10 + a, -10, 320 - view.x0, 230, '#cfe9f5');
    tone(ctx, view.x0 + a, 0, 310 - view.x0, 110, { color: '#7fb9d6', gap: 8, up: true });
    speedLines(ctx, view.x0 + a, 6, 310 - view.x0, 120, t, 'rgba(255,255,255,0.9)', 18);
    path(ctx, [[view.x0 - 10 + a, 154], [310 + a, 128], [310 + a, 230], [view.x0 - 10 + a, 230]]); ctx.fillStyle = '#24774a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = WHITE; ctx.lineWidth = 7;
    path(ctx, [[view.x0 - 10 + a, 158 + (98 - view.x0) * 0.1], [88 + a, 158], [150 + a, 230]], false); ctx.stroke();
    limb(ctx, [[88 + a, 160], [80 + a, 26]], 5, WHITE);
    const f = beat(t, 14), flag = [], back = [];
    for (let i = 0; i <= 8; i++) { const x = 82 + i * 11 + a, w = Math.sin(f * 0.9 - i * 0.8) * i * 0.9; flag.push([x, 28 + w + i * 1.2]); back.unshift([x + 2, 78 + w - i * 1.5]); }
    path(ctx, [...flag, ...back]); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ball(ctx, 172 + a, 160, 34);
  });
  const k = clamp01((t - 0.35) / 0.2), b = (1 - slam(k)) * (view.x1 - 220);
  if (k > 0) panel(ctx, [[310 + b, -6], [view.x1 + 6 + b, -6], [view.x1 + 6 + b, PANEL_Y + 6], [246 + b, PANEL_Y + 6]], () => {
    r.rect(240 + b, -10, view.x1 - 220, 230, col);
    tone(ctx, 240 + b, 40, view.x1 - 230, 170, { color: INK, gap: 7, max: 0.5 });
    focusLines(ctx, 380 + b, 88, t, { inner: 90, color: WHITE, n: 54, wide: 1 });
    person(ctx, 380 + b, 94, 1.34 + t * 0.05, () => bust(ctx, lookOf(c.p), 'set', kitOf(c.side, c.p)), 0, true);
  });
}

function ball(ctx, x, y, R) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(16,22,19,0.4)'; ctx.beginPath(); ctx.ellipse(6, R, R * 1.1, 6, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = WHITE; ctx.fill();
  ctx.save(); ctx.clip();
  const pent = (px, py, s, rot) => Array.from({ length: 5 }, (_, i) => { const q = rot + (i / 5) * Math.PI * 2; return [px + Math.cos(q) * s, py + Math.sin(q) * s]; });
  const mid = pent(-2, -2, R * 0.36, -Math.PI / 2);
  ctx.fillStyle = INK; path(ctx, mid); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  mid.forEach(([mx, my], i) => {
    const q = -Math.PI / 2 + (i / 5) * Math.PI * 2, ox = Math.cos(q) * R * 0.95, oy = Math.sin(q) * R * 0.95;
    path(ctx, [[mx, my], [ox * 0.75, oy * 0.75]], false); ctx.stroke();
    path(ctx, pent(ox, oy, R * 0.3, q + Math.PI)); ctx.fill();
  });
  ctx.fillStyle = 'rgba(16,22,19,0.22)'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.arc(-9, -9, R, 0, 7, true); ctx.fill('evenodd');
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}

// Half time and full time: three blasts with one arm in the air, then how your side takes it.
function drawEnd(r, c) {
  const { ctx } = r, { t } = c, blow = blowAt(c.kind, t), full = c.kind === 'full';
  r.band(-10, 230, full ? INK : PAPER, 10);
  tone(ctx, view.x0, 70, view.w, 140, { color: accent(), gap: 9, max: 0.6 });
  focusLines(ctx, 150, 100, t, { inner: 98, color: full ? WHITE : INK, n: 64 });
  const [jx, jy] = jitter(t, blow * 1.4), s = 1.35 + blow * 0.1;
  person(ctx, 150 + jx, 112 + jy, s, () => {
    bust(ctx, c.ref, 'blow', REF_KIT, { arms: true });
    openHand(ctx, ...arm(ctx, c.ref, REF_KIT, -1, [-80, 32], [-70, -34]), c.ref.skin);
    whistle(ctx, c.ref, REF_KIT, blow);
  });
  const gone = clamp01((t - 1.25) / 0.2);
  if (gone < 1) [['Tweet!', 290, 38, 20], ['Tweet!', 398, 78, 24], ['Tweeeeet!', 340, 150, 34]].forEach(([w, x, y, z], i) => shout(ctx, w, x, y, z, (t - TWEETS[i]) / 0.12, t, { rot: [-0.15, 0.1, -0.08][i] }));
  const dx = (1 - slam(gone)) * (view.x1 - 220);
  if (gone > 0) { path(ctx, [[294 + dx, -6], [view.x1 + 6 + dx, -6], [view.x1 + 6 + dx, PANEL_Y + 6], [238 + dx, PANEL_Y + 6]]); ctx.fillStyle = WHITE; ctx.fill(); }
  if (gone > 0) panel(ctx, [[306 + dx, -6], [view.x1 + 6 + dx, -6], [view.x1 + 6 + dx, PANEL_Y + 6], [250 + dx, PANEL_Y + 6]], () => {
    r.rect(240 + dx, -10, view.x1 - 220, 230, c.mood === 'sad' ? '#39443e' : accent());
    tone(ctx, 240 + dx, 20, view.x1 - 230, 190, { color: INK, gap: 7, max: 0.5 });
    if (c.mood === 'sad') for (let i = 0; i < (view.x1 - 240) / 15; i++) r.rect(262 + dx + i * 15, -5, 1.5, 50 + ((i * 37) % 60), INK); // gloom
    else focusLines(ctx, 380 + dx, 90, t, { inner: 88, color: WHITE, n: 54, wide: 1 });
    const hop = c.mood === 'shout' ? Math.abs(Math.sin(t * 9)) * 5 : 0;
    person(ctx, 380 + dx, 96 - hop, 1.32, () => bust(ctx, lookOf(c.p), c.mood, kitOf('home', c.p)), 0, true);
  });
}

export function drawScene(r, c) {
  if (c.kind === 'goal') { drawCelebration(r, c); return; }
  const { ctx } = r;
  ctx.save();
  ({ whistle: drawWhistle, card: drawCard, corner: drawCorner }[c.kind] ?? drawEnd)(r, c);
  ctx.restore();
  let color = colOf(c.side), onTag = onOf(c.side), tx = c.text;
  if (c.kind === 'card') {
    const col = cardShown(c.card, c.t);
    color = CARD[col]; onTag = col === 'red' ? WHITE : INK;
    if (c.t < CARD_AT) { color = '#39443e'; tx = { tag: '', note: '' }; } // not before he shows it
    else if (c.card === 'second' && c.t < RED_AT) tx = { tag: 'Booked', note: 'And he already had one...' };
  }
  lowerThird(r, c.kind === 'card' ? 1 : (c.t - 0.1) / 0.3, { name: c.p ? title(c.p.name) : '', ...tx, color, onTag, skip: canSkip(c) });
}
