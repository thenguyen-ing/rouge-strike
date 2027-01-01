// Full-body players: moments of the shared clips (rig.js) drawn on a body (body.js) and kept as stamps.
// Everybody looks to the right (callers mirror him). One unit here = one sprite unit (common.js `sprite`):
// the soles stand on y 6, the hair of a normal player ends near y -12.
import { clothes, kitId } from './parts.js';
import { W } from './renderer.js';
import { stamp, stampIfTime, baseW } from './manga.js';
import { CLIPS, pose as joints } from './rig.js';
import { drawBody } from './body.js';

const FLOOR = 6, SIZE = 0.0255; // sprite units per unit of the skeleton
export const BOX = { x: -14, y: -17, w: 28, h: 25 }; // what a stamp covers

// A pose is a list of [clip, moment, seconds after the pose began]. `loop` runs in circles with the caller's
// frame counter; the others play once by `age` and stay on the last picture. Callers without an age get `key`.
// `lift` = how far the lowest point is above the grass, `mid` = lying or flying: centred between head and feet.
const once = (clip, list, more) => Object.assign(list.map(([sec, t]) => [clip, t, sec]), { key: list.length - 1, ...more });
const loop = (clip, list, more) => Object.assign(list.map((t) => [clip, t, 0]), { key: 0, loop: true, ...more });
export const POSES = {
  stand: loop('idle', [0]),
  ready: loop('gk_ready', [0, 0.25, 0.5, 0.75]), // a keeper on his toes
  run: loop('run', [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875]),
  wind: once('kick', [[0, 0.24], [0.07, 0.3], [0.15, 0.335]], { mood: 'shout' }), // bent like a bow...
  kick: once('kick', [[0, 0.42], [0.045, 0.5], [0.1, 0.56], [0.16, 0.6], [0.32, 0.63]], { mood: 'shout', key: 3 }), // ...and through the ball
  jump: once('header', [[0, 0.32], [0.08, 0.43], [0.26, 0.5], [0.33, 0.6]], { mood: 'shout', key: 1 }),
  whistle: once('whistle', [[0, 0]], { mood: 'blow' }), // the referee
  cheer: loop('cheer', [0.82, 0.8, 0.74, 0.69, 0.66, 0.7, 0.75], { mood: 'joy' }),
  dive: once('gk_dive', [[0, 0.24], [0.06, 0.34], [0.13, 0.44]], { mood: 'shout', lift: 3.4, mid: true }),
  slide: once('tackle', [[0, 0.25], [0.07, 0.33], [0.14, 0.4]], { mood: 'shout', mid: true }),
  hit: once('fall', [[0, 0.1], [0.09, 0.2], [0.22, 0.28]], { mood: 'pain', lift: 2.5, mid: true, key: 1 }), // folded, then thrown off his feet
  down: once('fall', [[0, 0.33], [0.06, 0.38], [0.14, 0.43], [0.24, 0.52]], { mood: 'pain', mid: true }), // bounces once and stays there
};
// Which picture of a pose: by the frame counter `n`, or by the seconds since it began.
export function frameOf(pose, n = 0, age = null) {
  const P = POSES[pose] ?? POSES.stand, l = P.length;
  if (P.loop) return ((Math.floor(n) % l) + l) % l;
  if (age == null) return P.key;
  let i = 0;
  while (i < l - 1 && age >= P[i + 1][2]) i++;
  return i;
}

// Where he is drawn: joints of one picture and the offset (skeleton units) that puts him on the spot. Pure.
export function place(look, pose, frame) {
  const P = POSES[pose] ?? POSES.stand, [clip, t] = P[frame], J = joints(CLIPS[clip], t, look);
  const x = P.mid ? (J.eye[0] + (J.lN.A[0] + J.lF.A[0]) / 2) / 2 : J.spine[0][0];
  return { P, J, clip: CLIPS[clip], t, dx: -x, dy: (P.loop ? 0 : J.rise * (look.torso / 180)) - (P.lift ?? 0) / SIZE };
}

function paint(ctx, look, kit, pose, frame, px) {
  const { P, clip, t, dx, dy } = place(look, pose, frame);
  ctx.translate(0, FLOOR);
  ctx.scale(SIZE, SIZE);
  ctx.translate(dx, dy);
  drawBody(ctx, look, clip, t, { kit: clothes(kit, look.gloves), mood: P.mood ?? 'set', bold: Math.max(1, 0.95 / (px * SIZE * look.line[0])) }); // never thinner than a pixel or so
  if (look.flat) { ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = look.flat; ctx.fillRect(-2000, -2000, 4000, 4000); } // a silhouette
}

const SIZES = [4, 8, 16, 32, 48, 64, 96]; // pixels per sprite unit that are kept
// Draws a player at (0, 0) of the current transform, one sprite unit = 1.
// `soon`: only if there is time left for a new picture in this frame; returns false if there was none.
export function figure(ctx, look, kit, pose = 'stand', n = 0, age = null, soon = false) {
  if (look.gloves && pose === 'stand') pose = 'ready';
  const t = ctx.getTransform(), now = Math.hypot(t.a, t.b), px = SIZES.find((v) => v >= now * 0.8) ?? SIZES.at(-1), frame = frameOf(pose, n, age);
  return (soon ? stampIfTime : stamp)(ctx, `fig|${look.key}|${kitId(kit)}|${pose}|${frame}`, BOX.x, BOX.y, BOX.w, BOX.h, (px * W) / baseW(ctx), (c) => paint(c, look, kit, pose, frame, px));
}
