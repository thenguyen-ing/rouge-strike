// Words, numbers and places every part of the match screen shares. No state.
import { D } from '../theme.js';
import { COACHES } from '../../data/coaches.js';
import { px, py } from '../pitch.js';
import { view } from '../renderer.js';

// Speed of the running game: field seconds per real second. Everything on the pitch (runs, AI decisions,
// stun, the idle clock) slows down together, so it changes the pace but not the balance.
export const PACE = 0.6;

// the coach card says what it does: short effect on the card, the full line underneath
export const coachItem = (m) => ({ id: 'coach', text: 'COACH', right: COACHES[m.home.coach]?.short, disabled: !m.home.coach || m.home.coachUsed, why: 'NO COACH ABILITY LEFT' });
export const coachText = (id) => `${COACHES[id].name}: ${COACHES[id].desc.replace('Active: ', '')}`;

export const SKIP_HOLD = 0.6; // seconds to hold before an animation or a cutscene is skipped
// Auto Mode is for watching: seconds until the AI answers. Just a beat, there is no menu to read.
export const AUTO_WAIT = { ready: 0.6, atk: 0.25, skill: 0.25, aim: 0.25, wallpick: 0.25, def: 0.25, save: 0.2, talk: 1.2, half: 1.4 };
export const WATCH_Y = 32; // ... and the pitch moves down to the middle of the screen, which it has for itself
export const AUTO_BOX = { get x() { return view.l + 7; }, y: 22, w: 62, h: 12 }; // the switch, under the scoreboard
export const STRIP_HOLD = 0.35; // seconds a finger rests on the names until all stats show

export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp01 = (k) => Math.max(0, Math.min(1, k));
export const ease = (k) => k * k * (3 - 2 * k);
export const pct = (v) => `${Math.round(v * 100)}%`;
// ring around an opponent who can get to the ball: thicker and stronger the likelier it is
export const threat = (r, pl, p) => {
  const rad = 9 + p * 4;
  for (let k = 0; k <= Math.min(4, p * 8); k++) r.circle(px(pl.x), py(pl.y) - 2, rad + k * 0.7, `rgba(255,80,60,${0.45 + p * 0.5})`, false);
};
export const pctColor = (v) => (v >= 0.6 ? D.green : v >= 0.35 ? D.gold : D.red);
export const CMD_NAME = { dribble: 'DRIBBLE', pass: 'SHORT PASS', long: 'LONG PASS', wall: 'ONE-TWO', shoot: 'SHOOT', tackle: 'TACKLE', intercept: 'INTERCEPT', block: 'BLOCK',
  header: 'HEADER', volley: 'VOLLEY', lay: 'FIRST-TIME PASS', first: 'FIRST-TIME SHOT', dummy: 'DUMMY', trap: 'TRAP', air: 'AIR DUEL', press: 'CLOSE DOWN',
  rush: 'COME OUT', stay: 'STAY ON HIS LINE', hold: 'DO NOTHING', catch: 'CATCH', punch: 'PUNCH',
  pk_top: 'TOP CORNER', pk_mid: 'DOWN THE MIDDLE', pk_bot: 'BOTTOM CORNER', dive_top: 'DIVE TOP', dive_mid: 'STAY CENTRAL', dive_bot: 'DIVE BOTTOM' };
// the defence's calls at a set piece
const SET_NAME = {
  freekick: { block: 'SET THE WALL', intercept: 'MARK RUNNERS' },
  corner: { air: 'PACK THE BOX', intercept: 'WATCH SHORT' },
};
// a keeper in a face-off: his three answers
const GK_NAME = { tackle: 'STOP THE DRIBBLE', intercept: 'STOP THE PASS', block: 'STOP THE SHOT' };
export const nameOf = (m, cmd) => SET_NAME[m.set?.type]?.[cmd] ?? (m.eng === 0 && !m.recv && !m.set ? GK_NAME[cmd] : null) ?? CMD_NAME[cmd];
// the sign on a command card: the same one its skills have
export const CMD_KIND = { dribble: 'dribble', pass: 'pass', long: 'pass', lay: 'pass', wall: 'wall', shoot: 'shoot', first: 'shoot', header: 'high', volley: 'high', dummy: 'dribble', trap: 'low', tackle: 'tackle', press: 'tackle', intercept: 'intercept', block: 'block', air: 'air', rush: 'rush', catch: 'save', punch: 'rush', stay: 'save', pk_top: 'shoot', pk_mid: 'shoot', pk_bot: 'shoot', dive_top: 'save', dive_mid: 'save', dive_bot: 'save' };
export const SET_TITLE = { freekick: 'FREE KICK', corner: 'CORNER', penalty: 'PENALTY' };
export const SET_HELP = {
  shoot: 'Strike it at goal from the dead ball.',
  pass: 'Play it short along the ground.',
  long: 'Swing it in. A ball into the box arrives HIGH: header or volley.',
};
export const SHORT = { dribble: 'dribble', pass: 'pass', long: 'long pass', wall: '1-2', shoot: 'shot', header: 'header', volley: 'volley', first: 'first time', lay: 'pass', dummy: 'dummy', trap: 'trap', pk_top: 'top', pk_mid: 'middle', pk_bot: 'bottom' };
export const RECV_HELP = {
  header: 'Attack it with the head. Quick and hard to block: Shot and some Block, both with Power.',
  volley: 'Hit it out of the air. Very powerful, but easy to put wide.',
  first: 'Shoot before he settles. The keeper has little time.',
  lay: 'Pass it on with the first touch. Short range, less exact. In the box the next man can shoot, but not pass it on again.',
  dummy: 'Let it run through your legs and leave the marker behind.',
  trap: 'Bring it down and keep the ball. Slow: a keeper who comes out gets there first.',
  rush: 'Your keeper clears it first. Good for a close ball; if he is late, the goal is empty.',
  stay: 'Your keeper waits for the shot. Your marker has to win the ball.',
  air: 'Jump with him. Beats a HEADER.',
  block: 'Get in the way. Beats a VOLLEY and anything played FIRST TIME.',
  press: 'Stick to him. Beats a TRAP and a DUMMY.',
};

export const HOLD_HELP = 'Stay out of it: no Guts, no stun. If he dribbles he just runs on; a pass or a shot is up to the others.';
// the keeper in front of a shot
export const SAVE_HELP = {
  catch: 'Hold it with both hands (Catch). It rarely comes back into play.',
  punch: 'Beat it away (Punch). A little stronger, but it often stays in play or goes behind for a corner.',
  skill: 'Use one of his saving skills. It costs Guts.',
};

// how well they know a skill shot (readLevel)
export const KNOWN = ['A surprise: they have not seen this shot lately. It has its full bonus.', 'They have seen it: 75% of its bonus is left.', 'They know it: half of its bonus is left.', 'They have worked it out: 25% of its bonus is left. Try something else.'];
// why a shot is weaker from here, or null
export const viewNote = (v) => { if (!v || v.power > 0.95) return null; return `${v.angle < v.dist ? 'Narrow angle' : 'Long range'} -${Math.round((1 - v.power) * 100)}%`; };
export const hlOf = (list) => Object.fromEntries(list.filter(([k]) => k !== 'skill'));

// The lower third of the screen: name plate, one line of facts, then the cards.
export const PLATE_Y = 186, PLATE_H = 23, INFO_Y = 211, CARD_Y = 226;
export const NEXT = { x: 336, y: 238, w: 132, h: 25 }; // on, after full time
export const DUEL_Y = PLATE_Y - 15; // top of the name plates in a face-off: one more line, for the stats of both players
