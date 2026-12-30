// How the newer skills play, as data: the choreographies in shot_anim.js and match_anim.js read these tables, so a
// new look is a line here and not a branch there. Pure, no drawing: the shapes named in `fx` are in skill_fx.js.
//
// Shots   trail: style of the ball trail    speed: flight time factor    bend(u, arc, len): off the straight line
//         h(u): height of the ball in px    air / flip / flat: how he strikes it    dust: scorches the grass
//         wind: effect round him before the kick    fly: effect that travels with the ball    clash: at every man it meets
//         start: ring of air at the kick    balls: how many false balls fly along
// Effects { type, kind?, r?, n? }: see drawSkillFx. `grow: true` = bigger the further it flies.
const arch = (top, base = 2) => (u) => base + Math.sin(u * Math.PI) * top;
const motes = (kind, r = 11, n = 5) => ({ type: 'motes', kind, r, n });

export const SHOT_LOOKS = {
  poke:      { trail: 'plain', speed: 0.72, h: () => 2 },
  dip:       { trail: 'ribbon', speed: 1.2, h: (u) => 2 + 24 * Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.74) * (1 - u ** 5) },
  sonic:     { trail: 'beam', speed: 0.5, h: () => 4, fly: { type: 'cone', r: 13 }, start: true },
  nova:      { trail: 'rings', speed: 0.9, h: arch(6, 3), wind: { type: 'sun', r: 30 }, fly: { type: 'sun', r: 13 }, start: true },
  bang:      { trail: 'fire', speed: 0.8, h: arch(5, 3), wind: { ...motes('spark', 34, 12), inward: true }, fly: { type: 'sun', r: 16 }, clash: { type: 'shock', r: 30 }, start: true, dust: true },
  depth:     { trail: 'dots', speed: 1.05, h: (u) => 1 + Math.abs(Math.sin(u * 9)) * 3, fly: motes('bubble', 8, 5), clash: { type: 'shock', r: 34 } },
  cards:     { trail: 'ribbon', speed: 1.15, h: arch(7), bend: (u, arc, len) => -arc * Math.min(5, len * 0.2), wind: motes('card', 17, 6), fly: motes('card', 11, 6), balls: 1 },
  crescendo: { trail: 'rings', speed: 1.1, h: arch(5, 3), wind: motes('note', 14, 4), fly: { ...motes('note', 9, 6), grow: true }, start: true },
  carnival:  { trail: 'rainbow', speed: 1, h: arch(8), bend: (u, arc) => arc * Math.sin(u * 12) * 1.6, wind: motes('feather', 18, 8), fly: motes('petal', 13, 8) },
  flare:     { trail: 'fire', speed: 0.75, h: (u) => 20 * (1 - u) ** 2 + 3, air: true, wind: { type: 'sun', r: 24 }, fly: { type: 'sun', r: 12 }, dust: true },
  train:     { trail: 'beam', speed: 0.95, h: () => 4, wind: motes('wisp', 16, 6), fly: { type: 'train', r: 14 }, clash: { type: 'shock', r: 24 }, dust: true },
  // headers and volleys
  glance:    { trail: 'plain', speed: 0.95, h: (u) => 13 - 10 * u, bend: (u, arc, len) => arc * Math.min(3.5, len * 0.16) },
  falcon:    { trail: 'ribbon', speed: 0.7, h: (u) => 26 * (1 - u) ** 1.5 + 3, air: true, wind: motes('feather', 16, 6), fly: { type: 'wings', r: 15 } },
  hammer:    { trail: 'bolt', speed: 0.62, h: (u) => 28 * (1 - u) + 2, air: true, high: true, wind: { type: 'lightning' }, clash: { type: 'cracks', r: 20 }, start: true },
  comet:     { trail: 'fire', speed: 0.65, h: (u) => 20 * (1 - u) + 3, high: true, wind: motes('star', 20, 6), fly: motes('snow', 11, 8), start: true },
  tapin:     { trail: 'plain', speed: 0.8, h: () => 1 },
  razor:     { trail: 'needle', speed: 0.65, h: () => 1, flat: true, fly: { type: 'blade', r: 13 } },
  polter:    { trail: 'dots', speed: 1.25, h: (u) => 3 + Math.sin(u * 15) * 2.5, bend: (u, arc) => arc * Math.sin(u * 14) * 2.4, wind: motes('wisp', 14, 5), fly: motes('wisp', 9, 4), balls: 1 },
};

