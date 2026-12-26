// Hover help: every icon explains itself and says whether it helps or hurts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COLLECTION } from '../src/engine/collection.js';
import { TAGS } from '../src/data/tags.js';
import { TENDENCIES } from '../src/data/tactics.js';
import { RELICS } from '../src/data/relics.js';
import { PERKS } from '../src/data/perks.js';
import { CURSES } from '../src/data/curses.js';
import { KIND_LABEL } from '../src/engine/map.js';
import { tipOf, effectOf, tip, tipAt, clearTips } from '../src/ui/tips.js';

test('everything with an icon has a tip with a name and a text', () => {
  const ids = [...COLLECTION.filter((c) => c.id !== 'player').flatMap((c) => c.items.map((o) => o.id)), ...Object.keys(TAGS),
    ...Object.keys(KIND_LABEL).map((k) => `node_${k}`), ...Object.keys(TENDENCIES).map((k) => `ten_${k}`)];
  assert.equal(new Set(ids).size, ids.length, 'ids are unique, so an icon can only mean one thing');
  for (const id of ids) {
    const e = tipOf(id);
    assert.ok(e?.name && e.kind && e.lines.length && e.lines.every(Boolean), id);
  }
  assert.equal(tipOf('nothing'), null);
});

test('a tip says whether the thing helps, hurts or does both', () => {
  for (const c of Object.values(CURSES)) assert.equal(effectOf(c), 'bad', c.id);
  for (const id of ['glass_ball']) assert.equal(effectOf(RELICS[id]), 'mixed');
  for (const id of ['clipboard', 'lucky_boots', 'cursed_idol', 'hot_streak']) assert.equal(effectOf(RELICS[id]), 'good', id);
  for (const id of ['all_in', 'fortress', 'tiki_taka']) assert.equal(effectOf(PERKS[id]), 'mixed', id);
  for (const id of ['rich_club', 'samba_school', 'galacticos']) assert.equal(effectOf(PERKS[id]), 'good', id);
});

test('the tip on top wins, also when drawn scaled or mirrored', () => {
  clearTips();
  const r = { scale: 2, ctx: { getTransform: () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }) } };
  tip(r, 'under', 0, 0, 50, 50);
  tip(r, 'over', 10, 10, 10, 10);
  assert.equal(tipAt({ x: 15, y: 15 }).id, 'over');
  assert.equal(tipAt({ x: 40, y: 40 }).id, 'under');
  assert.equal(tipAt({ x: 60, y: 5 }), null);
  tip({ scale: 2, ctx: { getTransform: () => ({ a: -2, b: 0, c: 0, d: 2, e: 200, f: 0 }) } }, 'mirror', 0, 0, 10, 10);
  assert.equal(tipAt({ x: 95, y: 5 }).id, 'mirror');
  clearTips();
  assert.equal(tipAt({ x: 15, y: 15 }), null);
});
