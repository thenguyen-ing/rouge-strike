// Card mode: how the other side answers the questions of rules.js. It knows its own hand, how many cards you hold and
// what lies open; never which cards you hold.
import { fxOf, guards, keeper, nextMen, zoneFor, limitOf, sureOf } from './rules.js';
import { trait, sum, holder } from './skills.js';

const count = (T, type) => T.hand.filter((c) => c.type === type).length;
const KEEP = { block: 6, shoot: 5.4, intercept: 4, tackle: 4.2, dribble: 4.4, onetwo: 4.6, coach: 3, fast: 5, restrict: 3.6, foresee: 3.4, exhaust: 3.5 };
// What to hold on to when the hand is cut: with the ball what brings a goal, without it what stops one.
const HOLD = { block: 4.2, shoot: 7, intercept: 2.6, tackle: 2.6, dribble: 4.6, onetwo: 5, coach: 4, fast: 6, restrict: 3.4, foresee: 3.6, exhaust: 3.4 }, WAIT = { block: 7, shoot: 5.4, intercept: 5.2, tackle: 5.4, dribble: 3.6, onetwo: 3.8, coach: 3, fast: 5, restrict: 3, foresee: 3, exhaust: 3 };
const LESS = { block: 1.4, shoot: 2.4, coach: 3 };
function putDown(T, q) {
  const W = q.lost ? WAIT : HOLD, left = T.hand.slice(), gone = [];
  const val = (c) => W[c.type] + (c.rare ? 1 : 0) + (c.sig ? 0.6 : 0) - (left.filter((k) => k.type === c.type).length - 1) * (LESS[c.type] ?? 1.6);
  while (gone.length < q.n) { const c = left.sort((a, b) => val(a) - val(b))[0]; left.splice(left.indexOf(c), 1); gone.push(c); }
  return gone;
}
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
    case 'discard': return putDown(T, q);
    case 'take': return q.cards.slice().sort((a, b) => worth(T, b) - worth(T, a))[0];
    case 'pick': { const H = M.teams[1 - q.side], i = H.hand.findIndex((c) => H.open.has(c) && c.type === 'block'); return i >= 0 ? i : M.rng.int(q.n); } // a Block it has seen
    case 'look': { const H = M.teams[1 - q.side], L = H.hand.map((_, i) => i).filter((i) => !H.open.has(H.hand[i])); return L.length ? L[M.rng.int(L.length)] : 0; }
    case 'show': return M.rng.shuffle(q.cards).slice(0, q.n);
    case 'give': return give(T, q);
    case 'target': return guards(M).find((m) => q.men.includes(m)) ?? (q.why === 'exhaust' ? q.men.find((m) => m.pos === 'DF') : null) ?? q.men[M.rng.int(q.men.length)];
    case 'corner': { const L = [0, 1, 2].filter((c) => c !== q.out); return L[M.rng.int(L.length)]; }
    case 'next': return next(M, q.men, T);
    default: return null;
  }
}

// The card that is missed least, but never the last Shoot; null = it is not worth it
function give(T, q) {
  const L = q.cards.filter((c) => c.type !== 'shoot' || count(T, 'shoot') > 1).sort((a, b) => worth(T, a) - worth(T, b)), c = L[0] ?? null;
  return q.why === 'swap' && c && worth(T, q.seen[0]) < worth(T, c) + 0.5 ? null : c;
}

