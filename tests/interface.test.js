// The interface: how the collection is laid out, one icon per kind of skill, the map as a sheet, notices, and what an unknown card gives away.
import test from 'node:test';
import assert from 'node:assert/strict';
import './match_screen.js'; // a browser that swallows everything
import { COLLECTION, groupsOf } from '../src/engine/collection.js';
import { SKILLS, rankNo } from '../src/data/skills.js';
import { SKILL_KINDS, KIND_ORDER, kindOf } from '../src/data/skill_kinds.js';
import { generateStageMap } from '../src/engine/map.js';
import { newRun, chooseStarter, finishMatch, matchPay } from '../src/engine/run.js';

const { hasKind } = await import('../src/ui/kind_icons.js');
const { veiled } = await import('../src/ui/cards.js');
const { placeOf, pathsOf } = await import('../src/ui/screens_map.js');
const { noticeOf, scorersOf } = await import('../src/ui/notices.js');
const { collection } = await import('../src/ui/screens_system.js');
const { Renderer } = await import('../src/ui/renderer.js');
const { Menu, inside } = await import('../src/ui/widgets.js');
const { C, D, UI, COAL, inkOf } = await import('../src/ui/theme.js');
const { sideTone } = await import('../src/ui/chrome.js');
const { setHomeKit } = await import('../src/ui/kits.js');
const { LEVELS } = await import('../src/data/levels.js');
const { Scroll } = await import('../src/ui/scroll.js');

test('every kind of skill has one icon, and every skill a kind', () => {
  assert.deepEqual(KIND_ORDER.filter((k) => !hasKind(k)), []);
  assert.deepEqual(Object.values(SKILLS).filter((s) => !SKILL_KINDS[kindOf(s)]), []);
  assert.equal(new Set(KIND_ORDER.map((k) => SKILL_KINDS[k].color)).size, KIND_ORDER.length);
});

test('the collection is grouped by position and by kind, the strongest first, and nobody is lost', () => {
  for (const page of COLLECTION) {
    const groups = groupsOf(page);
    assert.deepEqual(groups.flatMap((g) => g.items.map((o) => o.id)).sort(), page.items.map((o) => o.id).sort(), page.id);
  }
  const falls = (list) => list.every((v, i) => !i || v <= list[i - 1]);
  const players = groupsOf(COLLECTION.find((c) => c.id === 'player')), skills = groupsOf(COLLECTION.find((c) => c.id === 'skill'));
  assert.deepEqual(players.map((g) => g.id), ['GK', 'DF', 'MF', 'FW']);
  for (const g of players) assert.ok(g.items.every((p) => p.pos === g.id) && falls(g.items.map((p) => p.rarity)), g.id);
  for (const g of skills) assert.ok(g.items.every((s) => kindOf(s) === g.id) && falls(g.items.map((s) => rankNo(s.rank))), g.id);
});

const makeRenderer = () => new Renderer(document.createElement('canvas'));
test('what you have not found keeps its place, and no word on the screen says what it is', () => {
  assert.deepEqual(veiled(SKILLS.drive_shot), { kind: 'shoot', rank: 'A' });
  const r = makeRenderer(), texts = [], g = { r, save: { seen: {}, unlocks: [] }, go() {} };
  r.ctx.fillText = (s) => texts.push(String(s));
  const make = document.createElement; // cards are painted on canvases of their own
  document.createElement = (t) => { const c = make(t); c.getContext('2d').fillText = r.ctx.fillText; return c; };
  collection.enter(g);
  COLLECTION.forEach((page, i) => {
    collection.open(g, i);
    const parts = collection.only === null ? [null] : collection.rail.map((_, k) => k), order = [];
    for (const part of parts) { // the big pages show one group at a time
      if (part !== null) collection.jump(g, part);
      order.push(...collection.cells.map((c) => c.o.id));
      for (let k = 0; k < collection.cells.length; k++) { collection.pick(g, k); collection.scroll.at = collection.scroll.to; collection.draw(g, r); }
    }
    assert.deepEqual(order, groupsOf(page).flatMap((k) => k.items.map((o) => o.id)));
  });
  document.createElement = make;
  const names = COLLECTION.flatMap((c) => c.items.map((o) => o.name)).filter((n) => n && !['Guardian'].includes(n));
  const said = texts.join('\n');
  assert.deepEqual(names.filter((n) => said.split('\n').includes(n)), []);
  for (const o of COLLECTION.flatMap((c) => c.items)) if (o.desc) assert.ok(!said.includes(o.desc.slice(0, 24)), o.id);
  assert.ok(texts.includes('???') && texts.includes('GK') && texts.includes('UR'));
});

