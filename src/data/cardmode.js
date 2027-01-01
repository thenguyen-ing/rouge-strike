// Card mode: the cards, the players with their skills and cards, and the teams you meet. The mode has no stats, only cards and skills (cardskills.js).
import { SKILLS, BOSS_RULES } from './cardskills.js';
export { SKILLS };

// Four suits, the tags of the game. `icon` = drawing in icon_art.js
export const SUITS = {
  red: { name: 'Fist', icon: 'power', color: '#d8402f' }, yellow: { name: 'Wing', icon: 'swift', color: '#c98a00' },
  green: { name: 'Shield', icon: 'guardian', color: '#2c8f3c' }, purple: { name: 'Diamond', icon: 'flair', color: '#8a3fc4' },
};
export const SUIT_IDS = Object.keys(SUITS);

// kind: attack | defence | tactic
export const TYPES = {
  shoot: { name: 'Shoot', kind: 'attack', glyph: 'shoot', text: 'Near goal: they need a Block, or their goal loses 1 HP. One per turn.' },
  dribble: { name: 'Dribble', kind: 'attack', glyph: 'dribble', text: 'One area forward. Near goal: one defender is beaten. Tackled, you lose the ball.' },
  onetwo: { name: '1-2', kind: 'attack', glyph: 'wall', text: 'One area forward. Near goal: one defender is beaten. Intercepted, you lose the ball.' },
  block: { name: 'Block', kind: 'defence', glyph: 'block', text: 'Cancels a Shoot.' },
  tackle: { name: 'Tackle', kind: 'defence', glyph: 'tackle', text: 'Cancels a Dribble and wins the ball. Judgement red, near goal also yellow: foul.' },
  intercept: { name: 'Intercept', kind: 'defence', glyph: 'intercept', text: 'Cancels a 1-2 and wins the ball. Also steals it from a man who passes without having played a card.' },
  coach: { name: 'Coach', kind: 'tactic', icon: 'coach', text: 'The next Shoot this turn costs 1 HP more. One per turn.' },
  fast: { name: 'Fast', kind: 'tactic', icon: 'fast', text: 'Draw 2 cards.' },
  restrict: { name: 'Restrict', kind: 'tactic', icon: 'restrict', text: 'They lose a card you pick from their hand, face down.' },
  foresee: { name: 'Foreseer', kind: 'tactic', icon: 'foresee', text: 'Look at a card of theirs, it stays open to you. Draw 1 card.' },
  exhaust: { name: 'Exhausted', kind: 'tactic', icon: 'exhaust', text: 'On one of their players. When he next has the ball: judgement, and without yellow they do not draw.' },
};
export const COUNTER = { shoot: 'block', dribble: 'tackle', onetwo: 'intercept' };


