// The national squads, their signatures, the country packs, and the three places for packs in the shop.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYERS, PLAYER_BY_ID, signaturesOf } from '../src/data/players.js';
import { SQUAD_SIZE, SQUAD_SHAPE, SQUAD_RARITY, squadOf } from '../src/data/squads.js';
import { NATIONS, NATION_LIST } from '../src/data/nations.js';
import { SKILLS } from '../src/data/skills.js';
import { PACKS, SHOP_PACKS, PACK_SLOTS } from '../src/data/packs.js';
import { priceOf } from '../src/data/editions.js';
import { ovr } from '../src/data/tactics.js';
import { newRun, chooseStarter, startStage, instantiate } from '../src/engine/run.js';
import { buy, reroll, waresOf, soldOut } from '../src/engine/shop.js';
import { drawPack } from '../src/engine/packs.js';
import { snapshotRun, restoreRun } from '../src/engine/snapshot.js';
import { LOOKS } from '../src/ui/look.js';
import { FAMOUS, FOLK } from '../src/ui/folk.js';
import { EMBLEMS } from '../src/ui/emblems.js';
import { SHOT_LOOKS, DRIBBLE_LOOKS, PASS_LOOKS, CONTROL_LOOKS, DEFENCE_LOOKS } from '../src/ui/looks.js';

const mean = (list, f) => list.reduce((n, p) => n + f(p), 0) / list.length;
const at = (seed, stage = 1) => { const r = newRun(seed); chooseStarter(r, 0); if (stage) startStage(r, stage); r.coins = 9999; return r; };
const packs = (r) => waresOf(r, 'players').filter((i) => i.kind === 'pack');

test('20 nations with 20 players each: a whole team, every rarity, nobody has the name of somebody else', () => {
  assert.equal(NATION_LIST.length, 20);
  for (const n of NATION_LIST) {
    const squad = squadOf(PLAYERS, n.id);
    assert.equal(squad.length, SQUAD_SIZE, n.id);
    for (const [pos, k] of Object.entries(SQUAD_SHAPE)) assert.equal(squad.filter((p) => p.pos === pos).length, k, `${n.id} ${pos}`);
    assert.deepEqual([1, 2, 3, 4].map((r) => squad.filter((p) => p.rarity === r).length), SQUAD_RARITY[n.tier], n.id);
    assert.ok(new Set(squad.map((p) => LOOKS[p.id].look.hair + LOOKS[p.id].look.tone)).size >= 18, `${n.id}: they look alike`);
  }
  assert.equal(new Set(PLAYERS.map((p) => p.name)).size, PLAYERS.length);
});

test('how a country plays shows in the numbers: Vietnam is light, quick and weaker, Germany and Norway are heavy', () => {
  const of = (id, f) => mean(squadOf(PLAYERS, id).filter((p) => p.pos !== 'GK'), f), pow = (p) => p.stats.pow, rate = (id) => mean(squadOf(PLAYERS, id).filter((p) => p.rarity <= 2), (p) => ovr(p, p.pos));
  for (const big of ['GER', 'NOR', 'ENG', 'FRA']) assert.ok(of('VIE', pow) < of(big, pow) - 2, big);
  for (const strong of ['GER', 'FRA', 'BRA', 'ESP']) assert.ok(rate('VIE') < rate(strong) - 2, strong);
  const mass = (id) => mean(squadOf(PLAYERS, id), (p) => LOOKS[p.id].mass * LOOKS[p.id].thigh);
  for (const small of ['VIE', 'JPN']) for (const big of ['GER', 'NOR', 'NED']) assert.ok(mass(small) < mass(big) * 0.85, `${small} ${big}`);
  for (const p of PLAYERS) for (const v of Object.values(p.stats)) assert.ok(v >= 2 && v <= 20, p.id);
});

test('every new star has signatures of his own, with a sign and a way to play, and a face that was thought up for him', () => {
  const stars = PLAYERS.filter((p) => p.rarity >= 3 && p.id.includes('_')), own = Object.values(SKILLS).filter((s) => s.national);
  assert.equal(own.length, stars.reduce((n, p) => n + p.rarity - 2, 0));
  assert.deepEqual(stars.map((p) => p.id).sort(), Object.keys(FAMOUS).sort());
  assert.deepEqual(Object.keys(FOLK).sort(), Object.keys(NATIONS).sort());
  assert.deepEqual(own.map((s) => s.id).sort(), Object.keys(EMBLEMS).sort());
  for (const p of stars) assert.deepEqual(signaturesOf(p.id), own.filter((s) => s.owner === p.id).map((s) => s.id), p.id);
  for (const s of own) assert.ok([SHOT_LOOKS, DRIBBLE_LOOKS, PASS_LOOKS, CONTROL_LOOKS, DEFENCE_LOOKS].some((t) => t[s.id]), s.id);
  const p = instantiate(newRun(2), PLAYER_BY_ID.fw_kor1);
  assert.equal(p.skills[0], 'tiger_shot');
});

