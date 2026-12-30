// Applies an outcome to the match: a face-off or free ball (resolveExchange), a ball in the box (resolveReception), a pass.
// Fills `res`, which the animations read.
import { SKILLS } from '../../data/skills.js';
import { FW, FH, dist, distToSegment, clampPitch, attackP, fromP, other, placeKickoff, syncZone } from '../field.js';
import { isAble, stun, STUN_LANE } from '../rules.js';
import { actionCost, LAY, MARK_R, RUSH, SHOT_CMDS, clamp, LET_GO } from './numbers.js';
import { inBox, wallFree, wallEnd, pastMan, wallHeight } from './space.js';
import { skillCost, isLob } from './options.js';
import { markRead } from './habits.js';
import { makeCtx } from './context.js';
import { evaluate } from './evaluate.js';
import { stretch, HOP, toward, clashSpots, wallSpots, slidePast } from './landing.js';
import { snap, turnover, cornerFrom, awardSet, judge, payLane, openReception, waitForTouch, settle } from './aftermath.js';
import { applyShot } from './resolve_shot.js';

export function resolveReception(m, side, atk, def, rng) {
  const ctx = makeCtx(m, side, atk, def), hold = ctx.def.cmd === 'hold';
  ctx.ask = m.askSave && side === 'away';
  const { A, D, c, cmd, skill, dp, dSkill } = ctx;
  const P = m.f.p[side], Q = m.f.p[other(side)];
  const who = ctx.def.who;
  const dir = side === 'home' ? 1 : -1;
  const lines = [];
  const res = {
    lines, side, cmd, goal: false, turnover: false, shot: SHOT_CMDS.includes(cmd), blocked: false, saved: false,
    skill: skill?.name ?? null, skillId: skill?.id ?? null, carrierIdx: m.carrier, targetIdx: null, defIdx: who,
    zoneBefore: m.zone, outcome: '', gkSkill: false, dSkill: dSkill ? dSkill.name : null, dSkillId: dSkill?.id ?? null,
    gkSkillId: null, pos0: snap(m), defCmd: ctx.def.cmd, path: null, near: [], height: ctx.reception, foul: null, corner: false,
    rush: null, // the keeper came out: { won: the receiver beat him, ratio, tier }
  };
  m.clear = 1;

  const ev = evaluate(ctx, rng);
  res.outcome = ev.outcome;
  res.rush = ev.rush ?? null;
  const cleared = ev.outcome === 'gk_clear';
  if (cleared) res.shot = false;
  m.recv = null;
  // a header is a duel too, but a goal stands whatever happened on the way
  const lost = ev.outcome.endsWith('_fail') || (ev.outcome === 'shot_blocked' && ev.blockIdx === who);
  const fouled = !!dp && !cleared && cmd !== 'lay' && (!res.shot || (cmd === 'header' && ev.outcome !== 'shot_goal' && ev.outcome !== 'shot_at_keeper')) && judge(m, ctx, lost, res, rng);

  c.guts = Math.max(0, c.guts - actionCost(A, cmd) - (skill ? skillCost(A, skill) : 0));
  markRead(A, skill);
  if (skill) { A.freeSkillUsed = true; A.skillsUsed++; lines.push(`${c.name} uses ${skill.name.toUpperCase()}!`); }
  if (ev.outcome === 'pass_ok') A.chain++;
  else if (cmd !== 'trap') A.chain = 0;
  if (ctx.rush) {
    ctx.gk.guts = Math.max(0, ctx.gk.guts - actionCost(D, 'rush') - (ctx.gkSkill ? skillCost(D, ctx.gkSkill) : 0));
    lines.push(`${ctx.gk.name} comes out!`);
    if (ctx.gkSkill) { res.gkSkill = true; res.gkSkillId = ctx.gkSkill.id; lines.push(`${ctx.gk.name} uses ${ctx.gkSkill.name.toUpperCase()}!`); }
    if (!cleared && !fouled) {
      Object.assign(Q[0], { x: P[m.carrier].x + dir * 0.6, y: P[m.carrier].y + (P[m.carrier].y > FH / 2 ? -3 : 3) }); // left behind
      res.rush.to = { x: Q[0].x, y: Q[0].y };
      if (cmd !== 'lay') stun(m, other(side), 0); // and on the ground, unless it was only passed on
    }
  }
  if (dp) dp.guts = Math.max(0, dp.guts - actionCost(D, ctx.def.cmd) - (dSkill ? skillCost(D, dSkill) : 0));
  if (dSkill) lines.push(`${dp.name} uses ${dSkill.name.toUpperCase()}!`);

  const carPos = P[m.carrier], beside = { x: carPos.x + dir * 1.5, y: carPos.y }; // where a marker gets to who goes for a ball in the box
  if (fouled) {
    res.shot = false;
  } else if (cleared) {
    clearBall(m, side, ctx, res, rng);
  } else if (res.shot) {
    const how = { header: 'heads it', volley: 'volleys it', first: 'hits it first time' }[cmd];
    lines.push(`${c.name} ${how}!`);
    applyShot(m, ctx, ev, res, carPos.y, rng);
    if (m.save) return res;
  } else if (cmd === 'lay') {
    applyPass(m, ctx, ev, res, rng);
    if (ev.outcome === 'pass_ok') {
      m.clear = ctx.rush ? RUSH.open : LAY.clear;
      syncZone(m);
      if (openReception(m, side, 'low', 1, true)) return waitForTouch(m, res);
    }
  } else if (ev.outcome === 'trap_ok') {
    lines.push(`${c.name} brings the ball down${dp && !hold ? ` and holds off ${dp.name}` : ''}.`);
    if (dp && !hold) { Object.assign(Q[who], clampPitch(beside)); stun(m, other(side), who); }
    m.clear = ctx.clear * (ctx.rush ? RUSH.open : 1);
    m.f.shield = 0.8;
  } else if (ev.outcome === 'dummy_ok') {
    lines.push(`${c.name} lets it run and leaves ${dp.name} standing!`);
    if (!hold) Object.assign(Q[who], clampPitch({ x: Q[who].x - dir * 2, y: carPos.y }));
    carPos.x = clamp(carPos.x + dir * 4, 1, FW - 1);
    if (!hold) stun(m, other(side), who);
    m.clear = 1.25 * (ctx.rush ? RUSH.open / 1.15 : 1);
    m.f.shield = 0.8;
  } else {
    lines.push(`${dp.name} takes it off ${c.name}!`);
    Object.assign(Q[who], clampPitch(beside));
    stun(m, side, m.carrier);
    turnover(m, side, who, res);
  }
  return settle(m, side, res);
}

