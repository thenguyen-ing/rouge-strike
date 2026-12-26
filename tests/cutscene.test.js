// Which cutscenes follow what, and their timing. They never touch the match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sceneList, durOf, blowAt, armAt, cardShown, SKIP_AFTER, TWEETS, CARD_AT, RED_AT, DUR } from '../src/ui/cutscene_timeline.js';

const play = { phase: 'play', set: null, carrier: 2 };
const kinds = (m, res) => sceneList({ ...play, ...m }, res).map((s) => s.kind);

test('scenes follow the exchange: whistle before card, goal before the final whistle', () => {
  assert.deepEqual(kinds({}, { side: 'home' }), []);
  assert.deepEqual(kinds({}, { side: 'home', foul: { by: 1, card: null } }), ['whistle']);
  assert.deepEqual(kinds({}, { side: 'home', foul: { by: 1, card: 'yellow' } }), ['whistle', 'card']);
  assert.deepEqual(kinds({ phase: 'ended' }, { side: 'home', foul: { by: 1, card: 'red' } }), ['whistle', 'card', 'full']);
  assert.deepEqual(kinds({ phase: 'half' }, { side: 'home', goal: true }), ['goal', 'half']);
  assert.deepEqual(kinds({}, { side: 'away', goal: true }), []);
  assert.deepEqual(kinds({ phase: 'ended' }, null), ['full']);
});

test('the offender is on the defending side, the corner taker on the side that has it', () => {
  assert.equal(sceneList(play, { side: 'home', foul: { by: 3, card: 'red' } })[1].side, 'away');
  const [c] = sceneList({ ...play, set: { type: 'corner', side: 'away' } }, { side: 'away', corner: true });
  assert.deepEqual([c.kind, c.side, c.by], ['corner', 'away', 2]);
});

test('every beat fits into its scene', () => {
  for (const d of Object.values(DUR)) assert.ok(d > SKIP_AFTER + 1);
  assert.ok(TWEETS.at(-1) + 1.3 < DUR.half);
  assert.ok(armAt(0) === 0 && armAt(CARD_AT) === 1);
  assert.ok(durOf({ kind: 'card', card: 'second' }) > RED_AT + 1);
  assert.equal(cardShown('second', RED_AT - 0.1), 'yellow');
  assert.equal(cardShown('second', RED_AT), 'red');
  for (const k of ['whistle', 'half', 'full']) for (let t = 0; t < 4; t += 0.05) assert.ok(blowAt(k, t) >= 0 && blowAt(k, t) <= 1);
});
