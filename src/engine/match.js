// Match engine. Pure logic, no DOM. All randomness via the rng passed in.
//
// Two layers:
//  * field.js   - real positions + real-time movement (UI) / formation snapping (headless).
//  * this file  - the "exchange": when the ball carrier meets a defender (or acts from range) the attacker
//                 picks a command (dribble / pass / 1-2 / shoot / skill), the defender a counter
//                 (tackle / intercept / block). Passes are geometric: the ball flies along a real line and
//                 can be cut out by any opponent in its path (a lob only where it is low), or land in space for a runner.
import { makeRng, hashSeed } from '../rng.js';
import { SKILLS, isShotSkill, classOf, RECV_SKILLS, skillOf, skillsOf } from '../data/skills.js';
import { eff, coef, worthOf, passing, boxF } from '../data/stats.js';
import { COACHES } from '../data/coaches.js';
import { DEFAULT_FORMATION, slotsOf, sizeOf, fitOf } from '../data/tactics.js';
import { swapPlayers, arrange } from './tactics.js';
import {
  GOAL_Y0, GOAL_Y1, FW, FH, dist, distToSegment, clampPitch, attackP, fromP, other, initField, placeKickoff, syncZone,
  snapFormation, speedOf, pressRadius, nearestDefender, placeGoalKick, resetPress, boxSkill, setZone, BOX_P, BOX_Y0, BOX_Y1,
} from './field.js';
import { aggOf, isOff, isAble, isStunned, outfield, stun, STUN_LANE, rollFoul, book, forfeits } from './rules.js';
import { withTalk, opponentTalk, giveTalk } from './talks.js';
import { groundF, refreshArena, shakeHeadless, setArena } from './arena.js';
import { placeSetPiece, SET_ATK, SET_DEF } from './setpiece.js';

export { other, setZone, SET_ATK, SET_DEF };
export const ZONE_NAMES = ['OWN THIRD', 'MIDFIELD', 'ATTACKING THIRD', 'PENALTY BOX'];
export const INTENT_TEXT = {
  dribble: 'RUNNING AT YOU',
  pass: 'LOOKING FOR A PASS',
  long: 'EYEING A LONG BALL',
  wall: 'LOOKING FOR A 1-2',
  shoot: 'WINDING UP A SHOT',
  header: 'GOING FOR THE HEADER',
  volley: 'SHAPING FOR A VOLLEY',
  first: 'HITTING IT FIRST TIME',
  dummy: 'ABOUT TO LET IT RUN',
  trap: 'LOOKING TO CONTROL IT',
  lay: 'LOOKING FOR A TEAMMATE',
  pk_top: 'EYEING THE TOP CORNER',
  pk_mid: 'EYEING THE MIDDLE',
  pk_bot: 'EYEING THE BOTTOM CORNER',
};
export const IDEAL = {
  dribble: 'tackle', pass: 'intercept', long: 'intercept', wall: 'intercept', shoot: 'block',
  header: 'air', volley: 'block', first: 'block', dummy: 'press', trap: 'press', lay: 'block',
  pk_top: 'dive_top', pk_mid: 'dive_mid', pk_bot: 'dive_bot',
};
// at a corner a high cross is met in the air
export const idealFor = (m, cmd) => (m.set?.type === 'corner' && cmd === 'long' ? 'air' : IDEAL[cmd]);
// Opponents remember your last commands (`keep`), apart for the shooting zone and the rest of the pitch. When they
// do not see through you (aiSmart) they guess, and each remembered command makes its counter `weight` likelier.
// A shot they expect also finds the keeper ready.
// They learn a skill shot that keeps coming, counted per skill for the whole team (`T.reads`); half time takes one off.
// What is left of its bonus by how often they have seen it: 0 = a surprise ... 3 = worked out. Only the bonus goes, so that being read
// never makes a skill worse than an ordinary shot.
export const READ = [1, 0.75, 0.5, 0.25];
export const readLevel = (T, skill) => (skill && isShotSkill(skill) ? Math.min(3, T.reads?.[skill.id] ?? 0) : 0);
const skillForce = (A, skill) => { const f = skill.mult * A.mods.mul('skillPower'); return f > 1 ? 1 + (f - 1) * READ[readLevel(A, skill)] : f; };
const markRead = (T, skill) => { if (skill && isShotSkill(skill)) T.reads = { ...T.reads, [skill.id]: Math.min(3, (T.reads?.[skill.id] ?? 0) + 1) }; };
export const HABIT = { keep: 5, weight: 1, keeper: 1.1 };
export const MERCY = 4; // the referee ends the match when you lead by this many
const habitKey = (m) => (m.zone >= 2 ? 'near' : 'far');

// What your last commands tell them: { tackle, intercept, block }, adding up to 1.
function habitOdds(m) {
  const w = { tackle: 1, intercept: 1, block: 1 }, T = m.home;
  if (!T.mods.flag('unread') && !(T.decoy > 0)) for (const k of T.habit?.[habitKey(m)] ?? []) w[k] += HABIT.weight;
  return norm(w);
}
const norm = (w) => { const sum = Object.values(w).reduce((a, b) => a + b, 0); for (const k of Object.keys(w)) w[k] /= sum; return w; };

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

// The counter they lean towards because of your habits, or null.
export function expects(m) {
  if (m.recv || m.set) return null;
  const top = Object.entries(habitOdds(m)).sort((a, b) => b[1] - a[1])[0];
  if (m.open && top[0] !== 'block') return null; // nobody is in front of him to guess; only the keeper gets ready
  return top[1] >= 0.5 ? top[0] : null;
}

function remember(T, key, cmd) {
  T.habit ??= { near: [], far: [] };
  T.habit[key] = [...T.habit[key], IDEAL[cmd]].slice(-HABIT.keep);
}

export const PEN_W = [0.4, 0.2, 0.4]; // how often each side of the goal is picked (top, middle, bottom)
export const CORNER = { blocked: 0.28, saved: 0.12, punched: 0.28, cut: 0.2 }; // chance the ball goes behind for a corner
const MODKEY = {
  dribble: 'dribble', pass: 'pass', long: 'pass', wall: 'pass', shoot: 'shoot',
  header: 'shoot', volley: 'shoot', first: 'shoot', dummy: 'dribble', trap: 'dribble', lay: 'pass',
};
export const BASE_COST = {
  dribble: 3, pass: 2, long: 3, wall: 3, shoot: 5, header: 3, volley: 6, first: 5, dummy: 3, trap: 2, lay: 3,
  tackle: 3, intercept: 2, block: 3, air: 3, press: 2,
  hold: 0, auto: 0, rush: 3, stay: 0, pk_top: 3, pk_mid: 3, pk_bot: 3, dive_top: 2, dive_mid: 2, dive_bot: 2,
};
// Guts an ordinary command costs this team, before any skill (`actionCost`: difficulty level 6).
export const actionCost = (T, cmd) => (cmd === 'dribble' && T.mods.flag('freeRun') ? 0 : Math.round(BASE_COST[cmd] * T.mods.mul('actionCost')));

