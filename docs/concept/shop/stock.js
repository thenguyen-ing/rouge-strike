// DEMO: what each room of the shop sells. Uses the real engine for players, skills, formations and prices.
import { makeRng, hashSeed } from '../../../src/rng.js';
import { rollSignature, RARITY_NAME } from '../../../src/data/players.js';
import { SKILL_LIST } from '../../../src/data/skills.js';
import { RELIC_LIST } from '../../../src/data/relics.js';
import { COACH_LIST } from '../../../src/data/coaches.js';
import { PERK_LIST } from '../../../src/data/perks.js';
import { EDITIONS, EDITION_ORDER, rollEdition, pickFreeSkills, priceOf } from '../../../src/data/editions.js';
import { FORMATION_LIST, FORMATION_PRICE, MAX_SIZE, sizeOf } from '../../../src/data/tactics.js';
import { availablePlayers, drawPlayer } from '../../../src/engine/roster.js';
import { biggest, benchSeats, MAX_BENCH } from '../../../src/engine/formations.js';
import { instantiate, maxSquad } from '../../../src/engine/run.js';
import { skillTargets, rerollCost } from '../../../src/engine/shop.js';

export const DIRECT = 1.25; // a player you choose yourself costs a quarter more than his value
export const PERK_PRICE = 90;

// odds: weight of common, rare, epic, legendary. `sure`: one card is at least this rare.
export const PACKS = {
  academy: { id: 'academy', name: 'Academy', price: 35, slots: 2, keep: 1, odds: [62, 36, 2, 0], tone: ['#f0b48a', '#a85f34', '#5a2c18'], desc: 'Young players who cost little.' },
  scout: { id: 'scout', name: 'Scout', price: 55, slots: 3, keep: 1, odds: [24, 62, 13, 1], tone: ['#e6eefc', '#8296bd', '#3b4a70'], desc: 'What a scout brings home from a trip.' },
  line: { id: 'line', name: 'Position', price: 60, slots: 3, keep: 1, odds: [18, 64, 17, 1], tone: ['#9fe9d8', '#1f9a86', '#0c463f'], desc: 'All play the same position.' },
  star: { id: 'star', name: 'Star', price: 150, slots: 5, keep: 2, odds: [0, 74, 23, 3], sure: 3, tone: ['#fff0b0', '#e6a01e', '#7d4708'], desc: 'At least one epic player inside.' },
  // won, never sold
  match: { id: 'match', name: 'Match', price: 0, slots: 3, keep: 1, odds: [52, 43, 5, 0], tone: ['#c4e4ff', '#3b7bd0', '#142c58'] },
  elite: { id: 'elite', name: 'Elite', price: 0, slots: 3, keep: 1, odds: [16, 62, 20, 2], tone: ['#ffc9a4', '#dc4f2a', '#57130a'] },
  boss: { id: 'boss', name: 'Boss', price: 0, slots: 5, keep: 2, odds: [0, 64, 31, 5], sure: 3, tone: ['#ffe08a', '#6d2cae', '#180830'] },
};
const SOLD_PACKS = ['academy', 'scout', 'line', 'star'];
export const POS_WORD = { GK: 'Goalkeeper', DF: 'Defender', MF: 'Midfielder', FW: 'Forward' };
const five = (v) => Math.round(v / 5) * 5;
const item = (o) => ({ sold: false, base: o.price, ...o });

function offerPlayer(run, rng, p) {
  const edition = rollEdition(rng, run.stageIdx, run.meta.editionBonus || 0);
  return { kind: 'player', id: p.id, edition, free: pickFreeSkills(rng, p, EDITIONS[edition].free), sig: rollSignature(rng, p) };
}

