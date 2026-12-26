// What the player has ever had in a run. `save.seen` = { contentId: 1 (new, not looked at yet) | 2 }.
// Content ids are unique across all kinds.
import { PLAYERS } from '../data/players.js';
import { RELIC_LIST } from '../data/relics.js';
import { PERK_LIST } from '../data/perks.js';
import { SKILLS } from '../data/skills.js';
import { COACH_LIST } from '../data/coaches.js';
import { CURSE_LIST } from '../data/curses.js';

export const COLLECTION = [
  { id: 'player', name: 'Players', items: PLAYERS },
  { id: 'relic', name: 'Relics', items: RELIC_LIST },
  { id: 'perk', name: 'Perks', items: PERK_LIST },
  { id: 'skill', name: 'Skills', items: Object.values(SKILLS).filter((s) => !s.boss) },
  { id: 'coach', name: 'Coaches', items: COACH_LIST },
  { id: 'curse', name: 'Curses', items: CURSE_LIST },
];

export const ownedIds = (run) => [
  ...run.squad.flatMap((p) => [p.id, ...p.skills]), ...run.relics, ...run.perks, ...run.curses, ...(run.coach ? [run.coach] : []),
];

// Marks everything the run holds right now; returns the ids found for the first time.
export function discover(save, run) {
  save.seen ||= {};
  const fresh = [...new Set(ownedIds(run))].filter((id) => !save.seen[id]);
  for (const id of fresh) save.seen[id] = 1;
  return fresh;
}

export const isFound = (save, id) => !!save.seen?.[id];
export const isNew = (save, id) => save.seen?.[id] === 1;
export const markSeen = (save, id) => { if (isNew(save, id)) save.seen[id] = 2; };
export const newCount = (save, items) => items.filter((o) => isNew(save, o.id)).length;
export const foundCount = (save, items) => items.filter((o) => isFound(save, o.id)).length;
