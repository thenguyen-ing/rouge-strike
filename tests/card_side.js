// Card mode: a side of five men who all have skills, with a deck of 40. The run has only one Ace, but the rules know no limit: this way all skills and what a boss
// has come up against each other. skills = what they come with (keeper first), learned = { seat: [more] }.
import { GENERALS, SKILLS, STAGES } from '../src/data/cardmode.js';
import { SKILL_IDS } from '../src/data/cardskills.js';
import { BOSSES } from '../src/data/cardbosses.js';
import { makeRng } from '../src/rng.js';
import { packOf, posOf } from '../src/engine/cardmode/cards.js';
import { whyNotLearn } from '../src/engine/cardmode/skills.js';

export const five = (skills, learned = {}, more = {}) => ({ name: 'T', hp: 3, formation: '1-2-1', deck: skills.flatMap(packOf), men: skills.map((s, i) => ({ ...GENERALS.find((g) => g.skill === s), skills: [s, ...(learned[i] ?? [])] })), ...more });
// five men of chance who know `n` skills more each
export function anyFive(seed, n, formation = '1-2-1', more = {}) {
  const rng = makeRng(seed), pos = posOf(formation), skills = [], learned = {}; for (const p of pos) skills.push(rng.pick(GENERALS.filter((g) => g.pos === p && !skills.includes(g.skill))).skill);
  skills.forEach((s, i) => { learned[i] = []; for (let k = 0; k < n; k++) { const team = [...skills, ...Object.values(learned).flat()]; learned[i].push(rng.shuffle(SKILL_IDS).find((q) => !whyNotLearn(q, SKILLS[s].pos, [s, ...learned[i]], team))); } });
  return five(skills, learned, { formation, ...more });
}
// what stands against you in stage `st`, as hard as there, with the rules of a boss
export const rivalFive = (kind, st, seed) => { const b = kind === 'boss' ? BOSSES[st][seed % 3] : null; return anyFive(seed + 999, st, b?.formation ?? '1-2-1', { hp: STAGES[st].hp[kind], cap: 4, rules: b?.rules ?? [], captain: b?.captain ?? 0 }); };
