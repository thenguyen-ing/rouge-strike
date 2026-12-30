// Saving a run in progress, the collection and the key bindings.
import test from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { newRun, chooseStarter, availableNodes, pickNode, startMatch, finishMatch, choosePerk, chooseReward, leaveShop, completeNode, train } from '../src/engine/run.js';
import { newDailyRun } from '../src/engine/daily.js';
import { metaFor } from '../src/engine/meta.js';
import { applyEvent, eventOptionOk } from '../src/engine/events.js';
import { step } from '../src/engine/match.js';
import { stepField } from '../src/engine/field.js';
import { autoPlayMatch } from '../src/engine/ai.js';
import { canUpgrade, upgradeSkill } from '../src/engine/lab.js';
import { takePack, packRoom } from '../src/engine/packs.js';
import { snapshotRun, restoreRun } from '../src/engine/snapshot.js';
import { COLLECTION, discover, isNew, markSeen, isFound } from '../src/engine/collection.js';
import { bind, actionOf, keyOf, keyId, keyText, loadBinds, changedBinds, resetBinds } from '../src/ui/keys.js';
import { makeRng } from '../src/rng.js';

const start = (seed, level = 1) => { const r = newRun(seed, metaFor({ unlocks: ['u_shots'], upgrades: { up_bench: 1 } }), level); chooseStarter(r, 0); return r; };
const disk = (run, m) => restoreRun(JSON.parse(JSON.stringify(snapshotRun(run, m))));
const plain = (run, m = null) => snapshotRun(run, m);

test('an RNG continues from its stored state', () => {
  const a = makeRng(5);
  a.next();
  const b = makeRng(0, a.state());
  assert.deepEqual([a.next(), a.next()], [b.next(), b.next()]);
});

// Plays whole runs twice: once straight through, once saved and loaded before every single step.
const NEXT = {
  map: (r) => pickNode(r, availableNodes(r)[r.visited.length % availableNodes(r).length].id),
  intro: (r) => { const m = startMatch(r); autoPlayMatch(m, r.rng); if (m.winner !== 'home') { m.winner = 'home'; m.score.home = m.score.away + 1; } finishMatch(r, m); },
  shop: leaveShop, lab: (r) => upgradeSkill(r, r.squad.find((p) => p.skills.some((s) => canUpgrade(p, s)))?.uid, r.squad.flatMap((p) => p.skills.filter((s) => canUpgrade(p, s)))[0]).ok || completeNode(r), market: completeNode, wager: (r) => { r.phase = 'intro'; },
  rest: (r) => train(r, r.squad[1].uid, 'tac'),
  event: (r) => { applyEvent(r, 1); completeNode(r); },
  perk: (r) => choosePerk(r, r.perkChoices[0]), reward: (r) => chooseReward(r, r.rewardChoices[0]),
};
test('a run that is saved and loaded before every step plays out the same', slow, () => {
  for (const [seed, level] of [[11, 1], [12, 5], [13, 8]]) {
    const a = start(seed, level);
    let b = start(seed, level), n = 0;
    while (a.phase !== 'won' && n++ < 200) {
      b = disk(b).run;
      const phase = a.phase;
      assert.equal(b.phase, phase);
      assert.deepEqual(b.pack, a.pack);
      if (a.pack) { takePack(a, packRoom(a) ? [0] : []); takePack(b, packRoom(b) ? [0] : []); continue; } // opened before anything else
      NEXT[phase](a);
      NEXT[phase](b);
    }
    assert.equal(a.phase, 'won');
    assert.deepEqual(plain(b), plain(a));
  }
});

