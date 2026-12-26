import { REGIONS, inRegion } from './nations.js';
import { ALL_STATS } from './stats.js';

// Perks: free pick (1 of 3) after beating a stage boss. Each has an upside and usually a cost.
//
// Two extra shapes look at the squad (`five` = the current starting line-up):
//   matches(p, five) + boost  -> flat stats added to each matching player, for the match
//   count(five) + teamMods(n) -> mods that depend on the starting line-up
// `scout: regionId` also makes the first player in every shop come from that region.
const ALL = (v) => Object.fromEntries(ALL_STATS.map((k) => [k, v]));
const DEFENCE = (v) => ({ tac: v, blk: v, int: v });
const HANDS = { cat: 1.5, pun: 1.5 };
const POWER = (mul) => Object.fromEntries(['shoot', 'pass', 'dribble', 'def', 'gk'].map((k) => [k, { mul }]));
const isStar = (p) => p.rarity >= 3;
const region = (id, name, reg, boost, text) => ({
  id, name, scout: reg, boost, matches: (p) => inRegion(p.nation, reg),
  desc: `Players from ${REGIONS[reg].name} (${REGIONS[reg].nations.join(', ')}): ${text}, keepers Catch and Punch +${boost.cat}. Every shop offers one of them.`,
});

export const PERKS = {
  all_in:        { id: 'all_in',        name: 'All-In',          desc: 'Shots +25%, goalkeeper -15%.',          mods: { shoot: { mul: 1.25 }, gk: { mul: 0.85 } } },
  fortress:      { id: 'fortress',      name: 'Fortress',        desc: 'Defending +20%, shots -10%.',           mods: { def: { mul: 1.2 }, shoot: { mul: 0.9 } } },
  stamina_freak: { id: 'stamina_freak', name: 'Stamina Freak',   desc: 'Max Guts +30%, skill power -10%.',      mods: { gutsMax: { mul: 1.3 }, skillPower: { mul: 0.9 } } },
  skill_master:  { id: 'skill_master',  name: 'Skill Master',    desc: 'Skill power +20%, max Guts -10%.',      mods: { skillPower: { mul: 1.2 }, gutsMax: { mul: 0.9 } } },
  rich_club:     { id: 'rich_club',     name: 'Rich Club',       desc: 'Get 60 coins now, winnings +15%.',      instantCoins: 60, mods: { coinsMul: { mul: 1.15 } } },
  rebound_hunter:{ id: 'rebound_hunter',name: 'Rebound Hunter',  desc: 'Saved shots fall to you 25% more often.', mods: { rebound: { add: 0.25 } } },
  tiki_taka:     { id: 'tiki_taka',     name: 'Tiki-Taka',       desc: 'Pass +20%, dribble -10%.',              mods: { pass: { mul: 1.2 }, dribble: { mul: 0.9 } } },

  // ---- nationality and rarity (engine/squad_perks.js) ----
  samba_school:  region('samba_school',  'Samba School',   'americas', { dri: 2, sho: 1, ...HANDS }, 'Dribble +2, Shot +1'),
  northern_steel: region('northern_steel', 'Northern Steel', 'north',   { ...DEFENCE(2), pow: 1, ...HANDS }, 'Tackle, Block and Intercept +2, Power +1'),
  latin_touch:   region('latin_touch',   'Latin Touch',    'south',    { pas: 2, tec: 1, ...HANDS }, 'Pass +2, Technique +1'),
  lions_roar:    region('lions_roar',    "Lions' Roar",    'africa',   { spd: 2.5, sho: 1.5, ...HANDS }, 'Speed +2.5, Shot +1.5'),
  rising_tigers: region('rising_tigers', 'Rising Tigers',  'asia',     { spd: 2, pas: 1.5, ...HANDS }, 'Speed +2, Pass +1.5'),
  national_core: {
    id: 'national_core', name: 'National Core', desc: 'Starters who share their nationality with another starter get +1.2 to all stats.',
    matches: (p, five) => five.includes(p) && five.some((q) => q !== p && q.nation === p.nation), boost: ALL(1.2),
  },
  world_tour: {
    id: 'world_tour', name: 'World Tour', desc: 'Shots, passes, dribbles, defending and goalkeeping +1% for each different nationality in your starting line-up.',
    count: (five) => new Set(five.map((p) => p.nation)).size, unit: 'nationalities', teamMods: (n) => POWER(1 + 0.01 * n),
  },
  working_class: {
    id: 'working_class', name: 'Working Class', desc: 'COMMON players get +0.8 to all stats.', matches: (p) => p.rarity === 1, boost: ALL(0.8),
  },
  rare_breed: {
    id: 'rare_breed', name: 'Rare Breed', desc: 'RARE players get +0.6 to all stats.', matches: (p) => p.rarity === 2, boost: ALL(0.6),
  },
  talisman: {
    id: 'talisman', name: 'Talisman', desc: 'If exactly one starter is EPIC or LEGENDARY, that player gets +2 to all stats.',
    matches: (p, five) => isStar(p) && five.includes(p) && five.filter(isStar).length === 1, boost: ALL(2),
  },
  galacticos: {
    id: 'galacticos', name: 'Galacticos', desc: 'Each EPIC or LEGENDARY starter gives shots +4% and match winnings +8%.',
    count: (five) => five.filter(isStar).length, unit: 'stars', teamMods: (n) => ({ shoot: { mul: 1 + 0.04 * n }, coinsMul: { mul: 1 + 0.08 * n } }),
  },
  full_spectrum: {
    id: 'full_spectrum', name: 'Full Spectrum', desc: 'With 3 or more different rarities in your starting line-up: shots, passes, dribbles, defending and goalkeeping +7%.',
    count: (five) => new Set(five.map((p) => p.rarity)).size, unit: 'rarities', teamMods: (n) => (n >= 3 ? POWER(1.07) : {}),
  },
};
export const PERK_LIST = Object.values(PERKS);
