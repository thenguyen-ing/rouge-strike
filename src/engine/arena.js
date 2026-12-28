// What the ground of a boss does to a match. `m.arena` = its id, `T.env` = what each team feels right now (data/arenas.js).
import { ARENAS, ARENA_LIST, HOME_GROUND, TIDE, QUAKE, LAVA, SIGHT } from '../data/arenas.js';
import { makeRng, hashSeed } from '../rng.js';

// One ground per stage, never the same twice in a run.
export const arenaOf = (run, stageIdx = run.stageIdx) => makeRng(hashSeed('arena', run.seed)).shuffle(ARENA_LIST.map((a) => a.id))[stageIdx % ARENA_LIST.length];

export const highTide = (m) => m.arena === 'ocean' && Math.floor(m.turn / TIDE) % 2 === 1;
export const tideLeft = (m) => TIDE - (m.turn % TIDE);

const half = (env) => Object.fromEntries(Object.entries(env).flatMap(([k, v]) => (k === 'slide' || k === 'tell' || k === 'regen' ? [] : [[k, 1 + (v - 1) * HOME_GROUND]])));

export function setArena(m, id, rng) {
  m.arena = id;
  m.pools = id === 'lava' ? Array.from({ length: LAVA.pools }, (_, i) => ({ x: 18 + i * 21 + rng.range(-5, 5), y: rng.range(5, 27), r: rng.range(3.2, 4.6) })) : null;
  refreshArena(m);
}

// after every turn: the tide may have turned
export function refreshArena(m) {
  if (!m.arena) return;
  const env = m.arena === 'ocean' && !highTide(m) ? {} : ARENAS[m.arena].env;
  m.home.env = { ...env };
  m.away.env = half(env);
}

const KIND = { pass: 'pass', lay: 'pass', wall: 'pass', long: 'lob', dribble: 'dribble', dummy: 'dribble', trap: 'dribble', header: 'air', volley: 'air', shoot: 'shoot', first: 'shoot' };
export const groundF = (T, cmd, lob = false) => T.env?.[lob ? 'lob' : KIND[cmd]] ?? 1;

// Seconds until the next tremor when it has been announced, else null.
export const tremorIn = (m) => (m.arena === 'quake' && QUAKE.every - (m.f.quake ?? 0) <= QUAKE.warn ? QUAKE.every - (m.f.quake ?? 0) : null);

// The earthquake belongs to the boss: only the user's team loses its feet, never him or his men. (Every other stun is in rules.js.)
export const QUAKE_HITS = 'home';
const falls = (m, i) => i > 0 && !m[QUAKE_HITS].field[i].off;

// Real time: tremors and lava. Returns events for the UI.
export function stepArena(m, dt) {
  const F = m.f, ev = [];
  if (m.arena === 'quake') {
    const was = F.quake ?? 0;
    F.quake = was + dt;
    const at = QUAKE.every - QUAKE.warn;
    if (was < at && F.quake >= at) ev.push({ type: 'rumble' });
    if (F.quake >= QUAKE.every) {
      F.quake = 0;
      F.p[QUAKE_HITS].forEach((pl, i) => { if (Math.hypot(pl.vx, pl.vy) > 1 && falls(m, i)) pl.stun = Math.max(pl.stun, QUAKE.fall); });
      ev.push({ type: 'tremor' });
    }
  } else if (m.arena === 'lava') { // only the man you run with: the boss and his team are used to it
    const pl = F.p.home[F.ctrl], p = m.home.field[F.ctrl];
    if (m.pools.some((q) => Math.hypot(q.x - pl.x, q.y - pl.y) < q.r)) {
      F.burn = (F.burn ?? 0) + LAVA.burn * dt;
      const whole = Math.floor(F.burn); // Guts stay whole numbers: the rest waits for the next frame
      F.burn -= whole;
      if (whole) p.guts = Math.max(0, Math.floor(p.guts) - whole);
    }
  }
  return ev;
}

// Headless matches have no clock: now and then somebody is caught by a tremor between two exchanges.
export function shakeHeadless(m, rng) {
  if (m.arena !== 'quake' || m.live || m.turn % 4 !== 3) return;
  m.f.p[QUAKE_HITS].forEach((pl, i) => { if (rng.chance(0.3) && falls(m, i) && !(m.poss === QUAKE_HITS && i === m.carrier)) pl.stun = 2; });
}

// Can the player see this man (or spot) through the fog?
export const inSight = (m, pt) => m.arena !== 'fog' || [m.f.ball, m.f.p.home[m.f.ctrl]].some((o) => o && Math.hypot(o.x - pt.x, o.y - pt.y) <= SIGHT);