// The keeper got there first: behind for a corner, or out of the box, where his side usually picks it up.
function clearBall(m, side, ctx, res, rng) {
  const P = m.f.p[side], Q = m.f.p[other(side)], c = P[m.carrier];
  res.lines.push(`${ctx.gk.name} ${ctx.reception === 'high' ? 'punches it clear' : 'kicks it clear'} before ${ctx.c.name} can play it!`);
  const { who: marker } = ctx.def, dir = side === 'home' ? 1 : -1;
  Object.assign(Q[0], clampPitch({ x: c.x + dir * 1.6, y: c.y }));
  if (marker != null) { // he was on his way, too
    const o = Q[marker], y = c.y + (o.y >= c.y ? 2 : -2);
    Object.assign(o, clampPitch({ x: o.x + (c.x - dir * 1.5 - o.x) * 0.7, y: o.y + (y - o.y) * 0.7 }));
  }
  if (!m.noSet && rng.chance(RUSH.corner)) {
    res.corner = true;
    res.lines.push('Behind for a CORNER!');
    awardSet(m, side, 'corner', { x: fromP(side, 99), y: c.y });
    return;
  }
  const to = clampPitch({ x: fromP(side, attackP(side, c.x) - rng.range(16, 26)), y: c.y + rng.range(-9, 9) });
  const first = (s, skip) => m.f.p[s].map((p, i) => ({ i, d: dist(p, to) })).filter((o) => o.i && o.i !== skip && isAble(m, s, o.i)).sort((a, b) => a.d - b.d)[0]?.i;
  const mate = first(side, m.carrier), man = first(other(side), null);
  res.clearTo = to;
  if (mate !== undefined && (man === undefined || rng.chance(RUSH.second))) {
    m.carrier = mate;
    Object.assign(P[mate], to);
    m.clear = RUSH.open / 1.15;
    m.f.shield = 0.4;
    res.lines.push(`${ctx.A.field[mate].name} picks up the loose ball!`);
  } else {
    const who = man ?? 0;
    Object.assign(Q[who], man === undefined ? {} : to);
    turnover(m, side, who, res);
  }
}