// Receiving a pass inside the box ("reception"): the receiver plays the ball before it settles, against
// the nearest marker. Long passes arrive HIGH, short and through passes LOW. It is part of the pass's turn.
export const RECEPTION = { high: ['header', 'volley', 'lay', 'trap'], low: ['first', 'dummy', 'lay', 'trap'] };
// A pass with the first touch (`lay`): short and less exact than a normal one (`wild`). A marker can spoil it before it
// is away (`hold`: how much of the passer's power he has to beat). Whoever gets it in the box plays it low, `clear`
// = how much better his shot is; he cannot lay it off again.
export const LAY = { range: 32, wild: 1.5, hold: 2.1, clear: 1.1 };
export const RECEPTION_DEF = ['air', 'block', 'press'];
export const MARK_R = 8;
// The keeper answers a ball in the box too: he comes out to clear it (Punch) before it is played, or stays and waits
// for the shot. He meets it first: whoever is quick to the ball beats him to it, whoever takes his time does not
// (`vs`). `near` / `far`: his power at 0 units and what every unit further away takes off it, less for a quick one (`quick`, per point of Speed); `luck`: how much his timing varies. Beaten on his way
// out, he leaves an empty goal behind (`open`: how much better the next shot is after a trap or dummy).
export const RUSH = {
  power: 1.27, near: 1.2, far: 0.04, luck: 0.4, min: 0.4, quick: 0.02, open: 1.4, second: 0.25, corner: 0.2,
  vs: { header: 0.9, volley: 1.1, first: 0.88, dummy: 0.75, trap: 1, lay: 0.88 },
};
// A 1-2 without a defender in front of him: how far the runner gets, and how much of a duel is left to a man
// `far` units or more away from his run.
export const WALL = { range: 38, run: 16, near: 3, far: 20, least: 0.8 };
export const SHOT_CMDS = ['shoot', 'header', 'volley', 'first'];
// mult: shot power; block: the marker blocks when his power > shot power x block; gk: keeper factor
// (little time to set himself); miss: chance to put it wide when marked (half that when free).
export const STRIKES = {
  header: { mult: 1.08, block: 1.6, gk: 1, miss: 0.18 },
  volley: { mult: 1.2, block: 1.25, gk: 1, miss: 0.28 },
  first: { mult: 1, block: 1.25, gk: 0.95, miss: 0.14 },
};
// Bodies between the shooter and the goal. Any opponent close enough to the line of the shot throws himself
// at it: he blocks when his power (x reach, weaker the further he has to stretch) beats shot power x block.
// Every man the ball goes through takes some pace off it (up to `drain`).
// `called`: a man who chose BLOCK and is beaten takes that much more off the ball than one who happens to stand there.
// `face`: what a shot has to beat him with: he stops an ordinary one most of the time, and a hard one gets through, but weaker.
// `late`: what is left of the block of a man who was waiting for a pass (INTERCEPT).
export const LANE = { face: 1.6, reach: 1.6, spd: 0.12, power: 0.8, block: 1.35, drain: 0.1, plain: 0.25, called: 1.5, late: 0.7, near: 4, far: 14 }; // `far`: from here on not even the man who called BLOCK gets there
// A pass is only contested by opponents in the path of the ball: ahead of the passer (`ahead` units) and with
// the line within reach (`reach` + `spd` x Speed; `read` more for the man who called INTERCEPT). A lob climbs to
// `peak` + `rise` x length and falls again, 1 = as high as a jump gets: nobody touches it above that, and the
// higher it is the weaker the attempt (`high`). It hangs in the air, so men around its landing spot reach
// `drop` further. `hold`: how much of the passer's power a cut has to beat.
// `lunge`: the man of a face-off who called INTERCEPT goes after a ball that is not played at him, `reach` + `spd` x Speed further than he
// could just stretch, with less and less grip (down to `grip`): only good positions and good hands get there. Every man who touches the
// ball without winning it takes pace off it (up to `plain`, `skill` for a pass with a skill), and a slower ball is `slow` s easier to reach.
export const FLIGHT = {
  ahead: 1, reach: 1.8, spd: 0.12, read: 1.5, peak: 1.2, rise: 0.006, high: 0.5, drop: 4.5, hold: { pass: 0.72, long: 0.75, lay: 0.72 },
  lunge: { reach: 1.5, spd: 0.2, grip: 0.38 }, plain: 0.22, skill: 0.12, slow: 1.2,
};
// TACKLE goes for the man before he has played the ball. He holds the tackler off with what he is about to do, never with his dribbling:
// `hold` = how well each command protects the ball (a long pass and a shot take a longer swing, a 1-2 is away at once), `skill` = share
// of a skill's bonus that helps him here, `luck` = how much the timing of the tackler varies: a gamble, against anybody. Dribbling past
// somebody is evalDribble.
export const TACKLE = { hold: { pass: 1.25, long: 1.15, wall: 1.4, shoot: 1.1 }, skill: 0.5, luck: 0.5 };
// A ball played with nobody in front of the man who has it (`m.open`): everybody else had time to read it. They get to it from
// `reach` further away (`lane`: at a shot) and put more into it: a block or a cut has `block` / `cut` times its usual power.
export const AUTO = { reach: 1.4, lane: 2.6, block: 1.15, cut: 1.25 };
const alert = (m) => m.open && !m.recv && !m.set;
// Numbers on the pitch. Every man more than the other side has is worth `each` of power to the whole team. With
// more bodies around (`crowd`: from 8 outfield players on), each one covers a little less, so goals do not dry up.
export const MEN = { each: 0.04, max: 0.12, crowd: 0.6 };
// What the numbers of data/stats.js are multiplied by, per kind of duel.
const SCALE = { dribble: 1.4, pass: 1.32, long: 1.06, wall: 1.32, lay: 1.32, def: 1.32, keeper: 1.12 };
// A shot is held (Catch) or beaten away (Punch), whichever he is better at: chance that it comes back into play.
export const REBOUND = { cat: 0.22, pun: 0.4 };
export const PALM = 1.05; // ... and what beating it away is stronger than holding it
export const lobHeight = (t, len) => Math.sin(Math.PI * t) * (FLIGHT.peak + FLIGHT.rise * len);
// How far the winner of a shot duel was ahead (1 = level): grazed / knocked over / blown away / crushed.
// Someone blown away is stunned; TEAR is for looks only.
export const FORCE = [1.3, 1.7, 2.3];
export const TEAR = 2.1; // keeper ratio at which a shot skill rips the net
export const KEEPER_EDGE = 0.88; // the keeper needs a little more than the shot's power
// A shot that beats the keeper can still be saved: `just` when it barely beat him, `each` less per point of ratio, never below `least`.
export const MIRACLE = { just: 0.35, each: 0.15, least: 0.08 };
export const miracleOdds = (ratio) => Math.max(MIRACLE.least, MIRACLE.just - MIRACLE.each * (ratio - 1));
// A keeper in a face-off is worth about as much as a good defender (`power`, on his better hand), whether he goes for the
// ball at his feet, the pass or the shot. Beaten by a dribble he is on the ground: until he is up, only a body in the way stops
// a shot. A pass or 1-2 never puts him there (user's choice).
export const KEEPER_DUEL = { power: 1.03, shot: 1.05 };
export const forceTier = (ratio) => FORCE.filter((f) => ratio >= f).length;
export const inBox = (side, pt) => attackP(side, pt.x) >= BOX_P && pt.y >= BOX_Y0 && pt.y <= BOX_Y1;

