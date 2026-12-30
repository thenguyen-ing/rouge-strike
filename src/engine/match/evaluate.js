// evaluate(ctx, rng) -> outcome. Pure: the match, the odds on the cards and the AI all use it. A new rule goes in here.
import { classOf } from '../../data/skills.js';
import { eff, passing, boxF } from '../../data/stats.js';
import { dist, clampPitch, other, speedOf } from '../field.js';
import { isAble } from '../rules.js';
import {
  idealFor, HABIT, LAY, RUSH, SHOT_CMDS, STRIKES, LANE, FLIGHT, TACKLE, AUTO, SCALE, REBOUND, PALM, KEEPER_EDGE, miracleOdds, KEEPER_DUEL,
  forceTier, clamp, gutsF, saveStat,
} from './numbers.js';
import { inBox, passRange, wallFree, wallGrip, passCutters } from './space.js';
import { shotZoneMult, isLob, autoSkill } from './options.js';
import { teamF, attackPower, holdPower, defBase, isGk, gkBase, defensePower } from './power.js';

function evalDribble(ctx, rng) {
  const { A, D, c, skill, def, dp } = ctx;
  if (A.mods.flag('freeDribble') && !A.dribbled) return { outcome: 'dribble_ok' };
  if (def.cmd === 'hold') return { outcome: 'dribble_ok' };
  const ap = attackPower(A, c, 'dribble', skill, null, rng);
  const dpow = defensePower(D, dp, 'dribble', def.cmd, ctx.dSkill, rng);
  return { outcome: ap > dpow ? 'dribble_ok' : 'dribble_fail' };
}

// TACKLE against anything but a dribble: it comes before the ball is played. ratio > 1: the man on the ball held him off, and what
// he had chosen goes on without the tackler (`ctx.beaten`).
function evalTackle({ A, D, c, cmd, skill, partner, def, dp, dSkill }, rng) {
  const ratio = holdPower(A, c, cmd, skill, partner, rng) / Math.max(0.1, defensePower(D, dp, cmd, 'tackle', dSkill, rng) * rng.range(1 - TACKLE.luck, 1 + TACKLE.luck));
  return { who: def.who, beaten: ratio > 1, ratio, tier: forceTier(ratio > 1 ? ratio : 1 / ratio) };
}

function evalWall(ctx, rng) {
  const { A, D, c, skill, def, dp, partner } = ctx;
  if (def.cmd === 'hold' || ctx.beaten != null) return { outcome: 'wall_ok' };
  const ap = attackPower(A, c, 'wall', skill, partner, rng);
  const dpow = defensePower(D, dp, 'wall', def.cmd, ctx.dSkill, rng) * (wallFree(ctx.m, ctx.side, def.who) ? wallGrip(ctx.m, ctx.side, def.who) : 0.85) * (def.cmd === 'tackle' ? 0.8 : 1); // (a tackle from here: he was too far away to go for the man)
  return { outcome: ap > dpow ? 'wall_ok' : 'wall_fail' };
}

