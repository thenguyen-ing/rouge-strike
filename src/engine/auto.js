// Auto Mode: the AI plays the user's team in a real match (`m.auto`, switched by the match screen at any moment). Pure logic.
// It makes the choices the user would make, one at a time, and hands them to the same `step`: nothing here changes a match, except the
// coach, so an exchange that has been decided is never touched by the switch.
// It knows what the player can see and no more: with the ball it thinks like the opponents (`aiChoose`), without it it reads the tell and
// the odds on the cards (preview.js). (`autoChoice` in ai.js is something else: the simple, repeatable bot of the simulations.)
import { aiChoose, canShoot, canHold, countersFor, saveSkills, saveStat, useCoach, inBox } from './match.js';
import { estimateDefense, estimateSave } from './preview.js';
import { isStunned } from './rules.js';

// `iq`: between an ordinary team and an elite, see pickIdea: a player who reads the game does better. `luck`: how much his judgement of a counter wavers. `goal` / `foul` / `penalty` / `guts`: what a goal
// against, a foul, a foul in his own box and a point of Guts take off the worth of a counter; `loose`: a save that comes back into play.
export const AUTO_MODE = { iq: 0.35, luck: 0.12, goal: 0.6, foul: 0.15, penalty: 0.7, guts: 0.004, loose: 0.3, tired: 0.6 };

// With the ball, in a face-off, at a set piece or for a ball in the box.
export const autoAttack = (m, rng) => aiChoose(m, rng, { iq: AUTO_MODE.iq });

// With the ball and nobody in front of him: what he plays now, or null = he runs on. Sets `m.open` like aiInitiate.
export function autoInitiate(m, rng, must = false) {
  if (m.poss !== 'home' || m.phase !== 'play' || m.recv || m.set || m.save) return null;
  m.open = true;
  const choice = aiChoose(m, rng, { iq: AUTO_MODE.iq, must, free: true });
  m.eng = null;
  if (choice.cmd !== 'dribble' && (choice.cmd !== 'shoot' || canShoot(m))) return choice;
  m.open = false;
  return null;
}

// Without the ball: the counter with the best odds, by the same numbers as on the cards.
export function autoDefend(m, rng) {
  const keeper = !m.recv ? [undefined] : isStunned(m, 'home', 0) ? ['stay'] : ['rush', 'stay'];
  const cmds = m.recv && m.recv.marker == null ? ['press'] : [...countersFor(m), ...(canHold(m) ? ['hold'] : [])];
  const foul = inBox('away', m.f.p.away[m.carrier]) ? AUTO_MODE.penalty : AUTO_MODE.foul;
  let best = null;
  for (const gk of keeper) for (const cmd of cmds) {
    const e = estimateDefense(m, cmd, { gk: gk ?? 'stay' });
    const v = e.stop - AUTO_MODE.goal * e.goal - foul * e.foul - AUTO_MODE.guts * e.cost + rng.range(-AUTO_MODE.luck, AUTO_MODE.luck);
    if (!best || v > best.v) best = { v, choice: { cmd, gk } };
  }
  return best.choice;
}

// A shot in front of our keeper (`m.save`).
export function autoSave(m) {
  const by = saveStat(m.home.field[0]) === 'pun' ? 'punch' : 'catch';
  const all = [{ cmd: 'catch' }, { cmd: 'punch' }, ...saveSkills(m).filter((s) => s.ok).map(({ skill, cost }) => ({ cmd: by, skillId: skill.id, cost }))];
  const worth = ({ cost = 0, ...choice }) => { const e = estimateSave(m, choice); return e.stop - AUTO_MODE.loose * e.loose - AUTO_MODE.guts * cost; };
  const { cost, ...choice } = all.map((c) => ({ c, v: worth(c) })).sort((a, b) => b.v - a.v)[0].c;
  return choice;
}

// Once per half: the coach when his help fits the moment, and in any case before the half is over. True if he was called.
export function autoCoach(m) {
  const T = m.home;
  if (!T.coach || T.coachUsed || m.phase !== 'play') return false;
  const men = T.field.filter((p) => !p.off), fresh = men.reduce((s, p) => s + p.guts / p.maxGuts, 0) / men.length, mine = m.poss === 'home';
  const now = { pep: fresh < AUTO_MODE.tired, tactician: mine && m.zone >= 2, mind: !mine && m.zone >= 1, decoy: mine && m.zone >= 1 }[T.coach];
  return (now || m.turn >= m.tph - 4) && useCoach(m, 'home');
}

// Half time: attack when behind, sit on a lead, else the first plan (also used by the bot).
export const pickTalk = (m, ids) => (m.score.home > m.score.away ? ids.find((id) => id === 'lock_up') : null) ?? ids[0];
