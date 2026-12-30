// Signature skills of the stars of the national squads (squads.js): what a country is known for, its animals, its old gods, and now
// and then a planet or a constellation. An epic has one of his own, a legendary two; nobody else can ever learn them.
// An entry: id, name, type, rank, owner, colour, what it says, [extras]. Power and Guts follow from type and rank, so that a new line
// needs no numbers. The drawing is in ui/emblems.js (icon and effect on the pitch), how it plays in ui/looks.js, both by the same id.
const COST = { save: { SS: 14, SSS: 16, UR: 18 }, rush: { SS: 11, SSS: 13, UR: 15 }, block: { SS: 14, SSS: 14, UR: 13 }, air: { SS: 11, SSS: 11, UR: 13 } };
const FREE = { // the types whose power is not that of the rank: [power, Guts]
  tackle: { SS: [1.6, 13] }, intercept: { SS: [1.6, 11] }, dribble: { SS: [1.65, 11], SSS: [1.75, 12] },
  pass: { SS: [1.42, 11], UR: [1.45, 11] }, wall: { SS: [1.6, 11] }, dummy: { SS: [1.7, 10] },
};
const HAS = [['blockResist', (v) => `blocks are ${v}% weaker`], ['gkResist', (v) => `the keeper is ${v}% weaker`]];
const WHEN = {
  tackle: 'Auto-used when tackling', intercept: 'Auto-used when intercepting', block: 'Auto-used when blocking', air: 'Auto-used when he goes up for an air duel',
  save: 'A save', rush: 'Auto-used when he comes out for a ball in the box',
  header: 'High ball: a header', volley: 'High ball: a volley', first: 'Low ball: a first-time shot', dummy: 'Low ball: a dummy',
  shoot: 'A shot', dribble: 'A dribble', wall: 'A 1-2', long: 'A long ball', pass: 'A pass',
};

