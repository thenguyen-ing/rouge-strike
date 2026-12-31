// Screens longer than 16:9: the stage stays 480 wide and in the free part, the picture goes from edge to edge.
import test from 'node:test';
import assert from 'node:assert/strict';
import './match_screen.js';
import { Renderer, view, setView } from '../src/ui/renderer.js';
import { FIELD } from '../src/ui/turf.js';
import { drawIcon } from '../src/ui/icons.js';
import { face } from '../src/ui/common.js';
import { lookOf } from '../src/ui/look.js';
import { homeKit } from '../src/ui/kits.js';
import { MID, WIDE } from '../src/ui/match_camera.js';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { clientWidth: w, clientHeight: h });

test('a 16:9 screen shows the stage and nothing else', () => {
  const r = new Renderer(canvas(1280, 720));
  assert.deepEqual({ ...view }, { x0: 0, x1: 480, w: 480, l: 0, r: 480 });
  assert.equal(r.canvas.width / r.canvas.height, 16 / 9);
});

test('a long phone shows as much more on both sides, with the same height', () => {
  const r = new Renderer(canvas(800, 360));
  assert.equal(view.w, 600);
  assert.equal(view.x0, -60);
  assert.equal(view.x1, 540);
  assert.ok(Math.abs(r.canvas.width / r.canvas.height - 800 / 360) < 0.01);
  setView();
});

test('the stage keeps clear of a camera hole and of the buttons', () => {
  for (const [w, left, right] of [[600, 25, 0], [600, 0, 60], [648, 30, 60], [500, 10, 10], [480, 0, 0]]) {
    setView(w, left, right);
    assert.ok(view.x0 + left <= 1e-9 && view.x1 - right >= 480 - 1e-9, `${w} ${left} ${right}`);
    assert.ok(Math.abs(view.x1 - view.x0 - w) < 1e-9);
  }
  setView();
});

test('the scene is painted as far as the camera sees on the longest screen', () => {
  setView(648, 25, 0);
  assert.ok(MID.x + (view.x0 - MID.x) / WIDE.z >= FIELD.x0 && MID.x + (view.x1 - MID.x) / WIDE.z <= FIELD.x1);
  setView();
});

test('icons and faces are painted once and then copied, also on the canvas of the screen', () => {
  const make = document.createElement, r = new Renderer(canvas(800, 360));
  let made = 0;
  document.createElement = (...a) => { made++; return make(...a); };
  const frame = () => { drawIcon(r, 'node_shop', 10, 10, 20); face(r, lookOf({ id: 'x', name: 'Test' }), homeKit(), 0, 0, 40, 40); };
  try {
    frame();
    const first = made;
    assert.ok(first >= 2, 'both are kept');
    for (let i = 0; i < 3; i++) frame();
    assert.equal(made, first, 'nothing is painted again');
  } finally { document.createElement = make; setView(); }
});
