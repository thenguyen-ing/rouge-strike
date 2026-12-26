// Formations (a keeper + 4 to 7 outfield players), player tendencies and what each role does on the pitch.
// Slots are ordered from the back to the front. p = attack progress 0..100, y = 0..32 across the pitch.
const s = (role, p, y) => ({ role, p, y });
const GK = s('GK', 4, 16);

export const FORMATIONS = {
  '1-2-1': { id: '1-2-1', name: 'Diamond', desc: 'Balanced. Width in midfield.', slots: [GK, s('DF', 22, 16), s('MF', 40, 7), s('MF', 40, 25), s('FW', 62, 16)] },
  '2-1-1': { id: '2-1-1', name: 'Anchor', desc: 'Two at the back, one runner.', slots: [GK, s('DF', 22, 8), s('DF', 22, 24), s('MF', 42, 16), s('FW', 62, 16)] },
  '1-1-2': { id: '1-1-2', name: 'Twin Strike', desc: 'Two strikers, thin defence.', slots: [GK, s('DF', 22, 16), s('MF', 40, 16), s('FW', 61, 8), s('FW', 61, 24)] },
  '2-0-2': { id: '2-0-2', name: 'Box', desc: 'No midfield. Go direct.', slots: [GK, s('DF', 24, 8), s('DF', 24, 24), s('FW', 58, 8), s('FW', 58, 24)] },
  '1-3-0': { id: '1-3-0', name: 'False Nine', desc: 'Three midfielders keep the ball.', slots: [GK, s('DF', 22, 16), s('MF', 40, 6), s('MF', 40, 26), s('MF', 52, 16)] },
  '3-0-1': { id: '3-0-1', name: 'The Bus', desc: 'Three defenders, one outlet.', slots: [GK, s('DF', 24, 5), s('DF', 22, 16), s('DF', 24, 27), s('FW', 60, 16)] },

  // 6 players
  '2-2-1': { id: '2-2-1', name: 'House', desc: 'Balanced. Two solid pairs.', slots: [GK, s('DF', 22, 8), s('DF', 22, 24), s('MF', 41, 7), s('MF', 41, 25), s('FW', 62, 16)] },
  '2-1-2': { id: '2-1-2', name: 'Hourglass', desc: 'Two strikers, one man links.', slots: [GK, s('DF', 22, 8), s('DF', 22, 24), s('MF', 41, 16), s('FW', 61, 8), s('FW', 61, 24)] },
  '1-3-1': { id: '1-3-1', name: 'Cross', desc: 'Rules the midfield, thin defence.', slots: [GK, s('DF', 21, 16), s('MF', 41, 5), s('MF', 38, 16), s('MF', 41, 27), s('FW', 62, 16)] },
  '3-1-1': { id: '3-1-1', name: 'Shield', desc: 'Three at the back, quick breaks.', slots: [GK, s('DF', 23, 5), s('DF', 21, 16), s('DF', 23, 27), s('MF', 42, 16), s('FW', 62, 16)] },

  // 7 players
  '2-3-1': { id: '2-3-1', name: 'Arrow', desc: 'Balanced. Three in midfield.', slots: [GK, s('DF', 22, 8), s('DF', 22, 24), s('MF', 42, 5), s('MF', 39, 16), s('MF', 42, 27), s('FW', 62, 16)] },
  '3-2-1': { id: '3-2-1', name: 'Pyramid', desc: 'Hard to break down.', slots: [GK, s('DF', 23, 5), s('DF', 21, 16), s('DF', 23, 27), s('MF', 41, 9), s('MF', 41, 23), s('FW', 62, 16)] },
  '2-2-2': { id: '2-2-2', name: 'Three Pairs', desc: 'Two in every line.', slots: [GK, s('DF', 22, 9), s('DF', 22, 23), s('MF', 41, 6), s('MF', 41, 26), s('FW', 61, 10), s('FW', 61, 22)] },
  '2-1-3': { id: '2-1-3', name: 'Trident', desc: 'Three strikers. All out attack.', slots: [GK, s('DF', 22, 8), s('DF', 22, 24), s('MF', 40, 16), s('FW', 60, 5), s('FW', 62, 16), s('FW', 60, 27)] },

  // 8 players
  '3-3-1': { id: '3-3-1', name: 'Tower', desc: 'Balanced. Strong in every line.', slots: [GK, s('DF', 23, 5), s('DF', 21, 16), s('DF', 23, 27), s('MF', 42, 5), s('MF', 39, 16), s('MF', 42, 27), s('FW', 62, 16)] },
  '3-2-2': { id: '3-2-2', name: 'Anvil', desc: 'Solid behind two strikers.', slots: [GK, s('DF', 23, 5), s('DF', 21, 16), s('DF', 23, 27), s('MF', 41, 9), s('MF', 41, 23), s('FW', 61, 8), s('FW', 61, 24)] },
  '2-4-1': { id: '2-4-1', name: 'Carousel', desc: 'Four midfielders keep the ball.', slots: [GK, s('DF', 22, 9), s('DF', 22, 23), s('MF', 43, 3), s('MF', 39, 11), s('MF', 39, 21), s('MF', 43, 29), s('FW', 62, 16)] },
  '2-3-2': { id: '2-3-2', name: 'Wave', desc: 'Everybody goes forward.', slots: [GK, s('DF', 22, 9), s('DF', 22, 23), s('MF', 42, 5), s('MF', 39, 16), s('MF', 42, 27), s('FW', 61, 10), s('FW', 61, 22)] },
};
export const FORMATION_LIST = Object.values(FORMATIONS);
export const DEFAULT_FORMATION = '1-2-1';
export const slotsOf = (id) => (FORMATIONS[id] || FORMATIONS[DEFAULT_FORMATION]).slots;
export const sizeOf = (id) => slotsOf(id).length; // players on the pitch, keeper included
export const MIN_SIZE = 5;
export const MAX_SIZE = 8;

