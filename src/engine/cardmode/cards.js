// Card mode: a deck of 20, and what may be done with it. The Ace brings eight cards (the first is his own), every mystery player three plain ones.
import { GENERALS, PACKS, TYPES, FORMATIONS, AREA_POS, SUIT_IDS, goldOf } from '../../data/cardmode.js';

const LETTER = { r: 'red', y: 'yellow', g: 'green', p: 'purple' };
export const DECK = 20, MAX_COPIES = 3; // MAX_COPIES = cards of the Ace's own kind in a deck
export const LEAST = { shoot: 4, block: 3, move: 3, defence: 7 }; // what every deck has at least
const BRINGS = { GK: [['block', 'block', 'intercept']], DF: [['block', 'tackle', 'intercept'], ['tackle', 'onetwo', 'dribble']], MF: [['onetwo', 'dribble', 'tackle'], ['onetwo', 'dribble', 'intercept']], FW: [['shoot', 'shoot', 'dribble'], ['shoot', 'onetwo', 'shoot']] };
const kind = (c) => TYPES[c.type].kind;
export const isDefence = (c) => kind(c) === 'defence';
export const isMove = (c) => c.type === 'dribble' || c.type === 'onetwo';
export const posOf = (f) => ['GK', ...FORMATIONS[f].flatMap((n, i) => Array(n).fill(AREA_POS[i]))];
// The eight cards of a player; the first is his own.
export function packOf(skill) {
  const g = GENERALS.findIndex((q) => q.skill === skill);
  return PACKS[skill].split(' ').map((s, k) => { const [type, l] = s.split(':'); return { type, suit: LETTER[l], n: 1 + ((g * 5 + k * 8) % 13), ...(k ? {} : { sig: skill }) }; });
}
// The deck of a team. seats = [{ pos, skills }], skills[0] = what a man comes with (none: a mystery player); `first` = place of the Ace who brings all eight,
// a further Ace brings his own card and two more. What is missing for a deck that can be played takes the place of something there is enough of.
export function buildDeck(rng, seats, first) {
  const deck = packOf(seats[first].skills[0]), met = {}, main = deck.length;
  seats.forEach((s, i) => {
    if (i === first) return;
    if (s.skills.length) { deck.push(...packOf(s.skills[0]).slice(0, 3)); return; }
    const k = met[s.pos] = (met[s.pos] ?? -1) + 1, L = BRINGS[s.pos]; for (const type of L[k % L.length]) deck.push({ type, suit: rng.pick(SUIT_IDS), n: 1 + rng.int(13) });
  });
  const is = (type) => (c) => c.type === type, count = (t) => deck.filter(t).length, tactic = (c) => kind(c) === 'tactic', other = (c) => isDefence(c) && c.type !== 'block';
  // the plain cards of the others go first, then those of the Ace, never his own
  const change = (from, type) => { let i = deck.findLastIndex((c, k) => k >= main && !c.sig && from(c)); if (i < 0) i = deck.findLastIndex((c) => !c.sig && from(c)); if (i >= 0) deck[i] = { ...deck[i], type }; return i >= 0; };
  const fill = (least, t, to, from) => { for (let k = 0; k < DECK && count(t) < least; k++) if (!from.some(([c, keep]) => count(c) > keep && change(c, to()))) break; };
  fill(LEAST.block, is('block'), () => 'block', [[other, 2], [isMove, LEAST.move], [tactic, 1], [is('shoot'), LEAST.shoot]]);
  fill(LEAST.shoot, is('shoot'), () => 'shoot', [[isMove, LEAST.move], [tactic, 1], [other, 2], [is('block'), LEAST.block]]);
  fill(LEAST.defence, isDefence, () => (count(is('tackle')) > count(is('intercept')) ? 'intercept' : 'tackle'), [[isMove, LEAST.move], [tactic, 1], [is('shoot'), LEAST.shoot]]);
  return deck;
}
// What a card becomes when it is improved, or null: an own card and a special one are as good as they get
export const better = (c) => (c.sig || c.rare || !goldOf(c.type) ? null : { ...c, rare: goldOf(c.type) });
// Why card i of a deck cannot make room for `card` (null = it can)
export function whyStays(deck, i, card) {
  if (deck[i].sig) return 'His own card stays';
  const after = deck.map((q, k) => (k === i ? card : q)), low = (t, n) => after.filter(t).length < Math.min(n, deck.filter(t).length);
  for (const type of ['shoot', 'block']) if (low((c) => c.type === type, LEAST[type])) return `Keep ${LEAST[type]} ${TYPES[type].name}s`;
  return low(isDefence, LEAST.defence) ? `Keep ${LEAST.defence} defence cards` : null;
}
