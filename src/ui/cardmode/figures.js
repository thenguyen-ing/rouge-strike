// Card mode: pictures of the players (corner, cut-ins, pages, faces): who, what he does (SCENES) and a light. A card never shows a player (user's decision,
// 2027-01-02): what is on the cards is in pictures.js. The bodies are those of the whole game (rig.js, body.js).
import { clothes, kitId } from '../parts.js';
import { CLIPS, pose as joints } from '../rig.js';
import { drawBody } from '../body.js';
import { lookOf } from '../look.js';
import { homeKit, keeperKit } from '../kits.js';
import { OPP } from '../theme.js';
import { stamp, stampIfTime, noise } from '../manga.js';
import { drawIcon } from '../icons.js';
import { TYPES } from '../../data/cardmode.js';
import { N, TONE, fade, mixed, txt, hexa, glow, ball } from './ink.js';
import { pictured, img } from './pictures.js';

// A mystery player wears dark clothes, only the trim is in the colour of his team
const DARK = ['#3a2338', '#1e3156'].map((main, side) => [0, 1].map((gk) => ({ main, alt: gk ? (side ? '#9cf07a' : '#ffd24a') : side ? '#5aa2ff' : '#ff6a52', shorts: main, socks: main })));
export const kitOf = (m) => m.p?.hidden ? DARK[m.side][m.pos === 'GK' ? 1 : 0] : (m.side === 1 ? (m.pos === 'GK' ? '#9cf07a' : OPP) : m.pos === 'GK' ? keeperKit() : homeKit());
const ICON = { coach: 'tactician', fast: 'sports_drink', restrict: 'heavy_legs', foresee: 'glass_ball', exhaust: 'short_breath', poach: 'poach' };

// clip + moment of the skeleton, how much of him is seen (`span` = units of the skeleton across the card), which joint lies at `at`, how far he is turned
const SCENES = {
  shoot: { clip: 'kick', t: 0.56, span: 560, at: [0.43, 0.40], mood: 'shout', rot: 0.1, fx: 'fire' },
  dribble: { clip: 'run', t: 0.2, span: 500, at: [0.52, 0.34], mood: 'set', rot: 0.14, fx: 'dash' },
  onetwo: { clip: 'kick', t: 0.42, span: 600, at: [0.5, 0.38], mood: 'set', rot: 0, fx: 'pass' },
  block: { clip: 'block', t: 0.44, span: 620, at: [0.42, 0.36], mood: 'shout', rot: 0, fx: 'wall' },
  tackle: { clip: 'tackle', t: 0.4, span: 640, at: [0.3, 0.44], mood: 'shout', rot: 0.06, fx: 'grass' },
  intercept: { clip: 'intercept', t: 0.4, span: 600, at: [0.5, 0.36], mood: 'set', rot: 0, fx: 'cut' },
  coach: { clip: 'whistle', t: 0, span: 330, at: [0.52, 0.5], mood: 'shout', rot: 0, fx: 'board' },
  fast: { clip: 'run', t: 0.62, span: 430, at: [0.55, 0.4], mood: 'set', rot: 0.1, fx: 'dash' },
  restrict: { clip: 'bust', t: 0, span: 270, at: [0.5, 0.56], mood: 'set', rot: -0.05, fx: 'chain' },
  foresee: { clip: 'bust', t: 0, span: 240, at: [0.5, 0.58], mood: 'set', rot: 0.04, fx: 'eye' },
  exhaust: { clip: 'bust', t: 0, span: 290, at: [0.5, 0.58], mood: 'pain', rot: 0.12, fx: 'fog' },
  poach: { clip: 'run', t: 0.45, span: 380, at: [0.5, 0.44], mood: 'joy', rot: 0.08, fx: 'eye' },
  save: { clip: 'gk_dive', t: 0.42, span: 720, at: [0.5, 0.40], mood: 'shout', rot: 0, fx: 'wall' },
  hero: { clip: 'bust', t: 0, span: 235, at: [0.5, 0.64], mood: 'set', rot: 0, fx: null },
  joy: { clip: 'cheer', t: 0.8, span: 480, at: [0.5, 0.45], mood: 'joy', rot: 0, fx: 'sun' },
};
const sceneFor = (type, m) => (type === 'block' && m.pos === 'GK' ? SCENES.save : SCENES[type]);

