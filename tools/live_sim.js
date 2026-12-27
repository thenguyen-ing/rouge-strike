// Plays matches through the real-time field layer (movement, pressing, contact) with a simple bot for the
// player's side: node tools/live_sim.js [matches=60] [formation=1-2-1] [tendency=balanced] [stage=0]
// Prints results plus where each slot spends its time with / without the ball and who wins it back.
import { makeRng } from '../src/rng.js';
import { newRun, chooseStarter, makeOpponent } from '../src/engine/run.js';
import { setFormation } from '../src/engine/tactics.js';
import { makeTeam, createMatch, step, startSecondHalf, beginBattle, aiInitiate, passTime } from '../src/engine/match.js';
import { stepField, attackP } from '../src/engine/field.js';
import { buildMods } from '../src/engine/effects.js';
import { STAGES } from '../src/data/stages.js';
import { slotsOf } from '../src/data/tactics.js';
import { autoChoice } from '../src/engine/ai.js';

const [N = 60, formation = '1-2-1', tendency = 'balanced', stage = 0] = process.argv.slice(2).map((v, i) => (i === 0 || i === 3 ? Number(v) : v));
const DT = 1 / 20;
const slots = slotsOf(formation);
const pos = { with: slots.map(() => [0, 0]), without: slots.map(() => [0, 0]) };
const won = slots.map(() => 0);
let W = 0, gf = 0, ga = 0, secs = 0, stuck = 0;

const cnt = { home: 0, away: 0, gk: 0 };
const ev = { fouls: 0, cards: 0, pens: 0, corners: 0 };
for (let k = 1; k <= N; k++) {
  const run = newRun(k);
  chooseStarter(run, k % 3);
  setFormation(run, formation);
  run.squad.forEach((p) => { if (p.pos !== 'GK') p.tendency = tendency; });
  const opp = makeOpponent(run, { node: { id: `live${k}` }, stageIdx: stage, stage: STAGES[stage], kind: 'match', floor: 1 });
  const mods = buildMods([]);
  const rng = makeRng(k * 31);
  const m = createMatch({
    home: makeTeam({ name: 'H', players: run.squad, mods, formation }),
    away: makeTeam({ name: 'A', players: opp.players, mods, aiSmart: opp.aiSmart, iq: opp.iq, formation: opp.formation }), rng,
  });
  m.live = true;
  let t = 0, hold = 0;
  const act = () => {
    const ch = autoChoice(m, rng);
    if (m.poss === 'away') ch.who = m.eng;
    const before = m.poss;
    const res = step(m, ch, rng);
    if (before === 'away' && m.poss === 'home' && res && !res.goal && res.cutIdx != null) won[res.cutIdx]++;
    else if (before === 'away' && m.poss === 'home' && res && !res.goal && !res.shot) won[m.carrier]++;
    hold = 0;
    if (res?.foul) { ev.fouls++; if (res.foul.card) ev.cards++; if (res.foul.penalty) ev.pens++; }
    if (res?.corner) ev.corners++;
    if (m.recv || m.set) act(); // receptions and set pieces belong to the same turn
  };
  while (m.phase !== 'ended') {
    if (m.phase === 'half') { startSecondHalf(m, rng); continue; }
    if (t > 1200) { stuck++; break; }
    t += DT; hold += DT;
    const car = m.f.p[m.poss][m.carrier];
    let input;
    if (m.poss === 'home') { // run at goal, then act
      if (attackP('home', car.x) > 80 || hold > 3) { beginBattle(m, rng); act(); continue; }
      input = { dx: 1, dy: car.y > 18 ? -0.4 : car.y < 14 ? 0.4 : 0 };
    } else {
      const me = m.f.p.home[m.f.ctrl];
      input = { dx: Math.sign(Math.round(car.x - me.x)), dy: Math.sign(Math.round(car.y - me.y)) };
    }
    const evs = stepField(m, DT, input, rng);
    slots.forEach((_, i) => { const b = (m.poss === 'home' ? pos.with : pos.without)[i]; b[0] += attackP('home', m.f.p.home[i].x); b[1]++; });
    for (const e of evs) {
      if (e.type === 'contact') { cnt[m.poss]++; if (!e.def) cnt.gk++; beginBattle(m, rng, e.def); act(); break; }
      if (e.type === 'think' && aiInitiate(m, rng, e.must)) { act(); break; }
      if (e.type === 'clock') passTime(m, rng);
    }
  }
  secs += t;
  if (m.winner === 'home') W++;
  gf += m.score.home; ga += m.score.away;
}
const f = (v) => v.toFixed(1).padStart(5);
console.log(`${formation} ${tendency} stage ${stage + 1}: win ${((W / N) * 100).toFixed(0)}%  goals ${(gf / N).toFixed(2)}-${(ga / N).toFixed(2)}  field time ${(secs / N).toFixed(0)}s/match  stuck ${stuck}`);
slots.forEach((s, i) => { if (i) console.log(`  ${s.role}${i}  avg depth with ball ${f(pos.with[i][0] / pos.with[i][1])}  without ${f(pos.without[i][0] / pos.without[i][1])}  regains/match ${f(won[i] / N)}`); });
console.log(`  per match: fouls ${(ev.fouls / N).toFixed(2)}  cards ${(ev.cards / N).toFixed(2)}  penalties ${(ev.pens / N).toFixed(2)}  corners ${(ev.corners / N).toFixed(2)}`);
console.log(`  face-offs per match: with the ball ${(cnt.home / N).toFixed(1)}  without ${(cnt.away / N).toFixed(1)}  against a keeper ${(cnt.gk / N).toFixed(1)}`);