// Dribbles. like: whose feet he borrows (match_anim.js); charge: round him while they run at each other; run: as he goes
// past; hit: under the man he beat; trail: of the ball.
export const DRIBBLE_LOOKS = {
  elastic:   { like: 'feint', trail: 'rainbow', charge: { type: 'swirl', r: 9 } },
  mirage:    { like: 'mirror', trail: 'dots', charge: { type: 'heat', r: 16 }, run: { type: 'heat', r: 18 } },
  overdrive: { like: 'jet', trail: 'fire', charge: { type: 'sun', r: 14 }, run: { type: 'cone', r: 12 } },
  cyclone:   { like: 'whirl', trail: 'bolt', charge: motes('spark', 15, 7), run: { type: 'lightning' } },
  stampede:  { like: 'jet', trail: 'plain', charge: { type: 'horns' }, run: { type: 'cracks', r: 13 }, hit: { type: 'shock', r: 26 } },
  night:     { like: 'vanish', trail: 'dots', charge: { type: 'moon', r: 15 }, run: motes('star', 15, 6) },
  afterburn: { like: 'stepover', trail: 'fire', charge: motes('spark', 12, 6), run: { type: 'flames', r: 9 } },
  haunt:     { like: 'vanish', trail: 'ribbon', charge: motes('wisp', 14, 5), run: motes('wisp', 12, 5), hit: { type: 'heat', r: 12 } },
};

// Passes and one-twos. both: round the two men of a one-two (or the passer), fly: with the ball.
export const PASS_LOOKS = {
  satellite: { trail: 'rings', speed: 1.1, fly: { type: 'orbit', r: 10 } },
  master:    { trail: 'needle', speed: 1, both: { type: 'board', r: 17 }, fly: motes('spark', 7, 3) },
  constel:   { trail: 'needle', speed: 0.95, both: motes('star', 16, 5), fly: motes('star', 10, 5) },
  siege:     { trail: 'fire', speed: 0.9, both: { type: 'cracks', r: 15 } },
  note:      { trail: 'ribbon', speed: 1.05, both: motes('note', 14, 4), fly: motes('note', 9, 3) },
  tango:     { trail: 'ribbon', both: motes('petal', 13, 6), fly: motes('petal', 7, 4) },
  symphony:  { trail: 'rainbow', both: motes('note', 17, 8), fly: motes('note', 9, 4) },
};

// A dummy that is more than a step aside.
export const CONTROL_LOOKS = { waltz: { like: 'ghost', both: motes('petal', 15, 8), spin: true } };

// The defence, by skill id. Blocks: big = a tall wall. Saves: hands = [how many, size], run = he comes at it (feet) or
// leaps to it. fx: round him.
export const DEFENCE_LOOKS = {
  great_wall: { big: true },
  steel_curtain: { big: true }, shin_block: { small: true },
  earthbreaker: { big: true, fx: { type: 'cracks', r: 22 } },
  total_eclipse: { big: true, fx: { type: 'moon', r: 22 } },
  safe_hands: { hands: [1, 1.8] },
  aurora_save: { hands: [1, 2.2], fx: { type: 'aurora', r: 24 } },
  event_horizon: { hands: [1, 2.6], fx: { type: 'hole', r: 20 } },
  trapeze_save: { zig: 4, fx: { type: 'swirl', r: 14 } },
  velvet_paw: { hands: [1, 2.8], fx: motes('petal', 13, 6) },
  nine_lives: { zig: 5, fx: motes('spark', 18, 9) },
  mountain_palm: { hands: [1, 4.4], fx: { type: 'cracks', r: 18 } },
  atlas_stand: { hands: [1, 3.4], fx: { type: 'sun', r: 24 } },
  // keepers who come out, tackles and interceptions: round him as he goes for it
  avalanche: { fx: motes('snow', 17, 10) }, catapult_fist: { fx: { type: 'cone', r: 13 } }, sky_hook: { fx: { type: 'swirl', r: 10 } },
  pounce: { fx: { type: 'flames', r: 9 } }, colossus_fist: { fx: { type: 'cracks', r: 20 } },
  bear_trap: { fx: { type: 'jaws', r: 12 } }, slipstream: { fx: { type: 'cone', r: 14 } }, drawbridge: { fx: { type: 'cracks', r: 15 } },
  hawk_eye: { lane: true, fx: { type: 'wings', r: 13 } }, shadow_step: { fx: motes('wisp', 13, 5) },
  cloud_breaker: { fx: motes('snow', 14, 7) }, portcullis: { fx: { type: 'jaws', r: 14 } },
};

