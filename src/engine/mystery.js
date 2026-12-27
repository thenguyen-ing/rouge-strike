// Makes up the mystery players of one opponent. Pure and seeded; the level of the match (stage, round, elite, difficulty) comes in.
import { MYSTERY_TYPES, MYSTERY_SKILLS, OPP_RANK } from '../data/mystery.js';
import { SKILLS, rankNo } from '../data/skills.js';

export const oppKnows = (id, stageIdx, better = false) => rankNo(SKILLS[id].rank) <= (stageIdx < 0 ? -1 : rankNo(OPP_RANK[Math.min(stageIdx, OPP_RANK.length - 1)])) + (better ? 1 : 0);

const NUMBERS = { GK: [1], DF: [2, 3, 4, 5], MF: [6, 8, 14, 16], FW: [9, 10, 11, 7] };

// `players`: { pos, stats } already at the level of the match. Gives each a type, a name and skills, in place.
export function dressMystery(rng, players, { stageIdx = 0, elite = false, level = 1 } = {}) {
  const N = MYSTERY_SKILLS, stage = Math.min(stageIdx, N.team.length - 1), seen = {}, bag = {};
  const boxPlus = Math.round((N.box[0] + ((N.box[1] - N.box[0]) * stage) / (N.team.length - 1)) * 100) / 100;
  const types = players.map((p) => {
    if (!bag[p.pos]?.length) bag[p.pos] = rng.shuffle(MYSTERY_TYPES[p.pos]); // no two alike while there is a choice
    const t = bag[p.pos].pop(), n = seen[p.pos] = (seen[p.pos] ?? 0) + 1;
    for (const [k, v] of Object.entries(t.k)) if (p.stats[k] !== undefined) p.stats[k] = Math.round(p.stats[k] * v * 10) / 10;
    Object.assign(p, { mystery: true, style: t.id, nation: null, name: `Mystery ${NUMBERS[p.pos][n - 1] ?? 20 + n}` });
    if (t.box) p.box = { [t.box]: boxPlus };
    return t;
  });
  // the skills of the team go round: strikers first, then the keeper, the midfield and the defence
  const order = ['FW', 'GK', 'MF', 'DF'].flatMap((pos) => players.map((p, i) => i).filter((i) => players[i].pos === pos));
  let left = N.team[stage] + (elite ? N.elite : 0) + (level >= N.hard ? 1 : 0);
  const max = N.perMan[stage] + (elite ? 1 : 0);
  const known = types.map((t) => t.skills.filter((id) => oppKnows(id, stageIdx, elite)));
  for (let round = 0; left > 0 && round < max; round++) for (const i of order) {
    const p = players[i], next = known[i].find((id) => !p.skills.includes(id));
    if (!left || !next) continue;
    // early in the run the first ideas of the list, later one of his best
    const rest = known[i].filter((id) => !p.skills.includes(id));
    const open = stage < 2 ? rest.slice(0, 2 + stage) : rest.sort((a, b) => rankNo(SKILLS[b].rank) - rankNo(SKILLS[a].rank)).slice(0, 3);
    p.skills.push(rng.pick(open));
    left--;
  }
  return players;
}
