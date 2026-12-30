// How things you can press move: they rise under the pointer, sink while held and spring back. Everything is drawn anew each
// frame, so a moving part only needs a name: `feel('shop reroll', { hot, held })` returns where it is right now.
import { MOTION } from './theme.js';

const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const springs = new Map(); // name -> { v, vel, seen }
let still = false, dt = 0, at = 0, moving = false;
export const pointer = { x: -99, y: -99, down: false, ok: false }; // `down`: mouse or finger, `ok`: the confirm key or button

// Once per frame, before anything is drawn.
export function tickMotion(input, now = performance.now()) {
  dt = Math.min(0.05, Math.max(0, (now - at) / 1000));
  at = now;
  still = calm();
  moving = false;
  const { press, mouse, finger } = input, by = press && !press.used ? press.src : null;
  pointer.down = by === 'mouse' || by === 'finger';
  pointer.ok = !!by && !pointer.down;
  Object.assign(pointer, finger ?? mouse);
  if (springs.size > 160) for (const [k, s] of springs) if (now - s.seen > 1500) springs.delete(k);
}
export const reduced = () => still;
// Whether this frame drew something that is still on its way. Whatever moves by the clock says so with `stir`.
export const restless = () => moving;
export const stir = () => { moving = true; };

const over = (b) => pointer.x >= b.x && pointer.x < b.x + b.w && pointer.y >= b.y && pointer.y < b.y + b.h;
export const heldOn = (b, focus = false) => (pointer.down && over(b)) || (focus && pointer.ok);

// A value that follows `to`: quickly and flat on the way in, with a small bounce when it is let go.
export function spring(name, to, { settle = MOTION.hover, bounce = 0 } = {}) {
  let s = springs.get(name);
  if (!s) springs.set(name, s = { v: to, vel: 0 });
  s.seen = at;
  if (still) { s.v = to; s.vel = 0; return to; }
  const w = 4.2 / settle, z = 1 - bounce;
  for (let left = dt; left > 1e-6; left -= 1 / 240) {
    const h = Math.min(left, 1 / 240);
    s.vel += (-w * w * (s.v - to) - 2 * z * w * s.vel) * h;
    s.v += s.vel * h;
  }
  if (Math.abs(s.v - to) < 0.002 && Math.abs(s.vel) < 0.02) { s.v = to; s.vel = 0; } else moving = true;
  return s.v;
}

// { up: 0..1 raised, down: 0..1 pushed in }, both a touch beyond on the way back
export function feel(name, { hot = false, held = false } = {}) {
  return {
    up: spring(`${name}^`, hot && !held ? 1 : 0, { settle: MOTION.hover }),
    down: spring(`${name}_`, held ? 1 : 0, held ? { settle: MOTION.press } : { settle: MOTION.release, bounce: 0.45 }),
  };
}

// Draws `inside` moved and scaled around the middle of the box, as `f` = feel() says.
export function moved(ctx, b, f, inside, { lift = 1.2, sink = 1.6, grow = 0.018 } = {}) {
  const s = 1 + grow * f.up - 0.022 * f.down, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  ctx.save();
  ctx.translate(cx, cy - lift * f.up + sink * f.down);
  ctx.scale(s, s);
  ctx.translate(-cx, -cy);
  inside();
  ctx.restore();
}

// 0..1 for something that has just appeared: `t` seconds ago
export const enter = (t, dur = MOTION.open) => { if (t < dur) moving = true; return still ? 1 : 1 - (1 - Math.max(0, Math.min(1, t / dur))) ** 3; };
// ... and one that overshoots a little before it settles
export const pop = (t, dur = MOTION.reveal) => { if (still) return 1; const k = Math.max(0, Math.min(1, t / dur)) - 1; return 1 + 2.4 * k ** 3 + 1.4 * k * k; };
