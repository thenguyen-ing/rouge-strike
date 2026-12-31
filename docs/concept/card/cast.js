// DEMO of the card mode: two teams of five (yours 1-2-1, theirs 2-1-1, so that somebody can stand in the way of your shots) out of the players of the game, with the decks of section 7 of the design.
import { PLAYERS } from '../../../src/data/players.js';
import { SKILLS } from '../../../src/data/skills.js';
import { eff } from '../../../src/data/stats.js';
import { makeRoster } from '../../../src/engine/roster.js';

const FACE = { C: 5, B: 6, A: 7, S: 8, SS: 9, SSS: 9, UR: 10 };
const FAM = { dribble: 'S', tackle: 'S', shoot: 'P', block: 'P', pass: 'T', intercept: 'T' }, DEFENDS = ['tackle', 'block', 'intercept'];
// keywords; every dribble skill gives a longer run, every pass skill helps the next shot by 1, every defence skill starts a counter
const MORE = { curve_shot: { curve: 2 }, knuckle_shot: { wobble: 1 }, long_shot: { long: true }, through_pass: { a: 5, setup: 2 }, one_two: { wall: true } };
export function skillCard(id) {
  const s = SKILLS[id], v = FACE[s.rank], base = { guts: s.cost, id, name: s.name, rank: s.rank };
  if (s.type === 'save') return { hand: 'cat', v, ...base };
  const d = DEFENDS.includes(s.type);
  return { fam: FAM[s.type], a: d ? 4 : v, d: d ? v : 4, side: d ? 'd' : 'a', ...base, setup: s.type === 'pass' ? 1 : 0, ...MORE[id] };
}
const PRINT = [[4, 5], [5, 3], [3, 4], [4, 5]], suit = (fam, n) => PRINT.slice(0, n).map(([a, d]) => ({ fam, a, d }));
const DECK = { FW: [3, 4, 2, 0], MF: [3, 2, 3, 1], DF: [3, 3, 3, 0] };
const plainDeck = ([s, p, t, wall]) => [...suit('S', s), ...suit('P', p), ...suit('T', t), ...Array.from({ length: wall }, () => ({ fam: 'T', a: 4, d: 5, wall: true }))];
const keeperDeck = () => [['cat', 2], ['cat', 2], ['cat', 3], ['cat', 4], ['pun', 2], ['pun', 3], ['pun', 3], ['pun', 4]].map(([hand, v]) => ({ hand, v }));

const points = (p, keys) => Object.fromEntries(keys.map((k) => [k, Math.round(eff(p, k) / 3)]));
// `skills`: cards of his own, which take the place of plain ones; `lane`: where he stands across the pitch (0..32)
function man(roster, id, lane, skills) {
  const t = PLAYERS.find((p) => p.id === id), who = { ...t, ...roster[id], edition: 'base' }, gk = t.pos === 'GK';
  const deck = gk ? keeperDeck() : plainDeck(DECK[t.pos]);
  for (const c of skills.map(skillCard)) { // out goes the weakest plain card of its own kind
    const like = deck.filter((q) => !q.guts && !q.wall && (gk ? q.hand === c.hand : q.fam === c.fam)).sort((a, b) => (gk ? a.v - b.v : a.a + a.d - b.a - b.d))[0];
    if (like) deck.splice(deck.indexOf(like), 1);
    deck.push(c);
  }
  return { who, id, name: who.name, pos: t.pos, style: t.style, rarity: t.rarity, lane, maxGuts: t.guts, b: points(t, gk ? ['cat', 'pun'] : ['dri', 'sho', 'pas', 'tac', 'blk', 'int']), deck };
}
export function cast(seed = 17) {
  const R = makeRoster(seed);
  return {
    home: { name: 'You', men: [
      man(R, 'gk6', 16, ['quick_hands']), man(R, 'df3', 18, ['sixth_sense']),
      man(R, 'mf4', 7, ['through_pass']), man(R, 'mf12', 26, ['body_feint', 'one_two']), man(R, 'fw3', 15, ['curve_shot', 'drive_shot']),
    ] },
    away: { name: 'Harbor United', men: [
      man(R, 'gk2', 16, ['safe_hands']), man(R, 'df10', 11, ['shoulder_charge', 'iron_wall']), man(R, 'df9', 22, ['slide_tackle']),
      man(R, 'mf3', 16, ['laser_pass', 'step_over']), man(R, 'fw12', 17, ['knuckle_shot']),
    ] },
  };
}
