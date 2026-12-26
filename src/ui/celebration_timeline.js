// Pure timing of the goal celebration (drawn by celebration.js), in seconds: he runs to the stand, a full page
// for the cheer, then his teammates pile in.
export const DUR = 4.8;
export const SKIP_AFTER = 0.4; // the key press that skipped the shot must not skip this too
export const SPLASH_AT = 1.25;
export const MATES_AT = 2.9;
export const MOVES = ['fist', 'arms', 'point'];

const clamp01 = (k) => Math.max(0, Math.min(1, k));

// Every player has a favourite, and changes it from goal to goal.
export function moveFor(name, goals) {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return MOVES[(h + goals) % MOVES.length];
}

// 0..1 how far the panel of teammate `i` has slammed into the page
export const mateK = (i, t) => clamp01((t - MATES_AT - i * 0.22) / 0.2);

// What the goal means, from the score before and after it.
export function meaning(before, now) {
  const d0 = before.home - before.away, d = now.home - now.away;
  if (d < 0) return d === -1 ? 'One goal behind' : `${-d} goals behind`;
  if (d === 0) return 'Level again';
  if (d0 <= 0) return 'You take the lead';
  return `${d} goals ahead`;
}
