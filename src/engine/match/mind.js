// How the AI chooses: its guess at your next command, what an idea is worth, attack, reception, set piece, defence.
import { makeRng, hashSeed } from '../../rng.js';
import { eff } from '../../data/stats.js';
import { FH, attackP, other, nearestDefender, boxSkill } from '../field.js';
import { isStunned } from '../rules.js';
import { SET_DEF } from '../setpiece.js';
import { IDEAL, idealFor, PEN_W, SHOT_CMDS, ATK_CMDS, teamOf, clamp, gutsF, weighted, saveStat } from './numbers.js';
import { inBox, crossAim, passTargets, wallPartner, wallEnd, pastMan, openness, passOptions, shotLane } from './space.js';
import { receptionCmds, canShoot, cmdOfSkill, recvSkills, usableSkills, rushOdds, countersFor, setCmds } from './options.js';
import { habitOdds, norm } from './habits.js';
import { DEF_STAT } from './power.js';
import { makeCtx } from './context.js';
import { evaluate } from './evaluate.js';

// How they split their guesses when they do not see through you: an answer for every counter they have, adding up to 1. In a face-off or
// next to the receiver of a ball in the box they weigh up, like Auto Mode does for you, what you are likely to do there and which counter
// would stop most of it (`SENSE`), the more strictly the cleverer they are (`T.iq`). Your habits make a command likelier in their eyes.
// It only uses what they can see, and the odds on your cards include it.
export const SENSE = { tries: 10, sharp: 18, goal: 0.6, plan: { dribble: 0.25, pass: 0.32, long: 0.1, wall: 0.13, shoot: 0.3, near: 0.6 }, box: { header: 0.4, volley: 0.35, first: 0.6, dummy: 0.12, trap: 0.2, lay: 0.12 } };
const sensed = new WeakMap(); // the last answer per match: the menus and the AI ask for the same moment again and again
export function guessOdds(m) {
  const habit = habitOdds(m), man = m.recv ? m.recv.marker : m.eng;
  if (m.poss !== 'home' || m.set || m.open || man == null) return m.recv ? { air: 1 / 3, block: 1 / 3, press: 1 / 3 } : habit;
  const c = m.home.field[m.carrier], at = m.f.p.home[m.carrier];
  const key = [thought(m), man, m.recv?.height, m.recv?.laid, c.guts, m.away.field[man].guts, Math.round(at.x * 10), Math.round(at.y * 10), ...Object.values(habit).map((v) => v.toFixed(3)), m.away.iq].join();
  if (sensed.get(m)?.key !== key) sensed.set(m, { key, w: sense(m, habit, man) });
  return { ...sensed.get(m).w };
}

function sense(m, habit, who) {
  const plan = {}, c = m.home.field[m.carrier], rng = makeRng(thought(m) ^ 0x5e45e);
  if (m.recv) for (const cmd of receptionCmds(m)) plan[cmd] = SENSE.box[cmd];
  else for (const cmd of ATK_CMDS) {
    if ((c.pos === 'GK' && cmd !== 'pass' && cmd !== 'long') || (cmd === 'shoot' && !canShoot(m)) || (cmd === 'wall' && wallPartner(m, 'home') === null)) continue;
    plan[cmd] = (cmd === 'shoot' && m.zone >= 3 ? SENSE.plan.near : SENSE.plan[cmd]) * habit[IDEAL[cmd]] * 3;
  }
  norm(plan);
  const choices = Object.keys(plan).map((cmd) => ({ cmd, target: ['pass', 'long', 'lay'].includes(cmd) ? passOptions(m, 'home', cmd).reduce((a, b) => (b.w > a.w ? b : a)).i : undefined }));
  const v = Object.fromEntries(countersFor(m).map((counter) => [counter, choices.reduce((sum, choice) => {
    const ctx = makeCtx(m, 'home', choice, { cmd: counter, who });
    let worth_ = 0;
    for (let i = 0; i < SENSE.tries; i++) {
      const { outcome } = evaluate(ctx, rng);
      worth_ += outcome === 'shot_goal' ? -SENSE.goal : outcome.endsWith('_ok') || outcome === 'shot_rebound' ? 0 : 1;
    }
    return sum + (plan[choice.cmd] * worth_) / SENSE.tries;
  }, 0)]));
  const best = Math.max(...Object.values(v));
  return norm(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Math.exp((x - best) * SENSE.sharp * m.away.iq)])));
}