function evalPass(ctx, rng) {
  const { m, side, A, D, c, cmd, skill, def, from, intended } = ctx;
  const P = m.f.p[side], Q = m.f.p[other(side)];
  const lob = isLob(cmd, skill);
  const maxR = passRange(cmd, skill);
  let aim = ctx.aim;
  const d0 = dist(from, aim);
  if (d0 > maxR) aim = { x: from.x + ((aim.x - from.x) * maxR) / d0, y: from.y + ((aim.y - from.y) * maxR) / d0 };
  aim = clampPitch(aim);
  const d = dist(from, aim);
  const sigma = d * Math.max(0.01, 0.085 - passing(c) * 0.004) * (lob ? 1.4 : 1) * (skill ? 0.5 : 1) * (cmd === 'lay' ? LAY.wild : 1) * (A.env?.[lob ? 'wildLob' : 'wildPass'] ?? 1);
  const land = clampPitch({
    x: aim.x + (rng.next() + rng.next() - 1) * sigma * 1.7,
    y: aim.y + (rng.next() + rng.next() - 1) * sigma * 1.7,
  });
  let ap = attackPower(A, c, cmd, skill, intended?.pl, rng) * (ctx.boost ?? 1), pace = 1;
  const k = FLIGHT.hold[cmd];

  // who stands in the path of the ball?
  const cands = passCutters(m, side, from, land, lob, def.cmd === 'intercept' ? def.who : null, ctx.faced).filter((o) => (def.cmd !== 'hold' || o.j !== def.who) && o.j !== ctx.beaten);
  const near = [];
  let cut = null;
  for (const cd of cands) {
    if (cd.over) { near.push({ idx: cd.j, t: cd.t, caught: false, over: true }); continue; }
    if (cut) break;
    const op = D.field[cd.j];
    const eng = cd.j === def.who;
    let v = (eng && isGk(op) ? gkBase(D, op) : defBase(op, 'int')) * D.mods.mul('def') * gutsF(op) * rng.range(0.8, 1.2) * teamF(D);
    const right = idealFor(m, cmd) === def.cmd;
    const read = right ? 1.2 : D.boss === 'phantom' ? 1.1 : 0.9;
    v *= eng ? read : 0.85 * (m.set ? read : def.cmd === 'auto' ? AUTO.cut : 1); // at a set piece the whole defence follows the call
    const own = eng ? ctx.dSkill : laneSkill(ctx, cd.j, 'intercept');
    if (own) v *= own.mult * D.mods.mul('skillPower');
    const used = eng ? null : own?.id ?? null;
    v *= cd.grip * (D.crowd ?? 1);
    if (v > ap * k) { cut = cd; near.push({ idx: cd.j, t: cd.t, caught: true, skillId: used }); }
    else { // he only gets a touch: the ball goes on, but slower, and the next one has an easier job
      const left = 1 - Math.min(1, v / (ap * k)) * (skill ? FLIGHT.skill : FLIGHT.plain) * (eng && def.cmd === 'block' ? LANE.called : 1);
      ap *= left;
      pace *= left;
      near.push({ idx: cd.j, t: cd.t, caught: false, skillId: used, left });
    }
  }
  const base = { aim, land, near, lob, through: !!skill?.through };
  if (cut) {
    const at = { x: from.x + (land.x - from.x) * cut.t, y: from.y + (land.y - from.y) * cut.t };
    return { ...base, outcome: 'pass_fail', cutIdx: cut.j, cutAt: at, why: 'cut' };
  }
  // loose ball: who gets there first?
  let team = { i: -1, t: 1e9 };
  P.forEach((o, i) => {
    if (i === m.carrier || !isAble(m, side, i)) return;
    let t = dist(o, land) / speedOf(A.field[i]);
    // a runner attacks a ball into the box harder than one into open play
    if (i === intended?.idx) t -= (skill?.through ? 0.8 : 0.35) + (inBox(side, land) && !m.set ? 0.6 : 0); // at a set piece the defence is waiting
    if (t < team.t) team = { i, t };
  });
  let opp = { j: -1, t: 1e9 };
  Q.forEach((o, j) => {
    if (!isAble(m, other(side), j) || j === ctx.beaten) return;
    let t = dist(o, land) / speedOf(D.field[j]) - (1 - pace) * FLIGHT.slow;
    if (near.some((n) => n.idx === j && !n.over)) t += 0.4;
    if (t < opp.t) opp = { j, t };
  });
  if (team.t <= opp.t + 0.15) return { ...base, outcome: 'pass_ok', recvIdx: team.i, late: team.t > 1.6 };
  return { ...base, outcome: 'pass_fail', cutIdx: opp.j, cutAt: land, why: 'loose' };
}

