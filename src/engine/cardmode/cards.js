// Card mode: the cards a player brings, and what may be done with a deck.
import { GENERALS, PACKS, TYPES } from '../../data/cardmode.js';

const LETTER = { r: 'red', y: 'yellow', g: 'green', p: 'purple' };
export const MIN_DEFENCE = 8; // a deck keeps at least this many defence cards
export const isDefence = (c) => TYPES[c.type].kind === 'defence';
export const special = (c) => !!(c.rare || c.own); // won or paid for: it stays when the player goes
// The eight cards of a player; the first is his own.
export function packOf(skill) {
  const g = GENERALS.findIndex((q) => q.skill === skill);
  return PACKS[skill].split(' ').map((s, k) => { const [type, l] = s.split(':'); return { type, suit: LETTER[l], n: 1 + ((g * 5 + k * 8) % 13), ...(k ? {} : { sig: skill }) }; });
}
