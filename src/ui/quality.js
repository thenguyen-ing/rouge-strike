// How much this device can draw. Every level has fewer pixels, keeps fewer painted pictures in memory and paints less at once; from
// `lite` on the moving extras (shimmer of the editions, rays) stand still and menus are drawn at half speed. The rules are pure.
//
// The setting (`save.graphics`): high, medium, low, or auto = start with a guess, and go down a level when the game does not keep up.
// Going down has to help: when it does not, the slowness is not ours (a phone that saves power shows 30 pictures a second whatever we
// do), and the level before comes back for good.
export const LEVELS = [
  { cap: 2880, kept: 40e6, paint: 8, lite: false },
  { cap: 1920, kept: 24e6, paint: 6, lite: false },
  { cap: 1440, kept: 18e6, paint: 5, lite: true },
  { cap: 1080, kept: 14e6, paint: 4, lite: true },
];
export const GRAPHICS = ['auto', 'high', 'medium', 'low'];
const FIXED = { high: 0, medium: 1, low: 2 };
const SLOW = 25, WINDOW = 90, HELPED = 0.88; // ms per picture that are too many, how many pictures are looked at, what a step has to win

// The first guess: `touch` = the main pointer is a finger, `memory` in GB and `cores` as far as the browser tells.
export const guess = ({ touch = false, memory = 8, cores = 8 } = {}) => (!touch ? 0 : memory <= 3 || (cores <= 4 && memory <= 4) ? 2 : 1);

export class Watch {
  constructor(level = 0) { this.level = level; this.times = []; this.before = null; this.done = false; }

  // One picture took `ms` since the last one. Returns true when the level has changed.
  tick(ms) {
    if (this.done || ms > 250) { this.times.length = 0; return false; } // the tab was away
    this.times.push(ms);
    if (this.times.length < WINDOW) return false;
    const mid = this.times.sort((a, b) => a - b)[WINDOW >> 1], was = this.before;
    this.times = [];
    this.before = null;
    if (was && mid > was.mid * HELPED) { this.level = was.level; this.done = true; return true; }
    if (mid <= SLOW || this.level >= LEVELS.length - 1) return false;
    this.before = { mid, level: this.level };
    this.level++;
    return true;
  }

  pause() { this.times.length = 0; }
}

let watch = new Watch(0), auto = true, level = 0;
export const quality = () => LEVELS[level];
export const lite = () => LEVELS[level].lite;

// Reads the setting. Returns the level.
export function setGraphics(setting = 'auto') {
  auto = !(setting in FIXED);
  if (auto) watch = new Watch(guess({ touch: !!globalThis.matchMedia?.('(pointer: coarse)').matches, memory: globalThis.navigator?.deviceMemory, cores: globalThis.navigator?.hardwareConcurrency }));
  level = auto ? watch.level : FIXED[setting];
  return level;
}
// Called for every picture that was really drawn; `steady` = nothing was being loaded or skipped. True: the level changed.
export function keepUp(ms, steady = true) {
  if (!auto) return false;
  if (!steady) { watch.pause(); return false; }
  const changed = watch.tick(ms);
  level = watch.level;
  return changed;
}
