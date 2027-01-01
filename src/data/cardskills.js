// Card mode: the skills. A skill is a module: what it does stands here as data, engine/cardmode/skills.js reads the keys, and nothing in the rules
// asks for a skill by name. So any player can learn any of them, and a new one is a new line here (and an icon that exists in icon_art.js).
//   when: ball = he has the ball | way = he stands in the way (a keeper always does, behind everybody) | team = always, wherever he is
//   pos: somebody comes with it (GENERALS); skills without it are only learnt.
// Keys, with the ball: need (Blocks more), silent (no skill against his Shoot), as (cards he may play as something else, by suit or type),
//   two (this type goes two areas), peek (cards to choose from at the start), sure ({ type, suits }: cannot be stopped), dmg ({ from }: number from which
//   a Shoot costs 1 HP more), passDraw, beatDraw (cards after a pass, after getting past somebody)
//   act = a skill he uses himself, once a turn: challenge | tell | bluff | scout (engine/cardmode/acts.js)
// In the way: as, duel, hold ({ suit | min | max }: a Shoot he simply stops), corner (rules out a corner at a penalty), winDraw, rob (cards you draw, they lose when he wins the ball), swap (then they show a card, he may take it for one of his),
//   prove (against a Shoot: they show another card of its suit, or it counts as a Block)
// Always: keep (cards more after a turn), guardDraw (when they start an attack), hurtDraw (after a goal against you), steady (never stunned), showDraw (cards when your side has to show some)
// judge = a judgement: when: turn | shot (counts as a Block) | last (he holds it) | miss (the ball comes back to him), good = suits, yes / no = the outcome in a word or two, ask = the question
export const WHEN = { ball: 'With the ball', way: 'In the way', team: 'Always' };
export const SKILLS = {
  // ---- somebody comes with them ----
  cannon: { name: 'Cannon', pos: 'FW', when: 'ball', icon: 'howitzer', need: 1, text: 'His Shoot needs 1 Block more.' },
  silence: { name: 'Ice Cold', pos: 'FW', when: 'ball', icon: 'absolute_zero', silent: true, text: 'When he shoots, nobody in the way can use a skill.' },
  finisher: { name: 'Any Foot', pos: 'FW', when: 'ball', icon: 'toe_poke', as: { shoot: { suits: ['red', 'yellow'] } }, text: 'He may play any red or yellow card as a Shoot.' },
  engine: { name: 'Engine', pos: 'MF', when: 'team', icon: 'perpetual_motion', judge: { when: 'turn', good: ['green', 'purple'], draw: 1, yes: 'Draw 1 card', no: 'Nothing', ask: '{m} runs for the team: one more card?' }, text: 'Judgement at every turn of your team: green or purple, draw 1 more card.' },
  lob: { name: 'Through Ball', pos: 'MF', when: 'ball', icon: 'through_pass', two: 'onetwo', text: 'His 1-2 goes forward two areas.' },
  conductor: { name: 'Conductor', pos: 'MF', when: 'ball', icon: 'grandmaster_pass', peek: 3, text: 'At the start of his turn: look at the top 3 cards of your deck, take 1.' },
  wall: { name: 'Wall', pos: 'DF', when: 'way', icon: 'iron_wall', judge: { when: 'shot', good: ['green'], yes: 'Block', no: 'No help', ask: 'Does {m} get in the way of the Shoot?' }, text: 'A Shoot against him: judgement. Green counts as a Block.' },
  duel: { name: 'Shoulder', pos: 'DF', when: 'way', icon: 'shoulder_charge', duel: true, text: 'Once a turn, against a Dribble or a Shoot: duel of numbers. Win it and he takes the ball.' },
  allround: { name: 'Last Man', pos: 'DF', when: 'way', icon: 'shin_block', as: { block: { types: ['tackle'] } }, text: 'You may play a Tackle as a Block while he stands there.' },
  gloves: { name: 'Iron Gloves', pos: 'GK', when: 'way', icon: 'golden_gloves', hold: { suit: 'yellow' }, text: 'He stops every yellow Shoot.' },
  reader: { name: 'Mind Reader', pos: 'GK', when: 'way', icon: 'mind', hold: { max: 4 }, corner: true, text: 'He stops a Shoot with number 1 to 4. As a keeper he rules out a wrong corner at a penalty.' },
  reflex: { name: 'Reflex', pos: 'GK', when: 'way', icon: 'cat_reflex', judge: { when: 'last', good: ['green'], yes: 'Saved', no: 'Beaten', ask: 'Does {m} still reach the Shoot?' }, text: 'A Shoot that beats everybody: judgement. Green, and he holds it.' },
  // ---- only learnt ----
  sweet: { name: 'Sweet Strike', when: 'ball', icon: 'power_volley', dmg: { from: 11 }, text: 'His Shoot with number 11 or more costs 1 HP more.' },
  nutmeg: { name: 'Nutmeg', when: 'ball', icon: 'elastico', sure: { type: 'dribble', suits: ['green', 'yellow'] }, text: 'Nobody can stop his green and yellow Dribbles.' },
  blind: { name: 'Blind Pass', when: 'ball', icon: 'laser_pass', sure: { type: 'onetwo', suits: ['purple', 'red'] }, text: 'Nobody can stop his purple and red 1-2s.' },
  rebound: { name: 'Rebound', when: 'ball', icon: 'siege_ball', judge: { when: 'miss', good: ['red', 'yellow'], yes: 'His ball', no: 'Gone', ask: 'Does the ball bounce back to {m}?' }, text: 'His Shoot is blocked: judgement. Red or yellow, he keeps the ball and may shoot again.' },
  playmaker: { name: 'Playmaker', when: 'ball', icon: 'constellation', passDraw: 1, text: 'When he passes the ball on: draw 1 card.' },
  quick: { name: 'Quick Feet', when: 'ball', icon: 'slipstream', beatDraw: 1, text: 'When he gets past somebody: draw 1 card.' },
  route: { name: 'Any Route', when: 'ball', icon: 'one_two', as: { onetwo: { suits: ['green', 'purple'] } }, text: 'He may play any green or purple card as a 1-2.' },
  talker: { name: 'Motivator', when: 'ball', icon: 'clipboard', as: { coach: { suits: ['purple'] } }, text: 'He may play any purple card as a Coach.' },
  sweeper: { name: 'Sweeper', when: 'way', icon: 'steel_curtain', as: { block: { suits: ['green'] } }, text: 'Any green card can be a Block while he stands there.' },
  hound: { name: 'Hound', when: 'way', icon: 'bear_trap', as: { tackle: { suits: ['yellow'] }, intercept: { suits: ['yellow'] } }, text: 'Any yellow card can be a Tackle or an Intercept while he stands there.' },
  claim: { name: 'High Claim', when: 'way', icon: 'flying_punch', hold: { min: 11 }, text: 'He stops a Shoot with number 11 or more.' },
  launcher: { name: 'Counter', when: 'way', icon: 'overdrive', winDraw: 2, text: 'When he wins the ball: draw 2 cards.' },
  hardman: { name: 'Hard Man', when: 'way', icon: 'wrecking_ball', rob: 1, text: 'When he wins the ball: they lose 1 card.' },
  ironman: { name: 'Iron Man', when: 'team', icon: 'titan_hands', steady: true, text: 'He is never stunned.' },
  captain: { name: 'Captain', when: 'team', icon: 'armband', keep: 1, text: 'Your team keeps 1 card more after a turn.' },
  relay: { name: 'Spare Legs', when: 'team', icon: 'second_wind', guardDraw: 1, text: 'When they start an attack you draw 1 card more.' },
  showdown: { name: 'Showdown', when: 'ball', icon: 'wrecking_ball', act: 'challenge', text: 'Before his first card: duel of numbers with a rival. Win: he is stunned. Lose: no cards this turn.' },
  tell: { name: 'Tell', when: 'ball', icon: 'hawk_eye', act: 'tell', text: 'They show a card. Put down one of its suit: no card can block his next Shoot this turn.' },
  bluff: { name: 'Bluff', when: 'ball', icon: 'wild_card', act: 'bluff', text: 'Put down a card: they must show a Fist. If they have none, it counts as a Coach.' },
  scout: { name: 'Scout', when: 'ball', icon: 'scout_report', act: 'scout', text: 'They show 2 cards. Put down one with the suit of either: draw 2 cards.' },
  pickpocket: { name: 'Pickpocket', when: 'way', icon: 'card_trick', swap: true, text: 'When he wins the ball they show a card: he may take it for one of yours.' },
  proof: { name: 'Read the Shot', when: 'way', icon: 'lane_reader', prove: true, text: 'Against a Shoot they show another card of its suit. If they have none, it counts as a Block.' },
  poker: { name: 'Poker Face', when: 'team', icon: 'decoy', showDraw: 1, text: 'Whenever they make you show cards: draw 1 card first.' },
  talisman: { name: 'Talisman', when: 'team', icon: 'lucky_coin', hurtDraw: 2, text: 'After a goal against you: draw 2 cards.' },
};
export const SKILL_IDS = Object.keys(SKILLS);
// What only a boss has: the same keys, for his whole team. lowDraw = cards more a turn at 2 HP or less, foeKeep = cards more you keep, steadyAll = nobody is stunned
export const BOSS_RULES = {
  angry: { name: 'Last Stand', lowDraw: 1, text: 'At 2 HP or less they draw 1 more card every turn.' },
  squeeze: { name: 'No Way Out', foeKeep: -1, text: 'You keep 1 card less after a turn, but never under 2.' },
  phantom: { name: 'Untouchable', steadyAll: true, text: 'Their players are never stunned.' },
};
