// How good is Auto Mode against the opponents? node tools/auto_check.js [matches=200]
// Plays the real-time field with the AI on both sides: first two equal teams (about half each = both think equally well), then a starting
// squad against real opponents. Used to set IQ in run.js and AUTO_MODE in engine/auto.js.
import { makeRng } from '../src/rng.js';
import { newRun, chooseStarter, makeOpponent, PROFILE } from '../src/engine/run.js';
import { makeTeam, createMatch, step, startSecondHalf, beginBattle, aiInitiate, passTime } from '../src/engine/match.js';
import { autoAttack, autoDefend, autoInitiate } from '../src/engine/auto.js';
import { stepField } from '../src/engine/field.js';
import { buildMods } from '../src/engine/effects.js';
import { STAGES } from '../src/data/stages.js';

const N = Number(process.argv[2] || 200), DT = 1 / 20, mods = buildMods([]);
const equal = (name, rng, more) => makeTeam({
  name, mods, formation: '1-2-1', ...more,
  players: ['GK', 'DF', 'MF', 'MF', 'FW'].map((pos, i) => ({ id: `x${i}`, name: `${name}${i}`, pos, guts: 75, skills: [], agg: 1, stats: Object.fromEntries(Object.entries(PROFILE[pos]).map(([k, v]) => [k, 9 * v * rng.range(0.94, 1.06)])) })),
});

export function autoMatch(k, stage = 0, kind = null) { // kind null: equal teams, with the wits of an ordinary opponent of that stage
  const rng = makeRng(k * 31), run = newRun(k);
  chooseStarter(run, k % 3);
  const opp = makeOpponent(run, { node: { id: `auto${k}` }, stageIdx: stage, stage: STAGES[stage], kind: kind ?? 'match', floor: 1, isBoss: kind === 'boss', isElite: kind === 'elite' }), wits = { aiSmart: opp.aiSmart, iq: opp.iq };
  const home = kind ? makeTeam({ name: 'H', players: run.squad, mods, formation: run.formation }) : equal('H', rng);
  const m = createMatch({ home, away: kind ? makeTeam({ name: 'A', players: opp.players, mods, formation: opp.formation, ...wits }) : equal('A', rng, wits), rng });
  m.live = m.auto = true;
  const act = (choice) => { step(m, choice, rng); if (m.recv || m.set) act(m.poss === 'home' ? autoAttack(m, rng) : autoDefend(m, rng)); };
  for (let t = 0; m.phase !== 'ended' && t < 2000; t += DT) {
    if (m.phase === 'half') startSecondHalf(m, rng);
    for (const e of stepField(m, DT, {}, rng)) {
      if (e.type === 'clock') passTime(m, rng);
      else if (e.type === 'contact') { beginBattle(m, rng, e.def); act(m.poss === 'home' ? autoAttack(m, rng) : autoDefend(m, rng)); break; } else if (e.type === 'think') {
        const choice = m.poss === 'home' ? autoInitiate(m, rng, e.must) : aiInitiate(m, rng, e.must) && { cmd: 'auto' };
        if (choice) { act(choice); break; }
      }
    }
  }
  return m;
}

for (const [name, stage, kind] of [['equal teams', 0, null], ['stage 1 match', 0, 'match'], ['stage 1 elite', 0, 'elite'], ['stage 1 boss', 0, 'boss'], ['stage 2 match', 1, 'match']]) {
  let won = 0, f = 0, a = 0;
  for (let k = 1; k <= N; k++) { const m = autoMatch(k, stage, kind); if (m.winner === 'home') won++; f += m.score.home; a += m.score.away; }
  console.log(`${name.padEnd(14)} Auto Mode wins ${((won / N) * 100).toFixed(0).padStart(3)}%   goals ${(f / N).toFixed(2)}-${(a / N).toFixed(2)}`);
}
