// The drama: WHEN each pose is shown, and what the world does about it. Everything is a pure function of the
// time since the clip began, so it can be scrubbed, slowed down and replayed.
//   beats  [second, position in the clip]: a flat stretch is a hold, a steep one a snap
//   cam    [second, zoom, tilt, darkness 0..1, x offset]
//   shiver [from, to, size]            the body trembles: strain, or the freeze at the moment of impact
//   lines  [from, to, 'speed'|'focus'] ghosts / smear / plume / charge [from, to]
//   hits   {t, p: 'ball'|'feet', power}: shake, shock wave, debris; `impact` = the inverted manga frame
import { INK, ink, P } from '../../src/ui/anime.js';
import { CLIPS, pose } from '../../src/ui/rig.js';
import { drawBody, drawBones } from '../../src/ui/body.js';

export const PLAY = {
  idle: { len: 2.4 },
  run: { len: 0.6 },
  gk_ready: { len: 0.8 },
  jump: { beats: [[0, 0], [0.16, 0.17], [0.24, 0.2], [0.56, 0.215], [0.63, 0.32], [0.8, 0.46], [1.35, 0.54], [1.5, 0.66], [1.58, 0.78], [1.9, 0.8], [2.2, 0.88], [2.55, 1]],
    cam: [[0, 1, 0, 0], [0.24, 1.18, -2, 0.3], [0.55, 1.26, -3, 0.5], [0.64, 0.92, 2, 0], [1.3, 1.06, 3, 0.15], [1.56, 1, 0, 0], [1.6, 1.12, 0, 0], [2.4, 1, 0, 0]],
    shiver: [[0.3, 0.56, 3]], charge: [[0.24, 0.56]], glint: 0.42, lines: [[0.56, 0.78, 'rise'], [1.42, 1.58, 'fall']], ghosts: [[0.56, 0.8]], hits: [{ t: 0.57, p: 'feet', power: 0.8 }, { t: 1.58, p: 'feet', power: 1.3 }] },
  fall: { beats: [[0, 0], [0.16, 0.06], [0.19, 0.1], [0.4, 0.105], [0.5, 0.19], [0.95, 0.25], [1.06, 0.33], [1.2, 0.38], [1.32, 0.43], [1.7, 0.5], [2.3, 0.56], [2.7, 0.66], [3.1, 0.76], [3.6, 0.87], [3.9, 0.89], [4.2, 1]],
    cam: [[0, 1, 0, 0], [0.19, 1.3, 6, 0.6], [0.4, 1.34, 7, 0.6], [0.5, 0.95, -4, 0.1], [0.95, 1.05, -5, 0.2], [1.06, 1, 0, 0], [1.7, 1.12, 0, 0], [2.4, 1.2, 0, 0.12], [4, 1, 0, 0]],
    shiver: [[0.19, 0.4, 7], [3.45, 3.85, 3]], lines: [[0.4, 0.62, 'speed']], ghosts: [[0.4, 0.62]], plume: [[1.3, 1.75]], hits: [{ t: 0.19, p: 'body', power: 1.5, impact: true }, { t: 1.06, p: 'body', power: 1.5 }, { t: 1.32, p: 'body', power: 0.7 }] },
  kick: { beats: [[0, 0], [0.14, 0.16], [0.26, 0.29], [0.72, 0.335], [0.77, 0.4], [0.84, 0.42], [0.88, 0.5], [1.14, 0.502], [1.21, 0.6], [1.75, 0.635], [1.95, 0.76], [2.15, 0.88], [2.5, 0.9], [2.8, 1]],
    cam: [[0, 1, 0, 0], [0.26, 1.1, -3, 0.35], [0.72, 1.3, -6, 0.75], [0.78, 1.12, 0, 0.4], [0.88, 1.36, 4, 0.8, 60], [1.14, 1.4, 5, 0.8, 60], [1.22, 0.86, 0, 0, 120], [1.7, 0.92, 0, 0, 90], [2.3, 1, 0, 0]],
    shiver: [[0.4, 0.7, 2.5], [0.88, 1.14, 5]], charge: [[0.3, 0.74]], glint: 0.5, smear: [[0.8, 0.95], [1.14, 1.28]], lines: [[0.26, 0.74, 'focus'], [1.14, 1.5, 'speed']], ghosts: [[0.02, 0.26], [1.14, 1.26]],
    hits: [{ t: 0.77, p: 'feet', power: 0.9 }, { t: 0.88, p: 'ball', power: 0.7, impact: true }, { t: 1.14, p: 'ball', power: 2 }] },
  volley: { beats: [[0, 0], [0.12, 0.14], [0.36, 0.16], [0.46, 0.3], [1.02, 0.4], [1.07, 0.42], [1.11, 0.5], [1.38, 0.502], [1.45, 0.6], [1.85, 0.635], [1.98, 0.7], [2.06, 0.78], [2.4, 0.8], [2.7, 0.88], [3, 1]],
    cam: [[0, 1, 0, 0], [0.36, 1.15, -2, 0.3], [0.48, 1, 3, 0.4], [1.02, 1.28, 9, 0.8], [1.11, 1.42, 12, 0.85, 60], [1.38, 1.46, 13, 0.85, 60], [1.46, 0.86, 2, 0, 110], [1.9, 0.94, 0, 0, 60], [2.06, 1.1, 0, 0], [2.7, 1, 0, 0]],
    shiver: [[0.2, 0.36, 2.5], [1.11, 1.38, 5]], charge: [[0.5, 1.04]], glint: 0.78, smear: [[1.04, 1.18], [1.38, 1.54]], lines: [[0.5, 1.06, 'focus'], [1.38, 1.76, 'speed']], ghosts: [[0.36, 0.54], [1.38, 1.5]],
    hits: [{ t: 0.37, p: 'feet', power: 0.8 }, { t: 1.11, p: 'ball', power: 0.7, impact: true }, { t: 1.38, p: 'ball', power: 2 }, { t: 2.06, p: 'feet', power: 1 }] },
  header: { beats: [[0, 0], [0.14, 0.15], [0.22, 0.18], [0.42, 0.19], [0.54, 0.32], [1.1, 0.43], [1.14, 0.5], [1.38, 0.502], [1.45, 0.6], [1.7, 0.63], [1.86, 0.72], [1.93, 0.78], [2.3, 0.8], [2.55, 0.88], [2.85, 1]],
    cam: [[0, 1, 0, 0], [0.4, 1.2, -2, 0.3], [0.54, 1, -4, 0.35], [1.1, 1.26, -10, 0.8], [1.14, 1.42, 6, 0.8, 50], [1.38, 1.46, 7, 0.8, 50], [1.46, 0.88, 0, 0, 90], [1.93, 1.1, 0, 0], [2.6, 1, 0, 0]],
    shiver: [[0.24, 0.42, 2.5], [1.14, 1.38, 5]], charge: [[0.56, 1.1]], glint: 0.84, smear: [[1.1, 1.2]], lines: [[0.42, 0.56, 'rise'], [0.6, 1.1, 'focus'], [1.38, 1.7, 'speed']], ghosts: [[0.42, 0.58], [1.1, 1.18], [1.38, 1.48]],
    hits: [{ t: 0.43, p: 'feet', power: 0.9 }, { t: 1.14, p: 'ball', power: 0.7, impact: true }, { t: 1.38, p: 'ball', power: 1.8 }, { t: 1.93, p: 'feet', power: 1.2 }] },
  tackle: { beats: [[0, 0], [0.12, 0.12], [0.34, 0.14], [0.42, 0.25], [0.58, 0.4], [0.8, 0.402], [1.25, 0.6], [1.6, 0.74], [1.95, 0.75], [2.2, 0.88], [2.5, 1]],
    cam: [[0, 1, 0, 0], [0.34, 1.2, 3, 0.4], [0.42, 0.95, 3, 0], [0.58, 1.34, 5, 0.75, 70], [0.8, 1.38, 6, 0.75, 70], [0.88, 0.98, 2, 0, 40], [1.6, 1.08, 0, 0], [2.4, 1, 0, 0]],
    shiver: [[0.16, 0.34, 2], [0.58, 0.8, 5]], glint: 0.2, lines: [[0.34, 0.58, 'speed'], [0.8, 1.15, 'speed']], ghosts: [[0.02, 0.12], [0.34, 0.58]], plume: [[0.42, 0.58], [0.8, 1.6]],
    hits: [{ t: 0.35, p: 'feet', power: 0.7 }, { t: 0.58, p: 'ball', power: 0.7, impact: true }, { t: 0.8, p: 'ball', power: 1.5 }] },
  block: { beats: [[0, 0], [0.1, 0.17], [0.42, 0.21], [0.52, 0.36], [0.6, 0.46], [0.94, 0.462], [1.04, 0.6], [1.14, 0.7], [1.5, 0.78], [2, 0.86], [2.4, 1]],
    cam: [[0, 1, 0, 0], [0.42, 1.18, 0, 0.5], [0.52, 1.05, -3, 0.3], [0.6, 1.4, -6, 0.85, 60], [0.94, 1.46, -8, 0.85, 60], [1.02, 0.92, 2, 0], [1.5, 1.05, 0, 0], [2.3, 1, 0, 0]],
    shiver: [[0.2, 0.42, 2], [0.6, 0.94, 8]], glint: 0.28, lines: [[0.2, 0.6, 'focus'], [0.94, 1.15, 'back']], ghosts: [[0.42, 0.56], [0.94, 1.08]], plume: [[1.12, 1.6]],
    hits: [{ t: 0.43, p: 'feet', power: 0.8 }, { t: 0.6, p: 'ball', power: 1, impact: true }, { t: 0.94, p: 'ball', power: 1.8 }, { t: 1.13, p: 'feet', power: 0.7 }] },
  intercept: { beats: [[0, 0], [0.1, 0.16], [0.5, 0.2], [0.6, 0.38], [0.64, 0.42], [0.88, 0.422], [1.25, 0.6], [1.7, 0.64], [2, 0.82], [2.3, 1]],
    cam: [[0, 1, 0, 0], [0.5, 1.28, 3, 0.75], [0.64, 1.25, -4, 0.6, 60], [0.88, 1.3, -5, 0.6, 60], [0.98, 1, 0, 0, 30], [1.7, 1.1, 0, 0], [2.3, 1, 0, 0]],
    shiver: [[0.64, 0.88, 3]], charge: [[0.16, 0.5]], glint: 0.32, lines: [[0.12, 0.5, 'focus'], [0.5, 0.7, 'speed']], ghosts: [[0.5, 0.7]], plume: [[0.52, 0.64], [0.88, 1.2]],
    hits: [{ t: 0.51, p: 'feet', power: 0.9 }, { t: 0.64, p: 'ball', power: 1.1, impact: true }] },
  cheer: { beats: [[0, 0], [0.12, 0.12], [0.34, 0.13], [0.44, 0.24], [1.0, 0.33], [1.12, 0.42], [1.18, 0.5], [1.75, 0.6], [1.95, 0.64], [2.02, 0.72], [2.5, 0.8], [3.2, 0.92], [3.5, 1]],
    cam: [[0, 1, 0, 0], [0.34, 1.12, 0, 0.2], [0.46, 0.95, 3, 0], [1, 1.12, 6, 0.3], [1.18, 1, 0, 0], [1.22, 1.24, 0, 0.5], [1.95, 1.34, -2, 0.6], [2.03, 1.05, 3, 0.3], [3.1, 1.2, 5, 0.3], [3.5, 1, 0, 0]],
    shiver: [[1.5, 1.95, 3], [2.05, 3.1, 3.5]], charge: [[1.3, 1.95]], lines: [[0.34, 0.5, 'rise'], [1.03, 1.18, 'fall'], [2.02, 3.1, 'focus']], ghosts: [[0.34, 0.5], [1.03, 1.18]],
    hits: [{ t: 0.35, p: 'feet', power: 0.8 }, { t: 1.18, p: 'feet', power: 2, impact: true }, { t: 2.02, p: 'feet', power: 1.6 }] },
  knees: { beats: [[0, 0], [0.14, 0.07], [0.32, 0.12], [0.4, 0.2], [0.75, 0.34], [1.25, 0.5], [2.6, 0.74], [2.95, 0.86], [3.3, 1]],
    cam: [[0, 1, 0, 0], [0.4, 0.95, 0, 0], [0.75, 1, 4, 0], [1.25, 1.22, 6, 0.45], [2.5, 1.36, 8, 0.5], [3.1, 1, 0, 0]],
    shiver: [[1.3, 2.5, 3]], lines: [[0.36, 0.8, 'speed'], [1.25, 2.5, 'focus']], ghosts: [[0.1, 0.5]], plume: [[0.4, 1.3]], hits: [{ t: 0.4, p: 'feet', power: 1.3 }, { t: 1.28, p: 'body', power: 1.2 }] },
  gk_catch: { beats: [[0, 0], [0.1, 0.15], [0.42, 0.19], [0.5, 0.3], [0.74, 0.46], [1.04, 0.462], [1.2, 0.58], [1.3, 0.7], [1.8, 0.8], [2.2, 0.86], [2.6, 1]],
    cam: [[0, 1, 0, 0], [0.42, 1.16, -2, 0.4], [0.5, 0.95, 2, 0.1], [0.74, 1.34, 5, 0.8], [1.04, 1.4, 6, 0.8], [1.3, 1, 0, 0], [1.34, 1.15, 0, 0], [2.4, 1, 0, 0]],
    shiver: [[0.22, 0.42, 2.5], [0.74, 1.04, 6]], charge: [[0.14, 0.42]], glint: 0.28, lines: [[0.42, 0.6, 'rise'], [0.74, 1.04, 'focus'], [1.18, 1.3, 'fall']], ghosts: [[0.42, 0.6], [1.14, 1.3]],
    hits: [{ t: 0.43, p: 'feet', power: 0.9 }, { t: 0.74, p: 'ball', power: 1.3, impact: true }, { t: 1.3, p: 'feet', power: 1.4 }] },
  gk_dive: { beats: [[0, 0], [0.1, 0.12], [0.5, 0.15], [0.58, 0.27], [1.05, 0.41], [1.1, 0.44], [1.4, 0.446], [1.52, 0.6], [2, 0.74], [2.5, 0.77], [2.85, 0.88], [3.2, 1]],
    cam: [[0, 1, 0, 0], [0.5, 1.25, 4, 0.7], [0.58, 0.95, -4, 0.2], [1.05, 1.15, -8, 0.6], [1.1, 1.3, -9, 0.8, 90], [1.4, 1.36, -10, 0.8, 90], [1.52, 1, 0, 0], [2.4, 1.1, 0, 0], [3.1, 1, 0, 0]],
    shiver: [[0.2, 0.5, 2.5], [1.1, 1.4, 5]], charge: [[0.14, 0.5]], glint: 0.32, lines: [[0.5, 0.72, 'speed'], [0.72, 1.4, 'focus']], ghosts: [[0.5, 0.9], [1.4, 1.52]], plume: [[1.52, 2]],
    hits: [{ t: 0.51, p: 'feet', power: 1.1 }, { t: 1.1, p: 'ball', power: 1.3, impact: true }, { t: 1.52, p: 'body', power: 1.5 }] },
  gk_punch: { beats: [[0, 0], [0.1, 0.15], [0.36, 0.19], [0.46, 0.31], [0.96, 0.415], [1.0, 0.48], [1.26, 0.482], [1.33, 0.58], [1.65, 0.62], [1.8, 0.74], [2.2, 0.77], [2.5, 0.88], [2.8, 1]],
    cam: [[0, 1, 0, 0], [0.36, 1.15, 0, 0.3], [0.46, 1, -3, 0.35], [0.96, 1.28, -8, 0.8], [1, 1.42, 6, 0.85, 60], [1.26, 1.46, 7, 0.85, 60], [1.34, 0.88, 0, 0, 100], [1.8, 1.1, 0, 0], [2.6, 1, 0, 0]],
    shiver: [[0.6, 0.96, 3], [1, 1.26, 5]], charge: [[0.48, 0.97]], glint: 0.7, smear: [[0.96, 1.06], [1.26, 1.4]], lines: [[0.36, 0.48, 'rise'], [0.5, 0.97, 'focus'], [1.26, 1.6, 'speed']], ghosts: [[0.36, 0.52], [0.96, 1.04], [1.26, 1.36]],
    hits: [{ t: 0.37, p: 'feet', power: 0.9 }, { t: 1, p: 'ball', power: 0.7, impact: true }, { t: 1.26, p: 'ball', power: 2 }, { t: 1.8, p: 'feet', power: 1.1 }] },
};