test('three places for packs: never two of a kind, the dearer the players the rarer the pack', () => {
  const n = Object.fromEntries(SHOP_PACKS.map((id) => [id, 0]));
  for (let s = 1; s <= 900; s++) {
    const got = packs(at(s, 0));
    assert.equal(got.length, PACK_SLOTS);
    assert.equal(new Set(got.map((i) => i.id)).size, PACK_SLOTS);
    for (const it of got) { n[it.id]++; assert.equal(it.nation !== null, it.id === 'nation'); assert.equal(it.pos !== null, it.id === 'line'); assert.equal(it.price, PACKS[it.id].price); }
  }
  // what the players you may keep are worth
  const worth = Object.fromEntries(SHOP_PACKS.map((id) => {
    let v = 0;
    for (let s = 1; s <= 300; s++) v += drawPack(at(s, 2), id).cards.map((c) => priceOf(PLAYER_BY_ID[c.id].rarity, 'base')).sort((a, b) => b - a).slice(0, PACKS[id].keep).reduce((a, b) => a + b, 0);
    return [id, v];
  }));
  const order = [...SHOP_PACKS].sort((a, b) => worth[a] - worth[b]);
  for (let i = 1; i < order.length; i++) {
    assert.ok(PACKS[order[i]].weight < PACKS[order[i - 1]].weight, `${order[i]} is better than ${order[i - 1]}`);
    assert.ok(n[order[i]] < n[order[i - 1]], `${order[i]} comes up less often: ${JSON.stringify(n)}`);
  }
  assert.ok(n.star > 40);
});

test('new stock rolls new packs into the places that are not sold out', () => {
  const kinds = new Set();
  for (let s = 1; s <= 60; s++) {
    const r = at(s), first = packs(r)[1], where = waresOf(r, 'players').indexOf(first);
    assert.ok(buy(r, r.shop.items.indexOf(first)).ok);
    r.pack = null;
    for (let k = 0; k < 4; k++) {
      assert.ok(reroll(r, 'players').ok);
      const now = packs(r);
      assert.equal(waresOf(r, 'players')[where].id, first.id);
      assert.deepEqual(now.map(soldOut), [false, true, false]);
      assert.equal(new Set(now.map((i) => i.id)).size, PACK_SLOTS);
      kinds.add(now[0].id);
    }
    startStage(r, 2);
    assert.ok(packs(r).every((i) => !i.sold));
  }
  assert.deepEqual([...kinds].sort(), [...SHOP_PACKS].sort());
});

test('a country pack holds players of that country only, and is what you get when you buy one', () => {
  for (const n of NATION_LIST) {
    const r = at(3), { cards } = drawPack(r, 'nation', null, n.id);
    assert.equal(cards.length, PACKS.nation.slots);
    assert.ok(cards.every((c) => r.roster[c.id].nation === n.id), n.id);
  }
  let seen = 0;
  for (let s = 1; s <= 60; s++) {
    const r = at(s), it = packs(r).find((i) => i.id === 'nation');
    if (!it) continue;
    seen++;
    assert.ok(buy(r, r.shop.items.indexOf(it)).ok);
    assert.equal(r.pack.nation, it.nation);
    assert.ok(r.pack.cards.every((c) => r.roster[c.id].nation === it.nation));
  }
  assert.ok(seen > 5);
});

test('a run saved before there were national squads goes on, with three packs', () => {
  const r = at(8), old = JSON.parse(JSON.stringify(snapshotRun(r)));
  assert.ok(Object.keys(old.run.roster).length < 60, 'fixed people are not written down');
  assert.deepEqual(restoreRun(old).run.roster, r.roster);
  old.v = 4;
  const [rest, shown] = [old.run.shop.items.filter((i) => i.kind !== 'pack'), ['academy', 'scout', 'line', 'star'].map((id, i) => ({ kind: 'pack', id, pos: id === 'line' ? 'GK' : null, price: PACKS[id].price, room: 'players', base: PACKS[id].price, sold: i === 3 }))];
  old.run.shop.items = [...rest, ...shown];
  const { run } = restoreRun(old), left = packs(run);
  assert.equal(left.length, PACK_SLOTS);
  assert.ok(left.some((i) => i.id === 'star' && i.sold), 'what was bought stays sold');
  assert.ok(PLAYERS.every((p) => run.roster[p.id]));
  assert.ok(reroll(run, 'players').ok);
});
