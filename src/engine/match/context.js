// makeCtx: everything one exchange depends on, gathered once. evaluate.js turns it into an outcome.
import { skillOf } from '../../data/skills.js';
import { boxF } from '../../data/stats.js';
import { dist, other, nearestDefender } from '../field.js';
import { isOff, isAble, isStunned } from '../rules.js';
import { SET_ATK, SET_DEF } from '../setpiece.js';
import { RECEPTION_DEF, SHOT_CMDS, teamOf } from './numbers.js';
import { passTargets, wallPartner, wallFree, wallRival, passOptions, defaultAim, viewOf, shotLane } from './space.js';
import { receptionCmds, skillCost, shotZoneMult, cmdOfSkill, recvFits, setCmds, autoSkill } from './options.js';
import { expects } from './habits.js';

// Where a pass is meant to go, and for whom: { aim, intended, ti }.
function passPlan(m, side, atk, cmd) {
  let ti = atk.target ?? null, aim, intended = null, bd = 1e9;
  if (atk.aim) aim = { x: atk.aim.x, y: atk.aim.y };
  else {
    if (ti == null || ti === m.carrier || ti <= 0 || !teamOf(m, side).field[ti]) {
      ti = cmd === 'lay' ? passOptions(m, side, cmd).reduce((a, b) => (b.w > a.w ? b : a)).i : passTargets(m, side)[0].i;
    }
    aim = defaultAim(m, side, ti, cmd);
  }
  // intended receiver = teammate closest to the aim point
  m.f.p[side].forEach((pl, i) => {
    if (i === m.carrier || isOff(m, side, i)) return;
    const d = dist(pl, aim);
    if (d < bd) { bd = d; intended = { idx: i, pl: teamOf(m, side).field[i] }; }
  });
  return { aim, intended, ti: intended.idx };
}

// Everything needed to evaluate (or preview) one exchange, without mutating anything.
export function makeCtx(m, side, atk, def) {
  if (m.recv) return makeReceptionCtx(m, side, atk, def);
  if (m.set?.type === 'penalty') return makePenaltyCtx(m, side, atk, def);
  const A = teamOf(m, side);
  const D = teamOf(m, other(side));
  const P = m.f.p[side];
  const from = P[m.carrier];
  const c = A.field[m.carrier];
  let cmd = atk.cmd;
  if (c.pos === 'GK' && cmd !== 'pass' && cmd !== 'long') cmd = 'pass';
  if (m.set && !setCmds(m).includes(cmd)) cmd = 'long';
  let skill = atk.skillId ? skillOf(c, atk.skillId) : null;
  if (skill && cmdOfSkill(skill) !== cmd) skill = null;
  if (skill && (c.guts < skillCost(A, skill) || (cmd === 'shoot' && shotZoneMult(m.zone, skill) === 0))) skill = null;
  let ti = atk.target ?? null;
  let partner = null;
  if (cmd === 'wall') {
    if (ti == null || ti === m.carrier || ti <= 0 || !A.field[ti]) ti = wallPartner(m, side);
    if (ti == null) { cmd = 'dribble'; skill = null; } else partner = A.field[ti];
  }
  let aim = null;
  let intended = null;
  if (cmd === 'pass' || cmd === 'long') ({ aim, intended, ti } = passPlan(m, side, atk, cmd));
  let who = def.who ?? m.set?.marker ?? m.eng ?? nearestDefender(m, other(side), from);
  if (def.cmd === 'auto' && cmd === 'dribble') def = { cmd: 'tackle', who: m.eng ?? undefined }; // a dribble is always past somebody
  const auto = def.cmd === 'auto';
  if (cmd === 'wall' && (side === 'home' || auto) && (auto || wallFree(m, side, who))) who = wallRival(m, side) ?? who;
  else if (auto) who = null; // nobody in particular: everybody in the path of the ball
  const dp = who == null ? null : D.field[who];
  // a face-off: he is close enough to go for the man or after the ball, whatever line it takes
  const faced = !auto && !!dp && !m.set && isAble(m, other(side), who) && !wallFree(m, side, who);
  const dSkill = dp && !(cmd === 'shoot' && def.cmd === 'intercept') ? autoSkill(D, dp, auto ? 'intercept' : def.cmd) : null; // reading a pass is no help against a shot
  const gk = D.field[0];
  const gkSkill = autoSkill(D, gk, 'save');
  return {
    m, side, A, D, c, cmd, skill, from, aim, intended, partner, ti, def: { cmd: def.cmd, who }, dp, dSkill, gk, gkSkill,
    faced, tackle: faced && def.cmd === 'tackle' && cmd !== 'dribble' && !(who === 0 && cmd === 'shoot'), // (a keeper at the feet of a shooter: keeperDuel)
    // whoever waited for a pass is one more body in the lane, if he stands in it
    clear: m.clear, lane: cmd === 'shoot' ? shotLane(m, side, def.cmd === 'intercept' && !m.set ? null : who) : null, view: cmd === 'shoot' ? viewOf(side, from, skill, A) : null,
    ready: side === 'home' && cmd === 'shoot' && expects(m) === 'block', // the keeper saw it coming
    down: isStunned(m, other(side), 0), face: who === 0 && !m.set, // the keeper is on the ground / is the man in the face-off
  };
}

