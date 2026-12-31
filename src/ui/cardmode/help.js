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
    [['coach', 'Your next Shoot this turn costs 2 HP.'], ['fast', 'Draw 2 cards.'], ['restrict', 'They lose a card, you pick it face down.']].forEach(([a, text], i) => { const x = 26 + i * 146; drawCard(r, card(a, SUIT_IDS[3 - i], 9), { x, y: 142, w: 38, h: 50 }); r.wrap(text, 20).forEach((t, j) => T(t, x + 46, 152 + j * 9, { c: C.dim, max: 86 })); });
    SUIT_IDS.forEach((s, i) => { suitIcon(r, s, 26 + i * 74, 206, 14); T(SUITS[s].name, 43 + i * 74, 209, { bold: true, c: SUITS[s].color }); });
    T('Judgement: the top card of a deck is turned over, its suit decides. Duel: both show a card, the higher number wins.', 26, 225, { c: C.dim, max: 420 });
  } else if (pageNo === 2) {
    line('Five players, one deck', 'Every player brings eight cards. All five play from the same hand.', 44);
    line('The card with his face', 'Anybody may play it. When he plays it himself it does more. A yellow mark at his name: his card is in your hand.', 76);
    line('A card with a gold frame', 'It always does more, whoever plays it.', 108);
    line('After a win', 'Pick two gold cards, each takes the place of an old one. Then spend your coins on cards, players or your goal.', 142);
    line('Three matches', 'Park Rovers, Steel City, and the boss. Your goal is whole again before each. The run is saved after every card.', 176);
  } else {
    line('A turn has five phases', 'Start, judgement, draw 2 cards, play as many as you like (one Shoot), then pass the ball to a teammate.', 40);
    line('Stopped means the ball is gone', 'A cancelled Dribble, 1-2 or pass gives the ball to the man who stopped it. After a shot, or three turns without one, it is theirs too.', 67);
    line('Everybody stays where the play has left him', 'The ball goes to a man in the same area or the next. Only who stands in the area of the ball can stop you. After a goal or a save all line up again.', 94);
    line('Never pass without having played a card', 'If you do nothing in your turn, an Intercept steals your pass.', 121);
    line('A Tackle can be a foul', 'Judgement of the man who tackled. Red: free kick, one area forward. Near goal red or yellow: penalty.', 148);
    line('Every player has a skill', 'Tap a player at the side to read it. Defenders use it where they stand, forwards when they have the ball.', 175);
    line('One hand for the whole team', 'At most 8 cards at the end of your turn. When they start an attack you draw 1. Tap your deck or the discards to look inside.', 202);
  }
  r.text(pageNo === pages - 1 ? 'Tap to close' : 'Tap for more', 240, 240, { c: UI.main, bold: true, size: 8.6, align: 'center' });
}
