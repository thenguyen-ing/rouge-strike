// Formations of 5 to 8 players, their editions, bench seats, and opponents that grow with the run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { FORMATION_LIST, FORMATION_EDITIONS, sizeOf, oppSize, POWER } from '../src/data/tactics.js';
import { newRun, chooseStarter, startMatch, runMods, teamLevel, maxSquad, makeOpponent } from '../src/engine/run.js';
import { benchSeats, canField, formationOffers, startersOf, MAX_BENCH } from '../src/engine/formations.js';
import { setFormation, lineupOk } from '../src/engine/tactics.js';
import { everyRoom, generateShop, buy, canSell, sellPlayer } from '../src/engine/shop.js';
import { changeFormation, swapInTeam } from '../src/engine/match.js';
import { placeSetPiece } from '../src/engine/setpiece.js';
import { snapshotRun, restoreRun } from '../src/engine/snapshot.js';
import { defaultMeta } from '../src/engine/meta.js';
import { autoPlayMatch } from '../src/engine/ai.js';
import { STAGES } from '../src/data/stages.js';

function run0(n = 5, meta) {
  const r = newRun(3, meta);
  chooseStarter(r, 0);
  while (r.squad.length < n) r.squad.push({ ...r.squad[1 + (r.squad.length % 4)], uid: 500 + r.squad.length });
  r.coins = 5000;
  return r;
}
function match0(r) {
  r.node = r.map.floors[0][0];
  return startMatch(r);
}

test('a run starts with the 5-a-side shapes; a bigger one needs to be owned and enough players', () => {
  const r = run0();
  assert.deepEqual(Object.keys(r.formations).map(sizeOf), [5, 5, 5, 5, 5, 5]);
  assert.equal(setFormation(r, '2-2-1').ok, false);
  r.formations['2-2-1'] = 'base';
  assert.equal(setFormation(r, '2-2-1').ok, false);
  assert.equal(r.formation, '1-2-1');
  r.squad.push({ ...r.squad[0], uid: 600 }); // a second keeper is no outfield player
  assert.equal(canField(r.squad, '2-2-1'), false);
  r.squad.push({ ...r.squad[1], uid: 601 });
  assert.equal(setFormation(r, '2-2-1').ok, true);
  assert.equal(startersOf(r).length, 6);
  assert.ok(lineupOk(r.squad, 6));
  assert.ok(startersOf(r).some((p) => p.uid === 601));
  const all = r.squad.map((p) => p.uid).sort();
  assert.equal(setFormation(r, '1-1-2').ok, true); // and back
  assert.deepEqual(r.squad.map((p) => p.uid).sort(), all);
  assert.ok(lineupOk(r.squad, 5));
});

test('bench seats: 2 at the start, up to 4, and a bigger formation makes room in the squad', () => {
  const r = run0();
  assert.equal(maxSquad(r), 7);
  let bought = 0;
  for (let i = 0; i < 5; i++) {
    r.stock = everyRoom(i);
    r.shop = generateShop(r);
    const k = r.shop.items.findIndex((it) => it.kind === 'bench');
    if (k < 0) break;
    assert.equal(buy(r, k).ok, true);
    bought++;
  }
  assert.equal(bought, 2);
  assert.equal(benchSeats(r), MAX_BENCH);
  r.formations['3-3-1'] = 'base';
  assert.equal(maxSquad(r), 12);
  const club = run0(5, { ...defaultMeta(), benchBonus: 1 });
  assert.equal(benchSeats(club), 3);
  club.seats = 9;
  assert.equal(benchSeats(club), MAX_BENCH);
});

test('every shop sells the next size, and never something you already have', () => {
  const r = run0();
  for (let k = 0; k < 200; k++) {
    if (k === 100) for (const f of FORMATION_LIST) if (sizeOf(f.id) <= 7) r.formations[f.id] = k % 2 ? 'base' : 'holo';
    const top = Math.max(...Object.keys(r.formations).map(sizeOf));
    const offers = formationOffers(r, makeRng(k)).filter((o) => o.kind === 'formation');
    assert.equal(offers.length, 4);
    assert.equal(new Set(offers.map((o) => o.id)).size, 4);
    assert.ok(offers.slice(0, 2).every((o) => sizeOf(o.id) === top + 1));
    for (const o of offers) {
      assert.ok(o.price > 0 && sizeOf(o.id) <= top + 1);
      const own = r.formations[o.id];
      if (own) assert.ok(['base', 'foil', 'holo', 'poly'].indexOf(o.edition) > ['base', 'foil', 'holo', 'poly'].indexOf(own));
    }
  }
  for (const f of FORMATION_LIST) r.formations[f.id] = 'poly';
  assert.deepEqual(formationOffers(r, makeRng(1)).map((o) => o.kind), ['bench']);
});