// The player in the box 0, 0, w, h. Returns where things of his are on the card.
function actor(ctx, m, S, w, h, { ghost = 0 } = {}) {
  const look = lookOf(m.p), k = w / S.span, J = joints(CLIPS[S.clip], S.t, look), [nx, ny] = J.neck, at = (q) => { const X = (q[0] - nx) * k, Y = (q[1] - ny) * k, c = Math.cos(S.rot), s = Math.sin(S.rot); return [w * S.at[0] + X * c - Y * s, h * S.at[1] + X * s + Y * c]; };
  const draw = (dx, a) => { ctx.save(); ctx.globalAlpha *= a; ctx.translate(w * S.at[0] + dx, h * S.at[1]); ctx.rotate(S.rot); ctx.scale(k, k); ctx.translate(-nx, -ny); drawBody(ctx, look, CLIPS[S.clip], S.t, { kit: clothes(kitOf(m), look.gloves), mood: S.mood, wind: S.fx === 'dash' || S.fx === 'fire' ? [-14, 2] : [0, 0] }); ctx.restore(); };
  for (let i = ghost; i > 0; i--) draw(-i * w * 0.13, 0.2);
  return { at, J, draw: () => draw(0, 1) };
}
const ray = (ctx, x, y, n, len, c, a, seed = 1) => { ctx.fillStyle = fade(c, a); ctx.beginPath(); for (let i = 0; i < n; i++) { const g = ((i + noise(i, seed) * 0.7) / n) * Math.PI * 2, d = 0.018 + noise(i, seed + 3) * 0.06; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(g - d) * len, y + Math.sin(g - d) * len); ctx.lineTo(x + Math.cos(g + d) * len, y + Math.sin(g + d) * len); } ctx.fill(); };
const streaks = (ctx, w, h, n, c, a, tilt = -0.12) => { ctx.save(); ctx.rotate(tilt); for (let i = 0; i < n; i++) { ctx.fillStyle = fade(c, a * (0.3 + noise(i, 5) * 0.7)); ctx.fillRect(-w * 0.3 + noise(i, 1) * w, noise(i, 2) * h * 1.2, w * (0.3 + noise(i, 3) * 0.7), h * (0.003 + noise(i, 4) * 0.011)); } ctx.restore(); };
function flame(ctx, x, y, s, ang) { // a tail of fire behind a ball
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); for (const [c, q, l] of [['#ff3b1f', 1.5, 7], ['#ff9a2a', 1.15, 5], ['#ffe98a', 0.8, 3.2]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -s * q); for (let i = 1; i < 5; i++) ctx.quadraticCurveTo(-s * l * (i - 0.5) / 5, -s * q * (1.25 - i * 0.2), -s * l * i / 5, -s * q * (i % 2 ? 0.25 : 0.7) * (1 - i / 6)); ctx.lineTo(-s * l, 0); for (let i = 4; i > 0; i--) ctx.quadraticCurveTo(-s * l * (i + 0.4) / 5, s * q * (1.1 - i * 0.18), -s * l * i / 5, s * q * (i % 2 ? 0.8 : 0.3) * (1 - i / 6)); ctx.lineTo(0, s * q); ctx.arc(0, 0, s * q, Math.PI / 2, -Math.PI / 2, true); ctx.fill(); } ctx.restore();
}
// Everything behind and in front of the player. Painted once for each picture.
export function paintScene(ctx, m, type, w, h, tone = TONE[TYPES[type]?.kind ?? 'own'], own = false) {
  const S = sceneFor(type, m), [lite, main, deep] = tone, r = { ctx }, cx = w * 0.5, cy = h * 0.42;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, h * 0.75); g.addColorStop(0, mixed(main, lite, 0.55)); g.addColorStop(0.45, main); g.addColorStop(1, deep); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // his portrait is a picture (assets/cards/mystery.webp); what he does is drawn like everybody else
  const M = m.p?.hidden && type === 'hero' ? img('mystery') : null;
  if (M) { ctx.fillStyle = m.side ? '#0c1838' : '#2b0e1e'; ctx.fillRect(0, 0, w, h); glow(ctx, w / 2, h * 0.36, h * 0.62, main, 0.75); glow(ctx, w / 2, h * 0.42, h * 0.4, '#8a5bff', 0.45); const k = w / 300; ctx.imageSmoothingEnabled = true; if (m.side) { ctx.translate(w, 0); ctx.scale(-1, 1); } ctx.drawImage(M, w / 2 - 322 * k, h * 0.5 - 165 * k, 648 * k, 864 * k); return; }
  const A = actor(ctx, m, S, w, h, { ghost: S.fx === 'dash' ? 2 : 0 }), toe = A.at(A.J.ball.toe), hands = A.at(A.J.ball.hands), eye = A.at(A.J.eye), b = w * 0.075;
  if (own) { ray(ctx, ...eye, 30, h, '#ffffff', 0.16, 7); glow(ctx, ...eye, h * 0.45, lite, 0.7); }
  // the floor and the lamps of a stadium, far away
  if (!['bust', 'whistle'].includes(S.clip)) { ctx.fillStyle = fade(deep, 0.55); ctx.beginPath(); ctx.moveTo(0, h * 0.76); ctx.lineTo(w, h * 0.7); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill(); for (let i = 0; i < 46; i++) { ctx.fillStyle = fade(lite, 0.1 + noise(i, 8) * 0.25); ctx.beginPath(); ctx.arc(noise(i, 9) * w, h * (0.03 + noise(i, 10) * 0.2), w * (0.004 + noise(i, 11) * 0.012), 0, 7); ctx.fill(); } }
  if (S.fx === 'fire') { ray(ctx, ...toe, 26, h * 1.2, lite, 0.34, 2); glow(ctx, ...toe, h * 0.42, '#fff0b0', 0.95); }
  if (S.fx === 'dash') streaks(ctx, w, h, 34, lite, 0.75);
  if (S.fx === 'pass') { ctx.strokeStyle = fade(lite, 0.95); ctx.lineWidth = w * 0.02; ctx.setLineDash([w * 0.05, w * 0.035]); ctx.beginPath(); ctx.moveTo(...toe); ctx.quadraticCurveTo(w * 1.02, h * 0.2, w * 0.2, h * 0.1); ctx.stroke(); ctx.setLineDash([]); glow(ctx, w * 0.2, h * 0.1, w * 0.22, lite, 0.8); }
  if (S.fx === 'wall') { const X = type === 'block' ? w * 0.56 : cx; for (const [q, a] of [[0.62, 0.16], [0.5, 0.2], [0.38, 0.24]]) { hexa(ctx, X, cy, w * q); ctx.fillStyle = fade(lite, a * 0.55); ctx.fill(); ctx.strokeStyle = fade('#ffffff', a * 2.4); ctx.lineWidth = w * 0.014; ctx.stroke(); } }
  if (S.fx === 'cut') { ctx.strokeStyle = fade('#ffffff', 0.85); ctx.lineWidth = w * 0.018; ctx.setLineDash([w * 0.06, w * 0.04]); ctx.beginPath(); ctx.moveTo(w * 1.05, h * 0.5); ctx.lineTo(toe[0], toe[1]); ctx.stroke(); ctx.setLineDash([]); ray(ctx, ...toe, 14, h * 0.5, lite, 0.4, 4); }
  if (S.fx === 'board') { ctx.save(); ctx.translate(w * 0.5, h * 0.32); ctx.rotate(-0.07); ctx.fillStyle = '#0c5a46'; ctx.fillRect(-w * 0.62, -h * 0.28, w * 1.24, h * 0.56); ctx.strokeStyle = fade('#ffffff', 0.55); ctx.lineWidth = w * 0.014; ctx.strokeRect(-w * 0.5, -h * 0.23, w, h * 0.46); ctx.beginPath(); ctx.arc(0, 0, w * 0.17, 0, 7); ctx.moveTo(0, -h * 0.23); ctx.lineTo(0, h * 0.23); ctx.stroke(); ctx.strokeStyle = N.gold; ctx.lineWidth = w * 0.024; ctx.beginPath(); ctx.moveTo(-w * 0.42, h * 0.13); ctx.quadraticCurveTo(-w * 0.3, -h * 0.2, w * 0.4, -h * 0.15); ctx.stroke(); txt(ctx, '×', -w * 0.4, -h * 0.08, w * 0.2, { c: '#ff8d7a', align: 'center' }); txt(ctx, '×', w * 0.38, h * 0.12, w * 0.2, { c: '#ff8d7a', align: 'center' }); ctx.restore(); }
  if (S.fx === 'eye' || S.fx === 'sun') ray(ctx, ...eye, 34, h, lite, 0.3, 9);
  if (S.fx === 'chain' || S.fx === 'eye' || S.fx === 'fog') { ctx.save(); ctx.globalAlpha = S.fx === 'fog' ? 0.4 : 0.55; drawIcon(r, ICON[type] ?? 'hawk_eye', w * 0.06, h * 0.03, w * 0.88); ctx.restore(); }
  A.draw();
  if (S.fx === 'fire') { const X = Math.min(w * 0.84, toe[0]), Y = Math.max(h * 0.16, toe[1]); flame(ctx, X, Y, b, Math.atan2(Y - h * 0.62, X - w * 0.3)); ball(ctx, X, Y, b, 0.5); }
  if (S.fx === 'dash') ball(ctx, Math.min(w * 0.86, A.at(A.J.lN.toe)[0] + b * 2), h * 0.66, b * 0.9, 0.3);
  if (S.fx === 'pass' || S.fx === 'cut') { glow(ctx, ...toe, w * 0.24, '#ffffff', 0.7); ball(ctx, toe[0], toe[1], b, 0.8); }
  if (S.fx === 'wall') { const q = S.clip === 'gk_dive' ? hands : [toe[0] * 0.9 + w * 0.05, toe[1]], X = Math.min(w * 0.87, q[0]); ray(ctx, X, q[1], 12, w * 0.42, '#ffffff', 0.75, 6); ball(ctx, X, q[1], b, 0.2); }
  if (S.fx === 'grass') { ctx.fillStyle = '#9df07a'; for (let i = 0; i < 34; i++) { const X = toe[0] - w * 0.25 + noise(i, 1) * w * 0.55, Y = toe[1] + h * 0.03 - noise(i, 2) * h * 0.26; ctx.save(); ctx.translate(X, Y); ctx.rotate(noise(i, 3) * 6); ctx.fillRect(0, 0, w * 0.012, w * 0.05); ctx.restore(); } ball(ctx, Math.min(w * 0.88, toe[0] + b), toe[1] - b * 0.4, b, 0.4); }
  if (S.fx === 'chain') { ctx.strokeStyle = '#dfe7f5'; ctx.lineWidth = w * 0.022; for (let i = 0; i < 9; i++) { ctx.save(); ctx.translate(w * (-0.02 + i * 0.13), h * (0.72 - i * 0.022)); ctx.rotate(-0.24 + (i % 2) * 0.5); ctx.beginPath(); ctx.ellipse(0, 0, w * 0.08, w * 0.04, 0, 0, 7); ctx.stroke(); ctx.restore(); } }
  if (S.fx === 'eye') { glow(ctx, eye[0] + w * 0.02, eye[1], w * 0.16, '#ffffff', 0.8); }
}

