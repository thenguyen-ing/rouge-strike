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
};
export const cardName = (c) => (c.sig ? OWN[c.sig].name : c.rare ? RARES[c.rare].name : TYPES[c.type].name);
export const goldOf = (type) => Object.keys(RARES).find((k) => RARES[k].type === type); // what a plain card becomes
// What makes it more than its type ('' for a plain card)
export const extra = (c, who = 'He') => [c.sig ? `${who} plays it: ${OWN[c.sig].text}` : '', c.rare ? RARES[c.rare].text : ''].filter(Boolean).join(' ');

// Generals: `who` = a player of the game (looks and nation), skill = the one he comes with (and keeps) in SKILLS, pos = the area he belongs to
export const GENERALS = [
  ['fw15', 'cannon'], ['fw5', 'silence'], ['fw16', 'finisher'], ['mf13', 'engine'], ['mf5', 'lob'], ['mf15', 'conductor'],
  ['df14', 'wall'], ['df4', 'duel'], ['df12', 'allround'], ['gk10', 'gloves'], ['gk3', 'reader'], ['gk11', 'reflex'],
].map(([who, skill]) => ({ who, skill, pos: SKILLS[skill].pos }));
// The same skills for the other side, with other faces: two players may share a skill.
export const TWINS = { cannon: 'fw14', silence: 'fw19', finisher: 'fw13', engine: 'mf14', lob: 'mf16', conductor: 'mf1', wall: 'df13', duel: 'df15', allround: 'df10', gloves: 'gk2', reader: 'gk8', reflex: 'gk9' };
export const bySkill = (s) => GENERALS.find((g) => g.skill === s);

// men in [centre, middle, near goal]
export const FORMATIONS = { '1-2-1': [1, 2, 1], '2-1-1': [2, 1, 1], '1-1-2': [1, 1, 2] };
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
export const YOU = { hp: 3, formation: '1-2-1', skills: ['reflex', 'duel', 'engine', 'lob', 'cannon'] };
