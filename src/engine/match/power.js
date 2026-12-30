// How strong each side of a duel is.
import { eff, coef, worthOf } from '../../data/stats.js';
import { groundF } from '../arena.js';
import { IDEAL, SHOT_CMDS, TACKLE, SCALE, KEEPER_DUEL, gutsF, saveStat } from './numbers.js';
import { skillForce } from './habits.js';

const MODKEY = {
  dribble: 'dribble', pass: 'pass', long: 'pass', wall: 'pass', shoot: 'shoot',
  header: 'shoot', volley: 'shoot', first: 'shoot', dummy: 'dribble', trap: 'dribble', lay: 'pass',
};

// team-wide power factor: coach buff, Hot Streak, Twelfth Man, more men than they have
export const teamF = (T) => T.buff.mul * T.edge * (T.men ?? 1) * (T.hot > 0 ? 1.2 : 1);

// `target`: the partner of a 1-2.
export function attackPower(A, c, cmd, skill, target, rng) {
  let base;
  if (cmd === 'dribble' || cmd === 'dummy' || cmd === 'trap') base = eff(c, 'dri') * SCALE.dribble;
  else if (cmd === 'header') base = 0.75 * eff(c, 'sho') + 0.35 * eff(c, 'blk');
  else if (cmd === 'pass' || cmd === 'long' || cmd === 'lay') base = eff(c, 'pas') * SCALE[cmd];
  else if (cmd === 'wall') base = ((eff(c, 'pas') + eff(target ?? c, 'pas')) / 2) * SCALE.wall;
  else base = eff(c, 'sho');
  if (cmd === 'trap') base *= 1.3; // the safe choice
  let p = base * groundF(A, cmd, !!skill?.lob) * A.mods.mul(MODKEY[cmd]) * gutsF(c) * rng.range(0.8, 1.2) * teamF(A);
  if (cmd === 'dribble' || cmd === 'dummy' || SHOT_CMDS.includes(cmd)) p *= 1 + A.mods.add('passChain') * Math.min(5, A.chain);
  if (skill) p *= skillForce(A, skill);
  return p;
}

// What the man on the ball has against a tackle while he is busy with `cmd`: the stat of that command, never Dribble. A pass: Pass and
// Technique. A shot: Shot, and Technique instead of Power (he has to get it away, not hit it hard). A 1-2: the passing of both men.
const holdStat = (c, cmd, partner) => (cmd === 'shoot' ? worthOf(c.stats.sho ?? 0) * coef(c.stats.tec) : cmd === 'wall' ? (eff(c, 'pas') + eff(partner ?? c, 'pas')) / 2 : eff(c, 'pas'));
export function holdPower(A, c, cmd, skill, partner, rng) {
  return holdStat(c, cmd, partner) * SCALE.def * TACKLE.hold[cmd] * A.mods.mul(MODKEY[cmd]) * gutsF(c) * rng.range(0.8, 1.2) * teamF(A)
    * (skill ? 1 + (skillForce(A, skill) - 1) * TACKLE.skill : 1);
}

// Which stat a counter uses; bodies in the way of a ball read it (passes) or block it (shots).
export const DEF_STAT = { tackle: 'tac', press: 'tac', block: 'blk', air: 'blk', intercept: 'int' };
export const defBase = (p, stat) => eff(p, stat) * SCALE.def;
export const isGk = (p) => p?.stats.cat > 0;
export const gkBase = (D, p) => eff(p, saveStat(p)) * SCALE.def * KEEPER_DUEL.power * D.mods.mul('gk') / D.mods.mul('def'); // the callers multiply by `def`

// whoever closes a shooter down still has to get his body in the way: Block, and no tackling skill (a TACKLE goes for him before he shoots)
export const defStat = (vsCmd, defCmd) => (SHOT_CMDS.includes(vsCmd) && defCmd !== 'tackle' ? 'blk' : DEF_STAT[defCmd === 'auto' ? IDEAL[vsCmd] : defCmd] ?? 'tac');

export function defensePower(D, p, vsCmd, defCmd, dSkill, rng) {
  let v = (isGk(p) ? gkBase(D, p) : defBase(p, defStat(vsCmd, defCmd))) * D.mods.mul('def') * gutsF(p) * rng.range(0.8, 1.2) * teamF(D);
  const ideal = IDEAL[vsCmd] === defCmd;
  v *= ideal ? 1.2 : defCmd === 'auto' ? 1 : D.boss === 'phantom' ? 1.1 : 0.9;
  if (dSkill) v *= dSkill.mult * D.mods.mul('skillPower');
  if (D.boss === 'dribbleWall' && vsCmd === 'dribble') v *= 1.35;
  return v;
}
