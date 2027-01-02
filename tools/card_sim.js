// Card mode, whole runs played by the AI on both sides: node tools/card_sim.js [runs] [all] [fixed] [skills] [plan] [none]. Says how far it gets and how long it takes.
// Ace and formation are drafted at random; fixed = always YOU.ace in YOU.formation. skills = matches won by formation and by Ace (best with all). none = nothing is bought.
// plan = learns what helps against the boss of the stage (`against` in data/cardbosses.js): the bosses should fall clearly more often then.
import { YOU, STAGES, TYPES } from '../src/data/cardmode.js';
import { decide } from '../src/engine/cardmode/ai.js';
import { newMatch, play } from '../src/engine/cardmode/rules.js';
import { homeSide, awaySide, plainMen, bossOf } from '../src/engine/cardmode/rivals.js';
import { newDraft, chooseShape, chooseAce, shapesOf } from '../src/engine/cardmode/draft.js';
import { makeRng } from '../src/rng.js';
import { SKILLS } from '../src/data/cardskills.js';
import * as R from '../src/engine/cardmode/run.js';

const LIKE = ['power', 'double', 'talk', 'longone', 'sprint', 'slalom', 'clean', 'press', 'reading', 'curler'];
const value = (c) => (c.sig ? 2.5 : LIKE.indexOf(c.rare) < 0 ? 99 : LIKE.indexOf(c.rare)); // small = wanted
// the place a new card takes: a plain one of its type, else of its kind, else any plain one
function room(run, card) {
  const L = run.deck.map((c, i) => ({ c, i })).filter((q) => !q.c.rare && !R.whyNot(run, q.i, card));
  return (L.find((q) => q.c.type === card.type) ?? L.find((q) => TYPES[q.c.type].kind === TYPES[card.type].kind) ?? L[0])?.i ?? null;
}
const teach = (run, s, buy = false) => { const at = R.full(run) ? 1 + run.rng.int(run.skills.length - 1) : null; return buy ? R.buyBook(run, s, at) : R.learn(run, s, at); };
// A plain way to grow: takes what is there, no plan
export function grow(run, plan = false, shop = true) {
  const want = () => (plan ? bossOf(run).against : []);
  while (run.todo.length) {
    const t = run.todo[0];
    if (t.kind === 'card') { const c = t.cards.slice().sort((a, b) => value(a) - value(b))[0], i = room(run, c); if (i !== null) R.swap(run, i, c); R.done(run); continue; }
    if (t.kind === 'skill') { const L = want(); if (!R.full(run) || L.length) teach(run, t.skills.slice().sort((a, b) => L.includes(b) - L.includes(a))[0]); R.done(run); continue; }
    if (t.kind === 'event') { const L = R.eventOf(t).options.filter((o) => R.canChoose(run, o)); R.choose(run, t.id === 'workshop' ? L[0] : run.rng.pick(L)); continue; }
    if (t.cure) { R.cure(run, 0); continue; }
    const what = t.gold ? 'gold' : 'suit', n = run.todo.length, left = t[what];
    for (let i = 0; i < 60 && run.todo[0] === t && t[what] === left; i++) { const a = run.rng.int(run.deck.length); if (what === 'gold') R.gild(run, a); else R.dye(run, a, 'green'); }
    if (run.todo[0] === t && t[what] === left && n === run.todo.length) R.done(run);
  }
  if (run.phase !== 'map' || !shop) return;
  R.thicken(run);
  const s = run.books.find((q) => want().includes(q)) ?? run.books[0]; if (s && !R.full(run) && run.coins >= (want().includes(s) ? 4 : 7)) teach(run, s, true);
  for (const c of run.sale.slice()) if (run.coins >= R.COST.rare && value(c) < 5) { const i = room(run, c); if (i !== null) R.buy(run, i, c); }
  for (let i = 0; i < 20 && run.coins >= 4; i++) R.gild(run, run.rng.int(run.deck.length));
}
export function fight(run, seed) {
  const f = R.rival(run), a = homeSide(run), b = awaySide(run, f), M = newMatch(seed, { ...a, men: plainMen(a.seats) }, { ...b, men: plainMen(b.seats) }), G = play(M);
  let st = G.next(), n = 0, stops = 0;
  while (!st.done) { if (n++ > 60000) throw new Error('endless'); const v = st.value; if (['judge', 'duel'].includes(v.ev)) stops++; st = G.next(v.ev ? undefined : decide(M, v)); }
  return { M, stops, kind: f.kind };
}
if (process.argv[1]?.endsWith('card_sim.js')) {
  const has = (k) => process.argv.includes(k), n = +(process.argv[2] ?? 300), S = STAGES.map(() => ({ match: [0, 0], elite: [0, 0], boss: [0, 0] })), sum = { fights: 0, turns: 0, stops: 0, cleared: 0 }, boss = {}, by = {}, note = (k, won) => { const q = (by[k] ??= [0, 0]); q[1]++; if (won) q[0]++; }; // all: goes on after a defeat, so that every stage is seen
  for (let s = 1; s <= n; s++) {
    const d = newDraft(s), dice = makeRng(s); chooseAce(d, dice.pick(d.offer)); chooseShape(d, dice.pick(shapesOf(d)));
    const run = has('fixed') ? R.newRun(YOU.ace, YOU.formation, s * 7) : R.newRun(d.ace, d.formation, s * 7);
    let ok = true;
    for (let i = 0; i < 99 && !['over', 'won'].includes(run.phase); i++) {
      grow(run, has('plan'), !has('none'));
      R.goTo(run, run.rng.pick(R.openNodes(run)).id);
      if (run.phase !== 'match') continue;
      const { M, stops, kind } = fight(run, s * 100 + i), q = S[run.stageIdx][kind];
      q[1]++; sum.fights++; sum.turns += M.count; sum.stops += stops;
      if (kind === 'boss') { const b = (boss[bossOf(run).name] ??= [0, 0]); b[1]++; if (M.winner === 0) b[0]++; }
      if (M.winner === 0) q[0]++; else ok = false;
      for (const k of [run.formation, run.ace]) note(k, M.winner === 0);
      if (M.winner === 0 || has('all')) R.win(run, M.cursed.map((c) => c.type)); else R.lost(run);
    }
    if (ok && run.phase === 'won') sum.cleared++;
  }
  if (has('skills')) for (const pos of [undefined, 'DF', 'MF', 'FW']) { const L = Object.entries(by).filter(([k]) => SKILLS[k]?.pos === pos).map(([k, [w, m]]) => [k, (100 * w) / m, m]).sort((a, b) => b[1] - a[1]); console.log(`${pos ?? 'formations'}, on average ${(L.reduce((a, q) => a + q[1], 0) / L.length).toFixed(1)}%: ${L.map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')}`); }
  for (const [k, [w, m]] of Object.entries(boss)) console.log(k.padEnd(18), `${((100 * w) / m).toFixed(0)}% of ${m}`);
  S.forEach((q, i) => console.log(STAGES[i].name.padEnd(14), Object.entries(q).map(([k, [w, m]]) => `${k} ${m ? Math.round((100 * w) / m) : '-'}% of ${m}`).join(', ')));
  console.log(`runs cleared ${((100 * sum.cleared) / n).toFixed(1)}%, ${(sum.fights / n).toFixed(1)} matches a run, ${(sum.turns / sum.fights).toFixed(1)} turns and ${(sum.stops / sum.fights).toFixed(1)} judgements or duels a match`);
}
