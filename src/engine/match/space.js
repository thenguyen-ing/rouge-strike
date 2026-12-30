// Places and lines on the pitch: the box, passes and who can cut them out, runs of a 1-2, bodies in front of a shot.
import { passing } from '../../data/stats.js';
import { GOAL_Y0, GOAL_Y1, FW, FH, dist, distToSegment, attackP, fromP, other, pressRadius, BOX_P, BOX_Y0, BOX_Y1 } from '../field.js';
import { isAble } from '../rules.js';
import { LAY, WALL, LANE, FLIGHT, AUTO, alert, lobHeight, teamOf, clamp } from './numbers.js';

export const inBox = (side, pt) => attackP(side, pt.x) >= BOX_P && pt.y >= BOX_Y0 && pt.y <= BOX_Y1;

// A ball into the box for a teammate who is close enough to run onto it: the spot near him that is
// furthest from the opposition. Null if he is too deep.
export function crossAim(m, side, ti) {
  const t = m.f.p[side][ti];
  if (attackP(side, t.x) < 68) return null;
  let best = null;
  for (const p of [BOX_P + 1, BOX_P + 5]) {
    for (let y = BOX_Y0 + 2; y <= BOX_Y1 - 2; y += 3) {
      const pt = { x: fromP(side, p), y };
      const space = Math.min(...m.f.p[other(side)].map((o) => dist(o, pt)));
      const score = Math.min(space, 10) - 0.5 * dist(t, pt);
      if (!best || score > best.score) best = { pt, score };
    }
  }
  return best.pt;
}

export function passTargets(m, side) {
  const T = teamOf(m, side);
  const P = m.f.p[side];
  return T.field.map((p, i) => ({ p, i, pos: P[i] })).filter(({ p, i }) => i !== m.carrier && i !== 0 && !p.off);
}

export const passRange = (cmd, skill) => skill?.range ?? (cmd === 'long' ? 80 : cmd === 'lay' ? LAY.range : skill?.through ? 56 : 42);

// The teammate who would run the 1-2 with the carrier: nearest outfield mate within range.
export function wallPartner(m, side) {
  const P = m.f.p[side];
  const c = P[m.carrier];
  let best = null;
  for (let i = 1; i < P.length; i++) {
    if (i === m.carrier || !isAble(m, side, i)) continue;
    const d = dist(P[i], c);
    if (d <= WALL.range && (!best || d < best.d)) best = { idx: i, d };
  }
  return best ? best.idx : null;
}

// Is the carrier playing a 1-2 of his own accord, with nobody in front of him?
export const wallFree = (m, side, who) => who == null || dist(m.f.p[side][m.carrier], m.f.p[other(side)][who]) > pressRadius(teamOf(m, other(side)).field[who]) + 1;

// Where a 1-2 takes the runner: past the defender, or `run` units up the pitch when nobody engaged him.
export function wallEnd(m, side, who) {
  const c = m.f.p[side][m.carrier], dir = side === 'home' ? 1 : -1;
  if (wallFree(m, side, who)) return { x: clamp(c.x + dir * WALL.run, 4, FW - 4), y: clamp(c.y + (FH / 2 - c.y) * 0.25, 2, FH - 2) };
  return pastMan(m, side, who, 12);
}

export const pastMan = (m, side, who, extra) => {
  const c = m.f.p[side][m.carrier], d = m.f.p[other(side)][who], dir = side === 'home' ? 1 : -1;
  const nx = dir > 0 ? Math.max(d.x + dir * extra, c.x + 4) : Math.min(d.x + dir * extra, c.x - 4);
  return { x: clamp(nx, 1, FW - 1), y: clamp(d.y + (c.y >= d.y ? 1 : -1) * 3.5, 2, FH - 2) };
};

// The man most likely to spoil a 1-2 nobody was engaged for, and how much of a duel he can make of it.
export function wallRival(m, side) {
  const c = m.f.p[side][m.carrier], end = wallEnd(m, side, null);
  let best = null;
  m.f.p[other(side)].forEach((o, j) => {
    if (!j || !isAble(m, other(side), j)) return;
    const { d } = distToSegment(o, c, end);
    if (!best || d < best.d) best = { j, d };
  });
  return best?.j ?? null;
}
export function wallGrip(m, side, who) {
  const { d } = distToSegment(m.f.p[other(side)][who], m.f.p[side][m.carrier], wallEnd(m, side, who));
  return clamp(1 - ((d - WALL.near) / (WALL.far - WALL.near)) * (1 - WALL.least), WALL.least, 1);
}

// How the return ball of a 1-2 comes down in the box: the partner plays it along the ground, and lifts it when
// somebody stands in its way. A skill can decide it.
export function wallHeight(m, side, partner, who, skill = null) {
  if (skill?.height) return skill.height;
  const from = m.f.p[side][partner], to = wallEnd(m, side, who);
  return m.f.p[other(side)].some((o, j) => j && j !== who && isAble(m, other(side), j) && distToSegment(o, from, to).d < 2.5) ? 'high' : 'low';
}

// How likely (roughly, 0..1) a pass to `aim` is to get past the men in its path.
export function openness(m, side, cmd, aim) {
  const from = m.f.p[side][m.carrier];
  const far = Math.max(1, dist(from, aim) / passRange(cmd, null));
  return passCutters(m, side, from, aim, cmd === 'long').reduce((v, o) => (o.over ? v : v * (1 - 0.8 * o.grip)), 1) / far ** 3;
}

