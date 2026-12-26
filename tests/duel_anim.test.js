// Timing of the pass and dribble animations, and what tells the skills apart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, startMatch, chooseStarter, opponentLevel, OPP_BASE } from '../src/engine/run.js';
import { step } from '../src/engine/match.js';
import { syncZone } from '../src/engine/field.js';
import { SKILLS } from '../src/data/skills.js';
import { ballAt, bend } from '../src/ui/shot_timeline.js';
import { passTimeline, chargeAt, CHARGE_END, slowInto } from '../src/ui/duel_timeline.js';

function pass(seed, cmd, men) {
  const run = newRun(1);
  chooseStarter(run, 0);
  run.node = { id: 'pass', kind: 'match', floor: 0 };
  const m = startMatch(run);
  m.noFouls = m.noSet = true;
  m.live = true;
  m.poss = 'home';
  m.carrier = 2;
  Object.assign(m.f.p.home[2], { x: 40, y: 16 });
  Object.assign(m.f.p.home[4], { x: 72, y: 16 });
  m.f.p.away.forEach((p, i) => { if (i) Object.assign(p, i <= men ? { x: 44 + i * 7, y: 17 + i } : { x: 90, y: 2 }); });
  syncZone(m);
  return step(m, { cmd, aim: { x: 72, y: 16 } }, makeRng(seed));
}

test('a pass slows down in front of everybody who can reach it and is decided at the end of the clash', () => {
  const seen = new Set();
  for (let s = 0; s < 600; s++) {
    const res = pass(s, s % 3 ? 'pass' : 'long', s % 4);
    const tl = passTimeline(res, undefined);
    assert.equal(tl.stops.length, res.near.filter((n) => !n.over).length);
    assert.ok(tl.stops.filter((q) => q.full).length <= 2);
    assert.ok(tl.dur < 6, `too long: ${tl.dur}`);
    let u = 0;
    for (let t = 0; t <= tl.end + 0.05; t += 0.02) { const b = ballAt(tl, t); assert.ok(b.u >= u - 1e-9 && b.u <= 1); u = b.u; }
    assert.ok(Math.abs(u - 1) < 1e-9);
    assert.deepEqual(tl.at(0), { x: tl.from.x, y: tl.from.y });
    if (tl.cut) { const last = tl.stops.at(-1); assert.ok(!last.won && last.full && last.u === 1 && last.at === tl.end); }
    seen.add(tl.cut ? 'cut' : tl.stops.length ? 'squeezed' : 'clean');
  }
  assert.deepEqual([...seen].sort(), ['clean', 'cut', 'squeezed']);
});

test('the charge goes back, slow, clash, done; slowInto never runs backwards', () => {
  const modes = [];
  let last = -1;
  for (let t = 0; t < CHARGE_END + 0.2; t += 0.01) {
    const { mode } = chargeAt(t);
    if (modes.at(-1) !== mode) modes.push(mode);
    const v = slowInto(t, 0.4);
    assert.ok(v > last);
    last = v;
  }
  assert.deepEqual(modes, ['back', 'slow', 'clash', 'done']);
});

test('every attacking skill of a type has its own animation, and bent shots still start and end on the line', () => {
  for (const type of ['shoot', 'dribble', 'pass']) {
    const looks = Object.values(SKILLS).filter((s) => s.type === type && !s.boss).map((s) => s.anim);
    assert.equal(new Set(looks).size, looks.length, `${type}: ${looks}`);
  }
  for (const look of ['drive', 'curve', 'knuckle', 'phantom', 'meteor']) for (const u of [0, 1]) assert.ok(Math.abs(bend(look, u, 25)) < 1e-9);
  assert.ok(bend('curve', 0.5, 25) > 5);
});

test('the first stages are harder than the straight line, but still get harder with every stage', () => {
  assert.ok(opponentLevel(0, 'match', 0) > OPP_BASE);
  for (let s = 1; s < 5; s++) assert.ok(opponentLevel(s, 'match', 0) > opponentLevel(s - 1, 'match', 2));
  assert.ok(opponentLevel(0, 'elite', 1) > opponentLevel(0, 'match', 1));
});