// ---- how good is an idea? ----
// The opponent plays a few moves through in his head, with the same `evaluate` that will decide them, and puts a number on what
// comes out: 1 = a goal. `T.iq` says how much he listens to it (`pickIdea`): at 0 he follows his habits, at 1 he does what
// promises most. He never knows which counter the player will choose.
export const MIND = { tries: 6, sharp: 11, lose: 0.07, own: 0.1, rebound: 0.25, keep: 0.8 };

// What the ball is worth at the feet of player `i` when he stands at `pt`: how likely he is to make a goal of it from there.
function spotValue(m, side, i, pt) {
  const p = teamOf(m, side).field[i], D = teamOf(m, other(side)), at = clamp(attackP(side, pt.x) / 100, 0, 1);
  const gk = Math.max(1, eff(D.field[0], saveStat(D.field[0]))), shot = clamp(eff(p, 'sho') / gk, 0.1, 1.4);
  const angle = 1 - 0.35 * Math.min(1, Math.abs(pt.y - FH / 2) / (FH / 2));
  return 0.04 + 0.1 * at + 0.42 * at ** 4 * shot * angle;
}
const loss = (side, pt) => MIND.lose + MIND.own * (1 - attackP(side, pt.x) / 100); // the closer to his own goal, the worse

// The average worth of a choice. Uses dice of its own (`seed`), so thinking never changes what happens next.
function worth(m, side, choice, seed) {
  const rng = makeRng(seed), P = m.f.p[side], from = P[m.carrier];
  const counters = countersFor(m), lean = side === 'home' && !m.set && !m.open ? guessOdds(m) : null; // the player's odds count on his habits, so do these
  const rush = m.recv ? rushOdds(m) : 0;
  let sum = 0, n = 0;
  for (const cmd of counters) {
    const ctxs = [makeCtx(m, side, choice, { cmd })];
    if (rush > 0) ctxs.push(makeCtx(m, side, choice, { cmd, gk: 'rush' }));
    const tries = lean ? Math.max(1, Math.round(MIND.tries * 3 * lean[cmd])) : MIND.tries;
    for (let k = 0; k < tries; k++) {
      const ev = evaluate(ctxs[ctxs.length > 1 && rng.chance(rush) ? 1 : 0], rng);
      n++;
      switch (ev.outcome) {
        case 'shot_goal': sum += 1; break;
        case 'shot_rebound': sum += MIND.rebound; break;
        case 'shot_saved': case 'shot_miss': case 'gk_clear': sum -= MIND.lose * 0.6; break;
        case 'pass_ok': {
          const v = spotValue(m, side, ev.recvIdx, ev.land), p = teamOf(m, side).field[ev.recvIdx];
          const h = ctxs[0].skill?.height ?? (ev.lob ? 'high' : 'low');
          sum += v * (inBox(side, ev.land) && !m.noRecv ? 1.25 + 1.5 * boxSkill(p, h) : 1); break;
        }
        case 'dribble_ok': case 'dummy_ok': sum += spotValue(m, side, m.carrier, pastMan(m, side, ctxs[0].def.who, 10)) * 1.1; break;
        case 'wall_ok': sum += spotValue(m, side, m.carrier, wallEnd(m, side, ctxs[0].def.who)) * 1.1; break;
        case 'trap_ok': sum += spotValue(m, side, m.carrier, from) * 0.95; break;
        default: sum -= loss(side, from); // the other side has it
      }
    }
  }
  return sum / n;
}
const thought = (m) => hashSeed('mind', m.half, m.turn, m.score.home, m.score.away, m.poss, m.carrier, Math.round(m.f.t * 4));

