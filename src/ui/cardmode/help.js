// Card mode: the rules on three pages.
import { enter } from '../motion.js';
import { drawIcon } from '../icons.js';
import { SUITS, SUIT_IDS } from '../../data/cardmode.js';
import { drawCard } from './art.js';
import { shade } from './pages.js';
import { N, txt, lines, plate } from './ink.js';

const card = (type, suit, n) => ({ type, suit, n });
const PAIRS = [['shoot', 'block', 'Only near goal, one per turn. Costs their Ace 1 HP.'], ['dribble', 'tackle', 'One area forward. Near goal it takes a defender out.'], ['onetwo', 'intercept', 'The same, but stopped by another card.']];
const SMALL = [['coach', 'Your next Shoot costs 1 HP more.'], ['fast', 'Draw 2 cards.'], ['restrict', 'They lose a card, unseen.'], ['foresee', 'See a card of theirs, draw 1.'], ['exhaust', 'He needs yellow to draw.'], ['poach', 'Put one down, take one of theirs.']];
const TEXT = {
  1: [['A turn', 'You draw 2 cards, play as many as you like (one Shoot), then pass the ball on. Drag a card up to play it.'],
    ['Stopped means the ball is gone', 'A cancelled Dribble, 1-2 or pass gives the ball to the man who stopped it. After a shot, or three turns without one, it is theirs too.'],
    ['Everybody stays where the play has left him', 'Only who stands in the area of the ball can stop you. After a goal or a save all line up again.'],
    ['Never pass without having played a card', 'If you do nothing in your turn, an Intercept steals your pass.'],
    ['A Tackle can be a foul', 'Judgement of the man who tackled. Red: free kick, one area forward. Near goal red or yellow: penalty.'],
    ['The keeper has the last word', 'A Shoot nobody stops: judgement. The same suit as the Shoot, and he holds it. Once for every Block that is missing.'],
    ['One hand for the whole team', 'After every turn you keep as many cards as your Ace has HP (at least 2). When they start an attack you draw 1.']],
  2: [['One Ace, four mystery players', 'Only the Ace has skills. He keeps his own and can learn three more: the lit ones can do something now.'],
    ['The card with a face', 'Anybody may play it. When the Ace plays it himself it does more: then the ring round his face is green. Three at most.'],
    ['After a win', 'Pick a special card for an old one. An elite also teaches a skill. The shop on the map upgrades your cards.'],
    ['Three stages, three bosses', 'The map shows the boss from the start: grow with him in mind. Lose one match, and the run is over.'],
    ['Lose a challenge, miss a turn', 'Stopped, beaten or a lost duel: he is stunned until the next turn is over. No ball, no defending, no skill.'],
    ['Black cards are curses', 'Bosses and events put them into your deck. No suit, no number, no use. Training and the shop take them out.']],
};
export function drawRules(r, pageNo, t = 9) {
  const { ctx } = r; ctx.save(); ctx.globalAlpha = enter(t, 0.18); shade(ctx, 0.9); txt(ctx, ['Cards', 'Turns', 'Your Ace'][pageNo], 26, 32, 22, { italic: 1, line: 4 });
  if (!pageNo) {
    txt(ctx, 'Bring their Ace down to 0 HP. There is no clock.', 100, 31, 12.5, { c: N.dim });
    PAIRS.forEach(([a, b, text], i) => { const x = 26 + i * 146; drawCard(r, card(a, SUIT_IDS[i], 7 + i), { x, y: 42, w: 48, h: 67 }); drawCard(r, card(b, SUIT_IDS[i + 1], 3 + i), { x: x + 72, y: 42, w: 48, h: 67 }); txt(ctx, 'needs', x + 60, 79, 9, { align: 'center', c: N.gold }); lines(ctx, text, 10.6, 134).slice(0, 2).forEach((q, j) => txt(ctx, q, x, 121 + j * 11, 10.6, { w: 500 })); });
    SMALL.forEach(([a, text], i) => { const x = 26 + i * 72; drawCard(r, card(a, SUIT_IDS[(3 + i) % 4], 9), { x, y: 142, w: 34, h: 48 }); lines(ctx, text, 8.8, 34).slice(0, 5).forEach((q, j) => txt(ctx, q, x + 36.5, 150 + j * 9, 8.8, { w: 500, max: 34 })); });
    SUIT_IDS.forEach((s, i) => { drawIcon(r, SUITS[s].icon, 26 + i * 84, 198, 17); txt(ctx, SUITS[s].name, 47 + i * 84, 211, 13); });
    txt(ctx, 'Judgement: the top card of a deck is turned over, its suit decides.', 26, 230, 11.5, { w: 500 }); txt(ctx, 'Duel: both teams show a card, the higher number wins.', 26, 243, 11.5, { w: 500 });
  } else TEXT[pageNo].forEach(([a, b], i) => { const n = TEXT[pageNo].length, step = n > 6 ? 30 : 34, h = step - (n > 6 ? 2 : 3), y = 42 + i * step; plate(ctx, 24, y, 432, h, { l: 4, r: 4, fill: [N.plate, N.navy] }); ctx.fillStyle = N.gold; ctx.fillRect(18, y + 1, 4, h - 2); txt(ctx, a, 36, y + h * 0.42, 13.5, { italic: 1 }); txt(ctx, b, 36, y + h * 0.81, 10.6, { w: 500, max: 410 }); });
  txt(ctx, `{tap}: ${pageNo > 1 ? 'close' : 'more'}   ${pageNo + 1} of 3`, 456, 262, 12, { align: 'right', c: N.gold }); ctx.restore();
}
