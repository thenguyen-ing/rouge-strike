// Mystery players: the opponents of ordinary, elite and wager matches. They are nobody from the player list: every match
// makes them up from the difficulty of that point of the run (`mysteryTeam` in engine/mystery.js).
// `k`: factors on the PROFILE stats of the position, about even overall, so that a type changes how he plays and not how
// strong he is. `box`: special in the box. `skills`: what he may know, the likeliest first.
export const MYSTERY_TYPES = {
  GK: [
    { id: 'Shot Stopper', k: { cat: 1.05, pun: 0.95 }, skills: ['quick_hands', 'safe_hands', 'angle_cut', 'super_save', 'aurora_save', 'event_horizon'] },
    { id: 'Fist Fighter', k: { cat: 0.95, pun: 1.05 }, skills: ['flying_punch', 'quick_hands', 'sky_hook', 'super_save', 'aurora_save'] },
  ],
  DF: [
    { id: 'Stopper', k: { tac: 1.07, int: 0.94 }, skills: ['shoulder_charge', 'slide_tackle', 'bear_trap'] },
    { id: 'Wall', k: { blk: 1.08, spd: 0.94 }, box: 'high', skills: ['shin_block', 'iron_wall', 'sky_guard', 'steel_curtain', 'cloud_breaker'] },
    { id: 'Reader', k: { int: 1.08, blk: 0.95, pas: 1.1 }, skills: ['lane_reader', 'sixth_sense', 'hawk_eye'] },
  ],
  MF: [
    { id: 'Playmaker', k: { pas: 1.07, tec: 1.05, tac: 0.92 }, skills: ['laser_pass', 'through_pass', 'one_two', 'skimming_cross', 'satellite_pass'] },
    { id: 'Runner', k: { dri: 1.07, spd: 1.06, pas: 0.95 }, skills: ['body_feint', 'step_over', 'one_two', 'elastico', 'mirage_run'] },
    { id: 'Crosser', k: { pas: 1.05, dri: 0.97 }, skills: ['rising_cross', 'skimming_cross', 'scoop_pass'] },
    { id: 'Anchor', k: { tac: 1.18, int: 1.12, dri: 0.94, sho: 0.85 }, skills: ['shoulder_charge', 'lane_reader', 'laser_pass'] },
  ],
  FW: [
    { id: 'Sniper', k: { sho: 1.05, dri: 0.94 }, skills: ['curve_shot', 'knuckle_shot', 'drive_shot', 'long_shot', 'dipping_shot', 'sonic_shot', 'supernova', 'big_bang'] },
    { id: 'Target Man', k: { pow: 1.08, blk: 1.6, spd: 0.92 }, box: 'high', skills: ['diving_header', 'glancing_header', 'chest_turn', 'bicycle_kick', 'power_volley', 'falcon_volley'] },
    { id: 'Poacher', k: { spd: 1.06, pow: 0.96 }, box: 'low', skills: ['sliding_finish', 'tap_in', 'ghost_dummy', 'heel_flick', 'curve_shot', 'razor_finish', 'sonic_shot'] },
    { id: 'Dribbler', k: { dri: 1.12, sho: 0.96 }, skills: ['body_feint', 'step_over', 'curve_shot', 'elastico', 'rainbow_flick', 'mirage_run', 'sonic_shot'] },
  ],
};

// How many skills the whole team knows, by stage; an elite knows `elite` more, and from level `hard` on everybody one more.
// `perMan`: the most one of them knows, by stage. `box`: his bonus in the box, first and last stage.
// The best rank an opponent's skill can have, by stage; one more for elites and bosses.
export const OPP_RANK = ['B', 'A', 'S', 'SS', 'SSS'];

export const MYSTERY_SKILLS = { team: [1, 2, 3, 5, 7], elite: 2, hard: 5, perMan: [1, 1, 2, 2, 3], box: [0.08, 0.2] };
