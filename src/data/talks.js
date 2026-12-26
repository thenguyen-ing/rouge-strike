// Team talks: at half time the player picks one of three plans for the second half. Each one gives and takes.
// `good` / `bad` are the two lines on the card, `tag` the short name shown during the match.
// `when: 'behind'` is only offered while losing. mods: the keys listed in relics.js.
export const TALKS = {
  all_out:  { id: 'all_out',  name: 'All out attack',   tag: 'attack',     good: 'Shots +15%, dribbles +10%', bad: 'Defending -12%',
    mods: { shoot: { mul: 1.15 }, dribble: { mul: 1.1 }, def: { mul: 0.88 } } },
  lock_up:  { id: 'lock_up',  name: 'Shut the door',    tag: 'defend',     good: 'Defending +15%, keeper +10%', bad: 'Shots -12%',
    mods: { def: { mul: 1.15 }, gk: { mul: 1.1 }, shoot: { mul: 0.88 } } },
  keep_ball: { id: 'keep_ball', name: 'Keep the ball',  tag: 'passing',    good: 'Passes +15%; each pass in a row adds +5% to the next dribble or shot', bad: 'Defending -8%',
    mods: { pass: { mul: 1.15 }, passChain: { add: 0.05 }, def: { mul: 0.92 } } },
  go_solo:  { id: 'go_solo',  name: 'Run at them',      tag: 'dribbling',  good: 'Dribbles +20%', bad: 'Passes -12%',
    mods: { dribble: { mul: 1.2 }, pass: { mul: 0.88 } } },
  breather: { id: 'breather', name: 'Take a breath',    tag: 'rested',     good: 'Recover 30% more Guts now, +1 Guts per turn', bad: 'Shots and dribbles -7%',
    mods: { halfRestore: { add: 0.3 }, gutsRegen: { add: 1 }, shoot: { mul: 0.93 }, dribble: { mul: 0.93 } } },
  stars:    { id: 'stars',    name: 'Trust the stars',  tag: 'skills',     good: 'Skills +15% power', bad: 'Skills cost 30% more Guts',
    mods: { skillPower: { mul: 1.15 }, skillCost: { mul: 1.3 } } },
  on_sight: { id: 'on_sight', name: 'Shoot on sight',   tag: 'long shots', good: 'Shots from range at full power', bad: 'Keeper -10%',
    mods: { longRange: { flag: true }, gk: { mul: 0.9 } } },
  watch:    { id: 'watch',    name: 'Watch their eyes', tag: 'reading',    good: 'Tells are right 25% more often', bad: 'Shots -8%',
    mods: { tell: { add: 0.25 }, shoot: { mul: 0.92 } } },
  new_script: { id: 'new_script', name: 'Change the script', tag: 'unreadable', good: 'They cannot learn your habits', bad: 'Passes -8%',
    mods: { unread: { flag: true }, pass: { mul: 0.92 } } },
  gamble:   { id: 'gamble',   name: 'Nothing to lose',  tag: 'gamble',     when: 'behind', good: 'Shots and dribbles +22%', bad: 'Keeper and defending -15%',
    mods: { shoot: { mul: 1.22 }, dribble: { mul: 1.22 }, gk: { mul: 0.85 }, def: { mul: 0.85 } } },
};
export const TALK_LIST = Object.values(TALKS);
