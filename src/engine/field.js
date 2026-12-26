// Field layer: real positions for all players (5 to 8 a side) + ball, and real-time movement. Pure logic, no DOM.
//
// Pitch units: x 0..100 (home attacks toward x=100), y 0..32. "p" is attack progress for a side
// (0 = own goal line, 100 = the goal it attacks). Zones are derived from p: 0-25, 25-50, 50-75, 75-100.
// The turn-based exchange rules live in match.js; this file only moves bodies and detects contact.

import { eff } from '../data/stats.js';
import { stepArena } from './arena.js';
import { slotsOf, ROLES, tendencyOf } from '../data/tactics.js';
import { isOff, isAble, outfield, parkSentOff, OFF_SPOT } from './rules.js';

export const FW = 100;
export const FH = 32;
export const GOAL_Y0 = 12;
export const GOAL_Y1 = 20;
export const BOX_P = 84;
export const BOX_Y0 = 5;
export const BOX_Y1 = 27;
export const CONTACT_R = 5;
export const SHOOT_P = 80; // from here an AI carrier does not wait any longer

export const other = (s) => (s === 'home' ? 'away' : 'home');
export const attackP = (side, x) => (side === 'home' ? x : FW - x);
export const fromP = (side, p) => (side === 'home' ? p : FW - p);
export const zoneOf = (p) => (p >= 75 ? 3 : p >= 50 ? 2 : p >= 25 ? 1 : 0);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const clampPitch = (pt) => ({ x: clamp(pt.x, 0.5, FW - 0.5), y: clamp(pt.y, 0.5, FH - 0.5) });

export function distToSegment(pt, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : clamp(((pt.x - a.x) * dx + (pt.y - a.y) * dy) / l2, 0, 1);
  return { d: Math.hypot(pt.x - (a.x + dx * t), pt.y - (a.y + dy * t)), t };
}

// running speed in units/second
export function speedOf(pl, carrying = false) {
  const tired = pl.guts <= 0 ? 0.8 : 1;
  return (9 + pl.stats.spd * 0.9) * (carrying ? 0.9 : 1) * tired;
}

const mkPl = (x, y) => ({ x, y, vx: 0, vy: 0, stun: 0, face: 1 });

const teamOf = (m, side) => (side === 'home' ? m.home : m.away);
const slots = (m, side) => slotsOf(teamOf(m, side).formation);

// Where a player belongs right now: his formation slot, moved by the ball, his role and his tendency.
export function formationSpot(m, side, i) {
  const { ball } = m.f;
  if (i === 0) return { x: fromP(side, 3), y: clamp(16 + (ball.y - 16) * 0.3, 11, 21) };
  const has = m.poss === side;
  const slot = slots(m, side)[i];
  const role = ROLES[slot.role];
  const ten = tendencyOf(teamOf(m, side).field[i]);
  const shift = (attackP(side, ball.x) - 50) * (has ? role.followAtk : role.followDef)
    + (has ? role.push + ten.atk : role.drop + ten.def);
  const p = clamp(slot.p + shift, 10, Math.min(92, role.max + Math.max(0, ten.atk)));
  return { x: fromP(side, p), y: clamp(slot.y + (ball.y - 16) * 0.25, 3, FH - 3) };
}

const mix = (a, b, k) => a + (b - a) * k;