// Picks one of `ideas` = [{ choice, w: how much he likes it by habit, v: what it is worth }].
function pickIdea(ideas, iq, rng) {
  const best = Math.max(...ideas.map((o) => o.v));
  const w = Object.fromEntries(ideas.map((o, i) => [i, Math.max(1e-6, o.w) ** (1 - 0.85 * iq) * Math.exp((o.v - best) * MIND.sharp * iq * (1 + 4 * iq))]));
  return ideas[Number(weighted(rng, w))];
}

// Exchanges in the attacking half without a shot (`T.build`): what each adds to the habit and to the worth of shooting.
export const URGE = { like: 0.45, worth: 0.02, max: 5 };

// How much of a shooter he is next to their keeper: 1 = an ordinary striker. Others rather pass, unless there is no striker.
const shooter = (m, side) => {
  const p = teamOf(m, side).field[m.carrier], gk = teamOf(m, other(side)).field[0];
  const k = clamp((eff(p, 'sho') * 1.05) / Math.max(1, eff(gk, saveStat(gk))), 0.15, 1.3);
  if (p.role === 'FW') return k;
  if (p.role === 'DF') return k * k * 0.7;
  return Math.max(0.35, k * (teamOf(m, side).field.some((q, i) => i && q.role === 'FW' && !q.off) ? 0.85 : 1)); // no striker: somebody has to
};

// `must`: the carrier has nowhere left to run (or is right in front of goal), so he plays the ball.
// `free`: nobody has challenged him: 'dribble' then means that he keeps the ball and runs on, waiting for something better.
function aiAttack(m, rng, iq, must = false, free = false) {
  const side = m.poss, A = teamOf(m, side);
  const c = A.field[m.carrier];
  const z = m.zone;
  const seed = thought(m);
  let w;
  if (c.pos === 'GK') w = { pass: 1, long: 0.25 };
  else if (z <= 1) w = { pass: 0.5, long: 0.12, wall: 0.1, dribble: 0.28 };
  else if (z === 2) w = { pass: 0.32, long: 0.05, wall: 0.1, dribble: 0.2, shoot: 0.7 };
  else w = { shoot: 0.9, dribble: 0.12, pass: 0.2, long: 0.03, wall: 0.06 };
  // roles: defenders play it safe, midfielders launch attacks, strikers go for goal
  const mul = (o) => { for (const [k, v] of Object.entries(o)) if (w[k]) w[k] *= v; };
  if (c.role === 'DF') mul({ pass: 1.35, long: 1.6, dribble: 0.5 });
  else if (c.role === 'MF') mul(m.f.since < 4 ? { long: 2, pass: 1.2, dribble: 0.8 } : { pass: 1.1, long: 1.2 });
  else if (c.role === 'FW') mul({ pass: 0.75, dribble: 1.2 });
  if (c.tendency === 'attack') mul({ dribble: 1.2, shoot: 1.2, pass: 0.85 });
  else if (c.tendency === 'defend') mul({ pass: 1.2, dribble: 0.7, shoot: 0.7 });
  if (wallPartner(m, side) === null) delete w.wall;
  // look before playing it: can he shoot, bodies in the way, a keeper on the ground, and who is open for a pass
  // the longer they pass it around in front of goal, the sooner somebody has a go (`URGE`)
  if (w.shoot) w.shoot *= (1 + URGE.like * Math.min(URGE.max, A.build ?? 0)) * shooter(m, side) / (1 + 0.35 * shotLane(m, side).load) * (isStunned(m, other(side), 0) ? 6 : 1);
  if (must) delete w.dribble;

  const ideas = [], skills = usableSkills(m, side).filter((u) => u.ok);
  // the plain command, and with every skill that goes with it: he likes his skills, more so when he can judge them
  const add = (choice, like) => {
    const fit = skills.filter((u) => cmdOfSkill(u.skill) === choice.cmd), some = fit.length ? 0.55 : 0;
    ideas.push({ choice, w: like * (1 - some) });
    for (const u of fit) ideas.push({ choice: { ...choice, skillId: u.skill.id }, w: (like * some) / fit.length, cost: u.cost });
  };
  for (const k of ['pass', 'long']) {
    if (!w[k]) continue;
    const opts = passOptions(m, side, k).sort((a, b) => b.w - a.w), sum = opts.reduce((v, o) => v + o.w, 0);
    if (!sum) continue;
    const like = w[k] * (0.3 + 0.9 * Math.max(...opts.map((o) => o.open)));
    for (const o of opts.slice(0, 4)) {
      const part = (like * o.w) / sum, aim = z >= 1 ? crossAim(m, side, o.i) : null;
      const cross = aim && openness(m, side, k, aim) >= o.open - 0.25;
      // a teammate who is made for a ball in the box gets one
      const gift = 1 + 4 * boxSkill(A.field[o.i], k === 'long' ? 'high' : 'low');
      add({ cmd: k, target: o.i }, part * (cross ? 0.4 : 1));
      if (cross) add({ cmd: k, target: o.i, aim }, part * 0.6 * gift);
    }
  }
  if (w.shoot && canShoot(m)) add({ cmd: 'shoot' }, w.shoot);
  if (w.wall) add({ cmd: 'wall', target: wallPartner(m, side) }, w.wall);
  if (w.dribble && !free) add({ cmd: 'dribble' }, w.dribble);
  const urge = URGE.worth * Math.min(URGE.max, A.build ?? 0);
  for (const o of ideas) o.v = worth(m, side, o.choice, seed) - (o.cost ?? 0) * 0.0012 + (o.choice.cmd === 'shoot' ? urge : 0); // Guts are worth something too
  if (w.dribble && free) { // run on: he will be a bit further, unless somebody takes it off him
    const at = m.f.p[side][m.carrier], to = { x: at.x - 9, y: at.y };
    ideas.push({ choice: { cmd: 'dribble' }, w: w.dribble, v: spotValue(m, side, m.carrier, to) * MIND.keep });
  }
  if (!ideas.length) return { cmd: 'pass', target: passTargets(m, side)[0]?.i };
  return pickIdea(ideas, iq, rng).choice;
}

