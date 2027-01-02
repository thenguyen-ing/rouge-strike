// Arena demo: the cards, and pictures of the players. A card belongs to an action, never to a player (user's decision, 2027-01-02): its picture shows somebody without
// a face (art.js), its colour the action (look.js `toneOf`), its frame the class: basic or special (gold cards and the named ones). The pictures of the players
// (corner, cut-ins, pages) are made of who, what he does (SCENES) and a light.
import { clothes, kitId } from '../../../src/ui/parts.js';
import { CLIPS, pose as joints } from '../../../src/ui/rig.js';
import { drawBody } from '../../../src/ui/body.js';
import { lookOf } from '../../../src/ui/look.js';
import { homeKit, keeperKit } from '../../../src/ui/kits.js';
import { OPP } from '../../../src/ui/theme.js';
import { stamp, noise } from '../../../src/ui/manga.js';
import { drawIcon } from '../../../src/ui/icons.js';
import { kindGlyph, hasKind } from '../../../src/ui/kind_icons.js';
import { SUITS, TYPES, OWN, RARES, SKILLS, cardName } from '../../../src/data/cardmode.js';
import { artOf, groundOf } from './art.js';
import { N, TONE, toneOf, fade, mixed, txt, lines, round, hexa, glow, ball } from './look.js';

export const RATIO = 1.4;
export const kitOf = (m) => (m.side === 1 ? (m.pos === 'GK' ? '#9cf07a' : OPP) : m.pos === 'GK' ? keeperKit() : homeKit());
const ICON = { coach: 'tactician', fast: 'sports_drink', restrict: 'heavy_legs', foresee: 'glass_ball', exhaust: 'short_breath', poach: 'poach' };
// class of a card
export const isSpecialCard = (c) => !!(c.sig || c.rare);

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

// what a card does beyond its type, in two words at most
const PLUS = { need: (v) => `+${v} Block`, dmg: (v) => `+${v} HP`, draw: (v) => `Draw ${v}`, lose: (v) => `Rob ${v}`, sure: () => 'Unstoppable', silent: () => 'No skills', two: () => '2 areas', worth: (v) => `${v} Blocks`, clean: () => 'No foul', alone: () => 'Any time', all: () => 'Whole hand', wide: () => 'Dribble too' };
export const plusOf = (c) => { const F = { ...(c.rare ? RARES[c.rare].fx : {}) }; if (c.sig) for (const [k, v] of Object.entries(OWN[c.sig].fx)) F[k] = typeof v === 'number' ? (F[k] ?? 0) + v : v; return Object.entries(F).map(([k, v]) => PLUS[k]?.(v)).filter(Boolean); };
// the signs of the special cards, white like those of the others (48 x 48, kind_icons.js)
const SIGN = {
  coach: (c) => { c.strokeRect(6, 10, 36, 27); c.beginPath(); c.moveTo(13, 31); c.quadraticCurveTo(18, 17, 33, 18); c.moveTo(27, 13); c.lineTo(34, 18); c.lineTo(28, 24); c.stroke(); },
  fast: (c) => { c.beginPath(); for (const x of [8, 20, 32]) { c.moveTo(x, 10); c.lineTo(x + 11, 24); c.lineTo(x, 38); } c.stroke(); },
  restrict: (c) => { for (const [x, y] of [[17, 31], [31, 17]]) { c.save(); c.translate(x, y); c.rotate(-0.785); c.beginPath(); c.ellipse(0, 0, 12.5, 7, 0, 0, 7); c.stroke(); c.restore(); } },
  foresee: (c) => { c.beginPath(); c.moveTo(3, 24); c.quadraticCurveTo(24, 2, 45, 24); c.quadraticCurveTo(24, 46, 3, 24); c.closePath(); c.stroke(); c.beginPath(); c.arc(24, 24, 6.5, 0, 7); c.fill(); },
  exhaust: (c) => { for (const [x, y, s] of [[17, 25, 1.15], [34, 29, 0.8]]) { c.beginPath(); c.moveTo(x, y - 17 * s); c.bezierCurveTo(x + 4 * s, y - 5 * s, x + 10 * s, y, x + 9 * s, y + 7 * s); c.bezierCurveTo(x + 7 * s, y + 15 * s, x - 7 * s, y + 15 * s, x - 9 * s, y + 7 * s); c.bezierCurveTo(x - 10 * s, y, x - 4 * s, y - 5 * s, x, y - 17 * s); c.fill(); } },
  poach: (c) => { c.save(); c.translate(30, 20); c.rotate(0.25); c.strokeRect(-9, -13, 18, 26); c.restore(); c.beginPath(); c.moveTo(25, 38); c.lineTo(5, 38); c.moveTo(13, 30); c.lineTo(5, 38); c.lineTo(13, 46); c.stroke(); },
};
export function glyphOf(r, type, x, y, s) { if (hasKind(TYPES[type].glyph)) { kindGlyph(r, TYPES[type].glyph, x - s / 2, y - s / 2, s); return; } const { ctx } = r; ctx.save(); ctx.translate(x - s * 0.46, y - s * 0.46); ctx.scale((s * 0.92) / 48, (s * 0.92) / 48); ctx.strokeStyle = ctx.fillStyle = '#ffffff'; ctx.lineWidth = 5.2; ctx.lineJoin = ctx.lineCap = 'round'; SIGN[type](ctx); ctx.restore(); }
export function typeBadge(r, type, x, y, s) { const { ctx } = r, T = toneOf(type); hexa(ctx, x, y, s); ctx.fillStyle = T[1]; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = s * 0.14; ctx.stroke(); glyphOf(r, type, x, y, s * 1.15); }

