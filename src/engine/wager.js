// Wager node: a normal match with an optional side bet, paid in coins up front.
// Payouts were set against tools/sim.js hit rates, so the bet is a real risk rather than free money.
import { makeRng, hashSeed } from '../rng.js';

export const WAGERS = {
  clean:   { id: 'clean',   name: 'CLEAN SHEET',   odds: 1.5, desc: 'Win without conceding a goal.', check: (m) => m.score.away === 0 },
  margin:  { id: 'margin',  name: 'WIN BY TWO',    odds: 1.8,   desc: 'Win by 2 goals or more.',       check: (m) => m.score.home - m.score.away >= 2 },
  goals3:  { id: 'goals3',  name: 'GOAL RUSH',     odds: 2.7,   desc: 'Win and score 3 goals or more.', check: (m) => m.score.home >= 3 },
  early:   { id: 'early',   name: 'FAST START',    odds: 1.5,   desc: 'Win after leading at half-time.', check: (m) => !!m.ht && m.ht.home > m.ht.away },
  noskill: { id: 'noskill', name: 'NO SHOWBOATING', odds: 1.8, desc: 'Win without using an attack skill.', check: (m) => !m.home.skillsUsed },
};
export const STAKES = [20, 40, 80];

export function offerWagers(run) {
  const rng = makeRng(hashSeed('wager', run.seed, run.node.id));
  return rng.shuffle(Object.keys(WAGERS)).slice(0, 3);
}

// id === null plays the match without a bet
export function placeWager(run, id, stake = 0) {
  if (run.phase !== 'wager') return { ok: false, msg: 'NOT NOW' };
  if (id === null) { run.wager = null; run.phase = 'intro'; return { ok: true, msg: 'NO BET' }; }
  if (!run.wagerChoices.includes(id) || !STAKES.includes(stake)) return { ok: false, msg: 'INVALID BET' };
  if (run.coins < stake) return { ok: false, msg: 'NOT ENOUGH COINS' };
  run.coins -= stake;
  run.wager = { id, stake, pays: Math.round(stake * WAGERS[id].odds) };
  run.phase = 'intro';
  return { ok: true, msg: `${stake} COINS ON ${WAGERS[id].name}` };
}

export function refundWager(run) {
  if (run.wager) run.coins += run.wager.stake;
  run.wager = null;
}

// Called for a won match. Returns null when there was no bet.
export function settleWager(run, m) {
  const w = run.wager;
  if (!w) return null;
  run.wager = null;
  const hit = WAGERS[w.id].check(m);
  if (hit) run.coins += w.pays;
  return { ...w, hit, name: WAGERS[w.id].name };
}
