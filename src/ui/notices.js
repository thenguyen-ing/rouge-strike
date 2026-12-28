// What an exchange has to tell you, and how loudly. Pure: only the rules, the drawing is in match_hud.js. There is one place for news,
// the lower third, and one exchange at a time, so two notices can never share the screen.
//   rank 3 = everything stops for it (a goal, a save against or with a skill), 2 = something was won or lost, 1 = the ball went on.
// Tones: goal, attack, defend (solid), warn (a foul, something went wrong).
import { SKILLS } from '../data/skills.js';
import { kindOf } from '../data/skill_kinds.js';

// exact words the choreography found for this very outcome; the others get the word of the event
const KEEP = new Set(['GOAL! THROUGH THE NET!', 'HELD ON THE LINE!', 'TIPPED BEHIND!', 'PARRIED!', 'ROUND THE KEEPER!', 'CHEST TRAP!', 'PUNCHED CLEAR!', 'KICKED CLEAR!', 'THROUGH BALL!']);

const EVENTS = { // outcome: [title, icon, tone, rank, did the attack get what it wanted]
  tackled: ['TACKLE!', 'tackle', 'defend', 2, false], dribble_ok: ['PAST HIM!', 'dribble', 'attack', 2, true], dribble_fail: ['TACKLE!', 'tackle', 'defend', 2, false],
  wall_ok: ['ONE-TWO!', 'wall', 'attack', 2, true], wall_fail: ['INTERCEPTION!', 'intercept', 'defend', 2, false],
  pass_ok: ['PASS!', 'pass', 'attack', 1, true], pass_fail: ['LOOSE BALL!', 'pass', 'warn', 2, false],
  shot_goal: ['GOAL!', 'shoot', 'goal', 3, true], shot_saved: ['SAVE!', 'save', 'defend', 2, false], shot_rebound: ['PARRIED!', 'save', 'attack', 2, true],
  shot_blocked: ['BLOCK!', 'block', 'defend', 2, false], shot_miss: ['WIDE!', 'shoot', 'warn', 2, false],
  trap_ok: ['CONTROLLED!', 'low', 'attack', 1, true], trap_fail: ['TACKLE!', 'tackle', 'defend', 2, false], dummy_ok: ['DUMMY!', 'dribble', 'attack', 2, true], dummy_fail: ['TACKLE!', 'tackle', 'defend', 2, false],
  gk_clear: ['CLEARED!', 'rush', 'defend', 2, false], foul: ['FOUL!', 'tackle', 'warn', 2, false],
};

// The notice of a decided exchange, seen from your side: `good` = it went your way.
export function noticeOf(m, res, label = '') {
  const e = EVENTS[res.outcome];
  if (!e) return null;
  let [title, icon, tone, rank, won] = e;
  const home = res.side === 'home', D = home ? 'away' : 'home', foul = res.outcome === 'foul';
  const att = m[res.side].field[res.carrierIdx], keeper = icon === 'save' || icon === 'rush', against = foul ? res.foul?.by : keeper ? 0 : res.blockIdx ?? res.cutIdx ?? res.defIdx;
  const def = against == null ? null : m[D].field[against];
  if (res.outcome === 'pass_fail' && res.cutIdx != null) { title = 'INTERCEPTION!'; icon = 'intercept'; tone = 'defend'; }
  if (KEEP.has(label)) title = label;
  if (res.outcome === 'shot_goal' && !home) title = 'THEY SCORE!';
  const sk = SKILLS[won ? res.skillId : keeper ? res.gkSkillId : res.dSkillId] ?? null; // the skill of the one who came out on top
  if (res.outcome === 'trap_ok' && res.height === 'high') icon = 'high';
  if (sk) icon = kindOf(sk);
  if (res.outcome === 'shot_saved' && (sk || res.skillId)) rank = 3; // a skill was needed, or was not enough
  const good = foul ? home : won === home; // the side with the ball gets the free kick
  const first = won || !def || foul || res.outcome === 'shot_miss'; // else the defender, who won, comes first
  const ball = m.poss === 'home';
  // what it leaves you with, which is not always the same as who won it: `gain` = good news
  const gain = res.corner || foul ? home : ball || good;
  const verdict = res.outcome === 'shot_goal' ? '' : res.corner ? 'Corner' : foul ? (res.foul?.penalty ? 'Penalty' : 'Free kick') : good && !ball ? 'Danger over' : ball ? (home ? 'You keep the ball' : 'You win the ball') : home ? 'You lose the ball' : 'They keep the ball';
  return { title, icon, tone, rank, good, side: foul || !first ? D : res.side, who: (foul ? def : first ? att : def)?.name ?? '', foe: (res.outcome === 'pass_ok' ? null : foul ? att : first ? def : att)?.name ?? '', skill: sk?.name ?? '', verdict, gain };
}

// The goals in the log, in order: { home: [{ name, n }], away: [...] }
export function scorersOf(m) {
  const out = { home: [], away: [] };
  for (const l of m.log ?? []) {
    const name = /GOAL!! (.+?) scores/.exec(l)?.[1];
    if (!name) continue;
    const side = [...m.home.field, ...(m.home.bench ?? [])].some((p) => p.name === name) ? 'home' : 'away', old = out[side].find((s) => s.name === name);
    if (old) old.n++; else out[side].push({ name, n: 1 });
  }
  return out;
}
