// Card mode: the teams you meet. A place on the map always has the same rival (seed of the run + id of the place), so the map can show him.
import { makeRng, hashSeed } from '../../rng.js';
import { STAGES, CAP, FORMATIONS, AREA_POS, GENERALS, RARES, EXTRA_HP } from '../../data/cardmode.js';
import { SKILL_IDS } from '../../data/cardskills.js';
import { BOSSES } from '../../data/cardbosses.js';
import { packOf } from './cards.js';
import { SLOTS, whyNotLearn } from './skills.js';

export const posOf = (f) => ['GK', ...FORMATIONS[f].flatMap((n, i) => Array(n).fill(AREA_POS[i]))];

// { kind, name, hp, cap, formation, skills: the ones they come with, learned: [[..] per man], golds: { place in the deck: rare }, rules, captain, id: a boss's }
export const bossOf = (run, stage = run.stageIdx) => BOSSES[stage].find((b) => b.id === run.bosses?.[stage]) ?? BOSSES[stage][0];
export function rivalAt(run, node) {
  const S = STAGES[run.stageIdx], kind = node.kind, rng = makeRng(hashSeed('rival', run.seed, node.id)), boss = kind === 'boss' ? bossOf(run) : null;
  const formation = boss?.formation ?? rng.pick(Object.keys(FORMATIONS)), pos = posOf(formation), skills = boss ? [...boss.skills] : [];
  if (!boss) for (const p of pos) skills.push(rng.pick(GENERALS.filter((g) => g.pos === p && !skills.includes(g.skill))).skill);
  const learned = skills.map((_, i) => [...(boss?.learned?.[i] ?? [])]);
  for (let n = learned.flat().length, tries = 0; n < S.taught[kind] && tries < 200; tries++) {
    const i = rng.int(5), s = rng.pick(SKILL_IDS), own = [skills[i], ...learned[i]], team = [...skills, ...learned.flat()]; // the same rule as for you: nothing twice
    if (own.length < SLOTS && !whyNotLearn(s, pos[i], own, team)) { learned[i].push(s); n++; }
  }
  const golds = {}, deck = skills.flatMap(packOf), plain = rng.shuffle(deck.map((_, i) => i).filter((i) => !deck[i].sig));
  for (const i of plain.slice(0, S.gold[kind])) golds[i] = Object.keys(RARES).find((k) => RARES[k].type === deck[i].type);
  return { kind, name: boss?.name ?? rng.pick(S.teams), hp: S.hp[kind] + (boss?.hp ?? 0) + (EXTRA_HP[formation] ?? 0), cap: CAP[run.stageIdx][kind], formation, skills, learned, golds, rules: boss?.rules ?? [], captain: boss?.captain ?? 0, id: boss?.id ?? null };
}
export function rivalDeck(f) {
  const deck = f.skills.flatMap(packOf);
  for (const [i, rare] of Object.entries(f.golds)) deck[i] = { ...deck[i], rare };
  return deck;
}
// The two sides as rules.js wants them, but for faces: the screen adds those.
export const homeSide = (run) => ({ name: 'You', hp: run.hp, formation: run.formation, extra: run.next?.you ?? 0, deck: [...run.seats.flatMap((s) => s.cards), ...run.curses] });
export const awaySide = (run, f) => ({ name: f.name, hp: Math.max(1, f.hp + (run.next?.hp ?? 0)), cap: f.cap, formation: f.formation, rules: f.rules, captain: f.captain, extra: run.next?.foe ?? 0, deck: rivalDeck(f) });
export const plainMen = (skills, learned) => skills.map((s, i) => { const g = GENERALS.find((q) => q.skill === s); return { ...g, skills: [s, ...learned[i]] }; });