function aiReception(m, rng, iq) {
  const w = { header: 0.45, volley: 0.35, first: 0.65, dummy: 0.15, trap: 0.18 };
  const side = m.poss, cmds = receptionCmds(m), mates = cmds.includes('lay') ? passOptions(m, side, 'lay').sort((a, b) => b.w - a.w).slice(0, 3) : [];
  const shoots = shooter(m, side), skills = recvSkills(m, side).filter((u) => u.ok), seed = thought(m), ideas = [];
  for (const cmd of cmds) {
    if (cmd === 'lay') { // only when somebody is free, sooner when he is no shooter himself
      for (const o of mates) ideas.push({ choice: { cmd, target: o.i }, w: (0.3 * o.open * (shoots < 0.6 ? 2 : 1)) / mates.length });
      continue;
    }
    const like = w[cmd] * (SHOT_CMDS.includes(cmd) ? 0.3 + 0.7 * shoots : 1), fit = skills.filter((u) => u.cmd === cmd), some = fit.length ? 0.55 : 0;
    ideas.push({ choice: { cmd }, w: like * (1 - some) });
    for (const u of fit) ideas.push({ choice: { cmd, skillId: u.skill.id }, w: (like * some) / fit.length });
  }
  for (const o of ideas) o.v = worth(m, side, o.choice, seed);
  return pickIdea(ideas, iq, rng).choice;
}

// Penalty directions, weighted.
const penSide = (rng, prefix) => weighted(rng, { [`${prefix}top`]: PEN_W[0], [`${prefix}mid`]: PEN_W[1], [`${prefix}bot`]: PEN_W[2] });

