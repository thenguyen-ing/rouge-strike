// New stock: only what was not bought changes, bought places stay sold out until the next stage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, chooseStarter, startStage } from '../src/engine/run.js';
import { reroll, waresOf, soldOut, ROOMS, buy, skillTargets, refreshShelf } from '../src/engine/shop.js';

const start = (s) => { const r = newRun(s); chooseStarter(r, 0); r.coins = 99999; return r; };
const get = (r, it) => { const p = it.kind === 'skill' && skillTargets(r, it.id)[0]; if (it.kind === 'skill' && !p) return false; const ok = buy(r, r.shop.items.indexOf(it), p?.uid).ok; r.pack = null; return ok; };

test('new stock leaves sold places alone, fills the others in place, and never offers a bought thing again', () => {
  for (let s = 1; s <= 40; s++) for (const room of ROOMS) {
    const r = start(s), got = waresOf(r, room).filter((it, i) => i % 2 === 0 && get(r, it));
    for (let k = 0; k < 3; k++) {
      const old = waresOf(r, room);
      assert.ok(reroll(r, room).ok);
      const now = waresOf(r, room);
      assert.deepEqual(now.map((i) => i.kind), old.map((i) => i.kind));
      now.forEach((it, i) => assert.equal(soldOut(it), got.includes(it), `${room} ${i}`));
      for (const it of got) assert.equal(now.filter((n) => n.kind === it.kind && n.id === it.id).length, 1);
      assert.equal(new Set(now.map((i) => i.kind + i.id)).size, now.length);
    }
    startStage(r, 1);
    assert.ok(waresOf(r, room).every((i) => !i.sold));
  }
});

test('a room that is sold out takes no money for new stock; what you got elsewhere is replaced', () => {
  const r = start(3);
  for (const it of waresOf(r, 'store')) assert.ok(get(r, it));
  const { coins } = r;
  assert.equal(reroll(r, 'store').ok, false);
  assert.equal(r.coins, coins);
  const q = start(4), it = waresOf(q, 'store')[0];
  q.relics.push(it.id); refreshShelf(q);
  assert.ok(it.sold && !soldOut(it));
  reroll(q, 'store');
  assert.ok(!waresOf(q, 'store').some((i) => i.sold));
});
