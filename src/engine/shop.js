// The shop has four rooms: players (three to sign directly, and three packs out of five kinds), tactics (formations, a bench seat), store (relics and perks)
// and training (skills and a coach). It belongs to the run: the goods stay until their room gets new stock or a new stage begins.
// Every room has a stock and a price for new stock of its own. Deterministic per (seed, stage, room, stock of the room).
import { slotsOf, sizeOf, ovr } from '../data/tactics.js';
import { makeRng, hashSeed } from '../rng.js';
import { PLAYERS, RARITY_PRICE, signaturesOf, bornWith } from '../data/players.js';
import { SKILL_LIST, SKILLS, SKILL_SLOTS, canLearn } from '../data/skills.js';
import { RELIC_LIST, RELICS } from '../data/relics.js';
import { PERKS, PERK_LIST } from '../data/perks.js';
import { COACH_LIST } from '../data/coaches.js';
import { priceOf, skillFits } from '../data/editions.js';
import { PACK_SLOTS, DIRECT, PERK_PRICE } from '../data/packs.js';
import { levelRules } from '../data/levels.js';
import { contentOpen } from './meta.js';
import { availablePlayers, drawPlayer } from './roster.js';
import { formationOffers, buyFormation, formationBonus, starterCount, canField, ownedFormations } from './formations.js';
import { scoutedRegions, perkUseful } from './squad_perks.js';
import { offerPlayer, drawPack, rollPacks } from './packs.js';
import { inRegion } from '../data/nations.js';
import { instantiate, maxSquad, START_SQUAD, runMods } from './run.js';

const five = (v) => Math.round(v / 5) * 5;

const FILL = {
  players(run, rng) {
    const cand = availablePlayers(run), items = [], regions = scoutedRegions(run), sigs = makeRng(hashSeed('signature', run.seed, run.stageIdx, run.stock.players));
    while (items.length < 3 && cand.length) {
      const region = regions[items.length]; // region perks reserve the first slots
      const local = region ? cand.filter((p) => inRegion(run.roster[p.id].nation, region)) : [];
      const p = drawPlayer(rng, local.length ? local : cand, run.stageIdx, run.meta), o = offerPlayer(run, rng, p, sigs);
      cand.splice(cand.indexOf(p), 1);
      items.push({ ...o, price: five(priceOf(p.rarity, o.edition) * DIRECT) });
    }
    return [...items, ...rollPacks(rng)]; // all kinds in the order they were rolled: `shelve` keeps what fits
  },
  tactics: (run, rng) => formationOffers(run, rng),
  store(run, rng) {
    const some = (list, n) => rng.shuffle(list.filter((o) => contentOpen(run.meta, o.id))).slice(0, n);
    return [
      ...some(RELIC_LIST.filter((r) => !r.market && !run.relics.includes(r.id)), 4).map((r) => ({ kind: 'relic', id: r.id, price: r.price })),
      ...some(PERK_LIST.filter((p) => !p.instantCoins && !run.perks.includes(p.id) && perkUseful(run, p)), 3).map((p) => ({ kind: 'perk', id: p.id, price: PERK_PRICE })), // nobody buys coins
    ];
  },
  training(run, rng) {
    const wares = SKILL_LIST.filter((s) => contentOpen(run.meta, s.id)), useful = wares.filter((s) => skillTargets(run, s.id).length); // nothing that is above everybody's rank
    const items = rng.shuffle(useful.length >= 4 ? useful : wares).slice(0, 4).map((s) => ({ kind: 'skill', id: s.id, price: s.price }));
    const coach = rng.shuffle(COACH_LIST.filter((c) => c.id !== run.coach && contentOpen(run.meta, c.id)))[0];
    if (coach) items.push({ kind: 'coach', id: coach.id, price: coach.price });
    return items;
  },
};
export const ROOMS = Object.keys(FILL);
export const everyRoom = (v) => Object.fromEntries(ROOMS.map((room) => [room, v]));
export const waresOf = (run, room) => run.shop.items.filter((it) => it.room === room);

const fill = (run, room) => FILL[room](run, makeRng(hashSeed('shop', room, run.seed, run.stageIdx, run.stock[room]))).map((it) => ({ ...it, room, base: it.price, sold: false }));

// Only so many places for packs: the first ones that were rolled.
const shelve = (items) => { let n = 0; return items.filter((it) => it.kind !== 'pack' || n++ < PACK_SLOTS); };

export function generateShop(run) {
  const shop = { items: ROOMS.flatMap((room) => shelve(fill(run, room))) };
  reprice(run, shop);
  return shop;
}

