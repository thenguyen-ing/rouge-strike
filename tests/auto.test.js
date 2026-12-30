// The match screen itself, played in Node (match_screen.js): Auto Mode, the switch in the middle of everything, and stunned men who stay down
// while somebody chooses where to pass.
import test from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { openMatch } from './match_screen.js';
import { makeRng } from '../src/rng.js';
import { beginBattle, step, countersFor, wallPartner, useCoach } from '../src/engine/match.js';
import { autoAttack, autoDefend, autoInitiate, autoSave, autoCoach } from '../src/engine/auto.js';
import { stepField, syncZone, attackP } from '../src/engine/field.js';
import { snapshotRun, restoreRun } from '../src/engine/snapshot.js';
import { SKILLS } from '../src/data/skills.js';
import { loadBinds, keyOf, resetBinds, ACTIONS } from '../src/ui/keys.js';

const until = (q, mode, max = 3000) => { for (let i = 0; i < max && q.screen.mode !== mode; i++) q.frame(); assert.equal(q.screen.mode, mode); };
// our midfielder has the ball in midfield; a man of ours and one of theirs lie on the ground
function withStunned(seed = 1) {
  const q = openMatch(seed);
  until(q, 'ready');
  q.frame(20);
  q.key('ok');
  until(q, 'field');
  const { m } = q, F = m.f.p;
  m.noFouls = m.noSet = true;
  F.away.forEach((p, i) => { if (i) Object.assign(p, { x: 80, y: 4 + i * 5 }); });
  Object.assign(F.home[m.carrier], { x: 45, y: 16 });
  Object.assign(F.home[1], { x: 25, y: 10, stun: 3 });
  Object.assign(F.away[2], { x: 55, y: 27, stun: 3 });
  Object.assign(F.home[4], { x: 70, y: 10, stun: 0 });
  syncZone(m);
  return q;
}
const poses = (q) => Object.fromEntries(Object.entries(q.screen.cast).map(([k, v]) => [k, v.o.pose]));

test('stunned men stay on the ground while a pass is chosen and aimed, and nobody else changes his pose', () => {
  const q = withStunned();
  q.frame();
  assert.deepEqual([q.pose('home', 1), q.pose('away', 2)], ['down', 'down']);
  q.key('v');
  assert.equal(q.screen.mode, 'atk');
  q.frame();
  const before = poses(q), field = JSON.stringify(q.m.f.p);
  const same = () => { assert.deepEqual(poses(q), before); assert.equal(JSON.stringify(q.m.f.p), field, 'choosing changes nothing on the pitch'); };
  q.screen.list.idx = 1; // short pass
  q.key('ok');
  assert.equal(q.screen.mode, 'aim');
  for (const k of ['e', 'e', 'q', 'e']) { q.key(k); for (let i = 0; i < 20; i++) { q.frame(); same(); } }
  q.screen.event(q.g, { type: 'move', x: 200, y: 90 });
  q.frame(60);
  same();
  q.key('cancel');
  q.frame(5);
  same();
});

test('... and while the ball flies: the pass gets nobody up, only the clock of the field does', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const q = withStunned(seed);
    q.key('v');
    q.screen.list.idx = 1;
    q.key('ok');
    Object.assign(q.screen.aim, { x: 70, y: 10 });
    q.key('ok');
    assert.equal(q.screen.mode, 'result');
    let n = 0;
    while (q.screen.mode === 'result' && n++ < 600) {
      q.frame();
      if (q.screen.mode !== 'result' || q.m.kick || q.m.f.p.home[1].stun === 0) break;
      assert.deepEqual([q.pose('home', 1), q.pose('away', 2)], ['down', 'down'], `picture ${n}`);
    }
    assert.ok(n > 20);
    assert.equal(q.m.f.p.home[1].stun, 3, 'the exchange has taken nothing off it');
    if (q.screen.mode !== 'field') continue;
    q.frame(30);
    assert.ok(q.m.f.p.home[1].stun < 3 && q.pose('home', 1) === 'down');
    const { f } = q.m;
    for (let i = 0; i < 100 && f.p.home[1].stun > 0; i++) stepField(q.m, 0.05, {}, makeRng(i));
    assert.equal(f.p.home[1].stun, 0, 'then he is up again');
  }
});

