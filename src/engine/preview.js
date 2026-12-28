// Win-chance previews. Monte-Carlo over the SAME evaluate() the match uses, so the numbers shown to the
// player are the real odds (given the stats, guts, positions and what the AI is likely to do).
// Never mutates the match. Uses its own fixed-seed rng so the display is stable between frames.
import { makeRng } from '../rng.js';
import {
  makeCtx, evaluate, evalSave, countersFor, teamOf, other, getTell, tellAccuracy, passRange, wallPartner, canShoot, passTargets,
  skillCost, actionCost, gutsF, receptionCmds, SHOT_CMDS, idealFor, guessOdds, setCmds, PEN_W, DEF_STAT, rushOdds, saveStat,
} from './match.js';
import { foulChance, CAN_FOUL } from './rules.js';
import { skillOf } from '../data/skills.js';
import { COEF_OF, STAT_NAME } from '../data/stats.js';
import { dist, nearestDefender } from './field.js';

export { STAT_NAME };

// Which stats a command uses: [key, weight], where weight 'coef' marks the physical stat that multiplies the others
// (and 'skill' a skill). role: 'atk' | 'def'. `p`: the player, because keepers have other stats.
export function statsUsed(cmd, role, { skill = null, p = null } = {}) {
  const keeper = p?.stats.cat > 0;
  const with_ = (list) => [...list, ...[...new Set(list.map(([k]) => COEF_OF[k]))].map((k) => [k, 'coef']), ...(keeper ? [['tec', 'coef']] : [])];
  if (role === 'atk') {
    if (keeper) return [['tec', 1]]; // he can only pass
    const main = { dribble: 'dri', dummy: 'dri', trap: 'dri', pass: 'pas', long: 'pas', wall: 'pas', lay: 'pas' }[cmd] ?? 'sho';
    const t = with_(cmd === 'header' ? [['sho', 0.75], ['blk', 0.35]] : [[main, 1]]);
    return skill ? [...t, ['skill', skill.mult]] : t;
  }
  if (cmd === 'hold') return [];
  if (cmd === 'catch') return with_([['cat', 1]]);
  if (cmd === 'rush' || cmd === 'punch') return with_([['pun', 1]]);
  if (cmd === 'save' || cmd === 'stay' || cmd.startsWith('dive_')) return with_([[p && keeper ? saveStat(p) : 'cat', 1]]);
  return keeper ? with_([[saveStat(p), 1]]) : with_([[DEF_STAT[cmd] ?? 'tac', 1]]);
}

const WON = ['dribble_ok', 'pass_ok', 'wall_ok', 'trap_ok', 'dummy_ok', 'shot_goal'];

// P(defender picks counter) for the AI defending against the human
export function aiCounterWeights(m) {
  const A = m.home, D = m.away;
  const smart = Math.max(0, Math.min(1, D.aiSmart - (A.decoy > 0 ? 0.3 : 0)));
  const g = guessOdds(m), rest = (k) => (1 - smart) * g[k];
  return { tackle: rest('tackle'), intercept: rest('intercept'), block: rest('block'), _smart: smart };
}

export const countersOf = countersFor;

function counterProbs(m, cmd) {
  const w = aiCounterWeights(m);
  const list = countersOf(m);
  if (list[0] === 'auto') return { auto: 1 };
  if (m.set?.type === 'penalty') return Object.fromEntries(list.map((c, i) => [c, PEN_W[i]]));
  const even = m.recv || m.set; // habits only count in open play
  const out = Object.fromEntries(list.map((c) => [c, even ? (1 - w._smart) / list.length : w[c]]));
  out[idealFor(m, cmd)] += w._smart;
  return out;
}

function tally(m, ctxs, probs, n, rng, extra) {
  const res = { n: 0, outcomes: {} };
  for (const [counter, pr] of Object.entries(probs)) {
    const k = Math.max(1, Math.round(n * pr));
    for (let i = 0; i < k; i++) {
      const ev = evaluate(ctxs[counter], rng);
      res.n++;
      res.outcomes[ev.outcome] = (res.outcomes[ev.outcome] || 0) + 1;
      extra?.(ev, counter);
    }
  }
  return res;
}

const frac = (res, ...keys) => keys.reduce((s, k) => s + (res.outcomes[k] || 0), 0) / Math.max(1, res.n);

