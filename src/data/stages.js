// 5 stages x (1 normal match + 1 boss match). Opponent strength scales with stage.
export const STAGES = [
  { name: 'PARK CUP',      team: 'Park Rovers',    boss: { name: 'IRON GLOVES GUS',  team: 'Gus & the Gloves', mod: 'gkWall',      desc: 'Their keeper shrugs off ordinary shots (-20%). Use shoot skills!' } },
  { name: 'HARBOR LEAGUE', team: 'Harbor United',  boss: { name: 'THE GREAT WALL',   team: 'Wall FC',          mod: 'dribbleWall', desc: 'Dribbling into their defence rarely works. Pass the ball!' } },
  { name: 'STEEL CITY',    team: 'Steel City FC',  boss: { name: 'ENDLESS ELLA',     team: 'Marathon SC',      mod: 'relentless',  desc: 'They recover +4 Guts every turn and never tire.' } },
  { name: 'GLACIER OPEN',  team: 'Glacier Athletic', boss: { name: 'TWIN SNIPERS',   team: 'Sniper Twins',     mod: 'snipers',     desc: 'Their shots hit 30% harder. Block them!' } },
  { name: 'CROWN FINAL',   team: 'Crown Royals',   boss: { name: 'THE PHANTOM',      team: 'Phantom XI',       mod: 'phantom',     desc: 'Reads you: wrong guesses barely hurt them, shots +10%.' } },
];

export const MATCHES_PER_STAGE = 2;
export const TOTAL_MATCHES = STAGES.length * MATCHES_PER_STAGE;
