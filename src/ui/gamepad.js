// Reads a controller (names of the PS4 buttons) and turns it into the actions of keys.js. Pure: input.js polls it.
// Cross ok, Circle back, Square menu, Triangle all stats (hold), L1 / R1 previous / next, Share Auto Mode, Options pause.
const STANDARD = ['ok', 'back', 'menu', 'stats', 'prev', 'next', null, null, 'auto', 'pause', null, null, 'up', 'down', 'left', 'right'];
// a PS4 pad the browser did not map to the standard layout: Square, Cross, Circle, Triangle
const RAW_SONY = ['menu', 'ok', 'back', 'stats', 'prev', 'next', null, null, 'auto', 'pause'];

export const DEAD = 0.25; // a stick at rest is never exactly at zero
const PUSH = 0.55, LET_GO = 0.4; // the stick as an arrow key: pushed this far, until it is back to this
export const REPEAT_AFTER = 400, REPEAT_EVERY = 110; // ms, for a direction held in a menu
const DIRS = ['up', 'down', 'left', 'right'];

export class PadReader {
  constructor() { this.held = null; this.dir = null; this.at = 0; }

  // -> { press: [{ act, repeat }], held: Set of actions, dx, dy, active }. `act` null = a button without a job.
  read(pad, now) {
    const map = pad.mapping !== 'standard' && /054c|sony|wireless controller/i.test(pad.id ?? '') ? RAW_SONY : STANDARD;
    const down = new Set(pad.buttons.flatMap((b, i) => (b.pressed ? [i] : [])));
    let [dx = 0, dy = 0] = pad.axes;
    if (Math.hypot(dx, dy) < DEAD) dx = dy = 0;

    const held = new Set([...down].map((i) => map[i]).filter(Boolean));
    const along = (d) => ({ up: -dy, down: dy, left: -dx, right: dx })[d];
    const dir = DIRS.find((d) => held.has(d))
      ?? (this.dir && along(this.dir) > LET_GO ? this.dir : DIRS.reduce((a, b) => (along(b) > along(a) ? b : a)));
    const pushed = held.has(dir) || along(dir) > (dir === this.dir ? LET_GO : PUSH) ? dir : null;

    const press = [];
    if (this.held) { // the press that woke the controller up does nothing else
      for (const i of down) if (!this.held.has(i) && !DIRS.includes(map[i])) press.push({ act: map[i] ?? null, repeat: false });
      if (pushed && pushed !== this.dir) { press.push({ act: pushed, repeat: false }); this.at = now + REPEAT_AFTER; }
      else if (pushed && now >= this.at) { press.push({ act: pushed, repeat: true }); this.at = now + REPEAT_EVERY; }
    } else this.at = now + REPEAT_AFTER;
    this.held = down;
    this.dir = pushed;
    return { press, held, dx, dy, active: down.size > 0 || !!(dx || dy) };
  }
}
