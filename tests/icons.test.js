// Everything the game can show in a tile has a drawing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COLLECTION } from '../src/engine/collection.js';
import { TAGS } from '../src/data/tags.js';
import { hasArt } from '../src/ui/icon_art.js';

test('every skill, relic, perk, coach, curse, tag and map node has an icon', () => {
  const ids = COLLECTION.filter((c) => c.id !== 'player').flatMap((c) => c.items.map((o) => o.id));
  assert.ok(ids.length > 70);
  ids.push(...Object.keys(TAGS), ...['match', 'elite', 'shop', 'lab', 'rest', 'event', 'wager', 'market', 'boss'].map((k) => `node_${k}`));
  assert.deepEqual(ids.filter((id) => !hasArt(id)), []);
});