test('the edition of a formation: team power, no loss out of position', () => {
  const r = run0();
  const base = runMods(r).mul('shoot'), lvl = teamLevel(r);
  [r.squad[1], r.squad[4]] = [r.squad[4], r.squad[1]];
  assert.ok(teamLevel(r) < lvl);
  assert.ok(match0(r).home.field[1].fit < 1);
  r.formations['1-2-1'] = 'poly';
  assert.ok(Math.abs(runMods(r).mul('shoot') / base - 1.06) < 1e-9);
  const m = match0(r);
  assert.ok(m.home.field.every((p) => p.fit === 1));
  assert.equal(m.home.mods.add('gutsRegen'), FORMATION_EDITIONS.poly.mods.gutsRegen.add);
  // at half time another shape brings its own edition, and a saved match keeps it
  assert.equal(changeFormation(m.home, '1-1-2', { mods: runMods(r, '1-1-2'), flex: false }).ok, true);
  assert.ok(m.home.field.some((p) => p.fit < 1));
  const back = restoreRun(snapshotRun(r, m));
  assert.equal(back.m.home.mods.mul('shoot'), base);
  assert.equal(back.run.formations['1-2-1'], 'poly');
});

test('half time: no change of size; substitutions work with 8 starters', () => {
  const r = run0(10);
  r.formations['3-3-1'] = 'base';
  setFormation(r, '3-3-1');
  const m = match0(r);
  assert.equal(m.home.field.length, 8);
  assert.equal(m.f.p.home.length, 8);
  assert.equal(changeFormation(m.home, '1-2-1').ok, false);
  const on = m.home.bench[1].uid;
  assert.equal(swapInTeam(m.home, 3, 9).ok, true);
  assert.equal(m.home.field[3].uid, on);
  assert.equal(m.home.field.length, 8);
});

test('more men on the pitch: more power, whichever side has them', () => {
  const r = run0(8);
  const even = match0(r);
  assert.equal(even.home.men, 1);
  assert.equal(even.home.crowd, 1);
  r.formations['2-3-1'] = 'base';
  setFormation(r, '2-3-1');
  const m = match0(r);
  assert.ok(Math.abs(m.home.men - 1.08) < 1e-9);
  assert.equal(m.away.men, 1);
  assert.ok(m.home.crowd < 1);
});

test('selling never leaves the formation short', () => {
  const r = run0(6);
  r.formations['2-2-1'] = 'base';
  setFormation(r, '2-2-1');
  assert.equal(canSell(r, r.squad[3].uid).ok, false);
  setFormation(r, '1-2-1');
  assert.equal(sellPlayer(r, r.squad[3].uid).ok, true);
  assert.ok(lineupOk(r.squad, 5));
});

test('opponents bring more players as the run goes on, from 5 to 8', () => {
  let last = 5;
  for (let s = 0; s < 5; s++) for (const [floor, boss] of [[0, false], [1, false], [2, false], [3, true]]) {
    const n = oppSize(s, floor, boss);
    assert.ok(n >= last && n <= last + 1, `stage ${s} round ${floor}`);
    last = n;
    const opp = makeOpponent(run0(), { node: { id: `o${s}${floor}` }, stageIdx: s, stage: STAGES[s], kind: boss ? 'boss' : 'match', floor, isBoss: boss });
    assert.equal(opp.players.length, n);
    assert.equal(sizeOf(opp.formation), n);
  }
  assert.equal(oppSize(0, 0, false), 5);
  assert.equal(last, 8);
  for (const f of FORMATION_LIST) assert.ok(POWER[f.id], f.id);
});

test('set pieces keep everybody on the pitch with 8 a side, and such matches finish', () => {
  for (let s = 1; s <= 12; s++) {
    const r = run0(9);
    r.formations['2-3-2'] = 'base';
    setFormation(r, '2-3-2');
    r.stageIdx = 4;
    r.node = { id: `big${s}`, kind: 'match', floor: 2, next: [] };
    const m = startMatch(r);
    assert.equal(m.away.field.length, 8);
    for (const type of ['corner', 'penalty', 'freekick']) for (const side of ['home', 'away']) {
      placeSetPiece(m, side, type, { x: 60, y: 10 });
      for (const pl of [...m.f.p.home, ...m.f.p.away]) assert.ok(pl.x >= 0 && pl.x <= 100 && pl.y >= 0 && pl.y <= 32, `${type} ${pl.x} ${pl.y}`);
    }
    autoPlayMatch(startMatch(r), makeRng(s));
  }
});

test('a run saved before formations were sold can still be loaded', () => {
  const data = snapshotRun(run0());
  delete data.run.formations;
  delete data.run.seats;
  const { run } = restoreRun(data);
  assert.equal(maxSquad(run), 7);
  assert.equal(run.formations['1-2-1'], 'base');
});
