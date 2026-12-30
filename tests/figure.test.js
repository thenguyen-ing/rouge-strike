// The poses of the full-body players: complete, inside the stamp, feet on the ground; and everybody has a look.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { POSES, BOX, frameOf, place } from '../src/ui/figure.js';
import { LOOKS, lookOf } from '../src/ui/look.js';
import { PLAYERS } from '../src/data/players.js';
import { STYLES, JAW, EYES, BROWS, NOSES, MOUTHS, BEARDS } from '../src/ui/parts.js';

test('every pose the screens ask for exists', () => {
  const dir = new URL('../src/ui/', import.meta.url), used = new Set();
  const files = [...readdirSync(dir), ...readdirSync(new URL('match/', dir)).map((f) => `match/${f}`)].filter((f) => f.endsWith('.js'));
  for (const f of files) for (const [, expr] of readFileSync(new URL(f, dir), 'utf8').matchAll(/pose(?: =|:) ([^,;}]+)/g)) for (const [, name] of expr.matchAll(/(?:^|[?:(] ?)'([a-z]+)'/g)) used.add(name);
  assert.ok(used.has('kick') && used.has('down') && used.size >= 8);
  for (const name of used) assert.ok(POSES[name], `no pose "${name}"`);
});

test('every body fits into the stamp in every pose, and the lowest point stands on the grass', () => {
  for (const look of Object.values(LOOKS)) for (const [name, frames] of Object.entries(POSES)) frames.forEach((_, i) => {
    const { J, P, dx, dy } = place(look, name, i), k = 0.0255;
    const at = ([x, y]) => [(x + dx) * k, 6 + (y + dy) * k];
    for (const q of [J.neck, J.eye, ...[J.aN, J.aF].flatMap((a) => [a.E, a.W]), ...[J.lN, J.lF].flatMap((l) => [l.K, l.heel, l.toe])]) {
      const [x, y] = at(q);
      assert.ok(x > BOX.x && x < BOX.x + BOX.w && y > BOX.y && y < BOX.y + BOX.h, `${look.key} ${name} ${i}: ${x}, ${y}`);
      assert.ok(y <= 6.01 - (P.loop ? 0 : P.lift ?? 0), `${look.key} ${name} ${i} sinks into the grass: ${y}`);
    }
  });
});

test('loops wrap around in both directions, the other poses play once and stay', () => {
  assert.equal(POSES.run.length, 8);
  assert.equal(frameOf('run', 9.9), 1);
  assert.equal(frameOf('run', -1), 7);
  assert.equal(frameOf('stand', 12), 0);
  assert.equal(frameOf('kick', 5, 0), 0);
  assert.equal(frameOf('kick', 5, 9), POSES.kick.length - 1);
  assert.equal(frameOf('kick', 5), POSES.kick.key); // a still picture
});

test('every player has a look of his own made of parts that exist, always the same one', () => {
  const seen = new Set();
  for (const p of PLAYERS) {
    const l = LOOKS[p.id];
    assert.ok(l, p.id);
    assert.equal(l.gloves, p.pos === 'GK');
    assert.ok(STYLES[l.look.hair] && l.look.tone && JAW[l.look.jaw] && EYES[l.look.eyes] && BROWS[l.look.brows] && NOSES[l.look.nose] && MOUTHS[l.look.mouth], p.id);
    assert.ok(!l.look.beard || BEARDS[l.look.beard], p.id);
    if (!p.id.includes('_')) seen.add(`${l.look.hair}${l.look.tone}`); // the national squads: nations.test.js
  }
  assert.equal(seen.size, PLAYERS.filter((p) => !p.id.includes('_')).length);
  const opp = { id: 'opp1', name: 'Somebody', pos: 'GK' };
  assert.equal(lookOf(opp), lookOf({ ...opp }));
  assert.ok(lookOf(opp).gloves);
});
