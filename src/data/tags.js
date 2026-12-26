// Synergy tags. The starters and every owned relic each count once per tag they carry.
// Reaching 2 / 4 of a tag switches on that tier (tiers do not stack: the best one applies).
export const TAGS = {
  guardian: {
    id: 'guardian', name: 'Guardian', color: '#9cf07a',
    tiers: [
      { need: 2, desc: 'Defending +5%', mods: { def: { mul: 1.05 } } },
      { need: 4, desc: 'Defending +14%, goalkeeper +10%', mods: { def: { mul: 1.14 }, gk: { mul: 1.1 } } },
    ],
  },
  maestro: {
    id: 'maestro', name: 'Maestro', color: '#6ad0ff',
    tiers: [
      { need: 2, desc: 'Passing +6%', mods: { pass: { mul: 1.06 } } },
      { need: 4, desc: 'Passing +16%, +1 Guts per turn', mods: { pass: { mul: 1.16 }, gutsRegen: { add: 1 } } },
    ],
  },
  power: {
    id: 'power', name: 'Power', color: '#ff7a5a',
    tiers: [
      { need: 2, desc: 'Shots +6%', mods: { shoot: { mul: 1.06 } } },
      { need: 4, desc: 'Shots +16%, saved shots rebound to you 15% more', mods: { shoot: { mul: 1.16 }, rebound: { add: 0.15 } } },
    ],
  },
  swift: {
    id: 'swift', name: 'Swift', color: '#ffd24a',
    tiers: [
      { need: 2, desc: 'Dribbling +6%', mods: { dribble: { mul: 1.06 } } },
      { need: 4, desc: 'Dribbling +15% and dribbles cost no Guts', mods: { dribble: { mul: 1.15 }, freeRun: { flag: true } } },
    ],
  },
  flair: {
    id: 'flair', name: 'Flair', color: '#d28aff',
    tiers: [
      { need: 2, desc: 'Skills cost 10% less Guts', mods: { skillCost: { mul: 0.9 } } },
      { need: 4, desc: 'Skills cost 25% less and hit 12% harder', mods: { skillCost: { mul: 0.75 }, skillPower: { mul: 1.12 } } },
    ],
  },
};
export const TAG_LIST = Object.values(TAGS);
