// Card mode: the teams you meet. A place on the map always has the same rival (seed of the run + id of the place), so the map can show him.
import { makeRng, hashSeed } from '../../rng.js';
import { STAGES, CAP, FORMATIONS, GENERALS, EXTRA_HP } from '../../data/cardmode.js';
import { SKILLS, SKILL_IDS } from '../../data/cardskills.js';
import { BOSSES } from '../../data/cardbosses.js';
import { buildDeck, better, posOf } from './cards.js';
import { whyNotLearn } from './skills.js';

export const bossOf = (run, stage = run.stageIdx) => BOSSES[stage].find((b) => b.id === run.bosses?.[stage]) ?? BOSSES[stage][0];
// The Aces of a team that is no boss: { seat: skills }, the first one knows more than the others. Only an elite may have a keeper among them, and never as the first.
function someAces(rng, S, kind, pos) {
  const first = 1 + rng.int(pos.length - 1), rest = rng.shuffle(pos.map((_, i) => i).filter((i) => i !== first && (i || kind === 'elite'))), L = new Map(), all = () => [...L.values()].flat();
  for (const i of [first, ...rest].slice(0, S.aces[kind])) L.set(i, [rng.pick(GENERALS.filter((g) => g.pos === pos[i] && !SKILLS[g.skill].echo && !all().includes(g.skill))).skill]);
  const own = L.get(first), more = rng.shuffle(SKILL_IDS.filter((s) => SKILLS[s].pos !== 'GK' && !SKILLS[s].echo));
  for (const s of more) { if (own.length >= S.known[kind]) break; if (!whyNotLearn(s, pos[first], own, all())) own.push(s); }
  return { aces: Object.fromEntries(L), first };
}
// { kind, name, hp, cap, formation, seats: [{ pos, skills }] (no skill: a mystery player), captain = place of the first Ace, deck, rules, id: a boss's }
export function rivalAt(run, node) {
  const S = STAGES[run.stageIdx], kind = node.kind, rng = makeRng(hashSeed('rival', run.seed, node.id)), boss = kind === 'boss' ? bossOf(run) : null;
  const formation = boss?.formation ?? rng.pick(Object.keys(FORMATIONS)), pos = posOf(formation), { aces, first } = boss ? { aces: boss.aces, first: boss.captain } : someAces(rng, S, kind, pos);
  const seats = pos.map((p, i) => ({ pos: p, skills: [...(aces[i] ?? [])] })), deck = buildDeck(rng, seats, first);
  for (const i of rng.shuffle(deck.map((_, k) => k).filter((k) => better(deck[k]))).slice(0, S.gold[kind])) deck[i] = better(deck[i]);
  return { kind, name: boss?.name ?? rng.pick(S.teams), hp: S.hp[kind] + (boss?.hp ?? 0) + (EXTRA_HP[formation] ?? 0), cap: CAP[run.stageIdx][kind], formation, seats, captain: first, deck, rules: boss?.rules ?? [], id: boss?.id ?? null };
}
// ---- the two sides as rules.js wants them, but for faces: the screen adds those (people.js) ----
// Your Ace stands at the first place of his position.
export const aceSeat = (run) => posOf(run.formation).indexOf(SKILLS[run.ace].pos);
export const yourSeats = (run) => posOf(run.formation).map((pos, i) => ({ pos, skills: i === aceSeat(run) ? [...run.skills] : [] }));
export const homeSide = (run) => ({ name: 'You', hp: run.hp, formation: run.formation, seats: yourSeats(run), captain: aceSeat(run), extra: run.next?.you ?? 0, deck: [...run.deck, ...run.curses] });
export const awaySide = (run, f) => ({ name: f.name, hp: Math.max(1, f.hp + (run.next?.hp ?? 0)), cap: f.cap, formation: f.formation, seats: f.seats, rules: f.rules, captain: f.captain, extra: run.next?.foe ?? 0, deck: f.deck });
// men without names, for tests and the simulation
export const plainMen = (seats) => seats.map(({ pos, skills }) => ({ pos, skill: skills[0] ?? null, skills }));
