// Hangs a body on the skeleton (rig.js). Nothing here knows a player by name: the parts are in parts.js and
// who wears them in look.js.
import { Fig, limb, ink, spikes, moved, fist, handPath, HAND, eye, disc, P, INK } from './anime.js';
import { pose } from './rig.js';
import { KITS, shadeOf, STYLES, JAW, SKULL, EAR, EYES, BROWS, NOSES, MOUTHS, BEARDS } from './parts.js';
let kit = KITS.red.field, punch = false;
const RAD = Math.PI / 180;

function loop(pts) { // closed curve through points
  const p = new Path2D(), n = pts.length, at = (i) => pts[(i + n) % n]; p.moveTo(...pts[0]);
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, ...c); }
  p.closePath(); return p;
}
const half = (prof, u) => prof.map(([t, a, b]) => [t, a + 8, -b * u]); // the side away from the light

const SIDE_SHOE = P('M -14,-12 C -17,4 -19,14 -17,31 L 42,31 C 48,29 46,18 36,12 C 24,6 15,0 13,-12 Z');
const GLOVE = P('M -12,-10 C -14,2 -18,10 -17,22 L -15,40 C -13,46 -8,46 -7,41 C -5,48 0,48 1,42 C 3,47 8,47 8,41 C 10,45 15,43 15,37 L 16,20 C 22,17 27,9 25,2 C 22,-3 17,0 14,7 L 12,-10 Z');
function foot(f, B, l) {
  const s = B.shoeS, r = -l.f, [x, y] = l.A;
  f.part(moved(SIDE_SHOE, x, y, s, r), B.boot, [(c) => {
    c.translate(x, y); c.rotate(r * RAD); c.scale(s, s);
    c.fillStyle = B.bootD; c.fill(P('M -22,-14 L -6,-14 C -9,4 -6,16 4,31 L -22,34 Z'));
    c.fillStyle = kit.main; c.fill(P('M 8,2 L 15,5 L 8,27 L 0,27 Z')); c.fill(P('M 20,7 L 26,10 L 20,27 L 13,27 Z'));
    c.fillStyle = '#2a2638'; c.fill(P('M -24,25 L 52,25 L 52,36 L -24,36 Z'));
  }]);
}
function leg(f, B, l, far) {
  const j = [l.H, l.K, l.A], w = B.legW, k = B.shoeS;
  foot(f, B, l);
  f.part(limb(j, w), far ? B.shade : B.skin, far ? [] : [limb(j, half(w, 0.35))], B.shade);
  f.part(limb(j, w, 0.6, 1, [3 * k, 2.4 * k], 3), far ? kit.socksD : kit.socks, [...(far ? [] : [limb(j, half(w, 0.3), 0.58, 1)]), (c) => { c.fillStyle = far ? shadeOf(kit.band ?? kit.main) : kit.band ?? kit.main; c.fill(limb(j, w, 0.625, 0.66, [7, 7], 3)); }], kit.socksD);
}
function arm(f, B, a, far) {
  if (kit.gloves) { // long sleeve and a big glove
    const j = [a.S, a.E, a.W], w = B.armW, s = B.hand * 0.55 + 0.72, g = [a.W[0] - Math.sin(a.a * RAD) * 2, a.W[1] - Math.cos(a.a * RAD) * 2], c0 = far ? kit.dark : kit.main;
    f.part([limb(j, w, 0, 1, [2, 2], 3), disc(...a.S, w[0][1] + 2)], c0, far ? [] : [limb(j, half(w, 0.35), 0.04, 1)], kit.dark);
    if (punch) { const o = far ? '#c9641f' : '#ff9a3a', q = s * 1.05; f.part(moved(HAND, ...g, q, -a.a), o); fist(f, ...g, q, -a.a, 1, o, far ? '#9c4715' : '#d96a1c'); return; }
    f.part(moved(GLOVE, ...g, s, -a.a), far ? '#c9641f' : '#ff9a3a', [moved(P('M -30,-10 L -4,-10 C -8,8 -9,24 -6,50 L -30,50 Z'), ...g, s, -a.a), moved(P('M -30,-10 L 30,-10 L 30,-1 L -30,-1 Z'), ...g, s, -a.a)], far ? '#9c4715' : '#d96a1c');
    f.draw((c) => { c.translate(...g); c.rotate(-a.a * RAD); c.scale(s, s); for (const x of [-7, 0.5, 7.5]) ink(c, [x, 20], [x + 0.6, 30], [x, 42], 2); });
    return;
  }
  const j = [a.S, a.E, a.W], w = B.armW, s = B.hand, c0 = far ? B.shade : B.skin, h = [a.W[0] + Math.sin(a.a * RAD) * 4 * s, a.W[1] + Math.cos(a.a * RAD) * 4 * s];
  f.part([limb(j, w), handPath(...h, s, -a.a, 1)], c0, far ? [] : [limb(j, half(w, 0.3))], B.shade);
  fist(f, ...h, s, -a.a, 1, c0, far ? B.deep : B.shade);
}
function sleeve(f, B, a, far) {
  if (kit.gloves) return; // drawn with the arm
  const j = [a.S, a.E, a.W], w = B.armW, g = B.hand * 5, r = w[0][1] + 2;
  f.part([limb(j, w, 0, 0.38, [2, g], 4), disc(...a.S, r)], far ? kit.dark : kit.main, [...(far ? [] : [limb(j, half(w, 0.45), 0.04, 0.4)]), (c) => { c.fillStyle = far ? kit.trimD : kit.trim; c.fill(limb(j, w, 0.335, 0.385, [g + 3, g + 3], 4)); }], kit.dark);
  if (B.captain && !far) f.part(limb(j, w, 0.17, 0.27, [g * 0.5 + 3, g * 0.7 + 3], 3), '#ffd24a', [limb(j, half(w, 0.45), 0.15, 0.3)], '#c98a24');
}

