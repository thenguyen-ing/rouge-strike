// Where bodies end up after an exchange. Animations go there and never back.
import { FH, dist, clampPitch, attackP, fromP } from '../field.js';
import { clamp } from './numbers.js';

// Where a man is after a shot has met him: thrown back by its force, or with the ball at his feet (a hard one drives him back first).
export function shotLanding(side, { from, to }, { t, won, tier }) {
  const dir = side === 'home' ? 1 : -1, x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t;
  const back = won ? 0.9 + THROW[tier] : tier ? 1.7 : 4.7, p = clamp(attackP(side, x + dir * back), 1, 98.5); // on the pitch, never in the net
  return { x: fromP(side, p), y: clamp(y + (won ? (y >= 16 ? 1 : -1) * tier * 1.2 : 0), 0.5, FH - 0.5) };
}

// ... and the keeper who has stopped it, in front of his line
export const keeperAt = (side, lane) => {
  if (!lane) return { x: fromP(side, 99), y: FH / 2 };
  const u = Math.max(0.5, 1 - 5 / Math.max(2, dist(lane.from, lane.to) - 1.2)); // he meets it 5 units off his line (shot_timeline.js)
  return { x: fromP(side, 99), y: lane.from.y + (lane.to.y - lane.from.y) * u };
};

// Where a man ends who throws himself from `from` at a ball that passes `at`: just short of it (also used by the animation).
export const STRETCH = 1.4;
export function stretch(from, at) {
  const d = Math.max(0.01, dist(from, at)), k = Math.min(STRETCH, d) / d;
  return clampPitch({ x: at.x + (from.x - at.x) * k, y: at.y + (from.y - at.y) * k });
}
// Where everybody ends up is decided here, and the animation takes them there: nobody walks back to where he stood before (user's wish).
export const THROW = [0, 2.5, 7, 12]; // how far a man flies whom a shot beats, by force tier
export const FELLED = { charge: 6, sweep: 4, slide: 3 }; // ... and one who is tackled in a dribble, by the look of the skill (1.5 without one)
export const HOP = { lunge: 2.2, wall: 6 }; // how far a man goes after a ball he cannot get to; at most after a 1-2
export const toward = (a, b, d) => { const l = Math.max(0.01, dist(a, b)), k = d / l; return clampPitch({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }); };
// The two men of a face-off after they have charged at each other (or after a tackle on a man who stood still, `still`).
export function clashSpots(car, def, { still = false, look = null } = {}) {
  const away = (p, from, d) => { const l = Math.max(0.01, dist(p, from)); return { x: p.x + ((p.x - from.x) / l) * d, y: p.y + ((p.y - from.y) / l) * d }; };
  const mid = { x: (car.x + def.x) / 2, y: (car.y + def.y) / 2 }, d = Math.max(0.01, dist(car, def));
  const C = still ? car : away(mid, def, 1.5), D = still ? toward(def, car, Math.max(0, d - 1.6)) : away(mid, car, 1.5);
  return { car: clampPitch(still ? away(C, def, 2) : away(C, def, FELLED[look] ?? 1.5)), def: clampPitch(!still && (look === 'slide' || look === 'sweep') ? toward(D, C, 3) : D), beaten: clampPitch({ x: D.x, y: D.y - (car.y >= def.y ? 1 : -1) }) };
}
// The first ball of a 1-2 goes past the defender here; how far he gets to it, and whether he had it.
export function wallSpots(car, mate, def) {
  const at = { x: car.x + (mate.x - car.x) * 0.6, y: car.y + (mate.y - car.y) * 0.6 };
  return { at, reach: toward(def, at, Math.min(HOP.wall, dist(def, at) * 0.8)) };
}
// ... and a tackler who was held off: past the man he went for, on the ground.
export function slidePast(from, man) {
  const d = Math.max(0.01, dist(from, man));
  return clampPitch({ x: man.x + ((man.x - from.x) / d) * 1.8, y: man.y + ((man.y - from.y) / d) * 1.8 });
}
