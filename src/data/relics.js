// mods: { key: { mul | add | flag } }. Keys read by the engine:
// shoot pass dribble def gk skillPower skillCost gutsMax gutsRegen halfRestore rebound coinsMul revealTell tell priceMul
// Rule changers (read in match.js / run.js): hotStreak longRange lastGasp freeDribble freeRun passChain stopGuts underdog
// freeSkill hatTrick commonBoost pensHead goalCoins interest cursePower. `tag` counts towards synergies (tags.js).
export const RELICS = {
  lucky_boots:   { id: 'lucky_boots',   tag: 'swift', name: 'Lucky Boots',     price: 55, desc: 'Shot power +10%.',                 mods: { shoot: { mul: 1.1 } } },
  magic_whistle: { id: 'magic_whistle', tag: 'maestro', name: 'Magic Whistle',   price: 50, desc: 'Everyone regains +1 Guts per turn.', mods: { gutsRegen: { add: 1 } } },
  shin_guards:   { id: 'shin_guards',   tag: 'guardian', name: 'Iron Shin Guards', price: 55, desc: 'Defending power +12%.',            mods: { def: { mul: 1.12 } } },
  armband:       { id: 'armband',       tag: 'maestro', name: 'Playmaker Armband', price: 50, desc: 'Pass power +12%.',               mods: { pass: { mul: 1.12 } } },
  golden_gloves: { id: 'golden_gloves', tag: 'guardian', name: 'Golden Gloves',   price: 55, desc: 'Goalkeeper power +15%.',           mods: { gk: { mul: 1.15 } } },
  scout_report:  { id: 'scout_report',  name: 'Scouting Report', price: 45, desc: 'Always read the opponent tell correctly.', mods: { revealTell: { flag: true } } },
  energy_drink:  { id: 'energy_drink',  tag: 'power', name: 'Energy Drink',    price: 50, desc: 'Max Guts +15%.',                   mods: { gutsMax: { mul: 1.15 } } },
  clipboard:     { id: 'clipboard',     tag: 'flair', name: "Coach's Clipboard", price: 50, desc: 'Skills cost 20% less Guts.',     mods: { skillCost: { mul: 0.8 } } },
  piggy_bank:    { id: 'piggy_bank',    name: 'Piggy Bank',      price: 45, desc: 'Match winnings +25%.',             mods: { coinsMul: { mul: 1.25 } } },
  glass_ball:    { id: 'glass_ball',    tag: 'power', name: 'Glass Ball',      price: 40, desc: 'Shots +20%, but defending -8%.',   mods: { shoot: { mul: 1.2 }, def: { mul: 0.92 } } },
  dribble_gel:   { id: 'dribble_gel',   tag: 'swift', name: 'Sticky Gel',      price: 50, desc: 'Dribble power +12%.',              mods: { dribble: { mul: 1.12 } } },
  sports_drink:  { id: 'sports_drink',  name: 'Half-Time Orange', price: 45, desc: 'Recover +20% extra Guts at half-time.', mods: { halfRestore: { add: 0.2 } } },
  // ---- rule changers: these alter how a match plays instead of adding a flat % ----
  hot_streak:    { id: 'hot_streak',    tag: 'power',    name: 'Hot Streak',      price: 60, desc: 'After you score, the whole team gets +20% power for 3 turns.', mods: { hotStreak: { flag: true } } },
  sniper_scope:  { id: 'sniper_scope',  tag: 'power',    name: 'Sniper Scope',    price: 65, desc: 'Shots from the attacking third have full power (normally 70%).', mods: { longRange: { flag: true } } },
  last_gasp:     { id: 'last_gasp',     tag: 'power',    name: 'Last Gasp',       price: 55, desc: 'Players at 30% Guts or less are not tired: they get +25% power instead.', mods: { lastGasp: { flag: true } } },
  ghost_boots:   { id: 'ghost_boots',   tag: 'swift',    name: 'Ghost Boots',     price: 60, desc: 'Your first dribble of each half always succeeds.', mods: { freeDribble: { flag: true } } },
  metronome:     { id: 'metronome',     tag: 'maestro',  name: 'Metronome',       price: 60, desc: 'Each completed pass in a row adds +8% to your next dribble or shot (max +40%).', mods: { passChain: { add: 0.08 } } },
  second_wind:   { id: 'second_wind',   tag: 'guardian', name: 'Second Wind',     price: 50, desc: 'A player who wins the ball back recovers 12 Guts.', mods: { stopGuts: { add: 12 } } },
  twelfth_man:   { id: 'twelfth_man',   tag: 'guardian', name: 'Twelfth Man',     price: 55, desc: 'While you are losing, the whole team gets +15% power.', mods: { underdog: { flag: true } } },
  wild_card:     { id: 'wild_card',     tag: 'flair',    name: 'Wild Card',       price: 55, desc: 'Your first attack skill of each half costs no Guts.', mods: { freeSkill: { flag: true } } },
  hat_trick:     { id: 'hat_trick',     tag: 'flair',    name: 'Hat-Trick Hat',   price: 60, desc: 'Your 3rd goal of a match counts double.', mods: { hatTrick: { flag: true } } },
  street_team:   { id: 'street_team',   name: 'Street Team',     price: 60, desc: 'COMMON players get +0.5 to all their stats in matches.', mods: { commonBoost: { add: 0.5 } } },
  lucky_coin:    { id: 'lucky_coin',    name: 'Two-Headed Coin', price: 45, desc: 'You start every penalty shoot-out 1-0 up.', mods: { pensHead: { add: 1 } } },
  goal_clause:   { id: 'goal_clause',   name: 'Goal Clause',     price: 45, desc: 'Every goal you score pays 10 extra coins.', mods: { goalCoins: { add: 10 } } },
  compound_bank: { id: 'compound_bank', name: 'Club Bank',       price: 45, desc: 'After each win, earn 15% interest on your coins (max 30).', mods: { interest: { add: 0.15 } } },
  // Black Market only
  cursed_idol:   { id: 'cursed_idol',   market: true, name: 'Cursed Idol',     price: 60, desc: 'Each curse you carry gives +6% to shots, passes, dribbles, defending and goalkeeping.', mods: { cursePower: { add: 0.06 } } },
};
export const RELIC_LIST = Object.values(RELICS);
