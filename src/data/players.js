// Original (fictional) players. guts = stamina pool used by skills.
//
// Commons and rares are archetypes: `style`, stats, skills and tags are fixed, but nationality and name are
// rolled once per run (engine/roster.js). Epics and legendaries are stars: always the same name and nation.
// The other players of the national squads, 20 per country, come from squads.js: fixed people of every rarity.
// Every one of these stars has a signature skill that nobody else can learn (skills.js, `signature: true`), and more of them
// to roll and learn (`owner`).
import { SKILLS, OWNED } from './skills.js';
import { nationalSquads } from './squads.js';
import { AGGRESSION } from './discipline.js';
import { FIELD_STATS, KEEPER_STATS } from './stats.js';

const RARITIES = {
  1: { name: 'COMMON',    price: 30,  color: '#c8c8d8', bg: '#202844' },
  2: { name: 'RARE',      price: 60,  color: '#58b8ff', bg: '#1a3560' },
  3: { name: 'EPIC',      price: 110, color: '#c98aff', bg: '#3c1f66' },
  4: { name: 'LEGENDARY', price: 180, color: '#ffc84a', bg: '#6a4a10' },
};
const per = (k) => Object.fromEntries(Object.entries(RARITIES).map(([id, r]) => [id, r[k]]));
export const RARITY_NAME = per('name');
export const RARITY_PRICE = per('price');
export const RARITY_COLOR = per('color');
export const RARITY_BG = per('bg');
export const COMMON = 1, RARE = 2, EPIC = 3, LEGENDARY = 4;

// Chance of each rarity when a player is offered; better players show up later in the run. `meta`: the Club upgrades, which
// make epics and legendaries a share more likely (epicOdds, legendOdds), each on its own.
const LEGENDARY_WEIGHT = [0, 0.5, 1.5, 3, 4]; // by stage: none in the first, where one of them wins every match
export const rarityWeights = (stageIdx = 0, meta = null) => ({
  1: Math.max(6, 22 - 5 * stageIdx), 2: 55, 3: (6 + 3 * stageIdx) * (1 + (meta?.epicOdds ?? 0)),
  4: (LEGENDARY_WEIGHT[stageIdx] ?? LEGENDARY_WEIGHT.at(-1)) * (1 + (meta?.legendOdds ?? 0)),
});

// An entry: id, style, rarity, stats, guts, tags, skills, [name, nation] for the stars, box.
// stats: outfield [dri sho pas  tac blk int  spd pow tec], keepers [cat pun  spd pow tec] (data/stats.js)
// box: { high, low } = special with high / low balls in the penalty box (0.2 = +20%)
const P = (id, style, rarity, stats, guts, tags, skills = [], star = null, box = null) => {
  const pos = id.slice(0, 2).toUpperCase(), keys = pos === 'GK' ? KEEPER_STATS : FIELD_STATS;
  return {
    id, name: star?.[0] ?? style, nation: star?.[1] ?? null, style, pos, rarity,
    stats: Object.fromEntries(keys.map((k, i) => [k, stats.flat()[i]])),
    guts, skills, tags, box,
  };
};