const W0 = 100, H0 = W0 * RATIO;
// Sizes of a whole card that are kept. A picture shown much smaller than it was painted is worked out anew by the browser in every frame: so each size has its own.
const ZOOMS = [0.16, 0.36, 0.54, 0.68, 1], zoomFor = (k) => ZOOMS.find((z) => z >= k * 0.97) ?? 1, PAD = 5;
// Frame of a class: basic = a thin line of steel, special = metal in the colour of the action, cut corners and foil
function frame(ctx, T, special) {
  ctx.lineWidth = 3; ctx.strokeStyle = N.ink; round(ctx, 0.5, 0.5, W0 - 1, H0 - 1, 8); ctx.stroke();
  const g = ctx.createLinearGradient(0, 0, W0, H0); (special ? ['#ffffff', T[0], T[1], '#ffffff', T[1], T[0], '#ffffff'] : ['#f6f8ff', '#c3ccdf', '#eef2fb']).forEach((c, i, L) => g.addColorStop(i / (L.length - 1), c));
  ctx.strokeStyle = g; ctx.lineWidth = special ? 3.6 : 1.9; round(ctx, 2.3, 2.3, W0 - 4.6, H0 - 4.6, 6.4); ctx.stroke(); if (!special) return;
  ctx.strokeStyle = fade(N.ink, 0.65); ctx.lineWidth = 0.7; round(ctx, 4.6, 4.6, W0 - 9.2, H0 - 9.2, 4.6); ctx.stroke();
  round(ctx, 0.5, 0.5, W0 - 1, H0 - 1, 8); ctx.save(); ctx.clip();
  for (const [x, y, sx, sy] of [[W0, 0, -1, 1], [0, H0, 1, -1], [W0, H0, -1, -1]]) { ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy); ctx.fillStyle = g; ctx.beginPath(); for (const [u, v] of [[1.5, 1.5], [23, 1.5], [16, 6.5], [6.5, 6.5], [6.5, 16], [1.5, 23]]) ctx.lineTo(u, v); ctx.fill(); ctx.restore(); }
  ctx.restore();
}
const star = (ctx, x, y, s) => { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? s * 0.34 : s; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); };
const ART_H = 106;
// The picture with its frame and the plate for the name, which begins at `top`
function paintFace(ctx, type, special, top) {
  const r = { ctx }, T = toneOf(type), pic = artOf(type, special), base = pic ?? groundOf(special); ctx.save(); round(ctx, 1, 1, W0 - 2, H0 - 2, 7); ctx.clip();
  ctx.fillStyle = special ? T[2] : mixed(T[1], '#ffffff', 0.8); ctx.fillRect(0, 0, W0, H0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; if (base) ctx.drawImage(base, 0, 0, W0, ART_H);
  if (!pic) { const k = 62, x = (W0 - k) / 2 + 3, y = 27; if (special) { ray(ctx, W0 / 2 + 3, 57, 26, 90, T[0], 0.3, 5); glow(ctx, W0 / 2 + 3, 57, 52, T[1], 0.9); } else { ray(ctx, W0 / 2 + 3, 57, 22, 80, T[1], 0.2, 5); glow(ctx, W0 / 2 + 3, 57, 44, '#ffffff', 1); } hasKind(TYPES[type].glyph) ? typeBadge(r, type, W0 / 2, 56, 30) : drawIcon(r, ICON[type], x, y, k); }
  if (special) { ctx.globalCompositeOperation = 'screen'; [['#ff7ab8', 4], ['#ffe27a', 15], ['#7affd0', 25], ['#7ab8ff', 36]].forEach(([c, x]) => { ctx.fillStyle = fade(c, 0.13); ctx.beginPath(); for (const [u, v] of [[x + 44, 0], [x + 54, 0], [x - 6, ART_H], [x - 16, ART_H]]) ctx.lineTo(u, v); ctx.fill(); }); ctx.globalCompositeOperation = 'source-over'; }
  const edge = (d) => { ctx.beginPath(); ctx.moveTo(0, top + 5 + d); ctx.lineTo(W0, top - 3 + d); ctx.lineTo(W0, H0); ctx.lineTo(0, H0); ctx.closePath(); }, g = ctx.createLinearGradient(0, top, 0, H0);
  edge(-2.4); ctx.fillStyle = special ? T[0] : '#ffffff'; ctx.fill(); edge(0); if (special) { g.addColorStop(0, T[2]); g.addColorStop(1, N.ink); } else { g.addColorStop(0, T[1]); g.addColorStop(1, mixed(T[1], T[2], 0.35)); } ctx.fillStyle = g; ctx.fill();
  if (special) { ctx.save(); edge(0); ctx.clip(); ctx.fillStyle = fade(T[1], 0.5); for (const x of [30, 62, 92]) { ctx.beginPath(); for (const [u, v] of [[x + 12, top - 4], [x + 22, top - 4], [x, H0], [x - 10, H0]]) ctx.lineTo(u, v); ctx.fill(); } ctx.restore(); }
  ctx.restore(); frame(ctx, T, special);
}
// Everything that is printed on it; `read` = the text is open, hot = the man it is named after is the one who would play it
function paintCard(ctx, c, type, num, read, hot) {
  const r = { ctx }, special = isSpecialCard(c), su = SUITS[c.suit], T = toneOf(type), big = num ? 1.55 : 1, words = read ? lines(ctx, c.sig ? `${c.man?.short ?? 'He'} plays it: ${OWN[c.sig].text}` : c.rare ? RARES[c.rare].text : SHORT[type], 9.8, W0 - 18).slice(0, 4) : [], top = read ? 108 - words.length * 10 : 103, plus = plusOf(c), name = type !== c.type ? TYPES[type].name : cardName(c);
  ctx.fillStyle = fade('#000000', 0.45); round(ctx, 2, 5, W0, H0, 8); ctx.fill();
  stamp(ctx, `arena face ${type} ${special} ${top}`, 0, 0, W0, H0, 1, (q) => paintFace(q, type, special, top));
  // number and suit in the corner, like a playing card: they decide judgements and duels
  ctx.save(); ctx.scale(big, big); ctx.beginPath(); for (const [x, y] of [[2, 8], [8, 2], [29, 2], [29, 35], [15.5, 45], [2, 35]]) ctx.lineTo(x, y); ctx.closePath(); ctx.fillStyle = N.ink; ctx.fill(); ctx.strokeStyle = special ? T[0] : '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
  txt(ctx, c.n, 15.5, 20.5, 19, { align: 'center' }); ctx.beginPath(); ctx.arc(15.5, 31, 7.9, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); drawIcon(r, su.icon, 9, 24.5, 13); ctx.restore();
  if (special) { star(ctx, W0 - 15, 16, 11.5); ctx.fillStyle = N.ink; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke(); star(ctx, W0 - 15, 16, 7.6); ctx.fillStyle = T[0]; ctx.fill(); }
  // named after a player: his face below the number, where it is seen in every hand; green when he is the one who would play it now
  if (c.man && c.sig) { const y = read ? 56 : 60, q = read ? 10.5 : 13; ctx.save(); ctx.beginPath(); ctx.arc(15.5, y, q, 0, 7); ctx.fillStyle = N.ink; ctx.fill(); ctx.save(); ctx.clip(); ctx.translate(15.5 - q, y - q); picture(r, c.man, 'hero', 0, 0, q * 2, q * 2); ctx.restore(); ctx.strokeStyle = N.ink; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = hot ? N.good : N.gold; ctx.lineWidth = 1.8; ctx.stroke(); ctx.restore(); }
  // what it does: sign, name, and for a special card what it does better
  typeBadge(r, type, 15.5, top + 7, 11.5); const two = plus.length && !read, y = top + (two ? 18.5 : read ? 20 : 22);
  txt(ctx, name, 30, y, name.length > 11 ? 15 : 18.5, { italic: 1, line: 2.4, edge: fade(T[2], 0.9), max: W0 - 41 });
  if (two) txt(ctx, plus.join(' · '), 15 + (plus.join(' · ').length > 14 ? -4 : 14), y + 11.5, 10.6, { c: c.sig && !hot ? fade(T[0], 0.62) : T[0], max: plus.join(' · ').length > 14 ? W0 - 21 : W0 - 39 });
  words.forEach((q, i) => txt(ctx, q, 10, top + 33 + i * 10, 9.8, { w: 500 }));
}
// `c` in a box of width w with its middle at 0, 0. read = open its text. `as` = played as another type. num = only its number counts. dead 0..1 = it has been stopped
export function drawCard(r, c, w, { read = false, as = null, dim = false, num = false, dead = 0, lit = null, hot = false, t = 0 } = {}) {
  const { ctx } = r, k = w / W0, type = as ?? c.type;
  ctx.save(); ctx.scale(k, k); ctx.translate(-W0 / 2, -H0 / 2);
  if (lit) { ctx.save(); ctx.globalAlpha *= 0.55 + Math.sin(t * 6) * 0.15; ctx.strokeStyle = lit; ctx.lineWidth = 8; round(ctx, -1, -1, W0 + 2, H0 + 2, 9); ctx.stroke(); ctx.restore(); }
  stamp(ctx, `arena card ${type} ${c.sig ?? ''} ${c.rare ?? ''} ${type !== c.type} ${c.suit} ${c.n} ${num} ${read} ${hot} ${c.sig && c.man ? c.man.skill + c.man.side : ''}`, -PAD, -PAD, W0 + PAD * 2, H0 + PAD * 2, zoomFor(k), (q) => paintCard(q, c, type, num, read, hot));
  if (read && isSpecialCard(c)) { const x = ((t * 0.55) % 2) * 190 - 60; ctx.save(); round(ctx, 2, 2, W0 - 4, H0 - 4, 7); ctx.clip(); ctx.fillStyle = fade('#ffffff', 0.2); ctx.beginPath(); for (const [u, v] of [[x, 0], [x + 26, 0], [x - 30, H0], [x - 56, H0]]) ctx.lineTo(u, v); ctx.fill(); ctx.restore(); } // the foil catches the light
  if (dim || dead) { ctx.fillStyle = fade(N.ink, dim ? 0.62 : dead * 0.6); round(ctx, 0, 0, W0, H0, 7); ctx.fill(); }
  if (dead) { ctx.globalAlpha *= dead; ctx.strokeStyle = N.danger; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(22, 36); ctx.lineTo(78, 104); ctx.moveTo(78, 36); ctx.lineTo(22, 104); ctx.stroke(); }
  ctx.restore();
}
// one sentence for each plain card; the full rules stay in the rules pages
const SHORT = { shoot: 'Near goal: no Block, and their goal loses 1 HP.', dribble: 'One area forward, or past one defender.', onetwo: 'One area forward, or past one defender.', block: 'Stops a Shoot.', tackle: 'Stops a Dribble and wins the ball. May be a foul.', intercept: 'Stops a 1-2 and wins the ball.', coach: 'Your next Shoot this turn: 1 HP more.', fast: 'Draw 2 cards.', restrict: 'They lose a card you pick, face down.', foresee: 'See one of their cards. Draw 1.', exhaust: 'He needs yellow to draw next time.', poach: 'Put one down, take one of theirs.' };
export function drawBack(r, w, side) {
  const { ctx } = r, k = w / W0, c = side ? N.them : N.you;
  ctx.save(); ctx.scale(k, k); ctx.translate(-W0 / 2, -H0 / 2);
  stamp(ctx, `arena back ${side}`, 0, 0, W0, H0, zoomFor(k), (q) => { round(q, 1, 1, W0 - 2, H0 - 2, 7); q.fillStyle = mixed(c, N.ink, 0.62); q.fill(); q.save(); q.clip(); ray(q, W0 / 2, H0 / 2, 22, H0, c, 0.45, 3); q.restore(); hexa(q, W0 / 2, H0 / 2, 30); q.fillStyle = N.ink; q.fill(); q.strokeStyle = mixed(c, '#ffffff', 0.4); q.lineWidth = 3; q.stroke(); ball(q, W0 / 2, H0 / 2, 17, 0.4); q.lineWidth = 4; q.strokeStyle = mixed(c, '#ffffff', 0.55); round(q, 3, 3, W0 - 6, H0 - 6, 6); q.stroke(); });
  ctx.restore();
}
// A picture of a player in any box: `type` = a card type, 'hero' (his face) or 'joy'
export function picture(r, m, type, x, y, w, h, tone = m.side ? TONE.defence : TONE.attack) {
  const { ctx } = r; stamp(ctx, `arena pic ${m.skill}${m.side} ${type} ${w.toFixed(0)} ${h.toFixed(0)} ${tone[1]} ${kitId(kitOf(m))}`, x, y, w, h, 1, (q) => { q.translate(x, y); if (m.side) { q.translate(w, 0); q.scale(-1, 1); } paintScene(q, m, type, w, h, tone, type === 'joy'); });
}
export const skillName = (id) => SKILLS[id].name;
