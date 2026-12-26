// Curses: permanent drawbacks picked up at the Black Market. A Training node can lift one.
export const CURSES = {
  heavy_legs:   { id: 'heavy_legs',   name: 'Heavy Legs',    desc: 'Dribbling -12%.',         mods: { dribble: { mul: 0.88 } } },
  butterfingers:{ id: 'butterfingers', name: 'Butterfingers', desc: 'Goalkeeper power -10%.',  mods: { gk: { mul: 0.9 } } },
  cold_feet:    { id: 'cold_feet',    name: 'Cold Feet',     desc: 'Shot power -8%.',         mods: { shoot: { mul: 0.92 } } },
  short_breath: { id: 'short_breath', name: 'Short Breath',  desc: 'Max Guts -12%.',          mods: { gutsMax: { mul: 0.88 } } },
  tax_man:      { id: 'tax_man',      name: 'The Tax Man',   desc: 'Match winnings -25%.',    mods: { coinsMul: { mul: 0.75 } } },
  bad_press:    { id: 'bad_press',    name: 'Bad Press',     desc: 'Everything on sale costs 20% more.', mods: { priceMul: { mul: 1.2 } } },
};
export const CURSE_LIST = Object.values(CURSES);