// What a pass leaves behind: a teammate on the ball, or an opponent.
function applyPass(m, { side, A, D, c, ti }, ev, res, rng) {
  const P = m.f.p[side], Q = m.f.p[other(side)], from = P[m.carrier];
  res.targetIdx = ti;
  res.path = { from: { x: from.x, y: from.y }, aim: ev.aim, to: ev.land, lob: ev.lob, through: ev.through };
  res.near = ev.near;
  payLane(D, ev.near, res.lines);
  res.recvIdx = ev.recvIdx ?? null;
  res.cutIdx = ev.cutIdx ?? null;
  res.cutAt = ev.cutAt ?? null;
  res.why = ev.why ?? null;
  // whoever went for it and missed stays where he threw himself, on the ground, except next to the receiver in the box: there the duel is still on. A keeper never is
  const goesOn = ev.outcome === 'pass_ok' && !m.noRecv && inBox(side, ev.land), start = { x: from.x, y: from.y };
  for (const o of ev.near) {
    if (o.caught || o.over || o.idx === res.cutIdx) continue;
    const near = dist(Q[o.idx], ev.land) <= MARK_R;
    Object.assign(Q[o.idx], stretch(Q[o.idx], { x: start.x + (ev.land.x - start.x) * o.t, y: start.y + (ev.land.y - start.y) * o.t }));
    if (o.idx && !(goesOn && near)) stun(m, other(side), o.idx, STUN_LANE);
  }
  if (ev.outcome === 'pass_ok') {
    const wasBox = m.zone >= 3;
    m.carrier = ev.recvIdx;
    P[ev.recvIdx].x = ev.land.x;
    P[ev.recvIdx].y = ev.land.y;
    if (wasBox) m.clear = 1.15;
    m.f.shield = 0.4;
    res.lines.push(`${c.name} finds ${A.field[ev.recvIdx].name}${ev.late ? ' (late)' : ''}.`);
    return;
  }
  const who = ev.cutIdx;
  Q[who].x = ev.cutAt.x;
  Q[who].y = ev.cutAt.y;
  res.lines.push(ev.why === 'cut' ? `${D.field[who].name} intercepts the pass!` : `Loose ball! ${D.field[who].name} gets there first.`);
  if (inBox(side, ev.cutAt) && cornerFrom(m, side, 'cut', ev.cutAt.y, res, rng)) res.turnover = false;
  else turnover(m, side, who, res);
}