// A formation has an edition like a player has. `flex`: nobody loses stats out of position.
export const FORMATION_PRICE = { 5: 30, 6: 40, 7: 55, 8: 70 }; // times the price factor of the edition
const team = (mul) => Object.fromEntries(['shoot', 'pass', 'dribble', 'def', 'gk'].map((k) => [k, { mul }]));
export const FORMATION_EDITIONS = {
  base: { mods: {}, flex: false, desc: '' },
  foil: { mods: team(1.03), flex: false, short: '+3% power', desc: 'Whole team +3% power.' },
  holo: { mods: team(1.03), flex: true, short: '+3% power, play anywhere', desc: 'Whole team +3% power. No loss out of position.' },
  poly: { mods: { ...team(1.06), gutsRegen: { add: 1 } }, flex: true, short: '+6% power, +1 Guts, play anywhere', desc: 'Whole team +6% power, +1 Guts per turn. No loss out of position.' },
};

// atk / def: how far (units) the player moves up (+) or back (-) when the team has / does not have the ball.
// press: how keen he is to leave his spot and hunt the carrier (lower = keener).
export const TENDENCIES = {
  balanced: { id: 'balanced', name: 'Balanced', color: '#c8d0f0', atk: 0, def: 0, press: 1, desc: 'Plays his position.' },
  attack: { id: 'attack', name: 'Attack', color: '#ff7a5a', atk: 14, def: 9, press: 1.25, desc: 'Pushes up and stays high.' },
  defend: { id: 'defend', name: 'Defend', color: '#6ad0ff', atk: -11, def: -8, press: 1.1, desc: 'Drops back and stays behind the ball.' },
  counter: { id: 'counter', name: 'Counter', color: '#ffd24a', atk: 14, def: -12, press: 1, desc: 'Drops when you lose the ball, sprints up when you win it.' },
  press: { id: 'press', name: 'Press', color: '#d28aff', atk: 2, def: 5, press: 0.6, desc: 'Hunts the ball carrier all over the pitch.' },
};
export const TENDENCY_LIST = Object.values(TENDENCIES);
export const tendencyOf = (p) => TENDENCIES[p?.tendency] || TENDENCIES.balanced;

// How each role moves. follow*: share of the ball's movement it copies; push/drop: fixed shift with / without the ball.
export const ROLES = {
  DF: { followAtk: 0.35, followDef: 0.5, push: 3, drop: -4, max: 66 },
  MF: { followAtk: 0.48, followDef: 0.55, push: 7, drop: -3, max: 86 },
  FW: { followAtk: 0.48, followDef: 0.38, push: 11, drop: 2, max: 92 },
};

