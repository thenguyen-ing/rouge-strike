// Timing of passes and dribbles, worked out from `res` like shot_timeline.js does for shots. Pure, so it
// can be tested in Node. The ball (or the run) slows down before a duel is decided, and nothing in the
// timing before that moment depends on who wins it.
import { dist } from '../engine/field.js';
import { buildSegs } from './shot_timeline.js';
import { PASS_LOOKS } from './looks.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const PASS_WIND = 0.35;
const PASS_SPEED = { laser: 0.55, through: 0.9, needle: 1.15, cross: 1.05, skim: 0.65, scoop: 1.1 };

// A pass meets every opponent who can reach the ball. `near` comes from the engine, in order; the last one
// is the man who cut it out, if anybody did.
// `span` = the share of the whole path (`full` units long) the ball covers before it is cut out.
export function passTimeline(res, look) {
  const { path } = res;
  const cut = res.outcome !== 'pass_ok' && res.why !== 'loose';
  const from = path.from, to = cut ? res.cutAt : path.to;
  const len = Math.max(1, dist(from, to));
  const cutT = cut ? Math.max(0.02, res.near.find((n) => n.caught)?.t ?? 1) : 1;
  const stops = res.near.filter((n) => !n.over).map((n) => ({
    idx: n.idx, kind: 'man', tag: 'INTERCEPT', won: !n.caught, ratio: n.caught ? 0.7 : 1.4, tier: 0, skillId: n.skillId ?? null, left: n.left ?? 1, u: n.caught ? 1 : clamp(n.t / cutT, 0.06, 0.94),
  }));
  stops.forEach((s, i) => { if (i) s.u = Math.min(1, Math.max(s.u, stops[i - 1].u + 0.02)); });
  stops.slice(-2).forEach((s) => { s.full = true; }); // two long build-ups at most: the last two men
  const F = (path.lob ? 0.6 + len / 60 : 0.3 + len / 60) * (PASS_SPEED[look] ?? PASS_LOOKS[look]?.speed ?? 1);
  const { segs, end } = buildSegs(stops, len, F, { slow: [0.75, 0.2], clash: [0.3, 0.1], finish: !cut });
  const bend = look === 'needle' ? Math.min(3, len * 0.1) : 0; // threads its way through
  const at = (u) => ({ x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u + Math.sin(u * Math.PI * 3) * bend });
  return { from, to, len, at, stops, segs, end, cut, span: cut ? cutT : 1, full: dist(from, path.to), wind: PASS_WIND, dur: PASS_WIND + end + 0.8 };
}

// Two players charge at each other: step back, charge in slow motion, collide, and then it is decided.
export const CHARGE = { back: 0.3, slow: 1.05, clash: 0.35 };
export const CHARGE_END = CHARGE.back + CHARGE.slow + CHARGE.clash;
export function chargeAt(t) {
  if (t < CHARGE.back) return { mode: 'back', k: t / CHARGE.back };
  if (t < CHARGE.back + CHARGE.slow) return { mode: 'slow', k: (t - CHARGE.back) / CHARGE.slow };
  if (t < CHARGE_END) return { mode: 'clash', k: (t - CHARGE.back - CHARGE.slow) / CHARGE.clash };
  return { mode: 'done', k: 1 };
}

// A tackle on somebody who is about to pass or shoot (`res.tackle`): the tackler comes running, slides in, and both hang there for a moment.
// It plays before the rest of the exchange (`an.pre`), and nothing in it depends on who wins.
export const LUNGE = { run: 0.3, slide: 0.4, clash: 0.2 };
export const LUNGE_END = LUNGE.run + LUNGE.slide + LUNGE.clash;
export function lungeAt(t) {
  if (t < LUNGE.run) return { mode: 'run', k: t / LUNGE.run };
  if (t < LUNGE.run + LUNGE.slide) return { mode: 'slow', k: (t - LUNGE.run) / LUNGE.slide };
  return { mode: 'clash', k: Math.min(1, (t - LUNGE.run - LUNGE.slide) / LUNGE.clash) };
}

// Stretches the `w` seconds before `at` over `dur` seconds: real time in, choreography time out.
export function slowInto(t, at, w = 0.16, dur = 0.8) {
  const t0 = at - w;
  if (t < t0) return t;
  if (t < t0 + dur) return t0 + ((t - t0) / dur) * w;
  return t - dur + w;
}