const FIRST = [
  // ---- goalkeepers ----
  P('gk1',  'Shot Stopper',    1, [[10, 7.5], [8, 7, 8]], 65, ['guardian']),
  P('gk4',  'Sweeper Keeper',  1, [[8.5, 9], [9.5, 7, 8]], 68, ['swift']),
  P('gk5',  'Penalty Box Boss', 1, [[8, 10.5], [6, 10, 7]], 60, ['power'], [], null, { high: 0.15 }),
  P('gk2',  'Big Frame',       2, [[11.5, 12], [8, 12, 9]], 78, ['guardian', 'power']),
  P('gk6',  'Reflex Keeper',   2, [[12, 9.5], [12, 7, 9]], 80, ['guardian', 'swift'], ['quick_hands'], null, { low: 0.15 }),
  P('gk7',  'Playmaking Keeper', 2, [[11, 9.5], [9, 8, 13]], 82, ['maestro', 'flair']),
  P('gk12', 'Flying Fist',     2, [[9, 13], [10, 12, 8.5]], 80, ['power', 'swift'], ['flying_punch'], null, { high: 0.15 }),
  P('gk3',  'Wall of Ice',     3, [[15.5, 13], [10, 13, 12]], 92, ['guardian', 'flair'], ['absolute_zero', 'quick_hands'], ['Ilya Voss', 'GER']),
  P('gk8',  'Acrobat',         3, [[14.5, 12.5], [14, 9, 12]], 98, ['swift', 'flair'], ['sky_somersault', 'quick_hands'], ['Lamine Diarro', 'SEN']),
  P('gk9',  'Launcher',        3, [[14, 13.5], [9, 12, 16]], 90, ['maestro', 'guardian'], ['vacuum_grip', 'flying_punch'], ['Unai Lasarte', 'ESP']),
  P('gk10', 'The Titan',       4, [[17, 18], [11, 18, 13]], 110, ['guardian', 'power'], ['titan_hands'], ['Haakon Storli', 'NOR'], { high: 0.15 }),
  P('gk11', 'The Cat',         4, [[18, 14], [17, 11, 15]], 112, ['guardian', 'swift'], ['cat_reflex'], ['Shun Amagawa', 'JPN'], { low: 0.15 }),

  // ---- defenders ----
  P('df1',  'Centre Back',     1, [[4, 3.5, 5.5], [8.5, 10, 8.5], [6.5, 9, 7]], 68, ['guardian'], [], null, { high: 0.1 }),
  P('df5',  'Full Back',       1, [[6, 3.5, 6.5], [9, 6.5, 8], [10, 6, 7]], 72, ['swift']),
  P('df6',  'Ball Player',     1, [[5.5, 3.5, 8.5], [7.5, 7.5, 9.5], [6.5, 6, 9.5]], 66, ['maestro']),
  P('df7',  'Enforcer',        1, [[4, 5.5, 5], [10, 10, 7], [7, 10, 5]], 70, ['power']),
  P('df8',  'Street Defender', 1, [[6.5, 4, 5.5], [10, 7.5, 8], [8.5, 7, 7]], 66, ['flair'], ['shoulder_charge']),
  P('df2',  'Fast Stopper',    2, [[5.5, 4, 7], [13, 11, 11], [12, 9, 8]], 80, ['guardian', 'swift']),
  P('df3',  'Interceptor',     2, [[6, 4, 9.5], [9.5, 9.5, 13.5], [8, 7, 12]], 78, ['guardian', 'maestro'], ['sixth_sense']),
  P('df9',  'Wing Back',       2, [[9.5, 5.5, 8.5], [10.5, 8, 9.5], [13, 7, 9]], 84, ['swift', 'flair'], ['body_feint']),
  P('df10', 'Tough Tackler',   2, [[4.5, 5.5, 6.5], [13.5, 12, 9], [9, 12, 7]], 82, ['guardian', 'power'], ['shoulder_charge']),
  P('df11', 'Set Piece Tower', 2, [[4, 9.5, 7], [9.5, 13, 10], [6, 13, 9]], 78, ['power', 'maestro'], ['diving_header'], null, { high: 0.25 }),
  P('df16', 'Sky Marshal',     2, [[4.5, 5, 6.5], [10, 13, 10.5], [8, 12, 8]], 80, ['guardian', 'swift'], ['sky_guard'], null, { high: 0.25 }),
  P('df4',  'Destroyer',       3, [[6.5, 6, 8], [16, 16, 12.5], [11, 15, 9]], 95, ['guardian', 'power'], ['wrecking_ball', 'iron_wall'], ['Nox Valen', 'NOR'], { low: 0.15 }),
  P('df12', 'Libero',          3, [[9.5, 7.5, 13.5], [12, 12.5, 16], [10, 10, 15]], 96, ['maestro', 'guardian'], ['checkmate', 'shoulder_charge'], ['Fabio Serrani', 'ITA']),
  P('df13', 'Flying Full Back', 3, [[11.5, 6.5, 10.5], [14.5, 10.5, 12.5], [16, 9, 11]], 100, ['swift', 'flair'], ['touchline_jet', 'slide_tackle'], ['Emeka Oduwole', 'NGA']),
  P('df14', 'The Fortress',    4, [[7.5, 8, 10], [16.5, 19.5, 17], [10, 18, 13]], 112, ['guardian', 'power'], ['great_wall'], ['Konrad Eisler', 'GER'], { high: 0.2 }),
  P('df15', 'The Shadow',      4, [[10.5, 7.5, 13.5], [18, 14, 17.5], [16, 11, 15]], 114, ['guardian', 'swift'], ['clean_sweep'], ['Tran Quoc Bao', 'VIE'], { low: 0.15 }),

  // ---- midfielders ----
  P('mf1',  'Passer',          1, [[7.5, 5, 9], [5, 4.5, 6], [7, 5.5, 9.5]], 68, ['maestro']),
  P('mf2',  'Runner',          1, [[7.5, 5.5, 7], [6.5, 5, 6], [10, 7, 7]], 70, ['swift']),
  P('mf6',  'Ball Winner',     1, [[5.5, 4.5, 7], [9, 7.5, 8], [8, 8, 7]], 74, ['guardian']),
  P('mf7',  'Long Ranger',     1, [[6, 8.5, 7.5], [5, 5.5, 5], [6.5, 9.5, 7.5]], 66, ['power']),
  P('mf8',  'Street Dribbler', 1, [[10.5, 6, 7], [4.5, 3.5, 4.5], [9.5, 5.5, 8]], 66, ['flair']),
  P('mf9',  'Wall Passer',     1, [[7.5, 5, 8.5], [5, 4.5, 5.5], [8.5, 5.5, 9]], 66, ['maestro'], ['one_two']),
  P('mf3',  'All-Rounder',     2, [[10, 8, 11], [8.5, 8, 8.5], [10, 9.5, 10]], 82, ['maestro', 'swift']),
  P('mf4',  'Visionary',       2, [[9, 7, 13], [6.5, 6, 8.5], [8.5, 7, 13]], 80, ['maestro', 'flair'], ['through_pass']),
  P('mf10', 'Box to Box',      2, [[8.5, 9, 9], [10.5, 9.5, 10], [12, 11, 8.5]], 92, ['swift', 'power'], [], null, { high: 0.1, low: 0.1 }),
  P('mf11', 'Anchor',          2, [[7, 5, 10.5], [11.5, 11.5, 13], [8, 10, 11]], 86, ['guardian', 'maestro'], ['lane_reader']),
  P('mf12', 'Trickster',       2, [[13, 7.5, 9.5], [5, 4.5, 5.5], [11.5, 6.5, 11]], 80, ['flair', 'swift'], ['body_feint']),
  P('mf17', 'Crossing Ace',    2, [[9.5, 6.5, 12], [6.5, 5, 7], [11.5, 7, 12]], 80, ['maestro', 'swift'], ['rising_cross']),
  P('mf5',  'Playmaker',       3, [[13.5, 10, 16], [9, 8.5, 11.5], [12, 9, 15.5]], 98, ['maestro', 'flair'], ['telepathy', 'through_pass'], ['Hana Brooks', 'USA']),
  P('mf13', 'Engine',          3, [[10.5, 9.5, 13], [15, 12.5, 14], [15, 13, 11]], 108, ['guardian', 'swift'], ['perpetual_motion', 'lane_reader'], ['Koen Verhaart', 'NED']),
  P('mf14', 'Cannon',          3, [[11, 15, 13], [8, 9, 8], [10, 16, 12]], 98, ['power', 'maestro'], ['howitzer', 'laser_pass'], ['Mateus Corvo', 'POR']),
  P('mf15', 'The Conductor',   4, [[14.5, 12, 19], [10, 9.5, 13], [13, 11, 18]], 114, ['maestro', 'flair'], ['eye_of_needle'], ['Lucien Moreaux', 'FRA']),
  P('mf16', 'The Dancer',      4, [[19, 13.5, 14], [8.5, 7, 8.5], [17, 10, 16]], 112, ['flair', 'swift'], ['whirlwind'], ['Joao Ventania', 'BRA'], { low: 0.15 }),

  // ---- forwards ----
  P('fw1',  'Target Man',      1, [[6, 9, 5.5], [3.5, 5, 2.5], [6.5, 10.5, 6]], 66, ['power'], [], null, { high: 0.2 }),
  P('fw2',  'Sprinter',        1, [[7, 9, 4], [3, 2.5, 3], [11, 8.5, 6]], 66, ['swift']),
  P('fw6',  'Winger',          1, [[9, 8.5, 6.5], [3, 2.5, 3.5], [11, 7, 8]], 66, ['flair']),
  P('fw7',  'False Nine',      1, [[8.5, 8.8, 8.5], [3, 3, 4], [8, 8, 9.5]], 68, ['maestro']),
  P('fw8',  'Pressing Forward', 1, [[5.5, 8.3, 5], [8, 5.5, 6.5], [9.5, 8, 6]], 74, ['guardian']),
  P('fw9',  'Poacher',         1, [[5.5, 10, 4], [2, 2, 2.5], [8, 9, 7]], 60, ['power'], [], null, { low: 0.2 }),
  P('fw3',  'Curler',          2, [[8.5, 12.5, 6.5], [4, 3.5, 4], [9, 9.5, 11]], 80, ['power', 'flair'], ['curve_shot']),
  P('fw4',  'Dribbler',        2, [[13, 10, 7], [4, 3.5, 4], [11.5, 8.5, 10]], 80, ['flair', 'swift'], ['step_over']),
  P('fw10', 'Speedster',       2, [[10, 11, 6], [3.5, 2.5, 3], [15.5, 9, 7]], 82, ['swift', 'power']),
  P('fw11', 'Second Striker',  2, [[10.5, 10.5, 11.5], [4, 3.5, 5], [10, 9.5, 11.5]], 82, ['maestro', 'flair']),
  P('fw12', 'Free Kick Ace',   2, [[8, 12, 9.5], [4, 4, 4], [8, 10.5, 12]], 78, ['maestro', 'power'], ['knuckle_shot']),
  P('fw17', 'Aerial Threat',   2, [[6.5, 11, 6], [4.5, 7, 3], [9, 12, 7]], 80, ['power', 'guardian'], ['diving_header'], null, { high: 0.3 }),
  P('fw18', 'Fox in the Box',  2, [[8.5, 11, 5.5], [3, 2.5, 4], [11, 9, 9.5]], 78, ['swift', 'flair'], ['sliding_finish'], null, { low: 0.3 }),
  P('fw5',  'Star Striker',    3, [[11.5, 16, 8], [5, 4.5, 5], [12, 15, 11]], 100, ['power', 'swift'], ['thunderstorm', 'step_over'], ['Kai Storm', 'NED']),
  P('fw13', 'Magician',        3, [[16, 13, 11.5], [4, 3.5, 4.5], [13.5, 9, 16]], 98, ['flair', 'maestro'], ['vanishing_act', 'curve_shot'], ['Nahuel Carranzo', 'ARG'], { low: 0.15 }),
  P('fw14', 'Battering Ram',   3, [[9, 15, 7], [9, 10.5, 7], [10, 18, 8]], 104, ['power', 'guardian'], ['battering_ram', 'power_volley'], ['Alfie Thornbury', 'ENG'], { high: 0.25 }),
  P('fw19', 'King of the Air', 3, [[10, 15, 9], [5, 9, 5], [11, 14, 12]], 100, ['power', 'flair'], ['falling_anvil', 'bicycle_kick'], ['Magnus Storhaug', 'NOR'], { high: 0.35 }),
  P('fw15', 'The Meteor',      4, [[13.5, 18, 10], [6, 6, 6], [14, 18, 12]], 116, ['power', 'swift'], ['meteor_strike'], ['Thiago Relampo', 'BRA'], { high: 0.2 }),
  P('fw16', 'The Phantom Foot', 4, [[17, 17, 13.5], [5, 4, 5.5], [15, 12, 17]], 112, ['flair', 'maestro'], ['phantom_curl'], ['Santiago Ibarrondo', 'MEX'], { low: 0.25 }),
];
// the archetypes and first stars above by id, with how rough they are
const BASE = Object.fromEntries(FIRST.map((p) => [p.id, { ...p, agg: AGGRESSION[p.id] }]));
const learned = (tpl) => tpl.skills.filter((id) => !SKILLS[id].signature);
export const PLAYERS = [...FIRST, ...nationalSquads(BASE, (id, base) => [OWNED[id][0], ...learned(base)])];

export const PLAYER_BY_ID = Object.fromEntries(PLAYERS.map((p) => [p.id, p]));

// All signature skills of a star, the one of his template first; none for commons and rares. The first stars have 2 (epic) or 4
// (legendary), those of the national squads 1 or 2.
const SIGNATURES = Object.fromEntries(PLAYERS.filter((p) => p.rarity >= 3).map((p) => [p.id, [...new Set([...p.skills.filter((id) => SKILLS[id].signature), ...(OWNED[p.id] ?? [])])]]));
export const signaturesOf = (id) => SIGNATURES[id] ?? [];
// the one he came with: `signature` on the instance (runs saved before there was a choice: that of the template)
export const bornWith = (p) => p.signature ?? signaturesOf(p.id)[0] ?? null;
// A star who is offered brings one of his signatures; null for everybody else.
export const rollSignature = (rng, tpl) => (signaturesOf(tpl.id).length ? rng.pick(signaturesOf(tpl.id)) : null);
export const withSignature = (tpl, sig) => (sig ? tpl.skills.map((id) => (id === signaturesOf(tpl.id)[0] ? sig : id)) : [...tpl.skills]);
