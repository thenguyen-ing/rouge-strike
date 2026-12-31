// DEMO, "generals" version: how the other side answers the questions of rules.js. It knows its own hand, how many cards you hold and
// what lies open; never which cards you hold.
import { fxOf, guards, has, keeper, nextMen, zoneFor } from './rules.js';

const count = (T, type) => T.hand.filter((c) => c.type === type).length;
const KEEP = { block: 6, shoot: 5.4, intercept: 4, tackle: 4.2, dribble: 4.4, onetwo: 4.6, coach: 3, fast: 5, restrict: 3.6 };
// the same kind for the third time is worth less
const worth = (T, c) => KEEP[c.type] - Math.max(0, count(T, c.type) - 2) * 1.2 + (c.rare ? 1 : 0) + (c.sig ? 0.6 : 0);

export function decide(M, q) {
  const T = M.teams[q.side], rnd = () => M.rng.next();
  switch (q.ask) {
    case 'play': return choose(M, q.uses, T);
    case 'answer': {
      const cards = q.uses.filter((u) => u.card), duel = q.uses.find((u) => u.skill), high = Math.max(0, ...T.hand.map((c) => c.n));
      const as = q.against.as, power = cards.reduce((a, u) => a + (as === 'shoot' ? fxOf(u.card, [...guards(M), keeper(T)]).worth ?? 1 : 1), 0);
      if (as === 'shoot') {
        if (duel && high >= 9 && (power < q.need || rnd() < 0.4)) return duel;
        if (power >= q.need) return cards.sort((a, b) => worth(T, a.card) - worth(T, b.card) + (a.card.type === 'block' ? 0.5 : 0) - (b.card.type === 'block' ? 0.5 : 0))[0];
        return duel && high >= 6 ? duel : null; // half a wall is a wasted card
      }
      if (duel && high >= 11) return duel;
      if (cards.length) return cards.sort((a, b) => worth(T, a.card) - worth(T, b.card))[0];
      return null;
    }
    case 'duel': { const L = T.hand.slice().sort((a, b) => b.n - a.n); return L.find((c) => c.type !== 'block' && c.n >= L[0].n - 1) ?? L[0]; }
    case 'steal': return q.cards.sort((a, b) => a.n - b.n)[0];
    case 'discard': return T.hand.slice().sort((a, b) => worth(T, a) - worth(T, b)).slice(0, q.n);
    case 'take': return q.cards.slice().sort((a, b) => worth(T, b) - worth(T, a))[0];
    case 'pick': return M.rng.int(q.n);
    case 'corner': { const L = [0, 1, 2].filter((c) => c !== q.out); return L[M.rng.int(L.length)]; }
    case 'next': return next(M, q.men, T);
    default: return null;
  }
}

function choose(M, list, T) {
  if (!list.length) return null;
  const of = (as) => list.filter((u) => u.as === as), pure = (L) => L.slice().sort((a, b) => (a.card.type === a.as ? 0 : 1) - (b.card.type === b.as ? 0 : 1) || worth(T, a.card) - worth(T, b.card))[0];
  if (of('fast').length) return of('fast')[0];
  const D = M.teams[1 - M.side], shots = M.z === 3 ? of('shoot') : [], moves = [...of('onetwo'), ...of('dribble')], foes = guards(M), hold = D.hand.length;
  const ahead = M.turn < 3 && nextMen(M).some((m) => zoneFor(M.side, m.at) > M.z), aim = count(T, 'shoot') > 0;
  const free = moves.find((u) => fxOf(u.card, [M.car]).sure);
  if (free && (M.z < 3 || (foes.length && shots.length))) return free;
  if (M.z < 3) {
    if (moves.length && !foes.length) return pure(moves); // nobody there: free ground
    if (!M.used && of('restrict').length && hold) return of('restrict')[0]; // ... and the pass is safe after a card
    // a pass costs a turn, a run may cost the ball
    if (ahead && (3 - M.turn >= 3 - M.z || !moves.length) && (M.used || hold < 3 || !moves.length)) return null;
    if (!moves.length || (!aim && M.used && M.turn < 3)) return null;
    return has(M.car, 'lob') && of('onetwo').length ? of('onetwo')[0] : pure(moves);
  }
  const strong = has(M.car, 'cannon') || has(M.car, 'silence'), later = M.turn < 3 && !strong && nextMen(M).some((m) => zoneFor(M.side, m.at) === 3 && (has(m, 'cannon') || has(m, 'silence')));
  if (!shots.length) return !M.used && of('restrict').length ? of('restrict')[0] : null;
  if (of('restrict').length && hold) return of('restrict')[0];
  if (later && foes.length) return null;
  // one man in the way and cards in their hand: past him first, if there is a card to spare for it
  if (foes.length === 1 && moves.length && hold >= 3 && !has(M.car, 'cannon')) return pure(moves);
  if (of('coach').length) return of('coach')[0];
  const K = D.men[0];
  return shots.sort((a, b) => bad(K, a.card) - bad(K, b.card) || good(M, b.card) - good(M, a.card) || (a.card.type === 'shoot' ? 0 : 1) - (b.card.type === 'shoot' ? 0 : 1))[0];
}
const good = (M, c) => { const F = fxOf(c, [M.car]); return (F.dmg ?? 0) + (F.need ?? 0) + (F.silent ? 0.5 : 0) + (F.draw ? 0.2 : 0); };
const bad = (K, c) => (has(K, 'gloves') && c.suit === 'yellow') || (has(K, 'reader') && c.n <= 4) ? 1 : 0;

function next(M, men, T) {
  const shoot = count(T, 'shoot') > 0, val = (m) => { const z = zoneFor(M.side, m.at); return (z - M.z) * 2 + (z === 3 && m.pos === 'FW' && shoot ? 2 : 0) + (has(m, 'conductor') ? 0.6 : 0) + (has(m, 'lob') && z < 3 && count(T, 'onetwo') ? 1 : 0); };
  return men.slice().sort((a, b) => val(b) - val(a))[0];
}
