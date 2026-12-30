// What follows from an outcome, whatever the command was: possession, corners, fouls, Guts of the bystanders, a ball to play in the box.
import { skillOf } from '../../data/skills.js';
import { dist, fromP, other, placeKickoff, syncZone, snapFormation, resetPress } from '../field.js';
import { isAble, rollFoul, book, forfeits } from '../rules.js';
import { placeSetPiece } from '../setpiece.js';
import { CORNER, MARK_R, teamOf } from './numbers.js';
import { countMen } from './team.js';
import { inBox } from './space.js';
import { skillCost } from './options.js';

// where everybody is before an exchange, and who lies on the ground (the animation must not get him up)
export const snap = (m) => ({
  home: m.f.p.home.map((p) => ({ x: p.x, y: p.y, stun: p.stun })),
  away: m.f.p.away.map((p) => ({ x: p.x, y: p.y, stun: p.stun })),
});

export function turnover(m, side, who, res) {
  const L = teamOf(m, side), Wn = teamOf(m, other(side));
  L.chain = 0;
  const heal = Wn.mods.add('stopGuts');
  if (heal) Wn.field[who].guts = Math.min(Wn.field[who].maxGuts, Wn.field[who].guts + heal);
  m.poss = other(side);
  m.carrier = who;
  m.f.p[m.poss][who].stun = 0;
  m.clear = 1;
  m.f.shield = 1;
  res.turnover = true;
}

// The ball goes behind off a defender: maybe a corner.
export function cornerFrom(m, side, how, fromY, res, rng) {
  if (m.noSet || !rng.chance(CORNER[how])) return false;
  res.corner = true;
  res.lines.push('Behind for a CORNER!');
  awardSet(m, side, 'corner', { x: fromP(side, 99), y: fromY });
  return true;
}

// Positions are set after the exchange has been recorded, so the animation can still play out.
export function awardSet(m, side, type, at) {
  m.set = { type, at, side };
}

// A challenge that might be a foul. Returns true if the referee stopped play.
export function judge(m, ctx, won, res, rng) {
  if (m.noFouls) return false;
  const { side, D, dp, def } = ctx;
  const foul = rollFoul(dp, def.who, def.cmd, won, ctx.dSkill, rng);
  if (!foul) return false;
  const victim = m.f.p[side][m.carrier];
  const at = { x: victim.x, y: victim.y };
  const penalty = inBox(side, at);
  const card = book(dp, foul.card);
  countMen(m);
  res.duel = res.outcome;
  res.outcome = 'foul';
  res.foul = { by: def.who, card, penalty, at };
  res.lines.push(`FOUL by ${dp.name}!${penalty ? ' PENALTY!' : ' Free kick.'}`);
  if (card === 'yellow') res.lines.push(`Yellow card for ${dp.name}.`);
  if (card === 'second') res.lines.push(`Second yellow: ${dp.name} is SENT OFF!`);
  if (card === 'red') res.lines.push(`RED CARD! ${dp.name} is sent off!`);
  if (forfeits(D)) {
    m.forfeit = other(side);
    res.lines.push(`${D.name} have too few players left. The match is over.`);
  } else awardSet(m, side, penalty ? 'penalty' : 'freekick', at);
  return true;
}

// After the exchange: line everybody up for a set piece that was awarded.
export function setUp(m) {
  if (!m.set || m.set.marker !== undefined) return;
  const { side, type, at } = m.set;
  const { marker } = placeSetPiece(m, side, type, at);
  m.set.marker = marker;
  m.eng = marker;
}

// Men in the path of the ball who used a skill of their own pay for it.
export function payLane(D, list, lines) {
  for (const { idx, skillId } of list) {
    if (!skillId) continue;
    const p = D.field[idx], s = skillOf(p, skillId);
    p.guts = Math.max(0, p.guts - skillCost(D, s));
    lines.push(`${p.name} uses ${s.name.toUpperCase()}!`);
  }
}

// After a completed pass: does the receiver have to play it in the air / first time?
// `height`: how it arrives, `serve`: what a cross skill adds to the receiver.
// `laid`: it was laid off by somebody who had to play it at once himself.
export function openReception(m, side, height, serve = 1, laid = false) {
  const at = m.f.p[side][m.carrier];
  if (m.noRecv || m.carrier === 0 || !inBox(side, at)) return false;
  let marker = null, best = MARK_R;
  m.f.p[other(side)].forEach((o, j) => {
    const d = dist(o, at);
    if (j && d <= best && isAble(m, other(side), j)) { marker = j; best = d; }
  });
  m.recv = { height, marker, serve, laid };
  return true;
}

// The turn goes on: positions stay as they are until the receiver has played the ball.
export function waitForTouch(m, res) {
  res.reception = m.recv.height;
  m.eng = m.recv.marker;
  m.open = false;
  return res;
}

export function settle(m, side, res) {
  if (res.goal) placeKickoff(m, other(side));
  else if (!m.set) syncZone(m);
  m.eng = null;
  m.open = false;
  resetPress(m);
  if (!m.set && !m.live) snapFormation(m);
  return res;
}
