// Card mode: a duel of numbers. Both hands belong to whole teams, so nobody is picked for it (user's decision, 2027-01): one man asks for it, and every man who is
// on his feet adds what his skill is worth (key edge), on both sides. A curse has no number and is never shown.
import { isCurse } from '../../data/cardmode.js';
import { traits, rule } from './skills.js';
import { out, drop, real } from './hand.js';

export const canDuel = (M) => M.teams.every((T) => real(T).length > 0);
const fits = (T, e, c, o) => (!e.suit || c.suit === e.suit) && (!e.same || c.suit === o?.suit) && (!e.behind || T.hp < T.foe.hp) && (!e.few || T.hand.length <= e.few);
// What the men of `T` do in a duel with card `c` against `o` (null: not known yet): on their own number, on the other one, and who it was
export function edges(M, T, c, o = null) {
  let mine = rule(T, 'plus') ?? 0, theirs = 0; const who = [];
  for (const m of T.men) if (!out(M, m)) for (const [id, e] of traits(m, 'edge')) if (fits(T, e, c, o)) { mine += e.mine ?? 0; theirs += e.theirs ?? 0; who.push([m, id]); }
  return { mine, theirs, who };
}
// What both cards count, `a` of the side with the ball, `d` of the other; while they are still in the hands
export function weigh(M, a, d) {
  const A = M.teams[M.side], x = edges(M, A, a, d), y = edges(M, A.foe, d, a), mine = Math.max(0, a.n + x.mine - y.theirs), theirs = Math.max(0, d.n + y.mine - x.theirs);
  return { mine, theirs, plus: [mine - a.n, theirs - d.n], skills: [...x.who, ...y.who] };
}
// The man on the ball asks for one. He shows his card first, unseen, and may still think better of it (returns null). `face` = who stands for the others.
export function* freeDuel(M, who, skill, more = {}) {
  const T = M.teams[M.side], D = T.foe, face = D.men.find((m) => m.at === who.at && !out(M, m)) ?? D.captain;
  const a = yield { ask: 'duel', side: M.side, who, against: face, free: true, skill, may: true };
  if (!a || isCurse(a)) { M.done.delete(skill); return null; }
  yield { ev: 'skill', who, skill, duel: true };
  const d = yield { ask: 'duel', side: D.side, who: face, against: who, free: true, skill }, w = weigh(M, a, d);
  drop(T, a); drop(D, d);
  return { a, d, ...w, event: { ev: 'duel', side: M.side, by: face, mine: a, theirs: d, plus: w.plus, skills: w.skills, won: w.theirs > w.mine, level: w.theirs === w.mine, free: true, skill, ...more } };
}
