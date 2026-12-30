// Packs of players: what is inside, what a beaten boss gives, who may stay, and the price of opening one.
import test from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { newRun, chooseStarter, startStage, finishMatch, maxSquad } from '../src/engine/run.js';
import { drawPack, takePack, packRoom, packOdds } from '../src/engine/packs.js';
import { buy, waresOf, sellPlayer, canSell } from '../src/engine/shop.js';
import { snapshotRun, restoreRun } from '../src/engine/snapshot.js';
import { metaFor, contentOpen } from '../src/engine/meta.js';
import { PACKS, SHOP_PACKS } from '../src/data/packs.js';
import { PLAYER_BY_ID } from '../src/data/players.js';
import { priceOf } from '../src/data/editions.js';

await import('./match_screen.js'); // a browser to draw in
const { pack: packScreen } = await import('../src/ui/screens_pack.js');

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

test('only a boss leaves a pack, and the last one does not', () => {
  for (const [kind, phase] of [['match', 'map'], ['wager', 'map'], ['elite', 'reward']]) {
    const r = at(7), { coins } = r;
    win(r, kind);
    assert.equal(r.pack, null, kind);
    assert.equal(r.phase, phase);
    assert.ok(r.coins > coins);
  }
  const r = at(7), { coins } = r;
  win(r, 'boss');
  assert.equal(r.pack.id, 'boss');
  assert.equal(r.pack.cards.length, 5);
  assert.deepEqual(r.pack.won, { kind: 'boss', coins: r.coins - coins });
  assert.equal(r.phase, 'perk');
  const last = at(8, 4);
  win(last, 'boss');
  assert.equal(last.phase, 'won');
  assert.equal(last.pack, null);
  const lost = at(9);
  lost.node = { id: 'x', kind: 'match', floor: 1, next: [] };
  finishMatch(lost, { winner: 'away', score: { home: 0, away: 1 } });
  assert.equal(lost.pack, null);
});

test('a run saved with the pack of an ordinary match goes on without it', () => {
  const r = at(10);
  r.pack = { ...drawPack(r, 'boss'), id: 'match', won: { kind: 'match', coins: 40 } };
  const back = restoreRun(JSON.parse(JSON.stringify(snapshotRun(r)))).run;
  assert.equal(back.pack, null);
  assert.equal(back.phase, 'map');
});

test('with a full squad you sell somebody while the pack is open, and the mouse finds the way back to it', () => {
  const run = at(11), g = { run, go(name) { this.at = name; }, route() { this.at = 'route'; }, toast() {} }, s = Object.create(packScreen);
  while (run.squad.length < maxSquad(run)) run.squad.push({ ...run.squad[1], uid: 900 + run.squad.length });
  run.pack = { ...drawPack(run, 'boss'), won: { kind: 'boss', coins: 80 } };
  s.enter(g);
  s.to('cards'); s.cards.forEach((c) => { c.done = true; });
  const click = (x, y) => s.event(g, { type: 'click', x, y }), key = (id) => { const b = s.keys().find((k) => k.id === id); click(b.x + 5, b.y + 5); };
  s.toggle(g, 0);
  assert.equal(s.kept.size, 0, 'no room');
  key('sell');
  assert.deepEqual(s.touch(), [['back', 'Back']]);
  const n = run.squad.length;
  click(120, 72 + 14 + 5); // the second in the list
  assert.equal(run.squad.length, n - 1);
  assert.equal(s.mode, 'sell', 'he may sell another one');
  click(340, 222); // "Back to the pack"
  assert.equal(s.mode, 'list');
  assert.ok(run.pack);
  s.toggle(g, 0);
  key('done');
  assert.equal(run.squad.length, n);
  assert.equal(run.pack, null);
  assert.equal(g.at, 'route');
});

test('holding the button turns every card at once: one flight for all balls, and letting go is no click', () => {
  const real = performance.now; let clock = 1e6;
  performance.now = () => clock;
  try {
    const run = at(12), press = { at: clock + 1, used: false };
    const g = { run, input: { heldSince: (s) => (press.at >= s && !press.used ? (clock - press.at) / 1000 : 0), usePress() { press.used = true; } } }, s = Object.create(packScreen);
    run.pack = { ...drawPack(run, 'boss'), won: { kind: 'boss', coins: 80 } };
    s.enter(g);
    const go = (sec) => { for (let i = 0; i < sec * 50; i++) { clock += 20; s.update(g); } };
    go(3);
    assert.equal(s.stage, 'cards');
    assert.ok(press.used);
    assert.equal(new Set(s.cards.map((c) => c.at)).size, 1, 'all start together');
    assert.ok(s.cards[0].at !== null && new Set(s.cards.map((c) => c.flip.fly)).size === 1, 'and are hit together');
    go(4);
    assert.ok(s.all);
    assert.equal(s.kept.size, 0);
    // one by one as before without holding
    run.pack = { ...drawPack(run, 'boss'), won: { kind: 'boss', coins: 80 } };
    s.enter(g); s.to('cards'); s.press(g, 'all');
    go(1);
    assert.equal(s.cards.filter((c) => c.at !== null && !c.done).length, 1);
    assert.ok(s.cards.some((c) => c.at === null));
    go(20);
    assert.ok(s.all);
  } finally { performance.now = real; }
});

test('buying packs to sell the players loses money', slow, () => {
  for (const stage of [0, 2, 4]) for (const id of SHOP_PACKS) {
    let gain = 0;
    for (let s = 1; s <= 250; s++) {
      const values = drawPack(at(s, stage), id).cards.map((c) => priceOf(rarity(c), c.edition)).sort((a, b) => b - a).slice(0, PACKS[id].keep);
      gain += values.reduce((a, b) => a + b, 0) / 2 - PACKS[id].price;
    }
    assert.ok(gain / 250 < 1, `${id} in stage ${stage + 1}: ${(gain / 250).toFixed(1)}`);
  }
});
