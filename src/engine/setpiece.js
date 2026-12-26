// Set pieces: who takes a free kick, penalty or corner and where everybody stands for it.
import { eff, boxF } from '../data/stats.js';
import { FH, fromP, attackP, other, snapFormation, syncZone } from './field.js';
import { isOff, parkSentOff } from './rules.js';

export const SET_ATK = {
  freekick: ['shoot', 'pass', 'long'],
  corner: ['long', 'pass'],
  penalty: ['pk_top', 'pk_mid', 'pk_bot'],
};
export const SET_DEF = {
  freekick: ['block', 'intercept'],
  corner: ['air', 'intercept'],
  penalty: ['dive_top', 'dive_mid', 'dive_bot'],
};
export const PEN_P = 89; // the penalty spot, as attack progress

const teamOf = (m, side) => (side === 'home' ? m.home : m.away);

// Puts the pitch into shape for the set piece and returns { taker, marker }.
// `at` is where the foul happened (or where the ball left the pitch).
export function placeSetPiece(m, side, type, at) {
  const D = other(side);
  const A = teamOf(m, side);
  m.poss = side;
  const able = (s) => teamOf(m, s).field.map((_, i) => i).filter((i) => i && !isOff(m, s, i));
  const by = (f) => [...able(side)].sort((a, b) => f(A.field[b]) - f(A.field[a]));
  const taker = by(type === 'penalty' ? (p) => eff(p, 'sho') : type === 'corner' ? (p) => eff(p, 'pas') : (p) => eff(p, 'sho') + eff(p, 'pas'))[0];
  m.carrier = taker;
  for (const s of ['home', 'away']) for (const pl of m.f.p[s]) { pl.stun = 0; pl.vx = pl.vy = 0; }
  const put = (s, i, p, y) => Object.assign(m.f.p[s][i], { x: fromP(side, p), y });
  const car = m.f.p[side][taker];
  if (type === 'freekick') Object.assign(car, { x: at.x, y: at.y });
  else if (type === 'penalty') put(side, taker, PEN_P, FH / 2);
  else put(side, taker, 98.5, at.y > FH / 2 ? FH - 1.5 : 1.5);
  m.f.ball.x = car.x;
  m.f.ball.y = car.y;
  snapFormation(m);

  const runners = by((p) => (eff(p, 'sho') + eff(p, 'blk')) * boxF(p, 'high')).filter((i) => i !== taker);
  const guards = able(D);
  let marker = guards[0] ?? 0;
  if (type === 'penalty') {
    const row = (n, y0, gap) => (k) => y0 + k * Math.min(gap, 22 / Math.max(1, n - 1)); // everybody fits on the pitch
    const ry = row(runners.length, 6, 7), gy = row(guards.length, guards.length > 4 ? 5 : 9, 5);
    runners.forEach((i, k) => put(side, i, 79, ry(k)));
    guards.forEach((i, k) => put(D, i, 75, gy(k)));
    marker = 0;
  } else if (type === 'corner') {
    const spots = [[89, 12], [88, 20], [81, 16], [79, 9]];
    runners.forEach((i, k) => { if (spots[k]) put(side, i, ...spots[k]); }); // the others stay back
    // two markers goal-side of the runners, the rest sweeping up
    const cover = [[90, 10], [90, 21], [87, 16], [79, 14], [81, 22], [80, 8]];
    guards.forEach((i, k) => { if (cover[k]) put(D, i, ...cover[k]); });
  } else {
    const p = attackP(side, car.x);
    if (p >= 45) [[85, 11], [85, 21]].forEach(([q, y], k) => { if (runners[k]) put(side, runners[k], q, y); });
    // one man stands in the line to goal, the others pick up the runners
    const wall = guards[0];
    if (wall != null) {
      const wp = Math.min(96, p + 9);
      put(D, wall, wp, car.y + (FH / 2 - car.y) * Math.min(1, 9 / Math.max(9, 100 - p)));
    }
    if (p >= 45) guards.slice(1, 3).forEach((i, k) => put(D, i, 88, k ? 20 : 12));
  }
  put(D, 0, 98, FH / 2);
  parkSentOff(m);
  syncZone(m);
  m.clear = 1;
  m.f.shield = 1;
  return { taker, marker };
}