test('a match goes on from the middle, exchange by exchange', () => {
  const a = start(21, 6);
  pickNode(a, availableNodes(a)[0].id);
  const ma = startMatch(a);
  let b = disk(a, ma);
  for (let i = 0; i < 25 && ma.phase === 'play'; i++) {
    const cmd = ma.poss === 'home' ? { cmd: 'dribble' } : { cmd: 'tackle' };
    ma.live = b.m.live = true;
    stepField(ma, 0.05, { dx: 1, dy: 0 }, a.rng);
    stepField(b.m, 0.05, { dx: 1, dy: 0 }, b.run.rng);
    step(ma, cmd, a.rng);
    step(b.m, cmd, b.run.rng);
    if (ma.recv || ma.set) break;
    b = disk(b.run, b.m);
  }
  assert.deepEqual(plain(b.run, b.m), plain(a, ma));
  assert.equal(b.m.home.mods.mul('actionCost'), 2); // the level rule is back
});

test('saving does not change the running game', () => {
  const run = start(3), before = JSON.stringify(run.map);
  snapshotRun(run);
  assert.equal(JSON.stringify(run.map), before);
  assert.ok(run.map.byId && run.meta.unlocked instanceof Set);
});

test('an event cannot be chosen twice by reloading', () => {
  const run = start(4);
  pickNode(run, availableNodes(run)[0].id);
  run.phase = 'event';
  run.event = { id: 'bootcamp' };
  let { run: r } = disk(run);
  assert.ok(eventOptionOk(r, 0));
  applyEvent(r, 0);
  r = disk(r).run;
  assert.ok(r.eventDone);
  assert.equal(applyEvent(r, 0).ok, false);
  completeNode(r);
  assert.equal(r.eventDone, null);
});

test('broken, old or missing saves are ignored', () => {
  const good = JSON.parse(JSON.stringify(snapshotRun(start(1))));
  assert.ok(restoreRun(good));
  for (const bad of [null, undefined, {}, 'x', { ...good, v: 99 }, { v: 1 }, { ...good, run: { ...good.run, event: 'gone' } }]) assert.equal(restoreRun(bad), null);
});

test('a daily run stays a daily run', () => {
  const run = newDailyRun('2026-01-02');
  chooseStarter(run, 1);
  const { run: r } = disk(run);
  assert.equal(r.daily, '2026-01-02');
  assert.equal(r.meta.unlocked, null);
});

test('collection: everything you hold is found once, new until looked at', () => {
  const save = {}, run = start(9);
  run.relics.push('lucky_boots');
  const first = discover(save, run);
  assert.ok(first.includes('lucky_boots') && first.includes(run.squad[0].id) && first.includes(run.coach));
  assert.deepEqual(discover(save, run), []);
  assert.ok(isNew(save, 'lucky_boots'));
  markSeen(save, 'lucky_boots');
  assert.ok(!isNew(save, 'lucky_boots') && isFound(save, 'lucky_boots'));
  markSeen(save, 'magic_whistle');
  assert.ok(!isFound(save, 'magic_whistle'));
  const ids = COLLECTION.flatMap((c) => c.items.map((o) => o.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('keys: rebinding swaps, saves only changes and never loses an action', () => {
  resetBinds();
  assert.equal(actionOf('X'), 'ok');
  assert.ok(bind('ok', 'V'));
  assert.equal(actionOf('V'), 'ok');
  assert.equal(keyOf('menu'), 'X');
  assert.deepEqual(changedBinds(), { ok: 'V', menu: 'X' });
  assert.equal(actionOf('Enter'), 'ok');
  assert.equal(bind('ok', 'Escape'), false);
  assert.equal(keyText('{ok}: buy    {nope}'), 'V: buy    {nope}');
  resetBinds();
  loadBinds({ ok: 'J' });
  assert.equal(actionOf('J'), 'ok');
  loadBinds({ ok: 'Z' }); // clashes with back
  assert.equal(actionOf('Z'), 'back');
  loadBinds({ ok: 5, fly: 'K' });
  assert.equal(actionOf('X'), 'ok');
  assert.equal(keyId({ key: 'x', code: 'KeyX' }), 'X');
  assert.equal(keyId({ key: 'Process', code: 'KeyX' }), 'X'); // Vietnamese and other input methods
  assert.equal(keyId({ key: ' ', code: 'Space' }), 'Space');
});
