// Card mode: skills the man on the ball uses himself, once a turn (the key `act` in data/cardskills.js). Each one is a generator like those of
// rules.js; 'over' = he may play no more cards this turn.
import { trait, traits } from './skills.js';
import { N, out, steady, stun, drop, draw, show, counts } from './hand.js';

// Men of the other side he may challenge: nobody who sits out already or cannot be stunned, so that no card is wasted
const rivals = (M) => M.teams[1 - M.side].men.filter((m) => !out(M, m) && !steady(M, m));
const reds = (T) => T.hand.filter((c) => c.suit === 'red');
const MAY = {
  challenge: (M, T, D) => !M.used && T.hand.length > 0 && D.hand.length > 0 && rivals(M).length > 0, // before his first card: else there would be nothing to lose
  stakes: (M, T, D) => !M.used && T.hand.length > 0 && D.hand.length > 0 && D.men.some((m) => m.at && !out(M, m)),
  heal: (M, T) => T.hp < T.max && !M.once.has(`heal${T.side}`) && reds(T).length > 1,
  tell: (M, T, D) => !M.shot && !M.clear && T.hand.length > 1 && D.hand.length > 0,
  bluff: (M, T) => !M.shot && !M.coach && T.hand.length > 1,
  cycle: (M, T) => T.hand.length > 0,
  scout: (M, T, D) => T.hand.length > 0 && D.hand.length > 0,
};
export const actsOf = (M) => traits(M.car, 'act').filter(([id, k]) => !M.done.has(id) && MAY[k](M, M.teams[M.side], M.teams[1 - M.side])).map(([skill, act]) => ({ skill, act, who: M.car }));

const pay = function* (T, c, side) { drop(T, c); yield { ev: 'discard', side, cards: [c], why: 'pay' }; };
const ACTS = {
  // a duel of numbers he asks for
  * challenge(M, { who, skill }, T, D) {
    const { side } = M, foe = yield { ask: 'target', side, men: rivals(M), who, skill, why: 'challenge' };
    if (!foe) { M.done.delete(skill); return null; }
    yield { ev: 'skill', who, skill };
    const d = yield { ask: 'duel', side: 1 - side, who: foe, against: who, free: true, skill }, a = yield { ask: 'duel', side, who, against: foe, free: true, skill };
    drop(D, d); drop(T, a);
    const mine = counts(T, a), theirs = counts(D, d);
    yield { ev: 'duel', side, by: foe, mine: a, theirs: d, plus: [mine - a.n, theirs - d.n], won: theirs > mine, level: theirs === mine, free: true, skill };
    if (mine > theirs) yield* stun(M, [foe], 1 - side);
    return theirs > mine ? 'over' : null;
  },
  // the same, but for the two cards: the winner takes both, level = everybody keeps his own
  * stakes(M, { who, skill }, T, D) {
    const { side } = M, foe = yield { ask: 'target', side, men: D.men.filter((m) => m.at && !out(M, m)), who, skill, why: 'stakes' };
    if (!foe) { M.done.delete(skill); return null; }
    yield { ev: 'skill', who, skill };
    const d = yield { ask: 'duel', side: 1 - side, who: foe, against: who, free: true, skill }, a = yield { ask: 'duel', side, who, against: foe, free: true, skill };
    const mine = counts(T, a), theirs = counts(D, d), W = mine > theirs ? T : theirs > mine ? D : null;
    drop(D, d); drop(T, a);
    // out of the discards again, if there is room in his hand
    const back = (to, c) => { const pile = (c.side === T.side ? T : D).disc; if (to.hand.length < N.full) { pile.splice(pile.indexOf(c), 1); to.hand.push(c); to.open.add(c); return true; } return false; };
    const got = W ? [d, a].filter((c) => back(W, c)) : []; if (!W) { back(T, a); back(D, d); }
    yield { ev: 'duel', side, by: foe, mine: a, theirs: d, plus: [mine - a.n, theirs - d.n], won: theirs > mine, level: theirs === mine, free: true, stakes: true, takes: W ? W.side : null, got, skill };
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
    const { side } = M, same = ([c]) => T.hand.filter((q) => q.suit === c.suit);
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
    const { side } = M, same = (L) => T.hand.filter((q) => L.some((c) => c.suit === q.suit));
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
  if (!trait(by, 'swap') || !O.hand.length || !T.hand.length) return;
  yield { ev: 'skill', who: by, skill };
  const list = yield* show(M, side, O.hand, 1, by, skill, () => true), got = list[0], gave = yield { ask: 'give', side: by.side, cards: T.hand.slice(), seen: list, who: by, skill, why: 'swap' };
  if (!gave) return;
  O.hand.splice(O.hand.indexOf(got), 1, gave); T.hand.splice(T.hand.indexOf(gave), 1, got);
  O.open.delete(got); T.open.delete(gave); O.open.add(gave); T.open.add(got); // both sides know what has changed hands
  yield { ev: 'swap', side: by.side, got, gave };
}
