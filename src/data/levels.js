// Difficulty levels. Every level adds ONE rule on top of all the levels below it, and has its own kit,
// so the shirt tells you which level you are playing. Beating a level unlocks the next one.
// rules (merged by levelRules): oppMul (opponents from stage 2 on), priceMul (shops + market), rerollAdd,
// eliteWeight (map odds), eliteMul (elite strength; without it more elites is easier: they pay relics), eliteFloor (from stage 2 on every node of this floor is an elite), eliteMods,
// actionCost (Guts cost of ordinary commands, the player's team only),
// aiSmart (added to how often opponents pick the right counter), tell (added to the tell accuracy), startCurse.
// kit: main / alt colours, pattern (plain | trim | stripes | sash | hoops), shorts, socks, keeper (optional: shirt of the goalkeeper),
// accent (optional: colour of the whole UI at this level; the main colour when missing).
export const LEVELS = [
  { id: 1, name: 'ROOKIE', desc: 'The standard game.', rules: {},
    kit: { main: '#ff5a4a', alt: '#ff5a4a', pattern: 'plain', shorts: '#1c2540', socks: '#e8ecff' } },
  { id: 2, name: 'CHALLENGER', desc: 'Opponents are 3% stronger from stage 2 on.', rules: { oppMul: 1.03 },
    kit: { main: '#f4f6ff', alt: '#e03a3a', pattern: 'trim', shorts: '#e03a3a', socks: '#f4f6ff', accent: '#d4213d' } },
  { id: 3, name: 'AUSTERITY', desc: 'Shops and markets cost 15% more, rerolls +5 coins.', rules: { priceMul: 1.15, rerollAdd: 5 },
    kit: { main: '#e03a3a', alt: '#f4f6ff', pattern: 'stripes', shorts: '#14161f', socks: '#14161f', accent: '#a8122c' } },
  { id: 4, name: 'GAUNTLET', desc: 'More elites, 5% stronger. From stage 2 on, the second floor is all elites.', rules: { eliteWeight: 1.5, eliteFloor: 1, eliteMul: 1.05 },
    kit: { main: '#1a1c26', alt: '#ff4a3a', pattern: 'sash', shorts: '#1a1c26', socks: '#ff4a3a', accent: '#ff3b1f' } },
  { id: 5, name: 'SPECIALISTS', desc: 'Every elite team has a special rule. Check it on the map.', rules: { eliteMods: true },
    kit: { main: '#a832d8', alt: '#f3c8ff', pattern: 'hoops', shorts: '#4a1468', socks: '#f3c8ff' } },
  { id: 6, name: 'EXHAUSTION', desc: 'Ordinary actions cost your team twice the Guts, in attack and defense.', rules: { actionCost: 2 },
    kit: { main: '#ff8c1a', alt: '#14161f', pattern: 'trim', shorts: '#14161f', socks: '#ff8c1a' } },
  { id: 7, name: 'MASTERMINDS', desc: 'Opponents guess your move more often. Their tells are right 35% of the time, not 45%.', rules: { aiSmart: 0.1, tell: -0.1 },
    kit: { main: '#ff6ab8', alt: '#14161f', pattern: 'stripes', shorts: '#14161f', socks: '#ff6ab8' } },
  { id: 8, name: 'LEGEND', desc: 'You start the run with a random curse. Training can lift it.', rules: { startCurse: true },
    kit: { main: '#ffcf33', alt: '#fff6c8', pattern: 'trim', shorts: '#f4f6ff', socks: '#ffcf33', keeper: '#a06aff' } },
];
export const MAX_LEVEL = LEVELS.length;
export const levelOf = (n) => LEVELS[Math.max(1, Math.min(MAX_LEVEL, n || 1)) - 1];

// All rules active at level n: its own and those of every level below.
export const levelRules = (n) => Object.assign({}, ...LEVELS.slice(0, levelOf(n).id).map((l) => l.rules));

// Fame and score are worth 15% more per level.
export const rewardMul = (n) => 1 + 0.15 * (levelOf(n).id - 1);

// Special rules an elite can have at level 5+ (the ids are the boss rules read by engine/match.js).
export const ELITE_MODS = {
  gkWall: { name: 'SAFE HANDS', desc: 'Ordinary shots -20%. Use shoot skills.' },
  dribbleWall: { name: 'BRICK WALL', desc: 'Hard to dribble past. Pass the ball.' },
  relentless: { name: 'TIRELESS', desc: 'They recover +4 Guts every turn.' },
  snipers: { name: 'SHARPSHOOTERS', desc: 'Their shots hit 30% harder. Block them.' },
};
