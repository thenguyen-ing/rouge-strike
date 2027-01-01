// People from the chest up, for avatars and cutscenes: the same body as on the pitch (body.js), seen from close
// by. They look to the right, flip them with person(..., { flip }). Eyes near (0,0), chin near y 41, cut off at y 135.
import { INK, WHITE } from './theme.js';
import { clothes, kitId } from './parts.js';
import { path, stamp, stampIfTime, baseW } from './manga.js';
import { CLIPS, pose } from './rig.js';
import { drawBody, drawArm } from './body.js';

const TAU = Math.PI * 2, SHADE = 'rgba(70,24,40,0.3)';
export const SCALE = 0.68; // of the skeleton
const fill = (ctx, c) => { ctx.fillStyle = c; ctx.fill(); };
const line = (ctx, w, c = INK) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); };

// A brush stroke along a curve from a over c to b: thin at the ends, or (`out`) thick at the start only.
export function brush(ctx, a, c, b, w, color = INK, out = false) {
  const L = [], R = [], N = 12;
  for (let i = 0; i <= N; i++) {
    const u = i / N, v = 1 - u;
    const x = v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], y = v * v * a[1] + 2 * v * u * c[1] + u * u * b[1];
    const dx = 2 * v * (c[0] - a[0]) + 2 * u * (b[0] - c[0]), dy = 2 * v * (c[1] - a[1]) + 2 * u * (b[1] - c[1]), d = Math.hypot(dx, dy) || 1;
    const q = (w / 2) * (out ? v ** 0.8 : Math.sin(u * Math.PI) ** 0.7);
    L.push([x - (dy / d) * q, y + (dx / d) * q]);
    R.unshift([x + (dy / d) * q, y - (dx / d) * q]);
  }
  path(ctx, [...L, ...R]);
  fill(ctx, color);
}

// Skeleton -> the units of a bust; big men get no bigger a head here than the others.
function placed(look) {
  const J = pose(CLIPS.bust, 0, look), s = SCALE / look.headS ** 0.7, eye = [J.neck[0] + 8 * look.headS, J.neck[1] - 66 * look.headS];
  return { J, s, at: ([x, y]) => [(x - eye[0]) * s, (y - eye[1]) * s + 2] };
}
// Where an arm begins, side `d` (-1 | 1).
export function shoulder(look, d) { const { J, at } = placed(look); return at((d < 0 ? J.aN : J.aF).S); }

// Painted once per size class (`stamp`): the smaller he is shown, the bolder the lines.
// mood: set (at rest) | stern | blow | shock | sad | shout | joy | pain
// `kept`: copies the kept picture of him even into another picture that is being kept (his face is the dear part). `soon`: not at all when there is no time
// left for it in this frame. Returns whether he was drawn.
export function bust(ctx, look, mood, kit, { arms = false, kept = false, soon = false } = {}) { // arms: the caller draws them
  const t = ctx.getTransform(), q = (Math.hypot(t.a, t.b) * 480) / baseW(ctx);
  const [zoom, bold] = q < 0.32 ? [0.32, 2] : q < 0.62 ? [0.62, 1.35] : [1.4, 1];
  const paint = (c) => {
    const { s, at } = placed(look), [x, y] = at([0, 0]);
    c.translate(x, y); c.scale(s, s);
    drawBody(c, look, CLIPS.bust, 0, { kit: clothes(kit, look.gloves), mood, arms: !arms, bold });
  };
  if (ctx.canvas.base && !kept) { ctx.save(); paint(ctx); ctx.restore(); return true; } // part of a picture that is kept as a whole
  return (soon ? stampIfTime : stamp)(ctx, `bust|${look.key}|${mood}|${kitId(kit)}|${arms}`, -118, -116, 236, 251, zoom, paint) !== false;
}

// ---- arms and hands ----
// A limb with muscle: points are [x, y, thickness].
function muscle(ctx, pts, color) {
  for (const [c, o] of [[INK, 2], [color, 0]]) {
    ctx.fillStyle = c;
    pts.forEach(([x, y, w], i) => {
      ctx.beginPath(); ctx.arc(x, y, w / 2 + o, 0, TAU); ctx.fill();
      const q = pts[i + 1];
      if (!q) return;
      const a = Math.atan2(q[1] - y, q[0] - x) + Math.PI / 2, X = Math.cos(a), Y = Math.sin(a), r = w / 2 + o, R = q[2] / 2 + o;
      path(ctx, [[x + X * r, y + Y * r], [q[0] + X * R, q[1] + Y * R], [q[0] - X * R, q[1] - Y * R], [x - X * r, y - Y * r]]); ctx.fill();
    });
  }
}

