// DEMO of the Ace mode: the two teams. One Ace with skills and a face, everybody else a mystery player without a skill, one deck of 20 cards.
// Pure (used by main.js and sim.mjs). Everything that is a number to be tuned stands at the top.
import { FORMATIONS, EXTRA_HP, AREA_POS, GENERALS, SUIT_IDS, TYPES } from '../../../src/data/cardmode.js';
import { SKILLS, SKILL_IDS } from '../../../src/data/cardskills.js';
import { packOf } from '../../../src/engine/cardmode/cards.js';

export const DECK = 20, MAX_SKILLS = 4, MAX_COPIES = 3, HP = 3;
export const RIVAL = { 1: { hp: 3, cap: 3, skills: 2, label: '1 Ace' }, 2: { hp: 4, cap: 3, skills: 2, label: '2 Aces' }, 3: { hp: 5, cap: 4, skills: 3, label: '3 Aces' } }; // skills = of their first Ace, the others have 1
export const LEAST = { shoot: 4, block: 3, move: 3, defence: 7 }; // what every deck of 20 has at least
// three basic cards of a mystery player
const BRINGS = { GK: [['block', 'block', 'intercept']], DF: [['block', 'tackle', 'intercept'], ['tackle', 'onetwo', 'dribble']], MF: [['onetwo', 'dribble', 'tackle'], ['onetwo', 'dribble', 'intercept']], FW: [['shoot', 'shoot', 'dribble'], ['shoot', 'onetwo', 'shoot']] };
// not for an Ace: it copies the own skill of a teammate, and they have none
const NO_ACE = new Set(['inspired']);

export const posOf = (f) => ['GK', ...FORMATIONS[f].flatMap((n, i) => Array(n).fill(AREA_POS[i]))];
export const ACES = GENERALS.filter((g) => g.pos !== 'GK' && !NO_ACE.has(g.skill)).map((g) => g.skill);
export const fitting = (skill) => Object.keys(FORMATIONS).filter((f) => posOf(f).includes(SKILLS[skill].pos));
// what an Ace can learn: everything that is not a keeper's, never twice in a team
export const learnable = (team) => SKILL_IDS.filter((s) => SKILLS[s].pos !== 'GK' && !NO_ACE.has(s) && !team.includes(s));
export const isDefence = (c) => TYPES[c.type].kind === 'defence', isMove = (c) => c.type === 'dribble' || c.type === 'onetwo';

// 20 cards: the eight of the first Ace, three of everybody else (a further Ace: his own card and two more of his). copies = cards of the first Ace's own kind
export function deckOf(rng, seats, copies = 1) {
  const main = seats.find((s) => s.main), deck = packOf(main.skill).map((c) => ({ ...c, ace: true })), seen = {};
  for (const s of seats) {
    if (s === main) continue;
    if (s.skill) { deck.push(...packOf(s.skill).slice(0, 3).map((c) => ({ ...c, ace: true }))); continue; }
    const k = seen[s.pos] = (seen[s.pos] ?? -1) + 1; for (const type of BRINGS[s.pos][k % BRINGS[s.pos].length]) deck.push({ type, suit: rng.pick(SUIT_IDS), n: 1 + rng.int(13) });
  }
  const own = deck[0], swap = (from, to) => { let i = deck.findLastIndex((c) => !c.ace && from(c)); if (i < 0) i = deck.findLastIndex((c) => !c.sig && from(c)); if (i >= 0) deck[i] = { ...deck[i], ...to }; return i >= 0; };
  for (let k = 1; k < copies; k++) { const to = { type: own.type, sig: own.sig, ace: true, suit: SUIT_IDS[(SUIT_IDS.indexOf(own.suit) + k) % 4], n: 1 + ((own.n + k * 5) % 13) }; swap((c) => c.type === own.type, to) || swap((c) => TYPES[c.type].kind === TYPES[own.type].kind, to) || swap(() => true, to); }
  const count = (t) => deck.filter(t).length, type = (t) => (c) => c.type === t;
  const fill = (least, t, to, from) => { for (let k = 0; k < DECK && count(t) < least; k++) if (!from.some(([c, keep]) => count(c) > keep && swap(c, { type: to() }))) break; };
  const tactic = (c) => TYPES[c.type].kind === 'tactic', other = (c) => c.type === 'tackle' || c.type === 'intercept';
  fill(LEAST.block, type('block'), () => 'block', [[other, 2], [isMove, LEAST.move], [tactic, 1], [type('shoot'), LEAST.shoot]]);
  fill(LEAST.shoot, type('shoot'), () => 'shoot', [[isMove, LEAST.move], [tactic, 1], [other, 2], [type('block'), LEAST.block]]);
  fill(LEAST.defence, isDefence, () => (count(type('tackle')) > count(type('intercept')) ? 'intercept' : 'tackle'), [[isMove, LEAST.move], [tactic, 1], [type('shoot'), LEAST.shoot]]);
  return deck.map(({ ace, ...c }) => c);
}
function side(rng, formation, aces, copies) { // aces = [{ seat, skills }], the first is the main one
  const seats = posOf(formation).map((pos, i) => { const a = aces.find((q) => q.seat === i); return { pos, skill: a?.skills[0] ?? null, skills: a?.skills ?? [], main: a === aces[0] }; });
  return { formation, seats, captain: aces[0].seat, deck: deckOf(rng, seats, copies) };
}
export const learnSome = (rng, skill, n) => rng.shuffle(learnable([skill])).slice(0, n);
export function yours(rng, skill, formation, learned = [], copies = 1) { return { ...side(rng, formation, [{ seat: posOf(formation).indexOf(SKILLS[skill].pos), skills: [skill, ...learned] }], copies), hp: HP + (EXTRA_HP[formation] ?? 0), cap: 99 }; }
export function theirs(rng, n) {
  const R = RIVAL[n], formation = rng.pick(Object.keys(FORMATIONS)), pos = posOf(formation), seats = rng.shuffle([1, 2, 3, 4]).slice(0, n), aces = [];
  for (const seat of seats) aces.push({ seat, skills: [rng.pick(ACES.filter((s) => SKILLS[s].pos === pos[seat] && !aces.some((a) => a.skills.includes(s))))] });
  for (let k = 1; k < R.skills; k++) aces[0].skills.push(rng.pick(learnable(aces.flatMap((a) => a.skills))));
  return { ...side(rng, formation, aces, 1), hp: R.hp + (EXTRA_HP[formation] ?? 0), cap: R.cap };
}