function aiSet(m, rng, iq) {
  if (m.set.type === 'penalty') return { cmd: penSide(rng, 'pk_') };
  const side = m.poss, w = { shoot: 0.6 * shooter(m, side), long: 0.3, pass: m.set.type === 'corner' ? 0.15 : 0.25 }, ideas = [], seed = thought(m);
  const mates = passTargets(m, side).sort((a, b) => attackP(side, b.pos.x) - attackP(side, a.pos.x)).slice(0, 3);
  for (const cmd of setCmds(m)) {
    if (cmd === 'shoot') {
      const fit = usableSkills(m, side).filter((u) => u.ok && u.skill.type === 'shoot'), some = fit.length ? 0.55 : 0;
      ideas.push({ choice: { cmd }, w: w.shoot * (1 - some) });
      for (const u of fit) ideas.push({ choice: { cmd, skillId: u.skill.id }, w: (w.shoot * some) / fit.length });
    } else for (const t of mates) ideas.push({ choice: { cmd, target: t.i, aim: crossAim(m, side, t.i) ?? undefined }, w: w[cmd] / mates.length });
  }
  for (const o of ideas) o.v = worth(m, side, o.choice, seed);
  return pickIdea(ideas, iq, rng).choice;
}

export function aiDefense(m, atk, rng) {
  const D = teamOf(m, other(m.poss));
  const A = teamOf(m, m.poss);
  const smart = clamp(D.aiSmart - (A.decoy > 0 ? 0.3 : 0), 0, 1);
  if (m.recv) {
    return { cmd: rng.chance(smart) ? IDEAL[atk.cmd] : weighted(rng, guessOdds(m)), who: m.recv.marker, gk: rng.chance(rushOdds(m)) ? 'rush' : 'stay' };
  }
  if (m.set) {
    if (m.set.type === 'penalty') return { cmd: penSide(rng, 'dive_'), who: 0 };
    const list = SET_DEF[m.set.type];
    return { cmd: rng.chance(smart) ? idealFor(m, atk.cmd) : list[rng.int(list.length)], who: m.set.marker };
  }
  const cmd = rng.chance(smart) ? IDEAL[atk.cmd] : weighted(rng, guessOdds(m));
  if (m.eng != null) return { cmd, who: m.eng };
  const w = {};
  D.field.forEach((p, i) => { if (i && !p.off) w[i] = Math.pow(eff(D.field[i], DEF_STAT[cmd]) * gutsF(D.field[i]) + 1, 2); });
  return { cmd, who: Number(weighted(rng, w)) };
}

// What a team run by the AI does with the ball now: always the opponents, and the user's team in Auto Mode (engine/auto.js).
// `iq`: see pickIdea. It never knows the counter that is waiting for it.
export function aiChoose(m, rng, { iq = teamOf(m, m.poss).iq, must = false, free = false } = {}) {
  return m.recv ? aiReception(m, rng, iq) : m.set ? aiSet(m, rng, iq) : aiAttack(m, rng, iq, must, free);
}

export function prepareTurn(m, rng, must = false, free = false) {
  if (m.phase !== 'play') return;
  if (m.poss === 'away') {
    const atk = aiChoose(m, rng, { must, free });
    const others = m.recv || m.set ? (m.recv ? receptionCmds(m) : setCmds(m)).filter((x) => x !== atk.cmd)
      : ATK_CMDS.filter((x) => x !== atk.cmd && (x !== 'wall' || wallPartner(m, 'away') !== null));
    m.pending = { atk, fake: others[rng.int(others.length)], roll: rng.next() };
  } else {
    m.pending = null;
  }
}

// Called by the UI when a battle starts. `engIdx`: who closed him down; nobody = he plays the ball of his own accord (`m.open`).
export function beginBattle(m, rng, engIdx) {
  m.open = engIdx == null;
  m.eng = engIdx ?? nearestDefender(m, other(m.poss), m.f.p[m.poss][m.carrier]);
  prepareTurn(m, rng);
  return m.pending;
}

// The AI carrier thinks about acting from range. Returns true if a battle should start. With `must` he always
// passes or shoots; otherwise he may decide to keep running.
export function aiInitiate(m, rng, must = false) {
  if (m.poss !== 'away' || m.phase !== 'play') return false;
  m.open = true;
  prepareTurn(m, rng, must, true);
  const { cmd } = m.pending.atk;
  if (cmd === 'dribble' || (cmd === 'shoot' && !canShoot(m))) { m.open = false; return false; }
  m.eng = null;
  return true;
}