// The ball on its way to the keeper, through the engaged defender (when he goes for the block; `block` is
// his threshold) and everybody else in the lane. Returns the duels in order, what is left of the shot power
// and who blocked it, if anyone. ratio > 1: the ball won.
function runLane(ctx, shot, block, rng) {
  const { A, D, skill, def, dp, lane } = ctx;
  // the same boss bonuses the keeper duel applies count against the blocks
  const bossF = (A.boss === 'snipers' ? 1.3 : 1) * (A.boss === 'phantom' ? 1.1 : 1);
  const men = [...lane.men];
  if (block && dp && def.cmd !== 'hold') men.push({ idx: def.who, t: clamp(LANE.near / lane.len, 0.12, 0.5), eng: true });
  men.sort((a, b) => a.t - b.t);
  const duels = [];
  let sp = shot;
  for (const o of men) {
    const p = D.field[o.idx];
    const own = o.eng ? null : laneSkill(ctx, o.idx, 'block');
    let v;
    if (o.eng) v = defensePower(D, dp, ctx.cmd, def.cmd, ctx.dSkill, rng) * boxF(dp, ctx.reception);
    else v = defBase(p, 'blk') * D.mods.mul('def') * gutsF(p) * rng.range(0.8, 1.2) * teamF(D) * LANE.power * o.reach * (D.crowd ?? 1) * (own ? own.mult * D.mods.mul('skillPower') : 1) * (def.cmd === 'auto' ? AUTO.block : o.idx === def.who ? LANE.late : 1);
    v *= skill?.blockResist ?? 1;
    const ratio = (sp * bossF * (o.eng ? block : LANE.block)) / Math.max(0.1, v);
    const won = ratio >= 1;
    const left = won ? 1 - (1 / ratio) * (skill ? LANE.drain : LANE.plain) * (o.eng && def.cmd === 'block' ? LANE.called : 1) : 0; // what is left of the ball after him
    duels.push({ idx: o.idx, t: o.t, eng: !!o.eng, won, ratio, tier: forceTier(won ? ratio : 1 / ratio), skillId: own?.id ?? null, left });
    if (!won) return { duels, sp, blockIdx: o.idx };
    sp *= left;
  }
  return { duels, sp, blockIdx: null };
}

function evalShot(ctx, rng) {
  const { m, A, c, skill, def } = ctx;
  let sp = attackPower(A, c, 'shoot', skill, null, rng) * shotZoneMult(m.zone, skill) * ctx.view.power * ctx.clear;
  if (m.set) sp *= 1.15; // a dead ball: time to pick the spot
  if (def.cmd !== 'block' && def.cmd !== 'auto') sp *= 1.1;
  const run = runLane(ctx, sp, def.cmd === 'block' && !ctx.face && (m.set || dist(m.f.p[other(ctx.side)][def.who], ctx.from) < LANE.far) ? LANE.face : 0, rng); // a keeper blocks as a keeper: keeperDuel
  if (run.blockIdx !== null) return { outcome: 'shot_blocked', ...run };
  if (skill && rng.chance(classOf(skill).miss)) return { outcome: 'shot_miss', ...run };
  if (ctx.ask && !ctx.down && !ctx.face) return { outcome: 'shot_at_keeper', ...run, gkF: 1 };
  return { ...run, ...atKeeper(ctx, run.sp, 1, rng) };
}

// The keeper against what is left of the shot; some shots come twice.
export function atKeeper(ctx, shot, gkF, rng) {
  const first = keeperDuel(ctx, shot, gkF, rng);
  return ctx.skill?.twin && !ctx.reception && first.outcome === 'shot_saved' ? keeperDuel(ctx, shot * ctx.skill.twin, gkF, rng) : first;
}

