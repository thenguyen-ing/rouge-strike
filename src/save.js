// Persistent profile (schema v2, same storage key as v1 so old saves keep working).
// Storage can be missing or throw, so everything is guarded.
const KEY = 'rogue-strikers-v1';
const RUN_KEY = 'rogue-strikers-run-v1'; // the run in progress, see engine/snapshot.js

const empty = () => ({
  best: 0, clears: 0, runs: 0, bestGoals: 0,
  fame: 0, totalFame: 0, unlocks: [], upgrades: {},
  scores: { runs: [], daily: {} }, tutorialDone: false, lessons: {}, // lessons: { id: 1 }, each paid its Fame
  maxLevel: 1, level: 1, // highest open difficulty level, last one played
  mute: false, volume: 0.6, music: 1, sfx: 1, speed: 1, graphics: 'auto', keys: {}, // settings
  seen: {}, // collection: { id: 1 new | 2 looked at }
});

export function loadSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    const s = { ...empty(), ...(raw && typeof raw === 'object' ? raw : {}) };
    if (raw && raw.maxLevel === undefined && s.clears > 0) s.maxLevel = 2; // cleared before levels existed
    return s;
  } catch {
    return empty();
  }
}

export function writeSave(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export function loadRun() {
  try {
    return JSON.parse(localStorage.getItem(RUN_KEY));
  } catch {
    return null;
  }
}

export function writeRun(data) {
  try {
    if (data) localStorage.setItem(RUN_KEY, JSON.stringify(data)); else localStorage.removeItem(RUN_KEY);
  } catch {
    /* ignore */
  }
}