// A ball into the box for a teammate who is close enough to run onto it: the spot near him that is
// furthest from the opposition. Null if he is too deep.
export function crossAim(m, side, ti) {
  const t = m.f.p[side][ti];
  if (attackP(side, t.x) < 68) return null;
  let best = null;
  for (const p of [BOX_P + 1, BOX_P + 5]) {
    for (let y = BOX_Y0 + 2; y <= BOX_Y1 - 2; y += 3) {
      const pt = { x: fromP(side, p), y };
      const space = Math.min(...m.f.p[other(side)].map((o) => dist(o, pt)));
      const score = Math.min(space, 10) - 0.5 * dist(t, pt);
      if (!best || score > best.score) best = { pt, score };
    }
  }
  return best.pt;
}

// The reception commands open to the carrier: a dummy needs somebody to fool, and a ball is laid off only once.
export const receptionCmds = (m) => (m.recv ? RECEPTION[m.recv.height].filter((c) => (c !== 'dummy' || m.recv.marker != null) && (c !== 'lay' || !m.recv.laid)) : []);
const ATTACK_TYPES = ['shoot', 'pass', 'dribble'];
const ATK_CMDS = ['dribble', 'pass', 'long', 'wall', 'shoot'];

export const teamOf = (m, s) => (s === 'home' ? m.home : m.away);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const gutsF = (p) => (p.lastGasp && p.guts <= p.maxGuts * 0.3 ? 1.25 : p.guts <= 0 ? 0.45 : 0.6 + 0.4 * Math.min(1, p.guts / p.maxGuts));

export function weighted(rng, w) {
  const e = Object.entries(w).filter(([, v]) => v > 0);
  const total = e.reduce((s, [, v]) => s + v, 0);
  let x = rng.next() * total;
  for (const [k, v] of e) {
    x -= v;
    if (x <= 0) return k;
  }
  return e[e.length - 1][0];
}

// ---- setup -------------------------------------------------------------------------------------

export function makeTeam({ name, players, mods, boss = null, aiSmart = 0.4, iq = 0.3, coach = null, formation = DEFAULT_FORMATION, flex = false }) {
  const n = sizeOf(formation);
  const rt = (p) => {
    const maxGuts = Math.round(p.guts * mods.mul('gutsMax'));
    const stats = { ...p.stats };
    const boost = p.rarity === 1 ? mods.add('commonBoost') : 0;
    if (boost) for (const k of Object.keys(stats)) if (stats[k] > 0) stats[k] = Math.round((stats[k] + boost) * 10) / 10;
    return {
      uid: p.uid ?? p.id, id: p.id, name: p.name, nation: p.nation, pos: p.pos, stats, skills: [...p.skills], plus: p.plus ?? [], freeSkills: p.freeSkills ?? [], maxGuts, guts: maxGuts,
      base: { ...stats }, tendency: p.tendency ?? 'balanced', role: null, fit: 1, tags: p.tags,
      rarity: p.rarity, box: p.box ?? null, edition: p.edition ?? 'base', lastGasp: mods.flag('lastGasp'), agg: aggOf(p), masked: p.masked ?? false, mystery: p.mystery ?? false, style: p.style ?? null, yellow: 0, off: false,
    };
  };
  return seat({
    name, mods, boss, aiSmart, iq, coach, formation, flex, // flex: nobody loses stats out of position
    field: players.slice(0, n).map(rt),
    bench: players.slice(n).map(rt),
    coachUsed: false, buff: { mul: 1, turns: 0 }, mind: 0, decoy: 0,
    hot: 0, edge: 1, chain: 0, goals: 0, // Hot Streak turns, Twelfth Man factor, passes in a row, goals scored
    dribbled: false, freeSkillUsed: false, skillsUsed: 0,
    reads: {}, // how often they have seen each skill shot, see READ
    habit: { near: [], far: [] }, // counters to the last commands, see HABIT
  });
}

// Gives every starter the role of his slot and the matching stats (see fitOf); the bench keeps its own.
function seat(T) {
  slotsOf(T.formation).forEach(({ role }, i) => {
    const p = T.field[i];
    if (!p) return;
    const fit = fitOf(p.pos, role, T.flex);
    if (p.role === role && p.fit === fit) return;
    p.role = role;
    p.fit = fit;
    p.stats = Object.fromEntries(Object.entries(p.base).map(([k, v]) => [k, fit === 1 ? v : Math.round(v * fit * 10) / 10]));
  });
  for (const p of T.bench) if (p.role) { p.role = null; p.fit = 1; p.stats = { ...p.base }; }
  return T;
}

// Half-time changes: swap two players (index over field + bench) or switch formation.
export function swapInTeam(T, a, b) {
  const list = [...T.field, ...T.bench];
  if (list[a]?.off || list[b]?.off) return { ok: false, msg: 'SENT OFF PLAYERS CANNOT RETURN' };
  const res = swapPlayers(list, a, b, T.field.length);
  if (res.ok) { const n = T.field.length; T.field = list.slice(0, n); T.bench = list.slice(n); seat(T); }
  return res;
}

// `mods` / `flex`: what the edition of the new formation makes of the team.
export function changeFormation(T, id, { mods = null, flex = T.flex } = {}) {
  if (sizeOf(id) !== T.field.length) return { ok: false, msg: 'SAME NUMBER OF PLAYERS ONLY' };
  Object.assign(T, { formation: id, mods: mods ? withTalk(mods, T.talk) : T.mods, flex });
  arrange(T.field, id, { flex });
  seat(T);
  return { ok: true };
}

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

// ---- queries used by UI + AI -------------------------------------------------------------------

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
const recvFits = (skill, cmd, height) => (skill.cmds ? skill.type === height && skill.cmds.includes(cmd) : skill.type === 'shoot' && (cmd === 'volley' || cmd === 'first'));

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

export function passTargets(m, side) {
  const T = teamOf(m, side);
  const P = m.f.p[side];
  return T.field.map((p, i) => ({ p, i, pos: P[i] })).filter(({ p, i }) => i !== m.carrier && i !== 0 && !p.off);
}

export const passRange = (cmd, skill) => skill?.range ?? (cmd === 'long' ? 80 : cmd === 'lay' ? LAY.range : skill?.through ? 56 : 42);

// The teammate who would run the 1-2 with the carrier: nearest outfield mate within range.
export function wallPartner(m, side) {
  const P = m.f.p[side];
  const c = P[m.carrier];
  let best = null;
  for (let i = 1; i < P.length; i++) {
    if (i === m.carrier || !isAble(m, side, i)) continue;
    const d = dist(P[i], c);
    if (d <= WALL.range && (!best || d < best.d)) best = { idx: i, d };
  }
  return best ? best.idx : null;
}

// Is the carrier playing a 1-2 of his own accord, with nobody in front of him?
export const wallFree = (m, side, who) => who == null || dist(m.f.p[side][m.carrier], m.f.p[other(side)][who]) > pressRadius(teamOf(m, other(side)).field[who]) + 1;

// Where a 1-2 takes the runner: past the defender, or `run` units up the pitch when nobody engaged him.
export function wallEnd(m, side, who) {
  const c = m.f.p[side][m.carrier], dir = side === 'home' ? 1 : -1;
  if (wallFree(m, side, who)) return { x: clamp(c.x + dir * WALL.run, 4, FW - 4), y: clamp(c.y + (FH / 2 - c.y) * 0.25, 2, FH - 2) };
  return pastMan(m, side, who, 12);
}

const pastMan = (m, side, who, extra) => {
  const c = m.f.p[side][m.carrier], d = m.f.p[other(side)][who], dir = side === 'home' ? 1 : -1;
  const nx = dir > 0 ? Math.max(d.x + dir * extra, c.x + 4) : Math.min(d.x + dir * extra, c.x - 4);
  return { x: clamp(nx, 1, FW - 1), y: clamp(d.y + (c.y >= d.y ? 1 : -1) * 3.5, 2, FH - 2) };
};

