// Timing of a shot, worked out up front from `res`: the ball flies, slows down in front of every man it
// meets, hangs there for the clash, then goes on (or not). No drawing here, so it can be tested in Node.
import { FW, dist } from '../engine/field.js';
import { SHOT_LOOKS } from './looks.js';

export const WIND = 0.45; // wind-up before the ball leaves the boot
const SPEED = { drive: 0.7, curve: 1.3, volley: 0.8, long: 1.35, knuckle: 1.3, meteor: 0.7, phantom: 1.3, bicycle: 0.75, diving: 0.8, sliding: 0.85, heel: 1.2, howitzer: 0.95, storm: 0.55, ram: 0.9, anvil: 0.65 }; // flight time factor per skill look
const KEEPER_GAP = 5; // the keeper meets the ball this far off his line: he dives at it with his arms out
const PK = { top: 13, mid: 16, bot: 19 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;

// How far the ball is off the straight line at `u`: this is what tells the shot skills apart in the air.
export function bend(anim, u, len) {
  const arc = Math.sin(u * Math.PI);
  if (anim === 'curve') return arc * Math.min(9, len * 0.32); // one big banana
  if (anim === 'knuckle') return arc * (Math.sin(u * 19) * 1.5 + Math.sin(u * 31) * 0.8); // no spin: it shivers
  if (anim === 'heel') return Math.sin(u * Math.PI) * Math.min(3, len * 0.12); // a cheeky little curl
  if (anim === 'phantom') return Math.sin(u * Math.PI * 2) * Math.min(5.5, len * 0.22); // an S: one way, then the other
  if (anim === 'storm') return u <= 0 || u >= 1 ? 0 : (Math.floor(u * 7) % 2 ? 1 : -1) * arc * Math.min(2.4, len * 0.1); // forked, like lightning
  return SHOT_LOOKS[anim]?.bend?.(u, arc, len) ?? 0;
}

// Cuts a flight into fly / slow / clash pieces. `stops` = who the ball meets ({u, full}), sorted by u.
// Sets `at` on every stop: the moment that duel is decided. `left` on a stop = the pace the ball has left after it: it goes on slower.
export function buildSegs(stops, len, F, { slow = [0.95, 0.28], clash = [0.42, 0.12], finish = true } = {}) {
  const segs = [];
  let t = 0, u = 0;
  const seg = (mode, dur, u1, stop = null) => { segs.push({ mode, t0: t, t1: t + dur, u0: u, u1, stop }); t += dur; u = u1; };
  for (const s of stops) {
    const near = Math.max(u, s.u - (s.full ? 8 : 4) / len);
    if (near > u) seg('fly', (near - u) * F, near, s);
    seg('slow', slow[s.full ? 0 : 1], s.u, s);
    seg('clash', clash[s.full ? 0 : 1], s.u, s);
    s.at = t;
    F /= Math.max(0.5, s.left || 1);
  }
  if (finish) seg('fly', Math.max(0.1, (1 - u) * F), 1);
  return { segs, end: t };
}

export function shotTimeline(res, anim) {
  const dir = res.side === 'home' ? 1 : -1;
  const car = res.pos0[res.side][res.carrierIdx];
  const from = { x: car.x + dir * 1.2, y: car.y };
  const goalX = dir > 0 ? FW + 0.8 : -0.8;
  const pk = res.cmd.startsWith('pk_') ? res.cmd.slice(3) : null;
  const pkDive = pk ? PK[res.defCmd.slice(5)] : null;
  let gy = pk ? PK[pk] : res.lane?.to.y ?? 16;
  const miss = res.outcome === 'shot_miss';
  if (miss) gy = gy > 16 || (gy === 16 && res.carrierIdx % 2) ? 23 : 9;
  const to = { x: goalX, y: gy };
  const len = Math.max(2, dist(from, to));
  const side = gy >= from.y ? -1 : 1;
  const at = (u) => ({ x: lerp(from.x, to.x, u), y: lerp(from.y, to.y, u) + side * bend(anim, Math.min(1, u), len) });

  // who the ball meets, in order
  const stops = (res.duels ?? []).map((d) => ({ ...d, kind: 'man', u: clamp(d.t, 0.08, 0.86) }));
  // the keeper came out and was beaten to it: the ball goes past him first, and the goal behind him is empty
  if (res.rush) stops.unshift({ ...res.rush, idx: 0, kind: 'man', rush: true, tag: 'COMES OUT', u: 0.08 });
  const guessedWrong = pk && pk !== res.defCmd.slice(5);
  if (!miss && res.outcome !== 'shot_blocked' && !guessedWrong && !res.rush && !res.gkDown) {
    // a penalty is a plain roll in the engine: no ratio to show
    // (`atGoal`: he has not answered yet, so nothing may depend on it)
    const k = res.atGoal ? { won: false, ratio: 1, tier: 0 } : res.keeper ?? { won: !!res.goal, ratio: 1.1, tier: 0 };
    stops.push({ ...k, idx: 0, kind: 'gk', u: Math.max(0.5, 1 - KEEPER_GAP / len) });
  }
  // two men may stand on the same spot: keep the clashes apart
  stops.forEach((s, i) => { if (i) s.u = Math.min(0.98, Math.max(s.u, stops[i - 1].u + 0.03)); });

  // The long build-up is for the moments that matter: a skill, a close duel, a crushing one. Two at most.
  const big = stops.filter((s) => res.asked && s.kind === 'gk' || res.skillId || res.dSkillId || s.kind === 'gk' && res.gkSkillId || s.tier >= 2 || s.ratio > 0.75 && s.ratio < 1.35);
  const last = stops[stops.length - 1];
  big.sort((a, b) => (b === last) - (a === last) || b.tier - a.tier);
  big.slice(0, 2).forEach((s) => { s.full = true; });

  const F = clamp(len / 60, 0.3, 0.8) * (SPEED[anim] ?? SHOT_LOOKS[anim]?.speed ?? 1);
  const { segs, end } = buildSegs(stops, len, F, { finish: !!res.goal || miss });
  const wind = anim === 'meteor' ? 1 : WIND; // the meteor is kicked up into the sky first
  const tail = res.goal ? (res.netTorn ? 2.3 : 1.7) : res.outcome === 'shot_saved' ? 1.2 : 1;
  return { dir, from, to, len, at, stops, segs, end, tail, pk, pkDive, goalX, wind, dur: wind + end + tail };
}

// State of the ball `t` seconds after the kick.
export function ballAt(tl, t) {
  const s = tl.segs.find((q) => t < q.t1) ?? tl.segs[tl.segs.length - 1];
  const k = clamp((t - s.t0) / Math.max(1e-6, s.t1 - s.t0), 0, 1);
  return { u: lerp(s.u0, s.u1, k), mode: t >= tl.end ? 'done' : s.mode, stop: t >= tl.end ? null : s.stop, k };
}
