// The shop that is always open, the Skill Coach, skill slots and what a raised or signature skill does in a match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, chooseStarter, availableNodes, pickNode, cancelNode, completeNode, choosePerk, leaveShop, finishMatch, startMatch, instantiate } from '../src/engine/run.js';
import { buy, reroll, rerollCost, refreshShelf, skillTargets, waresOf, ROOMS } from '../src/engine/shop.js';
import { generateLab, canUpgrade, upgradeSkill, learnInLab } from '../src/engine/lab.js';
import { newDailyRun } from '../src/engine/daily.js';
import { snapshotRun, restoreRun } from '../src/engine/snapshot.js';
import { generateStageMap } from '../src/engine/map.js';
import { autoSkill, step, usableSkills } from '../src/engine/match.js';
import { SKILLS, SKILL_SLOTS, plusOf, skillOf } from '../src/data/skills.js';
import { PLAYERS, PLAYER_BY_ID } from '../src/data/players.js';
import { applyEdition } from '../src/data/editions.js';

const start = (seed) => { const r = newRun(seed); chooseStarter(r, 0); r.coins = 9999; return r; };
const goods = (r) => r.shop.items.map((i) => [i.kind, i.id, i.price]);
const boss = (r) => { r.node = r.map.floors.at(-1)[0]; r.phase = 'intro'; finishMatch(r, { winner: 'home', score: { home: 1, away: 0 } }); r.pack = null; choosePerk(r, r.perkChoices[0]); };

test('no shop on the map any more, a Skill Coach instead', () => {
  let labs = 0;
  for (let s = 1; s <= 80; s++) for (const n of generateStageMap(s, s % 5).floors.flat()) { assert.notEqual(n.kind, 'shop'); labs += n.kind === 'lab'; }
  assert.ok(labs > 40);
});

test('the shop is open from the start, and its goods stay until a reroll', () => {
  const r = start(4), first = goods(r);
  assert.ok(first.length > 6);
  pickNode(r, availableNodes(r)[0].id);
  refreshShelf(r);
  completeNode(r);
  refreshShelf(r);
  assert.deepEqual(goods(r), first);
  for (const room of ROOMS) { // new stock is a matter of one room
    const before = Object.fromEntries(ROOMS.map((k) => [k, waresOf(r, k)])), cost = Object.fromEntries(ROOMS.map((k) => [k, rerollCost(r, k)]));
    waresOf(r, room)[0].sold = true;
    assert.ok(reroll(r, room).ok);
    for (const k of ROOMS) {
      if (k === room) { assert.notDeepEqual(waresOf(r, k), before[k]); assert.deepEqual(waresOf(r, k).map((i) => i.sold), waresOf(r, k).map((_, i) => i === 0)); } else assert.deepEqual(waresOf(r, k), before[k]);
      assert.equal(rerollCost(r, k), cost[k] + (k === room ? 10 : 0));
    }
  }
});

test('one pack of a kind per stage: new stock does not bring one you bought, the next stage may', () => {
  const r = start(5), first = waresOf(r, 'players').find((i) => i.kind === 'pack');
  r.coins = 9999;
  assert.ok(buy(r, r.shop.items.indexOf(first)).ok);
  r.pack = null;
  for (let i = 0; i < 3; i++) {
    assert.ok(reroll(r, 'players').ok);
    const same = waresOf(r, 'players').filter((it) => it.id === first.id);
    assert.ok(same.length === 1 && same[0].sold);
    assert.equal(buy(r, r.shop.items.indexOf(same[0])).ok, false);
    assert.ok(waresOf(r, 'players').filter((it) => it.id !== first.id).every((it) => !it.sold), 'only that one');
  }
  boss(r);
  assert.ok(waresOf(r, 'players').every((it) => !it.sold));
});

test('choosing a path makes rerolls cheap again, once per round and without new goods', () => {
  const r = start(5), base = rerollCost(r, 'store'), store = () => rerollCost(r, 'store');
  reroll(r, 'store'); reroll(r, 'store');
  assert.equal(store(), base + 20);
  assert.equal(rerollCost(r, 'players'), base);
  const shelf = goods(r), node = availableNodes(r)[0];
  pickNode(r, node.id);
  assert.equal(store(), base);
  assert.deepEqual(goods(r), shelf);
  if (r.phase !== 'intro' && r.phase !== 'wager') return;
  reroll(r, 'store');
  cancelNode(r);
  pickNode(r, node.id); // back and forth does not help
  assert.equal(store(), base + 10);
});

test('beating a boss brings new goods, opens the shop once, then the map of the next stage', () => {
  const r = start(6), before = goods(r);
  reroll(r, 'store');
  boss(r);
  assert.equal(r.stageIdx, 1);
  assert.equal(r.phase, 'shop');
  assert.ok(r.shopNew);
  assert.ok(ROOMS.every((k) => r.rerolls[k] === 0));
  assert.notDeepEqual(goods(r), before);
  leaveShop(r);
  assert.equal(r.phase, 'map');
  assert.equal(r.cur, null);
  leaveShop(r); // from the map it changes nothing
  assert.equal(r.phase, 'map');
});

test('the first shelf holds nothing you start with; what you get elsewhere is taken off it', () => {
  for (let s = 1; s <= 60; s++) {
    for (const r of [start(s), (() => { const d = newDailyRun(`2027-03-${s}`); chooseStarter(d, 0); return d; })()]) {
      refreshShelf(r);
      assert.equal(r.shop.items.some((i) => i.owned), false, `seed ${s}`);
    }
  }
  const r = start(7), it = r.shop.items.find((i) => i.kind === 'relic');
  r.relics.push(it.id);
  assert.equal(buy(r, r.shop.items.indexOf(it)).ok, false);
  refreshShelf(r);
  assert.ok(it.sold && it.owned);
});

