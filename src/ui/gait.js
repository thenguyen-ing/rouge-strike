// How a player on the pitch runs: turns his velocity into a pose, a stride and a direction. Pure, one state per player.
// The speed is smoothed and starting / stopping have different limits, so somebody who slows down, waits for a drifting
// spot or is pushed around never flickers between the running and the standing picture. The legs follow the distance covered.
export const GAIT = { start: 3, stop: 1.1, up: 14, down: 22, stride: 0.72, least: 3.2, turn: 1.6 }; // units / s; pictures per unit; pictures / s

export const newGait = () => ({ v: 0, sx: 0, run: false, phase: 0, dir: 0 });

// `dt` in seconds of the field; `scale` = field seconds per real second (so that the slowest run is judged by the eye).
export function stepGait(g, vx, vy, dt, scale = 1) {
  const v = Math.hypot(vx, vy);
  g.v += (v - g.v) * Math.min(1, dt * (v > g.v ? GAIT.up : GAIT.down));
  g.sx += (vx - g.sx) * Math.min(1, dt * GAIT.up);
  g.run = g.v > (g.run ? GAIT.stop : GAIT.start);
  if (g.run) g.phase += Math.max(g.v * GAIT.stride, GAIT.least / scale) * dt;
  if (Math.abs(g.sx) > GAIT.turn) g.dir = g.sx > 0 ? 1 : -1;
  return g;
}
