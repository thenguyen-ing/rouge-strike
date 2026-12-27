// Balance helper: node tools/formation_check.js <opponent formation> [matches=200] [home formation] [power]
// Equal teams (same level, plain tendencies), headless and through the real-time field: how often does home win?
// Used to set POWER in src/data/tactics.js, and to see what one man less costs.
import { makeRng } from '../src/rng.js';
import { makeTeam, createMatch, step, startSecondHalf, beginBattle, aiInitiate, passTime } from '../src/engine/match.js';
import { stepField, attackP } from '../src/engine/field.js';
import { buildMods } from '../src/engine/effects.js';
import { slotsOf, sizeOf, POWER } from '../src/data/tactics.js';
import { PROFILE, SPEARHEAD } from '../src/engine/run.js';
import { autoChoice, autoPlayMatch } from '../src/engine/ai.js';

const STANDARD = { 5: '1-2-1', 6: '2-2-1', 7: '2-3-1', 8: '3-3-1' };
const away = process.argv[2], N = Number(process.argv[3] || 200), home = process.argv[4] || STANDARD[sizeOf(away)], power = Number(process.argv[5] || POWER[away]);
const front = (f) => (slotsOf(f).some((s) => s.role === 'FW') ? -1 : slotsOf(f).reduce((b, s, i, all) => (s.p > all[b].p ? i : b), 0)); // a team without strikers, see makeOpponent
const side = (formation, lvl, rng) => makeTeam({
  name: formation, mods: buildMods([]), formation, aiSmart: 0.35,
  players: slotsOf(formation).map(({ role }, i) => ({
    id: `x${i}`, name: `${formation} ${i}`, pos: role, guts: 75, skills: [], agg: 1, tendency: 'balanced',
    stats: Object.fromEntries(Object.entries(PROFILE[role]).map(([k, v]) => [k, Math.round(lvl * (i === front(formation) && (k === 'sho' || k === 'pow') ? SPEARHEAD * PROFILE.FW[k] : v) * rng.range(0.92, 1.08) * 10) / 10])),
  })),
});
const game = (k) => { const rng = makeRng(k * 31); return { rng, m: createMatch({ home: side(home, 9, rng), away: side(away, 9 * power, rng), rng }) }; };

function live(k) {
  const { m, rng } = game(k), DT = 1 / 20;
  m.live = true;
  let t = 0, hold = 0;
  const act = () => { const ch = autoChoice(m, rng); if (m.poss === 'away') ch.who = m.eng; step(m, ch, rng); hold = 0; if (m.recv || m.set) act(); };
  while (m.phase !== 'ended' && t < 1200) {
    if (m.phase === 'half') { startSecondHalf(m, rng); continue; }
    t += DT; hold += DT;
    const car = m.f.p[m.poss][m.carrier], me = m.f.p.home[m.f.ctrl];
    if (m.poss === 'home' && (attackP('home', car.x) > 80 || hold > 3)) { beginBattle(m, rng); act(); continue; }
    const input = m.poss === 'home' ? { dx: 1, dy: car.y > 18 ? -0.4 : car.y < 14 ? 0.4 : 0 } : { dx: Math.sign(Math.round(car.x - me.x)), dy: Math.sign(Math.round(car.y - me.y)) };
    for (const e of stepField(m, DT, input, rng)) {
      if (e.type === 'contact') { beginBattle(m, rng, e.def); act(); break; }
      if (e.type === 'think' && aiInitiate(m, rng, e.must)) { act(); break; }
      if (e.type === 'clock') passTime(m, rng);
    }
  }
  return m;
}
const tally = (play, n) => {
  let w = 0, f = 0, a = 0;
  for (let k = 1; k <= n; k++) { const m = play(k); if (m.winner === 'home') w++; f += m.score.home; a += m.score.away; }
  return `${((w / n) * 100).toFixed(0).padStart(3)}%  ${(f / n).toFixed(2)}-${(a / n).toFixed(2)}`;
};
console.log(`${home} v ${away} x${power}:  headless ${tally((k) => { const { m, rng } = game(k); autoPlayMatch(m, rng); return m; }, N * 5)}   live ${tally(live, N)}`);