// The man most likely to spoil a 1-2 nobody was engaged for, and how much of a duel he can make of it.
export function wallRival(m, side) {
  const c = m.f.p[side][m.carrier], end = wallEnd(m, side, null);
  let best = null;
  m.f.p[other(side)].forEach((o, j) => {
    if (!j || !isAble(m, other(side), j)) return;
    const { d } = distToSegment(o, c, end);
    if (!best || d < best.d) best = { j, d };
  });
  return best?.j ?? null;
}
function wallGrip(m, side, who) {
  const { d } = distToSegment(m.f.p[other(side)][who], m.f.p[side][m.carrier], wallEnd(m, side, who));
  return clamp(1 - ((d - WALL.near) / (WALL.far - WALL.near)) * (1 - WALL.least), WALL.least, 1);
}

// How the return ball of a 1-2 comes down in the box: the partner plays it along the ground, and lifts it when
// somebody stands in its way. A skill can decide it.
export function wallHeight(m, side, partner, who, skill = null) {
  if (skill?.height) return skill.height;
  const from = m.f.p[side][partner], to = wallEnd(m, side, who);
  return m.f.p[other(side)].some((o, j) => j && j !== who && isAble(m, other(side), j) && distToSegment(o, from, to).d < 2.5) ? 'high' : 'low';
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

// ---- AI intent (opponent attack / defence) -----------------------------------------------------

// How likely (roughly, 0..1) a pass to `aim` is to get past the men in its path.
function openness(m, side, cmd, aim) {
  const from = m.f.p[side][m.carrier];
  const far = Math.max(1, dist(from, aim) / passRange(cmd, null));
  return passCutters(m, side, from, aim, cmd === 'long').reduce((v, o) => (o.over ? v : v * (1 - 0.8 * o.grip)), 1) / far ** 3;
}

// Ideas for a pass (AI and autopilot): every teammate, weighted by how open and how far forward he is.
export function passOptions(m, side, cmd) {
  const cp = attackP(side, m.f.p[side][m.carrier].x);
  return passTargets(m, side).map(({ p, i, pos }) => {
    const open = openness(m, side, cmd, defaultAim(m, side, i, cmd));
    const gain = clamp((attackP(side, pos.x) - cp) / 40, -0.6, 1);
    return { i, open, w: (0.05 + open * open) * (1 + gain) * (1 + passing(p) / 20) };
  });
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
// The answers the other side has to what the man on the ball does now.
export const countersFor = (m) => (m.recv ? RECEPTION_DEF : m.set ? SET_DEF[m.set.type] : m.open ? ['auto'] : ['tackle', 'intercept', 'block']);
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

export const setCmds = (m) => (m.set ? SET_ATK[m.set.type].filter((c) => c !== 'shoot' || canShoot(m)) : []);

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

function aiDefense(m, atk, rng) {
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

// ---- resolution --------------------------------------------------------------------------------

// team-wide power factor: coach buff, Hot Streak, Twelfth Man, more men than they have
const teamF = (T) => T.buff.mul * T.edge * (T.men ?? 1) * (T.hot > 0 ? 1.2 : 1);

// `target`: the partner of a 1-2.
function attackPower(A, c, cmd, skill, target, rng) {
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
function holdPower(A, c, cmd, skill, partner, rng) {
  return holdStat(c, cmd, partner) * SCALE.def * TACKLE.hold[cmd] * A.mods.mul(MODKEY[cmd]) * gutsF(c) * rng.range(0.8, 1.2) * teamF(A)
    * (skill ? 1 + (skillForce(A, skill) - 1) * TACKLE.skill : 1);
}

// Which stat a counter uses; bodies in the way of a ball read it (passes) or block it (shots).
export const DEF_STAT = { tackle: 'tac', press: 'tac', block: 'blk', air: 'blk', intercept: 'int' };
const defBase = (p, stat) => eff(p, stat) * SCALE.def;
const isGk = (p) => p?.stats.cat > 0;
const gkBase = (D, p) => eff(p, saveStat(p)) * SCALE.def * KEEPER_DUEL.power * D.mods.mul('gk') / D.mods.mul('def'); // the callers multiply by `def`

// whoever closes a shooter down still has to get his body in the way: Block, and no tackling skill (a TACKLE goes for him before he shoots)
export const defStat = (vsCmd, defCmd) => (SHOT_CMDS.includes(vsCmd) && defCmd !== 'tackle' ? 'blk' : DEF_STAT[defCmd === 'auto' ? IDEAL[vsCmd] : defCmd] ?? 'tac');

function defensePower(D, p, vsCmd, defCmd, dSkill, rng) {
  let v = (isGk(p) ? gkBase(D, p) : defBase(p, defStat(vsCmd, defCmd))) * D.mods.mul('def') * gutsF(p) * rng.range(0.8, 1.2) * teamF(D);
  const ideal = IDEAL[vsCmd] === defCmd;
  v *= ideal ? 1.2 : defCmd === 'auto' ? 1 : D.boss === 'phantom' ? 1.1 : 0.9;
  if (dSkill) v *= dSkill.mult * D.mods.mul('skillPower');
  if (D.boss === 'dribbleWall' && vsCmd === 'dribble') v *= 1.35;
  return v;
}

export function defaultAim(m, side, ti, cmd) {
  const pl = m.f.p[side][ti];
  const dir = side === 'home' ? 1 : -1;
  return { x: pl.x + dir * (cmd === 'long' ? 6 : 3), y: pl.y };
}

// What distance and angle leave of a shot. Full power up to `near` units from the goal, then `perUnit` less for each, never under
// `far`; `angle` = what the byline itself would cost. A skill feels a little less of the angle, a long-range skill little of the distance.
export const VIEW = { near: 14, perUnit: 0.017, far: 0.55, angle: 0.36, wide: 1.3, skill: 0.85, long: 0.3 };
export function viewOf(side, from, skill = null, A = null) {
  const dx = Math.max(1, 100 - attackP(side, from.x)), dy = Math.max(0, Math.abs(from.y - FH / 2) - (GOAL_Y1 - GOAL_Y0) * 0.375);
  const lost = Math.min(1 - VIEW.far, Math.max(0, Math.hypot(dx, dy) - VIEW.near) * VIEW.perUnit);
  const far = 1 - lost * (A?.mods.flag('longRange') ? 0 : skill?.zoneMin !== undefined ? VIEW.long : 1);
  const angle = 1 - VIEW.angle * Math.min(1, (Math.atan2(dy, dx) / (Math.PI / 2)) * VIEW.wide) * (skill ? VIEW.skill : 1);
  return { dist: far, angle, power: far * angle };
}

// The line a shot takes: the shooter picks the corner with the fewest bodies in the way. `men` are the
// opponents who can throw themselves at it, nearest to the shooter first (not the keeper, nor `skip`).
export function shotLane(m, side, skip = null) {
  const from = m.f.p[side][m.carrier];
  const D = teamOf(m, other(side));
  const lane = (y) => {
    const to = { x: fromP(side, 100), y };
    const len = Math.max(1, dist(from, to));
    const men = [];
    m.f.p[other(side)].forEach((o, j) => {
      if (j === 0 || j === skip || !isAble(m, other(side), j)) return;
      const { d, t } = distToSegment(o, from, to);
      const R = LANE.reach + LANE.spd * D.field[j].stats.spd + (alert(m) ? AUTO.lane : 0);
      if (d < R && t * len > 1.5) men.push({ idx: j, t, reach: 1 - 0.45 * (d / R) });
    });
    men.sort((a, b) => a.t - b.t);
    return { from: { x: from.x, y: from.y }, to, len, men, load: men.reduce((v, o) => v + o.reach, 0) };
  };
  const a = lane(FH / 2 - 3), b = lane(FH / 2 + 3);
  if (a.load !== b.load) return a.load < b.load ? a : b;
  return (m.carrier + m.turn) % 2 ? a : b;
}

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

function evalDribble(ctx, rng) {
  const { A, D, c, skill, def, dp } = ctx;
  if (A.mods.flag('freeDribble') && !A.dribbled) return { outcome: 'dribble_ok' };
  if (def.cmd === 'hold') return { outcome: 'dribble_ok' };
  const ap = attackPower(A, c, 'dribble', skill, null, rng);
  const dpow = defensePower(D, dp, 'dribble', def.cmd, ctx.dSkill, rng);
  return { outcome: ap > dpow ? 'dribble_ok' : 'dribble_fail' };
}

// TACKLE against anything but a dribble: it comes before the ball is played. ratio > 1: the man on the ball held him off, and what
// he had chosen goes on without the tackler (`ctx.beaten`).
function evalTackle({ A, D, c, cmd, skill, partner, def, dp, dSkill }, rng) {
  const ratio = holdPower(A, c, cmd, skill, partner, rng) / Math.max(0.1, defensePower(D, dp, cmd, 'tackle', dSkill, rng) * rng.range(1 - TACKLE.luck, 1 + TACKLE.luck));
  return { who: def.who, beaten: ratio > 1, ratio, tier: forceTier(ratio > 1 ? ratio : 1 / ratio) };
}

function evalWall(ctx, rng) {
  const { A, D, c, skill, def, dp, partner } = ctx;
  if (def.cmd === 'hold' || ctx.beaten != null) return { outcome: 'wall_ok' };
  const ap = attackPower(A, c, 'wall', skill, partner, rng);
  const dpow = defensePower(D, dp, 'wall', def.cmd, ctx.dSkill, rng) * (wallFree(ctx.m, ctx.side, def.who) ? wallGrip(ctx.m, ctx.side, def.who) : 0.85) * (def.cmd === 'tackle' ? 0.8 : 1); // (a tackle from here: he was too far away to go for the man)
  return { outcome: ap > dpow ? 'wall_ok' : 'wall_fail' };
}

// Opponents in the path of a pass from `from` to `land`, in the order the ball meets them:
// { j, t: where on the path, grip: 0..1 how well he can get at it, over: true when it is too high for him }.
// `reader`: who called INTERCEPT; `lunge`: he stands in a face-off, so he also goes after a ball that is played past him.
export function passCutters(m, side, from, land, lob, reader = null, lunge = false) {
  const D = teamOf(m, other(side));
  const len = Math.max(0.01, dist(from, land));
  const ux = (land.x - from.x) / len, uy = (land.y - from.y) / len;
  const out = [];
  m.f.p[other(side)].forEach((o, j) => {
    if (!isAble(m, other(side), j)) return;
    const goes = lunge && j === reader;
    if ((o.x - from.x) * ux + (o.y - from.y) * uy < (goes ? 0 : FLIGHT.ahead)) return; // beside or behind the passer
    const R = FLIGHT.reach + FLIGHT.spd * D.field[j].stats.spd + (j === reader ? FLIGHT.read : 0) + (alert(m) ? AUTO.reach : 0);
    const { d, t } = distToSegment(o, from, land);
    const h = lob ? lobHeight(t, len) : 0;
    const dl = dist(o, land), RL = R + FLIGHT.drop, far = FLIGHT.lunge.reach + FLIGHT.lunge.spd * D.field[j].stats.spd;
    if (d < R && h < 1) out.push({ j, t, grip: (1 - 0.45 * (d / R)) * (1 - FLIGHT.high * h) });
    else if (lob && dl < RL) out.push({ j, t: 1, grip: 1 - 0.45 * (dl / RL) });
    else if (goes && d < R + far && h < 1) out.push({ j, t, grip: (0.55 - (0.55 - FLIGHT.lunge.grip) * ((d - R) / far)) * (1 - FLIGHT.high * h), lunge: true });
    else if (d < R) out.push({ j, t, grip: 0, over: true });
  });
  return out.sort((a, b) => a.t - b.t);
}

function evalPass(ctx, rng) {
  const { m, side, A, D, c, cmd, skill, def, from, intended } = ctx;
  const P = m.f.p[side], Q = m.f.p[other(side)];
  const lob = isLob(cmd, skill);
  const maxR = passRange(cmd, skill);
  let aim = ctx.aim;
  const d0 = dist(from, aim);
  if (d0 > maxR) aim = { x: from.x + ((aim.x - from.x) * maxR) / d0, y: from.y + ((aim.y - from.y) * maxR) / d0 };
  aim = clampPitch(aim);
  const d = dist(from, aim);
  const sigma = d * Math.max(0.01, 0.085 - passing(c) * 0.004) * (lob ? 1.4 : 1) * (skill ? 0.5 : 1) * (cmd === 'lay' ? LAY.wild : 1) * (A.env?.[lob ? 'wildLob' : 'wildPass'] ?? 1);
  const land = clampPitch({
    x: aim.x + (rng.next() + rng.next() - 1) * sigma * 1.7,
    y: aim.y + (rng.next() + rng.next() - 1) * sigma * 1.7,
  });
  let ap = attackPower(A, c, cmd, skill, intended?.pl, rng) * (ctx.boost ?? 1), pace = 1;
  const k = FLIGHT.hold[cmd];

  // who stands in the path of the ball?
  const cands = passCutters(m, side, from, land, lob, def.cmd === 'intercept' ? def.who : null, ctx.faced).filter((o) => (def.cmd !== 'hold' || o.j !== def.who) && o.j !== ctx.beaten);
  const near = [];
  let cut = null;
  for (const cd of cands) {
    if (cd.over) { near.push({ idx: cd.j, t: cd.t, caught: false, over: true }); continue; }
    if (cut) break;
    const op = D.field[cd.j];
    const eng = cd.j === def.who;
    let v = (eng && isGk(op) ? gkBase(D, op) : defBase(op, 'int')) * D.mods.mul('def') * gutsF(op) * rng.range(0.8, 1.2) * teamF(D);
    const right = idealFor(m, cmd) === def.cmd;
    const read = right ? 1.2 : D.boss === 'phantom' ? 1.1 : 0.9;
    v *= eng ? read : 0.85 * (m.set ? read : def.cmd === 'auto' ? AUTO.cut : 1); // at a set piece the whole defence follows the call
    const own = eng ? ctx.dSkill : laneSkill(ctx, cd.j, 'intercept');
    if (own) v *= own.mult * D.mods.mul('skillPower');
    const used = eng ? null : own?.id ?? null;
    v *= cd.grip * (D.crowd ?? 1);
    if (v > ap * k) { cut = cd; near.push({ idx: cd.j, t: cd.t, caught: true, skillId: used }); }
    else { // he only gets a touch: the ball goes on, but slower, and the next one has an easier job
      const left = 1 - Math.min(1, v / (ap * k)) * (skill ? FLIGHT.skill : FLIGHT.plain) * (eng && def.cmd === 'block' ? LANE.called : 1);
      ap *= left;
      pace *= left;
      near.push({ idx: cd.j, t: cd.t, caught: false, skillId: used, left });
    }
  }
  const base = { aim, land, near, lob, through: !!skill?.through };
  if (cut) {
    const at = { x: from.x + (land.x - from.x) * cut.t, y: from.y + (land.y - from.y) * cut.t };
    return { ...base, outcome: 'pass_fail', cutIdx: cut.j, cutAt: at, why: 'cut' };
  }
  // loose ball: who gets there first?
  let team = { i: -1, t: 1e9 };
  P.forEach((o, i) => {
    if (i === m.carrier || !isAble(m, side, i)) return;
    let t = dist(o, land) / speedOf(A.field[i]);
    // a runner attacks a ball into the box harder than one into open play
    if (i === intended?.idx) t -= (skill?.through ? 0.8 : 0.35) + (inBox(side, land) && !m.set ? 0.6 : 0); // at a set piece the defence is waiting
    if (t < team.t) team = { i, t };
  });
  let opp = { j: -1, t: 1e9 };
  Q.forEach((o, j) => {
    if (!isAble(m, other(side), j) || j === ctx.beaten) return;
    let t = dist(o, land) / speedOf(D.field[j]) - (1 - pace) * FLIGHT.slow;
    if (near.some((n) => n.idx === j && !n.over)) t += 0.4;
    if (t < opp.t) opp = { j, t };
  });
  if (team.t <= opp.t + 0.15) return { ...base, outcome: 'pass_ok', recvIdx: team.i, late: team.t > 1.6 };
  return { ...base, outcome: 'pass_fail', cutIdx: opp.j, cutAt: land, why: 'loose' };
}

// The ball on its way to the keeper, through the engaged defender (when he goes for the block; `block` is
// his threshold) and everybody else in the lane. Returns the duels in order, what is left of the shot power
// and who blocked it, if anyone. ratio > 1: the ball won.
function runLane(ctx, shot, block, rng) {
  const { A, D, skill, def, dp, lane } = ctx;
  // the same boss bonuses the keeper duel applies count against the blocks
  const bossF = (A.boss === 'snipers' ? 1.3 : 1) * (A.boss === 'phantom' ? 1.1 : 1);
  const men = [...lane.men];
  if (block && dp && def.cmd !== 'hold') men.push({ idx: def.who, t: clamp(LANE.near / lane.len, 0.12, 0.5), eng: true });
  men.sort((a, b) => a.t - b.t);
  const duels = [];
  let sp = shot;
  for (const o of men) {
    const p = D.field[o.idx];
    const own = o.eng ? null : laneSkill(ctx, o.idx, 'block');
    let v;
    if (o.eng) v = defensePower(D, dp, ctx.cmd, def.cmd, ctx.dSkill, rng) * boxF(dp, ctx.reception);
    else v = defBase(p, 'blk') * D.mods.mul('def') * gutsF(p) * rng.range(0.8, 1.2) * teamF(D) * LANE.power * o.reach * (D.crowd ?? 1) * (own ? own.mult * D.mods.mul('skillPower') : 1) * (def.cmd === 'auto' ? AUTO.block : o.idx === def.who ? LANE.late : 1);
    v *= skill?.blockResist ?? 1;
    const ratio = (sp * bossF * (o.eng ? block : LANE.block)) / Math.max(0.1, v);
    const won = ratio >= 1;
    const left = won ? 1 - (1 / ratio) * (skill ? LANE.drain : LANE.plain) * (o.eng && def.cmd === 'block' ? LANE.called : 1) : 0; // what is left of the ball after him
    duels.push({ idx: o.idx, t: o.t, eng: !!o.eng, won, ratio, tier: forceTier(won ? ratio : 1 / ratio), skillId: own?.id ?? null, left });
    if (!won) return { duels, sp, blockIdx: o.idx };
    sp *= left;
  }
  return { duels, sp, blockIdx: null };
}

function evalShot(ctx, rng) {
  const { m, A, c, skill, def } = ctx;
  let sp = attackPower(A, c, 'shoot', skill, null, rng) * shotZoneMult(m.zone, skill) * ctx.view.power * ctx.clear;
  if (m.set) sp *= 1.15; // a dead ball: time to pick the spot
  if (def.cmd !== 'block' && def.cmd !== 'auto') sp *= 1.1;
  const run = runLane(ctx, sp, def.cmd === 'block' && !ctx.face && (m.set || dist(m.f.p[other(ctx.side)][def.who], ctx.from) < LANE.far) ? LANE.face : 0, rng); // a keeper blocks as a keeper: keeperDuel
  if (run.blockIdx !== null) return { outcome: 'shot_blocked', ...run };
  if (skill && rng.chance(classOf(skill).miss)) return { outcome: 'shot_miss', ...run };
  if (ctx.ask && !ctx.down && !ctx.face) return { outcome: 'shot_at_keeper', ...run, gkF: 1 };
  return { ...run, ...atKeeper(ctx, run.sp, 1, rng) };
}

// The keeper against what is left of the shot; some shots come twice.
function atKeeper(ctx, shot, gkF, rng) {
  const first = keeperDuel(ctx, shot, gkF, rng);
  return ctx.skill?.twin && !ctx.reception && first.outcome === 'shot_saved' ? keeperDuel(ctx, shot * ctx.skill.twin, gkF, rng) : first;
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

// The keeper comes out and meets the ball before the receiver has played it. `ap` = what the receiver puts
// into the duel. ratio > 1: the receiver was first.
function evalRush({ D, cmd, gk, gkSkill, rushD, reception }, ap, rng) {
  let v = eff(gk, 'pun') * RUSH.power * RUSH.vs[cmd] * clamp(RUSH.near - RUSH.far * (1 - RUSH.quick * (gk.stats.spd - 10)) * rushD, RUSH.min, RUSH.near) * boxF(gk, reception)
    * D.mods.mul('gk') * gutsF(gk) * rng.range(1 - RUSH.luck, 1 + RUSH.luck) * teamF(D);
  if (gkSkill) v *= gkSkill.mult * D.mods.mul('skillPower');
  const ratio = ap / Math.max(0.1, v);
  return { won: ratio > 1, ratio, tier: forceTier(ratio > 1 ? ratio : 1 / ratio) };
}

// Trap or dummy: beat the marker to the ball.
function evalControl(ctx, rng) {
  const { A, D, c, cmd, skill, def, dp } = ctx;
  const ap = attackPower(A, c, cmd, skill, null, rng) * ctx.boost;
  const rush = ctx.rush ? evalRush(ctx, ap / SCALE.dribble, rng) : null;
  if (rush && !rush.won) return { outcome: 'gk_clear', rush };
  if (!dp || def.cmd === 'hold') return { outcome: `${cmd}_ok`, rush };
  const dpow = defensePower(D, dp, cmd, def.cmd, ctx.dSkill, rng) * boxF(dp, ctx.reception);
  return { outcome: `${cmd}_${ap > dpow ? 'ok' : 'fail'}`, rush };
}

// A pass with the first touch: away before the keeper and the marker get to it, then a pass like any other.
function evalLay(ctx, rng) {
  const { m, side, A, D, c, skill, def, dp, from } = ctx;
  const ap = attackPower(A, c, 'lay', skill, null, rng) * ctx.boost;
  const rush = ctx.rush ? evalRush(ctx, ap / SCALE.lay, rng) : null;
  if (rush && !rush.won) return { outcome: 'gk_clear', rush };
  if (dp && def.cmd !== 'hold' && defensePower(D, dp, 'lay', def.cmd, ctx.dSkill, rng) * boxF(dp, ctx.reception) > ap * LAY.hold) {
    const o = m.f.p[other(side)][def.who], d = Math.max(0.01, dist(from, o)), k = Math.min(1, 1.5 / d);
    const at = { x: from.x + (o.x - from.x) * k, y: from.y + (o.y - from.y) * k };
    return { outcome: 'pass_fail', rush, aim: ctx.aim, land: ctx.aim, near: [{ idx: def.who, t: 0.05, caught: true }], lob: false, through: false, cutIdx: def.who, cutAt: at, why: 'cut' };
  }
  return { ...evalPass({ ...ctx, dSkill: null }, rng), rush };
}

// Header, volley or first-time shot.
function evalStrike(ctx, rng) {
  const { A, c, cmd, skill, dp } = ctx;
  const K = STRIKES[cmd];
  const sp = attackPower(A, c, cmd, skill, null, rng) * K.mult * ctx.view.power * ctx.clear * ctx.boost;
  const rush = ctx.rush ? evalRush(ctx, sp / K.mult, rng) : null;
  if (rush && !rush.won) return { outcome: 'gk_clear', rush };
  const run = { ...runLane(ctx, sp, K.block, rng), rush };
  if (run.blockIdx !== null) return { outcome: 'shot_blocked', ...run };
  if (rng.chance(Math.max(K.miss * (dp ? 1 : 0.75) * (skill ? 0.5 : 1), classOf(skill)?.miss ?? 0))) return { outcome: 'shot_miss', ...run };
  if (rush) return { outcome: 'shot_goal', ...run }; // nobody left in the goal
  if (ctx.ask && !ctx.down) return { outcome: 'shot_at_keeper', ...run, gkF: K.gk };
  return { ...run, ...keeperDuel(ctx, run.sp, K.gk, rng) };
}

// Defenders and keepers use their skills by themselves: the strongest of this type that they have the Guts for.
export const autoSkill = (T, p, type) => skillsOf(p).filter((s) => s.type === type && p.guts >= skillCost(T, s)).sort((a, b) => b.mult - a.mult)[0] ?? null;

// The same for a man in the path of the ball who is not in the face-off. Worked out once per exchange.
function laneSkill(ctx, idx, type) {
  const memo = (ctx.own ??= {});
  return (memo[type + idx] ??= { s: autoSkill(ctx.D, ctx.D.field[idx], type) }).s;
}

// `hand`: 'cat' (hold it) or 'pun' (beat it away) when somebody has chosen, else his better one.
function keeperDuel({ A, D, skill, gk, gkSkill, ready, reception, down, face, def, hand }, shot, gkF, rng) {
  if (down) return { outcome: 'shot_goal', keeper: null }; // nobody left to stop it
  let sp = shot;
  if (A.boss === 'snipers') sp *= 1.3;
  if (A.boss === 'phantom') sp *= 1.1;
  const by = hand ?? saveStat(gk);
  let gp = eff(gk, by) * SCALE.keeper * D.mods.mul('gk') * gutsF(gk) * rng.range(0.85, 1.15) * teamF(D) * gkF * boxF(gk, reception);
  if (gkSkill) gp *= gkSkill.mult * D.mods.mul('skillPower');
  if (by === 'pun') gp *= PALM;
  gp *= skill?.gkResist ?? 1;
  if (ready) gp *= HABIT.keeper;
  if (face) gp *= KEEPER_DUEL.shot * (def.cmd === 'block' ? 1.2 : D.boss === 'phantom' ? 1.1 : 0.9);
  if (D.boss === 'gkWall' && !skill) sp *= 0.8;
  let ratio = sp / Math.max(0.1, gp * KEEPER_EDGE);
  const miracle = ratio > 1 && rng.chance(miracleOdds(ratio));
  if (miracle) ratio = 0.95; // looks like the closest of saves
  const keeper = { by, won: ratio > 1, ratio, tier: forceTier(ratio > 1 ? ratio : 1 / ratio), miracle };
  if (keeper.won) return { outcome: 'shot_goal', keeper };
  if (!gkSkill?.hold && rng.chance(REBOUND[by] + A.mods.add('rebound'))) return { outcome: 'shot_rebound', keeper };
  return { outcome: 'shot_saved', keeper };
}

export const saveStat = (gk) => (eff(gk, 'pun') > eff(gk, 'cat') ? 'pun' : 'cat');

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

// The kick goes where it was aimed unless it misses; only a keeper who guessed the side can save it.
function evalPenalty({ A, D, c, cmd, def, gk, gkSkill }, rng) {
  const sho = eff(c, 'sho') * A.mods.mul('shoot') * gutsF(c);
  if (rng.chance(clamp(0.14 - sho * 0.007, 0.03, 0.12))) return { outcome: 'shot_miss' };
  if (def.cmd !== `dive_${cmd.slice(3)}`) return { outcome: 'shot_goal' };
  let gp = eff(gk, saveStat(gk)) * SCALE.keeper * D.mods.mul('gk') * gutsF(gk);
  if (gkSkill) gp *= gkSkill.mult * D.mods.mul('skillPower');
  return { outcome: rng.chance(clamp(0.5 + (gp - sho) * 0.04, 0.2, 0.85)) ? 'shot_saved' : 'shot_goal' };
}

export function evaluate(ctx, rng) {
  if (ctx.penalty) return evalPenalty(ctx, rng);
  if (ctx.reception && ctx.cmd === 'lay') return evalLay(ctx, rng);
  if (ctx.reception) return SHOT_CMDS.includes(ctx.cmd) ? evalStrike(ctx, rng) : evalControl(ctx, rng);
  // the order of an open-play exchange: 1. a tackle, 2. what the man on the ball has chosen, 3. those who wait for the ball (intercept, block, keeper)
  if (ctx.tackle) {
    const tackle = evalTackle(ctx, rng);
    if (!tackle.beaten) return { outcome: 'tackled', tackle };
    ctx.own ??= {}; // (shared with the copy)
    return { ...playBall({ ...ctx, beaten: ctx.def.who }, rng), tackle };
  }
  return playBall(ctx, rng);
}

function playBall(ctx, rng) {
  switch (ctx.cmd) {
    case 'dribble': return evalDribble(ctx, rng);
    case 'wall': return evalWall(ctx, rng);
    case 'pass': case 'long': return evalPass(ctx, rng);
    default: return evalShot(ctx, rng);
  }
}

// where everybody is before an exchange, and who lies on the ground (the animation must not get him up)
const snap = (m) => ({
  home: m.f.p.home.map((p) => ({ x: p.x, y: p.y, stun: p.stun })),
  away: m.f.p.away.map((p) => ({ x: p.x, y: p.y, stun: p.stun })),
});

function turnover(m, side, who, res) {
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

function updateEdge(m) {
  const lead = m.score.home - m.score.away;
  m.home.edge = lead < 0 && m.home.mods.flag('underdog') ? 1.15 : 1;
  m.away.edge = lead > 0 && m.away.mods.flag('underdog') ? 1.15 : 1;
  countMen(m);
}

function countMen(m) {
  const n = (T) => T.field.filter((p, i) => i && !p.off).length, h = n(m.home), a = n(m.away);
  const more = clamp((h - a) * MEN.each, -MEN.max, MEN.max);
  m.home.men = 1 + Math.max(0, more);
  m.away.men = 1 + Math.max(0, -more);
  m.home.crowd = m.away.crowd = Math.min(1, (8 / Math.max(1, h + a)) ** MEN.crowd);
}

// The ball goes behind off a defender: maybe a corner.
function cornerFrom(m, side, how, fromY, res, rng) {
  if (m.noSet || !rng.chance(CORNER[how])) return false;
  res.corner = true;
  res.lines.push('Behind for a CORNER!');
  awardSet(m, side, 'corner', { x: fromP(side, 99), y: fromY });
  return true;
}

// Positions are set after the exchange has been recorded, so the animation can still play out.
function awardSet(m, side, type, at) {
  m.set = { type, at, side };
}

// A challenge that might be a foul. Returns true if the referee stopped play.
function judge(m, ctx, won, res, rng) {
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
function setUp(m) {
  if (!m.set || m.set.marker !== undefined) return;
  const { side, type, at } = m.set;
  const { marker } = placeSetPiece(m, side, type, at);
  m.set.marker = marker;
  m.eng = marker;
}

// Men in the path of the ball who used a skill of their own pay for it.
function payLane(D, list, lines) {
  for (const { idx, skillId } of list) {
    if (!skillId) continue;
    const p = D.field[idx], s = skillOf(p, skillId);
    p.guts = Math.max(0, p.guts - skillCost(D, s));
    lines.push(`${p.name} uses ${s.name.toUpperCase()}!`);
  }
}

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

function resolveSave(m, choice, rng) {
  const ctx = saveCtx(m, choice), ev = evalSave(m, choice, rng, ctx), { res: was, fromY } = m.save;
  m.save = null;
  const res = { ...was, atGoal: false, lines: [...was.lines], logged: was.lines.length, outcome: ev.outcome };
  applyShot(m, ctx, { ...ev, resumed: true }, res, fromY, rng);
  return settle(m, ctx.side, res);
}

// ---- "do nothing" ----
// A defender may stay out of a face-off (never the keeper): no Guts, no stun, no foul. Whoever dribbles just runs on; a pass or a
// shot is up to the others.
export const canHold = (m) => m.poss === 'away' && !m.open && !m.set && !m.save && (m.recv ? m.recv.marker != null : m.eng > 0);
export const LET_GO = 1.6; // seconds before he may close the carrier down again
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

// Where a man is after a shot has met him: thrown back by its force, or with the ball at his feet (a hard one drives him back first).
function shotLanding(side, { from, to }, { t, won, tier }) {
  const dir = side === 'home' ? 1 : -1, x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t;
  const back = won ? 0.9 + THROW[tier] : tier ? 1.7 : 4.7, p = clamp(attackP(side, x + dir * back), 1, 98.5); // on the pitch, never in the net
  return { x: fromP(side, p), y: clamp(y + (won ? (y >= 16 ? 1 : -1) * tier * 1.2 : 0), 0.5, FH - 0.5) };
}

// ... and the keeper who has stopped it, in front of his line
const keeperAt = (side, lane) => {
  if (!lane) return { x: fromP(side, 99), y: FH / 2 };
  const u = Math.max(0.5, 1 - 5 / Math.max(2, dist(lane.from, lane.to) - 1.2)); // he meets it 5 units off his line (shot_timeline.js)
  return { x: fromP(side, 99), y: lane.from.y + (lane.to.y - lane.from.y) * u };
};

// Consequences of a shot (normal or first-time): block, miss, goal, rebound or save.
function applyShot(m, ctx, ev, res, fromY, rng) {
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

function resolveReception(m, side, atk, def, rng) {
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

// After a completed pass: does the receiver have to play it in the air / first time?
// `height`: how it arrives, `serve`: what a cross skill adds to the receiver.
// `laid`: it was laid off by somebody who had to play it at once himself.
function openReception(m, side, height, serve = 1, laid = false) {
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
function waitForTouch(m, res) {
  res.reception = m.recv.height;
  m.eng = m.recv.marker;
  m.open = false;
  return res;
}

// Where a man ends who throws himself from `from` at a ball that passes `at`: just short of it (also used by the animation).
export const STRETCH = 1.4;
export function stretch(from, at) {
  const d = Math.max(0.01, dist(from, at)), k = Math.min(STRETCH, d) / d;
  return clampPitch({ x: at.x + (from.x - at.x) * k, y: at.y + (from.y - at.y) * k });
}
// Where everybody ends up is decided here, and the animation takes them there: nobody walks back to where he stood before (user's wish).
export const THROW = [0, 2.5, 7, 12]; // how far a man flies whom a shot beats, by force tier
export const FELLED = { charge: 6, sweep: 4, slide: 3 }; // ... and one who is tackled in a dribble, by the look of the skill (1.5 without one)
export const HOP = { lunge: 2.2, wall: 6 }; // how far a man goes after a ball he cannot get to; at most after a 1-2
const toward = (a, b, d) => { const l = Math.max(0.01, dist(a, b)), k = d / l; return clampPitch({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }); };
// The two men of a face-off after they have charged at each other (or after a tackle on a man who stood still, `still`).
export function clashSpots(car, def, { still = false, look = null } = {}) {
  const away = (p, from, d) => { const l = Math.max(0.01, dist(p, from)); return { x: p.x + ((p.x - from.x) / l) * d, y: p.y + ((p.y - from.y) / l) * d }; };
  const mid = { x: (car.x + def.x) / 2, y: (car.y + def.y) / 2 }, d = Math.max(0.01, dist(car, def));
  const C = still ? car : away(mid, def, 1.5), D = still ? toward(def, car, Math.max(0, d - 1.6)) : away(mid, car, 1.5);
  return { car: clampPitch(still ? away(C, def, 2) : away(C, def, FELLED[look] ?? 1.5)), def: clampPitch(!still && (look === 'slide' || look === 'sweep') ? toward(D, C, 3) : D), beaten: clampPitch({ x: D.x, y: D.y - (car.y >= def.y ? 1 : -1) }) };
}
// The first ball of a 1-2 goes past the defender here; how far he gets to it, and whether he had it.
export function wallSpots(car, mate, def) {
  const at = { x: car.x + (mate.x - car.x) * 0.6, y: car.y + (mate.y - car.y) * 0.6 };
  return { at, reach: toward(def, at, Math.min(HOP.wall, dist(def, at) * 0.8)) };
}
// ... and a tackler who was held off: past the man he went for, on the ground.
function slidePast(from, man) {
  const d = Math.max(0.01, dist(from, man));
  return clampPitch({ x: man.x + ((man.x - from.x) / d) * 1.8, y: man.y + ((man.y - from.y) / d) * 1.8 });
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

function resolveExchange(m, side, atk, def, rng) {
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

function settle(m, side, res) {
  if (res.goal) placeKickoff(m, other(side));
  else if (!m.set) syncZone(m);
  m.eng = null;
  m.open = false;
  resetPress(m);
  if (!m.set && !m.live) snapFormation(m);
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

export function substitute(m, side, fieldIdx, benchIdx) {
  const T = teamOf(m, side);
  if (!T.bench[benchIdx] || !T.field[fieldIdx]) return false;
  return swapInTeam(T, fieldIdx, T.field.length + benchIdx).ok;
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