test('the arrows reach every card, across the groups', () => {
  const g = { save: { seen: {}, unlocks: [] } };
  collection.enter(g);
  collection.open(g, COLLECTION.findIndex((c) => c.id === 'relic'));
  let steps = 0;
  while (collection.step(1) !== collection.sel && steps++ < 200) { const y = collection.cells[collection.sel].y; collection.pick(g, collection.step(1)); assert.ok(collection.cells[collection.sel].y > y); const c = collection.cells[collection.sel]; assert.ok(c.y >= collection.scroll.to && c.y + c.h <= collection.scroll.to + collection.scroll.h, 'in view'); }
  assert.ok(collection.cells[collection.sel].y > collection.scroll.max);
});

test('on the map every round lies above the last, places keep their distance and paths lead upwards', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const m = generateStageMap(seed, seed % 5), all = m.floors.flat();
    for (const a of all) for (const b of all) {
      const p = placeOf(a), q = placeOf(b);
      if (a.floor < b.floor) assert.ok(p.y > q.y + 20);
      if (a !== b) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > p.r + q.r + 14, `${seed} ${a.id} ${b.id}`);
    }
    const paths = pathsOf(m);
    assert.equal(paths.length, all.reduce((n, k) => n + k.next.length, 0));
    for (const e of paths) assert.ok(e.y0 - e.y1 > 8, `${seed} ${e.from}: ${e.y0 - e.y1}`);
    for (const e of paths) for (const f of paths) if (e !== f) assert.ok(e.x0 !== f.x0 || e.y0 !== f.y0 || e.x1 !== f.x1 || e.y1 !== f.y1, 'no path on another');
  }
});

test('a window scrolls by wheel and by pulling, stops at its ends, and a pull is no click', () => {
  const s = new Scroll({ y: 0, h: 100, max: 300 }), on = () => true;
  assert.ok(s.handle({ type: 'wheel', dy: 40 }, on)); assert.equal(s.to, 40);
  s.handle({ type: 'wheel', dy: -900 }, on); assert.equal(s.to, 0);
  s.handle({ type: 'down', y: 90 }, on);
  assert.equal(s.handle({ type: 'move', y: 88 }, on), false, 'a shaky hand still clicks');
  assert.ok(s.handle({ type: 'move', y: 30 }, on)); assert.equal(s.at, 60);
  s.handle({ type: 'up' }, on);
  assert.ok(s.handle({ type: 'click', y: 30 }, on), 'swallowed');
  assert.equal(s.handle({ type: 'click', y: 30 }, on), false);
  s.show(350, 40); assert.equal(s.to, 300);
});

