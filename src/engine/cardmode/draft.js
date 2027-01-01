// Card mode: the five you begin with (user's design, 2027-01): three formations, you take one; then for each position five players, the keeper first,
// and you take as many as the formation needs. Pure; the same seed offers the same.
import { makeRng, hashSeed } from '../../rng.js';
import { FORMATIONS, GENERALS } from '../../data/cardmode.js';
import { posOf } from './rivals.js';

export const OFFER = { formations: 3, players: 5 };
export function newDraft(seed) {
  const rng = makeRng(hashSeed('draft', seed)), some = (pos) => rng.shuffle(GENERALS.filter((g) => g.pos === pos)).slice(0, OFFER.players).map((g) => g.skill);
  return { seed, formations: rng.shuffle(Object.keys(FORMATIONS)).slice(0, OFFER.formations), offers: { GK: some('GK'), DF: some('DF'), MF: some('MF'), FW: some('FW') }, formation: null, picks: [] };
}
export const seatsOf = (d) => (d.formation ? posOf(d.formation) : []);
// what is being chosen: 'formation', a position, or null = the team is complete
export const stepOf = (d) => (d.formation ? seatsOf(d)[d.picks.length] ?? null : 'formation');
export const offerOf = (d) => d.offers[stepOf(d)] ?? [];
export const leftOf = (d) => seatsOf(d).slice(d.picks.length).filter((p) => p === stepOf(d)).length; // how many still to take here
export function chooseShape(d, f) { if (d.formation || !d.formations.includes(f)) return false; d.formation = f; return true; }
export function choosePlayer(d, skill) { if (!offerOf(d).includes(skill) || d.picks.includes(skill)) return false; d.picks.push(skill); return true; }
// one step back: the same players are on offer again
export function undo(d) { if (d.picks.length) d.picks.pop(); else d.formation = null; }
