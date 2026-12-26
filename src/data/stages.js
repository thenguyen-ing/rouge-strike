// 5 stages and their bosses. `mod`: his rule, `skill`: the one only he has, `masked`: his whole team are mystery players (others: now and then).
export const STAGES = [
  { name: 'PARK CUP',      team: 'Park Rovers',    boss: { name: 'IRON GLOVES GUS',  team: 'Gus & the Gloves', mod: 'gkWall', skill: 'iron_palm',      desc: 'Their keeper shrugs off ordinary shots (-20%). Use shoot skills!' } },
  { name: 'HARBOR LEAGUE', team: 'Harbor United',  boss: { name: 'THE GREAT WALL',   team: 'Wall FC',          mod: 'dribbleWall', skill: 'rising_wall', desc: 'Dribbling into their defence rarely works. Pass the ball!' } },
  { name: 'STEEL CITY',    team: 'Steel City FC',  boss: { name: 'ENDLESS ELLA',     team: 'Marathon SC',      mod: 'relentless', skill: 'life_drain',  desc: 'They recover +4 Guts every turn and never tire.' } },
  { name: 'GLACIER OPEN',  team: 'Glacier Athletic', boss: { name: 'TWIN SNIPERS',   team: 'Sniper Twins',     mod: 'snipers', skill: 'twin_shot',     desc: 'Their shots hit 30% harder. Block them!' } },
  { name: 'CROWN FINAL',   team: 'Crown Royals',   boss: { name: 'THE PHANTOM',      team: 'Phantom XI',       mod: 'phantom', masked: true, skill: 'mirror_step',     desc: 'Reads you: wrong guesses barely hurt them, shots +10%.' } },
];

export const MATCHES_PER_STAGE = 2;
export const TOTAL_MATCHES = STAGES.length * MATCHES_PER_STAGE;
