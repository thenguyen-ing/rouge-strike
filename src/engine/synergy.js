// Tag synergies: count tags on the starters + relics, and work out which tier is active.
import { TAG_LIST } from '../data/tags.js';
import { startersOf } from './formations.js';
import { RELICS } from '../data/relics.js';

export function tagCounts(run) {
  const n = Object.fromEntries(TAG_LIST.map((t) => [t.id, 0]));
  for (const p of startersOf(run)) for (const t of p.tags || []) n[t]++;
  for (const id of run.relics) if (RELICS[id].tag) n[RELICS[id].tag]++;
  return n;
}

// [{ tag, count, tier (null if none active), next (null when maxed) }]
export function synergies(run) {
  const n = tagCounts(run);
  return TAG_LIST.map((tag) => {
    const count = n[tag.id];
    const tier = [...tag.tiers].reverse().find((t) => count >= t.need) ?? null;
    return { tag, count, tier, next: tag.tiers.find((t) => count < t.need) ?? null };
  });
}
