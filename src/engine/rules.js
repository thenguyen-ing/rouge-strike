// Discipline and availability: fouls, cards, sent-off and stunned players. Pure logic, no other engine
// imports, so both the field layer and the exchange rules can use it.
import { AGGRESSION, FOUL } from '../data/discipline.js';
import { hashSeed } from '../rng.js';

export const STUN = 3; // seconds a player who lost a duel can neither move nor take part
export const OFF_SPOT = -500; // where sent-off players are parked: out of reach of everything

export const aggOf = (p) => p.agg ?? AGGRESSION[p.id] ?? 0.7 + (hashSeed(String(p.name)) % 8) / 10;

const teamOf = (m, side) => (side === 'home' ? m.home : m.away);
export const isOff = (m, side, i) => !!teamOf(m, side).field[i]?.off;
export const isStunned = (m, side, i) => (m.f.p[side][i]?.stun ?? 0) > 0;
export const isAble = (m, side, i) => !isOff(m, side, i) && !isStunned(m, side, i);
export const offCount = (T) => T.field.filter((p) => p.off).length;
// more than half of the team sent off: the match is lost on the spot
export const forfeits = (T) => offCount(T) * 2 > T.field.length;

// First outfield player still on the pitch, trying the preferred slots first.
export function outfield(m, side, ...prefer) {
  return [...prefer, ...teamOf(m, side).field.keys()].find((i) => i > 0 && !isOff(m, side, i)) ?? 0;
}

export const STUN_LANE = 2.2; // ... and one who threw himself at a pass and missed it: he is up again a little sooner

export function stun(m, side, i, t = STUN) {
  if (i == null || isOff(m, side, i)) return;
  Object.assign(m.f.p[side][i], { stun: Math.max(m.f.p[side][i].stun ?? 0, t), vx: 0, vy: 0 });
}

export function parkSentOff(m) {
  for (const side of ['home', 'away']) m.f.p[side].forEach((pl, i) => {
    if (!isOff(m, side, i)) return;
    pl.x = pl.y = OFF_SPOT;
    pl.vx = pl.vy = 0;
  });
}

export const CAN_FOUL = ['tackle', 'press', 'air'];

// Chance that this challenge is a foul, given whether the challenger won the duel.
export function foulChance(p, won, slide = false) {
  return Math.min(0.6, (won ? FOUL.clean : FOUL.beaten) * aggOf(p) * (slide ? FOUL.slide.foul : 1));
}

// Returns null (fair challenge) or { card: null | 'yellow' | 'red' }. Keepers are never penalised.
export function rollFoul(p, idx, defCmd, won, dSkill, rng) {
  if (idx === 0 || !CAN_FOUL.includes(defCmd)) return null;
  const slide = dSkill?.id === 'slide_tackle';
  if (!rng.chance(foulChance(p, won, slide))) return null;
  const k = aggOf(p) * (slide ? FOUL.slide.card : 1);
  const x = rng.next();
  if (x < FOUL.red * k) return { card: 'red' };
  return { card: x < (FOUL.red + FOUL.yellow) * k ? 'yellow' : null };
}

// Books the player. Returns what was shown: null, 'yellow', 'red' or 'second' (two yellows).
export function book(p, card) {
  if (card === 'yellow') {
    p.yellow = (p.yellow || 0) + 1;
    if (p.yellow < 2) return 'yellow';
    p.off = true;
    return 'second';
  }
  if (card === 'red') { p.off = true; return 'red'; }
  return null;
}