// The keeper comes out and meets the ball before the receiver has played it. `ap` = what the receiver puts
// into the duel. ratio > 1: the receiver was first.
function evalRush({ D, cmd, gk, gkSkill, rushD, reception }, ap, rng) {
  let v = eff(gk, 'pun') * RUSH.power * RUSH.vs[cmd] * clamp(RUSH.near - RUSH.far * (1 - RUSH.quick * (gk.stats.spd - 10)) * rushD, RUSH.min, RUSH.near) * boxF(gk, reception)
    * D.mods.mul('gk') * gutsF(gk) * rng.range(1 - RUSH.luck, 1 + RUSH.luck) * teamF(D);
  if (gkSkill) v *= gkSkill.mult * D.mods.mul('skillPower');
  const ratio = ap / Math.max(0.1, v);
  return { won: ratio > 1, ratio, tier: forceTier(ratio > 1 ? ratio : 1 / ratio) };
}

// Trap or dummy: beat the marker to the ball.
function evalControl(ctx, rng) {
  const { A, D, c, cmd, skill, def, dp } = ctx;
  const ap = attackPower(A, c, cmd, skill, null, rng) * ctx.boost;
  const rush = ctx.rush ? evalRush(ctx, ap / SCALE.dribble, rng) : null;
  if (rush && !rush.won) return { outcome: 'gk_clear', rush };
  if (!dp || def.cmd === 'hold') return { outcome: `${cmd}_ok`, rush };
  const dpow = defensePower(D, dp, cmd, def.cmd, ctx.dSkill, rng) * boxF(dp, ctx.reception);
  return { outcome: `${cmd}_${ap > dpow ? 'ok' : 'fail'}`, rush };
}

// A pass with the first touch: away before the keeper and the marker get to it, then a pass like any other.
function evalLay(ctx, rng) {
  const { m, side, A, D, c, skill, def, dp, from } = ctx;
  const ap = attackPower(A, c, 'lay', skill, null, rng) * ctx.boost;
  const rush = ctx.rush ? evalRush(ctx, ap / SCALE.lay, rng) : null;
  if (rush && !rush.won) return { outcome: 'gk_clear', rush };
  if (dp && def.cmd !== 'hold' && defensePower(D, dp, 'lay', def.cmd, ctx.dSkill, rng) * boxF(dp, ctx.reception) > ap * LAY.hold) {
    const o = m.f.p[other(side)][def.who], d = Math.max(0.01, dist(from, o)), k = Math.min(1, 1.5 / d);
    const at = { x: from.x + (o.x - from.x) * k, y: from.y + (o.y - from.y) * k };
    return { outcome: 'pass_fail', rush, aim: ctx.aim, land: ctx.aim, near: [{ idx: def.who, t: 0.05, caught: true }], lob: false, through: false, cutIdx: def.who, cutAt: at, why: 'cut' };
  }
  return { ...evalPass({ ...ctx, dSkill: null }, rng), rush };
}

// Header, volley or first-time shot.
function evalStrike(ctx, rng) {
  const { A, c, cmd, skill, dp } = ctx;
  const K = STRIKES[cmd];
  const sp = attackPower(A, c, cmd, skill, null, rng) * K.mult * ctx.view.power * ctx.clear * ctx.boost;
  const rush = ctx.rush ? evalRush(ctx, sp / K.mult, rng) : null;
  if (rush && !rush.won) return { outcome: 'gk_clear', rush };
  const run = { ...runLane(ctx, sp, K.block, rng), rush };
  if (run.blockIdx !== null) return { outcome: 'shot_blocked', ...run };
  if (rng.chance(Math.max(K.miss * (dp ? 1 : 0.75) * (skill ? 0.5 : 1), classOf(skill)?.miss ?? 0))) return { outcome: 'shot_miss', ...run };
  if (rush) return { outcome: 'shot_goal', ...run }; // nobody left in the goal
  if (ctx.ask && !ctx.down) return { outcome: 'shot_at_keeper', ...run, gkF: K.gk };
  return { ...run, ...keeperDuel(ctx, run.sp, K.gk, rng) };
}

// The same for a man in the path of the ball who is not in the face-off. Worked out once per exchange.
function laneSkill(ctx, idx, type) {
  const memo = (ctx.own ??= {});
  return (memo[type + idx] ??= { s: autoSkill(ctx.D, ctx.D.field[idx], type) }).s;
}