// ---- decks put together by the five players (the run, run.js) ----
// What a card can do beyond its type: need = Blocks more, sure = cannot be answered, silent = no skill helps against it, two = two areas,
// worth = Blocks it counts for, clean = never a foul, draw, lose = cards they lose, dmg = HP more, alone = works with nobody in the way, all = every card of their hand.
export const RARES = {
  power: { name: 'Power Shot', type: 'shoot', fx: { need: 1 }, text: 'It takes 1 Block more.' },
  curler: { name: 'Curler', type: 'shoot', fx: { silent: true, draw: 1 }, text: 'No skill can stop it. Draw 1 card.' },
  slalom: { name: 'Slalom', type: 'dribble', fx: { sure: true }, text: 'Nobody can stop it.' },
  longone: { name: 'Give and Go', type: 'onetwo', fx: { two: true, draw: 1 }, text: 'Goes forward two areas. Draw 1 card.' },
  double: { name: 'Double Block', type: 'block', fx: { worth: 2 }, text: 'Counts as 2 Blocks.' },
  clean: { name: 'Clean Tackle', type: 'tackle', fx: { clean: true, draw: 1 }, text: 'Never a foul. Draw 1 card.' },
  reading: { name: 'Quick Read', type: 'intercept', fx: { draw: 2 }, text: 'Draw 2 cards.' },
  talk: { name: 'Team Talk', type: 'coach', fx: { draw: 2 }, text: 'Draw 2 cards as well.' },
  sprint: { name: 'Second Lung', type: 'fast', fx: { draw: 2 }, text: 'Draw 4 cards, not 2.' },
  press: { name: 'Full Press', type: 'restrict', fx: { lose: 1 }, text: 'They lose 1 card more.' },
  openbook: { name: 'Open Book', type: 'foresee', fx: { all: true }, text: 'You see their whole hand.' },
  burnout: { name: 'Burnout', type: 'exhaust', fx: { draw: 1 }, text: 'Draw 1 card.' },
};
// The card a player brings that carries his name. Anybody may play it; the extra only comes when he does.
export const OWN = {
  cannon: { name: 'Thunderbolt', fx: { dmg: 1 }, text: 'it costs 1 HP more.' },
  silence: { name: 'Dead Calm', fx: { lose: 1 }, text: 'they lose a card first.' },
  finisher: { name: 'Snap Shot', fx: { draw: 2 }, text: 'draw 2 cards.' },
  engine: { name: 'Box to Box', fx: { draw: 2 }, text: 'draw 4 cards, not 2.' },
  lob: { name: 'Killer Pass', fx: { sure: true }, text: 'nobody can stop it.' },
  conductor: { name: 'Masterplan', fx: { draw: 2 }, text: 'draw 2 cards as well.' },
  wall: { name: 'Brick Wall', fx: { worth: 2 }, text: 'it counts as 2 Blocks.' },
  duel: { name: 'Hard but Fair', fx: { clean: true, draw: 1 }, text: 'never a foul, draw 1 card.' },
  allround: { name: 'Long Legs', fx: { wide: true }, text: 'it stops a Dribble too.' },
  gloves: { name: 'Big Hands', fx: { alone: true, worth: 2 }, text: 'works with nobody in the way, counts as 2 Blocks.' },
  reader: { name: 'Knew It', fx: { alone: true, lose: 1 }, text: 'works with nobody in the way, they lose a card.' },
  reflex: { name: 'Cat Jump', fx: { alone: true, draw: 1 }, text: 'works with nobody in the way, draw 1 card.' },
  onfire: { name: 'Wildfire', fx: { draw: 1, lose: 1 }, text: 'draw 1 card, they lose one.' },
  firsttouch: { name: 'One and Done', fx: { silent: true }, text: 'no skill can stop it.' },
  improviser: { name: 'Out of Nothing', fx: { need: 1 }, text: 'it takes 1 Block more.' },
  bulldozer: { name: 'Freight Train', fx: { sure: true }, text: 'nobody can stop it.' },
  allin: { name: 'Double or Quits', fx: { dmg: 1 }, text: 'it costs 1 HP more.' },
  metronome: { name: 'Tick Tock', fx: { draw: 2 }, text: 'draw 2 cards.' },
  mindgames: { name: 'Open Mind', fx: { all: true }, text: 'you see their whole hand.' },
  nonstop: { name: 'Fresh Legs', fx: { draw: 1, lose: 1 }, text: 'draw 3 cards, not 2, and they lose one.' },
  recycler: { name: 'Ball Hog', fx: { lose: 1 }, text: 'they lose 1 card more.' },
  control: { name: 'Solo Run', fx: { two: true }, text: 'it goes forward two areas.' },
  lesson: { name: 'Taking Notes', fx: { draw: 2 }, text: 'draw 2 cards.' },
  offside: { name: 'Flag Up', fx: { draw: 1, lose: 1 }, text: 'draw 1 card, they lose one.' },
  frontfoot: { name: 'Step In', fx: { draw: 2 }, text: 'draw 2 cards.' },
  timing: { name: 'Surgeon', fx: { clean: true, lose: 1 }, text: 'never a foul, they lose a card.' },
  inyourface: { name: 'No Entry', fx: { lose: 2 }, text: 'they lose 2 cards.' },
  organiser: { name: 'My Orders', fx: { alone: true, draw: 2 }, text: 'works with nobody in the way, draw 2 cards.' },
  softhands: { name: 'Like a Pillow', fx: { alone: true, worth: 2 }, text: 'works with nobody in the way, counts as 2 Blocks.' },
  stretch: { name: 'Fingertips', fx: { alone: true, lose: 1 }, text: 'works with nobody in the way, they lose a card.' },
  rushout: { name: 'Off the Line', fx: { alone: true, draw: 1 }, text: 'works with nobody in the way, draw 1 card.' },
  backs: { name: 'Not Today', fx: { alone: true, worth: 3 }, text: 'works with nobody in the way, counts as 3 Blocks.' },
};
// The eight cards of every player, his own one first. Letters: the four suits.
export const PACKS = {
  cannon: 'shoot:r shoot:r shoot:r shoot:y dribble:r dribble:y onetwo:p coach:r',
  silence: 'shoot:p shoot:p shoot:g shoot:p onetwo:p onetwo:y dribble:g restrict:p',
  finisher: 'shoot:y shoot:r shoot:y dribble:y dribble:r dribble:y onetwo:r fast:y',
  engine: 'fast:g shoot:g shoot:p onetwo:g onetwo:p dribble:g tackle:g exhaust:p',
  lob: 'onetwo:y onetwo:y onetwo:p shoot:y shoot:g foresee:y intercept:y coach:r',
  conductor: 'coach:p onetwo:p onetwo:r shoot:p foresee:r dribble:p intercept:p restrict:g',
  wall: 'block:g block:g tackle:y intercept:g dribble:r dribble:g onetwo:p shoot:y',
  duel: 'tackle:r tackle:y block:r intercept:r dribble:r onetwo:p shoot:r exhaust:g',
  allround: 'intercept:p tackle:p block:p tackle:y dribble:g onetwo:p onetwo:y shoot:p',
  gloves: 'block:r block:y block:g tackle:r intercept:g onetwo:y dribble:r fast:g',
  reader: 'block:p block:g block:p tackle:y intercept:p onetwo:g foresee:y restrict:p',
  reflex: 'block:g block:y block:g tackle:g intercept:r onetwo:g dribble:y fast:g',
  onfire: 'shoot:r shoot:y shoot:r shoot:p dribble:y dribble:r onetwo:g fast:r',
  firsttouch: 'shoot:g shoot:y shoot:g shoot:r onetwo:y onetwo:g dribble:p coach:y',
  improviser: 'shoot:p shoot:g shoot:r dribble:g dribble:p onetwo:y onetwo:r foresee:p',
  bulldozer: 'dribble:r shoot:r shoot:y shoot:r shoot:g dribble:y onetwo:p restrict:r',
  allin: 'shoot:y shoot:r shoot:p shoot:r dribble:p onetwo:y onetwo:r exhaust:y',
  metronome: 'onetwo:p onetwo:g shoot:g dribble:p coach:g fast:p intercept:p foresee:y',
  mindgames: 'foresee:p shoot:p shoot:y onetwo:r dribble:g restrict:y tackle:p exhaust:r',
  nonstop: 'fast:r onetwo:r onetwo:y dribble:y shoot:r shoot:g tackle:r coach:p',
  recycler: 'restrict:g onetwo:g onetwo:y shoot:y dribble:r dribble:y intercept:y fast:y',
  control: 'dribble:p dribble:g dribble:y shoot:p shoot:r onetwo:p block:y exhaust:g',
  lesson: 'tackle:y tackle:g block:y intercept:y dribble:y onetwo:r shoot:g foresee:r',
  offside: 'intercept:g intercept:p block:g tackle:p onetwo:g onetwo:r dribble:p restrict:g',
  frontfoot: 'block:r block:g block:y tackle:g dribble:r onetwo:y shoot:p fast:p',
  timing: 'tackle:g tackle:r block:p intercept:r dribble:g onetwo:g shoot:y coach:y',
  inyourface: 'block:p block:r tackle:y intercept:p dribble:p shoot:r onetwo:y exhaust:r',
  organiser: 'block:g block:p block:r intercept:y tackle:p onetwo:p dribble:g coach:r',
  softhands: 'block:y block:r block:p tackle:g intercept:r onetwo:r dribble:p fast:r',
  stretch: 'block:p block:y block:g tackle:r intercept:y onetwo:y dribble:y foresee:g',
  rushout: 'block:g block:r tackle:y intercept:g onetwo:p onetwo:g dribble:r restrict:r',
  backs: 'block:r block:y block:p tackle:y intercept:p onetwo:r dribble:g exhaust:p',
};
export const cardName = (c) => (c.sig ? OWN[c.sig].name : c.rare ? RARES[c.rare].name : TYPES[c.type].name);
export const goldOf = (type) => Object.keys(RARES).find((k) => RARES[k].type === type); // what a plain card becomes
// What makes it more than its type ('' for a plain card)
export const extra = (c, who = 'He') => [c.sig ? `${who} plays it: ${OWN[c.sig].text}` : '', c.rare ? RARES[c.rare].text : ''].filter(Boolean).join(' ');

