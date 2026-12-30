// Applies a shot to the match (applyShot, from a face-off, a ball in the box or a set piece) and the keeper's answer to it (resolveSave).
import { classOf, skillOf, skillsOf } from '../../data/skills.js';
import { dist, fromP, other, placeGoalKick } from '../field.js';
import { isOff, isAble, outfield, stun } from '../rules.js';
import { TEAR, teamOf } from './numbers.js';
import { updateEdge } from './team.js';
import { skillCost } from './options.js';
import { atKeeper } from './evaluate.js';
import { shotLanding, keeperAt } from './landing.js';
import { snap, turnover, cornerFrom, payLane, settle } from './aftermath.js';

// ---- the keeper's answer to a shot (`m.save`) ----
// choice = { cmd: 'catch' | 'punch', skillId? }; without a command he uses his better hand.
const HAND = { catch: 'cat', punch: 'pun' };
export const saveSkills = (m) => skillsOf(m.home.field[0]).filter((s) => s.type === 'save').map((skill) => ({ skill, cost: skillCost(m.home, skill), ok: m.home.field[0].guts >= skillCost(m.home, skill) }));
function saveCtx(m, choice) {
  const S = m.save, { side } = S.res, A = teamOf(m, side), D = teamOf(m, other(side)), c = A.field[m.carrier], gk = D.field[0];
  const gkSkill = choice.skillId ? skillsOf(gk).find((s) => s.id === choice.skillId && s.type === 'save' && gk.guts >= skillCost(D, s)) ?? null : null;
  return { m, side, A, D, c, cmd: S.cmd, skill: S.skillId ? skillOf(c, S.skillId) : null, reception: S.reception, gk, gkSkill, hand: HAND[choice.cmd], def: { cmd: null, who: S.res.defIdx }, lane: null };
}
export const evalSave = (m, choice, rng, ctx = saveCtx(m, choice)) => atKeeper(ctx, m.save.shot, m.save.gkF, rng);

export function resolveSave(m, choice, rng) {
  const ctx = saveCtx(m, choice), ev = evalSave(m, choice, rng, ctx), { res: was, fromY } = m.save;
  m.save = null;
  const res = { ...was, atGoal: false, lines: [...was.lines], logged: was.lines.length, outcome: ev.outcome };
  applyShot(m, ctx, { ...ev, resumed: true }, res, fromY, rng);
  return settle(m, ctx.side, res);
}

// Consequences of a shot (normal or first-time): block, miss, goal, rebound or save.
export function applyShot(m, ctx, ev, res, fromY, rng) {
  const { outcome } = ev;
  const { side, A, D, c, gk, gkSkill } = ctx, risk = classOf(ctx.skill);
  const { lines } = res;
  const goalKick = () => {
    m.poss = other(side);
    // the keeper kicks it to a random teammate, whom nobody can beat to it; `kick` lets the UI show it, and how everybody
    // walks back to his place first (`from`: where they stood when the ball went out)
    const mates = teamOf(m, m.poss).field.map((_, i) => i).filter((i) => i && !isOff(m, m.poss, i));
    m.carrier = mates[rng.int(mates.length)];
    m.kick = { side: m.poss, to: m.carrier, from: snap(m) };
    placeGoalKick(m, m.poss, m.carrier);
    m.clear = 1;
    m.f.shield = 1;
    res.turnover = true;
  };
  res.keeper = ev.keeper ?? null;
  res.netTorn = outcome === 'shot_goal' && !!ctx.skill && ev.keeper?.ratio >= TEAR;
  if (!ev.resumed) { // (a shot that waited for the keeper has been through this before)
    res.duels = ev.duels ?? [];
    res.blockIdx = ev.blockIdx ?? null;
    res.gkDown = !!ctx.down; // he lies on the ground: nothing for him to do
    res.lane = ctx.lane && { from: ctx.lane.from, to: ctx.lane.to };
    payLane(D, res.duels, lines);
    for (const d of res.duels) {
      d.to = shotLanding(side, res.lane, d);
      Object.assign(m.f.p[other(side)][d.idx], d.to);
      if (!d.won) continue;
      stun(m, other(side), d.idx); // he went for it and lost
      if (d.tier >= 2) lines.push(`${D.field[d.idx].name} is blown away by the shot!`);
    }
  }
  if (outcome === 'shot_at_keeper') { // the player decides what his keeper does: resolveSave
    res.atGoal = res.asked = true;
    m.eng = null;
    m.save = { shot: ev.sp, gkF: ev.gkF, skillId: ctx.skill?.id ?? null, reception: ctx.reception ?? null, fromY, cmd: ctx.cmd, res };
    return;
  }
  if (outcome === 'shot_blocked') {
    res.blocked = true;
    lines.push(`${D.field[ev.blockIdx].name} blocks it!`);
    if (cornerFrom(m, side, 'blocked', fromY, res, rng)) return;
    stun(m, side, m.carrier, risk?.stun);
    turnover(m, side, ev.blockIdx, res);
    return;
  }
  if (outcome === 'shot_miss') {
    lines.push(`${c.name} puts it wide!`);
    goalKick();
    return;
  }
  if (gkSkill && !ctx.rush && !ctx.down) {
    gk.guts = Math.max(0, gk.guts - skillCost(D, gkSkill));
    res.gkSkill = true;
    res.gkSkillId = gkSkill.id;
    lines.push(`${gk.name} uses ${gkSkill.name.toUpperCase()}!`);
  }
  if (outcome === 'shot_goal') {
    res.goal = true;
    A.goals++;
    const double = A.goals === 3 && A.mods.flag('hatTrick');
    m.score[side] += double ? 2 : 1;
    lines.push(`GOAL!! ${c.name} scores!${double ? ' HAT-TRICK HAT: it counts double!' : ''}`);
    if (A.mods.flag('hotStreak')) A.hot = 4; // this turn's countdown takes one
    updateEdge(m);
  } else if (outcome === 'shot_rebound') {
    res.saved = true;
    // whoever is closest to it runs onto the loose ball
    const spot = { x: fromP(side, 82), y: 16 + (fromY > 16 ? -5 : 5) };
    m.carrier = m.f.p[side].map((p, i) => ({ i, d: dist(p, spot) })).filter((o) => o.i && isAble(m, side, o.i)).sort((a, b) => a.d - b.d)[0]?.i ?? outfield(m, side, teamOf(m, side).field.length - 1);
    res.loose = spot;
    lines.push(`${gk.name} parries... the rebound falls to ${A.field[m.carrier].name}!`);
    res.keeper.to = keeperAt(side, res.lane);
    Object.assign(m.f.p[other(side)][0], res.keeper.to); // he is still down there where he dived
    const p4 = m.f.p[side][m.carrier];
    p4.stun = 0;
    Object.assign(p4, spot);
    m.clear = 1.1;
    m.f.shield = 0.3;
  } else {
    res.saved = true;
    lines.push(ev.keeper?.miracle ? `${gk.name} with a MIRACLE save!` : `${gk.name} saves it!`);
    if (cornerFrom(m, side, ev.keeper?.by === 'pun' ? 'punched' : 'saved', fromY, res, rng)) return;
    if (!risk?.counter) { goalKick(); return; }
    res.counter = true; // play goes on: the keeper has the ball, the shooter is still on the ground
    stun(m, side, m.carrier, risk.stun);
    res.keeper.to = keeperAt(side, res.lane);
    Object.assign(m.f.p[other(side)][0], res.keeper.to);
    turnover(m, side, 0, res);
    lines.push(`${gk.name} starts the counter!`);
  }
}
