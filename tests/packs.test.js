// Packs of players: what is inside, what a won match gives, who may stay, and the price of opening one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, chooseStarter, startStage, finishMatch, maxSquad } from '../src/engine/run.js';
import { drawPack, takePack, packRoom, packOdds } from '../src/engine/packs.js';
import { buy, waresOf, sellPlayer, canSell } from '../src/engine/shop.js';
import { snapshotRun, restoreRun } from '../src/engine/snapshot.js';
import { metaFor, contentOpen } from '../src/engine/meta.js';
import { PACKS, SHOP_PACKS } from '../src/data/packs.js';
import { PLAYER_BY_ID } from '../src/data/players.js';
import { priceOf } from '../src/data/editions.js';

const at = (seed, stage = 1, meta) => { const r = newRun(seed, meta); chooseStarter(r, 0); if (stage) startStage(r, stage); r.coins = 999; return r; };
const rarity = (c) => PLAYER_BY_ID[c.id].rarity;
const win = (r, kind) => { r.node = { id: `t${kind}`, kind, floor: 1, next: [] }; r.phase = 'intro'; finishMatch(r, { winner: 'home', score: { home: 1, away: 0 } }); };

test('a pack holds as many players as it says: nobody twice, nobody you own, nobody who stands in the shop', () => {
  for (let s = 1; s <= 60; s++) for (const id of Object.keys(PACKS)) {
    const r = at(s, s % 5), { cards } = drawPack(r, id), ids = cards.map((c) => c.id), away = [...r.squad, ...waresOf(r, 'players').filter((i) => i.kind === 'player')].map((p) => p.id);
    assert.equal(cards.length, PACKS[id].slots, id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(!ids.some((p) => away.includes(p)));
    if (PACKS[id].sure) assert.ok(cards.some((c) => rarity(c) >= PACKS[id].sure), id);
    if (s % 5 === 0) assert.ok(cards.every((c) => rarity(c) < 4), 'no legendaries in stage 1');
  }
  for (const pos of ['GK', 'DF', 'MF', 'FW']) assert.ok(drawPack(at(3), 'line', pos).cards.every((c) => PLAYER_BY_ID[c.id].pos === pos));
});

test('locked players stay out, and the Club upgrades count', () => {
  const locked = metaFor({ unlocks: [], upgrades: {} });
  for (let s = 1; s <= 80; s++) for (const c of drawPack(at(s, 2, locked), 'boss').cards) { assert.ok(contentOpen(locked, c.id)); for (const f of c.free) assert.ok(contentOpen(locked, f)); }
  const odds = packOdds(at(1), 'scout'), club = packOdds(at(1, 1, metaFor({ unlocks: [], upgrades: { up_epic: 3 } })), 'scout');
  assert.ok(club[2] > odds[2] && club[3] === odds[3]);
});

test('a bought pack is paid once, lies open until you decide, and may be turned down', () => {
  const r = at(5), i = r.shop.items.findIndex((it) => it.kind === 'pack' && it.id === 'scout'), n = r.squad.length;
  assert.ok(buy(r, i).ok);
  assert.equal(r.coins, 999 - PACKS.scout.price);
  assert.equal(r.pack.won, null);
  assert.equal(buy(r, i).ok, false);
  assert.equal(buy(r, r.shop.items.findIndex((it) => it.kind === 'pack' && it.id === 'star')).ok, false, 'one at a time');
  assert.deepEqual(restoreRun(JSON.parse(JSON.stringify(snapshotRun(r)))).run.pack, r.pack);
  assert.equal(takePack(r, [0, 1]).ok, false, 'one may stay');
  assert.equal(takePack(r, [7]).ok, false);
  assert.ok(takePack(r, []).ok);
  assert.equal(r.squad.length, n);
  assert.equal(r.pack, null);
  assert.equal(takePack(r, []).ok, false);
});

test('who signs is who was on the card, as long as there is room', () => {
  const r = at(6);
  r.pack = drawPack(r, 'star');
  const c = r.pack.cards[2], free = packRoom(r);
  assert.equal(free, 2);
  assert.ok(takePack(r, [2]).ok);
  const p = r.squad.at(-1);
  assert.deepEqual([p.id, p.edition, p.freeSkills], [c.id, c.edition, c.free]);
  if (c.sig) assert.equal(p.signature, c.sig);
  r.pack = drawPack(r, 'star');
  assert.equal(takePack(r, [0, 1]).ok, false, 'one place left');
  assert.ok(r.pack && r.squad.length === maxSquad(r) - 1);
  const out = r.squad.find((q) => canSell(r, q.uid).ok);
  sellPlayer(r, out.uid);
  assert.ok(takePack(r, [0, 1]).ok);
});

test('every won match gives a pack: 3 players, better ones from an elite, 5 from a boss, none after the last', () => {
  for (const [kind, slots, phase] of [['match', 3, 'map'], ['elite', 3, 'reward'], ['boss', 5, 'perk']]) {
    const r = at(7), coins = r.coins;
    win(r, kind);
    assert.equal(r.pack.id, kind);
    assert.equal(r.pack.cards.length, slots);
    assert.deepEqual(r.pack.won, { kind, coins: r.coins - coins });
    assert.equal(r.phase, phase);
  }
  const good = (id) => { const [, , e, l] = packOdds(at(1), id); return e + l; };
  assert.ok(good('match') < good('elite') && good('elite') < good('boss'));
  const last = at(8, 4);
  win(last, 'boss');
  assert.equal(last.phase, 'won');
  assert.equal(last.pack, null);
  const lost = at(9);
  lost.node = { id: 'x', kind: 'match', floor: 1, next: [] };
  finishMatch(lost, { winner: 'away', score: { home: 0, away: 1 } });
  assert.equal(lost.pack, null);
});

test('buying packs to sell the players loses money', () => {
  for (const stage of [0, 2, 4]) for (const id of SHOP_PACKS) {
    let gain = 0;
    for (let s = 1; s <= 250; s++) {
      const values = drawPack(at(s, stage), id).cards.map((c) => priceOf(rarity(c), c.edition)).sort((a, b) => b - a).slice(0, PACKS[id].keep);
      gain += values.reduce((a, b) => a + b, 0) / 2 - PACKS[id].price;
    }
    assert.ok(gain / 250 < 1, `${id} in stage ${stage + 1}: ${(gain / 250).toFixed(1)}`);
  }
});
