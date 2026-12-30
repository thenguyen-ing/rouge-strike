// type: shoot | pass | dribble (attack, chosen from the menu)
//       high | low (attack, for a ball received in the box; `cmds` = the reception commands it can be used with)
//       tackle | block | intercept | air (defence, auto-used when the matching command is chosen)
//       save | rush (keeper: auto-used when he faces a shot / when he comes out for a ball in the box)
// Pass skills: `cmd` = the command they belong to (default 'pass'), `height` = how the ball reaches the box whatever
// the pass looks like, `lob` = it flies over people, `range` = how far, `serve` = what the receiver adds in the box.
// gkResist / blockResist < 1: the keeper / blocker is that much weaker against the shot.
// anim: how the UI plays it (shots: shot_timeline.js + shot_anim.js, the rest: match_anim.js). Every attacking skill has its own.
// signature: belongs to one epic or legendary player; never sold or rolled as a free skill. The one he came with is never forgotten.
// hold: a save after which the ball never comes back into play.
// cost = Guts spent. mult = power multiplier on top of the stat.
// rank: how good it is (RANKS), and who may learn it (LEARN). Shots, saves, blocks, air duels and keepers coming out have
// exactly the power of their rank, and shots its Guts too; the other types keep numbers of their own.
import { nationalSkills } from './national_skills.js';