// Real-time refinement of formationSpot: strikers look for space, midfielders offer support or close
// passing lanes, defenders stay goal-side of the nearest attacker.
export function roleSpot(m, side, i) {
  const spot = formationSpot(m, side, i);
  if (i === 0) return spot;
  const F = m.f, has = m.poss === side;
  const role = slots(m, side)[i].role;
  const ten = tendencyOf(teamOf(m, side).field[i]);
  const car = F.p[m.poss][m.carrier];
  const bp = attackP(side, F.ball.x);
  let p = attackP(side, spot.x), y = spot.y;
  const foes = F.p[other(side)];
  if (has) {
    if (role === 'FW') {
      if (bp > 35 && ten.id !== 'defend') p = clamp(Math.max(p, bp + 8), p, 92);
      let near = null;
      foes.forEach((q, j) => { if (j) { const d = dist(q, { x: fromP(side, p), y }); if (d < 7 && (!near || d < near.d)) near = { q, d }; } });
      if (near) y += (y >= near.q.y ? 1 : -1) * (7 - near.d) * 0.6;
    } else if (role === 'MF') {
      if (ten.id !== 'defend') p += clamp(bp + 2 - p, -8, 10) * 0.4; // stay close enough for a pass
      if (Math.abs(y - car.y) < 5) y += (y >= car.y ? 1 : -1) * 3;
    }
  } else if (role === 'DF') {
    let mark = null;
    foes.forEach((q, j) => {
      if (!j || (m.poss !== side && j === m.carrier)) return;
      const qp = attackP(side, q.x);
      const d = Math.hypot(qp - p, q.y - y);
      if (qp < 58 && d < 20 && (!mark || d < mark.d)) mark = { p: qp, y: q.y, d };
    });
    if (mark) { p = mix(p, Math.max(8, mark.p - 3), 0.5); y = mix(y, mark.y, 0.6); }
  } else if (role === 'MF' && ten.id !== 'attack') {
    let near = null;
    foes.forEach((q, j) => {
      if (!j || j === m.carrier) return;
      const d = dist(q, { x: fromP(side, p), y });
      if (d < 22 && (!near || d < near.d)) near = { q, d };
    });
    if (near) { // stand in the lane between the carrier and his nearest option
      p = mix(p, attackP(side, mix(car.x, near.q.x, 0.6)), 0.35);
      y = mix(y, mix(car.y, near.q.y, 0.6), 0.45);
    }
  }
  return clampPitch({ x: fromP(side, clamp(p, 8, 93)), y: clamp(y, 2.5, FH - 2.5) });
}

// How much a player wants to leave his spot and challenge the carrier (distance scaled by role, tendency
// and where the ball is). Defenders guard their own half, midfielders the middle, strikers press high.
export function pressCost(m, side, i, d) {
  const q = attackP(side, m.f.ball.x); // 0 = our goal line
  const role = slots(m, side)[i].role;
  const k = role === 'DF' ? (q < 50 ? 0.7 : 1.5) : role === 'MF' ? (q > 22 && q < 78 ? 0.8 : 1.05) : q > 55 ? 0.75 : q > 35 ? 1.3 : 1.9;
  return d * k * tendencyOf(teamOf(m, side).field[i]).press;
}

export function initField(m, kickoffSide = 'home') {
  const mk = (T) => T.field.map(() => mkPl(0, 0));
  m.f = {
    p: { home: mk(m.home), away: mk(m.away) },
    ball: { x: 50, y: 16 },
    t: 0, idle: 0, shield: 0, ctrl: 1, aiT: 2.2, aiCool: 1.5, since: 99, lastPoss: kickoffSide,
  };
  placeKickoff(m, kickoffSide);
}

// the first midfielder (or striker, without a midfield) takes the kick-off
export const kickoffIdx = (m, side) => {
  const sl = slots(m, side);
  const first = (role) => sl.findIndex((s, i) => s.role === role && !isOff(m, side, i));
  const mf = first('MF');
  return mf > 0 ? mf : outfield(m, side, first('FW'));
};

export function placeKickoff(m, side) {
  m.poss = side;
  m.carrier = kickoffIdx(m, side);
  m.clear = 1;
  const F = m.f;
  for (const s of ['home', 'away']) {
    F.p[s].forEach((pl, i) => {
      const { p, y } = slots(m, s)[i];
      pl.x = fromP(s, Math.min(p, s === side ? 46 : 34));
      pl.y = y;
      pl.vx = pl.vy = 0;
      pl.stun = 0;
    });
  }
  const c = F.p[side][m.carrier];
  c.x = 50;
  c.y = 16;
  F.ball.x = 50;
  F.ball.y = 16;
  F.shield = 0.8;
  F.aiCool = 2;
  F.since = 99;
  F.lastPoss = side;
  parkSentOff(m);
  syncZone(m);
}

