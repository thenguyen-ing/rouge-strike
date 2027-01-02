// Card mode: what can happen on the way. An event = a text and two or three choices; a choice is data that engine/cardmode/run.js carries out:
//   need: { coins } you must have (and pay)   coins: you get   free: { gold | suit: n } cards you improve for nothing, on the deck screen
//   gain: 'card' (one of three gold cards) | 'skill' (one of three skills to teach) | 'random' (a special card in place of a plain one, by chance)
//   curse: a curse that goes into your deck ('random' = one or the other)   cure: true = take one out (only if there is one)
//   next: { you, foe, hp } for the next match: cards more or less you begin with, cards more or less they begin with, HP of their goal
export const WORKSHOP = { id: 'workshop', name: 'Training ground', text: 'A free afternoon with the ball. What do you work on?', options: [
  { label: 'One card, over and over', note: 'Make 1 plain card special.', free: { gold: 1 } },
  { label: 'New tricks', note: 'Change the suit of up to 3 cards.', free: { suit: 3 } },
  { label: 'A friendly for the crowd', note: 'Get 3 coins.', coins: 3 },
  { label: 'Clear your heads', note: 'Take 1 curse out of your deck.', cure: true },
] };
export const EVENTS = [
  { id: 'legend', name: 'The old captain', text: 'An old man watches you train. "I know that move", he says. "I invented it."', options: [
    { label: 'Buy him lunch', note: 'Pay 3 coins, learn 1 of 3 skills.', need: { coins: 3 }, gain: 'skill' },
    { label: 'Ask for a card trick', note: 'A plain card turns into a special card, by chance.', gain: 'random' },
    { label: 'Thank him and go on', note: 'Get 1 coin he found on the pitch.', coins: 1 } ] },
  { id: 'sponsor', name: 'A loud sponsor', text: 'He wants his name on your shirts, and he wants a show: the other team hears about everything.', options: [
    { label: 'Sign the contract', note: 'Get 7 coins. The next rival begins with 2 cards more.', coins: 7, next: { foe: 2 } },
    { label: 'Only a small logo', note: 'Get 2 coins.', coins: 2 } ] },
  { id: 'painter', name: 'The shirt painter', text: 'She paints everything that stands still for a minute. Cards too.', options: [
    { label: 'Let her paint', note: 'Pay 1 coin, change the suit of up to 4 cards.', need: { coins: 1 }, free: { suit: 4 } },
    { label: 'Pose for a picture', note: 'Get 2 coins.', coins: 2 } ] },
  { id: 'night', name: 'Floodlights', text: 'Somebody has left the floodlights on. The ball lies in the middle circle.', options: [
    { label: 'Play until midnight', note: 'Pick 1 of 3 special cards. You begin the next match with 1 card less.', gain: 'card', next: { you: -1 } },
    { label: 'Go to bed', note: 'You begin the next match with 2 cards more.', next: { you: 2 } } ] },
  { id: 'scout', name: 'A nosy scout', text: 'He has watched your next rival for weeks and would love to talk about it.', options: [
    { label: 'Buy his notes', note: 'Pay 3 coins. The goal of the next rival has 1 HP less.', need: { coins: 3 }, next: { hp: -1 } },
    { label: 'Listen for a while', note: 'The next rival begins with 1 card less.', next: { foe: -1 } } ] },
  { id: 'cup', name: 'A dusty cup', text: 'In the cellar of the club house stands a cup nobody remembers. It rattles.', options: [
    { label: 'Turn it over', note: 'A plain card turns into a special card, by chance.', gain: 'random' },
    { label: 'Sell it', note: 'Get 4 coins. They begin the next match with 1 card more.', coins: 4, next: { foe: 1 } } ] },
  { id: 'envelope', name: 'A black envelope', text: 'It lies on the bench with your name on it. It is thick, and it is cold.', options: [
    { label: 'Open it', note: 'Get 6 coins. A curse, by chance, goes into your deck.', coins: 6, curse: 'random' },
    { label: 'Leave it there', note: 'Get 1 coin that lay beside it.', coins: 1 } ] },
  { id: 'derby', name: 'Street derby', text: 'The boys from the next street play hard, and they play well. Nobody wears shin guards.', options: [
    { label: 'Play to the end', note: 'Learn 1 of 3 skills. An Injure goes into your deck.', gain: 'skill', curse: 'injure' },
    { label: 'Hold the coats', note: 'Get 2 coins.', coins: 2 } ] },
  { id: 'hypnotist', name: 'The hypnotist', text: 'He swings a whistle on a string. "You will forget everything you cannot do", he says.', options: [
    { label: 'Look at the whistle', note: 'Pick 1 of 3 special cards. A Confuse goes into your deck.', gain: 'card', curse: 'confuse' },
    { label: 'Ask him to wake you up', note: 'Pay 1 coin, take 1 curse out of your deck.', need: { coins: 1 }, cure: true },
    { label: 'Look away', note: 'The next rival begins with 1 card less.', next: { foe: -1 } } ] },
];