// Human attacking. choice = { cmd, skillId?, aim?, target? }
export function estimateAttack(m, choice, { n = 260 } = {}) {
  const rng = makeRng(0x51ed);
  const eng = m.recv ? m.recv.marker : m.set?.marker ?? (m.open ? null : m.eng ?? nearestDefender(m, 'away', m.f.p.home[m.carrier]));
  const counters = countersOf(m);
  const ctxs = {};
  for (const counter of counters) ctxs[counter] = makeCtx(m, 'home', choice, { cmd: counter, who: eng });
  const cmd = ctxs[counters[0]].cmd;
  let probs = counterProbs(m, cmd);
  const rush = rushOdds(m); // in the box the keeper may come out, whatever the marker does
  if (rush > 0) {
    const each = {};
    for (const counter of counters) {
      each[counter] = probs[counter] * (1 - rush);
      each[`${counter}+rush`] = probs[counter] * rush;
      ctxs[`${counter}+rush`] = makeCtx(m, 'home', choice, { cmd: counter, who: eng, gk: 'rush' });
    }
    probs = each;
  }
  const cut = {};
  let loose = 0;
  const recv = {};
  const block = {};
  const r = tally(m, ctxs, probs, n, rng, (ev) => {
    if (ev.outcome === 'pass_fail') {
      if (ev.why === 'cut') cut[ev.cutIdx] = (cut[ev.cutIdx] || 0) + 1; else loose++;
    } else if (ev.outcome === 'tackled') { if (!SHOT_CMDS.includes(cmd)) cut[ev.tackle.who] = (cut[ev.tackle.who] || 0) + 1; } // he takes it before the pass is away
    else if (ev.outcome === 'shot_blocked') block[ev.blockIdx] = (block[ev.blockIdx] || 0) + 1;
    else if (ev.outcome === 'pass_ok') recv[ev.recvIdx] = (recv[ev.recvIdx] || 0) + 1;
  });
  const ctx = ctxs[counters[0]];
  const shot = SHOT_CMDS.includes(cmd) || !!ctx.penalty;
  const out = {
    cmd, shot, skill: ctx.skill, eng: ctx.def.who, engName: ctx.def.who == null ? null : ctx.D.field[ctx.def.who].name, rush, cleared: frac(r, 'gk_clear'), partner: ctx.partner,
    p: frac(r, ...WON), tackled: frac(r, 'tackled'), miss: frac(r, 'shot_miss'),
    goal: frac(r, 'shot_goal'), blocked: frac(r, 'shot_blocked'), saved: frac(r, 'shot_saved'), rebound: frac(r, 'shot_rebound'),
    byCounter: {},
    smart: aiCounterWeights(m)._smart,
    atkStats: statsUsed(cmd, 'atk', { skill: ctx.skill, p: ctx.c }),
    defStats: !ctx.dp ? [] : statsUsed(idealFor(m, cmd), 'def', { p: ctx.dp }),
    cutBy: Object.entries(cut).map(([j, c]) => ({ idx: Number(j), name: ctx.D.field[j].name, p: c / r.n })).sort((a, b) => b.p - a.p),
    lane: ctx.lane, view: ctx.view ?? null,
    blockBy: Object.entries(block).map(([j, c]) => ({ idx: Number(j), name: ctx.D.field[j].name, p: c / r.n })).sort((a, b) => b.p - a.p),
    loose: loose / r.n,
    recv: Object.entries(recv).map(([i, c]) => ({ idx: Number(i), name: ctx.A.field[i].name, p: c / r.n })).sort((a, b) => b.p - a.p),
  };
  if (shot) {
    out.p = out.goal;
    out.gk = { name: ctx.gk.name, skill: ctx.gkSkill, stats: statsUsed('save', 'def', { p: ctx.gk }) };
  }
  for (const counter of counters) {
    const rr = { n: 0, outcomes: {} };
    for (let i = 0; i < 80; i++) {
      const ev = evaluate(ctxs[counter], rng);
      rr.n++;
      rr.outcomes[ev.outcome] = (rr.outcomes[ev.outcome] || 0) + 1;
    }
    out.byCounter[counter] = frac(rr, ...WON);
  }
  // what the command takes off the player, skill included
  out.guts = { cost: actionCost(ctx.A, ctx.cmd) + (ctx.skill ? skillCost(ctx.A, ctx.skill) : 0), factor: gutsF(ctx.c) };
  return out;
}

// Probability that the pass to `aim` completes, who may cut it, and who would receive.
export function estimatePass(m, cmd, skillId, aim, { n = 160 } = {}) {
  const e = estimateAttack(m, { cmd, skillId, aim }, { n });
  const from = m.f.p.home[m.carrier];
  const sk = skillId ? skillOf(m.home.field[m.carrier], skillId) : null;
  const range = passRange(cmd, sk);
  const d = dist(from, aim);
  return { ...e, dist: d, range, outOfRange: d > range };
}

