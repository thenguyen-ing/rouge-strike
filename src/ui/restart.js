// When the ball is dead, play waits for the player: which stops count, and what sets the ball rolling again.
// Pure: screens_match.js runs and draws the wait. Set pieces and receptions wait in their own menu instead.
export const READY_AFTER = 0.35; // the press that skipped the scene before must not start play as well
export const BLOW = 0.45; // from the whistle to the first step

const STOPS = { shot_goal: 'kickoff', shot_miss: 'goalkick', shot_saved: 'saved' };

// After a goal kick was given everybody walks back to his place while the referee waits; blowing early hurries them up.
export const WALK = 1.3;
export function walkAt(from, to, { t, blow }) {
  const u = Math.max(0, Math.min(1, blow === null ? t / WALK : Math.max(t / WALK, blow / BLOW))), k = u * u * (3 - 2 * u);
  const dx = to.x - from.x, dy = to.y - from.y, v = u < 0.92 && Math.hypot(dx, dy) > 1 ? 1 : 0;
  return { x: from.x + dx * k, y: from.y + dy * k, vx: (v * dx * 1.6) / WALK, vy: (v * dy * 1.6) / WALK };
}

// Why play stands still after an exchange, or null when it runs on.
export function restartOf(m, res) {
  if (!res || m.phase !== 'play' || m.recv || m.set) return null;
  if (res.counter) return null; // the keeper plays on at once
  return res.goal ? 'kickoff' : STOPS[res.outcome] ?? null;
}

// A loaded match that was left before the kick-off: the ball is still on the centre spot.
export function atKickoff(m) {
  const c = m.f.p[m.poss][m.carrier];
  return c.x === 50 && c.y === 16;
}

// Any key or click; moving the mouse, letting go of a button or holding a key down is not a decision.
export const isTrigger = (ev) => ['key', 'char', 'other', 'click'].includes(ev.type) && !ev.repeat;

// The referee stands near the middle, where he hides nobody.
export function refSpot(m) {
  const men = [...m.f.p.home, ...m.f.p.away];
  let best = null;
  for (const x of [50, 44, 56, 38, 62]) for (const y of [9, 23]) {
    const room = Math.min(12, ...men.map((p) => Math.hypot(p.x - x, (p.y - y) * 1.1)));
    if (!best || room > best.room + 0.01) best = { x, y, room };
  }
  return { x: best.x, y: best.y };
}

// The keeper kicks the ball out to a teammate: he swings (`KICK_WIND`), the ball flies, the other one has it.
export const KICK_WIND = 0.45;
export const LAND = 0.25; // a moment to see who has got it
export function kickOut(from, to) {
  const len = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)), fly = 0.45 + len / 75;
  return { from, to, len, fly, dur: KICK_WIND + fly + LAND };
}
// where the ball is at time t: u = share of the way
export function kickAt(k, t) {
  const u = Math.max(0, Math.min(1, (t - KICK_WIND) / k.fly));
  return { u, x: k.from.x + (k.to.x - k.from.x) * u, y: k.from.y + (k.to.y - k.from.y) * u };
}