const LIST = [
  // ---- Brazil ----
  ['macaw_dive', 'Macaw Dive', 'save', 'SS', 'gk_bra1', '#3fb4ff', 'all colours, all over the goal'],
  ['anaconda_coil', 'Anaconda Coil', 'tackle', 'SS', 'df_bra1', '#8fbf4a', 'the river has closed around you'],
  ['samba_storm', 'Samba Storm', 'dribble', 'SS', 'mf_bra1', '#ffb43a', 'the drums decide where he goes'],
  ['jaguar_shot', 'Jaguar Shot', 'shoot', 'SS', 'fw_bra1', '#f0a030', 'one leap out of the jungle', { blockResist: 0.85 }],
  // ---- Argentina ----
  ['glacier_wall', 'Glacier Wall', 'save', 'SS', 'gk_arg1', '#9fe0f8', 'Patagonia moves for nobody', { hold: true }],
  ['andes_condor', 'Andes Condor', 'intercept', 'SS', 'df_arg1', '#c8b8a0', 'he circles above the valley, and sees it all'],
  ['gaucho_lasso', 'Gaucho Lasso', 'pass', 'SS', 'mf_arg1', '#d8a860', 'the rope always finds its horn', { cmd: 'long', serve: 1.15 }],
  ['sun_of_may', 'Sun of May', 'shoot', 'SSS', 'mf_arg2', '#ffc93a', 'the face of the flag looks at the keeper', { gkResist: 0.95 }],
  ['milonga_step', 'Milonga Step', 'dribble', 'SS', 'mf_arg2', '#c83a5a', 'two steps, a pause, and you are on the floor'],
  ['southern_cross', 'Southern Cross', 'shoot', 'UR', 'fw_arg1', '#9fd0ff', 'five stars that point at the goal', { blockResist: 0.85 }],
  ['puma_pounce', 'Puma Pounce', 'low', 'SS', 'fw_arg1', '#d09050', 'nobody hears it coming', { cmds: ['first'], gkResist: 0.95 }],
  // ---- France ----
  ['gargoyle_perch', 'Gargoyle Perch', 'save', 'SS', 'gk_fra1', '#a0a8b8', 'stone wakes up at night'],
  ['musketeer_lunge', 'Musketeer Lunge', 'tackle', 'SS', 'df_fra1', '#6a9aff', 'all for one, and one for the ball'],
  ['rooster_rush', 'Rooster Rush', 'dribble', 'SS', 'mf_fra1', '#ff6a4a', 'up before the defence is awake'],
  ['tower_of_light', 'Tower of Light', 'high', 'SS', 'fw_fra1', '#ffd98a', 'from the top of Paris', { cmds: ['header'], blockResist: 0.85 }],
  ['sun_king', 'Sun King', 'shoot', 'UR', 'fw_fra2', '#ffd24a', 'the pitch, it is he', { gkResist: 0.95 }],
  ['fleur_royale', 'Fleur Royale', 'pass', 'SS', 'fw_fra2', '#8aa0ff', 'by order of the court', { cmd: 'wall', serve: 1.15 }],
  // ---- Germany ----
  ['iron_eagle', 'Iron Eagle', 'intercept', 'SS', 'df_ger1', '#c0c8d4', 'the shadow is there before the ball'],
  ['clockwork_pass', 'Clockwork Pass', 'pass', 'SS', 'mf_ger1', '#d8b060', 'on time, to the millimetre', { serve: 1.15 }],
  ['black_forest_wolf', 'Black Forest Wolf', 'shoot', 'SS', 'fw_ger1', '#8a9ac0', 'it comes out of the trees at full speed', { blockResist: 0.85 }],
  ['autobahn_express', 'Autobahn Express', 'shoot', 'UR', 'mf_ger2', '#ff5a3a', 'no speed limit', { zoneMin: 1 }],
  ['quadriga_charge', 'Quadriga Charge', 'dribble', 'SS', 'mf_ger2', '#7ad0b0', 'the horses of the gate come down'],
  // ---- Spain ----
  ['toro_charge', 'Toro Charge', 'tackle', 'SS', 'df_esp1', '#c85a3a', 'you waved the red shirt yourself'],
  ['flamenco_turn', 'Flamenco Turn', 'dribble', 'SS', 'mf_esp1', '#ff4a6a', 'a stamp, a turn, silence'],
  ['matador_veil', "Matador's Veil", 'low', 'SS', 'fw_esp1', '#e8303a', 'the bull runs through the cape', { cmds: ['dummy'] }],
  ['silver_armada', 'Silver Armada', 'pass', 'UR', 'mf_esp2', '#b8d0e8', 'a fleet of one ball, straight through the line', { through: true }],
  ['guitar_solo', 'Guitar Solo', 'pass', 'SS', 'mf_esp2', '#e0903a', 'six strings, two men', { cmd: 'wall', serve: 1.15 }],
  ['taurus_strike', 'Taurus Strike', 'shoot', 'UR', 'fw_esp2', '#ff9a5a', 'the bull among the stars lowers its horns', { blockResist: 0.8 }],
  ['estoque_volley', 'Estoque Volley', 'high', 'SS', 'fw_esp2', '#d8e0f0', 'the last thrust of the afternoon', { cmds: ['volley'], gkResist: 0.95 }],
  // ---- England ----
  ['tower_raven', 'Tower Raven', 'save', 'SS', 'gk_eng1', '#7a86b8', 'while it stays, the goal stands'],
  ['bulldog_bite', 'Bulldog Bite', 'tackle', 'SS', 'df_eng1', '#d8b088', 'it does not let go'],
  ['round_table', 'Round Table', 'pass', 'SS', 'mf_eng1', '#c89a5a', 'every knight has his seat', { cmd: 'wall', serve: 1.15 }],
  ['excalibur', 'Excalibur', 'shoot', 'UR', 'mf_eng2', '#9fe8ff', 'only one could pull it out of the stone', { blockResist: 0.85 }],
  ['big_ben_cross', 'Big Ben Cross', 'pass', 'SS', 'mf_eng2', '#e8c870', 'it arrives on the stroke', { cmd: 'long', height: 'high', serve: 1.2 }],
  ['three_lions', 'Three Lions', 'shoot', 'UR', 'fw_eng1', '#ffb83a', 'one for the ball, two for the keeper', { gkResist: 0.95 }],
  ['sherwood_arrow', 'Sherwood Arrow', 'shoot', 'SS', 'fw_eng1', '#7ac860', 'splits the arrow that is already there', { zoneMin: 1 }],
  // ---- Italy ----
  ['colosseum_stand', 'Colosseum Stand', 'save', 'SS', 'gk_ita1', '#e0c090', 'it has seen harder fights'],
  ['venetian_mask', 'Venetian Mask', 'dribble', 'SS', 'mf_ita1', '#d080ff', 'who was that man?'],
  ['vesuvius', 'Vesuvius', 'shoot', 'UR', 'fw_ita1', '#ff6a2a', 'it was only asleep', { blockResist: 0.85 }],
  ['jupiter_rising', 'Jupiter Rising', 'high', 'SSS', 'fw_ita1', '#e8a878', 'the king of the gods, and of the planets', { cmds: ['volley'] }],
  // ---- Netherlands ----
  ['windmill_sweep', 'Windmill Sweep', 'tackle', 'SS', 'df_ned1', '#ff9a4a', 'four sails, one leg'],
  ['flying_dutchman', 'Flying Dutchman', 'pass', 'UR', 'mf_ned1', '#8af0d8', 'a ghost ship sails through them all', { through: true }],
  ['tulip_waltz', 'Tulip Waltz', 'dribble', 'SS', 'mf_ned1', '#ff7ab0', 'a field in bloom, and he is behind it'],
  // ---- Portugal ----
  ['kraken_arms', 'Kraken Arms', 'save', 'SS', 'gk_por1', '#c070d8', 'eight of them', { hold: true }],
  ['navigators_eye', "Navigator's Eye", 'intercept', 'SS', 'df_por1', '#e8c060', 'he had it on the map before it was played'],
  ['nazare_wave', 'Nazare Wave', 'shoot', 'UR', 'fw_por1', '#3aa8e8', 'thirty metres high', { blockResist: 0.8 }],
  ['adamastor', 'Adamastor', 'high', 'SS', 'fw_por1', '#8090b0', 'the giant of the cape rises from the storm', { cmds: ['header'], blockResist: 0.85 }],
  // ---- Norway ----
  ['odins_punishment', "Odin's Punishment", 'shoot', 'SS', 'mf_nor1', '#a8b8ff', 'the spear that never misses', { gkResist: 0.95 }],
  // ---- Japan ----
  ['samurai_cut', 'Samurai Cut', 'tackle', 'SS', 'df_jpn1', '#ff5a5a', 'the blade is back before you feel it'],
  ['ninja_shadow', 'Ninja Shadow', 'dribble', 'SS', 'mf_jpn1', '#8a90ff', 'smoke, and four of him'],
  ['ryujin_shot', 'Ryujin Shot', 'shoot', 'SS', 'fw_jpn1', '#4ad0c0', 'the dragon god leaves the sea', { blockResist: 0.85 }],
  // ---- South Korea ----
  ['turtle_ship', 'Turtle Ship', 'save', 'SS', 'gk_kor1', '#6ac08a', 'an iron roof with spikes on it'],
  ['taekwondo_kick', 'Taekwondo Kick', 'tackle', 'SS', 'df_kor1', '#f0f4ff', 'a black belt, and he only touches the ball'],
  ['idol_dance', 'Idol Dance', 'dribble', 'SS', 'mf_kor1', '#ff7ad8', 'the whole crowd knows the steps'],
  ['tiger_shot', 'Tiger Shot', 'shoot', 'UR', 'fw_kor1', '#ff9a2a', 'the tiger comes down from Mount Baekdu', { blockResist: 0.85 }],
  ['encore', 'Encore', 'high', 'SS', 'fw_kor1', '#b08aff', 'lights, camera, volley', { cmds: ['volley'], gkResist: 0.95 }],
  // ---- Russia ----
  ['general_winter', 'General Winter', 'save', 'SS', 'gk_rus1', '#c0e8ff', 'every attack freezes in the end'],
  ['bear_hug', 'Bear Hug', 'tackle', 'SS', 'df_rus1', '#b07a4a', 'he only wants the ball'],
  ['swan_lake', 'Swan Lake', 'dribble', 'SS', 'mf_rus1', '#e8f0ff', 'thirty-two turns on one leg'],
  ['firebird', 'Firebird', 'shoot', 'UR', 'fw_rus1', '#ff7a2a', 'one feather lights up the night', { gkResist: 0.95 }],
  ['cosmonaut_leap', 'Cosmonaut Leap', 'high', 'SS', 'fw_rus1', '#ff5a4a', 'first man up there', { cmds: ['header'], blockResist: 0.85 }],
  // ---- Nigeria ----
  ['elephant_stand', 'Elephant Stand', 'save', 'SS', 'gk_nga1', '#a8b0c0', 'try to walk past it'],
  ['talking_drum', 'Talking Drum', 'pass', 'SS', 'mf_nga1', '#d08040', 'only his partner understands the message', { cmd: 'wall', serve: 1.15 }],
  ['shangos_thunder', "Shango's Thunder", 'shoot', 'UR', 'fw_nga1', '#ff5a6a', 'the double axe of the god of storms', { blockResist: 0.85 }],
  ['cheetah_sprint', 'Cheetah Sprint', 'dribble', 'SS', 'fw_nga1', '#f0c050', 'from nothing to gone in three steps'],
  // ---- Senegal ----
  ['baobab', 'Baobab', 'block', 'SS', 'df_sen1', '#a88050', 'a thousand years, and never moved'],
  ['dakar_rally', 'Dakar Rally', 'dribble', 'SS', 'mf_sen1', '#e0b060', 'dust is all you see of him'],
  ['lion_of_teranga', 'Lion of Teranga', 'shoot', 'UR', 'fw_sen1', '#5ad07a', 'the king is at home here', { gkResist: 0.95 }],
  ['harmattan', 'Harmattan', 'shoot', 'SS', 'fw_sen1', '#e8c890', 'the desert wind bends it twice', { blockResist: 0.85 }],
  // ---- United States ----
  ['bison_charge', 'Bison Charge', 'rush', 'SS', 'gk_usa1', '#a87048', 'the prairie shakes'],
  ['linebacker', 'Linebacker', 'tackle', 'SS', 'df_usa1', '#5a8af0', 'wrong kind of football, right kind of tackle'],
  ['moon_landing', 'Moon Landing', 'shoot', 'UR', 'fw_usa1', '#d8dcf0', 'one small step for him', { zoneMin: 1 }],
  ['slam_dunk', 'Slam Dunk', 'high', 'SS', 'fw_usa1', '#ff8a3a', 'he hangs up there and waits', { cmds: ['header'], blockResist: 0.85 }],
  // ---- Mexico ----
  ['lucha_mask', 'Lucha Mask', 'rush', 'SS', 'gk_mex1', '#4ab0ff', 'from the top rope'],
  ['sun_stone', 'Sun Stone', 'block', 'SS', 'df_mex1', '#d8b878', 'twenty-four tons with a face'],
  ['feathered_serpent', 'Feathered Serpent', 'dribble', 'SS', 'mf_mex1', '#3ad08a', 'Quetzalcoatl never moves in a straight line'],
  // ---- Vietnam ----
  ['lotus_step', 'Lotus Step', 'dribble', 'SS', 'mf_vie1', '#ff9ac8', 'where he treads, the mud stays behind'],
  ['iron_horse', "Giong's Iron Horse", 'shoot', 'SS', 'fw_vie1', '#ff7a4a', 'it breathes fire and rides up to the sky', { blockResist: 0.85 }],
  // ---- Egypt ----
  ['sphinx_riddle', 'Sphinx Riddle', 'save', 'SS', 'gk_egy1', '#e8c070', 'answer it, or go home'],
  ['anubis_scale', "Anubis' Judgement", 'tackle', 'SS', 'df_egy1', '#8a70d8', 'he weighs the heart, and takes the ball'],
  ['eye_of_ra', 'Eye of Ra', 'shoot', 'UR', 'fw_egy1', '#ffc02a', 'the sun looks once, and burns', { gkResist: 0.95 }],
  ['pyramid_drop', 'Pyramid Drop', 'high', 'SS', 'fw_egy1', '#e0b868', 'four thousand years of weight behind it', { cmds: ['volley'], blockResist: 0.85 }],
  // ---- Greece ----
  ['medusa_gaze', 'Medusa Gaze', 'save', 'SS', 'gk_gre1', '#7ad080', 'the shot turns to stone', { hold: true }],
  ['spartan_shield', 'Spartan Shield', 'block', 'SS', 'df_gre1', '#d8903a', 'three hundred would be too many'],
  ['ultimate_mars', 'Ultimate Mars', 'shoot', 'UR', 'fw_gre1', '#ff4a2a', 'Ares throws his own planet', { blockResist: 0.8 }],
  ['pegasus_flight', 'Pegasus Flight', 'dribble', 'SSS', 'fw_gre1', '#c8d8ff', 'four hooves and none of them on the grass'],
];