const men = (n) => [0, 1, 2].map((i) => ({ name: `${n}${i}` }));
test('a notice says who came out on top, what it means for you, and a goal is louder than a pass', () => {
  const m = { home: { field: men('H') }, away: { field: men('A') }, poss: 'home', log: ['GOAL!! H1 scores!', 'x', 'GOAL!! A2 scores!', 'GOAL!! H1 scores!'] };
  const pass = noticeOf(m, { side: 'home', outcome: 'pass_ok', carrierIdx: 1, defIdx: 2 });
  const goal = noticeOf(m, { side: 'home', outcome: 'shot_goal', carrierIdx: 1, goal: true });
  assert.ok(goal.rank > pass.rank && goal.title === 'GOAL!' && goal.good && goal.who === 'H1');
  assert.equal(noticeOf(m, { side: 'away', outcome: 'shot_goal', carrierIdx: 1 }).good, false);
  const cut = noticeOf(m, { side: 'away', outcome: 'pass_fail', carrierIdx: 1, cutIdx: 2 });
  assert.deepEqual([cut.title, cut.who, cut.foe, cut.good, cut.verdict], ['INTERCEPTION!', 'H2', 'A1', true, 'You win the ball']);
  const corner = noticeOf(m, { side: 'home', outcome: 'shot_saved', carrierIdx: 1, corner: true }, 'TIPPED BEHIND!');
  assert.deepEqual([corner.title, corner.good, corner.gain, corner.who], ['TIPPED BEHIND!', false, true, 'A0']);
  assert.deepEqual(scorersOf(m), { home: [{ name: 'H1', n: 2 }], away: [{ name: 'A2', n: 1 }] });
});

test('the winnings on the last screen are what the run gets', () => {
  const run = newRun(3);
  chooseStarter(run, 0);
  run.relics.push('piggy_bank', 'goal_clause', 'compound_bank');
  run.node = run.map.floors[0][0];
  const m = { winner: 'home', score: { home: 3, away: 1 }, mercy: 2, home: {} }, before = run.coins, pay = matchPay(run, m);
  assert.equal(pay.base + pay.goals + pay.extra + m.mercy, pay.coins);
  assert.equal(run.coins, before);
  assert.equal(finishMatch(run, m).coins, pay.coins);
  assert.equal(run.coins, before + pay.coins);
});

test('the main menu reaches every entry with the arrows, whatever their number, and each has a key of its own', () => {
  for (let n = 5; n <= 10; n++) {
    const menu = new Menu({ x: 0, y: 0, w: 190, rowH: 25, items: Array.from({ length: n }, (_, i) => ({ text: `${i}` })), silent: true }), seen = new Set([0]), open = [0];
    while (open.length) {
      const from = open.pop();
      for (const action of ['left', 'right', 'up', 'down']) {
        menu.idx = from;
        menu.handle({ type: 'key', action });
        assert.ok(menu.cur, `${n} entries: ${action} from ${from} leads nowhere`);
        if (!seen.has(menu.idx)) { seen.add(menu.idx); open.push(menu.idx); }
      }
    }
    assert.equal(seen.size, n);
    menu.items.forEach((_, i) => { const b = menu.box(i); assert.equal(menu.hit(b.x + b.w / 2, b.y + b.h / 2), i); });
  }
});

test('a finger may miss a key by a little, a pointer may not', () => {
  const b = { x: 10, y: 10, w: 40, h: 20 };
  assert.equal(inside({ x: 20, y: 32, touch: true }, b), true);
  assert.equal(inside({ x: 20, y: 32 }, b), false);
});

test('letters can be read on every surface, and white ones on the plate of every kit', () => {
  const lum = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const c of Object.values(C)) assert.ok(ratio(c, UI.page) >= 4.5, `${c} on the page`);
  for (const c of Object.values(D)) assert.ok(ratio(c, COAL) >= 4.5, `${c} on charcoal`);
  for (const c of ['#ffd24a', '#6ad0ff', '#9cf07a', '#ffffff']) assert.ok(ratio(inkOf(c), '#ffffff') >= 4.5, c);
  for (const { id } of LEVELS) { setHomeKit(id); assert.ok(ratio('#ffffff', sideTone(true)) >= 4.4, `level ${id}`); }
  setHomeKit(1);
  assert.ok(ratio('#ffffff', sideTone(false)) >= 4.5);
});