export function carrierPos(m) {
  return m.f.p[m.poss][m.carrier];
}

export function syncZone(m) {
  const c = carrierPos(m);
  m.zone = zoneOf(attackP(m.poss, c.x));
  m.f.ball.x = c.x;
  m.f.ball.y = c.y;
}

// Places the carrier in the middle of a zone (used by tests and quick set-ups).
export function setZone(m, zone) {
  const c = carrierPos(m);
  c.x = fromP(m.poss, zone * 25 + 12);
  c.y = 16;
  syncZone(m);
  snapFormation(m);
}

// Teleport everyone except the carrier to their formation spot (headless matches).
export function snapFormation(m) {
  for (const s of ['home', 'away']) {
    m.f.p[s].forEach((pl, i) => {
      if (s === m.poss && i === m.carrier) return;
      const t = formationSpot(m, s, i);
      pl.x = t.x;
      pl.y = t.y;
    });
  }
  parkSentOff(m);
}

function approach(pl, tx, ty, speed, dt, arrive = 0.6) {
  const dx = tx - pl.x, dy = ty - pl.y;
  const d = Math.hypot(dx, dy);
  if (d < arrive) { pl.vx = pl.vy = 0; return; }
  const k = Math.min(speed * dt, d) / d;
  pl.vx = (dx * k) / dt;
  pl.vy = (dy * k) / dt;
  pl.x += dx * k;
  pl.y += dy * k;
  if (Math.abs(dx) > 0.05) pl.face = dx > 0 ? 1 : -1;
}

function moveDir(pl, dx, dy, speed, dt) {
  const l = Math.hypot(dx, dy);
  if (l < 0.01) { pl.vx = pl.vy = 0; return; }
  pl.vx = (dx / l) * speed;
  pl.vy = (dy / l) * speed;
  pl.x += pl.vx * dt;
  pl.y += pl.vy * dt;
  if (Math.abs(dx) > 0.01) pl.face = dx > 0 ? 1 : -1;
}

// On ice he keeps most of the speed he had: the new direction only comes slowly.
function skid(pl, old, dt) {
  const k = Math.min(1, dt * 3.2);
  pl.vx = old.x + (pl.vx - old.x) * k;
  pl.vy = old.y + (pl.vy - old.y) * k;
  if (Math.hypot(pl.vx, pl.vy) < 0.3) pl.vx = pl.vy = 0;
  pl.x = old.px + pl.vx * dt;
  pl.y = old.py + pl.vy * dt;
}

export function contactChance(m, atkSide, carrierIdx, defSide, defIdx) {
  const A = atkSide === 'home' ? m.home : m.away;
  const D = defSide === 'home' ? m.home : m.away;
  const c = A.field[carrierIdx];
  const d = D.field[defIdx];
  return clamp(0.55 + 0.025 * (eff(d, 'tac') - eff(c, 'dri')), 0.3, 0.85);
}

export function nearestOpponent(m, side, pt, { skipGk = false } = {}) {
  const Q = m.f.p[other(side)];
  let best = null;
  Q.forEach((pl, j) => {
    if (skipGk && j === 0) return;
    const d = dist(pl, pt);
    if (!best || d < best.d) best = { idx: j, d };
  });
  return best;
}