export function nationalSkills(RANKS) {
  return Object.fromEntries(LIST.map(([id, name, type, rank, owner, color, line, more = {}]) => {
    const cmd = more.cmds?.[0], kind = more.cmd === 'wall' ? 'wall' : cmd === 'dummy' ? 'dummy' : type;
    const [mult, cost] = FREE[kind]?.[rank] ?? [RANKS[rank].mult, COST[type]?.[rank] ?? RANKS[rank].cost];
    const notes = [
      ...HAS.filter(([k]) => more[k]).map(([k, say]) => say(Math.round(100 * (1 - more[k])))),
      more.hold && 'the ball never comes back into play', more.zoneMin && 'works from midfield', more.through && 'it finds the gap for a runner',
      more.height && `always arrives ${more.height.toUpperCase()}`, more.serve && `in the box the receiver is ${Math.round(100 * (more.serve - 1))}% stronger`,
    ].filter(Boolean);
    const desc = `SIGNATURE. ${WHEN[cmd ?? more.cmd ?? type]} (x${mult})${notes.length ? `: ${notes.join(', ')}` : ''}. ${line[0].toUpperCase()}${line.slice(1)}${/[?!]$/.test(line) ? '' : '.'}`;
    const anim = { save: 'save', rush: 'punch', block: 'wall', air: 'wall', tackle: 'charge', intercept: 'sense' }[type] ?? id;
    return [id, { id, name, type, rank, cost, mult, ...more, owner, signature: true, national: true, anim, color, desc }];
  }));
}
