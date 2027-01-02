// Card mode: how a run begins: one Ace of five, then one of three formations that have a place for him. Everybody else is a mystery player. Pure; the same seed offers the same.
import { makeRng, hashSeed } from '../../rng.js';
import { FORMATIONS, GENERALS } from '../../data/cardmode.js';
import { SKILLS } from '../../data/cardskills.js';
import { posOf } from './cards.js';

export const OFFER = { aces: 5, formations: 3 };
// Who can be an Ace: no keeper, and nobody whose skill lives on the skills of his teammates (echo)
export const ACES = GENERALS.filter((g) => g.pos !== 'GK' && !SKILLS[g.skill].echo).map((g) => g.skill);
export function newDraft(seed) {
  const rng = makeRng(hashSeed('draft', seed)), offer = rng.shuffle(ACES).slice(0, OFFER.aces);
  return { seed, offer, shapes: Object.fromEntries(offer.map((s) => [s, rng.shuffle(Object.keys(FORMATIONS).filter((f) => posOf(f).includes(SKILLS[s].pos))).slice(0, OFFER.formations)])), ace: null, formation: null };
}
export const stepOf = (d) => (!d.ace ? 'ace' : !d.formation ? 'formation' : null); // what is being chosen, null = ready
export const shapesOf = (d) => (d.ace ? d.shapes[d.ace] : []);
export function chooseAce(d, skill) { if (d.ace || !d.offer.includes(skill)) return false; d.ace = skill; return true; }
export function chooseShape(d, f) { if (d.formation || !shapesOf(d).includes(f)) return false; d.formation = f; return true; }
export function undo(d) { if (d.formation) d.formation = null; else d.ace = null; } // one step back: the same is on offer again
