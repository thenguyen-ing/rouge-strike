// What the player has ever had in a run. `save.seen` = { contentId: 1 (new, not looked at yet) | 2 }.
// Content ids are unique across all kinds.
import { PLAYERS } from '../data/players.js';
import { RELIC_LIST } from '../data/relics.js';
import { PERK_LIST } from '../data/perks.js';
import { SKILLS, rankNo } from '../data/skills.js';
import { KIND_ORDER, SKILL_KINDS, kindOf } from '../data/skill_kinds.js';
import { TAGS } from '../data/tags.js';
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

const POS = { GK: 'Goalkeepers', DF: 'Defenders', MF: 'Midfielders', FW: 'Forwards' };
const group = (id, name, items) => ({ id, name, items });
const by = (items, worth) => items.map((o, i) => [o, i]).sort((a, b) => worth(b[0]) - worth(a[0]) || a[1] - b[1]).map(([o]) => o);
const BY_RARITY = ['working_class', 'rare_breed', 'talisman', 'galacticos', 'full_spectrum'];
const half = (perk) => (BY_RARITY.includes(perk.id) ? 'rarity' : perk.matches || perk.count ? 'nation' : 'team');

// How a page of the collection is laid out: groups (players by position, skills by kind, relics by tag, perks by what they look
// at), the strongest first. Whether something was found makes no difference, so an unknown card keeps its place.
// `nation`: only the squad of that country (players).
export function groupsOf({ id, items: all }, { nation = null } = {}) {
  const items = nation ? all.filter((o) => o.nation === nation) : all;
  if (id === 'player') return Object.keys(POS).map((pos) => group(pos, POS[pos], by(items.filter((p) => p.pos === pos), (p) => p.rarity)));
  if (id === 'skill') return KIND_ORDER.map((k) => group(k, SKILL_KINDS[k].group, by(items.filter((s) => kindOf(s) === k), (s) => rankNo(s.rank)))).filter((g) => g.items.length);
  if (id === 'relic') return [...Object.keys(TAGS), null].map((t) => group(t ?? 'none', t ? TAGS[t].name : 'Without a tag', by(items.filter((o) => (o.tag ?? null) === t), (o) => o.price))).filter((g) => g.items.length);
  if (id === 'perk') return [['team', 'Team'], ['nation', 'Nationality'], ['rarity', 'Rarity']].map(([k, name]) => group(k, name, items.filter((o) => half(o) === k))).filter((g) => g.items.length);
  return [group(id, null, items)];
}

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