const track = (K, t, c = 1) => { if (t <= K[0][0]) return K[0][c] ?? 0; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const u = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]), a = K[i - 1][c] ?? 0, b = K[i][c] ?? 0; return a + (b - a) * u; } return K.at(-1)[c] ?? 0; };
export const lengthOf = (id) => PLAY[id].len ?? PLAY[id].beats.at(-1)[0];
export const clipAt = (id, s) => (PLAY[id].beats ? track(PLAY[id].beats, s) : s / PLAY[id].len);
const during = (list, s) => (list ?? []).find(([a, b]) => s >= a && s < b);
const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const out = (u) => 1 - (1 - u) ** 3;
// The second at which the ball is struck (the freeze starts) and the one at which it leaves.
function strike(id) { const b = PLAY[id].beats, h = CLIPS[id].hit; if (!b || !h) return null; const i = b.findIndex((q) => q[1] >= h - 1e-6); return { on: b[i][0], off: CLIPS[id].ball?.hold ? b[i][0] : b[i + 1][1] - b[i][1] < 0.01 ? b[i + 1][0] : b[i][0] }; }

let layer;
function silhouette(ctx, draw, color, alpha) { // one flat colour, for after-images
  const c = ctx.canvas; layer ??= document.createElement('canvas'); if (layer.width !== c.width || layer.height !== c.height) { layer.width = c.width; layer.height = c.height; }
  const g = layer.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.setTransform(ctx.getTransform()); draw(g);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= alpha; ctx.drawImage(layer, 0, 0); ctx.restore();
}
function star(c, x, y, r, a, color = '#fff') { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = color; c.beginPath(); for (let i = 0; i < 8; i++) { const q = (i / 8) * Math.PI * 2, R = i % 2 ? r * 0.12 : i % 4 ? r * 0.5 : r; c.lineTo(Math.cos(q) * R, Math.sin(q) * R); } c.closePath(); c.fill(); c.restore(); }
function puff(c, x, y, r, seed) { if (r < 1) return; c.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.257 + seed; c.moveTo(x + Math.cos(a) * r * 0.55 + r * 0.6, y + Math.sin(a) * r * 0.4); c.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.4, r * 0.6, 0, 7); } c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#efe6cf'; c.fill(); c.beginPath(); c.arc(x + r * 0.2, y + r * 0.35, r * 0.55, 0, 7); c.fillStyle = '#d6c9a8'; c.fill(); }
function ballAt(c, x, y, r, rot, sx = 1, dir = 0) {
  c.save(); c.translate(x, y); c.rotate(dir); c.scale(sx, 1 / sx); c.rotate(rot); c.beginPath(); c.arc(0, 0, r, 0, 7); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#fff'; c.fill(); c.clip(); c.fillStyle = INK;
  for (let i = 0; i < 6; i++) { const g = i * 1.2566, q = i < 5 ? r * 0.95 : 0; c.beginPath(); c.arc(Math.cos(g) * q, Math.sin(g) * q, r * 0.33, 0, 7); c.fill(); } c.restore();
}

