// Perks that depend on who is in the squad (nationality, rarity). See the shapes in data/perks.js.
import { PERKS } from '../data/perks.js';
import { startersOf } from './formations.js';

// How many the perk works with right now: matching players in the squad, or its own count for the starting line-up.
export function perkCount(run, perk) {
  const first = startersOf(run);
  if (perk.count) return perk.count(first);
  return perk.matches ? run.squad.filter((p) => perk.matches(p, first)).length : null;
}

export const squadPerkMods = (run) => run.perks.map((id) => PERKS[id]).filter((p) => p.teamMods).map((p) => ({ mods: p.teamMods(p.count(startersOf(run))) }));

// The player as he plays: a copy with the perk bonuses added (the run's own player is never changed).
export function boosted(run, p) {
  const first = startersOf(run);
  const on = run.perks.map((id) => PERKS[id]).filter((k) => k.boost && k.matches(p, first));
  if (!on.length) return p;
  const stats = { ...p.stats };
  for (const k of on) for (const [s, v] of Object.entries(k.boost)) if (stats[s] > 0) stats[s] = Math.round((stats[s] + v) * 10) / 10;
  return { ...p, stats, boosted: true };
}

// Region perks are only offered to a squad that already has somebody from there.
export const perkUseful = (run, perk) => !perk.scout || perkCount(run, perk) > 0;

export const scoutedRegions = (run) => run.perks.map((id) => PERKS[id].scout).filter(Boolean);
