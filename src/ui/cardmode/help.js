// Card mode: the rules on two pages.
import { C, UI } from '../theme.js';
import { SUITS, SUIT_IDS } from '../../data/cardmode.js';
import { drawCard, suitIcon } from './art.js';

const card = (type, suit, n) => ({ type, suit, n });
const PAIRS = [['shoot', 'block', 'Only near goal, one per turn. Costs their goal 1 HP.'], ['dribble', 'tackle', 'One area forward. Near goal it takes a defender out.'], ['onetwo', 'intercept', 'The same, but stopped by another card.']];
export function drawRules(r, pageNo, pages = 2) {
  const T = (t, x, y, o = {}) => r.text(t, x, y, { size: 8, ...o }), line = (a, b, y) => { r.rect(26, y, 2.4, 21, UI.main); T(a, 34, y - 0.5, { bold: true, size: 9.2 }); T(b, 34, y + 11, { c: C.dim, max: 412 }); };
  r.text(['Cards', 'Turns and players', 'Your deck'][pageNo], 26, 17, { bold: true, size: 14 });
  if (!pageNo) {
    T('Bring their goal down to 0 HP. There is no clock.', 88, 21, { c: C.dim });
    PAIRS.forEach(([a, b, text], i) => {
      const x = 26 + i * 146;
      drawCard(r, card(a, SUIT_IDS[i], 7 + i), { x, y: 42, w: 44, h: 58 }); drawCard(r, card(b, SUIT_IDS[i + 1], 3 + i), { x: x + 66, y: 42, w: 44, h: 58 });
      T('needs', x + 55.5, 66, { size: 6, align: 'center', c: C.red, bold: true, max: 17 });
      r.wrap(text, 34).forEach((t, j) => T(t, x, 106 + j * 9, { c: C.dim, max: 134 }));
    });
    [['coach', 'Your next Shoot costs 1 HP more.'], ['fast', 'Draw 2 cards.'], ['restrict', 'They lose a card, unseen.'], ['foresee', 'See a card of theirs, draw 1.'], ['exhaust', 'He needs yellow to draw.'], ['poach', 'Put one down, take one of theirs.']].forEach(([a, text], i) => { const x = 26 + i * 72; drawCard(r, card(a, SUIT_IDS[(3 + i) % 4], 9), { x, y: 144, w: 31, h: 41 }); r.wrap(text, 9).slice(0, 5).forEach((t, j) => T(t, x + 34, 144 + j * 8.6, { c: C.dim, size: 7, max: 36 })); });
    SUIT_IDS.forEach((s, i) => { suitIcon(r, s, 26 + i * 74, 206, 14); T(SUITS[s].name, 43 + i * 74, 209, { bold: true, c: SUITS[s].color }); });
    T('Judgement: the top card of a deck is turned over, its suit decides. Duel: both teams show a card, the higher number wins.', 26, 225, { c: C.dim, max: 420 });
  } else if (pageNo === 2) {
    line('Five players, one deck', 'You pick a formation and the players for it, each brings eight cards. All five play from the same hand.', 38);
    line('The card with his face', 'Anybody may play it. When he plays it himself it does more. A yellow mark at his name: his card is in your hand.', 68);
    line('Skills can be taught', 'Everybody keeps his own and can learn two more, but no skill is twice in a team. Tap a player at the side to read them.', 98);
    line('After a win', 'Pick a gold card (it does more, whoever plays it) for an old one. An elite also teaches a skill. The shop is always open on the map.', 128);
    line('Three stages, three bosses', 'The map shows the boss from the start: grow with him in mind. Your goal is whole before each match. Lose one, and the run is over.', 158);
    line('Lose a challenge, miss a turn', 'Stopped, beaten or a lost duel: he is stunned until the next turn is over. No ball, no defending, no skill.', 188);
    line('Black cards are curses', 'Bosses and events put them into your deck. No suit, no number, no use. Training and the shop take them out.', 214);
  } else {
    line('A turn has five phases', 'Start, judgement, draw 2 cards, play as many as you like (one Shoot), then pass the ball on. Drag a card up to play it.', 40);
    line('Stopped means the ball is gone', 'A cancelled Dribble, 1-2 or pass gives the ball to the man who stopped it. After a shot, or three turns without one, it is theirs too.', 67);
    line('Everybody stays where the play has left him', 'The ball goes to a man in the same area or the next. Only who stands in the area of the ball can stop you. After a goal or a save all line up again.', 94);
    line('Never pass without having played a card', 'If you do nothing in your turn, an Intercept steals your pass.', 121);
    line('A Tackle can be a foul', 'Judgement of the man who tackled. Red: free kick, one area forward. Near goal red or yellow: penalty.', 148);
    line('Every player has a skill', 'With the ball, in the way of it, or always: the skill says when. A judgement or a duel waits until you go on (Stops, at the top).', 175);
    line('One hand for the whole team', 'After every turn you keep as many cards as your goal has HP (at least 2). You choose. When they start an attack you draw 1.', 202);
  }
  r.text(pageNo === pages - 1 ? 'Tap to close' : 'Tap for more', 240, 240, { c: UI.main, bold: true, size: 8.6, align: 'center' });
}
