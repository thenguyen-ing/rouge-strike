// Lineup rules shared by the squad screen (run.squad) and half time (match team). Pure logic.
// A lineup is an ordered list: first the starters in formation order (5 to 8 of them), the rest is the bench.
import { eff } from '../data/stats.js';
import { canField, formationBonus } from './formations.js';
import { FORMATIONS, TENDENCIES, slotsOf, sizeOf, fitOf, ovr } from '../data/tactics.js';

export function lineupOk(list, n = 5) {
  return list[0]?.pos === 'GK' && list.slice(1, n).every((p) => p.pos !== 'GK');
}

// Swaps two entries in place. Only a goalkeeper may stand in goal, and keepers never play outfield.
// `n`: number of starters.
export function swapPlayers(list, a, b, n = 5) {
  if (a === b || !list[a] || !list[b]) return { ok: false, msg: 'NOTHING TO SWAP' };
  const next = [...list];
  [next[a], next[b]] = [next[b], next[a]];
  if (lineupOk(list, n) && !lineupOk(next, n)) return { ok: false, msg: 'ONLY A GOALKEEPER CAN PLAY IN GOAL' };
  [list[a], list[b]] = [list[b], list[a]];
  return { ok: true, msg: a < n && b < n ? 'POSITIONS SWAPPED' : b < n || a < n ? 'SUBSTITUTION MADE' : 'BENCH REORDERED' };
}

// Re-seats the outfield starters so that they fit the formation as well as possible. `from`: how many started
// until now. A bigger formation takes the best men from the bench, a smaller one sends some there.
export function arrange(list, formation, { from = sizeOf(formation), flex = false } = {}) {
  const roles = slotsOf(formation).slice(1).map((s) => s.role), more = roles.length - (from - 1);
  const pool = list.slice(1, from);
  if (more > 0) pool.push(...list.slice(from).filter((p) => p.pos !== 'GK').sort((a, b) => ovr(b) - ovr(a)).slice(0, more));
  const val = pool.map((p) => roles.map((role) => ovr(p, role, flex) + 30 * fitOf(p.pos, role, flex)));
  let best = null;
  const used = pool.map(() => false), acc = [];
  const go = (score) => {
    const k = acc.length;
    if (k === roles.length) { if (!best || score > best.score + 1e-9) best = { acc: [...acc], score }; return; }
    for (let i = 0; i < pool.length; i++) {
      if (used[i]) continue;
      used[i] = true; acc.push(i);
      go(score + val[i][k]);
      used[i] = false; acc.pop();
    }
  };
  go(0);
  if (!best) return list;
  const on = best.acc.map((i) => pool[i]);
  list.splice(0, list.length, list[0], ...on, ...list.slice(1).filter((p) => !on.includes(p)));
  return list;
}

const SCORE = {
  GK: (p) => (p.stats.cat > 0 ? eff(p, 'cat') + eff(p, 'pun') : 0),
  DF: (p) => eff(p, 'tac') + eff(p, 'blk') + eff(p, 'int'),
  MF: (p) => eff(p, 'pas') + eff(p, 'dri'),
  FW: (p) => eff(p, 'sho'),
};

// Best player for every slot from the whole squad; returns the new order.
export function bestLineup(squad, formation) {
  const left = [...squad];
  const picked = slotsOf(formation).map(({ role }) => {
    const v = (p) => SCORE[role](p) + (p.pos === role ? 100 : p.pos === 'GK' ? -500 : 0);
    left.sort((a, b) => v(b) - v(a));
    return left.shift();
  });
  return [...picked, ...left];
}

export function setFormation(run, id) {
  if (!FORMATIONS[id]) return { ok: false, msg: 'UNKNOWN FORMATION' };
  if (!run.formations[id]) return { ok: false, msg: 'YOU DO NOT OWN THIS FORMATION' };
  if (!canField(run.squad, id)) return { ok: false, msg: `${id} NEEDS ${sizeOf(id)} PLAYERS` };
  const from = sizeOf(run.formation);
  run.formation = id;
  arrange(run.squad, id, { from, flex: formationBonus(run).flex });
  return { ok: true, msg: `FORMATION ${id}` };
}

export function setTendency(p, id) {
  if (!TENDENCIES[id] || !p || p.pos === 'GK') return { ok: false, msg: 'KEEPERS STAY IN GOAL' };
  p.tendency = id;
  return { ok: true, msg: `${p.name}: ${TENDENCIES[id].name.toUpperCase()}` };
}

// FIFA-style line ratings of the starters.
export function teamRatings(list, formation, flex = false) {
  const slots = slotsOf(formation);
  const of = (roles) => {
    const v = slots.map((s, i) => (roles.includes(s.role) && list[i] ? ovr(list[i], s.role, flex) : null)).filter((x) => x !== null);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
  };
  return { att: of(['FW']), mid: of(['MF']), def: of(['DF', 'GK']), all: of(['GK', 'DF', 'MF', 'FW']) };
}
