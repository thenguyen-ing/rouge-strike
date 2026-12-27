// The scene around the match: camera, ball, fans. They only watch, so the tests are about what the player relies on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MatchCamera, REST } from '../src/ui/match_camera.js';
import { Stadium, moodOf } from '../src/ui/stadium.js';
import { BallFx } from '../src/ui/ball_fx.js';
import { GROUND, px, py } from '../src/ui/pitch.js';

const run = (c, s, ...a) => { for (let i = 0; i < s * 60; i++) c.update(1 / 60, ...a); return c.view; };
const toScreen = (v, X, Y) => ({ x: (X - v.x) * v.z + v.cx, y: (Y - v.y) * v.z + v.cy });

test('a click lands where it is seen, wherever the camera is', () => {
  const c = new MatchCamera();
  for (const [ball, wide] of [[{ X: 240, Y: 100 }], [{ X: 465, Y: 30 }], [{ X: 12, Y: 178 }], [null, true]]) {
    const v = run(c, 0.4, null, ball, wide), s = toScreen(v, px(70), py(9)), w = c.toWorld(s.x, s.y);
    assert.ok(Math.abs(w.x - px(70)) < 1e-6 && Math.abs(w.y - py(9)) < 1e-6);
  }
});

test('while the ball rolls both keepers stay in the picture', () => {
  for (const X of [10, 240, 470]) for (const Y of [21, 179]) {
    const v = run(new MatchCamera(), 5, null, { X, Y });
    for (const x of [2.5, 97.5]) { const s = toScreen(v, px(x), py(16)); assert.ok(s.x > 7 && s.x < 473, `ball ${X}, keeper at ${s.x}`); }
    assert.ok(toScreen(v, 240, GROUND.y).y > 0 && toScreen(v, 240, GROUND.y + GROUND.h).y < 186);
  }
});

test('the camera never jumps, not even out of a close-up, and a kick dies away', () => {
  const c = new MatchCamera();
  c.update(1 / 60, { x: 400, y: 90, z: 2.1 }, null);
  let was = c.view;
  for (let i = 0; i < 120; i++) { const v = c.update(1 / 60, null, { X: 100, Y: 100 }); assert.ok(Math.abs(v.z - was.z) < 0.08 && Math.abs(v.x - was.x) < 14); was = v; }
  run(c, 3, null, { X: 240, Y: 93 });
  c.kick(1, 0, 1); c.bump(0.03);
  assert.ok(run(c, 0.05, null, { X: 240, Y: 93 }).x > 241);
  const v = run(c, 3, null, { X: 240, Y: 93 });
  assert.ok(Math.abs(v.x - 240) < 0.1 && Math.abs(v.z - REST) < 0.001);
});

test('less motion wanted: it stands still between the shots', () => {
  const c = new MatchCamera({ calm: true });
  c.kick(1, 0, 1);
  assert.deepEqual(run(c, 2, null, { X: 470, Y: 21 }), { x: 240, y: 93, z: 1, cx: 240, cy: 93 });
});

test('the fans know nothing before the player does', () => {
  const s = new Stadium(), m = { poss: 'home', f: { ball: { x: 50 } } }, an = { res: { side: 'home', outcome: 'shot_goal', goal: true } };
  for (let i = 0; i < 60; i++) s.update(1 / 60, m, an, true);
  assert.equal(s.goal, null); assert.ok(s.up.home < 0.05);
  s.update(1 / 60, m, an, false);
  assert.equal(s.goal.side, 'home'); assert.ok(s.up.home > 0.9 && s.up.away < 0.1);
  for (let i = 0; i < 60 * 10; i++) s.update(1 / 60, m, an, false);
  assert.equal(s.goal, null, 'one goal is celebrated once');
  assert.ok(moodOf({ side: 'away', outcome: 'shot_saved' }).home > 0);
});

test('the ball glides over a small step and is exact where the choreography leads it', () => {
  const b = new BallFx();
  b.move(100, 100, 0, 1 / 60, false);
  assert.ok(b.move(110, 100, 0, 1 / 60, false).X < 109);
  for (let i = 0; i < 60; i++) b.move(110, 100, 0, 1 / 60, false);
  assert.ok(Math.abs(b.at.X - 110) < 0.01);
  assert.equal(b.move(300, 100, 0, 1 / 60, false).X, 300, 'a new place is no movement');
  const c = new BallFx();
  let hits = 0;
  for (let i = 0; i < 30; i++) { const p = c.move(100 + Math.max(0, i - 10) * 8, 100, 0, 1 / 60, true); assert.equal(p.X, 100 + Math.max(0, i - 10) * 8); if (p.hit) hits++; }
  assert.equal(hits, 1, 'one kick, one impact');
});