test('Auto Mode plays a match from the first whistle to the last, with every decision made once', slow, () => {
  for (const seed of [2, 5]) {
    const q = openMatch(seed), seen = new Set();
    q.key('t');
    assert.ok(q.m.auto && q.g.run.auto);
    let last = null, turns = 0, was = 0, n = 0;
    while (q.screen.mode !== 'end' && n++ < 20000) {
      q.frame();
      const { m } = q;
      if (m.last !== last) { last = m.last; if (last) seen.add(`${last.side} ${last.cmd}`); }
      const now = (m.half - 1) * 100 + m.turn;
      assert.ok(now >= was && (now - was <= 1 || now === 100), `turn ${was} -> ${now}`);
      if (now !== was) turns++;
      was = now;
    }
    assert.equal(q.m.phase, 'ended');
    assert.ok(turns > 20 && q.m.home.talk !== undefined);
    for (const side of ['home', 'away']) assert.ok([...seen].filter((s) => s.startsWith(side)).length >= 3, [...seen].join());
  }
});

test('the switch in the middle of an animation changes nothing about it, in either direction', () => {
  for (const back of [false, true]) {
    const q = withStunned(3);
    if (back) { q.m.auto = true; q.key('t'); assert.equal(q.m.auto, false); }
    q.key('v');
    q.screen.list.idx = 1;
    q.key('ok');
    q.key('ok');
    assert.equal(q.screen.mode, 'result');
    q.frame(5);
    const { an } = q.screen, state = () => JSON.stringify([q.m.turn, q.m.score, q.m.poss, q.m.carrier, q.m.f.p, q.m.home.field.map((p) => p.guts)]), before = state();
    q.key('t');
    if (back) q.key('t');
    assert.equal(q.m.auto, !back);
    for (let i = 0; i < 900 && q.screen.mode === 'result'; i++) { assert.equal(q.screen.an, an, 'the same exchange, once'); assert.equal(state(), before); q.frame(); }
  }
});

test('an open menu changes hands: the AI answers it after a moment, and gives it back at once', () => {
  const face = () => { const q = withStunned(2); Object.assign(q.m.f.p.away[3], { x: 48, y: 16, stun: 0 }); q.screen.startBattle(q.g, { def: 3 }); return q; };
  let q = face();
  assert.equal(q.screen.mode, 'atk');
  q.frame(60);
  assert.equal(q.screen.mode, 'atk', 'without Auto Mode it waits for ever');
  q.key('t');
  q.frame(5);
  assert.equal(q.screen.mode, 'atk');
  q.key('ok'); // not his decision now
  assert.equal(q.screen.mode, 'atk');
  q.key('t');
  q.frame(60);
  assert.equal(q.screen.mode, 'atk', 'his again');
  const { turn } = q.m;
  q.screen.list.idx = 0;
  q.key('ok');
  assert.equal(q.screen.mode, 'result');
  assert.equal(q.m.last.cmd, 'dribble');
  assert.ok(q.m.turn <= turn + 1);
  q = face();
  q.key('t');
  q.frame(40);
  assert.equal(q.screen.mode, 'result');
  assert.equal(q.m.last.defIdx === 3 || q.m.last.cmd === 'pass' || q.m.last.cmd === 'long' || q.m.last.cmd === 'wall', true);
  // aiming when he switches it on: the AI takes it from there
  q = face();
  q.screen.list.idx = 1;
  q.key('ok');
  assert.equal(q.screen.mode, 'aim');
  q.key('t');
  q.frame(40);
  assert.notEqual(q.screen.mode, 'aim');
});

test('the switch can be clicked and tapped, is remembered for the next match and survives a saved one', () => {
  const q = withStunned(1);
  q.screen.event(q.g, { type: 'click', x: 30, y: 24 });
  assert.equal(q.m.auto, true);
  const goto = q.m.f.goto;
  q.screen.event(q.g, { type: 'click', x: 240, y: 90 });
  assert.equal(q.m.f.goto, goto, 'the pitch does not listen now');
  const saved = restoreRun(JSON.parse(JSON.stringify(snapshotRun(q.g.run, q.m))));
  assert.ok(saved.m.auto && saved.run.auto);
  q.screen.event(q.g, { type: 'click', touch: true, x: 30, y: 24 });
  assert.equal(q.m.auto, false);
  q.g.run.auto = true;
  q.screen.enter(q.g);
  assert.equal(q.m.auto, true);
});