// Generals: `who` = a player of the game (looks and nation), skill = the one he comes with (and keeps) in SKILLS, pos = the area he belongs to
export const GENERALS = [
  ['fw15', 'cannon'], ['fw5', 'silence'], ['fw16', 'finisher'], ['mf13', 'engine'], ['mf5', 'lob'], ['mf15', 'conductor'],
  ['df14', 'wall'], ['df4', 'duel'], ['df12', 'allround'], ['gk10', 'gloves'], ['gk3', 'reader'], ['gk11', 'reflex'],
  // new ones go to the end: the numbers on the cards depend on the place in this list (packOf)
  ['fw_eng1', 'onfire'], ['fw_fra1', 'firsttouch'], ['fw_jpn1', 'improviser'], ['fw_ger1', 'bulldozer'], ['fw_ned1', 'allin'],
  ['mf_esp1', 'metronome'], ['mf_ita1', 'mindgames'], ['mf_nga1', 'nonstop'], ['mf_mex1', 'recycler'], ['mf_arg1', 'control'],
  ['df_por1', 'lesson'], ['df_ita1', 'offside'], ['df_usa1', 'frontfoot'], ['df_eng1', 'timing'], ['df_sen1', 'inyourface'],
  ['gk_ger1', 'organiser'], ['gk_bra1', 'softhands'], ['gk_arg1', 'stretch'], ['gk_ned1', 'rushout'], ['gk_egy1', 'backs'],
].map(([who, skill]) => ({ who, skill, pos: SKILLS[skill].pos }));
// The same skills for the other side, with other faces: two players may share a skill.
export const TWINS = { cannon: 'fw14', silence: 'fw19', finisher: 'fw13', engine: 'mf14', lob: 'mf16', conductor: 'mf1', wall: 'df13', duel: 'df15', allround: 'df10', gloves: 'gk2', reader: 'gk8', reflex: 'gk9',
  onfire: 'fw_esp1', firsttouch: 'fw_ita1', improviser: 'fw_mex1', bulldozer: 'fw_nor2', allin: 'fw_usa1', metronome: 'mf_ger1', mindgames: 'mf_rus1', nonstop: 'mf_sen1', recycler: 'mf_bra1', control: 'mf_eng1',
  lesson: 'df_fra1', offside: 'df_gre1', frontfoot: 'df_ned1', timing: 'df_jpn1', inyourface: 'df_arg1', organiser: 'gk_ita1', softhands: 'gk_mex1', stretch: 'gk_fra1', rushout: 'gk_usa1', backs: 'gk_rus1' };
