// Black Market node: half-price strong goods, each tied to a curse. Deterministic per (seed, node).
import { makeRng, hashSeed } from '../rng.js';
import { PLAYERS, RARE, LEGENDARY, rollSignature } from '../data/players.js';
import { RELICS, RELIC_LIST } from '../data/relics.js';
import { CURSES, CURSE_LIST } from '../data/curses.js';
import { EDITIONS, pickFreeSkills, priceOf } from '../data/editions.js';
import { contentOpen } from './meta.js';
import { availablePlayers, drawPlayer } from './roster.js';
import { instantiate, maxSquad, completeNode, runMods } from './run.js';

const half = (run, price) => Math.round((price * 0.5 * runMods(run).mul('priceMul')) / 5) * 5;

export function generateMarket(run) {
  const rng = makeRng(hashSeed('market', run.seed, run.node.id));
  const open = (id) => contentOpen(run.meta, id);
  const curses = rng.shuffle(CURSE_LIST.filter((c) => !run.curses.includes(c.id))).map((c) => c.id);
  const items = [];
  const stars = availablePlayers(run, RARE).filter((p) => run.stageIdx || p.rarity < LEGENDARY); // no legendaries in stage 1
  if (stars.length) {
    const p = drawPlayer(rng, stars, run.stageIdx + 2, run.meta); // better odds than a shop
    const edition = rng.chance(0.3) ? 'poly' : 'holo';
    items.push({ kind: 'player', id: p.id, edition, free: pickFreeSkills(rng, p, EDITIONS[edition].free, open), sig: rollSignature(makeRng(hashSeed('signature', run.seed, run.node.id)), p), price: half(run, priceOf(p.rarity, edition)) });
  }
  const relics = rng.shuffle(RELIC_LIST.filter((r) => !r.market && !run.relics.includes(r.id) && open(r.id)));
  if (!run.relics.includes('cursed_idol')) relics.unshift(RELICS.cursed_idol);
  for (const r of relics.slice(0, 2)) items.push({ kind: 'relic', id: r.id, price: half(run, r.price) });
  items.forEach((it, i) => { it.curse = curses[i] ?? null; it.sold = false; });
  return { items };
}

export function buyMarket(run, idx) {
  const it = run.market?.items[idx];
  if (!it || it.sold) return { ok: false, msg: 'SOLD OUT' };
  if (run.coins < it.price) return { ok: false, msg: 'NOT ENOUGH COINS' };
  if (it.kind === 'player') {
    if (run.squad.length >= maxSquad(run)) return { ok: false, msg: `SQUAD FULL (${maxSquad(run)})` };
    run.squad.push(instantiate(run, PLAYERS.find((p) => p.id === it.id), it.edition, it.free, it.sig));
  } else run.relics.push(it.id);
  run.coins -= it.price;
  it.sold = true;
  if (it.curse) run.curses.push(it.curse);
  return { ok: true, msg: it.curse ? `DEAL! CURSED: ${CURSES[it.curse].name.toUpperCase()}` : 'DEAL!' };
}

// Training node alternative: lift a curse instead of training.
export function liftCurse(run, id) {
  const i = run.curses.indexOf(id);
  if (i < 0) return { ok: false, msg: 'NOT CURSED' };
  run.curses.splice(i, 1);
  completeNode(run);
  return { ok: true, msg: `${CURSES[id].name.toUpperCase()} LIFTED` };
}
