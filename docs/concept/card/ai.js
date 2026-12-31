// DEMO of the card mode: how the other side chooses. It never looks at your hidden cards: it knows its own hand, the one card everybody
// sees, your deck (which you may look at too) and what you have been doing lately, and plays the odds against a few hands you could hold.
import { N, parts, outlook, powerOf, whyNot, canWall, keeperOf, LOST } from './rules.js';

const WORTH = { 1: 0.12, 2: 0.15, 3: 0.3, 4: 0.6 }, NEW = 0.06, OPEN = 0.05; // what the ball is worth in a zone, in goals
const HANDS = 3, ROUNDS = 70;

const best = (p, cards, side) => cards.slice().sort((a, b) => powerOf(p, b, side) - powerOf(p, a, side));

// Every sensible plan with these cards (of equal ones only the best are looked at, and skills also kept back).
export function attackPlans(M, car, hand) {
  const of = (f) => best(car, hand.filter((c) => c.fam === f), 'a'), S = of('S'), P = of('P'), T = of('T'), out = [];
  const add = (cards, act, to = null) => { const plan = { cards, act, to }; if (!whyNot(M, plan)) out.push(plan); };
  for (let d = 0; d <= Math.min(2, S.length); d++) {
    const runs = S.slice(0, d), room = N.play - d;
    if (d) add(runs, null);
    for (let k = 1; k <= Math.min(room, P.length); k++) { add([...runs, ...P.slice(0, k)], 'shoot'); if (P[0].guts && k < P.length) add([...runs, ...P.slice(1, k + 1)], 'shoot'); }
    for (let k = 1; k <= Math.min(room, T.length); k++) for (const m of M.play.mates) add([...runs, ...T.slice(0, k)], 'pass', m);
    const W = T.find((c) => c.wall);
    if (W) for (let k = 1; k <= Math.min(room, T.length); k++) { const set = [W, ...T.filter((c) => c !== W)].slice(0, k); for (const m of M.play.mates) if (canWall(M, m)) add([...runs, ...set], 'wall', m); }
  }
  return out;
}
export function defencePlans(ch, hand, limit) {
  const of = (f) => best(ch, hand.filter((c) => c.fam === f), 'd'), S = of('S'), P = of('P'), T = of('T'), n = Math.min(limit, hand.length), out = [];
  for (let a = 0; a <= Math.min(n, S.length); a++) for (let b = 0; b <= Math.min(n - a, P.length); b++) { const c = n - a - b; if (c <= T.length) out.push([...S.slice(0, a), ...P.slice(0, b), ...T.slice(0, c)]); }
  return out.length ? out : [[]];
}

function worth(M, r) {
  if (r.out === 'goal') return 1;
  if (M.n + 1 >= (M.half === 3 ? N.golden : M.perHalf)) return 0; // the whistle goes: only a goal counts
  if (r.out === 'lost') return -WORTH[Math.min(3, LOST[r.z] + (r.counter ? 1 : 0))];
  if (r.out === 'save' || r.out === 'block') return -WORTH[1];
  return WORTH[r.z] + (r.out === 'wall' || r.open ? OPEN : 0) + (r.out === 'pass' ? NEW + (r.z >= 3 ? (r.to.b.sho - 3) * 0.05 + (r.setup ?? 0) * 0.06 : 0) : 0);
}
const price = (plan) => plan.cards.reduce((s, c) => s + (c.guts && c.side === 'a' ? c.guts : 0), 0) * 0.0018;

// A hand he could hold: the card that is seen, the rest from what is not on the discard pile.
function guess(M, p, seen) {
  const pool = [...p.hand, ...p.draw].filter((c) => c !== seen);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(M.rng.next() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return [...(seen ? [seen] : []), ...pool].slice(0, p.hand.length);
}

// One player with his own hand against several hands of the other, each of which answers for itself: how often to play what.
function mixOf(n, Ms) {
  const r = Array(n).fill(0), c = Array(n).fill(0), cols = Ms.map((M) => Array(M[0].length).fill(0));
  let i = 0;
  for (let t = 0; t < ROUNDS; t++) {
    c[i]++;
    Ms.forEach((M, h) => {
      const q = cols[h];
      let j = 0;
      for (let y = 0; y < q.length; y++) { q[y] += M[i][y]; if (q[y] < q[j]) j = y; }
      for (let x = 0; x < n; x++) r[x] += M[x][j];
    });
    i = r.indexOf(Math.max(...r));
  }
  return c.map((v) => v / ROUNDS);
}
const pick = (M, p) => { let x = M.rng.next(); for (let i = 0; i < p.length; i++) { x -= p[i]; if (x <= 0) return i; } return p.length - 1; };
const value = (M, a, d, K) => outlook(M.play, a, d, K).reduce((s, r) => s + r.p * worth(M, r), 0) - price(a);

export function aiAttack(M) {
  const { car, ch, seen, limit } = M.play, K = keeperOf(M.teams[1 - M.side]), mine = attackPlans(M, car, car.hand);
  if (!mine.length) return null; // nothing but shots, far from goal
  const theirs = Array.from({ length: HANDS }, () => defencePlans(ch, guess(M, ch, seen.ch), limit));
  return mine[pick(M, mixOf(mine.length, theirs.map((L) => mine.map((a) => L.map((d) => value(M, a, d, K))))))];
}
const kindOf = (plan) => { const { runs, ends } = parts(plan), k = plan.act === 'wall' ? 'pass' : plan.act ?? 'dribble'; return runs.length && ends.length ? `dribble ${k}` : k; };
// What they have seen you do again and again: { kind, share } or null. The screen warns you with the same words.
export function habitOf(M, side) {
  const H = M.habit[side];
  if (H.length < 3) return null;
  const n = (k) => H.filter((x) => x === k).length, kind = H.slice().sort((a, b) => n(b) - n(a))[0], share = n(kind) / H.length;
  return share > 0.5 ? { kind, share } : null;
}
export function aiDefence(M) {
  const { car, ch, seen, limit } = M.play, K = keeperOf(M.teams[1 - M.side]), mine = defencePlans(ch, ch.hand, limit), often = habitOf(M, M.side);
  const theirs = Array.from({ length: HANDS }, (_, i) => {
    const L = attackPlans(M, car, guess(M, car, seen.car)), same = often ? L.filter((p) => kindOf(p) === often.kind) : [];
    return often && i / HANDS < often.share - 0.3 && same.length ? same : L;
  }).filter((L) => L.length);
  if (!theirs.length) return mine[0];
  return mine[pick(M, mixOf(mine.length, theirs.map((L) => mine.map((d) => L.map((a) => -value(M, a, d, K))))))];
}