function choose(M, all, T) {
  if (!all.length) return null;
  const list = all.filter((u) => u.card), acts = (k) => all.find((u) => u.act === k), top = Math.max(0, ...T.hand.map((c) => c.n));
  if (acts('challenge') && top >= 12 && guards(M).length && T.hand.length > 2) return acts('challenge');
  if (acts('scout')) return acts('scout');
  if (acts('cycle') && T.hand.length > 1) return acts('cycle');
  if (M.z === 3 && T.hand.length > 2 && list.some((u) => u.as === 'shoot')) { const a = acts('tell') ?? (count(T, 'coach') ? null : acts('bluff')); if (a) return a; }
  if (!list.length) return null;
  const of = (as) => list.filter((u) => u.as === as), pure = (L) => L.slice().sort((a, b) => (a.card.type === a.as ? 0 : 1) - (b.card.type === b.as ? 0 : 1) || worth(T, a.card) - worth(T, b.card))[0];
  for (const as of ['fast', 'foresee', 'exhaust']) if (of(as).length) return of(as)[0];
  const D = M.teams[1 - M.side], shots = M.z === 3 ? of('shoot') : [], moves = [...of('onetwo'), ...of('dribble')], foes = guards(M), hold = D.hand.length;
  const ahead = M.turn < 3 && nextMen(M).some((m) => zoneFor(M.side, m.at) > M.z), aim = count(T, 'shoot') > 0;
  const free = moves.find((u) => sureOf(M, u));
  if (free && (M.z < 3 || (foes.length && shots.length))) return free;
  if (M.z < 3) {
    if (moves.length && !foes.length) return pure(moves); // nobody there: free ground
    if (!M.used && of('restrict').length && hold) return of('restrict')[0]; // ... and the pass is safe after a card
    const spare = T.hand.length > limitOf(M, T) ? moves.filter((u) => u.card.type === u.as) : [];
    if (spare.length) return pure(spare); // it would be put down anyway
    // a pass costs a turn, a run may cost the ball
    if (ahead && (3 - M.turn >= 3 - M.z || !moves.length) && (M.used || hold < 3 || !moves.length)) return null;
    if (!moves.length || (!aim && M.used && M.turn < 3)) return null;
    return trait(M.car, 'two') && of('onetwo').length ? of('onetwo')[0] : pure(moves);
  }
  const K = D.men[0], shot = () => shots.sort((a, b) => bad(K, a.card) - bad(K, b.card) || good(M, b.card) - good(M, a.card) || (a.card.type === 'shoot' ? 0 : 1) - (b.card.type === 'shoot' ? 0 : 1))[0];
  if (shots.length && foes.length && !M.used && trait(M.car, 'early')) return shot();
  const strong = shooter(M.car), later = M.turn < 3 && !strong && nextMen(M).some((m) => zoneFor(M.side, m.at) === 3 && shooter(m));
  if (!shots.length) return !M.used && of('restrict').length ? of('restrict')[0] : null;
  if (of('restrict').length && hold) return of('restrict')[0];
  if (later && foes.length) return null;
  // one man in the way and cards in their hand: past him first, if there is a card to spare for it
  if (foes.length === 1 && moves.length && hold >= 3 && !sum(M.car, 'need')) return pure(moves);
  if (of('coach').length) return of('coach')[0];
  return shot();
}
const good = (M, c) => { const F = fxOf(c, [M.car]); return (F.dmg ?? 0) + (c.n >= (trait(M.car, 'dmg')?.from ?? 99) ? 1 : 0) + (F.need ?? 0) + (F.silent ? 0.5 : 0) + (F.draw ? 0.2 : 0); };
const bad = (K, c) => (holder(K, c) ? 1 : 0);
const shooter = (m) => !!(sum(m, 'need') || trait(m, 'silent') || trait(m, 'dmg') || trait(m, 'early'));

function next(M, men, T) {
  const shoot = count(T, 'shoot') > 0, val = (m) => { const z = zoneFor(M.side, m.at); return (z - M.z) * 2 + (z === 3 && m.pos === 'FW' && shoot ? 2 : 0) + (trait(m, 'peek') ? 0.6 : 0) + (M.acted.has(m) ? 0.5 : 0) + (trait(m, 'two') && z < 3 && count(T, 'onetwo') ? 1 : 0); };
  return men.slice().sort((a, b) => val(b) - val(a))[0];
}
