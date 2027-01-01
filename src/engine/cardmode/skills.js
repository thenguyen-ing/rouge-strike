// Card mode: reads the skills (data/cardskills.js). The rules ask for a key, never for a skill by name.
import { SKILLS, BOSS_RULES } from '../../data/cardskills.js';

export const skillsOf = (m) => m.skills ?? [m.skill];
// the skills of a man that have this key: [id, value]
export const traits = (m, key) => skillsOf(m).filter((s) => SKILLS[s][key] !== undefined).map((s) => [s, SKILLS[s][key]]);
export const trait = (m, key) => traits(m, key)[0]?.[1];
export const idOf = (m, key) => traits(m, key)[0]?.[0] ?? null;
export const sum = (m, key) => traits(m, key).reduce((a, [, v]) => a + v, 0);
export const rule = (T, key) => BOSS_RULES[T.rule]?.[key]; // what the whole team of a boss has
export const judges = (m, when) => traits(m, 'judge').filter(([, j]) => j.when === when);
const fits = (rule, c) => rule.suits?.includes(c.suit) || rule.types?.includes(c.type) || c.n <= (rule.max ?? 0);
// may one of `men` play card `c` as `type`, thanks to a skill?
export const turnsInto = (men, c, type) => c.type !== type && men.some((m) => traits(m, 'as').some(([, a]) => a[type] && fits(a[type], c)));
// ... and who of them, with which skill: [man, id]
export const turner = (men, c, type) => { for (const m of men) { const t = traits(m, 'as').find(([, a]) => a[type] && fits(a[type], c)); if (t) return [m, t[0]]; } return null; };
// the skill with which he simply stops this Shoot
export const holder = (m, c) => traits(m, 'hold').find(([, h]) => h.suit === c.suit || c.n <= (h.max ?? 0) || c.n >= (h.min ?? 99))?.[0] ?? null;
// nobody can stop this card when he plays it
export const unstoppable = (m, c, as) => traits(m, 'sure').some(([, s]) => s.type === as && s.suits.includes(c.suit));

// ---- learning ----
export const SLOTS = 3; // the one he comes with, and two more
// Why he cannot learn it (null = he can). A keeper never has the ball.
export function whyNotLearn(skill, pos, own) {
  if (own.includes(skill)) return 'He has it already';
  if (pos === 'GK' && SKILLS[skill].when === 'ball') return 'A keeper never runs with the ball';
  return null;
}