test('without Auto Mode the user runs his man himself; with it the man runs, and shoots or passes, on his own', () => {
  const q = withStunned(1), { m } = q, x0 = m.f.p.home[m.carrier].x;
  for (let i = 0; i < 20; i++) assert.ok(!stepField(m, 0.05, {}, makeRng(1)).some((e) => e.type === 'think'));
  assert.equal(m.f.p.home[m.carrier].x, x0);
  m.auto = true;
  let thought = false;
  for (let i = 0; i < 120 && !thought; i++) thought = stepField(m, 0.05, { dx: -1, dy: 0 }, makeRng(1)).some((e) => e.type === 'think');
  assert.ok(thought && m.f.p.home[m.carrier].x > x0 + 5);
});

test('its choices are legal, and go through the same rules as those of the user', () => {
  const seen = new Set();
  for (let s = 1; s <= 60; s++) {
    const q = withStunned(1 + (s % 5)), { m } = q, rng = makeRng(s), poss = s % 2 ? 'home' : 'away', D = poss === 'home' ? 'away' : 'home';
    m.auto = true;
    if (poss === 'away') { m.poss = 'away'; m.carrier = 3; Object.assign(m.f.p.away[3], { x: 40, y: 16, stun: 0 }); syncZone(m); }
    const car = m.f.p[poss][m.carrier];
    Object.assign(m.f.p[D][3], { x: car.x + (poss === 'home' ? 4 : -4), y: 17, stun: 0 });
    beginBattle(m, rng, 3);
    const choice = poss === 'home' ? autoAttack(m, rng) : autoDefend(m, rng);
    if (poss === 'home') {
      assert.ok(['dribble', 'pass', 'long', 'wall', 'shoot'].includes(choice.cmd));
      if (choice.cmd === 'wall') assert.ok(wallPartner(m, 'home') !== null);
      if (choice.skillId) assert.ok(m.home.field[m.carrier].skills.includes(choice.skillId));
    } else assert.ok([...countersFor(m), 'hold'].includes(choice.cmd));
    seen.add(choice.cmd);
    const res = step(m, choice, rng);
    if (res.defCmd === 'tackle' && !['dribble', undefined].includes(res.cmd)) assert.ok(res.tackle, 'a tackle is a tackle for the AI, too');
  }
  assert.ok(seen.size >= 5, [...seen].join());
});

test('it knows no more than the player: a hidden plan it has not been told about does not change its answer', () => {
  const q = withStunned(1), { m } = q;
  m.poss = 'away'; m.carrier = 3;
  Object.assign(m.f.p.away[3], { x: 60, y: 16, stun: 0 });
  Object.assign(m.f.p.home[2], { x: 57, y: 16, stun: 0 });
  syncZone(m);
  beginBattle(m, makeRng(1), 2);
  const answer = (cmd, seed) => { m.pending = { atk: { cmd, target: 4 }, fake: 'dribble', roll: 0.99 }; return autoDefend(m, makeRng(seed)).cmd; }; // the tell says dribble each time
  for (let s = 0; s < 12; s++) assert.equal(answer('dribble', s), answer('wall', s));
});

test('on its own it only shoots from where a shot is allowed, saves with what the keeper can pay, and calls the coach once', () => {
  const q = withStunned(1), { m } = q;
  for (let s = 0; s < 30; s++) {
    m.f.p.home[m.carrier].x = 30; syncZone(m);
    const c = autoInitiate(m, makeRng(s), true);
    assert.ok(c === null ? m.open === false : c.cmd !== 'shoot' && c.cmd !== 'dribble' && m.open);
  }
  m.open = false;
  m.home.coach = 'tactician';
  m.f.p.home[m.carrier].x = 70; syncZone(m);
  assert.ok(attackP('home', 70) === 70 && autoCoach(m) && !autoCoach(m) && !useCoach(m));
  for (let s = 0, n = 0; n < 5; s++) {
    const k = withStunned(1), M = k.m;
    M.poss = 'away'; M.carrier = 4; M.open = true; M.askSave = true;
    Object.assign(M.f.p.away[4], { x: 14, y: 16, stun: 0 });
    M.home.field[0].skills = ['super_save'];
    M.home.field[0].guts = n % 2 ? 0 : 60;
    syncZone(M);
    M.pending = { atk: { cmd: 'shoot' }, fake: 'pass', roll: 0 };
    step(M, null, makeRng(s));
    if (!M.save) continue;
    n++;
    const c = autoSave(M);
    assert.ok(['catch', 'punch'].includes(c.cmd));
    if (c.skillId) assert.ok(SKILLS[c.skillId].cost <= M.home.field[0].guts);
    assert.ok(step(M, c, makeRng(s)) && !M.save);
  }
});

