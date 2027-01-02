// Matches of the Ace demo, AI on both sides. Run by sim.sh in a copy with the changes of patch.mjs: node sim.mjs [matches]
import { makeRng } from '../../../src/rng.js';
import { newMatch, play } from '../../../src/engine/cardmode/rules.js';
import { decide } from '../../../src/engine/cardmode/ai.js';
import { SKILLS } from '../../../src/data/cardskills.js';
import * as T from './team.js';
import * as C from './camp.js';
const n = +(process.argv[2] ?? 400), man = (s) => ({ pos: s.pos, skill: s.skill, skills: s.skills }), arm = (t, name) => ({ ...t, name, men: t.seats.map(man) });
function row(skills, copies, foes, ups = 0) {
  let won = 0, turns = 0, goals = 0, used = 0, stuck = 0, mine = 0, ball = 0; const pos = {}, form = {}, by = {}, worst = { shoot: 99, block: 99, defence: 99 };
  for (let i = 1; i <= n; i++) {
    const rng = makeRng(i * 7919 + skills * 31 + copies * 7 + foes), ace = rng.pick(T.ACES), f = rng.pick(T.fitting(ace)), A = T.yours(rng, ace, f, T.learnSome(rng, ace, skills - 1), copies), B = T.theirs(rng, foes);
    if (ups) { const L = rng.shuffle(A.deck.map((_, k) => k).filter((k) => C.better(A.deck[k]))).slice(0, ups); for (const k of L) A.deck[k] = C.better(A.deck[k]); }
    for (const t of [A, B]) { if (t.deck.length !== T.DECK) throw new Error(`deck ${t.deck.length}`); worst.shoot = Math.min(worst.shoot, t.deck.filter((c) => c.type === 'shoot').length); worst.block = Math.min(worst.block, t.deck.filter((c) => c.type === 'block').length); worst.defence = Math.min(worst.defence, t.deck.filter(T.isDefence).length); }
    if (A.deck.filter((c) => c.sig === ace).length !== copies) throw new Error(`${ace}: ${A.deck.filter((c) => c.sig === ace).length} copies`);
    const M = newMatch(i, arm(A, 'You'), arm(B, 'They')), G = play(M); let st = G.next(), k = 0;
    while (!st.done && k++ < 20000) { const v = st.value; if (v.ev === 'bonus' && v.side === 0) used++; if (v.ev === 'turn' && v.side === 0) { mine++; if (v.car.skill) ball++; } st = G.next(v.ev ? undefined : decide(M, v)); }
    if (!st.done) { stuck++; continue; }
    const w = M.winner === 0; if (w) won++; turns += M.count; goals += M.goals; for (const [o, key] of [[pos, SKILLS[ace].pos], [form, f], [by, ace]]) { (o[key] ??= [0, 0])[1]++; if (w) o[key][0]++; }
  }
  const pc = (o) => Object.entries(o).map(([k, [a, b]]) => `${k} ${Math.round((100 * a) / b)}`).join(', ');
  console.log(`skills ${skills} copies ${copies} upgraded ${ups} rivals ${foes}: won ${((100 * won) / n).toFixed(0)}%, ${(turns / n).toFixed(1)} turns, ${(goals / n).toFixed(1)} goals, own card worked ${(used / n).toFixed(1)}x, Ace on the ball in ${((100 * ball) / mine).toFixed(0)}% of your turns, stuck ${stuck}, least ${JSON.stringify(worst)} | ${pc(pos)} | ${pc(form)}`);
  if (process.argv[3] === '1') console.log(Object.entries(by).map(([k, [a, b]]) => [k, Math.round((100 * a) / b)]).sort((a, b) => b[1] - a[1]).map((q) => q.join(' ')).join(', '));
}
if (process.argv[3] === 'ups') for (const u of [0, 4, 8, 12, 19]) for (const f of [1, 2, 3]) row(2, 1, f, u); else for (const [s, c] of [[1, 1], [2, 1], [3, 2], [4, 3]]) for (const f of [1, 2, 3]) row(s, c, f);
