// Card mode: the bosses. Three for every stage; a run meets one of them (engine/cardmode/run.js), and it stands on the map from the first step on.
// BOSS_SKILLS belong to the whole team, not to a man: they cannot be learnt, bought, copied or switched off. late = only while their goal has that many HP or fewer.
// Keys: lowDraw (cards more a turn at 2 HP or less), sheet (Blocks more that a Block of theirs counts until they let a goal in), leash (cards you lose when they win the ball),
//   court (judgement when you pass without having played a card), plus (on their number in a duel), coin (judgement when your attack begins), foeKeep (cards more you keep),
//   bricks (at most so many, one for an attack of yours without a Shoot), gaps (a man drops back when one is beaten near goal), subject (a suit you cannot play), homework (cards for a special one of yours),
//   retry (as in SKILLS), tax (from that many cards on you put one down), fee (they draw for every card from that one on), bailiff (cards they take after their goal), steadyAll (nobody is stunned),
//   double (copies the last skill of yours), bait (your first card of an attack does nothing), cap (HP a Shoot costs at most), tribute (cards they draw if you give none), crown (HP more for their Shoot),
//   curse (every boss: a goal of theirs puts a curse into your deck, that many a match at most),
//   program, learn (a type works once a turn), surely (their judgements in their own turn succeed)
export const BOSS_SKILLS = {
  angry: { name: 'Last Stand', icon: 'supernova', lowDraw: 1, text: 'At 2 HP or less they draw 1 more card every turn.' },
  cleansheet: { name: 'Clean Sheet', icon: 'colossus_fist', sheet: 1, text: 'Until they let a goal in, every Block they play counts as 1 more.' },
  leash: { name: 'Off the Leash', icon: 'stampede', leash: 1, text: 'When they win the ball, you lose 1 card.' },
  fullcourt: { name: 'Full Court', icon: 'thunderstorm', court: true, judge: { good: ['red'], yes: 'Theirs', no: 'Play on', ask: 'Do they get to the pass?' }, text: 'You pass in front of a man of theirs without having played a card: judgement. Red, and it is theirs.' },
  house: { name: 'House Rules', icon: 'cursed_idol', plus: 2, text: 'In a duel of numbers their card counts 2 more.' },
  cointoss: { name: 'Coin Toss', icon: 'goal_clause', coin: true, judge: { good: ['red'], yes: 'Lose 1', no: 'Nothing', ask: 'Your attack begins: heads or tails?' }, text: 'Each attack of yours begins with a judgement. Red, and you lose 1 card.' },
  squeeze: { name: 'No Way Out', icon: 'mountain_palm', foeKeep: -1, text: 'You keep 1 card less after a turn, but never under 2.' },
  bricklayer: { name: 'Bricklayer', icon: 'rising_wall', bricks: 1, text: 'After an attack of yours without a Shoot a wall stands: one Block against your next Shoot.' },
  nogaps: { name: 'No Gaps', icon: 'falling_anvil', gaps: true, text: 'Once an attack, when you beat a man near goal, one from the middle takes his place.' },
  subject: { name: 'Subject of the Day', icon: 'skill_master', subject: true, text: 'Every turn of yours he names a suit: you cannot play it this turn.' },
  homework: { name: 'Homework', icon: 'maestro', homework: 1, text: 'Once a turn, when you play a special card, he draws 1 card.' },
  redpen: { name: 'Red Pen', icon: 'razor_finish', retry: true, text: 'Once a turn he may put a card of his in place of a judgement.' },
  incometax: { name: 'Income Tax', icon: 'tax_man', tax: 4, text: 'You begin a turn with 4 cards or more: put one down.' },
  latefee: { name: 'Late Fee', icon: 'rich_club', fee: 4, text: 'From your 4th card of a turn on, he draws 1 card for each.' },
  bailiff: { name: 'Bailiff', icon: 'sky_hammer', bailiff: 1, text: 'When he scores, he takes a card out of your hand.' },
  phantom: { name: 'Untouchable', icon: 'poltergeist', steadyAll: true, text: 'Their players are never stunned.' },
  bodydouble: { name: 'Body Double', icon: 'haunting_step', double: true, text: 'When your attack begins, they copy the skill of your team that worked last.' },
  seeme: { name: 'Now You See Me', icon: 'vanishing_act', late: 3, bait: true, text: 'At 3 HP or less, the first card you play in an attack does nothing.' },
  royalguard: { name: 'Royal Guard', icon: 'galacticos', cap: 1, text: 'A Shoot never costs him more than 1 HP.' },
  tribute: { name: 'Tribute', icon: 'talisman', tribute: 2, text: 'When your attack begins: give him a card, or he draws 2.' },
  crownjewels: { name: 'Crown Jewels', icon: 'solar_flare', late: 3, crown: 1, text: 'At 3 HP or less, his Shoots cost 1 HP more.' },
  program: { name: 'Program', icon: 'working_class', program: true, text: 'Your turn 1: draw 1 less. Turn 2: no special cards. Turn 3: they have a Block ready.' },
  learning: { name: 'Learning', icon: 'event_horizon', learn: true, text: 'The second card of the same type you play in a turn does nothing.' },
  badblood: { name: 'Bad Blood', icon: 'phantom_curl', curse: 2, text: 'When they score, a curse goes into your deck for the whole run. Twice a match at most.' },
  overclock: { name: 'Overclock', icon: 'big_bang', late: 3, surely: true, text: 'At 3 HP or less, its judgements in its own turn always succeed.' },
};
// aces: what they know by seat (keeper = 0), the first skill is who he is; everybody else is a mystery player. rules: BOSS_SKILLS, captain = the seat of the first Ace, whose face stands for them, hp = more or less than STAGES says,
// against: skills that help against him (measured: the same teams with and without them). Among three skills on offer in his stage there is always one of these.
export const BOSSES = [
  [
    { id: 'gus', name: 'Iron Gloves Gus', formation: '1-1-2', aces: { 0: ['gloves', 'claim'] }, rules: ['angry', 'cleansheet', 'badblood'], captain: 0, against: ['relay', 'captain', 'cardsharp', 'secondopinion', 'provoke', 'engine', 'hound', 'physio', 'frontfoot', 'blind'] },
    { id: 'milo', name: 'Mad Dog Milo', formation: '2-1-1', aces: { 4: ['bulldozer', 'quick'] }, rules: ['leash', 'fullcourt', 'badblood'], captain: 4, against: ['relay', 'provoke', 'cardsharp', 'cannon', 'secondopinion', 'enforcer', 'captain', 'reversal', 'conductor', 'tell'] },
    { id: 'lucky', name: 'Lady Lucky', formation: '1-2-1', aces: { 3: ['rollon', 'duel'] }, hp: 1, rules: ['house', 'cointoss', 'badblood'], captain: 3, against: ['cardsharp', 'enforcer', 'frontfoot', 'captain', 'secondopinion', 'relay', 'hound', 'provoke', 'offside', 'underdog'] },
  ], [
    { id: 'greatwall', name: 'The Great Wall', formation: '2-1-1', aces: { 1: ['wall', 'hound'], 4: ['cannon'] }, hp: -1, rules: ['squeeze', 'bricklayer', 'nogaps', 'badblood'], captain: 1, against: ['wrestler', 'provoke', 'cardsharp', 'underdog', 'matchboots', 'blind', 'relay', 'bulldozer', 'tell', 'cannon', 'secondopinion'] },
    { id: 'chalk', name: 'Professor Chalk', formation: '1-2-1', aces: { 3: ['secondopinion', 'palette'], 1: ['mirror'] }, rules: ['subject', 'homework', 'redpen', 'badblood'], captain: 3, against: ['physio', 'underdog', 'captain', 'engine', 'secondopinion', 'reversal', 'cardsharp', 'sweet', 'ironman', 'relay'] },
    { id: 'taxman', name: 'The Taxman', formation: '2-2-0', aces: { 4: ['mindgames', 'smellsblood'], 1: ['smother'] }, rules: ['incometax', 'latefee', 'bailiff', 'badblood'], captain: 4, against: ['robinhood', 'relay', 'tell', 'wrestler', 'cardsharp', 'provoke', 'frontfoot', 'underdog', 'smother', 'captain'] },
  ], [
    { id: 'ghost', name: 'The Phantom', formation: '1-2-1', aces: { 4: ['finisher', 'cannon', 'nutmeg'], 1: ['duel'], 3: ['lob'] }, rules: ['phantom', 'bodydouble', 'seeme', 'badblood'], captain: 4, against: ['underdog', 'captain', 'route', 'talker', 'provoke', 'sweet', 'partner', 'enforcer', 'talisman', 'scout', 'relay'] },
    { id: 'king', name: 'King Kasimir', formation: '1-1-2', aces: { 3: ['partner', 'sweet'], 4: ['silence'], 1: ['timing'] }, hp: -2, rules: ['royalguard', 'tribute', 'crownjewels', 'badblood'], captain: 3, against: ['relay', 'frontfoot', 'captain', 'hound', 'stakes', 'lesson', 'physio', 'provoke', 'enforcer', 'longranger'] },
    { id: 'machine', name: 'The Machine', formation: '1-2-1', aces: { 2: ['engine', 'playmaker', 'showman'], 1: ['wall'], 4: ['allin'] }, rules: ['program', 'learning', 'overclock', 'badblood'], captain: 2, against: ['relay', 'frontfoot', 'captain', 'engine', 'quick', 'cardsharp', 'sweet', 'blind', 'scout', 'conductor'] },
  ],
];