function makeReceptionCtx(m, side, atk, def) {
  const A = teamOf(m, side), D = teamOf(m, other(side));
  const c = A.field[m.carrier];
  const cmds = receptionCmds(m);
  const cmd = cmds.includes(atk.cmd) ? atk.cmd : 'trap';
  let skill = atk.skillId ? skillOf(c, atk.skillId) : null;
  if (skill && (!recvFits(skill, cmd, m.recv.height) || c.guts < skillCost(A, skill))) skill = null;
  const who = m.recv.marker;
  const dp = who != null ? D.field[who] : null;
  const defCmd = RECEPTION_DEF.includes(def.cmd) || (def.cmd === 'hold' && who != null) ? def.cmd : 'press';
  const type = { block: 'block', press: 'tackle', air: 'air' }[defCmd], rush = def.gk === 'rush' && !isStunned(m, other(side), 0);
  const dSkill = !dp || (type === 'tackle' && SHOT_CMDS.includes(cmd)) ? null : autoSkill(D, dp, type);
  const gk = D.field[0];
  const gkSkill = autoSkill(D, gk, rush ? 'rush' : 'save');
  return {
    m, side, A, D, c, cmd, skill, reception: m.recv.height, rush, rushD: dist(m.f.p[other(side)][0], m.f.p[side][m.carrier]),
    // special in the box, and the cross that found him
    boost: boxF(c, m.recv.height) * (m.recv.serve ?? 1), def: { cmd: defCmd, who }, dp, dSkill, gk, gkSkill, down: isStunned(m, other(side), 0),
    ti: null, partner: null, from: m.f.p[side][m.carrier], ...(cmd === 'lay' ? passPlan(m, side, atk, cmd) : {}),
    clear: m.clear, lane: SHOT_CMDS.includes(cmd) ? shotLane(m, side, who) : null, view: SHOT_CMDS.includes(cmd) ? viewOf(side, m.f.p[side][m.carrier], skill, A) : null,
  };
}

function makePenaltyCtx(m, side, atk, def) {
  const A = teamOf(m, side), D = teamOf(m, other(side));
  const gk = D.field[0];
  const gkSkill = autoSkill(D, gk, 'save');
  return {
    m, side, A, D, c: A.field[m.carrier], cmd: SET_ATK.penalty.includes(atk.cmd) ? atk.cmd : 'pk_mid', penalty: true,
    skill: null, def: { cmd: SET_DEF.penalty.includes(def.cmd) ? def.cmd : 'dive_mid', who: 0 }, dp: gk, dSkill: null,
    gk, gkSkill, ti: null, partner: null, clear: 1,
  };
}