const FILL = {
  players(run, rng) {
    const pool = availablePlayers(run), out = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      const p = drawPlayer(rng, pool, run.stageIdx, run.meta), o = offerPlayer(run, rng, p);
      pool.splice(pool.indexOf(p), 1);
      out.push(item({ ...o, price: five(priceOf(p.rarity, o.edition) * DIRECT) }));
    }
    for (const k of SOLD_PACKS.map((id) => PACKS[id])) out.push(item({ kind: 'pack', id: k.id, price: k.price, pos: k.id === 'line' ? rng.pick(['GK', 'DF', 'MF', 'FW']) : null }));
    return out;
  },
  tactics(run, rng) {
    const top = biggest(run), out = [];
    const next = rng.shuffle(FORMATION_LIST.filter((f) => sizeOf(f.id) === Math.min(MAX_SIZE, top + 1) && run.formations[f.id] !== 'poly')).slice(0, 2);
    const known = rng.shuffle(FORMATION_LIST.filter((f) => sizeOf(f.id) <= top && !next.includes(f) && run.formations[f.id] !== 'poly')).slice(0, 4 - next.length);
    for (const f of [...next, ...known]) {
      let ed = rollEdition(rng, run.stageIdx, run.meta.editionBonus || 0);
      const own = run.formations[f.id];
      if (own && EDITION_ORDER.indexOf(ed) <= EDITION_ORDER.indexOf(own)) ed = EDITION_ORDER[EDITION_ORDER.indexOf(own) + 1];
      out.push(item({ kind: 'formation', id: f.id, edition: ed, price: five(FORMATION_PRICE[sizeOf(f.id)] * EDITIONS[ed].priceMul) }));
    }
    const seats = benchSeats(run);
    if (seats < MAX_BENCH) out.push(item({ kind: 'bench', id: 'bench', price: [35, 60][seats - 2] ?? 60 }));
    return out;
  },
  store(run, rng) {
    return [
      ...rng.shuffle(RELIC_LIST.filter((o) => !o.market && !run.relics.includes(o.id))).slice(0, 4).map((o) => item({ kind: 'relic', id: o.id, price: o.price })),
      ...rng.shuffle(PERK_LIST.filter((o) => !o.instantCoins && !run.perks.includes(o.id))).slice(0, 3).map((o) => item({ kind: 'perk', id: o.id, price: PERK_PRICE })),
    ];
  },
  training(run, rng) {
    const useful = SKILL_LIST.filter((s) => skillTargets(run, s.id).length);
    const coach = rng.shuffle(COACH_LIST.filter((c) => c.id !== run.coach))[0];
    return [...rng.shuffle(useful).slice(0, 4).map((s) => item({ kind: 'skill', id: s.id, price: s.price })), item({ kind: 'coach', id: coach.id, price: coach.price })];
  },
};
export const ZONE_IDS = Object.keys(FILL);

export function fill(run, zone) {
  const n = run.zoneStock[zone]++;
  const fresh = FILL[zone](run, makeRng(hashSeed('demo', zone, run.seed, run.stageIdx, n))).map((it) => ({ ...it, zone }));
  run.shop = { items: [...(run.shop?.items ?? []).filter((it) => it.zone !== zone), ...fresh] };
}
export function openShop(run) {
  run.shop = { items: [] };
  run.zoneRerolls = Object.fromEntries(ZONE_IDS.map((z) => [z, 0]));
  run.zoneStock = Object.fromEntries(ZONE_IDS.map((z) => [z, 0]));
  ZONE_IDS.forEach((z) => fill(run, z));
}
// Every room has a price of its own for new stock: 10, 20, 30...
export const rerollPrice = (run, zone) => rerollCost({ ...run, rerolls: run.zoneRerolls[zone] });
export const wares = (run, zone) => run.shop.items.filter((it) => it.zone === zone);

// Who is in the pack. Nobody you own, nobody who stands in the shop.
export function openPack(run, it, odds = null) {
  const k = odds ? { ...PACKS[it.id], ...odds } : PACKS[it.id], rng = makeRng(hashSeed('pack', run.seed, it.id, run.zoneStock.players, run.opened = (run.opened ?? 0) + 1));
  const taken = new Set(run.shop.items.filter((o) => o.kind === 'player').map((o) => o.id));
  let pool = availablePlayers(run).filter((p) => !taken.has(p.id) && (!it.pos || p.pos === it.pos));
  const cards = [];
  if (k.show) return k.show.map((q) => { const p = rng.pick(pool.filter((o) => o.rarity === q)); pool = pool.filter((o) => o !== p); return offerPlayer(run, rng, p); }); // demo only: these rarities
  for (let i = 0; i < k.slots && pool.length; i++) {
    const w = k.odds.map((v, j) => (pool.some((p) => p.rarity === j + 1) && !(i === 0 && k.sure && j + 1 < k.sure) ? v : 0));
    let x = rng.next() * w.reduce((a, b) => a + b, 0);
    const tier = w.findIndex((v) => v && (x -= v) <= 0) + 1;
    const of = pool.filter((p) => p.rarity === tier), p = rng.pick(of.length ? of : pool);
    pool = pool.filter((q) => q !== p);
    cards.push(offerPlayer(run, rng, p));
  }
  run.coins -= it.price;
  it.sold = true;
  return rng.shuffle(cards);
}
export const room = (run) => maxSquad(run) - run.squad.length;
export function sign(run, card, tpl) { run.squad.push(instantiate(run, tpl, card.edition, card.free, card.sig)); }
export const rarityName = (n) => RARITY_NAME[n][0] + RARITY_NAME[n].slice(1).toLowerCase();
