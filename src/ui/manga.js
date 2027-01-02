// Manga drawing kit for the cutscenes: focus lines, screentone, jagged balloons, hand-lettered sounds and
// slanted panels. The people are in manga_people.js.
import { INK, COAL, UI, WHITE, C, slab, ease } from './theme.js';
import { W, H, FONT, view } from './renderer.js';
import { quality } from './quality.js';

export const PANEL_Y = 208; // the lower third starts here
const TAU = Math.PI * 2;
export const clamp01 = (k) => Math.max(0, Math.min(1, k));
export const noise = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export const beat = (t, fps = 12) => Math.floor(t * fps); // drawn "on twos", like animation on paper
// 0 -> 1 with a little overshoot: things slam into place
export const slam = (k) => { const c = clamp01(k); return 1 + 2.2 * (c - 1) ** 3 + 1.2 * (c - 1) ** 2; };

export function path(ctx, pts, close = true) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
}

const ink = (ctx, fill, line = 2.2) => {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (line) { ctx.strokeStyle = INK; ctx.lineWidth = line; ctx.stroke(); }
};

// Wedges that race from the edges towards what matters.
export function focusLines(ctx, cx, cy, t, { n = 70, inner = 95, color = INK, wide = 1.35 } = {}) {
  const f = beat(t);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = ((i + noise(i, f) * 0.8) / n) * TAU, w = 0.006 + noise(i, f + 7) * 0.022, r = inner * (1 + noise(i, f + 3) * 0.7);
    ctx.moveTo(cx + Math.cos(a) * r * wide, cy + Math.sin(a) * r);
    ctx.lineTo(cx + Math.cos(a - w) * 620, cy + Math.sin(a - w) * 620);
    ctx.lineTo(cx + Math.cos(a + w) * 620, cy + Math.sin(a + w) * 620);
  }
  ctx.fill();
}

// Horizontal streaks for something fast.
export function speedLines(ctx, x, y, w, h, t, color = INK, n = 26) {
  const f = beat(t);
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const len = w * (0.3 + noise(i, f) * 0.6), Y = y + noise(i, f + 4) * h;
    path(ctx, [[x + noise(i, f + 9) * (w - len * 0.5), Y], [x + w, Y - 0.8], [x + w, Y + 0.8]]);
    ctx.fill();
  }
}

// Ink drawings are slow to draw and mostly stand still, so each one is painted once at screen resolution and
// kept: `draw` paints into the box x, y, w, h (in the caller's units), `zoom` = the largest scale it is shown at.
// Inside a stamp the canvas is a small one: `baseW` is the width of the picture on the screen that everything is measured by.
const stamps = new Map();
let kept = 0; // pixels
// `canvas.base` is only set inside a stamp: icons and faces are painted straight into it. The canvas of the screen has `stage` (renderer.js).
export const baseW = (ctx) => ctx.canvas.base ?? ctx.canvas.stage ?? ctx.canvas.width;
const idOf = (ctx, key, zoom) => `${Math.max(1, baseW(ctx) / W) * zoom}|${key}`;
export function stamp(ctx, key, x, y, w, h, zoom, draw) {
  const s = Math.max(1, baseW(ctx) / W) * zoom, id = idOf(ctx, key, zoom);
  let img = stamps.get(id);
  if (img) { stamps.delete(id); stamps.set(id, img); } // the most recent ones are at the end
  else {
    img = document.createElement('canvas');
    img.width = Math.ceil(w * s);
    img.height = Math.ceil(h * s);
    img.base = baseW(ctx);
    const c = img.getContext('2d');
    c.scale(s, s);
    c.translate(-x, -y);
    draw(c);
    kept += img.width * img.height; // only now: a drawing that fails is not kept
    stamps.set(id, img);
    for (const [k, old] of stamps) { // full: the longest unused go first (other kits, players, window sizes)
      if (kept <= quality().kept || old === img) break;
      kept -= old.width * old.height;
      stamps.delete(k);
    }
  }
  // 'high' makes a browser work out smaller copies of the picture anew in every frame: only for what is shown much smaller than it was painted, and never
  // left switched on for whoever draws next (turf and fans with it took two thirds of a picture of the card match)
  const smooth = ctx.imageSmoothingEnabled, t = ctx.getTransform();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = Math.hypot(t.a, t.b) < s * 0.6 ? 'high' : 'low';
  ctx.drawImage(img, x, y, img.width / s, img.height / s);
  ctx.imageSmoothingEnabled = smooth;
  ctx.imageSmoothingQuality = 'low';
}

// Painting many things at once makes a picture late. `budget` (once per frame, main.js) says how many ms may go into new stamps;
// `stampIfTime` paints and returns true, or returns false when there is no time left: draw something simple, and ask again next time.
let time = Infinity, full = Infinity, late = false, turn = 0;
export function budget(ms) { time = full = ms; late = false; turn++; }
export const paintingLeft = () => late; // somebody was turned away in this frame
// for painting ahead: one new picture in every third frame, and only when nothing else had to be painted in it. More is seen: 3 ms in every frame, and
// what the graphics card does with them, took the card match from 90 pictures a second to 40.
export const spare = () => time === full && (full === Infinity || turn % 3 === 0);
export function stampIfTime(ctx, key, x, y, w, h, zoom, draw) {
  if (!stamps.has(idOf(ctx, key, zoom))) {
    if (time <= 0) { late = true; return false; }
    const t = performance.now();
    stamp(ctx, key, x, y, w, h, zoom, draw);
    time -= Math.max(1, performance.now() - t);
  } else stamp(ctx, key, x, y, w, h, zoom, draw);
  return true;
}

