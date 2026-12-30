import test from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import {
  newRun, chooseStarter, availableNodes, pickNode, completeNode, currentMatch, runMods, makeOpponent,
  trainOptions, train, START_SQUAD, maxSquad,
} from '../src/engine/run.js';
import { everyRoom, generateShop, buy, reroll, sellPlayer, sellRelic, skillTargets, teachSkill, sellValue, canSell, rerollCost } from '../src/engine/shop.js';
import { autoRun } from '../src/engine/ai.js';
import { STAGES } from '../src/data/stages.js';

const started = (seed, meta) => { const r = newRun(seed, meta); chooseStarter(r, 0); return r; };
const goShop = (r) => { r.shop = generateShop(r); };

test('same seed gives the same starters, shop and opponent', () => {
  const a = started(42), b = started(42);
  assert.deepEqual(
    a.starters.map((s) => s.players.map((p) => [p.id, p.edition])),
    b.starters.map((s) => s.players.map((p) => [p.id, p.edition])),
  );
  goShop(a); goShop(b);
  assert.deepEqual(a.shop, b.shop);
  a.node = b.node = { id: 's0f0n0', kind: 'match', floor: 0 };
  assert.deepEqual(makeOpponent(a, currentMatch(a)), makeOpponent(b, currentMatch(b)));
});

test('shop has no duplicate players and never offers owned relics', () => {
  const r = started(5);
  r.relics.push('lucky_boots');
  for (let i = 0; i < 20; i++) {
    r.stock = everyRoom(i);
    goShop(r);
    const players = r.shop.items.filter((x) => x.kind === 'player').map((x) => x.id);
    assert.equal(new Set(players).size, players.length);
    assert.ok(!r.shop.items.some((x) => x.kind === 'relic' && x.id === 'lucky_boots'));
    assert.ok(!players.some((id) => r.squad.some((p) => p.id === id)));
  }
});

test('buying and selling relics moves coins correctly', () => {
  const r = started(9);
  r.coins = 500;
  goShop(r);
  const ri = r.shop.items.findIndex((x) => x.kind === 'relic');
  const price = r.shop.items[ri].price;
  assert.equal(buy(r, ri).ok, true);
  assert.equal(r.coins, 500 - price);
  assert.equal(buy(r, ri).ok, false);
  const before = r.coins;
  assert.equal(sellRelic(r, r.relics[0]).ok, true);
  assert.ok(r.coins > before);
});

test('selling players: not below starting squad, never the last goalkeeper, value follows edition', () => {
  const r = started(11);
  r.coins = 9999;
  goShop(r);
  for (let i = 0; i < r.shop.items.length; i++) if (r.shop.items[i].kind === 'player') buy(r, i);
  assert.ok(r.squad.length > START_SQUAD);
  while (r.squad.length > START_SQUAD) {
    const sellable = r.squad.find((p) => canSell(r, p.uid).ok);
    const before = r.coins;
    const res = sellPlayer(r, sellable.uid);
    assert.equal(res.ok, true, res.msg);
    assert.equal(r.coins, before + sellValue(sellable));
  }
  assert.equal(sellPlayer(r, r.squad[0].uid).ok, false);
  assert.equal(r.squad.length, START_SQUAD);
});

test('last goalkeeper cannot be sold even with a big squad', () => {
  const r = started(12);
  r.coins = 9999;
  goShop(r);
  for (let i = 0; i < r.shop.items.length; i++) if (r.shop.items[i].kind === 'player') buy(r, i);
  const gks = r.squad.filter((p) => p.pos === 'GK');
  for (const g of gks.slice(1)) assert.equal(sellPlayer(r, g.uid).ok, true);
  assert.equal(sellPlayer(r, r.squad.find((p) => p.pos === 'GK').uid).ok, false);
});

test('skills go to a chosen player; a full one forgets what was chosen, or his oldest', () => {
  const r = started(13);
  r.coins = 9999;
  goShop(r);
  const idx = r.shop.items.findIndex((x) => x.kind === 'skill');
  const id = r.shop.items[idx].id;
  assert.equal(buy(r, idx).ok, false);
  const t = skillTargets(r, id)[0];
  t.skills = ['quick_hands', 'iron_wall', 'slide_tackle', 'one_two', 'curve_shot'].filter((s) => s !== id).slice(0, 4);
  const [first, second] = t.skills, coins = r.coins;
  t.plus = [second];
  assert.equal(buy(r, idx, t.uid, 'not_his').ok, false);
  assert.equal(r.coins, coins); // a purchase that cannot happen costs nothing
  assert.equal(buy(r, idx, t.uid, second).ok, true);
  assert.equal(t.skills.length, 4);
  assert.ok(t.skills.includes(id) && t.skills.includes(first) && !t.skills.includes(second));
  assert.deepEqual(t.plus, []);
});

