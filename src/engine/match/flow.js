// The course of a match: createMatch, step (one exchange), end of a turn, half time, full time, penalties, coach.
import { eff } from '../../data/stats.js';
import { COACHES } from '../../data/coaches.js';
import { attackP, fromP, other, initField, placeKickoff, syncZone, snapFormation, resetPress } from '../field.js';
import { opponentTalk, giveTalk } from '../talks.js';
import { refreshArena, shakeHeadless, setArena } from '../arena.js';
import { MERCY, SCALE, teamOf, saveStat, LET_GO } from './numbers.js';
import { countMen } from './team.js';
import { receptionCmds, setCmds, canHold } from './options.js';
import { habitKey, remember } from './habits.js';
import { aiDefense, prepareTurn } from './mind.js';
import { setUp } from './aftermath.js';
import { resolveSave } from './resolve_shot.js';
import { resolveReception, resolveExchange } from './resolve.js';

export function createMatch({ home, away, rng, turnsPerHalf = 16, arena = null }) {
  const m = {
    home, away, half: 1, turn: 0, tph: turnsPerHalf,
    score: { home: 0, away: 0 }, poss: 'home', zone: 1, carrier: 2, clear: 1,
    phase: 'play', log: [], pending: null, winner: null, pens: null, last: null, arena: null, pools: null, // the ground of a boss (engine/arena.js)
    auto: false, // Auto Mode: the AI decides for the home team too (engine/auto.js); only changes who chooses, never how it is resolved
    live: false, // true when a UI drives the field in real time (no formation snapping)
    eng: null, // defender index who engaged the carrier
    open: false, // the ball is played with nobody in front of him: whoever is in its path reacts by himself (`auto`)
    askSave: false, // the UI: a shot at the home goal stops in front of the keeper (`save`) until the player has chosen
    save: null, // that shot: { shot, gkF, skillId, reception, fromY, cmd, res }
    kick: null, // { side, to }: the keeper has just sent the ball to player `to` (already the carrier)
  };
  countMen(m);
  initField(m, 'home');
  if (arena) setArena(m, arena, rng);
  log(m, 'KICK OFF!');
  prepareTurn(m, rng);
  return m;
}

function log(m, ...lines) {
  for (const l of lines) m.log.push(l);
  if (m.log.length > 80) m.log.splice(0, m.log.length - 80);
}
function letGo(m, rng) {
  const side = m.poss, who = m.eng, P = m.f.p[side][m.carrier];
  m.eng = m.pending = null;
  resetPress(m);
  m.f.p[other(side)][who].wait = LET_GO;
  m.f.shield = Math.max(m.f.shield, 0.5);
  const res = { held: true, side, cmd: 'dribble', outcome: 'let_go', lines: [`${teamOf(m, side).field[m.carrier].name} runs on.`], carrierIdx: m.carrier, defIdx: who };
  if (m.live) return res; // the same turn goes on, and so does its clock
  P.x = fromP(side, Math.min(92, attackP(side, P.x) + 10));
  syncZone(m);
  snapFormation(m);
  endTurn(m, rng);
  return res;
}

export function step(m, choice, rng) {
  if (m.phase !== 'play') return null;
  m.kick = null;
  const side = m.poss;
  if (m.save) return conclude(m, side, resolveSave(m, choice ?? {}, rng), rng);
  let atk, def;
  const habit = side === 'home' && !m.recv && !m.set ? habitKey(m) : null;
  if (side === 'home') {
    atk = m.recv && !receptionCmds(m).includes(choice.cmd) ? { cmd: 'trap' }
      : m.set && !setCmds(m).includes(choice.cmd) ? { ...choice, cmd: m.set.type === 'penalty' ? 'pk_mid' : 'long' } : choice;
    def = aiDefense(m, atk, rng);
  } else {
    if (!m.pending) prepareTurn(m, rng);
    atk = m.pending.atk;
    def = choice ?? { cmd: 'press' };
    if (def.cmd === 'hold' && !canHold(m)) def = { ...def, cmd: m.recv ? 'press' : 'tackle' };
    if (def.cmd === 'hold' && !m.recv && atk.cmd === 'dribble') return letGo(m, rng);
  }
  if (m.open && !m.recv && !m.set) def = { cmd: 'auto' };
  const res = m.recv ? resolveReception(m, side, atk, def, rng) : resolveExchange(m, side, atk, def, rng);
  if (habit) remember(m.home, habit, res.cmd ?? atk.cmd);
  return conclude(m, side, res, rng);
}

// What follows from an exchange: the same turn goes on (a ball in the box, a set piece, a shot the keeper has yet to meet), or it ends.
function conclude(m, side, res, rng) {
  const T = teamOf(m, side);
  T.build = res.shot || res.turnover || m.set ? 0 : (T.build ?? 0) + (m.zone >= 2 ? 1 : 0);
  m.last = res;
  log(m, ...res.lines.slice(res.logged ?? 0));
  if (m.save) { m.pending = null; return res; }
  if (!m.forfeit && !m.noMercy && m.score.home - m.score.away >= MERCY) return stopEarly(m, res);
  if (m.forfeit) {
    m.winner = other(m.forfeit);
    m.phase = 'ended';
    m.set = m.recv = m.pending = null;
  } else if (m.recv) prepareTurn(m, rng);
  else if (m.set) { setUp(m); prepareTurn(m, rng); } // same turn: the set piece is part of it
  else endTurn(m, rng);
  return res;
}

