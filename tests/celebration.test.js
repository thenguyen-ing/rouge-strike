// The goal celebration: timing only, it never touches the match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DUR, SKIP_AFTER, SPLASH_AT, MATES_AT, MOVES, moveFor, mateK, meaning } from '../src/ui/celebration_timeline.js';

test('the page has time for every beat: run, splash, all three teammates, and a look at the whole', () => {
  assert.ok(SKIP_AFTER < SPLASH_AT && SPLASH_AT + 1 < MATES_AT);
  assert.equal(mateK(0, MATES_AT), 0);
  for (let i = 0; i < 3; i++) assert.equal(mateK(i, DUR - 1), 1);
  assert.ok(mateK(0, MATES_AT + 0.25) > mateK(1, MATES_AT + 0.25), 'one after the other');
});

test('a player changes his celebration from goal to goal', () => {
  assert.equal(new Set([1, 2, 3].map((n) => moveFor('Ilya Voss', n))).size, MOVES.length);
});

test('the line under the name says what the goal means', () => {
  const f = (a, b, c, d) => meaning({ home: a, away: b }, { home: c, away: d });
  assert.equal(f(0, 0, 1, 0), 'You take the lead');
  assert.equal(f(0, 1, 1, 1), 'Level again');
  assert.equal(f(0, 2, 1, 2), 'One goal behind');
  assert.equal(f(0, 3, 1, 3), '2 goals behind');
  assert.equal(f(1, 0, 2, 0), '2 goals ahead');
  assert.equal(f(0, 1, 2, 1), 'You take the lead'); // a goal can count double
});
