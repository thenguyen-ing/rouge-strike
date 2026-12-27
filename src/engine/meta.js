// Pure meta-progression helpers. The engine never touches localStorage: callers pass `save` in.
import { MAX_LEVEL, rewardMul } from '../data/levels.js';
import { LESSONS, ALL_LESSONS } from '../data/lessons.js';
import { UNLOCKS, UPGRADES, LOCKED_IDS } from '../data/meta.js';

export function defaultMeta() {
  // unlocked === null means "everything open" (tests / sim). The real game passes metaFor(save).
  return { unlocked: null, coinsBonus: 0, rerollDiscount: 0, editionBonus: 0, epicOdds: 0, legendOdds: 0, benchBonus: 0, tellBonus: 0 };
}

export const contentOpen = (meta, id) => !LOCKED_IDS.has(id) || meta.unlocked === null || meta.unlocked.has(id);

export function metaFor(save) {
  const meta = { ...defaultMeta(), unlocked: new Set() };
  for (const u of UNLOCKS) if ((save.unlocks || []).includes(u.id)) u.grants.forEach((g) => meta.unlocked.add(g));
  for (const up of UPGRADES) {
    const lvl = (save.upgrades || {})[up.id] || 0;
    for (const [k, v] of Object.entries(up.effect)) meta[k] += v * lvl;
  }
  return meta;
}

export function calcFame(run) {
  const parts = {
    matches: run.matchesWon * 5,
    bosses: run.bossesWon * 15,
    goals: Math.floor(run.goals / 2),
    clear: run.phase === 'won' ? 60 : 0,
  };
  const base = parts.matches + parts.bosses + parts.goals + parts.clear;
  parts.level = Math.round(base * (rewardMul(run.level) - 1)); // harder levels pay more
  return { ...parts, total: base + parts.level };
}

export function buyUnlock(save, id) {
  const u = UNLOCKS.find((x) => x.id === id);
  if (!u) return { ok: false, msg: 'UNKNOWN' };
  if ((save.unlocks || []).includes(id)) return { ok: false, msg: 'ALREADY OWNED' };
  if (save.fame < u.cost) return { ok: false, msg: 'NOT ENOUGH FAME' };
  save.fame -= u.cost;
  save.unlocks = [...(save.unlocks || []), id];
  return { ok: true, msg: `UNLOCKED ${u.name}` };
}

export function upgradeLevel(save, id) {
  return (save.upgrades || {})[id] || 0;
}

export function buyUpgrade(save, id) {
  const up = UPGRADES.find((x) => x.id === id);
  if (!up) return { ok: false, msg: 'UNKNOWN' };
  const lvl = upgradeLevel(save, id);
  if (lvl >= up.max) return { ok: false, msg: 'MAX LEVEL' };
  const cost = up.costs[lvl];
  if (save.fame < cost) return { ok: false, msg: 'NOT ENOUGH FAME' };
  save.fame -= cost;
  save.upgrades = { ...(save.upgrades || {}), [id]: lvl + 1 };
  return { ok: true, msg: `${up.name} LEVEL ${lvl + 1}` };
}

// Called once when a run ends. Returns the fame breakdown and updates the save object.
// Clearing the highest open level opens the next one (`fame.newLevel`); daily runs never do.
export function settleRun(save, run) {
  const fame = calcFame(run);
  save.fame += fame.total;
  save.totalFame = (save.totalFame || 0) + fame.total;
  save.runs++;
  if (run.phase === 'won') {
    save.clears++;
    const open = save.maxLevel || 1;
    if (!run.daily && run.level === open && open < MAX_LEVEL) fame.newLevel = save.maxLevel = open + 1;
  }
  save.best = Math.max(save.best, run.matchesWon);
  save.bestGoals = Math.max(save.bestGoals, run.goals);
  return fame;
}

// ---- tutorial: every lesson pays Fame once, and all of them together a bonus ----
export const lessonDone = (save, id) => !!save.lessons?.[id];
export const lessonsLeft = (save) => LESSONS.filter((l) => !lessonDone(save, l.id));
export const lessonFame = (save) => lessonsLeft(save).reduce((n, l) => n + l.fame, 0) + (lessonsLeft(save).length ? ALL_LESSONS : 0);

// Marks a lesson as done. Returns the Fame it paid: { fame, bonus }, both 0 when it had been done before.
export function finishLesson(save, id) {
  const l = LESSONS.find((x) => x.id === id);
  if (!l || lessonDone(save, id)) return { fame: 0, bonus: 0 };
  save.lessons = { ...(save.lessons || {}), [id]: 1 };
  const bonus = lessonsLeft(save).length ? 0 : ALL_LESSONS;
  save.fame += l.fame + bonus;
  save.totalFame = (save.totalFame || 0) + l.fame + bonus;
  return { fame: l.fame, bonus };
}