// An arm from the shoulder on side `d` (-1 | 1) over the elbow to the hand; returns the hand.
export function arm(ctx, look, kit, d, elbow, hand) {
  drawArm(ctx, look, [shoulder(look, d), elbow, hand], placed(look).s * 1.12, clothes(kit, look.gloves));
  return hand;
}

export function fist(ctx, x, y, skin, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  path(ctx, [[-10, -5], [-7, -11], [-2, -10], [2, -12.5], [6, -10.5], [10, -10], [12, -5], [11.5, 4], [7, 10], [-6, 10], [-10, 4]]); fill(ctx, skin); line(ctx, 2);
  path(ctx, [[-10, 2], [11, 2], [7, 10], [-6, 10]]); fill(ctx, SHADE);
  for (const [X, Y] of [[-2.5, -10], [2, -11.5], [6.8, -10]]) brush(ctx, [X, Y], [X - 0.6, -4], [X, 2.5], 1.5);
  path(ctx, [[-11, -3], [-4, -3.5], [4, 0], [5, 4.5], [0, 6], [-8, 4.5]]); fill(ctx, skin); line(ctx, 1.7); // thumb
  ctx.restore();
}

// A raised open hand; (x, y) is the wrist. `d` = side of the thumb.
export function openHand(ctx, x, y, skin, d = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(d, 1);
  muscle(ctx, [[8, -3, 6], [14, -11, 5.4], [17, -18, 4]], skin);
  for (const [a, b, l] of [[-7.5, -13, 20], [-3, -5, 26], [2, 2.5, 27], [6.5, 9.5, 23]]) muscle(ctx, [[a, -9, 5.6], [(a + b) / 2, -9 - l * 0.5, 5.2], [b, -9 - l, 3.6]], skin);
  path(ctx, [[-10, -11], [9, -12], [11, -3], [6, 6], [-6, 6], [-10, -2]]); fill(ctx, skin);
  brush(ctx, [-10.5, -12], [-11, -2], [-6, 6], 2.2); brush(ctx, [11.5, -5], [10, 2], [6, 6], 2);
  brush(ctx, [-7, -4], [0, -8], [7, -6], 1.2); brush(ctx, [6, -8], [0, -2], [1, 5], 1.3);
  ctx.restore();
}

// The whistle between his lips and the hand that holds it.
export function whistle(ctx, look, kit, blow) {
  arm(ctx, look, kit, 1, [74, 124], [38, 53]);
  ctx.save();
  ctx.translate(10, 29);
  ctx.rotate(0.16);
  path(ctx, [[-4, -3.4], [15, -4.4], [15, 3.6], [-4, 3]]); fill(ctx, '#d9dee2'); line(ctx, 1.8);
  ctx.beginPath(); ctx.arc(21, 3, 8.6, 0, TAU); fill(ctx, '#d9dee2'); line(ctx, 1.8);
  ctx.fillStyle = INK; ctx.fillRect(10, -4.6, 6, 3.4);
  ctx.beginPath(); ctx.arc(21, 3, 3.6, 0, TAU); fill(ctx, INK);
  brush(ctx, [15, 7], [20, 11], [26, 7], 1.6, WHITE);
  ctx.restore();
  fist(ctx, 36, 45, look.skin, 0.95);
  if (blow > 0) for (const [a, l] of [[-1, 13], [-0.6, 19], [-0.2, 14]]) { // air shooting out
    const c = Math.cos(a), s = Math.sin(a), r = l + blow * 9;
    brush(ctx, [44 + c * 13, 24 + s * 13], [44 + c * (13 + r / 2), 24 + s * (13 + r / 2)], [44 + c * (13 + r), 24 + s * (13 + r)], 3.6);
  }
}

// One finger to the sky.
export const pointing = (ctx, x, y, skin) => { muscle(ctx, [[x + 3, y - 6, 6.4], [x + 4, y - 20, 5.6], [x + 5, y - 33, 4]], skin); fist(ctx, x, y, skin); };
