// Half-time team talks: what is offered, and how a talk joins the modifiers of a team.
import { TALKS, TALK_LIST } from '../data/talks.js';
import { buildMods } from './effects.js';

// The mods of a team with its talk on top (a talk only lasts for this match, so it is not part of runMods).
export function withTalk(mods, id) {
  if (!id) return mods;
  const t = buildMods([TALKS[id]]);
  return { mul: (k) => mods.mul(k) * t.mul(k), add: (k) => mods.add(k) + t.add(k), flag: (k) => mods.flag(k) || t.flag(k) };
}

// Three plans to choose from. Losing always offers the gamble.
export function offerTalks(m, rng) {
  const behind = m.score.home < m.score.away;
  const pool = rng.shuffle(TALK_LIST.filter((t) => !t.when)).map((t) => t.id);
  return behind ? ['gamble', ...pool.slice(0, 2)] : pool.slice(0, 3);
}

// id === null: no talk. Once per match.
export function giveTalk(T, id) {
  if (T.talk !== undefined) return false;
  T.talk = id;
  T.mods = withTalk(T.mods, id);
  return true;
}

// The opponents answer the score.
export function opponentTalk(m, rng) {
  const d = m.score.away - m.score.home;
  return d < 0 ? 'all_out' : d > 0 ? 'lock_up' : ['keep_ball', 'go_solo', 'breather'][rng.int(3)];
}