// ---- the national signatures (data/national_skills.js) ----
// Each brings its sign along: `emblem` = the drawing of ui/emblems.js, see-through, on the pitch. It stands up behind the man while he
// winds up and then rushes on with the ball, bigger the further it goes; round a defender or a keeper it is his guard. What moves
// the ball is written here per skill, so that no two feel the same.
const sign = (art, r, more) => ({ type: 'emblem', art, r, ...more });
const snake = (waves, amp) => (u, arc) => arc * Math.sin(u * Math.PI * waves) * amp;
const side = (amp) => (u, arc, len) => arc * Math.min(amp, len * 0.22);
const hop = (n, top) => (u) => 3 + Math.abs(Math.sin(u * Math.PI * n)) * top;
const fall = (top) => (u) => top * (1 - u) ** 1.5 + 3;
// trail, flight time, height, then what is special
const SHOTS = {
  jaguar_shot: ['fire', 0.72, arch(5, 3), { dust: true }],
  sun_of_may: ['rings', 0.95, arch(8), { clash: { type: 'sun', r: 26 } }],
  southern_cross: ['needle', 0.9, arch(12, 3), { bend: snake(5, 1.6), with: motes('star', 13, 5) }],
  sun_king: ['fire', 0.8, arch(6, 4), { clash: { type: 'sun', r: 32 } }],
  black_forest_wolf: ['plain', 0.68, () => 2, { bend: side(3), dust: true, with: motes('wisp', 13, 4) }],
  autobahn_express: ['beam', 0.42, () => 2, { dust: true, with: { type: 'cone', r: 14 } }],
  taurus_strike: ['needle', 0.75, arch(5, 4), { clash: { type: 'shock', r: 32 }, with: motes('star', 14, 6), dust: true }],
  excalibur: ['beam', 0.55, () => 5, { with: { type: 'blade', r: 18 } }],
  three_lions: ['fire', 0.8, arch(6, 3), { balls: 1, dust: true }],
  sherwood_arrow: ['needle', 0.48, arch(7, 4), {}],
  vesuvius: ['fire', 1.05, arch(26, 3), { clash: { type: 'cracks', r: 24 }, wind: { type: 'flames', r: 14 }, dust: true }],
  nazare_wave: ['rings', 1, hop(2.5, 10), { grow: 1.9, with: motes('bubble', 14, 7) }],
  odins_punishment: ['bolt', 0.6, () => 5, { wind: { type: 'lightning' }, clash: { type: 'lightning' } }],
  ryujin_shot: ['ribbon', 0.95, arch(9, 3), { bend: snake(3, 2.2), with: motes('bubble', 10, 4) }],
  tiger_shot: ['fire', 0.58, () => 3, { dust: true, grow: 1.8, clash: { type: 'shock', r: 30 } }],
  firebird: ['fire', 0.9, fall(24), { air: true, bend: side(5), with: motes('feather', 14, 7) }],
  shangos_thunder: ['bolt', 0.62, arch(8, 4), { bend: snake(6, 1), wind: { type: 'lightning' }, clash: { type: 'lightning' } }],
  lion_of_teranga: ['rings', 0.72, arch(5, 3), { dust: true, clash: { type: 'shock', r: 34 } }],
  harmattan: ['dots', 1.2, arch(6), { bend: snake(4, 3), with: motes('snow', 14, 9) }],
  moon_landing: ['dots', 1.3, arch(34, 3), { with: motes('star', 16, 5), clash: { type: 'shock', r: 26 } }],
  iron_horse: ['fire', 0.78, hop(5, 7), { dust: true, with: { type: 'flames', r: 9 } }],
  eye_of_ra: ['beam', 0.6, () => 5, { clash: { type: 'sun', r: 30 }, wind: { type: 'sun', r: 30 } }],
  ultimate_mars: ['fire', 0.85, arch(16, 4), { grow: 1.5, with: { type: 'orbit', r: 14 }, clash: { type: 'shock', r: 38 }, dust: true }],
  // headers and volleys
  tower_of_light: ['beam', 0.7, fall(28), { high: true, wind: { type: 'sun', r: 26 } }],
  estoque_volley: ['needle', 0.55, fall(22), { air: true, with: { type: 'blade', r: 14 } }],
  jupiter_rising: ['bolt', 0.8, fall(26), { air: true, high: true, grow: 1.9, with: { type: 'orbit', r: 16 }, clash: { type: 'lightning' } }],
  adamastor: ['bolt', 0.72, fall(26), { high: true, wind: { type: 'lightning' }, clash: { type: 'shock', r: 26 } }],
  encore: ['rainbow', 0.95, fall(24), { air: true, bend: snake(3, 1.2), with: motes('note', 14, 6) }],
  cosmonaut_leap: ['fire', 0.6, fall(30), { high: true, wind: { type: 'flames', r: 12 } }],
  slam_dunk: ['fire', 0.65, (u) => 30 * (1 - u) + 2, { high: true, clash: { type: 'cracks', r: 20 } }],
  pyramid_drop: ['plain', 0.75, fall(28), { air: true, high: true, clash: { type: 'cracks', r: 24 }, dust: true }],
  puma_pounce: ['ribbon', 0.62, hop(1.5, 5), { flat: true }],
};
for (const [id, [trail, speed, h, { with: along, wind, grow = 1.5, ...more }]] of Object.entries(SHOTS)) {
  SHOT_LOOKS[id] = { trail, speed, h, ...more, start: true, wind: sign(id, 25, { rise: true }), wind2: wind, fly: sign(id, 13.5, { grow, behind: true }), fly2: along };
}
// whose feet, trail, what is round him while they run at each other, and as he goes past
const RUNS = {
  samba_storm: ['rainbow', 'rainbow', motes('petal', 16, 8)], milonga_step: ['feint', 'ribbon', motes('petal', 13, 5)], rooster_rush: ['jet', 'fire', motes('feather', 14, 6)],
  quadriga_charge: ['jet', 'plain', { type: 'cracks', r: 13 }], flamenco_turn: ['whirl', 'ribbon', motes('petal', 15, 7)], venetian_mask: ['mirror', 'dots', motes('card', 14, 5)],
  tulip_waltz: ['whirl', 'ribbon', motes('petal', 16, 9)], ninja_shadow: ['vanish', 'dots', motes('wisp', 14, 6)], idol_dance: ['stepover', 'rainbow', motes('note', 16, 7)],
  swan_lake: ['whirl', 'ribbon', motes('feather', 15, 7)], cheetah_sprint: ['jet', 'beam', { type: 'cone', r: 12 }], dakar_rally: ['jet', 'dots', motes('snow', 15, 9)],
  feathered_serpent: ['feint', 'ribbon', motes('feather', 15, 7)], lotus_step: ['stepover', 'ribbon', motes('petal', 14, 7)], pegasus_flight: ['jet', 'needle', { type: 'wings', r: 17 }],
};
for (const [id, [like, trail, run]] of Object.entries(RUNS)) DRIBBLE_LOOKS[id] = { like, trail, charge: sign(id, 20, { rise: true }), run, run2: sign(id, 16, { behind: true }), hit: { type: 'shock', r: 22 } };
const PASSES = {
  gaucho_lasso: ['ribbon', 1, motes('spark', 9, 4)], fleur_royale: ['needle', 1, motes('petal', 14, 6)], clockwork_pass: ['needle', 0.85, { type: 'orbit', r: 15 }],
  silver_armada: ['beam', 0.95, motes('bubble', 13, 6)], guitar_solo: ['rainbow', 1, motes('note', 15, 6)], round_table: ['ribbon', 1, { type: 'board', r: 15 }],
  big_ben_cross: ['rings', 1.05, motes('note', 13, 4)], flying_dutchman: ['dots', 1.05, motes('wisp', 14, 5)], talking_drum: ['rings', 1, { type: 'shock', r: 18 }],
};
for (const [id, [trail, speed, both]] of Object.entries(PASSES)) PASS_LOOKS[id] = { trail, speed, both, fly: sign(id, 11, { behind: true }) };
CONTROL_LOOKS.matador_veil = { like: 'ghost', both: sign('matador_veil', 17, { rise: true }), spin: true };
// tackles, interceptions and keepers who come out: the sign goes with him; blocks and saves: it stands behind the wall, the gloves
for (const [id, more] of Object.entries({
  anaconda_coil: {}, musketeer_lunge: {}, toro_charge: {}, bulldog_bite: {}, windmill_sweep: { spin: 7 }, samurai_cut: {}, taekwondo_kick: {}, bear_hug: {}, linebacker: {}, anubis_scale: {},
  andes_condor: { lane: true }, iron_eagle: { lane: true }, navigators_eye: { lane: true }, bison_charge: {}, lucha_mask: {},
  baobab: { big: true }, sun_stone: { big: true, spin: 0.8 }, spartan_shield: { big: true },
  macaw_dive: { zig: 4 }, glacier_wall: { hands: [1, 2.6] }, gargoyle_perch: { hands: [1, 2.4] }, tower_raven: { zig: 3 }, colosseum_stand: { hands: [1, 3] }, kraken_arms: { hands: [8, 1.7] },
  turtle_ship: { hands: [1, 2.8] }, general_winter: { hands: [1, 2.4] }, elephant_stand: { hands: [1, 3.4] }, sphinx_riddle: { hands: [1, 2.8] }, medusa_gaze: { hands: [1, 2.2] },
})) { const { spin, ...how } = more; DEFENCE_LOOKS[id] = { ...how, fx: sign(id, how.hands || how.big || how.zig ? 23 : 17, { rise: true, spin }) }; }

