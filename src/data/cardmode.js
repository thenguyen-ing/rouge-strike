// Card mode: the cards, the formations and the three stages. The mode has no stats, only cards and skills (cardskills.js); the players are in
// cardplayers.js, the bosses in cardbosses.js.
import { SKILLS } from './cardskills.js';
import { OWN } from './cardplayers.js';
export { SKILLS };
export { OWN, PACKS, GENERALS, TWINS, bySkill } from './cardplayers.js';

// Four suits, the tags of the game. `icon` = drawing in icon_art.js
export const SUITS = {
  red: { name: 'Fist', icon: 'power', color: '#d8402f' }, yellow: { name: 'Wing', icon: 'swift', color: '#c98a00' },
  green: { name: 'Shield', icon: 'guardian', color: '#2c8f3c' }, purple: { name: 'Diamond', icon: 'flair', color: '#8a3fc4' },
};
export const SUIT_IDS = Object.keys(SUITS);

// kind: attack | defence | tactic
export const TYPES = {
  shoot: { name: 'Shoot', kind: 'attack', glyph: 'shoot', text: 'Near goal: a Block or the keeper stops it, or their goal loses 1 HP. One per turn.' },
  dribble: { name: 'Dribble', kind: 'attack', glyph: 'dribble', text: 'One area forward. Near goal: one defender is beaten. Tackled, you lose the ball.' },
  onetwo: { name: '1-2', kind: 'attack', glyph: 'wall', text: 'One area forward. Near goal: one defender is beaten. Intercepted, you lose the ball.' },
  block: { name: 'Block', kind: 'defence', glyph: 'block', text: 'Cancels a Shoot. Only with a man in its way: the keeper alone is not enough.' },
  tackle: { name: 'Tackle', kind: 'defence', glyph: 'tackle', text: 'Cancels a Dribble and wins the ball. Judgement red, near goal also yellow: foul.' },
  intercept: { name: 'Intercept', kind: 'defence', glyph: 'intercept', text: 'Cancels a 1-2 and wins the ball. Also steals it from a man who passes without having played a card.' },
  coach: { name: 'Coach', kind: 'tactic', icon: 'coach', text: 'The next Shoot this turn costs 1 HP more. One per turn.' },
  fast: { name: 'Fast', kind: 'tactic', icon: 'fast', text: 'Draw 2 cards.' },
  restrict: { name: 'Restrict', kind: 'tactic', icon: 'restrict', text: 'They lose a card you pick from their hand, face down.' },
  foresee: { name: 'Foreseer', kind: 'tactic', icon: 'foresee', text: 'Look at a card of theirs, it stays open to you. Draw 1 card.' },
  exhaust: { name: 'Exhausted', kind: 'tactic', icon: 'exhaust', text: 'On one of their players. When he next has the ball: judgement, and without yellow they do not draw.' },
  poach: { name: 'Poach', kind: 'tactic', icon: 'poach', text: 'Put a card down, then take a card out of their hand, unseen.' },
  // curses: black, no suit and no number (suit 'black', n 0); they come into your deck on the way and stay until you take them out
  confuse: { name: 'Confuse', kind: 'curse', icon: 'curse_confuse', text: 'Does nothing. It only takes up a place in your hand.' },
  injure: { name: 'Injure', kind: 'curse', icon: 'curse_injure', text: 'While you hold it you play at most 3 cards a turn.' },
};
export const CURSES = ['confuse', 'injure'], INJURED = 3, MAX_CURSES = 8; // INJURED = cards a turn with an Injure in the hand, MAX_CURSES = most of them in a deck
export const isCurse = (c) => c.suit === 'black', curseCard = (type) => ({ type, suit: 'black', n: 0 });
export const COUNTER = { shoot: 'block', dribble: 'tackle', onetwo: 'intercept' };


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
  raid: { name: 'Raid', type: 'poach', fx: { draw: 2 }, text: 'Draw 2 cards first.' },
};
export const cardName = (c) => (c.sig ? OWN[c.sig].name : c.rare ? RARES[c.rare].name : TYPES[c.type].name);
// how a card is called in a text: with its number, or by its suit and number (a curse has neither)
export const cardTag = (c) => (isCurse(c) ? cardName(c) : `${cardName(c)} ${c.n}`), suitTag = (c) => (isCurse(c) ? 'A curse, no suit' : `${SUITS[c.suit].name} ${c.n}`);
export const goldOf = (type) => Object.keys(RARES).find((k) => RARES[k].type === type); // what a plain card becomes
// What makes it more than its type ('' for a plain card)
export const extra = (c, who = 'He') => [c.sig ? `${who} plays it: ${OWN[c.sig].text}` : '', c.rare ? RARES[c.rare].text : ''].filter(Boolean).join(' ');

