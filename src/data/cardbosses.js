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
// skills: who plays (keeper first), learned by seat, rules: BOSS_SKILLS, captain = the seat whose face stands for them, hp = more or less than STAGES says,
// against: skills that help against him (measured: the same teams with and without them). Among three skills on offer in his stage there is always one of these.
export const BOSSES = [
  [
    { id: 'gus', name: 'Iron Gloves Gus', formation: '1-1-2', skills: ['gloves', 'wall', 'engine', 'silence', 'cannon'], learned: { 1: ['hound'] }, rules: ['angry', 'cleansheet', 'badblood'], captain: 0, against: ['relay', 'frontfoot', 'hound', 'captain', 'reversal', 'voice', 'firsttouch', 'physio', 'secondopinion', 'lastbullet', 'backline'] },
    { id: 'milo', name: 'Mad Dog Milo', formation: '2-1-1', skills: ['marshal', 'frontfoot', 'pressing', 'robinhood', 'bulldozer'], learned: { 4: ['quick'] }, rules: ['leash', 'fullcourt', 'badblood'], captain: 4, against: ['cannon', 'partner', 'secondopinion', 'robinhood', 'tell', 'rebound', 'blind', 'longranger', 'sweeper'] },
    { id: 'lucky', name: 'Lady Lucky', formation: '1-2-1', skills: ['bounce', 'offside', 'rollon', 'stakes', 'allin'], learned: { 1: ['duel'] }, rules: ['house', 'cointoss', 'badblood'], captain: 3, against: ['secondopinion', 'relay', 'voice', 'sweeper', 'proof', 'settable', 'lesson', 'captain', 'gloves', 'cannon'] },
  ], [
    { id: 'greatwall', name: 'The Great Wall', formation: '2-1-1', skills: ['reflex', 'wall', 'allround', 'lob', 'cannon'], learned: { 0: ['backs'], 3: ['blind'], 4: ['bulldozer'] }, hp: -1, rules: ['squeeze', 'bricklayer', 'nogaps', 'badblood'], captain: 1, against: ['silence', 'secondopinion', 'duel', 'stretch', 'relay', 'cannon', 'sweeper', 'matchboots', 'captain', 'longranger'] },
    { id: 'chalk', name: 'Professor Chalk', formation: '1-2-1', skills: ['sameagain', 'mirror', 'palette', 'secondopinion', 'matchboots'], learned: { 0: ['keepsball'], 1: ['nononsense'], 4: ['sweet'] }, rules: ['subject', 'homework', 'redpen', 'badblood'], captain: 3, against: ['secondopinion', 'softhands', 'claim', 'relay', 'captain', 'duel', 'reversal', 'rollon', 'sweeper'] },
    { id: 'taxman', name: 'The Taxman', formation: '2-2-0', skills: ['keepsball', 'smother', 'inyourface', 'robinhood', 'mindgames'], learned: { 0: ['stretch'], 1: ['hardman'], 4: ['smellsblood'] }, rules: ['incometax', 'latefee', 'bailiff', 'badblood'], captain: 4, against: ['relay', 'duel', 'engine', 'secondopinion', 'cannon', 'partner', 'sweeper', 'proof', 'pressing'] },
  ], [
    { id: 'ghost', name: 'The Phantom', formation: '1-2-1', skills: ['reader', 'duel', 'conductor', 'lob', 'finisher'], learned: { 0: ['reflex'], 1: ['hound'], 2: ['nutmeg'], 3: ['playmaker'], 4: ['cannon'] }, rules: ['phantom', 'bodydouble', 'seeme', 'badblood'], captain: 4, against: ['captain', 'secondopinion', 'stretch', 'duel', 'softhands', 'proof', 'mirror', 'recycler', 'relay'] },
    { id: 'king', name: 'King Kasimir', formation: '1-1-2', skills: ['fullhouse', 'mantoman', 'overlap', 'partner', 'silence'], learned: { 0: ['bounce'], 1: ['shadow'], 2: ['playmaker'], 3: ['sweet'], 4: ['onfire'] }, rules: ['royalguard', 'tribute', 'crownjewels', 'badblood'], captain: 3, against: ['voice', 'softhands', 'duel', 'relay', 'stretch', 'standoff', 'talisman', 'launcher', 'captain', 'robinhood'] },
    { id: 'machine', name: 'The Machine', formation: '1-2-1', skills: ['bounce', 'wall', 'engine', 'rollon', 'allin'], learned: { 1: ['hound'], 2: ['showman'], 3: ['playmaker'], 4: ['sweet'] }, rules: ['program', 'learning', 'overclock', 'badblood'], captain: 2, against: ['voice', 'rushout', 'softhands', 'mirror', 'hound', 'relay', 'duel', 'proof', 'improviser', 'onfire'] },
  ],
];
