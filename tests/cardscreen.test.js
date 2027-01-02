// Card mode, the screens: the eye (a look at the pitch that changes nothing), choosing a man with the hand out of the way, and the page about the team behind a place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './match_screen.js';
import { YOU } from '../src/data/cardmode.js';
import * as R from '../src/engine/cardmode/run.js';
import { decide } from '../src/engine/cardmode/ai.js';
import { homeSide, awaySide, rivalAt } from '../src/engine/cardmode/rivals.js';
const { Renderer } = await import('../src/ui/renderer.js'), { table } = await import('../src/ui/cardmode/table.js'), { cardMap } = await import('../src/ui/cardmode/map.js');
const { faced } = await import('../src/ui/cardmode/people.js'), { EYE } = await import('../src/ui/cardmode/table_input.js'), { proj } = await import('../src/ui/cardmode/stage.js');
const r = new Renderer(document.createElement('canvas')), g = {}, newRun = () => R.newRun(YOU.ace, YOU.formation, 5);
const click = (s, x, y) => { for (const type of ['down', 'up', 'click']) s.event(g, { type, x, y }); };
// plays on by itself until `want`
function until(want, seed = 1) {
  const run = newRun(), T = Object.create(table); T.begin(faced(homeSide(run), 0), faced(awaySide(run, rivalAt(run, run.map.floors[0][0])), 1), { seed, log: [] });
  for (let i = 0; i < 20000 && T.win === null; i++) { T.update(g, 0.05); if (want(T)) return T; if (T.held) T.goOn(); else if (T.mine) T.reply(decide(T.M, T.mine)); }
  return seed < 30 ? until(want, seed + 1) : assert.fail('never happened');
}
const at = (T, m) => { const q = T.stage.spot(m), p = proj(q.x, q.d); return [p.x, p.y - 18]; };

test('the eye: the judgement of a keeper waits while you read a player, then goes on where it was', () => {
  const T = until((q) => q.held && q.ev?.ev === 'judge' && q.ev.reason === 'keeper'), e = T.ev, b = EYE(); click(T, b.x + 9, b.y + 9); assert.ok(T.peek);
  const ace = T.M.teams[1].captain; click(T, ...at(T, ace)); assert.ok(T.info); T.draw(g, r); click(T, 240, 130); assert.equal(T.info, null); assert.ok(T.peek);
  T.update(g, 9); T.event(g, { type: 'key', action: 'cancel' }); assert.ok(!T.peek && T.held && T.ev === e && T.show?.kind === 'judge'); T.draw(g, r);
});

test('whoever is asked for can be tapped, and no card of the hand is in the way', () => {
  const T = until((q) => q.choices()), i = T.log.length; assert.ok(T.boxes(T.hand()).every((b) => b.y > 250)); T.draw(g, r);
  click(T, ...at(T, T.choices().at(-1))); assert.equal(T.log.length, i + 1);
});

test('the map: a tap on the board opens the team with all its skills, a boss with more than one Ace has them on a second page', () => {
  const run = newRun(), M = Object.create(cardMap); M.open(run, {}); M.draw(g, r); const n = M.nodes().find((q) => R.FIGHTS.includes(q.kind)); M.sel = M.nodes().indexOf(n);
  M.event(g, { type: 'click', x: 400, y: 80 }); assert.equal(M.teamPage, M.rivalOf(n)); M.draw(g, r); M.event(g, { type: 'key', action: 'cancel' }); assert.equal(M.teamPage, null); assert.equal(run.phase, 'map');
  run.stageIdx = 2; M.open(run, {}); M.showBoss(); M.draw(g, r); M.event(g, { type: 'click', x: 1, y: 1 }); assert.ok(M.teamPage && !M.bossPage); M.draw(g, r);
});
