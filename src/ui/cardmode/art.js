// Card mode: the cards (docs/ART_STYLE.md). A card belongs to an action, never to a player: its picture shows somebody without a face (pictures.js), its colour the
// action (ink.js `toneOf`), its frame the class: basic, or special (gold cards and those named after a player, who has his face below the number).
import { stamp, stampIfTime } from '../manga.js';
import { drawIcon } from '../icons.js';
import { kindGlyph, hasKind } from '../kind_icons.js';
import { feel, moved } from '../motion.js';
import { SUITS, TYPES, OWN, RARES, cardName, isCurse } from '../../data/cardmode.js';
import { N, toneOf, mixed, fade, txt, lines, round, hexa, glow, ball } from './ink.js';
import { artOf, pictured } from './pictures.js';
import { mug, kitOf, whoIs, picture } from './figures.js';
export { mug, kitOf, whoIs, picture };
export { heart } from './ink.js';

export const RATIO = 1.4, isSpecialCard = (c) => !!(c.sig || c.rare);
export const suitIcon = (r, suit, x, y, s) => drawIcon(r, SUITS[suit].icon, x, y, s);

const ray = (ctx, x, y, n, len, c, a) => { ctx.fillStyle = fade(c, a); ctx.beginPath(); for (let i = 0; i < n; i++) { const g = (i / n) * Math.PI * 2, d = 0.05 + (i % 3) * 0.03; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(g - d) * len, y + Math.sin(g - d) * len); ctx.lineTo(x + Math.cos(g + d) * len, y + Math.sin(g + d) * len); } ctx.fill(); };
// what a card does beyond its type, in two words at most
const PLUS = { need: (v) => `+${v} Block`, dmg: (v) => `+${v} HP`, draw: (v) => `Draw ${v}`, lose: (v) => `Rob ${v}`, sure: () => 'Unstoppable', silent: () => 'No skills', two: () => '2 areas', worth: (v) => `${v} Blocks`, clean: () => 'No foul', alone: () => 'Any time', all: () => 'Whole hand', wide: () => 'Dribble too' };
export const plusOf = (c) => { const F = { ...(c.rare ? RARES[c.rare].fx : {}) }; if (c.sig) for (const [k, v] of Object.entries(OWN[c.sig].fx)) F[k] = typeof v === 'number' ? (F[k] ?? 0) + v : v; return Object.entries(F).map(([k, v]) => PLUS[k]?.(v)).filter(Boolean); };
// the signs of the special cards, white like those of the others (48 x 48, kind_icons.js)
const SIGN = {
  confuse: (c) => { c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i * 0.34, q = 2 + i * 0.47; c.lineTo(24 + Math.cos(a) * q, 24 + Math.sin(a) * q); } c.stroke(); },
  injure: (c) => { c.beginPath(); c.moveTo(28, 3); c.lineTo(15, 23); c.lineTo(30, 23); c.lineTo(18, 45); c.stroke(); },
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
  const r = { ctx }, T = toneOf(type), pic = artOf(type, special), base = pic; ctx.save(); round(ctx, 1, 1, W0 - 2, H0 - 2, 7); ctx.clip();
  ctx.fillStyle = special ? T[2] : mixed(T[1], '#ffffff', 0.8); ctx.fillRect(0, 0, W0, H0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; if (base) ctx.drawImage(base, 0, 0, W0, ART_H);
  if (!pic) { if (special) { ray(ctx, W0 / 2 + 3, 57, 26, 90, T[0], 0.3, 5); glow(ctx, W0 / 2 + 3, 57, 52, T[1], 0.9); } else { ray(ctx, W0 / 2 + 3, 57, 22, 80, T[1], 0.2, 5); glow(ctx, W0 / 2 + 3, 57, 44, '#ffffff', 1); } typeBadge(r, type, W0 / 2, 56, 30); }
  if (special) { ctx.globalCompositeOperation = 'screen'; [['#ff7ab8', 4], ['#ffe27a', 15], ['#7affd0', 25], ['#7ab8ff', 36]].forEach(([c, x]) => { ctx.fillStyle = fade(c, 0.13); ctx.beginPath(); for (const [u, v] of [[x + 44, 0], [x + 54, 0], [x - 6, ART_H], [x - 16, ART_H]]) ctx.lineTo(u, v); ctx.fill(); }); ctx.globalCompositeOperation = 'source-over'; }
  const edge = (d) => { ctx.beginPath(); ctx.moveTo(0, top + 5 + d); ctx.lineTo(W0, top - 3 + d); ctx.lineTo(W0, H0); ctx.lineTo(0, H0); ctx.closePath(); }, g = ctx.createLinearGradient(0, top, 0, H0);
  edge(-2.4); ctx.fillStyle = special ? T[0] : '#ffffff'; ctx.fill(); edge(0); if (special) { g.addColorStop(0, T[2]); g.addColorStop(1, N.ink); } else { g.addColorStop(0, T[1]); g.addColorStop(1, mixed(T[1], T[2], 0.35)); } ctx.fillStyle = g; ctx.fill();
  if (special) { ctx.save(); edge(0); ctx.clip(); ctx.fillStyle = fade(T[1], 0.5); for (const x of [30, 62, 92]) { ctx.beginPath(); for (const [u, v] of [[x + 12, top - 4], [x + 22, top - 4], [x, H0], [x - 10, H0]]) ctx.lineTo(u, v); ctx.fill(); } ctx.restore(); }
  ctx.restore(); frame(ctx, T, special);
}
// Everything that is printed on it; `read` = the text is open, hot = the man it is named after is the one who would play it
function paintCard(ctx, c, type, num, read, hot) {
  const r = { ctx }, black = isCurse(c), special = isSpecialCard(c), su = SUITS[c.suit], T = toneOf(type), big = num ? 1.55 : 1, words = read ? lines(ctx, c.sig ? `${c.man?.short ?? 'He'} plays it: ${OWN[c.sig].text}` : c.rare ? RARES[c.rare].text : SHORT[type], 9.8, W0 - 18).slice(0, 4) : [], top = read ? 108 - words.length * 10 : 103, plus = plusOf(c), name = type !== c.type ? TYPES[type].name : cardName(c);
  ctx.fillStyle = fade('#000000', 0.45); round(ctx, 2, 5, W0, H0, 8); ctx.fill();
  stamp(ctx, `card face ${type} ${special} ${top} ${pictured()}`, 0, 0, W0, H0, 1, (q) => paintFace(q, type, special, top));
  // number and suit in the corner, like a playing card: they decide judgements and duels. A curse has neither.
  if (!black) {
  ctx.save(); ctx.scale(big, big); ctx.beginPath(); for (const [x, y] of [[2, 8], [8, 2], [29, 2], [29, 35], [15.5, 45], [2, 35]]) ctx.lineTo(x, y); ctx.closePath(); ctx.fillStyle = N.ink; ctx.fill(); ctx.strokeStyle = special ? T[0] : '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
  txt(ctx, c.n, 15.5, 20.5, 19, { align: 'center' }); ctx.beginPath(); ctx.arc(15.5, 31, 7.9, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); drawIcon(r, su.icon, 9, 24.5, 13); ctx.restore(); }
  if (special) { star(ctx, W0 - 15, 16, 11.5); ctx.fillStyle = N.ink; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke(); star(ctx, W0 - 15, 16, 7.6); ctx.fillStyle = T[0]; ctx.fill(); }
  // named after a player: his face below the number, where it is seen in every hand; green when he is the one who would play it now
  if (c.sig && c.man) { const y = read ? 56 : 60, q = read ? 10.5 : 13; ctx.save(); ctx.beginPath(); ctx.arc(15.5, y, q, 0, 7); ctx.fillStyle = N.ink; ctx.fill(); ctx.save(); ctx.clip(); ctx.translate(15.5 - q, y - q); picture(r, c.man, 'hero', 0, 0, q * 2, q * 2); ctx.restore(); ctx.strokeStyle = N.ink; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = hot ? N.good : N.gold; ctx.lineWidth = 1.8; ctx.stroke(); ctx.restore(); }
  // what it does: sign, name, and for a special card what it does better
  typeBadge(r, type, 15.5, top + 7, 11.5); const two = plus.length && !read, y = top + (two ? 18.5 : read ? 20 : 22);
  txt(ctx, name, 30, y, name.length > 11 ? 15 : 18.5, { italic: 1, line: 2.4, edge: fade(T[2], 0.9), max: W0 - 41 });
  if (two) txt(ctx, plus.join(' · '), 15 + (plus.join(' · ').length > 14 ? -4 : 14), y + 11.5, 10.6, { c: c.sig && !hot ? fade(T[0], 0.62) : T[0], max: plus.join(' · ').length > 14 ? W0 - 21 : W0 - 39 });
  words.forEach((q, i) => txt(ctx, q, 10, top + 33 + i * 10, 9.8, { w: 500 }));
}
// Sizes of a whole card that are kept: see ZOOMS. `b` = { x, y, w, h }: the card is as wide as the box and stands over its middle.
// on = chosen, lit = a rim of light (true or a colour), known = the other side has seen it, off = of no use now, dead 0..1 (or true) = it has been stopped, as = played as another
// type, num = only its number counts, hot = the man it is named after would play it, mark = 'bad' | 'good' (track_view.js), read = its text is open, name = it rises under the pointer
export function drawCard(r, c, b, { on = false, lit = null, known = false, off = false, dead = 0, as = null, name = null, hot = false, num = false, mark = null, read = false, t = 0 } = {}) {
  const { ctx } = r, k = b.w / W0, type = as ?? c.type, glow_ = on ? '#ffffff' : lit === true ? N.gold : lit, x = b.x + b.w / 2, y = b.y + b.h / 2;
  moved(ctx, b, name ? feel(name, { hot: !!(on || lit === true) }) : { up: 0, down: 0 }, () => {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-W0 / 2, -H0 / 2);
    if (glow_) { ctx.save(); ctx.globalAlpha *= on ? 0.95 : 0.6 + Math.sin(t * 6) * 0.15; ctx.strokeStyle = glow_; ctx.lineWidth = on ? 6 : 8; round(ctx, -1, -1, W0 + 2, H0 + 2, 9); ctx.stroke(); ctx.restore(); }
    const key = `card ${type} ${c.sig ?? ''} ${c.rare ?? ''} ${type !== c.type} ${c.suit} ${c.n} ${num} ${read} ${hot} ${c.sig && c.man ? whoIs(c.man) : ''} ${pictured()}`;
    // no time left in this frame: the colour and the number, until the picture is there
    if (!stampIfTime(ctx, key, -PAD, -PAD, W0 + PAD * 2, H0 + PAD * 2, zoomFor(k), (q) => paintCard(q, c, type, num, read, hot))) { const T = toneOf(type); ctx.fillStyle = mixed(T[1], '#ffffff', 0.75); round(ctx, 1, 1, W0 - 2, H0 - 2, 7); ctx.fill(); ctx.fillStyle = T[1]; ctx.fillRect(2, 103, W0 - 4, H0 - 106); txt(ctx, c.n || '', 15.5, 20.5, 19, { align: 'center', line: 3 }); }
    if (read && isSpecialCard(c)) { const X = ((t * 0.55) % 2) * 190 - 60; ctx.save(); round(ctx, 2, 2, W0 - 4, H0 - 4, 7); ctx.clip(); ctx.fillStyle = fade('#ffffff', 0.2); ctx.beginPath(); for (const [u, v] of [[X, 0], [X + 26, 0], [X - 30, H0], [X - 56, H0]]) ctx.lineTo(u, v); ctx.fill(); ctx.restore(); } // the foil catches the light
    if (off || dead) { ctx.fillStyle = fade(N.ink, off ? 0.6 : Number(dead) * 0.6); round(ctx, 0, 0, W0, H0, 7); ctx.fill(); }
    if (known) { ctx.beginPath(); ctx.arc(W0 - 15, 42, 10, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = N.ink; ctx.lineWidth = 1.6; ctx.stroke(); drawIcon(r, 'hawk_eye', W0 - 23, 34, 16); }
    if (mark) badge(r, 17, 86, 11, mark);
    if (dead) { ctx.globalAlpha *= Number(dead); for (const [w, col] of [[14, N.ink], [8.5, N.danger]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(22, 36); ctx.lineTo(78, 104); ctx.moveTo(78, 36); ctx.lineTo(22, 104); ctx.stroke(); } }
    ctx.restore();
  }, { lift: 3, grow: 0.03 });
}
// On a card in the hand: played now it would be in vain ('bad'), or it is worth more than usual ('good')
export function badge(r, x, y, s, mark) {
  const { ctx } = r, q = s * 0.48; for (const [w, c] of [[s + 2, N.ink], [s + 0.9, '#ffffff'], [s, mark === 'bad' ? '#b3202f' : '#1d8a4c']]) { ctx.beginPath(); ctx.arc(x, y, w, 0, 7); ctx.fillStyle = c; ctx.fill(); }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = s * 0.34; ctx.lineCap = 'round'; ctx.beginPath(); if (mark === 'bad') { ctx.moveTo(x - q, y - q); ctx.lineTo(x + q, y + q); ctx.moveTo(x + q, y - q); ctx.lineTo(x - q, y + q); } else { ctx.moveTo(x - q, y + q * 0.5); ctx.lineTo(x, y - q * 0.7); ctx.lineTo(x + q, y + q * 0.5); } ctx.stroke();
}
// one sentence for each plain card; the full rules stay in the rules pages
const SHORT = { confuse: 'Does nothing. It only takes a place in your hand.', injure: 'While you hold it you play at most 3 cards a turn.', shoot: 'Near goal: no Block, and their goal loses 1 HP.', dribble: 'One area forward, or past one defender.', onetwo: 'One area forward, or past one defender.', block: 'Stops a Shoot, with a man in its way.', tackle: 'Stops a Dribble and wins the ball. May be a foul.', intercept: 'Stops a 1-2 and wins the ball.', coach: 'Your next Shoot this turn: 1 HP more.', fast: 'Draw 2 cards.', restrict: 'They lose a card you pick, face down.', foresee: 'See one of their cards. Draw 1.', exhaust: 'He needs yellow to draw next time.', poach: 'Put one down, take one of theirs.' };
export function cardBack(r, b, home) {
  const { ctx } = r, k = b.w / W0, c = home ? N.you : N.them;
  ctx.save(); ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.scale(k, k); ctx.translate(-W0 / 2, -H0 / 2);
  stamp(ctx, `card back ${home} ${pictured()}`, 0, 0, W0, H0, zoomFor(k), (q) => { round(q, 1, 1, W0 - 2, H0 - 2, 7); q.fillStyle = mixed(c, N.ink, 0.62); q.fill(); q.save(); q.clip(); ray(q, W0 / 2, H0 / 2, 22, H0, c, 0.45); q.restore(); hexa(q, W0 / 2, H0 / 2, 30); q.fillStyle = N.ink; q.fill(); q.strokeStyle = mixed(c, '#ffffff', 0.4); q.lineWidth = 3; q.stroke(); ball(q, W0 / 2, H0 / 2, 17, 0.4); q.lineWidth = 4; q.strokeStyle = mixed(c, '#ffffff', 0.55); round(q, 3, 3, W0 - 6, H0 - 6, 6); q.stroke(); });
  ctx.restore();
}
export function turning(r, k, b, back, front) {
  const { ctx } = r, s = Math.abs(Math.cos(Math.PI * Math.max(0, Math.min(1, k)))), cx = b.x + b.w / 2;
  ctx.save(); ctx.translate(cx, 0); ctx.scale(Math.max(0.02, s), 1); ctx.translate(-cx, 0); (k < 0.5 ? back : front)(); ctx.restore();
}