// 10 coins for the first time in this room, 10 more for each further one
export function rerollCost(run, room) {
  return Math.max(0, 10 + (levelRules(run.level).rerollAdd ?? 0) + 10 * run.rerolls[room] - (run.meta.rerollDiscount || 0));
}

// Relics and curses change prices, also of what is already in the shop.
function reprice(run, shop) {
  const mul = runMods(run).mul('priceMul');
  for (const it of shop.items) it.price = mul === 1 ? it.base : Math.round((it.base * mul) / 5) * 5;
}

export function restock(run) {
  run.shop = generateShop(run);
}

// The goods wait while the run goes on: takes off what you got somewhere else, and updates the prices.
export function refreshShelf(run) {
  const own = (it) => (it.kind === 'player' ? run.squad.some((p) => p.id === it.id)
    : it.kind === 'relic' ? run.relics.includes(it.id)
    : it.kind === 'perk' ? run.perks.includes(it.id)
    : it.kind === 'coach' && run.coach === it.id);
  for (const it of run.shop.items) if (!it.sold && own(it)) { it.sold = true; it.owned = true; }
  reprice(run, run.shop);
}

// Bought here: its place stays empty until the next stage. What you got somewhere else (`owned`) makes room for new goods.
export const soldOut = (it) => it.sold && !it.owned;

// New goods in one room for everything you have not bought, each in its old place; the other rooms keep theirs.
export function reroll(run, room) {
  const cost = rerollCost(run, room), old = waresOf(run, room);
  if (old.every(soldOut)) return { ok: false, msg: 'EVERYTHING HERE IS SOLD OUT' };
  if (run.coins < cost) return { ok: false, msg: 'NOT ENOUGH COINS' };
  run.coins -= cost;
  run.rerolls[room]++;
  run.stock[room]++;
  const fresh = fill(run, room).filter((n) => !old.some((it) => soldOut(it) && it.kind === n.kind && it.id === n.id));
  const next = (it) => { const i = fresh.findIndex((n) => n.kind === it.kind); return i < 0 ? it : fresh.splice(i, 1)[0]; };
  run.shop.items = ROOMS.flatMap((r) => (r === room ? old.map((it) => (soldOut(it) ? it : next(it))) : waresOf(run, r)));
  reprice(run, run.shop);
  return { ok: true, msg: 'NEW STOCK IN THIS ROOM' };
}

export const needsTarget = (item) => item.kind === 'skill';
export function skillTargets(run, skillId) {
  const sk = SKILLS[skillId];
  return run.squad.filter((p) => !p.skills.includes(skillId) && skillFits(p.pos, sk) && canLearn(p, sk) && isHis(p, sk));
}
// a signature belongs to its star
const isHis = (p, sk) => !sk.signature || signaturesOf(p.id).includes(sk.id);

// Only the signature a player came with; what an edition gave him can go.
export const skillLocked = (p, id) => !!SKILLS[id].boss || (!!SKILLS[id].signature && (bornWith(p) ?? id) === id);
export const slotsFull = (p) => p.skills.length >= SKILL_SLOTS;

// Learns a skill. A full player forgets `forget`, or his oldest skill when nobody chose; only the
// signature he came with stays for good. Returns the message, or null when it is impossible.
export function teachSkill(p, id, forget = null) {
  if (p.skills.includes(id) || !canLearn(p, SKILLS[id]) || !isHis(p, SKILLS[id])) return null;
  let msg = `${p.name} LEARNED ${SKILLS[id].name.toUpperCase()}`;
  if (slotsFull(p)) {
    const old = forget ?? p.skills.find((s) => !skillLocked(p, s));
    if (!old || !p.skills.includes(old) || skillLocked(p, old)) return null;
    p.skills = p.skills.filter((s) => s !== old);
    if (p.plus) p.plus = p.plus.filter((s) => s !== old);
    if (p.freeSkills) p.freeSkills = p.freeSkills.filter((s) => s !== old);
    msg += ` (FORGOT ${SKILLS[old].name.toUpperCase()})`;
  }
  p.skills.push(id);
  return msg;
}

