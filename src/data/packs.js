// Packs of players: five kinds are sold, one more is won from a boss. The shop has PACK_SLOTS places for them: which kinds stand there is
// rolled with every new stock, never the same twice, and `weight` says how likely (user's wish: the better what is inside, the rarer;
// tests/packs.test.js compares it with the worth of the players).
// slots: players inside. keep: how many of them may sign; nobody has to. odds: weight of common, rare, epic, legendary
// (engine/packs.js: no legendaries in stage 1, and the Club upgrades count). sure: one card is at least this rare.
// tone: light, colour and dark of the foil. A pack that could be kept whole would be worth more than it costs: every player
// sells for half his value.
export const PACKS = {
  academy: { id: 'academy', name: 'Academy', price: 35, weight: 34, slots: 2, keep: 1, odds: [62, 36, 2, 0], tone: ['#f0b48a', '#a85f34', '#5a2c18'], desc: 'Young players who cost little.' },
  scout: { id: 'scout', name: 'Scout', price: 55, weight: 25, slots: 3, keep: 1, odds: [24, 62, 13, 1], tone: ['#e6eefc', '#8296bd', '#3b4a70'], desc: 'What a scout brings home from a trip.' },
  line: { id: 'line', name: 'Position', price: 60, weight: 20, slots: 3, keep: 1, odds: [18, 64, 17, 1], tone: ['#9fe9d8', '#1f9a86', '#0c463f'], desc: 'All play the same position.' },
  nation: { id: 'nation', name: 'Nation', price: 70, weight: 14, slots: 3, keep: 1, odds: [12, 62, 24, 2], tone: ['#ffd9c4', '#d8485a', '#54101e'], desc: 'All play for the same country.' },
  star: { id: 'star', name: 'Star', price: 150, weight: 7, slots: 5, keep: 2, odds: [0, 74, 23, 3], sure: 3, tone: ['#fff0b0', '#e6a01e', '#7d4708'], desc: 'At least one epic player inside. It seldom turns up.' },
  // for a beaten boss, never sold
  boss: { id: 'boss', name: 'Boss', slots: 5, keep: 2, odds: [0, 64, 31, 5], sure: 3, tone: ['#ffe08a', '#6d2cae', '#180830'], desc: 'For beating a boss. At least one epic player inside.' },
};
export const SHOP_PACKS = ['academy', 'scout', 'line', 'nation', 'star'], PACK_SLOTS = 3;
export const TIER_WEIGHT = { A: 2, B: 3, C: 4 }; // how often the country of a nation pack is one of this strength (NATIONS[..].tier)
export const POS_WORD = { GK: 'Goalkeeper', DF: 'Defender', MF: 'Midfielder', FW: 'Forward' };

export const DIRECT = 1.25; // a player you choose yourself costs a quarter more than his value
export const PERK_PRICE = 90;