export const whoIs = (m) => `${lookOf(m.p).key} ${kitId(kitOf(m))} ${m.side}`; // what his picture depends on
// A picture of a player in any box: `type` = a card type, 'hero' (his face) or 'joy'
export function picture(r, m, type, x, y, w, h, tone = m.side ? TONE.defence : TONE.attack) {
  const { ctx } = r; ctx.save(); ctx.translate(x, y); stamp(ctx, `card man ${whoIs(m)} ${type} ${w.toFixed(0)} ${h.toFixed(0)} ${tone[1]} ${pictured()}`, 0, 0, w, h, 1, (q) => { if (m.side) { q.translate(w, 0); q.scale(-1, 1); } paintScene(q, m, type, w, h, tone, type === 'joy'); }); ctx.restore();
}
// His face in a small box with a line of ink round it. New faces come one after the other, as there is time; until then the box shows the colour of his side.
export function mug(r, m, x, y, s, flip = false, edge = true) {
  const { ctx } = r, tone = m.side ? TONE.defence : TONE.attack; ctx.save(); ctx.translate(x, y); void flip;
  const done = stampIfTime(ctx, `card mug ${whoIs(m)} ${s.toFixed(1)}`, 0, 0, s, s, 1, (q) => { if (m.side) { q.translate(s, 0); q.scale(-1, 1); } paintScene(q, m, 'hero', s, s, tone); });
  if (!done) { ctx.fillStyle = tone[1]; ctx.fillRect(0, 0, s, s); }
  if (edge) { ctx.strokeStyle = N.ink; ctx.lineWidth = Math.min(2, 0.8 + s * 0.03); ctx.strokeRect(0, 0, s, s); } ctx.restore();
}
