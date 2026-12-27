// Who exists in this run, and who gets offered. Pure and seeded.
import { makeRng, hashSeed } from '../rng.js';
import { PLAYERS, RARITY_NAME, rarityWeights } from '../data/players.js';
import { NATION_LIST, uniqueName } from '../data/nations.js';
import { contentOpen } from './meta.js';

// { playerId: { name, nation } }: stars keep their identity, everybody else gets one for this run.
export function makeRoster(seed) {
  const rng = makeRng(hashSeed('roster', seed));
  const used = new Set(PLAYERS.filter((p) => p.nation).map((p) => p.name));
  return Object.fromEntries(PLAYERS.map((p) => {
    if (p.nation) return [p.id, { name: p.name, nation: p.nation }];
    const nation = rng.pick(NATION_LIST).id;
    return [p.id, { name: uniqueName(rng, nation, used), nation }];
  }));
}

// Unlocked players the squad does not have yet.
export function availablePlayers(run, minRarity = 1) {
  const owned = new Set(run.squad.map((p) => p.id));
  return PLAYERS.filter((p) => p.rarity >= minRarity && !owned.has(p.id) && contentOpen(run.meta, p.id));
}

// Draws one player: first the rarity (weights of the stage and of the Club upgrades in `meta`), then anyone of that rarity.
export function drawPlayer(rng, pool, stageIdx, meta = null) {
  const w = rarityWeights(stageIdx, meta);
  const tiers = Object.keys(RARITY_NAME).map(Number).filter((r) => pool.some((p) => p.rarity === r));
  if (!tiers.length) return null;
  let x = rng.next() * tiers.reduce((s, r) => s + w[r], 0);
  const tier = tiers.find((r) => (x -= w[r]) <= 0) ?? tiers[tiers.length - 1];
  return rng.pick(pool.filter((p) => p.rarity === tier));
}
