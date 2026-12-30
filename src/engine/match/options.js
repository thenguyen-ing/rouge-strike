// What a player may do now: skills he can use and pay, commands of a reception or set piece, counters, what a tell gives away.
import { RECV_SKILLS, skillsOf } from '../../data/skills.js';
import { eff } from '../../data/stats.js';
import { dist, other } from '../field.js';
import { isStunned } from '../rules.js';
import { SET_ATK, SET_DEF } from '../setpiece.js';
import { RECEPTION, RECEPTION_DEF, ATTACK_TYPES, teamOf, clamp } from './numbers.js';
import { wallPartner } from './space.js';

// The reception commands open to the carrier: a dummy needs somebody to fool, and a ball is laid off only once.
export const receptionCmds = (m) => (m.recv ? RECEPTION[m.recv.height].filter((c) => (c !== 'dummy' || m.recv.marker != null) && (c !== 'lay' || !m.recv.laid)) : []);

export function skillCost(team, skill) {
  if (team.mods.flag('freeSkill') && !team.freeSkillUsed && [...ATTACK_TYPES, ...RECV_SKILLS].includes(skill.type)) return 0;
  return Math.round(skill.cost * team.mods.mul('skillCost'));
}

// From where a shot is allowed at all, and what midfield costs; how far and from which angle is `viewOf`.
export function shotZoneMult(zone, skill) {
  if (zone >= 2) return 1;
  return zone === 1 && skill?.zoneMin !== undefined && skill.zoneMin <= 1 ? 0.55 : 0;
}

export const canShoot = (m) => shotZoneMult(m.zone, null) > 0;

export const cmdOfSkill = (s) => s.cmd ?? s.cmds?.[0] ?? s.type; // shoot, pass and dribble are commands themselves
export const isLob = (cmd, skill) => !!skill?.lob || cmd === 'long';

// Can this skill be used with reception command `cmd`? Shot skills go with a volley or a first-time shot.
export const recvFits = (skill, cmd, height) => (skill.cmds ? skill.type === height && skill.cmds.includes(cmd) : skill.type === 'shoot' && (cmd === 'volley' || cmd === 'first'));

// The skills the receiver of a ball in the box can use: { cmd, skill, cost, ok, why }, one entry per command.
export function recvSkills(m, side) {
  const T = teamOf(m, side), c = T.field[m.carrier], cmds = receptionCmds(m);
  return skillsOf(c).flatMap((skill) => cmds.filter((cmd) => recvFits(skill, cmd, m.recv.height)).map((cmd) => {
    const cost = skillCost(T, skill), ok = c.guts >= cost;
    return { cmd, skill, cost, ok, why: ok ? '' : 'NO GUTS' };
  }));
}

export function usableSkills(m, side) {
  const T = teamOf(m, side);
  const c = T.field[m.carrier];
  return skillsOf(c)
    .filter((s) => ATTACK_TYPES.includes(s.type))
    .map((skill) => {
      const cost = skillCost(T, skill);
      const zoneOk = skill.type !== 'shoot' || shotZoneMult(m.zone, skill) > 0;
      const partnerOk = cmdOfSkill(skill) !== 'wall' || !!wallPartner(m, side);
      return {
        skill, cost, ok: c.guts >= cost && zoneOk && partnerOk,
        why: !zoneOk ? 'TOO FAR' : !partnerOk ? 'NO PARTNER' : c.guts < cost ? 'NO GUTS' : '',
      };
    });
}

// How likely the AI keeper is to come out for the ball in the box: closer balls, unmarked receivers and good fists.
export function rushOdds(m) {
  if (!m.recv || isStunned(m, other(m.poss), 0)) return 0;
  const D = teamOf(m, other(m.poss)), gk = D.field[0], fists = eff(gk, 'pun') / Math.max(1, eff(gk, 'cat'));
  const d = dist(m.f.p[other(m.poss)][0], m.f.p[m.poss][m.carrier]);
  return clamp(0.4 + 0.6 * (fists - 1) - 0.07 * (d - 7) + (m.recv.marker == null ? 0.12 : 0) + (D.boss === 'gkWall' ? -0.1 : 0), 0.05, 0.75);
}

export function getTell(m) {
  if (!m.pending) return null;
  const T = m.home;
  const acc = tellAccuracy(m);
  return { cmd: m.pending.roll < acc ? m.pending.atk.cmd : m.pending.fake, sure: acc >= 1, acc };
}

export function tellAccuracy(m) {
  const T = m.home;
  return T.mods.flag('revealTell') || T.mind > 0 ? 1 : clamp(0.45 + T.mods.add('tell') + (T.env?.tell ?? 0), 0, 1);
}
// The answers the other side has to what the man on the ball does now.
export const countersFor = (m) => (m.recv ? RECEPTION_DEF : m.set ? SET_DEF[m.set.type] : m.open ? ['auto'] : ['tackle', 'intercept', 'block']);

export const setCmds = (m) => (m.set ? SET_ATK[m.set.type].filter((c) => c !== 'shoot' || canShoot(m)) : []);

// Defenders and keepers use their skills by themselves: the strongest of this type that they have the Guts for.
export const autoSkill = (T, p, type) => skillsOf(p).filter((s) => s.type === type && p.guts >= skillCost(T, s)).sort((a, b) => b.mult - a.mult)[0] ?? null;

// ---- "do nothing" ----
// A defender may stay out of a face-off (never the keeper): no Guts, no stun, no foul. Whoever dribbles just runs on; a pass or a
// shot is up to the others.
export const canHold = (m) => m.poss === 'away' && !m.open && !m.set && !m.save && (m.recv ? m.recv.marker != null : m.eng > 0);
