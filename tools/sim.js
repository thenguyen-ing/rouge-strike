// Balance helper: node tools/sim.js [runs=300] [level=1]
// Plays N full runs with the simple auto-pilot and prints how far runs get.
import { makeRng } from '../src/rng.js';
import { newRun } from '../src/engine/run.js';
import { autoRun } from '../src/engine/ai.js';
import { STAGES } from '../src/data/stages.js';

const N = Number(process.argv[2] || 300);
const LEVEL = Number(process.argv[3] || 1);
const table = {}; // key `${stage}-${kind}`
const matchesPerRun = [];
let wins = 0;
let stageReach = new Array(STAGES.length + 1).fill(0);
for (let seed = 1; seed <= N; seed++) {
  const run = newRun(seed, undefined, LEVEL);
  let played = 0;
  autoRun(run, makeRng(seed * 7 + 1), ({ info, m, r }) => {
    played++;
    const k = `${info.stageIdx}-${info.kind}`;
    const s = (table[k] ||= { played: 0, won: 0, gf: 0, ga: 0 });
    s.played++;
    if (r.won) s.won++;
    s.gf += m.score.home;
    s.ga += m.score.away;
  });
  matchesPerRun.push(played);
  stageReach[run.phase === 'won' ? STAGES.length : run.stageIdx]++;
  if (run.phase === 'won') wins++;
}
const avg = matchesPerRun.reduce((a, b) => a + b, 0) / N;
console.log(`level: ${LEVEL}   runs: ${N}   full clears: ${wins} (${((wins / N) * 100).toFixed(1)}%)   avg matches/run: ${avg.toFixed(1)}`);
console.log('run ended in stage:', stageReach.map((c, i) => `${i < STAGES.length ? i + 1 : 'WON'}:${((c / N) * 100).toFixed(0)}%`).join('  '));
console.log('stage             kind    played  win%   goals for/against');
for (const [k, s] of Object.entries(table).sort()) {
  const [si, kind] = k.split('-');
  const pct = ((s.won / s.played) * 100).toFixed(0).padStart(3);
  console.log(`${String(Number(si) + 1)} ${STAGES[si].name.padEnd(16)} ${kind.padEnd(6)} ${String(s.played).padStart(6)}  ${pct}%   ${(s.gf / s.played).toFixed(1)} / ${(s.ga / s.played).toFixed(1)}`);
}
