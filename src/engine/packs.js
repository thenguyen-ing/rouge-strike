// Packs of players, bought in the shop or won from a boss. `run.pack` is the one that lies open: { id, pos, nation, cards, won }, with
// `won` = { kind, coins } after a boss and null for a bought one. It is drawn when you get it and stays in the saved run, so a
// reload changes nothing. The UI shows it before anything else (g.route), then `takePack` ends it.
import { makeRng, hashSeed } from '../rng.js';
import { PLAYER_BY_ID, rollSignature } from '../data/players.js';
import { EDITIONS, rollEdition, pickFreeSkills } from '../data/editions.js';
import { PACKS, SHOP_PACKS, TIER_WEIGHT } from '../data/packs.js';
import { NATION_LIST } from '../data/nations.js';
import { contentOpen } from './meta.js';
import { availablePlayers } from './roster.js';
import { instantiate, maxSquad } from './run.js';

// A player on offer: his edition, the free skills it brings, and which signature a star has with him.
export function offerPlayer(run, rng, p, sigs = rng) {
  const edition = rollEdition(rng, run.stageIdx, run.meta.editionBonus || 0);
  return { kind: 'player', id: p.id, edition, free: pickFreeSkills(rng, p, EDITIONS[edition].free, (id) => contentOpen(run.meta, id)), sig: rollSignature(sigs, p) };
}

const weighted = (rng, list, w) => { let x = rng.next() * list.reduce((n, v) => n + w(v), 0); return list.find((v) => (x -= w(v)) <= 0) ?? list.at(-1); };

// The packs of one stock: every kind once, the likely ones more often in front. The shop shows as many as it has places.
export function rollPacks(rng) {
  const left = [...SHOP_PACKS], out = [];
  while (left.length) out.push(left.splice(left.indexOf(weighted(rng, left, (id) => PACKS[id].weight)), 1)[0]);
  return out.map((id) => ({
    kind: 'pack', id, pos: id === 'line' ? rng.pick(['GK', 'DF', 'MF', 'FW']) : null,
    nation: id === 'nation' ? weighted(rng, NATION_LIST, (n) => TIER_WEIGHT[n.tier]).id : null, price: PACKS[id].price,
  }));
}

export function packOdds(run, id) {
  const [common, rare, epic, legendary] = PACKS[id].odds;
  return [common, rare, epic * (1 + (run.meta.epicOdds ?? 0)), run.stageIdx ? legendary * (1 + (run.meta.legendOdds ?? 0)) : 0];
}

// Who is inside: nobody you own and nobody who stands in the shop.
export function drawPack(run, id, pos = null, nation = null) {
  const k = PACKS[id], odds = packOdds(run, id), n = run.packs ?? 0, rng = makeRng(hashSeed('pack', run.seed, run.stageIdx, id, n));
  run.packs = n + 1;
  const shown = new Set((run.shop?.items ?? []).filter((it) => it.kind === 'player').map((it) => it.id));
  let pool = availablePlayers(run).filter((p) => !shown.has(p.id) && (!pos || p.pos === pos) && (!nation || run.roster[p.id].nation === nation) && (run.stageIdx || p.rarity < 4));
  const cards = [];
  while (cards.length < k.slots && pool.length) {
    const least = cards.length ? 0 : k.sure ?? 0; // the first one keeps the promise of the pack
    const w = odds.map((v, i) => (i + 1 >= least && pool.some((p) => p.rarity === i + 1) ? v : 0)), sum = w.reduce((a, b) => a + b, 0);
    let x = rng.next() * sum;
    const tier = sum ? w.findIndex((v) => v && (x -= v) <= 0) + 1 : 0, p = rng.pick(tier ? pool.filter((q) => q.rarity === tier) : pool);
    pool = pool.filter((q) => q !== p);
    cards.push(offerPlayer(run, rng, p));
  }
  return { id, pos, nation, cards: rng.shuffle(cards), won: null };
}

export const packRoom = (run) => maxSquad(run) - run.squad.length;

// Signs the cards with these numbers; the others go home. None at all is fine.
export function takePack(run, picks = []) {
  const { pack } = run, list = [...new Set(picks)];
  if (!pack) return { ok: false, msg: 'NO PACK' };
  if (list.some((i) => !pack.cards[i])) return { ok: false, msg: 'NOT FOUND' };
  if (list.length > PACKS[pack.id].keep) return { ok: false, msg: `YOU CAN KEEP ${PACKS[pack.id].keep}` };
  if (list.length > packRoom(run)) return { ok: false, msg: 'SQUAD FULL: SELL SOMEONE TO MAKE ROOM' };
  const men = list.map((i) => { const c = pack.cards[i]; return instantiate(run, PLAYER_BY_ID[c.id], c.edition, c.free, c.sig); });
  run.squad.push(...men);
  run.pack = null;
  return { ok: true, msg: men.length > 1 ? `${men.length} players join your squad` : men.length ? `${men[0].name} joins your squad` : 'You turned them all down' };
}
