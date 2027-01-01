// Card mode: skills the man on the ball uses himself, once a turn (the key `act` in data/cardskills.js). Each one is a generator like those of
// rules.js; 'over' = he may play no more cards this turn.
import { trait, traits } from './skills.js';
import { SKILLS } from '../../data/cardskills.js';
import { isCurse } from '../../data/cardmode.js';
import { N, out, steady, stun, drop, draw, rob, show, real } from './hand.js';
import { canDuel, freeDuel } from './duel.js';

// Men of the other side he may stun: nobody who sits out already or cannot be stunned, so that no card is wasted
const rivals = (M) => M.teams[1 - M.side].men.filter((m) => !out(M, m) && !steady(M, m));
const reds = (T) => T.hand.filter((c) => c.suit === 'red');
const MAY = {
  challenge: (M) => !M.used && canDuel(M) && rivals(M).length > 0, // before his first card: else there would be nothing to lose
  stakes: (M) => !M.used && canDuel(M),
  dare: (M, T, D, { dare: P }) => canDuel(M) && !(P.clear && (M.shot || M.clear)) && !(P.hp && M.shot) && !(P.rob && D.hand.length < 2),
  heal: (M, T) => T.hp < T.max && !M.once.has(`heal${T.side}`) && reds(T).length > 1,
  tell: (M, T, D) => !M.shot && !M.clear && T.hand.length > 1 && D.hand.length > 0,
  bluff: (M, T) => !M.shot && !M.coach && T.hand.length > 1,
  cycle: (M, T) => T.hand.length > 0,
  scout: (M, T, D) => T.hand.length > 0 && D.hand.length > 0,
};
export const actsOf = (M) => traits(M.car, 'act').filter(([id, k]) => !M.done.has(id) && MAY[k](M, M.teams[M.side], M.teams[1 - M.side], SKILLS[id])).map(([skill, act]) => ({ skill, act, who: M.car }));