export const RANKS = {
  C:   { mult: 1.1,  cost: 13, color: '#aeb6b0' },
  B:   { mult: 1.17, cost: 15, color: '#7fd08a' },
  A:   { mult: 1.25, cost: 18, color: '#5ab8ff' },
  S:   { mult: 1.33, cost: 22, color: '#c08aff' },
  SS:  { mult: 1.42, cost: 28, color: '#ff8ad0' },
  SSS: { mult: 1.51, cost: 35, color: '#ff9440' },
  UR:  { mult: 1.6,  cost: 45, color: '#ffd24a' },
};
export const RANK_ORDER = Object.keys(RANKS);
export const rankNo = (rank) => RANK_ORDER.indexOf(rank);
// the best rank a player can learn, by rarity (what he was born with may be better)
export const LEARN = { 1: 'A', 2: 'S', 3: 'SS', 4: 'UR' };
export const canLearn = (p, s) => rankNo(s.rank) <= rankNo(LEARN[p.rarity ?? 4]);
// The class of a shot follows from its rank. `miss`: how often it goes wide, `stun`: seconds on the ground after it was blocked,
// `counter`: a keeper who holds it plays on at once, with the shooter still on the ground.
export const SHOT_CLASS = {
  technique: { name: 'Technique', miss: 0.03 },
  special:   { name: 'Special',   miss: 0.07, stun: 4.5 },
  ultimate:  { name: 'Ultimate',  miss: 0.08, stun: 6, counter: true },
};
export const isShotSkill = (s) => s.type === 'shoot' || !!s.cmds?.some((c) => ['header', 'volley', 'first'].includes(c));
export const classOf = (s) => (!s || !isShotSkill(s) ? null : SHOT_CLASS[rankNo(s.rank) <= 2 ? 'technique' : rankNo(s.rank) <= 4 ? 'special' : 'ultimate']);
export const SKILLS = {
  drive_shot:    { id: 'drive_shot',    name: 'Drive Shot',    type: 'shoot', rank: 'A',    cost: 18, mult: 1.25, price: 40, anim: 'drive', color: '#ff7a3a', desc: 'Powerful, fast shot (x1.25 Shot).' },
  curve_shot:    { id: 'curve_shot',    name: 'Curve Shot',    type: 'shoot', rank: 'B',    cost: 15, mult: 1.17,  price: 35, blockResist: 0.8, anim: 'curve', color: '#5ad0ff', desc: 'Bends around blockers (blocks are 20% weaker).' },
  power_volley:  { id: 'power_volley',  name: 'Power Volley',  type: 'shoot', rank: 'S',    cost: 22, mult: 1.33,  price: 55, anim: 'volley', color: '#f4f06a', desc: 'Huge power (x1.33), costs a lot of Guts.' },
  long_shot:     { id: 'long_shot',     name: 'Long Shot',     type: 'shoot', rank: 'C',    cost: 13, mult: 1.1, zoneMin: 1, price: 40, anim: 'long', color: '#c08aff', desc: 'Shoot from midfield or the attacking third.' },
  through_pass:  { id: 'through_pass',  name: 'Through Pass',  type: 'pass', rank: 'A',     cost: 13, mult: 1.15, through: true, price: 40, anim: 'through', color: '#6ad0ff', desc: 'Pinpoint pass into space: longer range, runner sprints onto it.' },
  one_two:       { id: 'one_two',       name: 'One-Two',       type: 'pass', rank: 'B', cmd: 'wall',     cost: 10,  mult: 1.4,  price: 30, anim: 'wall', color: '#6ad0ff', desc: 'Boosts your 1-2 wall pass (x1.4).' },
  step_over:     { id: 'step_over',     name: 'Step Over',     type: 'dribble', rank: 'B',  cost: 10,  mult: 1.4,  price: 30, anim: 'stepover', color: '#ffd24a', desc: 'Fake out the defender (x1.4 Dribble).' },
  rainbow_flick: { id: 'rainbow_flick', name: 'Rainbow Flick', type: 'dribble', rank: 'S',  cost: 18, mult: 1.8,  price: 50, anim: 'rainbow', color: '#ff8ad8', desc: 'Nearly unstoppable dribble (x1.8).' },
  slide_tackle:  { id: 'slide_tackle',  name: 'Slide Tackle',  type: 'tackle', rank: 'A',   cost: 13, mult: 1.5,  price: 35, anim: 'slide', color: '#9cf07a', desc: 'Auto-used when this player tackles.' },
  iron_wall:     { id: 'iron_wall',     name: 'Iron Wall',     type: 'block', rank: 'A',    cost: 15, mult: 1.25,  price: 35, anim: 'wall', color: '#9cf07a', desc: 'Auto-used when this player blocks.' },
  sixth_sense:   { id: 'sixth_sense',   name: 'Sixth Sense',   type: 'intercept', rank: 'A', cost: 11, mult: 1.45, price: 35, anim: 'sense', color: '#9cf07a', desc: 'Auto-used when this player intercepts.' },
  super_save:    { id: 'super_save',    name: 'Super Save',    type: 'save', rank: 'S',     cost: 19, mult: 1.33,  price: 50, anim: 'save', color: '#d28aff', desc: 'Goalkeeper: throws himself at everything (x1.33).' },
  quick_hands:   { id: 'quick_hands',   name: 'Quick Hands',   type: 'save', rank: 'B',     cost: 10,  mult: 1.17, price: 30, anim: 'save', color: '#d28aff', desc: 'Goalkeeper: cheap save boost.' },
  angle_cut:     { id: 'angle_cut',     name: 'Angle Cut',     type: 'save', rank: 'A',     cost: 14, mult: 1.25, price: 40, anim: 'save', color: '#b0a0ff', desc: 'Goalkeeper: rushes out to close the angle.' },
  knuckle_shot:  { id: 'knuckle_shot',  name: 'Knuckle Shot',  type: 'shoot', rank: 'B',    cost: 15, mult: 1.17, price: 40, gkResist: 0.93, anim: 'knuckle', color: '#9affe0', desc: 'Wobbles in the air (the keeper is 7% weaker).' },
  laser_pass:    { id: 'laser_pass',    name: 'Laser Pass',    type: 'pass', rank: 'B',     cost: 9,  mult: 1.3,  price: 30, anim: 'laser', color: '#8affff', desc: 'A hard, flat pass (x1.3) that is tough to cut out.' },
  body_feint:    { id: 'body_feint',    name: 'Body Feint',    type: 'dribble', rank: 'C',  cost: 5,  mult: 1.2,  price: 20, anim: 'feint', color: '#ffe08a', desc: 'A cheap dribble boost (x1.2).' },
  shoulder_charge: { id: 'shoulder_charge', name: 'Shoulder Charge', type: 'tackle', rank: 'C', cost: 6, mult: 1.25, price: 25, anim: 'charge', color: '#c8f07a', desc: 'Auto-used when this player tackles. Cheap.' },
  lane_reader:   { id: 'lane_reader',   name: 'Lane Reader',   type: 'intercept', rank: 'C', cost: 6, mult: 1.25, price: 25, anim: 'sense', color: '#7af0b0', desc: 'Auto-used when this player intercepts. Cheap.' },

  // ---- crosses: the ball always arrives high, or always low ----
  rising_cross:   { id: 'rising_cross',   name: 'Rising Cross',   type: 'pass', rank: 'A', cmd: 'long', cost: 11, mult: 1.35, height: 'high', serve: 1.15, price: 40, anim: 'cross', color: '#8ad8ff', desc: 'A long ball that always arrives HIGH in the box; the receiver is 15% stronger.' },
  skimming_cross: { id: 'skimming_cross', name: 'Skimming Cross', type: 'pass', rank: 'A', cost: 11, mult: 1.3, height: 'low', range: 66, serve: 1.15, price: 40, anim: 'skim', color: '#a0f0c0', desc: 'A long, hard ball along the ground. Always arrives LOW in the box; the receiver is 15% stronger.' },
  scoop_pass:     { id: 'scoop_pass',     name: 'Scoop Pass',     type: 'pass', rank: 'C', cost: 8, mult: 1.15, height: 'high', lob: true, price: 30, anim: 'scoop', color: '#ffc0e0', desc: 'Chips a short pass over the defenders. Always arrives HIGH in the box.' },
  lofted_one_two: { id: 'lofted_one_two', name: 'Lofted One-Two', type: 'pass', rank: 'A', cmd: 'wall', cost: 11, mult: 1.25, height: 'high', serve: 1.1, price: 35, anim: 'loft', color: '#ffd0a0', desc: 'A 1-2 (x1.25) whose return ball always comes back HIGH; the runner is 10% stronger in the box.' },

  // ---- high balls in the box ----
  diving_header:  { id: 'diving_header',  name: 'Diving Header',  type: 'high', rank: 'B', cmds: ['header'], cost: 15,  mult: 1.17, price: 35, anim: 'diving', color: '#ffb070', desc: 'High ball: a header (x1.17) with the whole body behind it.' },
  bicycle_kick:   { id: 'bicycle_kick',   name: 'Bicycle Kick',   type: 'high', rank: 'S', cmds: ['volley'], cost: 22, mult: 1.33, gkResist: 0.92, price: 55, anim: 'bicycle', color: '#ffe060', desc: 'High ball: an overhead volley (x1.33) the keeper sees late.' },
  chest_turn:     { id: 'chest_turn',     name: 'Chest and Turn', type: 'high', rank: 'B', cmds: ['trap'],   cost: 8,  mult: 1.5, price: 25, anim: 'cushion', color: '#90d0ff', desc: 'High ball: brings it down and turns away from the marker (x1.5).' },
  // ---- low balls in the box ----
  sliding_finish: { id: 'sliding_finish', name: 'Sliding Finish', type: 'low', rank: 'B', cmds: ['first'], cost: 15,  mult: 1.17, price: 35, anim: 'sliding', color: '#90f080', desc: 'Low ball: slides in and turns it goalwards (x1.17).' },
  heel_flick:     { id: 'heel_flick',     name: 'Heel Flick',     type: 'low', rank: 'A', cmds: ['first'], cost: 18, mult: 1.25, blockResist: 0.9, gkResist: 0.9, price: 45, anim: 'heel', color: '#e0a0ff', desc: 'Low ball: a backheel nobody expects (marker and keeper are 10% weaker).' },
  ghost_dummy:    { id: 'ghost_dummy',    name: 'Ghost Dummy',    type: 'low', rank: 'B', cmds: ['dummy'], cost: 9,  mult: 1.55, price: 30, anim: 'ghost', color: '#c0c8ff', desc: 'Low ball: lets it run without a touch (x1.55).' },
  // ---- the defence in the box ----
  sky_guard:      { id: 'sky_guard',      name: 'Sky Guard',      type: 'air', rank: 'A',  cost: 10,  mult: 1.25, price: 35, anim: 'wall', color: '#9cf0d0', desc: 'Auto-used when this player goes up for an air duel.' },
  flying_punch:   { id: 'flying_punch',   name: 'Flying Punch',   type: 'rush', rank: 'B', cost: 11,  mult: 1.17, price: 40, anim: 'punch', color: '#ff9ad0', desc: 'Goalkeeper: auto-used when he comes out to clear a ball in the box.' },

  // ---- the gaps in the ranks: cheap ones for everybody, and what only epics and legendaries can learn ----
  toe_poke: { id: 'toe_poke', name: 'Toe Poke', type: 'shoot', rank: 'C', cost: 13, mult: 1.1, blockResist: 0.92, price: 25, anim: 'poke', color: '#d8e070', desc: 'No back-lift at all (x1.1): blocks are 8% weaker.' },
  dipping_shot: { id: 'dipping_shot', name: 'Dipping Shot', type: 'shoot', rank: 'A', cost: 18, mult: 1.25, gkResist: 0.96, price: 45, anim: 'dip', color: '#70c8c0', desc: 'Climbs, then drops like a stone (x1.25): the keeper is 4% weaker.' },
  sonic_shot: { id: 'sonic_shot', name: 'Sonic Shot', type: 'shoot', rank: 'SS', cost: 28, mult: 1.42, blockResist: 0.9, price: 75, anim: 'sonic', color: '#7ae0ff', desc: 'You hear it after it has gone by (x1.42): blocks are 10% weaker.' },
  supernova: { id: 'supernova', name: 'Supernova', type: 'shoot', rank: 'SSS', cost: 35, mult: 1.51, price: 95, anim: 'nova', color: '#ffb0f0', desc: 'The whole stadium goes white (x1.51).' },
  big_bang: { id: 'big_bang', name: 'Big Bang', type: 'shoot', rank: 'UR', cost: 45, mult: 1.6, price: 120, anim: 'bang', color: '#fff0a0', desc: 'It all ends the way it began (x1.6).' },
  glancing_header: { id: 'glancing_header', name: 'Glancing Header', type: 'high', rank: 'C', cost: 13, mult: 1.1, cmds: ['header'], price: 25, anim: 'glance', color: '#f0c8a0', desc: 'High ball: just a touch, just enough (x1.1).' },
  falcon_volley: { id: 'falcon_volley', name: 'Falcon Volley', type: 'high', rank: 'SS', cost: 28, mult: 1.42, cmds: ['volley'], price: 75, anim: 'falcon', color: '#e0a050', desc: 'High ball: a volley that dives on the goal like a bird of prey (x1.42).' },
  tap_in: { id: 'tap_in', name: 'Tap-In', type: 'low', rank: 'C', cost: 13, mult: 1.1, cmds: ['first'], price: 25, anim: 'tapin', color: '#a8e8a0', desc: 'Low ball: right place, right time (x1.1).' },
  razor_finish: { id: 'razor_finish', name: 'Razor Finish', type: 'low', rank: 'S', cost: 22, mult: 1.33, cmds: ['first'], blockResist: 0.9, price: 55, anim: 'razor', color: '#d0e0e8', desc: 'Low ball: sliced into the smallest gap (x1.33), blocks are 10% weaker.' },
  elastico: { id: 'elastico', name: 'Elastico', type: 'dribble', rank: 'A', cost: 13, mult: 1.55, price: 45, anim: 'elastic', color: '#ff9a70', desc: 'Out and in again with one touch (x1.55).' },
  mirage_run: { id: 'mirage_run', name: 'Mirage Run', type: 'dribble', rank: 'SS', cost: 19, mult: 1.7, price: 75, anim: 'mirage', color: '#ffd8a0', desc: 'The heat plays tricks on the defender (x1.7).' },
  satellite_pass: { id: 'satellite_pass', name: 'Satellite Pass', type: 'pass', rank: 'S', cost: 14, mult: 1.45, cmd: 'long', serve: 1.1, price: 55, anim: 'satellite', color: '#a0b8ff', desc: 'A long ball (x1.45) that comes down from orbit; in the box the receiver is 10% stronger.' },
  bear_trap: { id: 'bear_trap', name: 'Bear Trap', type: 'tackle', rank: 'S', cost: 16, mult: 1.55, price: 55, anim: 'charge', color: '#c88a50', desc: 'Auto-used when this player tackles (x1.55). It snaps shut.' },
  shin_block: { id: 'shin_block', name: 'Shin Block', type: 'block', rank: 'C', cost: 8, mult: 1.1, price: 25, anim: 'wall', color: '#a8c890', desc: 'Auto-used when this player blocks (x1.1). Cheap.' },
  steel_curtain: { id: 'steel_curtain', name: 'Steel Curtain', type: 'block', rank: 'S', cost: 18, mult: 1.33, price: 55, anim: 'wall', color: '#b0c0d0', desc: 'Auto-used when this player blocks (x1.33). Nothing gets through.' },
  hawk_eye: { id: 'hawk_eye', name: 'Hawk Eye', type: 'intercept', rank: 'S', cost: 14, mult: 1.52, price: 55, anim: 'sense', color: '#ffcf6a', desc: 'Auto-used when this player intercepts (x1.52): he sees it from a mile off.' },
  safe_hands: { id: 'safe_hands', name: 'Safe Hands', type: 'save', rank: 'C', cost: 7, mult: 1.1, price: 25, anim: 'save', color: '#c0b0e0', desc: 'Goalkeeper: nothing fancy (x1.1), very cheap.' },
  aurora_save: { id: 'aurora_save', name: 'Aurora Save', type: 'save', rank: 'SS', cost: 23, mult: 1.42, price: 75, anim: 'save', color: '#80f0c8', desc: 'Goalkeeper: a curtain of light across the goal (x1.42).' },
  event_horizon: { id: 'event_horizon', name: 'Event Horizon', type: 'save', rank: 'SSS', cost: 29, mult: 1.51, price: 95, anim: 'save', color: '#a080ff', desc: 'Goalkeeper: past this line not even light escapes (x1.51).' },
  sky_hook: { id: 'sky_hook', name: 'Sky Hook', type: 'rush', rank: 'A', cost: 13, mult: 1.25, price: 45, anim: 'punch', color: '#ffb0b8', desc: 'Goalkeeper: auto-used when he comes out for a ball in the box (x1.25).' },
  cloud_breaker: { id: 'cloud_breaker', name: 'Cloud Breaker', type: 'air', rank: 'S', cost: 14, mult: 1.33, price: 55, anim: 'wall', color: '#b8e0ff', desc: 'Auto-used when this player goes up for an air duel (x1.33).' },

  // ---- signatures of the epics: something of their own rather than sheer power ----
  absolute_zero:  { id: 'absolute_zero',  name: 'Absolute Zero',  type: 'save', rank: 'SS', cost: 14, mult: 1.42, signature: true, anim: 'save', color: '#8fe4ff', desc: 'SIGNATURE. Freezes the shot in front of the goal (x1.42).' },
  sky_somersault: { id: 'sky_somersault', name: 'Sky Somersault', type: 'rush', rank: 'SS', cost: 9,  mult: 1.42,  signature: true, anim: 'punch', color: '#ffb84a', desc: 'SIGNATURE. Auto-used when he comes out for a ball in the box (x1.42).' },
  vacuum_grip:    { id: 'vacuum_grip',    name: 'Vacuum Grip',    type: 'save', rank: 'S', cost: 11,  mult: 1.33,  signature: true, hold: true, anim: 'save', color: '#b8a0ff', desc: 'SIGNATURE. A save (x1.33) that sticks: the ball never comes back into play.' },
  wrecking_ball:  { id: 'wrecking_ball',  name: 'Wrecking Ball',  type: 'tackle', rank: 'SS', cost: 15, mult: 1.6, signature: true, anim: 'charge', color: '#ff7a5a', desc: 'SIGNATURE. Auto-used when tackling (x1.6).' },
  checkmate:      { id: 'checkmate',      name: 'Checkmate',      type: 'intercept', rank: 'SS', cost: 10, mult: 1.6, signature: true, anim: 'sense', color: '#e8dcb0', desc: 'SIGNATURE. Auto-used when intercepting: he saw it three moves ago (x1.6).' },
  touchline_jet:  { id: 'touchline_jet',  name: 'Touchline Jet',  type: 'dribble', rank: 'SS', cost: 10, mult: 1.65, signature: true, anim: 'jet', color: '#7affc0', desc: 'SIGNATURE. Kicks it past him and outruns him (x1.65).' },
  telepathy:      { id: 'telepathy',      name: 'Telepathy',      type: 'pass', rank: 'SS', cmd: 'wall', cost: 11, mult: 1.65, signature: true, serve: 1.15, anim: 'mind', color: '#d89cff', desc: 'SIGNATURE. A 1-2 played without looking (x1.65). In the box the runner is 15% stronger.' },
  perpetual_motion: { id: 'perpetual_motion', name: 'Perpetual Motion', type: 'tackle', rank: 'SS', cost: 0, mult: 1.35, signature: true, anim: 'charge', color: '#ffb050', desc: 'SIGNATURE. Auto-used when tackling (x1.35). Costs no Guts.' },
  howitzer:       { id: 'howitzer',       name: 'Howitzer',       type: 'shoot', rank: 'SS', cost: 28, mult: 1.42, zoneMin: 1, signature: true, anim: 'howitzer', color: '#ff9440', desc: 'SIGNATURE. A long shot (x1.42), even from midfield.' },
  thunderstorm:   { id: 'thunderstorm',   name: 'Thunderstorm',   type: 'shoot', rank: 'SS', cost: 28, mult: 1.42, signature: true, gkResist: 0.95, anim: 'storm', color: '#8ab4ff', desc: 'SIGNATURE. Strikes like lightning (x1.42): the keeper is 5% weaker.' },
  vanishing_act:  { id: 'vanishing_act',  name: 'Vanishing Act',  type: 'dribble', rank: 'SS', cost: 11, mult: 1.7, signature: true, anim: 'vanish', color: '#c08aff', desc: 'SIGNATURE. Now you see him, now you do not (x1.7).' },
  battering_ram:  { id: 'battering_ram',  name: 'Battering Ram',  type: 'shoot', rank: 'S', cost: 22, mult: 1.33, signature: true, blockResist: 0.6, anim: 'ram', color: '#d8a878', desc: 'SIGNATURE. Goes through anybody in the way (blocks are 40% weaker).' },
  falling_anvil:   { id: 'falling_anvil',   name: 'Falling Anvil',  type: 'high', rank: 'SS', cmds: ['header'], cost: 28, mult: 1.42, signature: true, blockResist: 0.85, anim: 'anvil', color: '#a8c4e8', desc: 'SIGNATURE. High ball: a header from above everybody (x1.42), hard to block.' },

  // ---- signatures of the legendaries ----
  titan_hands:   { id: 'titan_hands',   name: 'Titan Hands',   type: 'save', rank: 'UR',     cost: 18, mult: 1.6,  signature: true, anim: 'save', color: '#ffc84a', desc: 'SIGNATURE. Stops almost anything (x1.6).' },
  cat_reflex:    { id: 'cat_reflex',    name: 'Cat Reflex',    type: 'save', rank: 'SSS',     cost: 12,  mult: 1.51,  signature: true, anim: 'save', color: '#ffc84a', desc: 'SIGNATURE. A strong save (x1.51) for little Guts.' },
  great_wall:    { id: 'great_wall',    name: 'Great Wall',    type: 'block', rank: 'UR',    cost: 13, mult: 1.6, signature: true, anim: 'wall', color: '#ffc84a', desc: 'SIGNATURE. Auto-used when blocking (x1.6).' },
  clean_sweep:   { id: 'clean_sweep',   name: 'Clean Sweep',   type: 'tackle', rank: 'UR',   cost: 10,  mult: 1.65, signature: true, anim: 'sweep', color: '#ffc84a', desc: 'SIGNATURE. Auto-used when tackling (x1.65).' },
  eye_of_needle: { id: 'eye_of_needle', name: 'Eye of the Needle', type: 'pass', rank: 'UR', cost: 10,  mult: 1.4,  signature: true, through: true, anim: 'needle', color: '#ffc84a', desc: 'SIGNATURE. A through pass (x1.4) that finds any gap.' },
  whirlwind:    { id: 'whirlwind',    name: 'Whirlwind Spin', type: 'dribble', rank: 'UR', cost: 13, mult: 1.9,  signature: true, anim: 'whirl', color: '#ffc84a', desc: 'SIGNATURE. Spins past anyone (x1.9).' },
  meteor_strike: { id: 'meteor_strike', name: 'Meteor Strike', type: 'shoot', rank: 'UR',    cost: 45, mult: 1.6, signature: true, blockResist: 0.85, anim: 'meteor', color: '#ffc84a', desc: 'SIGNATURE. Colossal power (x1.6), hard to block.' },
  // ---- the other signatures of the stars. `owner`: whose it is (signaturesOf in players.js); he comes with one of his, picked
  // at random, and can learn the others from a Skill Coach ----
  avalanche: { id: 'avalanche', name: 'Avalanche', type: 'rush', rank: 'SS', cost: 11, mult: 1.42, owner: 'gk3', signature: true, anim: 'punch', color: '#c8ecff', desc: 'SIGNATURE. Auto-used when he comes out for a ball in the box, like a mountain coming down (x1.42).' },
  trapeze_save: { id: 'trapeze_save', name: 'Trapeze Save', type: 'save', rank: 'SS', cost: 14, mult: 1.42, owner: 'gk8', signature: true, anim: 'save', color: '#ff9ac0', desc: 'SIGNATURE. Swings from one post to the other (x1.42).' },
  catapult_fist: { id: 'catapult_fist', name: 'Catapult Fist', type: 'rush', rank: 'SS', cost: 11, mult: 1.42, owner: 'gk9', signature: true, anim: 'punch', color: '#c8b070', desc: 'SIGNATURE. Auto-used when he comes out for a ball in the box: back where it came from (x1.42).' },
  earthbreaker: { id: 'earthbreaker', name: 'Earthbreaker', type: 'block', rank: 'SS', cost: 14, mult: 1.42, owner: 'df4', signature: true, anim: 'wall', color: '#c09060', desc: 'SIGNATURE. Auto-used when blocking: he stamps, and the pitch stands up for him (x1.42).' },
  grandmaster_pass: { id: 'grandmaster_pass', name: 'Grandmaster Pass', type: 'pass', rank: 'SS', cost: 11, mult: 1.45, cmd: 'long', owner: 'df12', signature: true, anim: 'master', color: '#e8dcb0', desc: 'SIGNATURE. A long ball (x1.45) he planned ten moves ago.' },
  slipstream: { id: 'slipstream', name: 'Slipstream', type: 'tackle', rank: 'SS', cost: 11, mult: 1.6, owner: 'df13', signature: true, anim: 'sweep', color: '#90ffe0', desc: 'SIGNATURE. Auto-used when tackling (x1.6): he comes out of nowhere.' },
  constellation: { id: 'constellation', name: 'Constellation', type: 'pass', rank: 'SS', cost: 11, mult: 1.4, serve: 1.15, owner: 'mf5', signature: true, anim: 'constel', color: '#c0d0ff', desc: 'SIGNATURE. Joins the dots between the players (x1.4). In the box the receiver is 15% stronger.' },
  overdrive: { id: 'overdrive', name: 'Overdrive', type: 'dribble', rank: 'SS', cost: 9, mult: 1.6, owner: 'mf13', signature: true, anim: 'overdrive', color: '#ff8a40', desc: 'SIGNATURE. One more gear, when everybody else is out of breath (x1.6).' },
  depth_charge: { id: 'depth_charge', name: 'Depth Charge', type: 'shoot', rank: 'SS', cost: 28, mult: 1.42, blockResist: 0.85, owner: 'mf14', signature: true, anim: 'depth', color: '#50a0c8', desc: 'SIGNATURE. Goes off in the middle of the defence (x1.42): blocks are 15% weaker.' },
  cyclone_dash: { id: 'cyclone_dash', name: 'Cyclone Dash', type: 'dribble', rank: 'SS', cost: 11, mult: 1.65, owner: 'fw5', signature: true, anim: 'cyclone', color: '#90b8ff', desc: 'SIGNATURE. Takes the storm with him (x1.65).' },
  card_trick: { id: 'card_trick', name: 'Card Trick', type: 'shoot', rank: 'SS', cost: 28, mult: 1.42, gkResist: 0.95, owner: 'fw13', signature: true, anim: 'cards', color: '#ff7a9a', desc: 'SIGNATURE. Pick a ball, any ball (x1.42): the keeper is 5% weaker.' },
  stampede: { id: 'stampede', name: 'Stampede', type: 'dribble', rank: 'SS', cost: 12, mult: 1.65, owner: 'fw14', signature: true, anim: 'stampede', color: '#d89860', desc: 'SIGNATURE. Straight ahead, through whatever is there (x1.65).' },
  sky_hammer: { id: 'sky_hammer', name: 'Sky Hammer', type: 'high', rank: 'SS', cost: 28, mult: 1.42, cmds: ['volley'], blockResist: 0.85, owner: 'fw19', signature: true, anim: 'hammer', color: '#b0c8f0', desc: 'SIGNATURE. High ball: a volley struck from the clouds (x1.42), hard to block.' },
  velvet_paw: { id: 'velvet_paw', name: 'Velvet Paw', type: 'save', rank: 'SS', cost: 10, mult: 1.42, hold: true, owner: 'gk11', signature: true, anim: 'save', color: '#e0a0c0', desc: 'SIGNATURE. A save (x1.42) so soft that the ball stays where it is.' },
  pounce: { id: 'pounce', name: 'Pounce', type: 'rush', rank: 'SSS', cost: 10, mult: 1.51, owner: 'gk11', signature: true, anim: 'punch', color: '#ffb050', desc: 'SIGNATURE. Auto-used when he comes out for a ball in the box: one leap (x1.51).' },
  nine_lives: { id: 'nine_lives', name: 'Nine Lives', type: 'save', rank: 'UR', cost: 18, mult: 1.6, owner: 'gk11', signature: true, anim: 'save', color: '#ffe08a', desc: 'SIGNATURE. Beaten eight times, and still there (x1.6).' },
  mountain_palm: { id: 'mountain_palm', name: 'Mountain Palm', type: 'save', rank: 'SS', cost: 14, mult: 1.42, hold: true, owner: 'gk10', signature: true, anim: 'save', color: '#c8a878', desc: 'SIGNATURE. A save (x1.42) that closes over the ball: it never comes back into play.' },
  atlas_stand: { id: 'atlas_stand', name: 'Atlas Stand', type: 'save', rank: 'SSS', cost: 16, mult: 1.51, owner: 'gk10', signature: true, anim: 'save', color: '#90b0d8', desc: 'SIGNATURE. He has held up heavier things (x1.51).' },
  colossus_fist: { id: 'colossus_fist', name: 'Colossus Fist', type: 'rush', rank: 'SSS', cost: 13, mult: 1.51, owner: 'gk10', signature: true, anim: 'punch', color: '#ff9060', desc: 'SIGNATURE. Auto-used when he comes out for a ball in the box (x1.51).' },
  siege_ball: { id: 'siege_ball', name: 'Siege Ball', type: 'pass', rank: 'SS', cost: 10, mult: 1.45, cmd: 'long', owner: 'df14', signature: true, anim: 'siege', color: '#d0a070', desc: 'SIGNATURE. Launches a long ball over the walls (x1.45).' },
  drawbridge: { id: 'drawbridge', name: 'Drawbridge', type: 'tackle', rank: 'SSS', cost: 11, mult: 1.62, owner: 'df14', signature: true, anim: 'charge', color: '#d8b080', desc: 'SIGNATURE. Auto-used when tackling (x1.62): nobody crosses.' },
  portcullis: { id: 'portcullis', name: 'Portcullis', type: 'air', rank: 'SSS', cost: 11, mult: 1.51, owner: 'df14', signature: true, anim: 'wall', color: '#a8b0c0', desc: 'SIGNATURE. Auto-used when he goes up for an air duel (x1.51).' },
  night_run: { id: 'night_run', name: 'Night Run', type: 'dribble', rank: 'SS', cost: 10, mult: 1.65, owner: 'df15', signature: true, anim: 'night', color: '#8090e0', desc: 'SIGNATURE. Lights out, and he is gone (x1.65).' },
  total_eclipse: { id: 'total_eclipse', name: 'Total Eclipse', type: 'block', rank: 'SSS', cost: 12, mult: 1.51, owner: 'df15', signature: true, anim: 'wall', color: '#7060b0', desc: 'SIGNATURE. Auto-used when blocking (x1.51): the goal goes dark.' },
  shadow_step: { id: 'shadow_step', name: 'Shadow Step', type: 'intercept', rank: 'UR', cost: 11, mult: 1.65, owner: 'df15', signature: true, anim: 'sense', color: '#a090ff', desc: 'SIGNATURE. Auto-used when intercepting (x1.65): he was standing in your shadow all along.' },
  tango_for_two: { id: 'tango_for_two', name: 'Tango for Two', type: 'pass', rank: 'SS', cost: 10, mult: 1.6, cmd: 'wall', owner: 'mf16', signature: true, anim: 'tango', color: '#ff6a7a', desc: 'SIGNATURE. A 1-2 in perfect step (x1.6).' },
  carnival_shot: { id: 'carnival_shot', name: 'Carnival Shot', type: 'shoot', rank: 'SSS', cost: 35, mult: 1.51, gkResist: 0.96, owner: 'mf16', signature: true, anim: 'carnival', color: '#ffd050', desc: 'SIGNATURE. Drums, feathers and a goal (x1.51): the keeper is 4% weaker.' },
  last_waltz: { id: 'last_waltz', name: 'Last Waltz', type: 'low', rank: 'UR', cost: 11, mult: 1.85, cmds: ['dummy'], owner: 'mf16', signature: true, anim: 'waltz', color: '#f0b0ff', desc: 'SIGNATURE. Low ball: lets it run and turns the marker round (x1.85).' },
  high_note: { id: 'high_note', name: 'High Note', type: 'pass', rank: 'SS', cost: 11, mult: 1.45, cmd: 'long', height: 'high', serve: 1.2, owner: 'mf15', signature: true, anim: 'note', color: '#ffe0a0', desc: 'SIGNATURE. A long ball (x1.45) that always arrives HIGH; the receiver is 20% stronger.' },
  crescendo: { id: 'crescendo', name: 'Crescendo', type: 'shoot', rank: 'SSS', cost: 35, mult: 1.51, owner: 'mf15', signature: true, anim: 'crescendo', color: '#ff90b0', desc: 'SIGNATURE. Louder with every yard (x1.51).' },
  symphony: { id: 'symphony', name: 'Symphony', type: 'pass', rank: 'UR', cost: 12, mult: 1.75, cmd: 'wall', serve: 1.15, owner: 'mf15', signature: true, anim: 'symphony', color: '#b0a0ff', desc: 'SIGNATURE. A 1-2 (x1.75) for full orchestra. In the box the runner is 15% stronger.' },
  afterburner: { id: 'afterburner', name: 'Afterburner', type: 'dribble', rank: 'SS', cost: 11, mult: 1.65, owner: 'fw15', signature: true, anim: 'afterburn', color: '#ff6a30', desc: 'SIGNATURE. Leaves scorch marks (x1.65).' },
  solar_flare: { id: 'solar_flare', name: 'Solar Flare', type: 'shoot', rank: 'SSS', cost: 35, mult: 1.51, gkResist: 0.96, owner: 'fw15', signature: true, anim: 'flare', color: '#ffc040', desc: 'SIGNATURE. Straight out of the sun (x1.51): the keeper is 4% weaker.' },
  comet_header: { id: 'comet_header', name: 'Comet Header', type: 'high', rank: 'UR', cost: 45, mult: 1.6, cmds: ['header'], owner: 'fw15', signature: true, anim: 'comet', color: '#80d8ff', desc: 'SIGNATURE. High ball: a header with a tail of ice (x1.6).' },
  haunting_step: { id: 'haunting_step', name: 'Haunting Step', type: 'dribble', rank: 'SS', cost: 10, mult: 1.65, owner: 'fw16', signature: true, anim: 'haunt', color: '#90f0d0', desc: 'SIGNATURE. Something cold just went past (x1.65).' },
  poltergeist: { id: 'poltergeist', name: 'Poltergeist', type: 'low', rank: 'SSS', cost: 35, mult: 1.51, cmds: ['first'], gkResist: 0.95, owner: 'fw16', signature: true, anim: 'polter', color: '#b0ffd8', desc: 'SIGNATURE. Low ball: it moves by itself (x1.51), the keeper is 5% weaker.' },
  ghost_train: { id: 'ghost_train', name: 'Ghost Train', type: 'shoot', rank: 'UR', cost: 45, mult: 1.6, blockResist: 0.8, owner: 'fw16', signature: true, anim: 'train', color: '#a0c8b8', desc: 'SIGNATURE. Does not stop at any station (x1.6): blocks are 20% weaker.' },
  ...nationalSkills(RANKS), // the stars of the national squads
  // ---- only bosses and mystery players know these: never sold, taught or collected ----
  iron_palm:     { id: 'iron_palm',     name: 'Iron Palm',     type: 'save', rank: 'SS',    cost: 18, mult: 1.42, boss: true, hold: true, anim: 'save', color: '#c9d2dc', desc: 'BOSS SKILL. A save (x1.42) that never lets the ball go.' },
  rising_wall:   { id: 'rising_wall',   name: 'Rising Wall',   type: 'block', rank: 'SS',   cost: 14, mult: 1.42,  boss: true, anim: 'wall', color: '#d8a26a', desc: 'BOSS SKILL. A wall grows out of the pitch in front of the shot (x1.42).' },
  life_drain:    { id: 'life_drain',    name: 'Life Drain',    type: 'tackle', rank: 'S',  cost: 8,  mult: 1.3,  boss: true, drain: 14, anim: 'charge', color: '#7dff9a', desc: 'BOSS SKILL. A tackle (x1.3) that takes 14 Guts from its victim.' },
  twin_shot:     { id: 'twin_shot',     name: 'Twin Shot',     type: 'shoot', rank: 'S',   cost: 22, mult: 1.33,  boss: true, twin: 0.72, anim: 'twin', color: '#ff6a8a', desc: 'BOSS SKILL. Two balls (x1.33): save the first and the second is on its way.' },
  mirror_step:   { id: 'mirror_step',   name: 'Mirror Step',   type: 'dribble', rank: 'SS', cost: 11,  mult: 1.6,  boss: true, anim: 'mirror', color: '#b9a4ff', desc: 'BOSS SKILL. Which one of him is real (x1.6)?' },
  shadow_swap:   { id: 'shadow_swap',   name: 'Shadow Swap',   type: 'pass', rank: 'SS', cmd: 'wall', cost: 11, mult: 1.6, boss: true, anim: 'swap', color: '#8a7dff', desc: 'BOSS SKILL. A 1-2 with his own shadow (x1.6).' },
  phantom_curl:  { id: 'phantom_curl',  name: 'Phantom Curl',  type: 'shoot', rank: 'SSS',    cost: 35, mult: 1.51, signature: true, blockResist: 0.8, gkResist: 0.95, anim: 'phantom', color: '#ffc84a', desc: 'SIGNATURE. Bends past blockers and keeper alike.' },
};