function pattern(B, on) { // the second colour of the shirt, bent with the spine
  const p = new Path2D(), poly = (q) => { q.forEach((a, i) => (i ? p.lineTo(...a) : p.moveTo(...a))); p.closePath(); }, R = Math.max(B.chest, B.waist, B.hem) * 1.5;
  const H = [-0.2, 0, 0.2, 0.4, 0.6, 0.8, 1, 1.12];
  if (kit.pattern === 'stripes') { const w = B.chest * 0.36; for (let x = -4.5 * w; x < R; x += 2 * w) poly([...H.map((h) => on(x, h)), ...H.slice().reverse().map((h) => on(x + w, h))]); }
  else if (kit.pattern === 'hoops') for (let h = -0.14; h < 1.05; h += 0.28) poly([on(-R, h), on(R, h), on(R, h + 0.14), on(-R, h + 0.14)]);
  else { const w = B.chest * 0.62, x = (h) => B.chest * (0.95 - 1.9 * h); poly([...H.map((h) => on(x(h) - w / 2, h)), ...H.slice().reverse().map((h) => on(x(h) + w / 2, h))]); }
  return p;
}
function shirt(f, B, J) {
  const { on } = J, sn = -J.sx, sf = J.sx, n = B.neckW, W = B.waist;
  const cloth = [
    loop([on(-B.back * 1.6, 0.8), on(-B.back * 0.55, 0.62), on(-W * 0.45, 0.3), on(-B.hem * 0.5, -0.2), on(-B.hem * 1.8, -0.2)]),
    loop([on(-n, 1.05), on(n + 12, 1.05), on(n * 0.9, 0.86), on(4, 0.8), on(-n * 0.6, 0.92)]),
    loop([on(-W * 0.6, 0.08), on(W * 0.2, 0.0), on(W * 0.9, 0.1), on(W * 0.3, -0.07), on(-W * 0.6, -0.08)])];
  const body = loop([on(-n - 5, 1.05), on(sn, 1.03), on(Math.min(sn, -B.back * 0.72) - 4, 0.9), on(-B.back * 0.94, 0.66), on(-W, 0.3), on(-B.hem, -0.1), on(0, -0.14), on(B.hem, -0.08), on(W * 1.02, 0.3), on(B.chest, 0.68), on(Math.max(sf, B.chest * 0.8) + 2, 0.9), on(sf, 1.02), on(n + 9, 1.04), on(6, 0.98)]);
  f.part(body, kit.main, [...cloth, ...(kit.pattern ? [(c) => { c.clip(pattern(B, on)); c.fillStyle = kit.alt; c.fill(body); c.fillStyle = kit.altD; for (const q of cloth) c.fill(q); }] : [])], kit.dark);
  f.draw((c) => {
    const w = B.headS * 2.4;
    ink(c, on(-W * 0.95, 0.22), on(-W * 0.6, 0.12), on(-W * 0.1, 0.12), w); ink(c, on(W * 0.98, 0.26), on(W * 0.7, 0.15), on(W * 0.3, 0.13), w);
    if (B.chest > 60) { ink(c, on(6, 0.66), on(B.chest * 0.5, 0.56), on(B.chest * 0.9, 0.68), w); ink(c, on(-B.chest * 0.55, 0.62), on(-B.chest * 0.2, 0.55), on(2, 0.66), w); }
    if (!B.num) return;
    const q = on(B.chest * 0.42, 0.76); c.translate(...q); c.rotate(J.chest * RAD); c.font = `700 ${B.chest > 60 ? 32 : 24}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.fillStyle = kit.num ?? '#fff'; if (kit.pattern && !kit.num) { c.lineWidth = 6; c.strokeStyle = INK; c.strokeText(B.num, 0, 8); } c.fillText(B.num, 0, 8);
  });
  return body;
}
function collar(f, B, J) {
  const { on } = J, n = B.neckW, d = B.headS;
  f.part([loop([on(-n * 0.9, 1.13), on(-n - 9 * d, 1.03), on(-2, 0.86), on(9, 0.95), on(0, 1.02)])], kit.trim, [loop([on(-n * 2, 1.1), on(-n * 0.5, 1.08), on(0, 0.92), on(-8, 0.8), on(-n * 2, 0.9)])], kit.trimD);
  f.part([loop([on(n * 0.95, 1.12), on(n + 11 * d, 1.03), on(n * 0.9 + 6, 0.87), on(9, 0.95), on(n * 0.6, 1.03)])], kit.trim);
}

// ---- heads: head units as in parts.js ----
const farEye = (c, x, y, s, o) => { c.save(); c.translate(x, y); c.scale(0.62, 1); eye(c, 0, 0, s, 1, o); c.restore(); };
function onHead(f, J, B) { // head-local -> world
  const r = J.head, s = B.headS, c = Math.cos(r * RAD), n = Math.sin(r * RAD), X = 0, Y = 74 * s;
  const o = [J.neck[0] - (X * c - Y * n), J.neck[1] - (X * n + Y * c)];
  return { at: (p) => moved(p, ...o, s, r), loc: (fn) => f.draw((g) => { g.translate(...o); g.rotate(r * RAD); g.scale(s, s); fn(g); }), pt: ([x, y]) => [o[0] + (x * c - y * n) * s, o[1] + (x * n + y * c) * s] };
}
// Hair that trails behind the body, a pony tail or a mane: `lag(i)` = where the head was a moment ago.
function chain(f, H, tone, lag, { root, L, k, dir, pull, tie, w0 = 9 }) {
  const a = H.pt(root), pts = [a]; let d = dir;
  for (let i = 1; i <= 6; i++) { const g = lag(i), q = pts.at(-1), v = [d[0] * L + g[0], d[1] * L + g[1]], m = Math.hypot(...v) || 1; const n = [v[0] / m, v[1] / m]; pts.push([q[0] + n[0] * L, Math.min(-8 - i * 2, q[1] + n[1] * L)]); d = [n[0] * 0.75 + pull[0], n[1] * 0.75 + pull[1]]; }
  const nrm = (i) => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(6, i + 1)], m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / m, -(q[0] - p[0]) / m]; };
  const off = (i, w, e = 0) => { const n = nrm(i); return [pts[i][0] + n[0] * w * k + n[1] * -e, pts[i][1] + n[1] * w * k + n[0] * e]; };
  const p = new Path2D(), Q = (c, b) => p.quadraticCurveTo(...c, ...b), r = tie ? w0 : 20;
  p.moveTo(...off(0, r)); Q(off(1, tie ? 16 : 24), off(2, tie ? 22 : 25)); Q(off(3, 27), off(5, 30)); Q(off(4, 18), off(4, 8)); Q(off(5, 10), pts[6]); Q(off(5, -8), off(4, -8)); Q(off(4, -20), off(5, -34)); Q(off(3, -30), off(2, tie ? -22 : -26)); Q(off(1, tie ? -16 : -26), off(0, -r)); p.closePath();
  const sh = new Path2D(); sh.moveTo(...off(0, 0)); sh.quadraticCurveTo(...off(2, -2), ...off(4, 2)); sh.lineTo(...pts[6]); sh.lineTo(...off(5, -44)); sh.lineTo(...off(2, -44)); sh.lineTo(...off(0, tie ? -20 : -30)); sh.closePath();
  f.part(p, tone[0], [sh], tone[1]);
  f.draw((c) => { ink(c, off(0, 3), off(2, 8), off(4, 10), 2.6); ink(c, off(1, -4), off(3, -8), off(4, -12), 2.4); });
  if (tie) f.part(loop([off(0, 11, -4), off(0, 12, 8), off(0, -12, 8), off(0, -11, -4)]), tie);
}
function ribbon(f, H, lag, [color, dark]) { // the two loose ends of a headband
  for (const [y, len, c] of [[-24, 13, dark], [-28, 17, color]]) {
    const pts = [H.pt([-52, y])]; let d = [-0.9, 0.45];
    for (let i = 1; i <= 5; i++) { const g = lag(i), q = pts.at(-1), v = [d[0] * len + g[0], d[1] * len + g[1]], m = Math.hypot(...v) || 1; d = [v[0] / m, v[1] / m]; pts.push([q[0] + d[0] * len, q[1] + d[1] * len]); d = [d[0] * 0.8 - 0.1, d[1] * 0.8 + 0.16]; }
    f.part(limb([pts[0], pts[2], pts[5]], [[0, 4, 4], [0.6, 7, 7], [1, 9, 9]]), c);
  }
}
// what the mouth does; `set` and `stern` leave it at rest
function mouth(c, mood, y) {
  if (mood === 'blow') { ink(c, [6, y - 14], [-4, y], [6, y + 13], 2.8); return; }
  if (mood === 'sad') { ink(c, [13, y + 6], [24, y - 5], [36, y + 4], 3.4); ink(c, [19, y + 10], [24, y + 8], [29, y + 10], 1.8); return; }
  if (mood === 'shock') { c.fillStyle = '#5a1522'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.ellipse(26, y + 3, 7, 10, 0, 0, 7); c.fill(); c.stroke(); return; }
  const m = { shout: P('M 11,-5 C 20,-9 32,-9 38,-7 C 39,4 34,15 26,16 C 17,16 11,6 11,-5 Z'), joy: P('M 7,-6 C 18,-3 31,-4 39,-9 C 39,5 33,14 24,14 C 15,13 8,5 7,-6 Z'), pain: P('M 11,0 C 20,-7 31,-7 38,-3 L 36,8 C 28,4 20,5 13,10 Z') }[mood];
  c.save(); c.translate(0, y); c.lineWidth = 4.4; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(m); c.fillStyle = mood === 'pain' ? '#fff' : '#5a1522'; c.fill(m); c.clip(m);
  if (mood === 'pain') { ink(c, [10, 5], [24, -2], [40, 3], 2); for (const x of [18, 24, 30]) ink(c, [x, -8], [x, 0], [x, 10], 1.6); } else { c.fillStyle = '#fff'; c.fillRect(0, -12, 50, mood === 'joy' ? 10 : 7.4); c.fillStyle = '#d4606a'; c.beginPath(); c.ellipse(25, 16, 9, 6, 0, 0, 7); c.fill(); }
  c.restore();
}
function shut(c, joy) { // closed eyes: happy arcs, or screwed up in pain
  if (joy) { ink(c, [-7, 11], [7, -8], [22, 10], 5); ink(c, [28, 10], [36, -7], [44, 9], 4.6); } else { ink(c, [-8, 1], [8, 10], [21, 9], 5); ink(c, [28, 9], [36, 10], [45, 2], 4.6); ink(c, [-6, 15], [4, 13], [12, 15], 2); }
}
const brow = (c, kind) => { c.fillStyle = INK; for (const d of BROWS[kind]) c.fill(P(d)); };
function head(f, B, H, mood, sway) {
  const L = B.look, S = STYLES[L.hair], [color, dark, light] = L.tone, X = L.extras, E = EYES[L.eyes], M = MOUTHS[L.mouth], G = BEARDS[L.beard];
  const hair = S.pts ? spikes(S.pts.map(([x, y], i) => { const w = i % 2 && i < S.sway ? 1 : 0; return [x + sway[0] * w, y + sway[1] * w]; }), ...S.bulge) : S.shape;
  const line = (c, [a, b, d, w, col]) => ink(c, a, b, d, w, col === 'shade' ? B.shade : col);
  // the fringe throws its own shadow on the face when nobody has drawn one
  const cast = S.faceShade ? [H.at(S.faceShade)] : [H.at(P(S.skull ? 'M -70,-90 L -30,-90 C -46,-52 -36,-20 -26,-2 C -20,12 -16,26 -12,36 C -4,50 0,60 12,82 L -70,90 Z' : 'M -70,-80 L -20,-80 C -14,-30 -22,6 -14,30 C -6,48 0,58 12,76 L -70,80 Z')), ...(hair && !S.skull ? [H.at(moved(hair, -3, 13))] : [])];
  f.part([H.at(EAR), H.at(JAW[L.jaw]), ...(S.skull ? [H.at(SKULL)] : [])], L.faceless ? '#0c0b16' : B.skin, cast, L.faceless ? '#05050b' : B.shade);
  if (S.shaved) H.loc((c) => { c.clip(SKULL); c.globalAlpha = S.shaveA ?? 0.42; c.fillStyle = dark; c.fill(S.shaved); });
  if (G?.tint) H.loc((c) => { c.clip(JAW[L.jaw]); c.globalAlpha = G.tint; c.fillStyle = dark; c.fill(G.shape); });
  if (L.hair === 'bald') H.loc((c) => { c.fillStyle = 'rgba(255,244,225,.55)'; c.fill(P('M -14,-62 C 2,-70 20,-64 28,-52 C 16,-58 0,-60 -14,-62 Z')); });
  if (G && !G.tint) f.part(H.at(G.shape), color, G.shade.map(H.at), dark);
  if (!L.faceless) H.loc((c) => {
    const o = { iris: L.iris[0], irisDark: L.iris[1], h: E.h, lid: E.lid, tilt: E.tilt };
    if (mood === 'shock') { o.h = 1.12; o.r = 0.5; }
    if (mood === 'sad') { o.h = Math.min(o.h, 0.6); o.tilt = 0.1; }
    if (mood === 'stern') o.h = Math.min(o.h, 0.7);
    if (mood === 'pain' || mood === 'joy') shut(c, mood === 'joy'); else {
      eye(c, 8, E.y, E.s, -1, o); farEye(c, 36, E.y, E.s, o);
      if (E.lash) { ink(c, [-5, 3], [-11, 0], [-14, -6], 3.4); ink(c, [-3, -1], [-8, -5], [-9, -11], 3); ink(c, [44, 1], [48, -2], [50, -7], 2.6); }
    }
    if (X.scar) { ink(c, [-6, -24], [4, 4], [-3, 34], 6.5, B.deep); ink(c, [-5, -20], [4, 4], [-2.4, 30], 2.4, '#d99a86'); }
    if (mood === 'shock') c.translate(0, -7);
    if (mood === 'sad') { c.fillStyle = INK; c.fill(P('M 21,-15 C 10,-12 0,-7 -13,0 L -12,-6 C -2,-14 10,-19 20,-21 Z M 28,-15 C 34,-14 40,-10 46,-3 L 47,-9 C 41,-16 35,-20 29,-21 Z')); } else brow(c, mood === 'stern' ? 'heavy' : L.brows);
    if (mood === 'shock') c.translate(0, 7);
    if (L.beard === 'spiky' && mood !== 'sad' && mood !== 'shock') { c.fillStyle = dark; c.fill(P('M 16,3 C 9,-6 0,-11 -12,-12.6 L -10,-9 C 0,-8 9,-3 16,5 Z')); }
    for (const l of NOSES[L.nose]) line(c, l);
    if (X.plaster) { c.save(); c.translate(3, 32); c.rotate(0.3); c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.roundRect(-13, -4, 23, 8.5, 4); c.fill(); c.stroke(); c.restore(); }
    if (mood && mood !== 'stern') mouth(c, mood, M.y); else {
      if (G?.lip) { c.fillStyle = B.skin; c.fill(G.lip); }
      for (const l of M.ink ?? []) line(c, l);
      if (M.teeth) { c.fillStyle = '#fff'; c.fill(M.teeth); c.lineWidth = 2.8; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(M.teeth); }
    }
    for (const l of G?.ink ?? []) line(c, l);
    if (mood === 'shock') for (let i = 0; i < 5; i++) ink(c, [-22 + i * 5, 22], [-22 + i * 5, 29], [-22 + i * 5, 36 + (i % 3) * 5], 1.8, B.shade);
    if (L.hair !== 'lion') ink(c, [-36, -1], [-31, 3], [-34, 11], 1.8);
    if (X.earring) { c.fillStyle = X.earring; c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.arc(-34, 22, 4.4, 0, 7); c.stroke(); c.fill(); }
    if (X.glasses) {
      const near = new Path2D(), far = new Path2D(); near.roundRect(-10, -5, 34, 25, 8); far.roundRect(29, -5, 18, 25, 7);
      c.fillStyle = 'rgba(200,232,255,.28)'; c.fill(near); c.fill(far); c.fillStyle = 'rgba(255,255,255,.75)'; c.save(); c.clip(near); c.fill(P('M -8,20 L 4,-8 L 9,-8 L -3,20 Z')); c.restore();
      c.strokeStyle = X.glasses; c.lineWidth = 3.4; c.stroke(near); c.stroke(far); c.beginPath(); c.moveTo(24, 4); c.quadraticCurveTo(27, 1, 29, 4); c.moveTo(-10, 2); c.lineTo(-34, -2); c.stroke();
    }
  });
  if (hair) {
    const W = H.at(hair), lit = H.at(moved(hair, 13, -17));
    f.part(W, color, S.shade ? S.shade.map(H.at) : [(c) => { c.fillStyle = dark; c.fillRect(-9e3, -9e3, 18e3, 18e3); c.fillStyle = color; c.fill(lit); }], dark);
    H.loc((c) => {
      c.save(); c.clip(hair); if (S.shine) { c.fillStyle = light; c.fill(S.shine); }
      if (S.freeLines) c.restore();
      for (const l of S.lines ?? []) line(c, l);
      if (!S.freeLines) c.restore();
    });
  }
  if (X.bandana) {
    f.part(H.at(P('M -61,-14 C -68,-62 -40,-94 -2,-94 C 38,-94 56,-64 52,-27 C 20,-40 -22,-36 -61,-14 Z')), X.bandana[0], [H.at(P('M -90,-100 L -34,-100 C -48,-60 -44,-30 -34,-20 L -90,0 Z'))], X.bandana[1]);
    H.loc((c) => { ink(c, [-58, -20], [-10, -50], [50, -36], 2.6); ink(c, [-30, -84], [-44, -60], [-50, -34], 2.6); });
  }
  if (X.band) f.part(H.at(P('M -55,-33 C -30,-27 18,-32 48,-46 L 50,-29 C 22,-14 -28,-9 -55,-17 Z')), X.band[0], [H.at(P('M -70,-50 L -22,-50 L -26,0 L -70,0 Z'))], X.band[1]);
}

export function drawBody(ctx, B, clip, t, o = {}) { // o.ago(seconds) = where the clip was, o.wind = push on the hair, o.kit, o.mood
  const set = KITS[o.kit ?? 'red']; kit = typeof o.kit === 'object' ? o.kit : clip.gk || B.gk ? set.keeper : set.field; punch = kit.gloves && !!clip.fist;
  // he makes the face from just before the decisive moment until he recovers
  const mood = clip.mood && t > (clip.hit ? clip.hit - 0.09 : clip.from ?? 0.08) && t < (clip.hit ? clip.hit + 0.22 : 0.9) ? clip.mood : null;
  const f = new Fig(...B.line.map((w) => w * (o.bold ?? 1))), J = pose(clip, t, B), H = onHead(f, J, B);
  const W = o.wind ?? [0, 0], ago = o.ago ?? ((d) => (clip.loop ? t - d / clip.dur : Math.max(0, t - d / clip.dur)));
  const back = (i, d = 0.05) => { const q = pose(clip, ago(i * d), B); return [q.neck[0] - J.neck[0] - (clip.loop && !clip.still ? i * 6 : 0) + W[0] * i, q.neck[1] - J.neck[1] + W[1] * i]; };
  const S = STYLES[B.look.hair], lag = (i) => { const [u, v] = back(1.4 + i * 0.5); const m = Math.min(1, 60 / (Math.hypot(u, v) || 1)); return [u * 0.55 * m, v * 0.55 * m]; };
  if (S.back) chain(f, H, B.look.tone, lag, S.back);
  const tied = B.look.extras.band ?? B.look.extras.bandana; if (tied) ribbon(f, H, lag, tied);
  if (o.arms !== false) { arm(f, B, J.aF, true); sleeve(f, B, J.aF, true); }
  const w = B.legW, short = (l) => limb([l.H, l.K, l.A], w, 0, 0.3, [3, B.shoeS * 11], 4), stripe = (l, c) => { c.fillStyle = kit.side ?? kit.main; c.fill(limb([l.H, l.K, l.A], w.map(([q, a, b]) => [q, 4, 5]), 0, 0.31)); };
  leg(f, B, J.lF, true); f.part(short(J.lF), kit.shortsD);
  leg(f, B, J.lN, false);
  const { on } = J, hip = loop([on(-B.hem * 0.8, 0.1), on(-B.hem * 0.98, -0.12), on(-B.hem * 0.6, -0.27), on(B.hem * 0.45, -0.27), on(B.hem * 0.92, -0.12), on(B.hem * 0.8, 0.1)]), lj = [J.lN.H, J.lN.K, J.lN.A];
  f.part([hip, short(J.lN)], kit.shorts, [limb(lj, w.map(([q, a, b]) => [q, a + 14, -b * 0.55]), 0, 0.32), loop([on(-B.hem * 1.2, 0.1), on(B.hem * 1.2, 0.1), on(B.hem * 1.2, -0.13), on(0, -0.19), on(-B.hem * 1.2, -0.16)]), (c) => stripe(J.lN, c)], kit.shortsD);
  const n = B.neckW, neck = loop([on(-n, 0.9), on(-n, 1.02), on(-n * 0.8, 1.24), on(n, 1.24), on(n * 1.05, 1.02), on(n * 1.2, 0.88)]);
  f.part(neck, B.skin, [loop([on(-n * 1.4, 0.92), on(-n * 1.4, 1.3), on(n * 1.5, 1.3), on(n * 1.1, 1.08), on(0, 1.02)])], B.shade);
  const body = shirt(f, B, J); collar(f, B, J);
  { const [x, y] = back(1), r = -J.head * RAD, m = Math.min(1, 16 / (Math.hypot(x, y) || 1)) * 0.8; head(f, B, H, o.mood ? (o.mood === 'set' ? null : o.mood) : mood, [(x * Math.cos(r) - y * Math.sin(r)) * m, (x * Math.sin(r) + y * Math.cos(r)) * m]); }
  if (o.arms !== false) { arm(f, B, J.aN, false); sleeve(f, B, J.aN, false); }
  // the shoulder seam: sleeve and shirt are one cloth, only the armpit keeps its line
  if (o.arms !== false) f.draw((c) => { c.clip(body); c.fillStyle = kit.main; const r = B.armW[0][1], q = on(-J.sx + r * 0.62, 0.99); c.beginPath(); c.arc(...q, r * 0.62, 0, 7); c.fill(); });
  f.render(ctx);
  return J;
}
// One arm by itself, for the cutscenes: `j` = shoulder, elbow, hand; `s` = scale of the body. The hand is separate.
export function drawArm(ctx, B, j, s, wear, bold = 1) {
  const w = B.armW.map(([t, a, b]) => [t, a * s, b * s]), f = new Fig(...B.line.map((v) => v * s * bold)), g = 5 * s * B.hand, c0 = wear.gloves ? wear.main : B.skin, c1 = wear.gloves ? wear.dark : B.shade;
  f.part(limb(j, w), c0, [limb(j, half(w, 0.3))], c1);
  if (!wear.gloves) f.part([limb(j, w, 0, 0.36, [2 * s, g], 3), disc(...j[0], w[0][1] + 2 * s)], wear.main, [limb(j, half(w, 0.45), 0.04, 0.4), (c) => { c.fillStyle = wear.trim; c.fill(limb(j, w, 0.31, 0.365, [g + 3, g + 3], 3)); }], wear.dark);
  else f.part(limb(j, w, 0.88, 1, [3 * s, 5 * s], 2), '#d96a1c');
  if (B.captain && j[0][0] < 0) f.part(limb(j, w, 0.16, 0.25, [g * 0.6 + 3, g * 0.7 + 3], 3), '#ffd24a');
  f.render(ctx);
}
// The bare skeleton.
export function drawBones(ctx, J, B, { near = '#e0452f', far = '#8d97b5', ghost = false } = {}) {
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  const line = (pts, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.stroke(); }, w = ghost ? 5 : 11;
  const dot = (p, c, r = ghost ? 6 : 10) => { ctx.beginPath(); ctx.arc(...p, r, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = ghost ? 3 : 5; ctx.stroke(); };
  const A = (a, c) => { line([J.spine.at(-1), a.S, a.E, a.W], c, w); [a.S, a.E, a.W].forEach((p) => dot(p, c)); }, L = (l, c) => { line([J.spine[0], l.H, l.K, l.A, l.toe], c, w); line([l.A, l.heel, l.toe], c, w * 0.7); [l.H, l.K, l.A].forEach((p) => dot(p, c)); };
  A(J.aF, far); L(J.lF, far); line(J.spine, INK, w); L(J.lN, near); A(J.aN, near);
  const r = J.head * RAD, s = B.headS, o = [J.neck[0] + Math.sin(r) * 66 * s, J.neck[1] - Math.cos(r) * 66 * s];
  line([J.spine.at(-1), J.neck], INK, w); ctx.lineWidth = w * 0.7; ctx.strokeStyle = INK; ctx.beginPath(); ctx.ellipse(...o, 40 * s, 50 * s, r, 0, 7); if (!ghost) { ctx.fillStyle = '#fff'; ctx.fill(); } ctx.stroke();
  line([[o[0] + Math.cos(r) * 26 * s, o[1] + Math.sin(r) * 26 * s], [o[0] + Math.cos(r) * 54 * s, o[1] + Math.sin(r) * 54 * s]], INK, w * 0.7);
  dot(J.spine[0], INK); dot(J.spine.at(-1), INK); ctx.restore();
}
