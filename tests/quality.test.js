// What keeps the game light: the levels of graphics, painting a little at a time, one group of the collection at a time.
import test from 'node:test';
import assert from 'node:assert/strict';
import './match_screen.js'; // a browser that swallows everything
import { LEVELS, Watch, guess } from '../src/ui/quality.js';
import { COLLECTION } from '../src/engine/collection.js';
import { NATION_LIST } from '../src/data/nations.js';

const { stamp, stampIfTime, budget, paintingLeft } = await import('../src/ui/manga.js');
const { collection } = await import('../src/ui/screens_system.js');
const { Renderer } = await import('../src/ui/renderer.js');

const run = (w, ms, n = 90) => { let changed = false; for (let i = 0; i < n; i++) changed = w.tick(ms) || changed; return changed; };

test('a slow device goes down a level as long as that helps, a fast one stays', () => {
  const fast = new Watch(0);
  assert.equal(run(fast, 16.7, 900), false);
  assert.equal(fast.level, 0);
  const slow = new Watch(0);
  assert.ok(run(slow, 45)); assert.equal(slow.level, 1);
  assert.ok(run(slow, 33)); assert.equal(slow.level, 2);
  assert.equal(run(slow, 17, 900), false); assert.equal(slow.level, 2);
});

test('30 pictures a second whatever we do is the phone saving power: the level comes back and stays', () => {
  const w = new Watch(1);
  run(w, 33.3); assert.equal(w.level, 2);
  run(w, 33.3); assert.equal(w.level, 1);
  run(w, 33.3, 900); assert.equal(w.level, 1);
});

test('levels only get lighter, and phones do not start at the top', () => {
  for (let i = 1; i < LEVELS.length; i++) for (const k of ['cap', 'kept', 'paint']) assert.ok(LEVELS[i][k] < LEVELS[i - 1][k], k);
  assert.equal(guess({}), 0);
  assert.equal(guess({ touch: true }), 1);
  assert.equal(guess({ touch: true, memory: 2, cores: 8 }), 2);
});

test('new pictures are painted as long as there is time, the others wait for the next frame', () => {
  const ctx = document.createElement('canvas').getContext('2d'), draw = () => {};
  budget(3);
  const done = Array.from({ length: 10 }, (_, i) => stampIfTime(ctx, `q${i}`, 0, 0, 4, 4, 1, draw));
  assert.ok(done[0] && !done[9] && paintingLeft());
  budget(3);
  assert.ok(stampIfTime(ctx, 'q0', 0, 0, 4, 4, 1, draw), 'what is there costs nothing');
  budget(Infinity);
  stamp(ctx, 'q9', 0, 0, 4, 4, 1, draw);
  assert.ok(stampIfTime(ctx, 'q9', 0, 0, 4, 4, 1, draw) && !paintingLeft());
});

test('players: one position at a time, or one country, whose whole squad is there', () => {
  const g = { r: new Renderer(document.createElement('canvas')), save: { seen: {}, unlocks: [] }, go() {} }, page = COLLECTION.findIndex((c) => c.id === 'player');
  collection.enter(g);
  collection.open(g, page);
  assert.deepEqual(collection.rail.map((k) => k.id), ['GK', 'DF', 'MF', 'FW']);
  const total = collection.rail.map((_, i) => { collection.jump(g, i); assert.ok(collection.cells.every((c) => c.o.pos === collection.rail[i].id)); collection.draw(g, g.r); return collection.cells.length; }).reduce((a, b) => a + b);
  assert.equal(total, COLLECTION[page].items.length);
  collection.event(g, { type: 'char', key: 'v' });
  assert.ok(collection.choosing);
  collection.draw(g, g.r);
  for (const k of ['down', 'right', 'down', 'up', 'left']) collection.event(g, { type: 'key', action: k });
  collection.event(g, { type: 'key', action: 'ok' });
  assert.ok(!collection.choosing && NATION_LIST.some((n) => n.id === collection.nation));
  assert.equal(collection.cells.length, 20);
  assert.ok(collection.cells.every((c) => c.o.nation === collection.nation));
  collection.jump(g, 2);
  assert.ok(collection.cells.length === 6 && collection.cells.every((c) => c.o.pos === 'DF'));
  collection.draw(g, g.r);
  collection.choose(g, null);
  assert.equal(collection.rail.length, 4);
});