// Draws one moment. W x H = the stage in its own units. o: fx, bones, scroll (seconds of running so far)
export function stage(x, W, H, id, B, s, o = {}) {
  const clip = CLIPS[id], p = PLAY[id], fx = o.fx !== false, at = (q) => (clip.loop ? clipAt(id, q) : clipAt(id, Math.max(0, q))), J = pose(clip, at(s), B), m = B.mass;
  const cam = (i) => (fx && p.cam ? track(p.cam, s, i) : i === 1 ? 1 : 0), zoom = cam(1), dark = cam(3), BASE = 0.55;
  // the camera trails a little behind the action
  let cx = 0, n = 0; if (!clip.loop) for (let i = 0; i < 6; i++) { cx += pose(clip, at(s - i * 0.025), B).x; n++; } cx = (n ? cx / n : 0) + cam(4) + (J.lean < -40 ? -20 : J.lean > 60 ? 90 : 20);
  let sx = 0, sy = 0;
  if (fx) {
    for (const h of p.hits ?? []) { const d = s - h.t; if (d >= 0 && d < 0.5) { const a = h.power * (h.p === 'ball' ? 1 : m) * 17 * Math.exp(-d * 9), q = Math.floor(d * 40); sx += (rnd(q + h.t * 90) - 0.5) * 2 * a * (h.p === 'feet' ? 0.4 : 1); sy += (q % 2 ? 1 : -1) * a * (h.p === 'feet' ? 1 : 0.5); } }
    if (id === 'run') { const d = ((s / 0.6) * 2) % 1; if (d < 0.35) sy += Math.cos(d * 40) * 3.4 * m * (1 - d / 0.35); }
  }
  const rise = Math.min(420, Math.max(0, J.rise)) * BASE, S = BASE * zoom, my = Math.min(235, 262 / zoom) + rise * (0.62 + Math.max(0, zoom - 1)); // what the camera looks at, above the floor
  const world = () => { x.translate(W * 0.47 + sx, H * 0.53 + sy); x.rotate((cam(2) * Math.PI) / 180); x.scale(S, S); x.translate(-cx, my / BASE); };
  const off = clip.loop && !clip.still ? (o.scroll ?? s) * clip.travel : 0;

  // ---- behind him ----
  x.fillStyle = '#f4f1e8'; x.fillRect(0, 0, W, H);
  x.save(); world();
  const L = cx - W / S, R = cx + W / S;
  x.fillStyle = '#e6dfcb'; x.fillRect(L, -330, R - L, 330); // hoardings, far away
  const par = off * 0.35 + cx * -0.65; x.fillStyle = '#d8cfb6'; for (let i = Math.floor((L + par) / 420) - 1; i * 420 - par < R; i++) x.fill(P(`M ${i * 420 - par} -330 l 190 0 l -70 330 l -190 0 Z`));
  x.fillStyle = '#4f9a52'; x.fillRect(L, -26, R - L, 900); x.fillStyle = '#458a48'; for (let i = Math.floor((L + off) / 560) - 1; i * 560 - off < R; i++) x.fill(P(`M ${i * 560 - off} -26 l 280 0 l -160 900 l -280 0 Z`));
  x.restore();
  if (dark > 0.01) { x.fillStyle = `rgba(20,14,38,${dark * 0.92})`; x.fillRect(0, 0, W, H); }
  const J0 = J.neck, body = [W * 0.47 + (J.spine[5][0] - cx) * S, H * 0.53 + (J.spine[5][1] + my / BASE) * S];
  const lines = fx && (id === 'run' ? [0, 9, 'speed'] : during(p.lines, s)), tick = Math.floor(s * 24);
  if (lines) streaks(x, W, H, lines[2], body, tick, dark, id === 'run' ? 0.45 : 1);

  // ---- the world around him ----
  x.save(); world();
  const near = Math.max(0.3, 1 - J.rise / 420); x.fillStyle = 'rgba(14,34,20,.35)'; x.beginPath(); x.ellipse(J.x + (J.lean < -40 ? 30 : 0), 6, (B.shoulder * 0.7 + 80) * near * (Math.abs(J.lean) > 50 ? 1.9 : 1), 15 * near, 0, 0, 7); x.fill();
  if (fx) {
    for (const [i, h] of (p.hits ?? []).entries()) shock(x, id, B, h, s, i, at, m);
    const ch = during(p.charge, s); if (ch) aura(x, J, B, (s - ch[0]) / (ch[1] - ch[0]), tick, B.fx[0]);
    for (const [a, b] of p.plume ?? []) for (let i = 0; i < 26; i++) { const q = a + ((b - a) * i) / 26, d = s - q; if (d < 0 || d > 0.55) continue; const z = pose(clip, at(q), B), u = d / 0.55, back = z.x > pose(clip, at(q - 0.03), B).x ? 1 : -1, X = (J.lean < -20 && back > 0 && id !== 'knees' && id !== 'fall' ? z.lN.toe[0] : id === 'gk_dive' ? z.aF.W[0] : z.x) - back * d * 260 * rnd(i); puff(x, X, -14 - out(u) * (60 + 130 * rnd(i + 9)), (24 + 34 * rnd(i + 4)) * Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.75)), i); }
    if (id === 'run') for (let i = 0; i < 6; i++) { const c = 0.3, q = Math.floor(s / c - i * 0.5 + 0.02) * c, k0 = s - Math.max(0, Math.floor(s / c) - i) * c - 0.05, u = k0 / 0.5; if (u < 0 || u > 1 || Math.floor(s / c) - i < 0) continue; for (let g = 0; g < 3; g++) puff(x, 40 - k0 * clip.travel * 0.8 - g * 34, -12 - out(u) * (30 + 40 * rnd(i + g)), (16 + 13 * m * rnd(g + q)) * Math.sin(Math.PI * Math.min(1, 0.3 + u * 0.7)), g + i); }
    // after-images
    if (during(p.ghosts, s)) for (const [i, a] of [[3, 0.22], [2, 0.34], [1, 0.5]]) { const q = s - i * 0.03; if (Math.abs(pose(clip, at(q), B).x - J.x) + Math.abs(pose(clip, at(q), B).rise - J.rise) > 12) silhouette(x, (g) => drawBody(g, B, clip, at(q), { kit: o.kit }), B.fx[1], a); }
  }
  const sh = fx && during(p.shiver, s), jx = sh ? (Math.floor(s * 45) % 2 ? 1 : -1) * sh[2] : 0;
  // stretch while he shoots up or down, squash when the ground stops him
  let st = 1; if (fx && !clip.loop) { const v = (J.rise - pose(clip, at(s - 0.02), B).rise) / 0.02; st = 1 + Math.min(0.13, Math.abs(v) / 26000); for (const h of p.hits ?? []) if (h.p !== 'ball' && s >= h.t && s < h.t + 0.22 && J.rise < 40) st = 1 - 0.13 * Math.exp(-(s - h.t) * 14); }
  const ball = clip.ball && hitBall(id, B, s, J, at);
  const behind = ball && clip.ball.hold && ball.held;
  if (behind && !o.bones) ballAt(x, ball.x, ball.y, 26, 0);
  x.save(); x.translate(J.x + jx, J.rise > 40 ? J.spine[5][1] : 0); x.scale(1 / Math.sqrt(st), st); x.translate(-J.x, J.rise > 40 ? -J.spine[5][1] : 0);
  const gust = fx ? (ch2(p, s) ? [Math.sin(s * 34) * 5 - 3, -16] : dark > 0.4 ? [-10 + Math.sin(s * 40) * 5, Math.cos(s * 31) * 5] : [0, 0]) : [0, 0];
  if (o.bones) drawBones(x, J, B); else drawBody(x, B, clip, at(s), { ago: (d) => at(s - d), wind: gust, kit: o.kit });
  x.restore();
  if (fx) { const sm = during(p.smear, s); if (sm) smear(x, clip, B, s, at); }
  if (ball && !behind || (ball && o.bones)) drawBall(x, ball, fx);
  if (fx && p.glint) { const d = s - p.glint; if (d > 0 && d < 0.28) { const u = d / 0.28, r = 130 * Math.sin(Math.PI * u) * B.headS; star(x, ...J.eye, r * 1.25, u * 0.9, B.fx[2]); star(x, ...J.eye, r, u * 0.9); } }
  x.restore();

  // ---- the manga frame at the moment of impact ----
  if (fx && !o.calm) for (const h of p.hits ?? []) {
    const d = s - h.t; if (!h.impact || d < 0 || d > 0.09) continue;
    const q = pointOf(id, B, h, at), X = W * 0.47 + (q[0] - cx) * S, Y = H * 0.53 + (q[1] + my / BASE) * S, one = d < 0.05;
    x.fillStyle = one ? '#000' : '#fff'; x.fillRect(0, 0, W, H); burst(x, W, H, X, Y, tick, one ? '#fff' : '#000', 60);
    x.save(); world();
    if (one) { silhouette(x, (g) => { g.lineWidth = 1; drawBody(g, B, clip, at(s), { kit: o.kit }); }, '#fff', 1); drawBody(x, B, clip, at(s), { kit: o.kit }); } else silhouette(x, (g) => drawBody(g, B, clip, at(s), { kit: o.kit }), '#000', 1);
    if (ball) drawBall(x, ball, fx);
    star(x, q[0], q[1], one ? 330 : 420, 0.4, one ? '#fff' : '#e0301e'); star(x, q[0], q[1], one ? 190 : 230, 0.8, one ? '#fff' : '#fff');
    x.restore();
    if (one) { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; x.fillRect(0, 0, x.canvas.width, x.canvas.height); x.globalCompositeOperation = 'color-dodge'; x.fillStyle = '#848484'; x.fillRect(0, 0, x.canvas.width, x.canvas.height); x.restore(); }
  }
}
const ch2 = (p, s) => during(p.charge, s);
function pointOf(id, B, h, at) { const J = pose(CLIPS[id], at(h.t), B); return h.p === 'ball' ? J.ball[CLIPS[id].ball.at] : h.p === 'feet' ? [J.x, 0] : [J.spine[5][0], J.rise > 40 ? J.spine[5][1] : 0]; }

