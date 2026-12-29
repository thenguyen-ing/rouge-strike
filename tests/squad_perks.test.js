// Perks that read nationality and rarity.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PERKS, PERK_LIST } from '../src/data/perks.js';
import { NATION_LIST, REGIONS, inRegion } from '../src/data/nations.js';
import { PLAYER_BY_ID } from '../src/data/players.js';
import { SKILLS } from '../src/data/skills.js';
import { RELICS } from '../src/data/relics.js';
import { CURSES } from '../src/data/curses.js';
import { COACHES } from '../src/data/coaches.js';
import { TAGS } from '../src/data/tags.js';
import { boosted, perkCount } from '../src/engine/squad_perks.js';
import { newRun, chooseStarter, runMods, startMatch, instantiate, finishMatch } from '../src/engine/run.js';
import { everyRoom, generateShop } from '../src/engine/shop.js';

function squad(nations, rarities = [1, 1, 1, 1, 1]) {
  const run = newRun(5);
  chooseStarter(run, 0);
  run.squad.forEach((p, i) => { p.nation = nations[i]; p.rarity = rarities[i]; });
  return run;
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const MIXED = ['BRA', 'VIE', 'VIE', 'GER', 'SEN'];

test('every nation is in exactly one region', () => {
  for (const n of NATION_LIST) assert.equal(Object.keys(REGIONS).filter((r) => inRegion(n.id, r)).length, 1, n.id);
});

test('ids are unique across everything that shares an icon table', () => {
  const ids = [SKILLS, RELICS, PERKS, CURSES, COACHES, TAGS].flatMap(Object.keys);
  assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), []);
});

test('a region perk boosts only its players, only in matches, and never a zero stat', () => {
  const run = squad(MIXED);
  run.perks = ['rising_tigers'];
  const before = structuredClone(run.squad[1].stats);
  run.node = run.map.floors[0][0];
  const m = startMatch(run);
  near(m.home.field[1].base.spd, Math.round((before.spd + 2) * 10) / 10);
  assert.equal(m.home.field[1].base.cat, undefined); // nobody gets a stat he does not have
  assert.deepEqual(m.home.field[3].base, run.squad[3].stats);
  assert.deepEqual(run.squad[1].stats, before);
  assert.equal(perkCount(run, PERKS.rising_tigers), 2);
});

test('National Core needs a compatriot in the starting five', () => {
  const run = squad(MIXED);
  run.perks = ['national_core'];
  assert.deepEqual(run.squad.map((p) => !!boosted(run, p).boosted), [false, true, true, false, false]);
  run.squad.push({ ...run.squad[0], uid: 99 }); // the bench does not count
  assert.ok(!boosted(run, run.squad[0]).boosted && !boosted(run, run.squad[5]).boosted);
});

test('rarity perks: Working Class, Rare Breed, Talisman', () => {
  const on = (perk, rar) => { const r = squad(MIXED, rar); r.perks = [perk]; return r.squad.map((p) => (boosted(r, p).boosted ? 1 : 0)).join(''); };
  assert.equal(on('working_class', [1, 2, 3, 4, 1]), '10001');
  assert.equal(on('rare_breed', [1, 2, 3, 4, 2]), '01001');
  assert.equal(on('talisman', [1, 2, 4, 1, 2]), '00100');
  assert.equal(on('talisman', [1, 2, 4, 3, 2]), '00000');
});

test('team perks follow the starting five', () => {
  const run = squad(MIXED, [1, 2, 3, 4, 1]);
  const mul = (id, k) => { run.perks = [id]; return runMods(run).mul(k) / ((run.perks = []), runMods(run).mul(k)); };
  near(mul('world_tour', 'pass'), 1.04);
  near(mul('galacticos', 'shoot'), 1.08);
  near(mul('galacticos', 'coinsMul'), 1.16);
  near(mul('full_spectrum', 'def'), 1.07);
  run.squad.forEach((p) => { p.rarity = 1; });
  near(mul('full_spectrum', 'def'), 1);
});

test('region perks scout one player per shop and are offered only when somebody fits', () => {
  for (let i = 0; i < 40; i++) {
    const run = squad(['BRA', 'BRA', 'BRA', 'BRA', 'BRA']);
    run.perks = ['lions_roar'];
    run.stock = everyRoom(i);
    assert.ok(inRegion(run.roster[generateShop(run).items[0].id].nation, 'africa'));
    run.perks = [];
    run.node = { id: `b${i}`, kind: 'boss', floor: 3 };
    finishMatch(run, { winner: 'home', score: { home: 1, away: 0 } });
    assert.equal(run.perkChoices.length, 3);
    for (const id of run.perkChoices) if (PERKS[id].scout) assert.equal(id, 'samba_school');
  }
});

test('perk entries are well formed', () => {
  for (const [id, p] of Object.entries(PERKS)) {
    assert.equal(p.id, id);
    assert.ok(p.name && p.desc && (p.mods || (p.boost && p.matches) || (p.count && p.teamMods)), id);
  }
  assert.equal(PERK_LIST.length, 19);
  assert.ok(instantiate(newRun(1), PLAYER_BY_ID.df14).skills.includes('great_wall'));
});