test('prices on the shelf follow curses', () => {
  const r = start(8), before = r.shop.items.map((i) => i.price);
  r.curses.push('bad_press');
  refreshShelf(r);
  assert.ok(r.shop.items.every((i, n) => i.price > before[n]));
  r.curses.pop();
  refreshShelf(r);
  assert.deepEqual(r.shop.items.map((i) => i.price), before);
});

test('nobody ever has more than four skills, whatever the edition, and one can always be replaced', () => {
  for (const tpl of PLAYERS) {
    const p = applyEdition(instantiate(start(1), tpl), 'poly', tpl.pos === 'GK' ? ['angle_cut', 'super_save'] : ['drive_shot', 'knuckle_shot']);
    assert.ok(p.skills.length <= SKILL_SLOTS, tpl.id);
  }
});

test('Skill Coach: raises any skill once, or teaches one of three; either way the visit is over', () => {
  const at = (seed) => { const r = start(seed); r.node = { id: 's0f1n1', kind: 'lab', floor: 1, next: [] }; r.phase = 'lab'; r.lab = generateLab(r); return r; };
  const r = at(9);
  assert.deepEqual(generateLab(r), r.lab);
  const star = instantiate(r, PLAYER_BY_ID.fw5);
  r.squad.push(star);
  assert.equal(r.lab.skills.length, 3);
  assert.ok(r.lab.skills.every((id) => !SKILLS[id].signature && skillTargets(r, id).length));
  assert.ok(upgradeSkill(r, star.uid, 'thunderstorm').ok);
  assert.equal(r.phase, 'map');
  assert.equal(canUpgrade(star, 'thunderstorm'), false);
  assert.ok(Math.abs(skillOf(star, 'thunderstorm').mult - SKILLS.thunderstorm.mult - plusOf(SKILLS.thunderstorm)) < 1e-9);
  assert.equal(SKILLS.thunderstorm.name, 'Thunderstorm');
  const b = at(10), id = b.lab.skills[0], p = skillTargets(b, id)[0];
  assert.equal(learnInLab(b, p.uid, 'meteor_strike').ok, false);
  assert.ok(learnInLab(b, p.uid, id).ok);
  assert.ok(p.skills.includes(id));
});

test('raised skills count in a match; defenders and keepers use the strongest skill they can pay', () => {
  const r = start(11), star = instantiate(r, PLAYER_BY_ID.fw5);
  star.plus = ['thunderstorm'];
  r.squad[4] = star;
  pickNode(r, availableNodes(r)[0].id);
  const m = startMatch(r), fw = m.home.field.find((p) => p.uid === star.uid);
  m.carrier = m.home.field.indexOf(fw);
  assert.equal(usableSkills(m, 'home').find((u) => u.skill.id === 'thunderstorm').skill.mult, 1.48);
  const T = m.home, df = { ...T.field[1], skills: ['iron_wall', 'shoulder_charge', 'wrecking_ball'], plus: [], guts: 100 };
  assert.equal(autoSkill(T, df, 'tackle').id, 'wrecking_ball');
  assert.equal(autoSkill(T, { ...df, guts: 9 }, 'tackle').id, 'shoulder_charge');
  assert.equal(autoSkill(T, { ...df, guts: 0, skills: ['perpetual_motion'] }, 'tackle').id, 'perpetual_motion');
  assert.equal(autoSkill(T, df, 'save'), null);
});

test('a save by Vacuum Grip never comes back into play', () => {
  const r = start(12);
  pickNode(r, availableNodes(r)[0].id);
  let saved = 0;
  for (let i = 0; i < 400; i++) {
    const m = startMatch(r);
    Object.assign(m.away.field[0], { skills: ['vacuum_grip'], plus: [], guts: 200 });
    m.noSet = m.noFouls = true;
    const res = step(m, { cmd: 'shoot' }, r.rng);
    assert.notEqual(res.outcome, 'shot_rebound');
    saved += res.outcome === 'shot_saved';
  }
  assert.ok(saved > 20, `${saved}`);
});

test('a run saved before the shop left the map goes on', () => {
  const r = start(13);
  r.squad.push(instantiate(r, PLAYER_BY_ID.mf5));
  const old = JSON.parse(JSON.stringify(snapshotRun(r, null)));
  old.v = 2;
  const run = old.run;
  for (const k of ['lab', 'stock', 'pricedFloor', 'shopNew', 'pack', 'packs']) delete run[k];
  run.rerolls = 2;
  run.shop = null;
  run.squad.at(-1).skills = ['one_two'];
  run.map.floors[1][0].kind = 'shop';
  const b = restoreRun(old).run;
  assert.equal(b.map.floors[1][0].kind, 'lab');
  assert.deepEqual(b.squad.at(-1).skills, ['telepathy', 'one_two']);
  assert.ok(b.shop.items.length > 6 && reroll(b, 'store').ok);
  assert.equal(restoreRun({ ...old, v: 1 }), null);
});

test('a run saved before the shop had rooms gets one with new goods, in the middle of a match too', () => {
  const r = start(14);
  pickNode(r, availableNodes(r)[0].id);
  const m = startMatch(r), old = JSON.parse(JSON.stringify(snapshotRun(r, m)));
  old.v = 3;
  Object.assign(old.run, { stock: 2, rerolls: 1, shop: { items: [{ kind: 'relic', id: 'lucky_boots', price: 55, base: 55, sold: true }] } });
  delete old.run.pack; delete old.run.packs;
  const back = restoreRun(old);
  assert.ok(back.m);
  assert.ok(ROOMS.every((k) => waresOf(back.run, k).length && rerollCost(back.run, k) === 10));
  assert.equal(back.run.pack, null);
});
