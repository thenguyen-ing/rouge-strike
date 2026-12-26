// Daily run + local scores. Pure: callers pass the date string and the save object in.
// Everybody gets the same daily: fixed seed, all content open, no Club upgrades, one relic and one curse, level 1.
import { rewardMul } from '../data/levels.js';
import { makeRng, hashSeed } from '../rng.js';
import { RELIC_LIST } from '../data/relics.js';
import { CURSE_LIST } from '../data/curses.js';
import { defaultMeta } from './meta.js';
import { newRun } from './run.js';

export const TOP_N = 10;
const KEEP_DAYS = 30;

const pad = (n) => String(n).padStart(2, '0');
export const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dailySeed = (date) => hashSeed('daily', date) % 1e9;

export function dailyTwist(date) {
  const rng = makeRng(hashSeed('twist', date));
  return { relic: rng.pick(RELIC_LIST.filter((r) => !r.market)).id, curse: rng.pick(CURSE_LIST).id };
}

export function newDailyRun(date) {
  const run = newRun(dailySeed(date), defaultMeta());
  const t = dailyTwist(date);
  run.daily = date;
  run.relics.push(t.relic);
  run.curses.push(t.curse);
  return run;
}

export function calcScore(run) {
  const base = run.matchesWon * 100 + run.bossesWon * 250 + run.goals * 20 - (run.conceded || 0) * 10 + (run.phase === 'won' ? 1500 : 0);
  return Math.max(0, Math.round(base * rewardMul(run.level)));
}

// Adds the finished run to the save's boards. Returns { score, rank (1-based, null if off the board), attempt }.
export function recordScore(save, run, date) {
  const entry = {
    score: calcScore(run), wins: run.matchesWon, bosses: run.bossesWon, goals: run.goals,
    clear: run.phase === 'won', seed: run.seed, level: run.level, date,
  };
  save.scores ||= { runs: [], daily: {} };
  let board, attempt = null;
  if (run.daily) {
    const day = (save.scores.daily[run.daily] ||= { tries: 0, top: [] });
    attempt = ++day.tries;
    entry.attempt = attempt;
    board = day.top;
    const days = Object.keys(save.scores.daily).sort();
    while (days.length > KEEP_DAYS) delete save.scores.daily[days.shift()];
  } else board = save.scores.runs;
  board.push(entry);
  board.sort((a, b) => b.score - a.score);
  board.splice(TOP_N);
  const rank = board.indexOf(entry) + 1 || null;
  return { score: entry.score, rank, attempt };
}