export function buy(run, idx, targetUid, forget = null) {
  const item = run.shop.items[idx];
  if (!item || item.sold) return { ok: false, msg: 'SOLD OUT' };
  if (run.coins < item.price) return { ok: false, msg: 'NOT ENOUGH COINS' };
  if (item.kind === 'relic' && run.relics.includes(item.id)) return { ok: false, msg: 'YOU ALREADY HAVE IT' };
  if (item.kind === 'perk' && run.perks.includes(item.id)) return { ok: false, msg: 'YOU ALREADY HAVE IT' };
  if (item.kind === 'pack' && run.pack) return { ok: false, msg: 'OPEN THE OTHER PACK FIRST' };
  if (item.kind === 'player' && run.squad.some((p) => p.id === item.id)) return { ok: false, msg: 'HE ALREADY PLAYS FOR YOU' };
  let msg = 'PURCHASED';
  if (item.kind === 'player') {
    if (run.squad.length >= maxSquad(run)) return { ok: false, msg: `SQUAD FULL (${maxSquad(run)}). SELL SOMEONE FIRST` };
    const tpl = PLAYERS.find((p) => p.id === item.id);
    const most = () => Math.max(...ownedFormations(run).filter((f) => canField(run.squad, f.id)).map((f) => sizeOf(f.id))), before = most();
    run.squad.push(instantiate(run, tpl, item.edition, item.free, item.sig));
    if (most() > before) msg = `SIGNED. YOU CAN NOW FIELD ${most()} PLAYERS`;
  } else if (item.kind === 'skill') {
    const p = run.squad.find((q) => q.uid === targetUid);
    if (!p) return { ok: false, msg: 'PICK A PLAYER' };
    const msg = teachSkill(p, item.id, forget);
    if (!msg) return { ok: false, msg: 'HE CANNOT LEARN THAT' };
    run.coins -= item.price;
    item.sold = true;
    return { ok: true, msg };
  } else if (item.kind === 'relic') {
    run.relics.push(item.id);
  } else if (item.kind === 'perk') {
    run.perks.push(item.id);
    msg = `${PERKS[item.id].name} works from now on`;
  } else if (item.kind === 'pack') {
    run.pack = drawPack(run, item.id, item.pos, item.nation); // the UI opens it now
  } else if (item.kind === 'coach') {
    run.coach = item.id;
  } else if (item.kind === 'formation') {
    msg = buyFormation(run, item);
  } else if (item.kind === 'bench') {
    run.seats = (run.seats || 0) + 1;
    msg = 'ONE MORE SEAT ON THE BENCH';
  }
  run.coins -= item.price;
  item.sold = true;
  reprice(run, run.shop);
  return { ok: true, msg };
}

export const sellValue = (p) => Math.floor((p.value ?? RARITY_PRICE[p.rarity ?? 1]) / 2);

export function canSell(run, uid) {
  const p = run.squad.find((q) => q.uid === uid);
  if (!p) return { ok: false, msg: 'NOT FOUND' };
  if (run.squad.length <= START_SQUAD) return { ok: false, msg: `NEED AT LEAST ${START_SQUAD} PLAYERS` };
  if (p.pos === 'GK' && run.squad.filter((q) => q.pos === 'GK').length <= 1) return { ok: false, msg: 'KEEP A GOALKEEPER' };
  if (p.pos !== 'GK' && run.squad.filter((q) => q.pos !== 'GK').length <= START_SQUAD - 1) return { ok: false, msg: 'KEEP 4 OUTFIELD PLAYERS' };
  if (!canField(run.squad.filter((q) => q !== p), run.formation)) return { ok: false, msg: `${run.formation} NEEDS EVERYBODY: CHANGE FORMATION FIRST` };
  return { ok: true };
}

export function sellPlayer(run, uid) {
  const chk = canSell(run, uid);
  if (!chk.ok) return chk;
  const i = run.squad.findIndex((q) => q.uid === uid);
  const p = run.squad[i];
  const n = starterCount(run), { flex } = formationBonus(run);
  if (i < n) { // the best fitting bench player takes his slot
    const role = slotsOf(run.formation)[i].role;
    const sub = run.squad.slice(n).filter((q) => (q.pos === 'GK') === (role === 'GK')).sort((a, b) => ovr(b, role, flex) - ovr(a, role, flex))[0];
    if (sub) { run.squad.splice(run.squad.indexOf(sub), 1); run.squad[i] = sub; } else run.squad.splice(i, 1);
  } else run.squad.splice(i, 1);
  const v = sellValue(p);
  run.coins += v;
  return { ok: true, msg: `SOLD ${p.name} FOR ${v}` };
}

export function sellRelic(run, id) {
  const i = run.relics.indexOf(id);
  if (i < 0) return { ok: false, msg: 'NOT FOUND' };
  run.relics.splice(i, 1);
  const v = Math.floor(RELICS[id].price / 2);
  run.coins += v;
  return { ok: true, msg: `SOLD ${RELICS[id].name.toUpperCase()} FOR ${v}` };
}

export { skillFits };