// Signature skills by the star they belong to
export const OWNED = {};
for (const s of Object.values(SKILLS)) if (s.owner) (OWNED[s.owner] ??= []).push(s.id);

// The pool for shops, events, free skills and opponents.
export const SKILL_LIST = Object.values(SKILLS).filter((s) => !s.signature && !s.boss);
export const BOSS_SKILLS = Object.values(SKILLS).filter((s) => s.boss);
// A player holds this many skills, whatever they are.
export const SKILL_SLOTS = 4;
// A Skill Coach raises the power of one skill of one player: `p.plus` lists the ids. `skillOf` = the skill as he plays it.
export const PLUS = 0.15;
export const PLUS_RANKED = 0.06; // where the power comes from the rank: not quite one rank
const RANKED = ['save', 'block', 'air', 'rush'];
export const plusOf = (s) => (isShotSkill(s) || RANKED.includes(s.type) ? PLUS_RANKED : PLUS);
const PLUSSED = Object.fromEntries(Object.values(SKILLS).map((s) => {
  const mult = Math.round((s.mult + plusOf(s)) * 100) / 100;
  return [s.id, { ...s, name: `${s.name} +`, mult, desc: s.desc.replace(`x${s.mult}`, `x${mult}`), plus: true }];
}));
export const skillOf = (p, id) => (p?.plus?.includes(id) ? PLUSSED : SKILLS)[id];
export const skillsOf = (p) => p.skills.map((id) => skillOf(p, id));
export const KEEPER_SKILLS = ['save', 'rush'];
export const RECV_SKILLS = ['high', 'low'];
export const SKILL_TYPE_COLOR = {
  shoot: '#ff7a5a', pass: '#6ad0ff', dribble: '#ffd24a',
  tackle: '#9cf07a', block: '#9cf07a', intercept: '#9cf07a', air: '#9cf07a', save: '#d28aff', rush: '#d28aff',
  high: '#ffb070', low: '#90f080',
};
