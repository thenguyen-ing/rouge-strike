// Card mode: reads the skills (data/cardskills.js) and the rules of a boss (data/cardbosses.js). The rules ask for a key, never for a skill by name.
import { SKILLS } from '../../data/cardskills.js';
import { BOSS_SKILLS } from '../../data/cardbosses.js';
import { isCurse } from '../../data/cardmode.js';

// What a man can do now. off: 'all' (switched off) | 'own' (only what he has learnt); lent, copy: a skill he has for a while. Everything that asks for a skill goes through here.
export function skillsOf(m) {
  const L = m.skills ?? [m.skill];
  if (!m.off && !m.lent && !m.copy) return L;
  if (m.off === 'all') return [];
  return [...new Set([...(m.off === 'own' ? L.filter((s) => s !== m.skill) : L), m.lent, m.copy])].filter(Boolean);
}
// the skills of a man that have this key: [id, value]
export const traits = (m, key) => skillsOf(m).filter((s) => SKILLS[s][key] !== undefined).map((s) => [s, SKILLS[s][key]]);
export const trait = (m, key) => traits(m, key)[0]?.[1];
export const idOf = (m, key) => traits(m, key)[0]?.[0] ?? null;
export const sum = (m, key) => traits(m, key).reduce((a, [, v]) => a + v, 0);
// What the whole team of a boss has: the id of the rule with this key (one that comes late only works then), and its value
export const ruleId = (T, key) => T.rules.find((id) => BOSS_SKILLS[id][key] !== undefined && T.hp <= (BOSS_SKILLS[id].late ?? 99)) ?? null;
export const rule = (T, key) => BOSS_SKILLS[ruleId(T, key)]?.[key];
export const judges = (m, when) => traits(m, 'judge').filter(([, j]) => j.when === when);
// `against` = the card that is answered
const fits = (rule, c, against) => rule.suits?.includes(c.suit) || rule.types?.includes(c.type) || c.n <= (rule.max ?? 0) || !!(rule.same && against && against.suit === c.suit);
// may one of `men` play card `c` as `type`, thanks to a skill?
export const turnsInto = (men, c, type, against) => c.type !== type && !isCurse(c) && men.some((m) => traits(m, 'as').some(([, a]) => a[type] && fits(a[type], c, against)));
// ... and who of them, with which skill: [man, id]
export const turner = (men, c, type, against) => { for (const m of men) { const t = traits(m, 'as').find(([, a]) => a[type] && fits(a[type], c, against)); if (t) return [m, t[0]]; } return null; };
// the skill with which he simply stops this Shoot; `last` = suit of the last Shoot at this goal
export const holder = (m, c, last = null) => traits(m, 'hold').find(([, h]) => h.suit === c.suit || c.n <= (h.max ?? 0) || c.n >= (h.min ?? 99))?.[0] ?? (c.suit === last ? idOf(m, 'repeat') : null);
// nobody can stop this card when he plays it
export const unstoppable = (m, c, as) => traits(m, 'sure').some(([, s]) => s.type === as && s.suits.includes(c.suit));

// ---- learning ----
export const SLOTS = 4; // the one he comes with, and three more
// Why he cannot learn it (null = he can). `team` = what anybody in the team knows: a team never has a skill twice (user's rule, 2027-01-01). A keeper never has the ball.
export function whyNotLearn(skill, pos, own, team = own) {
  if (own.includes(skill)) return 'He has it already';
  if (team.includes(skill)) return 'A teammate has it';
  if (pos === 'GK' && SKILLS[skill].when === 'ball') return 'A keeper never runs with the ball';
  if (SKILLS[skill].only && SKILLS[skill].only !== pos) return 'Only for a keeper';
  return null;
}
// Skills that gave way to others (2027-01): a run on disk may still know the old names
export const RENAMED = { comeback: 'underdog', fulltank: 'wrestler', colourrush: 'provoke', buildup: 'cardsharp', nothingtolose: 'coolhead', lastditch: 'enforcer', pair: 'staredown' };