const pay = function* (T, c, side) { drop(T, c); yield { ev: 'discard', side, cards: [c], why: 'pay' }; };
const ACTS = {
  // a duel of numbers he asks for: who wins it says who of them is stunned
  * challenge(M, { who, skill }) {
    const r = yield* freeDuel(M, who, skill); if (!r) return null;
    yield r.event;
    const L = rivals(M), m = r.mine > r.theirs && L.length ? (L.length > 1 ? yield { ask: 'target', side: M.side, men: L, who, skill, why: 'challenge' } : null) ?? L[0] : null;
    if (m) yield* stun(M, [m], 1 - M.side);
    return r.theirs > r.mine ? 'over' : null;
  },
  // ... and here the one who wins takes both cards, level = everybody keeps his own
  * stakes(M, { who, skill }, T, D) {
    const r = yield* freeDuel(M, who, skill, { stakes: true }); if (!r) return null;
    const { a, d } = r, W = r.mine > r.theirs ? T : r.theirs > r.mine ? D : null;
    // out of the discards again, if there is room in his hand
    const back = (to, c) => { const pile = (c.side === T.side ? T : D).disc; if (to.hand.length < N.full) { pile.splice(pile.indexOf(c), 1); to.hand.push(c); to.open.add(c); return true; } return false; };
    const got = W ? [d, a].filter((c) => back(W, c)) : []; if (!W) { back(T, a); back(D, d); }
    yield { ...r.event, takes: W ? W.side : null, got };
    return null;
  },
  // ... and here it is for something he gets
  * dare(M, { who, skill }) {
    const { side } = M, r = yield* freeDuel(M, who, skill, { dare: true }); if (!r) return null;
    yield r.event; if (r.mine <= r.theirs) return null;
    const P = SKILLS[skill].dare;
    if (P.clear) { M.clear = true; yield { ev: 'ready', side, who, skill, what: 'clear' }; }
    if (P.hp) { M.power += P.hp; yield { ev: 'ready', side, who, skill, what: 'power' }; }
    if (P.rob) yield* rob(M, 1 - side, P.rob, 'skill');
    if (P.draw) yield* draw(M, side, P.draw, 'skill');
    return null;
  },
  // two red cards for an HP of your goal
  * heal(M, { who, skill }, T) {
    const { side } = M, a = yield { ask: 'give', side, cards: reds(T), who, skill, why: 'heal' }, b = a && (yield { ask: 'give', side, cards: reds(T).filter((c) => c !== a), who, skill, why: 'heal', first: a });
    if (!b) { M.done.delete(skill); return null; }
    M.once.add(`heal${side}`);
    yield { ev: 'skill', who, skill }; drop(T, a); drop(T, b); yield { ev: 'discard', side, cards: [a, b], why: 'pay' };
    T.hp++; yield { ev: 'heal', side, who, hp: T.hp };
    return null;
  },
  // they show a card: one of the same suit, and no card of theirs can block
  * tell(M, { who, skill }, T, D) {
    const { side } = M, same = ([c]) => real(T).filter((q) => q.suit === c.suit);
    yield { ev: 'skill', who, skill };
    const list = yield* show(M, 1 - side, D.hand, 1, who, skill, (L) => same(L).length > 0), cards = same(list);
    const c = cards.length ? yield { ask: 'give', side, cards, seen: list, who, skill, why: 'tell' } : null;
    if (c) { yield* pay(T, c, side); M.clear = true; yield { ev: 'ready', side, who, skill, what: 'clear' }; }
    return null;
  },
  // he puts a card down and asks for a Fist: if they have none, it was a Coach
  * bluff(M, { who, skill }, T, D) {
    const { side } = M, c = yield { ask: 'give', side, cards: T.hand.slice(), who, skill, why: 'bluff' };
    if (!c) { M.done.delete(skill); return null; }
    yield { ev: 'skill', who, skill }; yield* pay(T, c, side);
    const L = D.hand.filter((q) => q.suit === 'red');
    if (L.length) yield* show(M, 1 - side, L, 1, who, skill); else { M.coach = true; yield { ev: 'ready', side, who, skill, what: 'coach' }; }
    return null;
  },
  // a card for another one, two for a yellow one
  * cycle(M, { who, skill }, T) {
    const { side } = M, c = yield { ask: 'give', side, cards: T.hand.slice(), who, skill, why: 'cycle' };
    if (!c) { M.done.delete(skill); return null; }
    yield { ev: 'skill', who, skill }; yield* pay(T, c, side); yield* draw(M, side, c.suit === 'yellow' ? 2 : 1, 'skill');
    return null;
  },
  // they show two: one of yours with the suit of either, and you draw two
  * scout(M, { who, skill }, T, D) {
    const { side } = M, same = (L) => real(T).filter((q) => L.some((c) => c.suit === q.suit));
    yield { ev: 'skill', who, skill };
    const list = yield* show(M, 1 - side, D.hand, 2, who, skill, (L) => same(L).length > 0), cards = same(list);
    const c = cards.length ? yield { ask: 'give', side, cards, seen: list, who, skill, why: 'scout' } : null;
    if (c) { yield* pay(T, c, side); yield* draw(M, side, 2, 'skill'); }
    return null;
  },
};
export function* act(M, u) { M.done.add(u.skill); return yield* ACTS[u.act](M, u, M.teams[M.side], M.teams[1 - M.side]); }

// He has won the ball from `side` (key `swap`): they show a card, he may take it for one of his.
export function* swap(M, by, side, skill) {
  const T = M.teams[by.side], O = M.teams[side];
  if (!trait(by, 'swap') || !O.hand.length || !real(T).length) return;
  yield { ev: 'skill', who: by, skill };
  const list = yield* show(M, side, O.hand, 1, by, skill, () => true), got = list[0], gave = yield { ask: 'give', side: by.side, cards: real(T), seen: list, who: by, skill, why: 'swap' };
  if (!gave || isCurse(got)) return;
  O.hand.splice(O.hand.indexOf(got), 1, gave); T.hand.splice(T.hand.indexOf(gave), 1, got);
  O.open.delete(got); T.open.delete(gave); O.open.add(gave); T.open.add(got); // both sides know what has changed hands
  yield { ev: 'swap', side: by.side, got, gave };
}