function burst(x, W, H, X, Y, seed, color, r0) { x.fillStyle = color; for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.283 + rnd(i + seed) * 0.1, w = 0.012 + rnd(i * 3 + seed) * 0.035, r = r0 + rnd(i * 7 + seed) * 210; x.beginPath(); x.moveTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); x.lineTo(X + Math.cos(a - w) * 1800, Y + Math.sin(a - w) * 1800); x.lineTo(X + Math.cos(a + w) * 1800, Y + Math.sin(a + w) * 1800); x.fill(); } }
function streaks(x, W, H, kind, body, tick, dark, k) {
  const c = dark > 0.3 ? 'rgba(255,255,255,.85)' : 'rgba(27,21,38,.75)';
  if (kind === 'focus') { x.save(); x.globalAlpha = 0.75; burst(x, W, H, ...body, Math.floor(tick / 2), dark > 0.3 ? '#fff' : INK, 330); x.restore(); return; }
  x.save(); x.fillStyle = c; const v = kind === 'rise' || kind === 'fall';
  for (let i = 0; i < 34 * k; i++) { const a = rnd(i * 5 + tick * 13), b = rnd(i * 9 + tick * 7), l = 180 + 460 * rnd(i + tick), w = 1.5 + 5 * rnd(i * 2 + tick) * k; x.beginPath(); if (v) { const X = a * W, Y = b * H - l / 2; x.moveTo(X, Y); x.lineTo(X + w, Y + l * (kind === 'rise' ? 0.2 : 0.8)); x.lineTo(X, Y + l); x.lineTo(X - w, Y + l * 0.5); } else { const X = a * W - l / 2, Y = b * (H - 40); x.moveTo(X, Y); x.lineTo(X + l * (kind === 'back' ? 0.2 : 0.8), Y - w); x.lineTo(X + l, Y); x.lineTo(X + l * 0.5, Y + w); } x.fill(); }
  x.restore();
}
function aura(x, J, B, u, tick, color) { // tongues of heat rising off him, grit lifting from the grass
  const a = Math.min(1, u * 3), mid = J.spine[5], w = B.shoulder * 0.8 + 120, base = J.rise > 60 ? mid[1] + 330 : 0, h = (base - J.neck[1] + 260) * a;
  for (const [k, c, o] of [[1.15, color, 0.5], [0.82, '#fff3c4', 0.55]]) {
    x.save(); x.globalAlpha = o * a; x.fillStyle = c; x.beginPath(); const n = 7, W = w * k; x.moveTo(mid[0], base + 10);
    x.quadraticCurveTo(mid[0] - W, base, mid[0] - W, base - h * 0.25);
    for (let i = 0; i < n; i++) { // a lock of flame: up along a curve, back down into the next notch
      const x0 = mid[0] - W + (2 * W * i) / n, x1 = x0 + (2 * W) / n, q = 1 - Math.abs((i + 0.5) / n - 0.5) * 1.3, tip = base - h * k * (0.55 + 0.5 * q) - 90 * rnd(i * 3 + tick), sway = (rnd(i + tick * 3) - 0.5) * 60, notch = base - h * k * 0.55 * (i === n - 1 ? 0.45 : q + 0.25);
      x.quadraticCurveTo(x0 - 26, (tip + base - h * 0.4) / 2, (x0 + x1) / 2 + sway, tip); x.quadraticCurveTo(x1 - 34, (tip + notch) / 2 + 40, x1, notch);
    }
    x.quadraticCurveTo(mid[0] + W, base, mid[0], base + 10); x.fill(); x.restore();
  }
  const w0 = w; { const w = w0;
  x.fillStyle = INK; for (let i = 0; i < 16; i++) { const v = (u * 1.7 + rnd(i)) % 1, X = J.x + (rnd(i * 3) - 0.5) * 2 * (w + 90), r = 5 + 9 * rnd(i * 5); x.save(); x.translate(X, base - v * 420 * a); x.rotate(i + v * 5); x.fillRect(-r / 2, -r / 2, r, r * 0.7); x.restore(); } }
}
function shock(x, id, B, h, s, i, at, m) {
  const d = s - h.t; if (d < 0 || d > 0.9) return;
  const q = pointOf(id, B, h, at), pw = h.power * (h.p === 'ball' ? 1 : 0.6 + m * 0.45), u = Math.min(1, d / 0.42), ground = h.p !== 'ball' && q[1] > -60;
  if (u < 1) for (const [k, w] of [[1, 34], [0.66, 16]]) { const r = out(u) * 330 * pw * k + 20; x.lineWidth = w * (1 - u) + 5; x.strokeStyle = INK; x.beginPath(); x.ellipse(q[0], ground ? 4 : q[1], ground ? r : r * 0.5, ground ? r * 0.16 : r, 0, 0, 7); x.stroke(); x.lineWidth = Math.max(0.5, w * (1 - u)); x.strokeStyle = '#fff'; x.stroke(); }
  if (ground) {
    if (pw > 0.8) { x.save(); x.globalAlpha = Math.min(1, (0.9 - d) * 4); for (let c = 0; c < 9; c++) { const a = (c / 9) * 6.283 + rnd(c + i) * 0.5, l = (80 + 130 * rnd(c * 3 + i)) * pw; ink(x, [q[0], 6], [q[0] + Math.cos(a) * l * 0.5 + 14, 6 + Math.sin(a) * l * 0.13 - 8], [q[0] + Math.cos(a) * l, 6 + Math.sin(a) * l * 0.2], 13 * pw); } x.restore(); }
    for (let c = 0; c < 10; c++) { const g = c % 2 ? 1 : -1, z = Math.min(1, d / 0.6); if (z < 1) puff(x, q[0] + g * (40 + out(z) * (120 + 190 * rnd(c + i)) * pw), -10 - out(z) * 90 * rnd(c * 3) * pw, (20 + 30 * rnd(c * 7)) * pw * Math.sin(Math.PI * Math.min(1, 0.3 + z * 0.7)), c); }
    for (let c = 0; c < 16; c++) { const vx = (rnd(c * 11 + i) - 0.5) * 1500 * pw, vy = -(500 + 900 * rnd(c * 5 + i)) * Math.sqrt(pw), Y = vy * d + 1500 * d * d; if (Y > 10) continue; x.save(); x.translate(q[0] + vx * d, Y); x.rotate(c + d * 14); x.fillStyle = c % 3 ? '#2f7a3c' : '#5b3d25'; x.strokeStyle = INK; x.lineWidth = 3; x.beginPath(); x.moveTo(-10, 6); x.lineTo(12, 4); x.lineTo(2, -14); x.closePath(); x.stroke(); x.fill(); x.restore(); }
  } else if (d < 0.3) for (let c = 0; c < 14; c++) { const a = (c / 14) * 6.283 + rnd(c) * 0.4, r = 50 + out(d / 0.3) * (150 + 260 * rnd(c * 3)) * pw; ink(x, [q[0] + Math.cos(a) * r * 0.7, q[1] + Math.sin(a) * r * 0.7], [q[0] + Math.cos(a) * r * 0.9, q[1] + Math.sin(a) * r * 0.9], [q[0] + Math.cos(a) * r * 1.25, q[1] + Math.sin(a) * r * 1.25], 26 * (1 - d / 0.3), c % 2 ? '#fff' : '#ffd24a'); }
}
function smear(x, clip, B, s, at) { // the swing leaves a blade of light behind the limb
  const tip = [], mid = [], N = 30; for (let i = 0; i <= N; i++) { const J = pose(clip, at(s - (i / N) * 0.085), B); tip.push(clip.limb === 'toe' ? J.lN.toe : clip.limb === 'fist' ? J.ball.fist : J.ball.head); mid.push(clip.limb === 'toe' ? J.lN.K : clip.limb === 'fist' ? J.aN.E : J.neck); }
  if (Math.hypot(tip[0][0] - tip[N][0], tip[0][1] - tip[N][1]) < 60) return;
  const blade = (k, c, a) => { x.save(); x.globalAlpha = a; x.fillStyle = c; x.beginPath(); tip.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); for (let i = N; i >= 0; i--) { const w = k * (1 - i / N); x.lineTo(tip[i][0] + (mid[i][0] - tip[i][0]) * w, tip[i][1] + (mid[i][1] - tip[i][1]) * w); } x.fill(); x.restore(); };
  blade(0.75, B.fx[0], 0.8); blade(0.42, '#fff', 0.95);
}
function hitBall(id, B, s, J, at) {
  const D = CLIPS[id].ball, k = strike(id), a = pose(CLIPS[id], CLIPS[id].hit, B).ball[D.at], floor = (y) => Math.min(-26, y);
  if (s >= k.on && D.hold) return { held: true, x: J.ball.hands[0], y: J.ball.hands[1] };
  const y0 = D.ground ? -26 : a[1];
  if (s < k.on) { const d = k.on - s; return { x: a[0] - D.in[0] * d * (D.in[0] < 0 ? 1 : 1), y: floor(y0 + D.in[1] * d + (D.in[1] < -400 ? 500 * d * d : 0)), v: Math.hypot(...D.in), dir: Math.atan2(-D.in[1], D.in[0]), rot: -d * 14 }; }
  if (s < k.off) return { x: a[0] - 6 + (Math.floor(s * 45) % 2) * 6, y: y0, squash: 0.62, rot: 0 };
  const d = s - k.off, v = D.out; return { x: a[0] + v[0] * d, y: floor(y0 + v[1] * d + 700 * d * d), v: Math.hypot(...v) , dir: Math.atan2(v[1] + 1400 * d, v[0]), rot: d * 30, out: true, d };
}
function drawBall(x, b, fx) {
  if (b.held) return ballAt(x, b.x, b.y, 26, 0);
  if (fx && b.v > 1200) { // a comet
    const l = Math.min(b.out ? b.v * b.d : 9999, b.v * 0.11), c = Math.cos(b.dir), n = Math.sin(b.dir);
    for (const [w, k, col] of [[44, 1, b.out ? '#ff8a3a' : '#8fb7ff'], [30, 0.8, b.out ? '#ffd24a' : '#cfe0ff'], [18, 0.6, '#fff']]) { x.fillStyle = col; x.beginPath(); x.moveTo(b.x - c * l * k, b.y - n * l * k); x.lineTo(b.x - n * w, b.y + c * w); x.arc(b.x, b.y, w, b.dir + Math.PI / 2, b.dir - Math.PI / 2, true); x.closePath(); x.fill(); }
  }
  ballAt(x, b.x, b.y, 26, b.rot, b.squash ?? (fx && b.v > 1200 ? 1.25 : 1), b.squash ? 0 : b.dir ?? 0);
}