// `hand`: 'cat' (hold it) or 'pun' (beat it away) when somebody has chosen, else his better one.
function keeperDuel({ A, D, skill, gk, gkSkill, ready, reception, down, face, def, hand }, shot, gkF, rng) {
  if (down) return { outcome: 'shot_goal', keeper: null }; // nobody left to stop it
  let sp = shot;
  if (A.boss === 'snipers') sp *= 1.3;
  if (A.boss === 'phantom') sp *= 1.1;
  const by = hand ?? saveStat(gk);
  let gp = eff(gk, by) * SCALE.keeper * D.mods.mul('gk') * gutsF(gk) * rng.range(0.85, 1.15) * teamF(D) * gkF * boxF(gk, reception);
  if (gkSkill) gp *= gkSkill.mult * D.mods.mul('skillPower');
  if (by === 'pun') gp *= PALM;
  gp *= skill?.gkResist ?? 1;
  if (ready) gp *= HABIT.keeper;
  if (face) gp *= KEEPER_DUEL.shot * (def.cmd === 'block' ? 1.2 : D.boss === 'phantom' ? 1.1 : 0.9);
  if (D.boss === 'gkWall' && !skill) sp *= 0.8;
  let ratio = sp / Math.max(0.1, gp * KEEPER_EDGE);
  const miracle = ratio > 1 && rng.chance(miracleOdds(ratio));
  if (miracle) ratio = 0.95; // looks like the closest of saves
  const keeper = { by, won: ratio > 1, ratio, tier: forceTier(ratio > 1 ? ratio : 1 / ratio), miracle };
  if (keeper.won) return { outcome: 'shot_goal', keeper };
  if (!gkSkill?.hold && rng.chance(REBOUND[by] + A.mods.add('rebound'))) return { outcome: 'shot_rebound', keeper };
  return { outcome: 'shot_saved', keeper };
}

// The kick goes where it was aimed unless it misses; only a keeper who guessed the side can save it.
function evalPenalty({ A, D, c, cmd, def, gk, gkSkill }, rng) {
  const sho = eff(c, 'sho') * A.mods.mul('shoot') * gutsF(c);
  if (rng.chance(clamp(0.14 - sho * 0.007, 0.03, 0.12))) return { outcome: 'shot_miss' };
  if (def.cmd !== `dive_${cmd.slice(3)}`) return { outcome: 'shot_goal' };
  let gp = eff(gk, saveStat(gk)) * SCALE.keeper * D.mods.mul('gk') * gutsF(gk);
  if (gkSkill) gp *= gkSkill.mult * D.mods.mul('skillPower');
  return { outcome: rng.chance(clamp(0.5 + (gp - sho) * 0.04, 0.2, 0.85)) ? 'shot_saved' : 'shot_goal' };
}

export function evaluate(ctx, rng) {
  if (ctx.penalty) return evalPenalty(ctx, rng);
  if (ctx.reception && ctx.cmd === 'lay') return evalLay(ctx, rng);
  if (ctx.reception) return SHOT_CMDS.includes(ctx.cmd) ? evalStrike(ctx, rng) : evalControl(ctx, rng);
  // the order of an open-play exchange: 1. a tackle, 2. what the man on the ball has chosen, 3. those who wait for the ball (intercept, block, keeper)
  if (ctx.tackle) {
    const tackle = evalTackle(ctx, rng);
    if (!tackle.beaten) return { outcome: 'tackled', tackle };
    ctx.own ??= {}; // (shared with the copy)
    return { ...playBall({ ...ctx, beaten: ctx.def.who }, rng), tackle };
  }
  return playBall(ctx, rng);
}

function playBall(ctx, rng) {
  switch (ctx.cmd) {
    case 'dribble': return evalDribble(ctx, rng);
    case 'wall': return evalWall(ctx, rng);
    case 'pass': case 'long': return evalPass(ctx, rng);
    default: return evalShot(ctx, rng);
  }
}