// Advance the real-time field by dt. `input` = { dx, dy } (arrow keys) or { goto: {x,y} }.
// Returns events: { type: 'contact', def, chance } | { type: 'slip', def, chance } | { type: 'think', must } | { type: 'clock' }
export function stepField(m, dt, input, rng) {
  const ev = [];
  if (m.phase !== 'play') return ev;
  const F = m.f;
  F.t += dt;
  F.idle += dt;
  F.since += dt;
  if (F.lastPoss !== m.poss) { F.lastPoss = m.poss; F.since = 0; }
  if (m.arena) ev.push(...stepArena(m, dt, rng));
  F.shield = Math.max(0, F.shield - dt);
  F.aiCool = Math.max(0, F.aiCool - dt);
  for (const s of ['home', 'away']) for (const pl of F.p[s]) pl.stun = Math.max(0, pl.stun - dt);

  const poss = m.poss, opp = other(poss);
  const car = F.p[poss][m.carrier];
  const carT = (poss === 'home' ? m.home : m.away).field[m.carrier];

  // --- who the user controls
  if (poss === 'home') F.ctrl = m.carrier;
  else {
    let best = -1, bd = 1e9;
    F.p.home.forEach((pl, i) => {
      if (i === 0 || !isAble(m, 'home', i)) return;
      const d = dist(pl, car);
      if (d < bd) { bd = d; best = i; }
    });
    const cur = F.p.home[F.ctrl];
    if (best > 0 && (!cur || F.ctrl === 0 || !isAble(m, 'home', F.ctrl) || dist(cur, car) > bd + 6)) F.ctrl = best;
  }

  // --- chasers: the two players who most want to press; 'press' players join in when they are close
  const defs = F.p[opp].map((pl, i) => ({ pl, i, d: dist(pl, car) })).filter((o) => o.i !== 0 && isAble(m, opp, o.i)).sort((a, b) => a.d - b.d);
  const keen = defs.map((o) => ({ i: o.i, d: o.d, c: pressCost(m, opp, o.i, o.d) })).sort((a, b) => a.c - b.c);
  const chase = new Set(keen.slice(0, 2).map((o) => o.i));
  const D = teamOf(m, opp);
  for (const o of keen) if (D.field[o.i].tendency === 'press' && o.d < 26) chase.add(o.i);
  let held = false; // the AI carrier has run as far as he goes
  const gkChase = attackP(poss, car.x) > BOX_P - 4 && car.y > BOX_Y0 && car.y < BOX_Y1;

  for (const s of ['home', 'away']) {
    const T = s === 'home' ? m.home : m.away;
    F.p[s].forEach((pl, i) => {
      const sp = speedOf(T.field[i], s === poss && i === m.carrier) * (T.env?.speed ?? 1);
      if (pl.stun > 0 || isOff(m, s, i)) { pl.vx = pl.vy = 0; return; }
      const user = s === 'home' && i === F.ctrl;
      if (user) {
        const v0 = T.env?.slide && !m.recv ? { x: pl.vx, y: pl.vy, px: pl.x, py: pl.y } : null;
        if (input?.dx || input?.dy) { F.goto = null; moveDir(pl, input.dx, input.dy, sp, dt); }
        else if (F.goto) {
          const g = F.goto;
          approach(pl, g.x, g.y, sp, dt, 1.2);
          if (Math.hypot(g.x - pl.x, g.y - pl.y) < 1.2) F.goto = null;
        } else { pl.vx = pl.vy = 0; }
        if (v0) skid(pl, v0, dt);
        return;
      }
      if (s === poss && i === m.carrier) {
        // AI carrier: run at goal, swerve around nearby defenders
        const gp = fromP(s, 98);
        let ty = 16 + (pl.y - 16) * 0.5;
        let push = 0;
        for (const o of defs) {
          const ahead = (o.pl.x - pl.x) * (s === 'home' ? 1 : -1);
          if (ahead > -2 && ahead < 16 && Math.abs(o.pl.y - pl.y) < 7) push += (pl.y >= o.pl.y ? 1 : -1) * (1 - ahead / 16);
        }
        ty = clamp(pl.y + push * 14 + (ty - pl.y) * 0.3, 3, FH - 3);
        const pNow = attackP(s, pl.x);
        // defenders (and anyone told to defend) do not carry it all the way: they hold and look for a pass
        const role = slots(m, s)[i].role, ten = T.field[i].tendency;
        const stop = i === 0 ? 14 : ten === 'defend' ? 58 : role === 'DF' && ten !== 'attack' && ten !== 'counter' ? 64 : 88;
        if (pNow >= stop) { held = true; pl.vx = pl.vy = 0; return; }
        approach(pl, gp, ty, sp * 0.82, dt, 0.5);
        return;
      }
      if (s === poss) {
        const t = roleSpot(m, s, i);
        const ten = T.field[i].tendency;
        const burst = F.since < 4 && (ten === 'counter' || ten === 'attack' || (slots(m, s)[i].role === 'FW' && ten !== 'defend'));
        approach(pl, t.x, t.y, sp * (burst ? 1.05 : 0.88), dt, 1);
        return;
      }
      // defending side
      const aiChase = (chase.has(i) && !(s === 'home' && i === F.ctrl)) || (i === 0 && gkChase && dist(pl, car) < 14);
      if (aiChase) {
        const lead = 0.25;
        approach(pl, car.x + (car.vx || 0) * lead, car.y + (car.vy || 0) * lead, sp * 0.9, dt, 0.3);
      } else {
        const t = roleSpot(m, s, i);
        const back = F.since < 4 && (T.field[i].tendency === 'counter' || T.field[i].tendency === 'defend');
        approach(pl, t.x, t.y, sp * (back ? 1.05 : 0.9), dt, 1);
      }
    });
  }
  for (const s of ['home', 'away']) for (const pl of F.p[s]) {
    if (pl.x === OFF_SPOT) continue;
    pl.x = clamp(pl.x, 0.5, FW - 0.5);
    pl.y = clamp(pl.y, 0.5, FH - 0.5);
  }
  // goalkeepers carrying the ball stay in their box
  if (m.carrier === 0) {
    const p = attackP(poss, car.x);
    if (p > 16) car.x = fromP(poss, 16);
  }
  syncZone(m);

  // --- contact -> battle chance
  if (F.shield <= 0) {
    for (let j = 0; j < F.p[opp].length; j++) {
      const d = F.p[opp][j];
      if (!isAble(m, opp, j)) continue;
      if (dist(d, car) > CONTACT_R) continue;
      if (j === 0 && !(attackP(poss, car.x) >= BOX_P - 6)) continue;
      const chance = contactChance(m, poss, m.carrier, opp, j);
      if (rng.chance(chance)) { ev.push({ type: 'contact', def: j, chance }); return ev; }
      d.stun = 1.3;
      F.shield = 0.45;
      ev.push({ type: 'slip', def: j, chance });
      break;
    }
  }

  // --- AI possession: now and then it decides to act from range
  // (`must`: he has nowhere left to run or stands in front of goal, so he plays it, and soon)
  if (poss === 'away') {
    const must = held || attackP('away', car.x) >= SHOOT_P;
    if (must) { F.aiCool = Math.min(F.aiCool, 0.3); F.aiT = Math.min(F.aiT, 0.3); }
    if (F.aiCool <= 0 && !ev.some((e) => e.type === 'slip')) {
      F.aiT -= dt;
      if (F.aiT <= 0) { F.aiT = 0.8 + rng.next() * 0.9; ev.push({ type: 'think', must }); }
    }
  }
  void carT;
  if (F.idle >= 7) { F.idle = 0; ev.push({ type: 'clock' }); }
  return ev;
}

// Defender nearest to a point, among outfield players (used as the "engaging" defender).
export function nearestDefender(m, defSide, pt) {
  let best = 1, bd = 1e9;
  m.f.p[defSide].forEach((pl, i) => {
    if (i === 0 || !isAble(m, defSide, i)) return;
    const d = dist(pl, pt);
    if (d < bd) { bd = d; best = i; }
  });
  return bd < 1e9 ? best : outfield(m, defSide);
}
