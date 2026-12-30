// The holds that make shots, skills and big saves dramatic: who gets them, and that they never tell the result.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, startMatch, chooseStarter } from '../src/engine/run.js';
import { step } from '../src/engine/match.js';
import { syncZone } from '../src/engine/field.js';
import { SKILLS } from '../src/data/skills.js';
import { holdsFor, held, warp, wallTime } from '../src/ui/hype_timeline.js';
import { makeAnim } from '../src/ui/match_anim.js';

function anim(seed, cmd, { skill = null, x = 78, keeper = null } = {}) {
  const run = newRun(1);
  chooseStarter(run, 0);
  run.node = { id: 'hype', kind: 'match', floor: 0 };
  const m = startMatch(run);
  m.noFouls = m.noSet = m.live = true;
  m.poss = 'home';
  m.carrier = 4;
  m.home.field[4].skills = skill ? [skill] : [];
  for (const p of m.away.field) p.skills = [];
  Object.assign(m.home.field[4].stats, { sho: 10, pow: 11 }); // whoever the seed puts there
  if (keeper) Object.assign(m.away.field[0].stats, keeper);
  Object.assign(m.f.p.home[4], { x, y: 16 });
  m.f.p.away.forEach((p, i) => { if (i) Object.assign(p, { x: 30, y: 2 + i }); });
  Object.assign(m.f.p.away[1], { x: x + 2, y: 18 });
  m.eng = 1;
  syncZone(m);
  const res = step(m, { cmd, skillId: skill ?? undefined, aim: cmd === 'pass' ? { x: x + 12, y: 16 } : undefined }, makeRng(seed));
  return makeAnim(m, res);
}

test('plain dribbles, passes and walls have no holds and keep their length', () => {
  for (let s = 0; s < 60; s++) for (const cmd of ['dribble', 'pass', 'wall']) {
    const an = anim(s, cmd);
    assert.deepEqual(an.holds, []);
    assert.equal(an.dur, an.pre + an.body); // pre: a tackle comes before the pass
    assert.equal(an.reveal, an.pre + an.hit);
  }
});

test('every shot winds up and strikes; a skill holds longer and is the only strike with a manga frame', () => {
  for (let s = 0; s < 60; s++) {
    const plain = anim(s, 'shoot'), skill = anim(s, 'shoot', { skill: 'drive_shot' });
    if ([plain, skill].some((an) => an.res.outcome === 'tackled')) continue; // he never got to shoot
    for (const an of [plain, skill]) assert.deepEqual(an.holds.slice(0, 2).map((h) => h.kind), ['coil', 'strike']);
    assert.ok(skill.holds[0].dur > plain.holds[0].dur && skill.holds[1].frame && !plain.holds[1].frame);
    assert.ok(held(plain.holds) < 1.1 && held(skill.holds) < 1.6, `${held(plain.holds)} ${held(skill.holds)}`);
  }
});

test('skills of the other commands get their moment, too', () => {
  for (const [cmd, type] of [['dribble', 'dribble'], ['pass', 'pass']]) for (const g of Object.values(SKILLS).filter((q) => q.type === type && !q.cmds && !['one_two', 'lofted_one_two', 'telepathy'].includes(q.id))) {
    const an = anim(3, cmd, { skill: g.id });
    if (an.res.skillId && an.res.outcome !== 'tackled') assert.ok(an.holds.length, g.id);
  }
});

test('the clock stops in a hold, never runs backwards and loses exactly the held time', () => {
  for (let s = 0; s < 80; s++) {
    const an = anim(s, 'shoot', { skill: s % 2 ? 'drive_shot' : null });
    if (an.res.outcome === 'tackled') continue;
    let last = 0, still = 0;
    for (let t = 0; t < an.dur - an.intro - an.pre; t += 0.01) {
      const w = warp(an.holds, t);
      assert.ok(w.te >= last - 1e-9);
      if (w.hold) still += 0.01;
      last = w.te;
    }
    assert.ok(Math.abs(still - held(an.holds)) < 0.06);
    assert.ok(an.holds.every((h, i) => !i || h.at >= an.holds[i - 1].at));
    const at = wallTime(an.holds, an.hit); // the panel speaks at the very moment it is decided
    assert.ok(warp(an.holds, at - 0.005).te < an.hit && warp(an.holds, at + 0.005).te >= an.hit);
  }
});

test('before the result only what both results share: saves and smashes come after it', () => {
  const seen = new Set();
  for (let s = 0; s < 300; s++) {
    const an = anim(s, 'shoot', { x: 88, keeper: s % 2 ? { cat: 16, pow: 8 } : null, skill: s % 3 ? 'drive_shot' : null });
    if (an.res.outcome === 'tackled') { assert.deepEqual(an.holds, []); continue; }
    for (const h of an.holds) {
      assert.equal(h.at > an.hit, ['save', 'smash'].includes(h.kind), h.kind);
      if (h.kind === 'save') assert.ok(!an.res.goal && an.tl.stops.at(-1).full);
      if (h.kind === 'smash') assert.ok(an.res.goal);
      seen.add(h.kind);
    }
  }
  assert.deepEqual([...seen].sort(), ['coil', 'meet', 'save', 'smash', 'strike']);
  assert.ok(holdsFor(anim(1, 'dribble')).length === 0);
});