export const bySkill = (s) => GENERALS.find((g) => g.skill === s);

// men in [centre, middle, near goal]
export const FORMATIONS = { '1-2-1': [1, 2, 1], '2-1-1': [2, 1, 1], '1-1-2': [1, 1, 2], '2-2-0': [2, 2, 0], '2-0-2': [2, 0, 2], '0-2-2': [0, 2, 2] };
export const SHAPES = { // what the player reads when he chooses one
  '1-2-1': ['Diamond', 'Somebody in every area. No strong side, no hole.'], '2-1-1': ['Safe at the back', 'Two men before your goal: a Shoot is easier to stop.'],
  '1-1-2': ['Two strikers', 'If one is stunned, the other still shoots.'], '2-2-0': ['No striker', 'Hard to get through. Your midfield has to carry the ball to their goal.'],
  '2-0-2': ['Long ball', 'Strong at both ends. Nobody in the middle to stop them or to pass to.'], '0-2-2': ['All out attack', 'Nobody before your keeper. Your goal has 1 HP more for it.'],
};
export const EXTRA_HP = { '0-2-2': 1 }; // a stronger goal makes up for it, on both sides
export const AREA_POS = ['DF', 'MF', 'FW'];
// The three stages of a run (engine/cardmode/rivals.js makes the teams). hp and cap (cards they keep) by kind of match, gold = gold cards in their
// deck, taught = skills their players have learnt; boss: his team is always the same.
export const STAGES = [
  { name: 'Park Cup', teams: ['Park Rovers', 'Duck Pond FC', 'Old Mill Town'], hp: { match: 2, elite: 3, boss: 3 }, gold: { match: 0, elite: 2, boss: 4 }, taught: { match: 0, elite: 1, boss: 1 },
    boss: { name: 'Iron Gloves Gus', formation: '1-1-2', skills: ['gloves', 'wall', 'engine', 'silence', 'cannon'], learned: { 1: ['launcher'] }, rule: 'angry' } },
  { name: 'Harbor League', teams: ['Harbor United', 'Crane Street', 'Salt Lane FC'], hp: { match: 3, elite: 4, boss: 5 }, gold: { match: 5, elite: 7, boss: 9 }, taught: { match: 1, elite: 2, boss: 3 },
    boss: { name: 'The Great Wall', formation: '2-1-1', skills: ['reflex', 'wall', 'allround', 'lob', 'cannon'], learned: { 0: ['wall'], 1: ['hardman'], 3: ['blind'] }, rule: 'squeeze' } },
  { name: 'Crown Final', teams: ['Crown Royals', 'Velvet City', 'North Gate FC'], hp: { match: 4, elite: 5, boss: 6 }, gold: { match: 10, elite: 13, boss: 17 }, taught: { match: 3, elite: 4, boss: 6 },
    boss: { name: 'The Phantom', formation: '1-2-1', skills: ['reader', 'duel', 'conductor', 'lob', 'finisher'], learned: { 0: ['reflex'], 1: ['hound'], 2: ['nutmeg'], 3: ['playmaker'], 4: ['cannon'] }, rule: 'phantom' } },
];
export const CAP = { match: 3, elite: 3, boss: 4 }; // cards a rival keeps at most
// A goal at the start, and a team for tests and the simulation (your own one is drafted: engine/cardmode/draft.js)
export const YOU = { hp: 3, formation: '1-2-1', skills: ['reflex', 'duel', 'engine', 'lob', 'cannon'] };