// men in [centre, middle, near goal]
export const FORMATIONS = { '1-2-1': [1, 2, 1], '2-1-1': [2, 1, 1], '1-1-2': [1, 1, 2], '2-2-0': [2, 2, 0], '2-0-2': [2, 0, 2], '0-2-2': [0, 2, 2] };
export const SHAPES = { // what the player reads when he chooses one
  '1-2-1': ['Diamond', 'Somebody in every area. No strong side, no hole.'], '2-1-1': ['Safe at the back', 'Two men before your goal: a Shoot is easier to stop.'],
  '1-1-2': ['Two strikers', 'If one is stunned, the other still shoots. Your Ace has 1 HP more.'], '2-2-0': ['No striker', 'Hard to get through. Your midfield has to carry the ball to their goal.'],
  '2-0-2': ['Long ball', 'Strong at both ends. Nobody in the middle. Your Ace has 1 HP more.'], '0-2-2': ['All out attack', 'Nobody before your keeper. Your Ace has 2 HP more for it.'],
};
export const EXTRA_HP = { '0-2-2': 2, '2-0-2': 1, '1-1-2': 1 }; // HP more for the Ace, on both sides: these are weaker by themselves
export const AREA_POS = ['DF', 'MF', 'FW'];
// The three stages of a run (engine/cardmode/rivals.js makes the teams). By kind of match: hp, aces = how many of them have skills, known = skills of their first
// Ace (the others know their own), gold = special cards in their deck of 20. Who the boss is: cardbosses.js.
export const STAGES = [
  { name: 'Park Cup', teams: ['Park Rovers', 'Duck Pond FC', 'Old Mill Town'], hp: { match: 2, elite: 3, boss: 3 }, aces: { match: 1, elite: 1, boss: 1 }, known: { match: 1, elite: 2, boss: 2 }, gold: { match: 0, elite: 1, boss: 2 } },
  { name: 'Harbor League', teams: ['Harbor United', 'Crane Street', 'Salt Lane FC'], hp: { match: 4, elite: 4, boss: 5 }, aces: { match: 1, elite: 2, boss: 2 }, known: { match: 2, elite: 2, boss: 2 }, gold: { match: 8, elite: 9, boss: 9 } },
  { name: 'Crown Final', teams: ['Crown Royals', 'Velvet City', 'North Gate FC'], hp: { match: 5, elite: 6, boss: 6 }, aces: { match: 2, elite: 2, boss: 3 }, known: { match: 2, elite: 3, boss: 3 }, gold: { match: 12, elite: 12, boss: 11 } },
];
export const CAP = [{ match: 3, elite: 3, boss: 4 }, { match: 3, elite: 3, boss: 4 }, { match: 4, elite: 4, boss: 4 }]; // cards a rival keeps at most
// HP of an Ace at the start. The team is for tests and the simulation: five men with skills (the rules know no limit), and an Ace (`ace`); your own one is drafted (draft.js)
export const YOU = { hp: 3, formation: '1-2-1', ace: 'cannon', skills: ['reflex', 'duel', 'engine', 'lob', 'cannon'] };
