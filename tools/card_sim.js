// Card mode, whole runs played by the AI on both sides: node tools/card_sim.js [runs] [all] [fixed] [skills] [plan]. Says how far it gets and how long it takes.
// The five are drafted at random; fixed = always the team YOU. skills = matches won by formation and by starting skill, position by position (best with all).
// plan = learns what helps against the boss of the stage (`against` in data/cardbosses.js): the bosses should fall clearly more often then.
import { YOU, STAGES, TYPES } from '../src/data/cardmode.js';
import { decide } from '../src/engine/cardmode/ai.js';
import { newMatch, play } from '../src/engine/cardmode/rules.js';
import { homeSide, awaySide, plainMen } from '../src/engine/cardmode/rivals.js';
import { newDraft, chooseShape, choosePlayer, offerOf, stepOf } from '../src/engine/cardmode/draft.js';
import { makeRng } from '../src/rng.js';
import { SKILLS } from '../src/data/cardskills.js';
import { bossOf } from '../src/engine/cardmode/rivals.js';
import * as R from '../src/engine/cardmode/run.js';

const LIKE = ['power', 'double', 'talk', 'longone', 'sprint', 'slalom', 'clean', 'press', 'reading', 'curler'];
function put(run, card) {
  const all = run.seats.flatMap((s, a) => s.cards.map((c, b) => ({ c, a, b }))).filter((q) => !R.special(q.c) && !R.whyNot(run, q.a, q.b, card));
  const pick = all.find((q) => q.c.type === card.type) ?? all.find((q) => TYPES[q.c.type].kind === TYPES[card.type].kind) ?? all[0];
  if (pick) R.swap(run, pick.a, pick.b, card);
}
const teach = (run, s, seat = run.rng.shuffle([0, 1, 2, 3, 4]).find((i) => !R.cannotLearn(run, i, s) && !R.full(run, i))) => seat !== undefined && R.learn(run, seat, s);
// A plain way to grow: takes what is there, no plan
export function grow(run, plan = false) {
  while (run.todo.length) {
    const t = run.todo[0];
    if (t.kind === 'card') { put(run, t.cards.slice().sort((a, b) => LIKE.indexOf(a.rare) - LIKE.indexOf(b.rare))[0]); R.done(run); } else if (t.kind === 'skill') { const want = plan ? bossOf(run).against : []; t.skills.slice().sort((a, b) => want.includes(b) - want.includes(a)).some((s) => teach(run, s)); R.done(run); } else if (t.kind === 'event') { const L = R.eventOf(t).options.filter((o) => R.canChoose(run, o)); R.choose(run, t.id === 'workshop' ? L[0] : run.rng.pick(L)); } else {
      if (t.cure) { R.cure(run, 0); continue; }
      const what = t.gold ? 'gold' : 'suit', n = run.todo.length, left = t[what];
      for (let i = 0; i < 60 && run.todo[0] === t && t[what] === left; i++) { const a = run.rng.int(5), b = run.rng.int(8); if (what === 'gold') R.gild(run, a, b); else R.dye(run, a, b, 'green'); }
      if (run.todo[0] === t && t[what] === left && n === run.todo.length) R.done(run);
    }
  }
  if (run.phase !== 'map') return;
  R.thicken(run);
  if (run.book && run.coins >= (plan && bossOf(run).against.includes(run.book) ? 4 : 7)) { const s = run.book; R.buyBook(run); teach(run, s); R.done(run); }
  for (const c of run.sale.slice()) if (run.coins >= R.COST.rare && LIKE.indexOf(c.rare) < 5) { R.pay(run, 'rare'); put(run, c); run.sale = run.sale.filter((q) => q !== c); }
  for (let i = 0; i < 20 && run.coins >= 4; i++) R.gild(run, run.rng.int(5), run.rng.int(8));
}
export function fight(run, seed) {
  const f = R.rival(run), M = newMatch(seed, { ...homeSide(run), men: plainMen(run.seats.map((s) => s.skill), run.seats.map((s) => s.learned)) }, { ...awaySide(run, f), men: plainMen(f.skills, f.learned) }), G = play(M);
  let st = G.next(), n = 0, stops = 0;
  while (!st.done) { if (n++ > 60000) throw new Error('endless'); const v = st.value; if (['judge', 'duel'].includes(v.ev)) stops++; st = G.next(v.ev ? undefined : decide(M, v)); }
  return { M, stops, kind: f.kind };
}
if (process.argv[1]?.endsWith('card_sim.js')) {
  const n = +(process.argv[2] ?? 300), S = STAGES.map(() => ({ match: [0, 0], elite: [0, 0], boss: [0, 0] })), sum = { fights: 0, turns: 0, stops: 0, cleared: 0 }, keep = process.argv.includes('all'), fixed = process.argv.includes('fixed'), plan = process.argv.includes('plan'), boss = {}, by = {}, note = (k, won) => { const q = (by[k] ??= [0, 0]); q[1]++; if (won) q[0]++; }; // all: goes on after a defeat, so that every stage is seen
  for (let s = 1; s <= n; s++) {
    const d = newDraft(s), dice = makeRng(s); chooseShape(d, dice.pick(d.formations)); while (stepOf(d)) choosePlayer(d, dice.pick(offerOf(d)));
    const run = fixed ? R.newRun(YOU.skills, YOU.formation, s * 7) : R.newRun(d.picks, d.formation, s * 7);
    let ok = true;
    for (let i = 0; i < 99 && !['over', 'won'].includes(run.phase); i++) {
      grow(run, plan);
      R.goTo(run, run.rng.pick(R.openNodes(run)).id);
      if (run.phase !== 'match') continue;
      const { M, stops, kind } = fight(run, s * 100 + i), q = S[run.stageIdx][kind];
      q[1]++; sum.fights++; sum.turns += M.count; sum.stops += stops;
      if (kind === 'boss') { const b = (boss[bossOf(run).name] ??= [0, 0]); b[1]++; if (M.winner === 0) b[0]++; }
      if (M.winner === 0) q[0]++; else ok = false;
      for (const k of [run.formation, ...run.seats.map((m) => m.skill)]) note(k, M.winner === 0);
      if (M.winner === 0 || keep) R.win(run, M.cursed.map((c) => c.type)); else R.lost(run);
    }
    if (ok && run.phase === 'won') sum.cleared++;
  }
  if (process.argv.includes('skills')) for (const pos of [undefined, 'GK', 'DF', 'MF', 'FW']) { const L = Object.entries(by).filter(([k]) => SKILLS[k]?.pos === pos).map(([k, [w, m]]) => [k, (100 * w) / m, m]).sort((a, b) => b[1] - a[1]); console.log(`${pos ?? 'formations'}, on average ${(L.reduce((a, q) => a + q[1], 0) / L.length).toFixed(1)}%: ${L.map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')}`); }
  for (const [k, [w, m]] of Object.entries(boss)) console.log(k.padEnd(18), `${((100 * w) / m).toFixed(0)}% of ${m}`);
  S.forEach((q, i) => console.log(STAGES[i].name.padEnd(14), Object.entries(q).map(([k, [w, m]]) => `${k} ${m ? Math.round((100 * w) / m) : '-'}% of ${m}`).join(', ')));
  console.log(`runs cleared ${((100 * sum.cleared) / n).toFixed(1)}%, ${(sum.fights / n).toFixed(1)} matches a run, ${(sum.turns / sum.fights).toFixed(1)} turns and ${(sum.stops / sum.fights).toFixed(1)} judgements or duels a match`);
}
