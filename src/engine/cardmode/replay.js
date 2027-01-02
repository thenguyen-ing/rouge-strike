// Card mode: a match on disk. A match is its seed and your answers in order; everything else (their answers too) follows from them.
import { decide } from './ai.js';

const HAND = new Set(['duel', 'discard', 'show']), MANY = new Set(['discard', 'show']), PLACE = new Set(['pick', 'look', 'corner', 'may']), LIST = { play: 'uses', answer: 'uses', steal: 'cards', take: 'cards', give: 'cards', next: 'men', target: 'men' };
// The number of the rules: a match saved under older ones would end elsewhere and begins anew. Raise it with every change of rules, AI, packs or skills.
export const RULES = 7;
// an answer as a number (a list of numbers when cards are put down); -1 = none
export function encode(M, q, a) {
  if (PLACE.has(q.ask)) return a;
  const L = HAND.has(q.ask) ? M.teams[q.side].hand : q[LIST[q.ask]];
  return MANY.has(q.ask) ? a.map((c) => L.indexOf(c)) : a ? L.indexOf(a) : -1;
}
export function decode(M, q, v) {
  if (PLACE.has(q.ask)) return v;
  const L = HAND.has(q.ask) ? M.teams[q.side].hand : q[LIST[q.ask]];
  return MANY.has(q.ask) ? v.map((i) => L[i]) : L[v] ?? null; // -1 = none
}
// Plays the answers again. Returns the step of the generator the match stands at (a question for you, or the end).
export function catchUp(M, G, log) {
  let step = G.next(), i = 0;
  while (!step.done) {
    const q = step.value;
    if (q.ask && q.side === 0) { if (i >= log.length) break; step = G.next(decode(M, q, log[i++])); } else step = G.next(q.ev ? undefined : decide(M, q));
  }
  return step;
}
