// The tuning numbers and small shared helpers of a match. No rules: those are in the files beside this one.
import { eff } from '../../data/stats.js';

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
export const HABIT = { keep: 5, weight: 1, keeper: 1.1 };
export const MERCY = 4; // the referee ends the match when you lead by this many

export const PEN_W = [0.4, 0.2, 0.4]; // how often each side of the goal is picked (top, middle, bottom)
export const CORNER = { blocked: 0.28, saved: 0.12, punched: 0.28, cut: 0.2 }; // chance the ball goes behind for a corner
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
export const alert = (m) => m.open && !m.recv && !m.set;
// Numbers on the pitch. Every man more than the other side has is worth `each` of power to the whole team. With
// more bodies around (`crowd`: from 8 outfield players on), each one covers a little less, so goals do not dry up.
export const MEN = { each: 0.04, max: 0.12, crowd: 0.6 };
// What the numbers of data/stats.js are multiplied by, per kind of duel.
export const SCALE = { dribble: 1.4, pass: 1.32, long: 1.06, wall: 1.32, lay: 1.32, def: 1.32, keeper: 1.12 };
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
export const ATTACK_TYPES = ['shoot', 'pass', 'dribble'];
export const ATK_CMDS = ['dribble', 'pass', 'long', 'wall', 'shoot'];

export const teamOf = (m, s) => (s === 'home' ? m.home : m.away);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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

export const saveStat = (gk) => (eff(gk, 'pun') > eff(gk, 'cat') ? 'pun' : 'cat');
export const LET_GO = 1.6; // seconds before he may close the carrier down again