export function resolveExchange(m, side, atk, def, rng) {
  const ctx = makeCtx(m, side, atk, def), hold = ctx.def.cmd === 'hold';
  def = ctx.def;
  ctx.ask = m.askSave && side === 'away';
  const { A, D, c, cmd, skill, dp, dSkill } = ctx;
  const P = m.f.p[side], Q = m.f.p[other(side)];
  const dir = side === 'home' ? 1 : -1;
  const lines = [];
  const res = {
    lines, side, cmd, goal: false, turnover: false, shot: false, blocked: false, saved: false, skill: skill?.name ?? null,
    skillId: skill?.id ?? null, carrierIdx: m.carrier, targetIdx: ctx.ti ?? null, defIdx: ctx.def.who, zoneBefore: m.zone,
    outcome: '', gkSkill: false, dSkill: dSkill ? dSkill.name : null, dSkillId: dSkill?.id ?? null, gkSkillId: null,
    pos0: snap(m), defCmd: def.cmd, path: null, near: [], duels: [], foul: null, corner: false,
    setPiece: m.set?.type ?? null, open: def.cmd === 'auto', // open: nobody was in front of him
    tackle: null, // TACKLE against anything but a dribble: { who, beaten, ratio, tier, to: where he ends up }
    short: null, // { who, cmd }: he waited for the ball and it went where he could not get to it
  };
  m.clear = 1;

  const ev = evaluate(ctx, rng);
  res.outcome = ev.outcome;
  m.set = null; // the set piece (if this was one) has been taken

  // costs
  c.guts = Math.max(0, c.guts - actionCost(A, cmd) - (skill ? skillCost(A, skill) : 0));
  const tackled = ev.outcome === 'tackled', beaten = !!ev.tackle?.beaten, who = ctx.def.who;
  if (ev.tackle) {
    const { x, y } = Q[who];
    res.tackle = { ...ev.tackle, to: beaten && who ? slidePast(Q[who], P[m.carrier]) : { x, y } };
  }
  // he called INTERCEPT or BLOCK and the ball never came his way (somebody who cut it out first is no fault of his, and a loose ball he may still win)
  const waited = ctx.faced && ['intercept', 'block'].includes(def.cmd) && (cmd === 'pass' || cmd === 'long' ? !ev.near.some((o) => o.idx === who && !o.over) && ev.why !== 'cut' && ev.cutIdx !== who
    : cmd === 'shoot' && who !== 0 && !(ev.duels ?? []).some((d) => d.idx === who) && ev.blockIdx == null);
  if (waited) {
    const a = P[m.carrier], land = ev.land ?? ctx.lane.to, { t } = distToSegment(Q[who], a, land);
    const at = { x: a.x + (land.x - a.x) * t, y: a.y + (land.y - a.y) * t };
    res.short = { who, cmd: def.cmd, to: toward(Q[who], at, def.cmd === 'block' ? 0 : Math.min(HOP.lunge, Math.max(0, dist(Q[who], at) - 1.6))) };
    res.dSkill = res.dSkillId = null;
  }
  const used = waited ? null : dSkill; // a skill he had no chance to use costs nothing
  if (!tackled) markRead(A, skill); // they never saw the shot
  if (skill) { A.freeSkillUsed = true; A.skillsUsed++; }
  if (cmd === 'dribble') A.dribbled = true;
  if (cmd === 'dribble' || cmd === 'shoot') A.chain = 0;
  else if (ev.outcome === 'pass_ok' || ev.outcome === 'wall_ok') A.chain++;
  if (dp) dp.guts = Math.max(0, dp.guts - actionCost(D, def.cmd));
  if (used) dp.guts = Math.max(0, dp.guts - skillCost(D, used));
  if (used?.drain && (tackled || ev.outcome.endsWith('_fail'))) {
    const g = Math.min(c.guts, used.drain);
    c.guts -= g;
    dp.guts = Math.min(dp.maxGuts, dp.guts + g);
  }
  if (skill) lines.push(`${c.name} uses ${skill.name.toUpperCase()}!`);
  if (used) lines.push(`${dp.name} uses ${used.name.toUpperCase()}!`);
  if (beaten) lines.push(`${c.name} holds off ${dp.name}'s tackle.`);
  if (waited) lines.push(`${dp.name} cannot get to it.`);

  const carPos = P[m.carrier];
  // where the two of a face-off are when it is over (somebody named from across the pitch, only without a real-time field, stays there)
  const spots = who != null && dist(Q[who], carPos) < 12 ? clashSpots(carPos, Q[who], { still: tackled, look: SKILLS[used?.id]?.anim }) : null;
  const wallAt = cmd === 'wall' ? wallSpots({ x: carPos.x, y: carPos.y }, P[ctx.ti], Q[who]) : null;
  // a tackler who was held off is on the ground behind his man (never a keeper), one who waited in vain needs a moment (`wait`)
  const fall = () => { if (spots) { Object.assign(carPos, spots.car); Object.assign(Q[who], spots.def); } };
  const settleRival = () => {
    if (beaten && who) { Object.assign(Q[who], res.tackle.to); stun(m, other(side), who); }
    if (waited) Object.assign(Q[who], res.short.to);
    if (waited || (beaten && !who)) Q[who].wait = LET_GO;
  };
  let height = skill?.height ?? (isLob(cmd, skill) ? 'high' : 'low');
  const slipPast = (extra) => {
    Object.assign(carPos, pastMan(m, side, ctx.def.who, extra));
    if (!hold && (ctx.def.who || cmd === 'dribble')) stun(m, other(side), ctx.def.who); // a 1-2 is a pass: it does not put a keeper on the ground
    m.f.shield = 0.6;
  };

  // a tackle that was held off is never whistled unless he was dribbling: the referee plays the advantage
  if ((cmd === 'dribble' || tackled) && judge(m, ctx, tackled || ev.outcome.endsWith('_fail'), res, rng)) {
    // play stops: nothing else comes of the duel
  } else if (tackled) {
    lines.push(`${dp.name} tackles ${c.name} before he can ${{ wall: 'play the 1-2', shoot: 'shoot' }[cmd] ?? 'pass'}!`);
    stun(m, side, m.carrier);
    fall();
    turnover(m, side, who, res);
  } else if (cmd === 'dribble') {
    if (ev.outcome === 'dribble_ok') {
      if (attackP(side, carPos.x) >= 75 && m.zone >= 3) { m.clear = 1.25; lines.push(`${c.name} beats ${dp.name}! Wide open!`); }
      else lines.push(`${c.name} dribbles past ${dp.name}!`);
      slipPast(10);
      if (spots) Object.assign(Q[who], spots.beaten);
    } else {
      lines.push(`${dp.name} wins the ball off ${c.name}!`);
      stun(m, side, m.carrier);
      fall();
      turnover(m, side, ctx.def.who, res);
    }
  } else if (cmd === 'wall') {
    res.targetIdx = ctx.ti;
    if (ev.outcome === 'wall_ok') {
      const free = wallFree(m, side, ctx.def.who);
      lines.push(`${c.name} and ${ctx.partner.name} play a 1-2${free ? '' : ` past ${dp.name}`}!`);
      height = wallHeight(m, side, ctx.ti, ctx.def.who, skill);
      if (free) {
        Object.assign(carPos, wallEnd(m, side, ctx.def.who));
        m.f.shield = 0.6;
      } else slipPast(12);
      if (!beaten && !hold) Object.assign(Q[who], wallAt.reach);
      settleRival();
    } else {
      lines.push(`${dp.name} cuts out the 1-2!`);
      stun(m, side, m.carrier);
      Object.assign(carPos, clampPitch({ x: carPos.x + dir * 1.8, y: carPos.y }));
      Object.assign(Q[who], wallAt.at);
      turnover(m, side, ctx.def.who, res);
    }
  } else if (cmd === 'pass' || cmd === 'long') {
    applyPass(m, ctx, ev, res, rng);
    settleRival();
  } else {
    res.shot = true;
    lines.push(ctx.penalty ? `${c.name} takes the penalty...` : `${c.name} shoots!`);
    settleRival();
    applyShot(m, ctx, ev, res, carPos.y, rng);
    if (m.save) return res;
  }
  if (res.goal) placeKickoff(m, other(side));
  else syncZone(m);
  if ((res.outcome === 'pass_ok' || res.outcome === 'wall_ok') && openReception(m, side, height, skill?.serve)) {
    return waitForTouch(m, res);
  }
  return settle(m, side, res);
}