test('a new key does not cost anybody the keys he has chosen before', () => {
  loadBinds({ menu: 'T' });
  assert.equal(keyOf('menu'), 'T');
  assert.equal(new Set(ACTIONS.map((a) => keyOf(a.id))).size, ACTIONS.length);
  resetBinds();
  assert.equal(keyOf('auto'), 'T');
});

test('a spectator sees the play, the score and the switch, nothing else; switched off, everything is back', slow, () => {
  const q = withStunned(2), { screen, g } = q, texts = [], rects = [];
  const { text, rect } = g.r;
  g.r.text = (s, ...a) => { texts.push(String(s)); return text.call(g.r, s, ...a); };
  g.r.ctx.fillText = (s) => { texts.push(String(s)); }; // the big slanted letters go past `text`
  g.r.rect = (...a) => { rects.push(a[4]); return rect.apply(g.r, a); };
  const show = () => { texts.length = rects.length = 0; q.frame(); assert.ok(rects.every((c) => typeof c === 'string'), 'every box has a colour'); return texts.join(' | '); };
  const names = [...g.m.home.field, ...g.m.away.field].map((p) => p.name);
  assert.ok(names.some((n) => show().includes(n)), 'the panel of the running game');
  q.key('t');
  q.frame(40);
  const modes = new Set();
  for (let i = 0; i < 12000 && screen.mode !== 'end'; i++) {
    const s = show();
    modes.add(screen.mode);
    if (['scene', 'end'].includes(screen.mode)) continue; // the manga scenes are part of the show
    assert.ok(!names.some((n) => s.includes(n)), `${screen.mode}: ${s}`);
    assert.ok(!/%|guts|Tackle|Short pass|Your ball|VS|START 2ND/i.test(s), `${screen.mode}: ${s}`);
    assert.ok(s.includes('Auto on') && ['home', 'away'].every((k) => texts.includes(String((screen.suspense ? screen.an.score : g.m.score)[k]))), s);
  }
  for (const mode of ['field', 'result', 'atk', 'def', 'ready', 'half', 'talk']) assert.ok(modes.has(mode), mode);
  const p = withStunned(4);
  p.screen.startBattle(p.g, { def: 3 });
  p.key('t'); p.frame(2); p.key('t');
  const seen = [], was = p.g.r.text;
  p.g.r.text = (s, ...a) => { seen.push(String(s)); return was.call(p.g.r, s, ...a); };
  p.frame(20);
  assert.ok(seen.some((s) => /%$/.test(s)) && seen.some((s) => /Tackle|Dribble/i.test(s)), 'cards and odds are back');
});

test('nobody goes back to where he stood before: everybody stays where the play has left him', slow, () => {
  const kinds = new Set();
  for (let seed = 1; seed <= 9; seed++) {
    const q = openMatch(seed);
    q.key('t');
    let prev = null, res = null;
    for (let i = 0; i < 12000 && q.screen.mode !== 'end'; i++) {
      q.frame();
      const { mode, cast } = q.screen;
      if (mode === 'result') { res = q.screen.an.res; prev = Object.fromEntries(Object.entries(cast).map(([k, v]) => [k, { ...v }])); continue; }
      if (!prev || mode === 'save') continue;
      if (mode !== 'scene' && !res.goal) { // (after a goal it is kick-off)
        for (const [k, was] of Object.entries(prev)) {
          const now = cast[k];
          if (!now) continue;
          const jump = Math.hypot((now.X - was.X) / 4.6, (now.Y - was.Y) / 4.94);
          assert.ok(jump < 1.6, `${res.outcome} ${k} jumps ${jump.toFixed(1)}`);
        }
        for (const d of res.duels ?? []) if (d.won && !q.m.kick) { // beaten by a shot: down where it threw him
          const p = q.m.f.p[res.side === 'home' ? 'away' : 'home'][d.idx];
          if (p.stun > 0) assert.ok(Math.hypot(d.to.x - p.x, d.to.y - p.y) < 0.6);
        }
        kinds.add(res.outcome);
      }
      prev = null;
    }
  }
  for (const k of ['pass_ok', 'pass_fail', 'dribble_ok', 'dribble_fail', 'tackled', 'wall_ok', 'shot_saved', 'shot_blocked', 'shot_rebound']) assert.ok(kinds.has(k), k);
});