// The keeper in front of a shot that is on its way. choice = { cmd: 'catch' | 'punch', skillId? }.
export function estimateSave(m, choice, { n = 600 } = {}) {
  const rng = makeRng(0x5a7e), out = { held: 0, loose: 0, goal: 0 };
  for (let i = 0; i < n; i++) {
    const { outcome } = evalSave(m, choice, rng);
    out[outcome === 'shot_goal' ? 'goal' : outcome === 'shot_rebound' ? 'loose' : 'held'] += 1 / n;
  }
  return { ...out, stop: 1 - out.goal };
}

// Human defending against the AI carrier. counter = 'tackle' | 'intercept' | 'block', or in a reception
// 'air' | 'block' | 'press'.
// `gk`: what the keeper does about a ball in the box, 'rush' or 'stay'.
export function estimateDefense(m, counter, { n = 200, gk = 'stay' } = {}) {
  const rng = makeRng(0xdef);
  const T = getTell(m);
  const acc = tellAccuracy(m);
  const A = m.away;
  const c = A.field[m.carrier];
  const eng = m.recv ? m.recv.marker : m.set?.marker ?? m.eng ?? nearestDefender(m, 'home', m.f.p.away[m.carrier]);
  const opts = m.recv ? receptionCmds(m) : m.set ? setCmds(m)
    : c.pos === 'GK' ? ['pass', 'long'] : ['dribble', 'pass', 'long', 'wall', 'shoot'].filter((x) => (x !== 'wall' || wallPartner(m, 'away') !== null) && (x !== 'shoot' || canShoot(m)));
  const w = {};
  const tellCmd = T?.cmd;
  const others = opts.filter((x) => x !== tellCmd);
  for (const o of opts) w[o] = o === tellCmd ? (others.length ? acc : 1) : (acc >= 1 ? 0 : (1 - acc) / Math.max(1, others.length));
  const tot = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  const byCmd = {};
  let stop = 0;
  let goal = 0;
  let foul = 0;
  let cost = 0; // the most it can take off the defender: his skill only comes out against some commands
  const targets = passTargets(m, 'away');
  const fwd = targets.sort((a, b) => b.i - a.i)[0]?.i;
  for (const o of opts) {
    const atk = { cmd: o };
    if (o === 'lay') atk.target = m.pending?.atk?.target;
    if (!m.recv && (o === 'pass' || o === 'long') && fwd != null) {
      atk.target = m.pending?.atk?.target ?? fwd;
      atk.aim = m.pending?.atk?.aim;
    }
    const ctx = makeCtx(m, 'away', atk, { cmd: counter, who: eng, gk });
    cost = Math.max(cost, (eng == null ? 0 : actionCost(ctx.D, counter)) + (ctx.dSkill ? skillCost(ctx.D, ctx.dSkill) : 0));
    const rr = { n: 0, outcomes: {} };
    const k = Math.max(20, Math.round((n * w[o]) / tot));
    for (let i = 0; i < k; i++) {
      const ev = evaluate(ctx, rng);
      rr.n++;
      rr.outcomes[ev.outcome] = (rr.outcomes[ev.outcome] || 0) + 1;
    }
    const succ = frac(rr, ...WON, 'shot_rebound');
    byCmd[o] = { stop: 1 - succ, w: w[o] / tot, goal: frac(rr, 'shot_goal') };
    stop += (1 - succ) * (w[o] / tot);
    goal += byCmd[o].goal * (w[o] / tot);
    // only a real challenge can be a foul: the dribble / 1-2 duel, or one for a ball in the box
    // (against anything but a dribble only a tackle that comes off is judged: otherwise the referee plays the advantage)
    const duel = eng != null && m.recv ? ['trap', 'dummy', 'header'].includes(o) : !m.set && o === 'dribble';
    if ((duel || ctx.tackle) && !m.noFouls && CAN_FOUL.includes(counter) && eng > 0) {
      const slide = ctx.dSkill?.id === 'slide_tackle', won = ctx.tackle ? frac(rr, 'tackled') : 1 - succ;
      foul += (w[o] / tot) * (won * foulChance(ctx.dp, true, slide) + (ctx.tackle ? 0 : succ * foulChance(ctx.dp, false, slide)));
    }
  }
  return {
    counter, stop, goal, foul, cost, byCmd, tell: tellCmd, acc, eng,
    ideal: tellCmd ? idealFor(m, tellCmd) : null,
    defStats: statsUsed(counter === 'press' && SHOT_CMDS.includes(tellCmd) ? 'block' : counter, 'def', { p: teamOf(m, 'home').field[eng ?? 0] }),
    atkCmd: tellCmd,
    atkStats: tellCmd ? statsUsed(tellCmd, 'atk', { p: c }) : [],
    engName: teamOf(m, other('away')).field[eng ?? 0].name,
    guts: gutsF(teamOf(m, 'home').field[eng ?? 0]),
  };
}

