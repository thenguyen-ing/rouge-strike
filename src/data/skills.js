// type: shoot | pass | dribble (attack, chosen from the menu)
//       high | low (attack, for a ball received in the box; `cmds` = the reception commands it can be used with)
//       tackle | block | intercept | air (defence, auto-used when the matching command is chosen)
//       save | rush (keeper: auto-used when he faces a shot / when he comes out for a ball in the box)
// Pass skills: `cmd` = the command they belong to (default 'pass'), `height` = how the ball reaches the box whatever
// the pass looks like, `lob` = it flies over people, `range` = how far, `serve` = what the receiver adds in the box.
// gkResist / blockResist < 1: the keeper / blocker is that much weaker against the shot.
// anim: how the UI plays it (shots: shot_timeline.js + shot_anim.js, the rest: match_anim.js). Every attacking skill has its own.
// signature: belongs to one epic or legendary player; never sold, taught, rolled as a free skill or forgotten.
// hold: a save after which the ball never comes back into play.
// cost = Guts spent (about a quarter dearer than at first: nobody should get through a match on skills alone). mult = power multiplier on top of the stat.
export const SKILLS = {
  drive_shot:    { id: 'drive_shot',    name: 'Drive Shot',    type: 'shoot',    cost: 19, mult: 1.35, price: 40, anim: 'drive', color: '#ff7a3a', desc: 'Powerful, fast shot (x1.35 Shot).' },
  curve_shot:    { id: 'curve_shot',    name: 'Curve Shot',    type: 'shoot',    cost: 15, mult: 1.2,  price: 35, blockResist: 0.8, anim: 'curve', color: '#5ad0ff', desc: 'Bends around blockers (blocks are 20% weaker).' },
  power_volley:  { id: 'power_volley',  name: 'Power Volley',  type: 'shoot',    cost: 25, mult: 1.6,  price: 55, anim: 'volley', color: '#f4f06a', desc: 'Huge power (x1.6), costs a lot of Guts.' },
  long_shot:     { id: 'long_shot',     name: 'Long Shot',     type: 'shoot',    cost: 18, mult: 1.15, zoneMin: 1, price: 40, anim: 'long', color: '#c08aff', desc: 'Shoot from midfield or the attacking third.' },
  through_pass:  { id: 'through_pass',  name: 'Through Pass',  type: 'pass',     cost: 13, mult: 1.15, through: true, price: 40, anim: 'through', color: '#6ad0ff', desc: 'Pinpoint pass into space: longer range, runner sprints onto it.' },
  one_two:       { id: 'one_two',       name: 'One-Two',       type: 'pass', cmd: 'wall',     cost: 10,  mult: 1.4,  price: 30, anim: 'wall', color: '#6ad0ff', desc: 'Boosts your 1-2 wall pass (x1.4).' },
  step_over:     { id: 'step_over',     name: 'Step Over',     type: 'dribble',  cost: 10,  mult: 1.4,  price: 30, anim: 'stepover', color: '#ffd24a', desc: 'Fake out the defender (x1.4 Dribble).' },
  rainbow_flick: { id: 'rainbow_flick', name: 'Rainbow Flick', type: 'dribble',  cost: 18, mult: 1.8,  price: 50, anim: 'rainbow', color: '#ff8ad8', desc: 'Nearly unstoppable dribble (x1.8).' },
  slide_tackle:  { id: 'slide_tackle',  name: 'Slide Tackle',  type: 'tackle',   cost: 13, mult: 1.5,  price: 35, anim: 'slide', color: '#9cf07a', desc: 'Auto-used when this player tackles.' },
  iron_wall:     { id: 'iron_wall',     name: 'Iron Wall',     type: 'block',    cost: 15, mult: 1.4,  price: 35, anim: 'wall', color: '#9cf07a', desc: 'Auto-used when this player blocks.' },
  sixth_sense:   { id: 'sixth_sense',   name: 'Sixth Sense',   type: 'intercept', cost: 11, mult: 1.45, price: 35, anim: 'sense', color: '#9cf07a', desc: 'Auto-used when this player intercepts.' },
  super_save:    { id: 'super_save',    name: 'Super Save',    type: 'save',     cost: 19, mult: 1.5,  price: 50, anim: 'save', color: '#d28aff', desc: 'Goalkeeper: auto-used when facing a shot.' },
  quick_hands:   { id: 'quick_hands',   name: 'Quick Hands',   type: 'save',     cost: 10,  mult: 1.25, price: 30, anim: 'save', color: '#d28aff', desc: 'Goalkeeper: cheap save boost.' },
  angle_cut:     { id: 'angle_cut',     name: 'Angle Cut',     type: 'save',     cost: 14, mult: 1.35, price: 40, anim: 'save', color: '#b0a0ff', desc: 'Goalkeeper: rushes out to close the angle.' },
  knuckle_shot:  { id: 'knuckle_shot',  name: 'Knuckle Shot',  type: 'shoot',    cost: 16, mult: 1.12, price: 40, gkResist: 0.85, anim: 'knuckle', color: '#9affe0', desc: 'Wobbles in the air (the keeper is 15% weaker).' },
  laser_pass:    { id: 'laser_pass',    name: 'Laser Pass',    type: 'pass',     cost: 9,  mult: 1.3,  price: 30, anim: 'laser', color: '#8affff', desc: 'A hard, flat pass (x1.3) that is tough to cut out.' },
  body_feint:    { id: 'body_feint',    name: 'Body Feint',    type: 'dribble',  cost: 5,  mult: 1.2,  price: 20, anim: 'feint', color: '#ffe08a', desc: 'A cheap dribble boost (x1.2).' },
  shoulder_charge: { id: 'shoulder_charge', name: 'Shoulder Charge', type: 'tackle', cost: 6, mult: 1.25, price: 25, anim: 'charge', color: '#c8f07a', desc: 'Auto-used when this player tackles. Cheap.' },
  lane_reader:   { id: 'lane_reader',   name: 'Lane Reader',   type: 'intercept', cost: 6, mult: 1.25, price: 25, anim: 'sense', color: '#7af0b0', desc: 'Auto-used when this player intercepts. Cheap.' },

  // ---- crosses: the ball always arrives high, or always low ----
  rising_cross:   { id: 'rising_cross',   name: 'Rising Cross',   type: 'pass', cmd: 'long', cost: 11, mult: 1.35, height: 'high', serve: 1.15, price: 40, anim: 'cross', color: '#8ad8ff', desc: 'A long ball that always arrives HIGH in the box; the receiver is 15% stronger.' },
  skimming_cross: { id: 'skimming_cross', name: 'Skimming Cross', type: 'pass', cost: 11, mult: 1.3, height: 'low', range: 66, serve: 1.15, price: 40, anim: 'skim', color: '#a0f0c0', desc: 'A long, hard ball along the ground. Always arrives LOW in the box; the receiver is 15% stronger.' },
  scoop_pass:     { id: 'scoop_pass',     name: 'Scoop Pass',     type: 'pass', cost: 8, mult: 1.15, height: 'high', lob: true, price: 30, anim: 'scoop', color: '#ffc0e0', desc: 'Chips a short pass over the defenders. Always arrives HIGH in the box.' },
  lofted_one_two: { id: 'lofted_one_two', name: 'Lofted One-Two', type: 'pass', cmd: 'wall', cost: 11, mult: 1.25, height: 'high', serve: 1.1, price: 35, anim: 'loft', color: '#ffd0a0', desc: 'A 1-2 (x1.25) whose return ball always comes back HIGH; the runner is 10% stronger in the box.' },

  // ---- high balls in the box ----
  diving_header:  { id: 'diving_header',  name: 'Diving Header',  type: 'high', cmds: ['header'], cost: 11,  mult: 1.35, price: 35, anim: 'diving', color: '#ffb070', desc: 'High ball: a header (x1.35) with the whole body behind it.' },
  bicycle_kick:   { id: 'bicycle_kick',   name: 'Bicycle Kick',   type: 'high', cmds: ['volley'], cost: 21, mult: 1.6, gkResist: 0.92, price: 55, anim: 'bicycle', color: '#ffe060', desc: 'High ball: an overhead volley (x1.6) the keeper sees late.' },
  chest_turn:     { id: 'chest_turn',     name: 'Chest and Turn', type: 'high', cmds: ['trap'],   cost: 8,  mult: 1.5, price: 25, anim: 'cushion', color: '#90d0ff', desc: 'High ball: brings it down and turns away from the marker (x1.5).' },
  // ---- low balls in the box ----
  sliding_finish: { id: 'sliding_finish', name: 'Sliding Finish', type: 'low', cmds: ['first'], cost: 11,  mult: 1.35, price: 35, anim: 'sliding', color: '#90f080', desc: 'Low ball: slides in and turns it goalwards (x1.35).' },
  heel_flick:     { id: 'heel_flick',     name: 'Heel Flick',     type: 'low', cmds: ['first'], cost: 14, mult: 1.15, blockResist: 0.8, gkResist: 0.8, price: 45, anim: 'heel', color: '#e0a0ff', desc: 'Low ball: a backheel nobody expects (marker and keeper are 20% weaker).' },
  ghost_dummy:    { id: 'ghost_dummy',    name: 'Ghost Dummy',    type: 'low', cmds: ['dummy'], cost: 9,  mult: 1.55, price: 30, anim: 'ghost', color: '#c0c8ff', desc: 'Low ball: lets it run without a touch (x1.55).' },
  // ---- the defence in the box ----
  sky_guard:      { id: 'sky_guard',      name: 'Sky Guard',      type: 'air',  cost: 10,  mult: 1.4, price: 35, anim: 'wall', color: '#9cf0d0', desc: 'Auto-used when this player goes up for an air duel.' },
  flying_punch:   { id: 'flying_punch',   name: 'Flying Punch',   type: 'rush', cost: 11,  mult: 1.25, price: 40, anim: 'punch', color: '#ff9ad0', desc: 'Goalkeeper: auto-used when he comes out to clear a ball in the box.' },

  // ---- signatures of the epics: something of their own rather than sheer power ----
  absolute_zero:  { id: 'absolute_zero',  name: 'Absolute Zero',  type: 'save', cost: 14, mult: 1.55, signature: true, anim: 'save', color: '#8fe4ff', desc: 'SIGNATURE. Freezes the shot in front of the goal (x1.55).' },
  sky_somersault: { id: 'sky_somersault', name: 'Sky Somersault', type: 'rush', cost: 9,  mult: 1.4,  signature: true, anim: 'punch', color: '#ffb84a', desc: 'SIGNATURE. Auto-used when he comes out for a ball in the box (x1.4).' },
  vacuum_grip:    { id: 'vacuum_grip',    name: 'Vacuum Grip',    type: 'save', cost: 11,  mult: 1.4,  signature: true, hold: true, anim: 'save', color: '#b8a0ff', desc: 'SIGNATURE. A save (x1.4) that sticks: the ball never comes back into play.' },
  wrecking_ball:  { id: 'wrecking_ball',  name: 'Wrecking Ball',  type: 'tackle', cost: 15, mult: 1.6, signature: true, anim: 'charge', color: '#ff7a5a', desc: 'SIGNATURE. Auto-used when tackling (x1.6).' },
  checkmate:      { id: 'checkmate',      name: 'Checkmate',      type: 'intercept', cost: 10, mult: 1.6, signature: true, anim: 'sense', color: '#e8dcb0', desc: 'SIGNATURE. Auto-used when intercepting: he saw it three moves ago (x1.6).' },
  touchline_jet:  { id: 'touchline_jet',  name: 'Touchline Jet',  type: 'dribble', cost: 10, mult: 1.65, signature: true, anim: 'jet', color: '#7affc0', desc: 'SIGNATURE. Kicks it past him and outruns him (x1.65).' },
  telepathy:      { id: 'telepathy',      name: 'Telepathy',      type: 'pass', cmd: 'wall', cost: 11, mult: 1.65, signature: true, serve: 1.15, anim: 'mind', color: '#d89cff', desc: 'SIGNATURE. A 1-2 played without looking (x1.65). In the box the runner is 15% stronger.' },
  perpetual_motion: { id: 'perpetual_motion', name: 'Perpetual Motion', type: 'tackle', cost: 0, mult: 1.35, signature: true, anim: 'charge', color: '#ffb050', desc: 'SIGNATURE. Auto-used when tackling (x1.35). Costs no Guts.' },
  howitzer:       { id: 'howitzer',       name: 'Howitzer',       type: 'shoot', cost: 20, mult: 1.45, zoneMin: 1, signature: true, anim: 'howitzer', color: '#ff9440', desc: 'SIGNATURE. A long shot (x1.45), even from midfield.' },
  thunderstorm:   { id: 'thunderstorm',   name: 'Thunderstorm',   type: 'shoot', cost: 18, mult: 1.45, signature: true, gkResist: 0.92, anim: 'storm', color: '#8ab4ff', desc: 'SIGNATURE. Strikes like lightning (x1.45): the keeper is 8% weaker.' },
  vanishing_act:  { id: 'vanishing_act',  name: 'Vanishing Act',  type: 'dribble', cost: 11, mult: 1.7, signature: true, anim: 'vanish', color: '#c08aff', desc: 'SIGNATURE. Now you see him, now you do not (x1.7).' },
  battering_ram:  { id: 'battering_ram',  name: 'Battering Ram',  type: 'shoot', cost: 18, mult: 1.35, signature: true, blockResist: 0.6, anim: 'ram', color: '#d8a878', desc: 'SIGNATURE. Goes through anybody in the way (blocks are 40% weaker).' },
  falling_anvil:   { id: 'falling_anvil',   name: 'Falling Anvil',  type: 'high', cmds: ['header'], cost: 15, mult: 1.6, signature: true, blockResist: 0.85, anim: 'anvil', color: '#a8c4e8', desc: 'SIGNATURE. High ball: a header from above everybody (x1.6), hard to block.' },

  // ---- signatures of the legendaries ----
  titan_hands:   { id: 'titan_hands',   name: 'Titan Hands',   type: 'save',     cost: 18, mult: 1.7,  signature: true, anim: 'save', color: '#ffc84a', desc: 'SIGNATURE. Stops almost anything (x1.7).' },
  cat_reflex:    { id: 'cat_reflex',    name: 'Cat Reflex',    type: 'save',     cost: 8,  mult: 1.4,  signature: true, anim: 'save', color: '#ffc84a', desc: 'SIGNATURE. A strong save (x1.4) for very little Guts.' },
  great_wall:    { id: 'great_wall',    name: 'Great Wall',    type: 'block',    cost: 13, mult: 1.65, signature: true, anim: 'wall', color: '#ffc84a', desc: 'SIGNATURE. Auto-used when blocking (x1.65).' },
  clean_sweep:   { id: 'clean_sweep',   name: 'Clean Sweep',   type: 'tackle',   cost: 10,  mult: 1.65, signature: true, anim: 'sweep', color: '#ffc84a', desc: 'SIGNATURE. Auto-used when tackling (x1.65).' },
  eye_of_needle: { id: 'eye_of_needle', name: 'Eye of the Needle', type: 'pass', cost: 10,  mult: 1.4,  signature: true, through: true, anim: 'needle', color: '#ffc84a', desc: 'SIGNATURE. A through pass (x1.4) that finds any gap.' },
  whirlwind:    { id: 'whirlwind',    name: 'Whirlwind Spin', type: 'dribble', cost: 13, mult: 1.9,  signature: true, anim: 'whirl', color: '#ffc84a', desc: 'SIGNATURE. Spins past anyone (x1.9).' },
  meteor_strike: { id: 'meteor_strike', name: 'Meteor Strike', type: 'shoot',    cost: 23, mult: 1.65, signature: true, blockResist: 0.85, anim: 'meteor', color: '#ffc84a', desc: 'SIGNATURE. Colossal power (x1.65), hard to block.' },
  // ---- only bosses and mystery players know these: never sold, taught or collected ----
  iron_palm:     { id: 'iron_palm',     name: 'Iron Palm',     type: 'save',    cost: 18, mult: 1.45, boss: true, hold: true, anim: 'save', color: '#c9d2dc', desc: 'BOSS SKILL. A save (x1.45) that never lets the ball go.' },
  rising_wall:   { id: 'rising_wall',   name: 'Rising Wall',   type: 'block',   cost: 14, mult: 1.6,  boss: true, anim: 'wall', color: '#d8a26a', desc: 'BOSS SKILL. A wall grows out of the pitch in front of the shot (x1.6).' },
  life_drain:    { id: 'life_drain',    name: 'Life Drain',    type: 'tackle',  cost: 8,  mult: 1.3,  boss: true, drain: 14, anim: 'charge', color: '#7dff9a', desc: 'BOSS SKILL. A tackle (x1.3) that takes 14 Guts from its victim.' },
  twin_shot:     { id: 'twin_shot',     name: 'Twin Shot',     type: 'shoot',   cost: 20, mult: 1.2,  boss: true, twin: 0.8, anim: 'twin', color: '#ff6a8a', desc: 'BOSS SKILL. Two balls (x1.2): save the first and the second is on its way.' },
  mirror_step:   { id: 'mirror_step',   name: 'Mirror Step',   type: 'dribble', cost: 11,  mult: 1.6,  boss: true, anim: 'mirror', color: '#b9a4ff', desc: 'BOSS SKILL. Which one of him is real (x1.6)?' },
  shadow_swap:   { id: 'shadow_swap',   name: 'Shadow Swap',   type: 'pass', cmd: 'wall', cost: 11, mult: 1.6, boss: true, anim: 'swap', color: '#8a7dff', desc: 'BOSS SKILL. A 1-2 with his own shadow (x1.6).' },
  phantom_curl:  { id: 'phantom_curl',  name: 'Phantom Curl',  type: 'shoot',    cost: 18, mult: 1.35, signature: true, blockResist: 0.7, gkResist: 0.88, anim: 'phantom', color: '#ffc84a', desc: 'SIGNATURE. Bends past blockers and keeper alike.' },
};

// The pool for shops, events, free skills and opponents.
export const SKILL_LIST = Object.values(SKILLS).filter((s) => !s.signature && !s.boss);
export const BOSS_SKILLS = Object.values(SKILLS).filter((s) => s.boss);
// A player holds this many skills, whatever they are.
export const SKILL_SLOTS = 4;
// A Skill Coach raises the power of one skill of one player: `p.plus` lists the ids. `skillOf` = the skill as he plays it.
export const PLUS = 0.15;
const PLUSSED = Object.fromEntries(Object.values(SKILLS).map((s) => {
  const mult = Math.round((s.mult + PLUS) * 100) / 100;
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