// Screentone: dots that grow downwards (or upwards) inside a box.
export function tone(ctx, x, y, w, h, { color = INK, gap = 7, max = 0.62, up = false } = {}) {
  ctx.save();
  ctx.translate(x, y);
  stamp(ctx, ['tone', w, h, color, gap, max, up].join(), 0, 0, w, h, 1, (c) => {
    c.fillStyle = color;
    c.beginPath();
    for (let j = 0; j * gap * 0.5 <= h; j++) {
      const k = (j * gap * 0.5) / h, r = gap * max * (up ? 1 - k : k);
      if (r < 0.3) continue;
      for (let i = 0; i * gap <= w + gap; i++) {
        const X = i * gap + (j % 2 ? gap / 2 : 0), Y = j * gap * 0.5;
        c.moveTo(X + r, Y);
        c.arc(X, Y, r, 0, TAU);
      }
    }
    c.fill();
  });
  ctx.restore();
}

// Clips to a polygon, draws into it, then inks its border.
export function panel(ctx, pts, draw, line = 4) {
  ctx.save();
  path(ctx, pts);
  ctx.clip();
  draw();
  ctx.restore();
  path(ctx, pts);
  ink(ctx, null, line);
}

// A shouted sound: jagged balloon plus slanted letters that grow. `k` 0..1 pops it in.
export function shout(ctx, word, x, y, size, k, t, { rot = -0.12, fill = WHITE, color = INK, grow = 0.35 } = {}) {
  if (k <= 0) return;
  const s = slam(k), f = beat(t, 9);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const at = [...word].map((_, i) => size * (1 + (grow * i) / word.length));
  const font = (v) => `700 ${v}px ${FONT}`;
  const wide = [...word].map((c, i) => { ctx.font = font(at[i]); return ctx.measureText(c).width + 1; });
  const total = wide.reduce((a, b) => a + b, 0), rx = total * 0.5 + size * 0.75, ry = size * 1.12, pts = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU, q = i % 2 ? 0.8 : 1.08 + noise(i, f) * 0.3;
    pts.push([Math.cos(a) * rx * q, Math.sin(a) * ry * q]);
  }
  path(ctx, pts);
  ctx.lineJoin = 'miter';
  ink(ctx, fill, 2.6);
  let X = -total / 2;
  ctx.fillStyle = color;
  [...word].forEach((c, i) => {
    ctx.font = font(at[i]);
    ctx.fillText(c, X + (noise(i, f) - 0.5) * 1.2, at[i] * 0.34 + (noise(i, f + 5) - 0.5) * 1.6);
    X += wide[i];
  });
  ctx.restore();
}

// A round ball, turned by `rot`.
export function ball(ctx, x, y, rad, rot = 0, line = 0.35) {
  const at = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(rad, rad);
  ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fillStyle = WHITE; ctx.fill(); ctx.save(); ctx.clip();
  ctx.fillStyle = ctx.strokeStyle = INK;
  ctx.lineWidth = 0.1;
  for (let i = -1; i < 5; i++) { // a patch in the middle, five cut off by the edge, seams between them
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2, [cx, cy] = i < 0 ? [0, 0] : at(a, 0.98);
    ctx.beginPath();
    for (let k = 0; k < 5; k++) { const [X, Y] = at((k / 5) * Math.PI * 2 - Math.PI / 2 + (i < 0 ? 0 : a + Math.PI * 0.7), i < 0 ? 0.4 : 0.36); ctx.lineTo(cx + X, cy + Y); }
    ctx.closePath(); ctx.fill();
    if (i >= 0) { ctx.beginPath(); ctx.moveTo(...at(a, 0.35)); ctx.lineTo(...at(a, 0.75)); ctx.stroke(); }
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.lineWidth = Math.max(0.12, line / rad); ctx.stroke();
  ctx.restore();
}

// An arm or a leg: a thick line with an ink edge.
export function limb(ctx, pts, w, color) {
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [c, lw] of [[INK, w + 4.4], [color, w]]) {
    path(ctx, pts, false);
    ctx.strokeStyle = c;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

// Draws something at a place, size and angle; `flip` mirrors it.
export function person(ctx, x, y, s, draw, rot = 0, flip = false) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.scale(flip ? -s : s, s);
  draw();
  ctx.restore();
}

export const jitter = (t, amp) => [Math.sin(beat(t, 24) * 12.9) * amp, Math.cos(beat(t, 24) * 7.3) * amp];

// The strip every cutscene shares: what happened, who, what it means. All plain words live here.
export function lowerThird(r, k, { tag, color, onTag, name, note = '', right = '', skip = true }) {
  const e = ease(k), y = H - (H - PANEL_Y) * e, h = H - PANEL_Y, { x0, l, r: right0 } = view;
  r.band(y, h, UI.page);
  for (const [to, c] of [[143, UI.blush], [137, COAL], [134, color]]) slab(r, x0, y, l - x0 + to, h, c, { rt: 22 });
  r.band(y, 1.6, COAL);
  r.text(tag, l + 12, y + 18, { c: onTag, size: 24, bold: true, max: 104 });
  r.text(name, l + 152, y + 11, { size: 20, bold: true, max: 220 });
  r.text(note, l + 152, y + 38, { c: C.dim, size: 9, max: 250 });
  if (right) r.text(right, right0 - 12, y + 9, { size: 30, bold: true, align: 'right' });
  if (skip) r.text(skip === true ? '{hold}: skip' : skip, right0 - 12, y + 50, { c: C.dim, size: 7, align: 'right' });
}