// Ideas for a pass (AI and autopilot): every teammate, weighted by how open and how far forward he is.
export function passOptions(m, side, cmd) {
  const cp = attackP(side, m.f.p[side][m.carrier].x);
  return passTargets(m, side).map(({ p, i, pos }) => {
    const open = openness(m, side, cmd, defaultAim(m, side, i, cmd));
    const gain = clamp((attackP(side, pos.x) - cp) / 40, -0.6, 1);
    return { i, open, w: (0.05 + open * open) * (1 + gain) * (1 + passing(p) / 20) };
  });
}

export function defaultAim(m, side, ti, cmd) {
  const pl = m.f.p[side][ti];
  const dir = side === 'home' ? 1 : -1;
  return { x: pl.x + dir * (cmd === 'long' ? 6 : 3), y: pl.y };
}

// What distance and angle leave of a shot. Full power up to `near` units from the goal, then `perUnit` less for each, never under
// `far`; `angle` = what the byline itself would cost. A skill feels a little less of the angle, a long-range skill little of the distance.
export const VIEW = { near: 14, perUnit: 0.017, far: 0.55, angle: 0.36, wide: 1.3, skill: 0.85, long: 0.3 };
export function viewOf(side, from, skill = null, A = null) {
  const dx = Math.max(1, 100 - attackP(side, from.x)), dy = Math.max(0, Math.abs(from.y - FH / 2) - (GOAL_Y1 - GOAL_Y0) * 0.375);
  const lost = Math.min(1 - VIEW.far, Math.max(0, Math.hypot(dx, dy) - VIEW.near) * VIEW.perUnit);
  const far = 1 - lost * (A?.mods.flag('longRange') ? 0 : skill?.zoneMin !== undefined ? VIEW.long : 1);
  const angle = 1 - VIEW.angle * Math.min(1, (Math.atan2(dy, dx) / (Math.PI / 2)) * VIEW.wide) * (skill ? VIEW.skill : 1);
  return { dist: far, angle, power: far * angle };
}

// The line a shot takes: the shooter picks the corner with the fewest bodies in the way. `men` are the
// opponents who can throw themselves at it, nearest to the shooter first (not the keeper, nor `skip`).
export function shotLane(m, side, skip = null) {
  const from = m.f.p[side][m.carrier];
  const D = teamOf(m, other(side));
  const lane = (y) => {
    const to = { x: fromP(side, 100), y };
    const len = Math.max(1, dist(from, to));
    const men = [];
    m.f.p[other(side)].forEach((o, j) => {
      if (j === 0 || j === skip || !isAble(m, other(side), j)) return;
      const { d, t } = distToSegment(o, from, to);
      const R = LANE.reach + LANE.spd * D.field[j].stats.spd + (alert(m) ? AUTO.lane : 0);
      if (d < R && t * len > 1.5) men.push({ idx: j, t, reach: 1 - 0.45 * (d / R) });
    });
    men.sort((a, b) => a.t - b.t);
    return { from: { x: from.x, y: from.y }, to, len, men, load: men.reduce((v, o) => v + o.reach, 0) };
  };
  const a = lane(FH / 2 - 3), b = lane(FH / 2 + 3);
  if (a.load !== b.load) return a.load < b.load ? a : b;
  return (m.carrier + m.turn) % 2 ? a : b;
}

// Opponents in the path of a pass from `from` to `land`, in the order the ball meets them:
// { j, t: where on the path, grip: 0..1 how well he can get at it, over: true when it is too high for him }.
// `reader`: who called INTERCEPT; `lunge`: he stands in a face-off, so he also goes after a ball that is played past him.
export function passCutters(m, side, from, land, lob, reader = null, lunge = false) {
  const D = teamOf(m, other(side));
  const len = Math.max(0.01, dist(from, land));
  const ux = (land.x - from.x) / len, uy = (land.y - from.y) / len;
  const out = [];
  m.f.p[other(side)].forEach((o, j) => {
    if (!isAble(m, other(side), j)) return;
    const goes = lunge && j === reader;
    if ((o.x - from.x) * ux + (o.y - from.y) * uy < (goes ? 0 : FLIGHT.ahead)) return; // beside or behind the passer
    const R = FLIGHT.reach + FLIGHT.spd * D.field[j].stats.spd + (j === reader ? FLIGHT.read : 0) + (alert(m) ? AUTO.reach : 0);
    const { d, t } = distToSegment(o, from, land);
    const h = lob ? lobHeight(t, len) : 0;
    const dl = dist(o, land), RL = R + FLIGHT.drop, far = FLIGHT.lunge.reach + FLIGHT.lunge.spd * D.field[j].stats.spd;
    if (d < R && h < 1) out.push({ j, t, grip: (1 - 0.45 * (d / R)) * (1 - FLIGHT.high * h) });
    else if (lob && dl < RL) out.push({ j, t: 1, grip: 1 - 0.45 * (dl / RL) });
    else if (goes && d < R + far && h < 1) out.push({ j, t, grip: (0.55 - (0.55 - FLIGHT.lunge.grip) * ((d - R) / far)) * (1 - FLIGHT.high * h), lunge: true });
    else if (d < R) out.push({ j, t, grip: 0, over: true });
  });
  return out.sort((a, b) => a.t - b.t);
}