// Far enough ahead: the match is over, and every turn that was left pays a coin (see finishMatch in run.js).
function stopEarly(m, res) {
  m.mercy = Math.max(0, m.tph - m.turn - 1) + (m.half === 1 ? m.tph : 0);
  m.ht ??= { ...m.score };
  m.winner = 'home';
  m.phase = 'ended';
  m.set = m.recv = m.pending = null;
  log(m, 'THE REFEREE HAS SEEN ENOUGH');
  return res;
}

// real-time clock: some time passed without a battle
export function passTime(m, rng) {
  if (m.phase !== 'play') return;
  endTurn(m, rng, true);
}

function endTurn(m, rng, idle = false) {
  for (const T of [m.home, m.away]) {
    const regen = 1 + T.mods.add('gutsRegen') + (T.boss === 'relentless' ? 4 : 0) + (T.env?.regen ?? 0);
    for (const p of T.field) p.guts = Math.min(p.maxGuts, p.guts + regen);
    if (T.buff.turns > 0 && --T.buff.turns === 0) T.buff.mul = 1;
    if (T.hot > 0) T.hot--;
    if (T.mind > 0) T.mind--;
    if (T.decoy > 0) T.decoy--;
  }
  m.turn++;
  refreshArena(m);
  m.f.idle = 0;
  // headless matches have no field clock: a stun lasts until after the next exchange
  if (!m.live) for (const s of ['home', 'away']) for (const pl of m.f.p[s]) pl.stun = Math.max(0, pl.stun - 2);
  shakeHeadless(m, rng);
  m.f.aiCool = Math.max(m.f.aiCool, idle ? 0 : 1.2);
  if (m.turn >= m.tph) {
    if (m.half === 1) {
      m.phase = 'half';
      m.ht = { ...m.score };
      giveTalk(m.away, opponentTalk(m, rng));
      log(m, 'HALF TIME');
    } else {
      finishMatch(m, rng);
    }
    return;
  }
  prepareTurn(m, rng);
}

function finishMatch(m, rng) {
  log(m, 'FULL TIME');
  if (m.score.home !== m.score.away) {
    m.winner = m.score.home > m.score.away ? 'home' : 'away';
  } else {
    runPens(m, rng);
  }
  m.phase = 'ended';
}

function runPens(m, rng) {
  const sc = { home: m.home.mods.add('pensHead'), away: m.away.mods.add('pensHead') };
  const lines = [];
  const order = (side) => teamOf(m, side).field.slice(1).filter((p) => !p.off).sort((a, b) => eff(b, 'sho') - eff(a, 'sho'));
  const kick = (side, i) => {
    const T = teamOf(m, side), D = teamOf(m, other(side));
    const takers = order(side);
    const s = takers[i % takers.length];
    const sp = eff(s, 'sho') * T.mods.mul('shoot') * rng.range(0.8, 1.2);
    const g = eff(D.field[0], saveStat(D.field[0])) * SCALE.keeper * D.mods.mul('gk') * rng.range(0.8, 1.2);
    const ok = sp > g * 0.95;
    if (ok) sc[side]++;
    return ok;
  };
  for (let i = 0; i < 3; i++) {
    for (const side of ['home', 'away']) kick(side, i);
    lines.push(`Round ${i + 1}: ${sc.home} - ${sc.away}`);
  }
  let i = 3;
  while (sc.home === sc.away && i < 13) {
    const h = kick('home', i), a = kick('away', i);
    lines.push(`Sudden death ${i - 2}: ${h ? 'scored' : 'missed'} / ${a ? 'scored' : 'missed'}`);
    i++;
  }
  if (sc.home === sc.away) sc.home++; // practically unreachable
  m.winner = sc.home > sc.away ? 'home' : 'away';
  m.pens = { home: sc.home, away: sc.away, lines };
  log(m, `PENALTIES: ${sc.home} - ${sc.away}`);
}

export function startSecondHalf(m, rng) {
  for (const T of [m.home, m.away]) {
    for (const p of T.field) p.guts = Math.min(p.maxGuts, p.guts + Math.round(p.maxGuts * (0.4 + T.mods.add('halfRestore'))));
    T.coachUsed = false;
    T.dribbled = false;
    T.freeSkillUsed = false;
    T.chain = 0;
    T.reads = Object.fromEntries(Object.entries(T.reads ?? {}).map(([id, n]) => [id, n - 1]).filter(([, n]) => n > 0));
  }
  m.half = 2;
  m.kick = null;
  m.turn = 0;
  m.phase = 'play';
  placeKickoff(m, 'away');
  log(m, 'SECOND HALF');
  prepareTurn(m, rng);
}

export function useCoach(m, side = 'home') {
  const T = teamOf(m, side);
  if (!T.coach || T.coachUsed || m.phase !== 'play') return false;
  const c = COACHES[T.coach];
  T.coachUsed = true;
  switch (c.effect) {
    case 'pep': T.field.forEach((p) => { p.guts = Math.min(p.maxGuts, p.guts + 30); }); break;
    case 'tactician': T.buff = { mul: 1.25, turns: 3 }; break;
    case 'mind': T.mind = 4; break;
    case 'decoy': T.decoy = 3; break;
  }
  log(m, `${c.name}: ${c.line}`);
  return true;
}