// The whole cast in the same clip at the same moment, two rows. Returns where everybody stands.
export function lineup(x, W, H, id, cast, s, o = {}) {
  const clip = CLIPS[id], n = Math.ceil(cast.length / 2), spots = []; x.fillStyle = '#4f9a52'; x.fillRect(0, 0, W, H); x.fillStyle = '#458a48';
  for (let i = -1; i < 8; i++) x.fill(P(`M ${i * 220 + 60} 0 l 110 0 l -110 ${H} l -110 0 Z`));
  cast.forEach((B, i) => {
    const X = (W / n) * ((i % n) + 0.5), Y = H * (i < n ? 0.455 : 0.955), k = ['fall', 'gk_dive', 'knees', 'tackle'].includes(id) ? 0.37 : 0.46, at = (q) => clipAt(id, clip.loop ? q : Math.max(0, q)), J = pose(clip, at(s), B);
    spots.push({ B, x: X, y: Y, w: W / n, h: H / 2 });
    x.save(); x.translate(X, Y); x.scale(k, k); x.fillStyle = 'rgba(14,34,20,.35)'; x.beginPath(); x.ellipse(0, 4, B.shoulder * 0.7 + 80, 15, 0, 0, 7); x.fill();
    x.translate(-(J.eye[0] * 1.15 - J.x * 0.15 + (J.lN.A[0] + J.lF.A[0]) / 2) / 2, 0); // centred between head and feet
    if (o.bones) drawBones(x, J, B); else drawBody(x, B, clip, at(s), { ago: (d) => at(s - d), kit: o.kit }); x.restore();
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '700 19px system-ui,sans-serif'; x.fillText(B.name, X, Y + 28);
  });
  return spots;
}
// Portraits: the same drawing, seen from close by.
export function faces(x, W, H, cast, s, o = {}) {
  const n = Math.ceil(cast.length / 2), w = W / n, h = H / 2, spots = [];
  cast.forEach((B, i) => {
    const X = w * (i % n), Y = h * (i < n ? 0 : 1), J = pose(CLIPS.idle, clipAt('idle', s), B), k = 1.04 / Math.sqrt(B.headS); spots.push({ B, x: X + w / 2, y: Y + h, w, h });
    x.save(); x.beginPath(); x.rect(X + 5, Y + 5, w - 10, h - 10); x.clip(); x.fillStyle = B.fx[1]; x.fillRect(X, Y, w, h); x.fillStyle = 'rgba(255,255,255,.72)'; x.fillRect(X, Y, w, h); x.fillStyle = 'rgba(255,255,255,.5)'; x.fill(P(`M ${X + w * 0.6} ${Y} l ${w * 0.4} 0 l 0 ${h * 0.5} L ${X} ${Y + h} l 0 ${-h * 0.4} Z`));
    x.translate(X + w * 0.5, Y + h * 0.7); x.scale(k, k); x.translate(-J.neck[0] - 4, -J.neck[1]); drawBody(x, B, CLIPS.idle, clipAt('idle', s), { ago: (d) => clipAt('idle', s - d), kit: o.kit, mood: o.mood }); x.restore();
    x.fillStyle = INK; x.fillRect(X + 5, Y + h - 37, w - 10, 32); x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '700 17px system-ui,sans-serif'; x.fillText(B.name, X + 15, Y + h - 15); x.textAlign = 'right'; x.font = '14px system-ui,sans-serif'; x.fillText(B.role, X + w - 15, Y + h - 15);
  });
  return spots;
}
