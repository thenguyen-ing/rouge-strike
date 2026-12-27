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