const LINE = { DF: 0, MF: 1, FW: 2 };
// Stat multiplier for playing `pos` in a `role` slot.
export function fitOf(pos, role, flex = false) {
  if (pos === role) return 1;
  if (pos === 'GK' || role === 'GK') return 0.8;
  if (flex) return 1;
  return Math.abs(LINE[pos] - LINE[role]) === 1 ? 0.95 : 0.88;
}

const RATE = {
  GK: { cat: 0.4, pun: 0.3, spd: 0.08, pow: 0.07, tec: 0.15 },
  DF: { tac: 0.25, blk: 0.22, int: 0.22, spd: 0.12, pow: 0.09, tec: 0.05, pas: 0.05 },
  MF: { pas: 0.3, dri: 0.25, tac: 0.07, int: 0.08, sho: 0.08, spd: 0.08, tec: 0.14 },
  FW: { sho: 0.45, dri: 0.2, pow: 0.15, spd: 0.12, tec: 0.08 },
};
// Overall rating (0-99) of a player in a role, misfit included.
export function ovr(p, role = p.pos, flex = false) {
  const st = p.base || p.stats;
  const v = Object.entries(RATE[role]).reduce((n, [k, w]) => n + (st[k] ?? 0) * w, 0) * fitOf(p.pos, role, flex);
  return Math.min(99, Math.round(45 + 3 * v));
}

// ---- opponents ----
const BOSS_TACTICS = {
  gkWall: ['2-1-1', { DF: 'defend' }],
  dribbleWall: ['3-1-1', { DF: 'defend', FW: 'counter' }],
  relentless: ['2-3-1', { MF: 'press', FW: 'press' }],
  snipers: ['2-2-2', { FW: 'attack' }],
  phantom: ['3-3-1', { MF: 'counter', FW: 'counter' }],
};
const STYLES = {
  5: [
    ['1-2-1', {}], ['2-1-1', { FW: 'counter' }], ['1-1-2', { FW: 'attack' }],
    ['1-2-1', { MF: 'press' }], ['2-0-2', { FW: 'counter' }], ['1-3-0', { MF: 'attack' }], ['3-0-1', { DF: 'defend' }],
  ],
  6: [['2-2-1', {}], ['2-2-1', { MF: 'press' }], ['2-1-2', { FW: 'attack' }], ['1-3-1', { MF: 'attack' }], ['3-1-1', { FW: 'counter' }]],
  7: [['2-3-1', {}], ['2-3-1', { MF: 'press' }], ['3-2-1', { DF: 'defend' }], ['2-2-2', { FW: 'counter' }], ['2-1-3', { FW: 'attack' }]],
  8: [['3-3-1', {}], ['3-3-1', { MF: 'press' }], ['3-2-2', { FW: 'counter' }], ['2-4-1', { MF: 'attack' }], ['2-3-2', { FW: 'attack' }]],
};
// Opponents bring more players as the run goes on: [round 1, 2, 3, boss] of each stage.
const OPP_SIZE = [[5, 5, 5, 5], [5, 6, 6, 6], [6, 6, 7, 7], [7, 7, 7, 7], [7, 8, 8, 8]];
export const oppSize = (stageIdx, floor, isBoss) => OPP_SIZE[stageIdx][isBoss ? 3 : floor < 2 ? 0 : floor < 4 ? 1 : 2];
// Opponent stats are scaled so that every formation is about equally hard to beat (tools/live_sim.js, sim.js).
export const POWER = {
  '1-2-1': 1, '2-1-1': 0.96, '1-1-2': 0.91, '2-0-2': 0.98, '1-3-0': 1.12, '3-0-1': 1,
  '2-2-1': 1, '2-1-2': 0.9, '1-3-1': 1, '3-1-1': 0.99,
  '2-3-1': 1, '3-2-1': 1.01, '2-2-2': 0.94, '2-1-3': 0.87,
  '3-3-1': 1, '3-2-2': 0.93, '2-4-1': 1.04, '2-3-2': 0.9,
};
// Tactics of an opponent: { formation, tendency: {role: id} }. The first floor of the run is always plain.
export function opponentTactics(rng, { bossMod = null, plain = false, size = MIN_SIZE } = {}) {
  const [formation, tendency] = bossMod ? BOSS_TACTICS[bossMod] : plain ? STYLES[size][0] : rng.pick(STYLES[size]);
  return { formation, tendency, power: POWER[formation] };
}
