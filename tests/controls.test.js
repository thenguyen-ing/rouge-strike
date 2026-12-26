// Touch and controller: what a tap confirms, what the buttons of a pad become, and help that fits the way to play.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PadReader, REPEAT_AFTER } from '../src/ui/gamepad.js';
import { List, Cards } from '../src/ui/widgets.js';
import { keyText } from '../src/ui/keys.js';

const pad = (on = [], axes = [0, 0], more = {}) => ({ mapping: 'standard', id: 'pad', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: on.includes(i) })), ...more });
const acts = (s) => s.press.map((p) => p.act + (p.repeat ? '*' : ''));

test('PS4 buttons become the actions the user asked for, once per press', () => {
  const p = new PadReader();
  assert.deepEqual(acts(p.read(pad([0]), 0)), [], 'the press that wakes the pad up does nothing');
  p.read(pad(), 10);
  for (const [i, act] of [[0, 'ok'], [1, 'back'], [2, 'menu'], [4, 'prev'], [5, 'next'], [9, 'pause'], [12, 'up'], [15, 'right']]) {
    assert.deepEqual(acts(p.read(pad([i]), 20)), [act]);
    assert.deepEqual(acts(p.read(pad([i]), 30)), [], 'held is not pressed again');
    p.read(pad(), 40);
  }
  assert.ok(p.read(pad([3]), 50).held.has('stats'));
});

test('a pad without the standard layout still has its Cross as ok', () => {
  const p = new PadReader(), raw = { mapping: '', id: '054c-09cc-Wireless Controller' };
  p.read(pad([], [0, 0], raw), 0);
  assert.deepEqual(acts(p.read(pad([1], [0, 0], raw), 1)), ['ok']);
});

test('the stick runs freely, moves in menus with a repeat, and ignores drift', () => {
  const p = new PadReader();
  p.read(pad(), 0);
  let s = p.read(pad([], [0.1, 0.1]), 1);
  assert.deepEqual([s.dx, s.dy, s.active, acts(s)], [0, 0, false, []]);
  s = p.read(pad([], [0.8, -0.3]), 2);
  assert.deepEqual([s.dx, s.dy, acts(s)], [0.8, -0.3, ['right']]);
  assert.deepEqual(acts(p.read(pad([], [0.5, 0]), 3)), [], 'wobbling does not press again');
  assert.deepEqual(acts(p.read(pad([], [0.8, 0]), 2 + REPEAT_AFTER)), ['right*']);
});

const tap = (x, y) => ({ type: 'click', touch: true, x, y });
test('a finger taps twice to confirm, a mouse clicks once', () => {
  for (const w of [new List({ x: 0, y: 0, w: 100, rows: 3, rowH: 10, silent: true, items: [{}, {}, {}] }), new Cards({ x: 0, y: 0, w: 90, h: 30, gap: 0, silent: true, items: [{}, {}, {}] })]) {
    const at = w instanceof List ? (i) => [5, i * 10 + 5] : (i) => [i * 30 + 5, 5];
    assert.equal(w.handle(tap(...at(0))), null, 'also for the one that is chosen already');
    assert.equal(w.handle(tap(...at(1))), null);
    assert.equal(w.idx, 1);
    assert.deepEqual(w.handle(tap(...at(1))), { ok: 1 });
    assert.equal(w.handle(tap(...at(1))), null, 'and twice again for the next time');
    const [x, y] = at(2);
    assert.deepEqual(w.handle({ type: 'click', x, y }), { ok: 2 });
  }
});

test('a finger pulls a long list and stops at its ends', () => {
  const l = new List({ x: 0, y: 0, w: 100, rows: 3, rowH: 10, silent: true, items: Array(8).fill({}) });
  const drag = (y, first) => l.handle({ type: 'drag', touch: true, first, x0: 5, y0: 25, x: 5, y });
  drag(5, true);
  assert.equal(l.top, 2);
  drag(-200);
  assert.equal(l.top, 5);
  drag(300);
  assert.equal(l.top, 0);
});

test('help names the button in the hand of the player', () => {
  const s = 'Left / Right: choose    {ok}: take it    {back}: back';
  assert.equal(keyText(s, 'keys'), 'Left / Right: choose    X: take it    Z: back');
  assert.equal(keyText(s, 'pad'), 'Left / Right: choose    ✕: take it    ○: back');
  assert.equal(keyText(s, 'touch'), 'Tap again: take it');
  assert.equal(keyText('{hold}: skip', 'keys'), 'Hold X: skip');
  assert.equal(keyText('{hold}: skip', 'touch'), 'Hold: skip');
});
