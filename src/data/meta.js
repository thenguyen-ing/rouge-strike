// Meta-progression shop, paid with Fame (earned at the end of every run).
// UNLOCKS: content that stays out of every pool until bought. `grants` are ids of players, skills,
// relics, perks or coaches. Anything not listed in any `grants` is always available.
export const UNLOCKS = [
  { id: 'u_gk3',     name: 'ILYA VOSS',        desc: 'Epic goalkeeper joins the pool.',        cost: 60, grants: ['gk3'] },
  { id: 'u_df4',     name: 'NOX VALEN',        desc: 'Epic defender joins the pool.',          cost: 60, grants: ['df4'] },
  { id: 'u_mf5',     name: 'HANA BROOKS',      desc: 'Epic playmaker joins the pool.',         cost: 60, grants: ['mf5'] },
  { id: 'u_fw5',     name: 'KAI STORM',        desc: 'Epic striker joins the pool.',           cost: 60, grants: ['fw5'] },
  { id: 'u_legends_a', name: 'LIVING LEGENDS',  desc: 'Haakon Storli (GK) and Joao Ventania (MF) join the pool.', cost: 80, grants: ['gk10', 'mf16'] },
  { id: 'u_legends_b', name: 'GOLDEN GENERATION', desc: 'Tran Quoc Bao (DF) and Thiago Relampo (FW) join the pool.', cost: 80, grants: ['df15', 'fw15'] },
  { id: 'u_shots',   name: 'HEAVY SHOTS',      desc: 'Power Volley, Long Shot.',               cost: 50, grants: ['power_volley', 'long_shot'] },
  { id: 'u_flair',   name: 'FLAIR PACK',       desc: 'Rainbow Flick, Through Pass.',           cost: 50, grants: ['rainbow_flick', 'through_pass'] },
  { id: 'u_relics_a', name: 'PRO RELICS',      desc: 'Golden Gloves, Energy Drink, Clipboard.', cost: 50, grants: ['golden_gloves', 'energy_drink', 'clipboard'] },
  { id: 'u_relics_b', name: 'ODD RELICS',      desc: 'Scouting Report, Glass Ball, Half-Time Orange.', cost: 50, grants: ['scout_report', 'glass_ball', 'sports_drink'] },
  { id: 'u_coach',   name: 'ELITE COACHES',    desc: 'The Tactician, Mind Reader.',            cost: 40, grants: ['tactician', 'mind'] },
  { id: 'u_perks',   name: 'EXTRA PERKS',      desc: 'All-In, Skill Master, Tiki-Taka.',       cost: 40, grants: ['all_in', 'skill_master', 'tiki_taka'] },
];

// effect keys are summed per level into the run's `meta` object (see engine/meta.js)
export const UPGRADES = [
  { id: 'up_coins',  name: 'SPONSOR',         desc: '+10 starting coins per level.',        max: 3, costs: [30, 50, 80],  effect: { coinsBonus: 10 } },
  { id: 'up_reroll', name: 'SHOP CONTACTS',   desc: 'Rerolls cost 3 less per level.',       max: 3, costs: [30, 50, 80],  effect: { rerollDiscount: 3 } },
  { id: 'up_scout',  name: 'SCOUT NETWORK',   desc: '+3 edition chance per level.',         max: 3, costs: [40, 70, 110], effect: { editionBonus: 3 } },
  { id: 'up_epic',   name: 'TALENT SCOUTS',   desc: 'Epics turn up 15% more often per level (an 11% chance becomes 13%).', max: 3, costs: [40, 70, 110], effect: { epicOdds: 0.15 } },
  { id: 'up_legend', name: 'STAR AGENTS',     desc: 'Legendaries turn up 20% more often per level (a 5% chance becomes 6%), but never in stage 1.', max: 3, costs: [60, 100, 150], effect: { legendOdds: 0.2 } },
  { id: 'up_bench',  name: 'EXTRA BENCH SEAT', desc: 'Start with a third bench seat.',           max: 1, costs: [80],          effect: { benchBonus: 1 } },
  { id: 'up_tell',   name: 'ANALYST',         desc: 'Enemy tells +10% accurate per level.', max: 2, costs: [40, 80],      effect: { tellBonus: 0.1 } },
];

export const LOCKED_IDS = new Set(UNLOCKS.flatMap((u) => u.grants));