test('skills of an edition take slots like any other and can be forgotten; a signature cannot', () => {
  const p = { name: 'X', skills: ['curve_shot', 'step_over', 'one_two'], freeSkills: ['curve_shot'] };
  assert.ok(!teachSkill(p, 'drive_shot').includes('FORGOT')); // the 4th slot was free
  assert.ok(teachSkill(p, 'long_shot', 'curve_shot').includes('FORGOT CURVE SHOT'));
  assert.deepEqual(p.freeSkills, []);
  assert.equal(teachSkill(p, 'long_shot'), null);
  p.skills[0] = 'thunderstorm';
  assert.equal(teachSkill(p, 'knuckle_shot', 'thunderstorm'), null);
  assert.ok(teachSkill(p, 'knuckle_shot').includes('FORGOT ONE-TWO'));
});

test('reroll costs coins, respects meta discount', () => {
  const r = started(17);
  r.coins = 100;
  goShop(r);
  const before = JSON.stringify(r.shop);
  assert.equal(reroll(r, 'players').ok, true);
  assert.equal(r.coins, 90);
  assert.notEqual(JSON.stringify(r.shop), before);
  const r2 = started(17, { ...r.meta, rerollDiscount: 3 });
  assert.equal(rerollCost(r2, 'store'), 7);
});

test('relics and perks are applied to mods', () => {
  const r = started(3);
  assert.equal(runMods(r).mul('shoot'), 1);
  r.relics.push('lucky_boots');
  r.perks.push('all_in');
  assert.ok(Math.abs(runMods(r).mul('shoot') - 1.1 * 1.25) < 1e-9);
});

test('map traversal: pick, complete, boss advances the stage', () => {
  const r = started(21);
  assert.equal(r.phase, 'map');
  assert.ok(availableNodes(r).length >= 2);
  const bad = pickNode(r, 'nope');
  assert.equal(bad.ok, false);
  // force a walk to the boss
  let guard = 0;
  while (r.stageIdx === 0 && guard++ < 10) {
    const n = availableNodes(r)[0];
    r.node = n;
    completeNode(r);
  }
  assert.equal(r.stageIdx, 1);
  assert.equal(r.phase, 'map');
  assert.equal(r.cur, null);
});

test('training camp raises a stat by the hits of the drill and finishes the node', () => {
  const r = started(22);
  r.node = { id: 'rest-test', kind: 'rest', floor: 1 };
  const p = r.squad[4];
  const stat = trainOptions(p)[0];
  const before = p.stats[stat];
  r.drill = { uid: p.uid, stat, hits: [true, false, true] };
  assert.equal(train(r, p.uid, stat).ok, true);
  assert.ok(Math.abs(p.stats[stat] - before - 2) < 1e-9);
  assert.equal(r.drill, null);
  assert.equal(r.phase, 'map');
});

test('training adds less to a high stat', () => {
  for (const [v, gain] of [[8, 3], [11.9, 3], [12, 2], [15, 2], [15.1, 1], [19.5, 0.5]]) {
    const r = started(22), p = r.squad[4];
    r.node = { id: 'rest-test', kind: 'rest', floor: 1 };
    p.stats.sho = v;
    r.drill = { uid: p.uid, stat: 'sho', hits: [true, true, true] };
    train(r, p.uid, 'sho');
    assert.ok(Math.abs(p.stats.sho - v - gain) < 1e-9, `${v} -> ${p.stats.sho}`);
  }
});

test('auto runs terminate in over/won and keep invariants', slow, () => {
  let won = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const r = newRun(seed);
    autoRun(r, makeRng(seed));
    assert.ok(r.phase === 'over' || r.phase === 'won', `phase ${r.phase}`);
    assert.ok(r.squad.length >= START_SQUAD && r.squad.length <= maxSquad(r) && r.squad.length <= 12);
    assert.ok(r.coins >= 0);
    if (r.phase === 'won') { won++; assert.equal(r.bossesWon, STAGES.length); }
  }
  assert.ok(won <= 40);
});
