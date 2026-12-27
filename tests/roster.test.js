// Rarity, nationality, names and signature skills.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { PLAYERS, PLAYER_BY_ID, RARITY_NAME, RARITY_PRICE, RARITY_COLOR, RARITY_BG, rarityWeights } from '../src/data/players.js';
import { NATIONS, NATION_LIST, genName } from '../src/data/nations.js';
import { SKILLS, SKILL_LIST } from '../src/data/skills.js';
import { AGGRESSION } from '../src/data/discipline.js';
import { skillFits } from '../src/data/editions.js';
import { makeRoster, drawPlayer, availablePlayers } from '../src/engine/roster.js';
import { newRun, chooseStarter, instantiate, makeOpponent, currentMatch, pickNode, availableNodes } from '../src/engine/run.js';
import { teachSkill } from '../src/engine/shop.js';

const inPool = ({ name, nation }) => {
  const n = NATIONS[nation], words = name.split(' ');
  return n.first.some((f) => words.includes(f)) && n.last.some((l) => words.includes(l));
};

test('player data is complete and every position has all four rarities', () => {
  assert.equal(Object.keys(PLAYER_BY_ID).length, PLAYERS.length, 'duplicate id');
  for (const r of [1, 2, 3, 4]) {
    for (const t of [RARITY_NAME, RARITY_PRICE, RARITY_COLOR, RARITY_BG]) assert.ok(t[r]);
    for (const pos of ['GK', 'DF', 'MF', 'FW']) assert.ok(PLAYERS.some((p) => p.pos === pos && p.rarity === r), `${pos} ${r}`);
  }
  for (const p of PLAYERS) {
    assert.ok(p.skills.every((s) => SKILLS[s] && skillFits(p.pos, SKILLS[s])), p.id);
    assert.equal(p.stats.cat > 0, p.pos === 'GK', p.id);
    assert.equal(!!p.nation, p.rarity >= 3, p.id);
    if (p.nation) assert.ok(NATIONS[p.nation], p.id);
    if (p.pos !== 'GK') assert.ok(AGGRESSION[p.id], p.id);
  }
});

test('better rarities are stronger in the key stat of their position', () => {
  const key = { GK: ['cat', 'pun'], DF: ['tac', 'blk', 'int'], MF: ['pas'], FW: ['sho'] };
  for (const pos of Object.keys(key)) {
    const avg = [1, 2, 3, 4].map((r) => { const l = PLAYERS.filter((p) => p.pos === pos && p.rarity === r); return l.reduce((s, p) => s + key[pos].reduce((n, k) => n + p.stats[k], 0), 0) / l.length; });
    assert.ok(avg[0] < avg[1] && avg[1] < avg[2] && avg[2] < avg[3], `${pos} ${avg}`);
  }
});

test('every epic and legendary has a signature skill of his own, which never enters a pool or gets forgotten', () => {
  const own = PLAYERS.filter((p) => p.rarity >= 3).map((p) => p.skills.find((s) => SKILLS[s].signature));
  assert.ok(own.every(Boolean));
  assert.equal(new Set(own).size, own.length);
  assert.deepEqual([...own].sort(), Object.keys(SKILLS).filter((s) => SKILLS[s].signature).sort());
  for (const p of PLAYERS) assert.equal(p.skills.filter((s) => SKILLS[s].signature).length, p.rarity >= 3 ? 1 : 0, p.id);
  assert.ok(SKILL_LIST.every((s) => !s.signature && s.price > 0));
  const p = instantiate(newRun(1), PLAYER_BY_ID.fw15);
  for (const s of ['step_over', 'one_two', 'curve_shot', 'drive_shot']) teachSkill(p, s);
  assert.deepEqual(p.skills, ['meteor_strike', 'one_two', 'curve_shot', 'drive_shot']);
  assert.equal(teachSkill(p, 'long_shot', 'meteor_strike'), null);
});

test('names fit the nationality, are unique, and depend only on the seed', () => {
  for (const n of NATION_LIST) assert.ok(inPool({ name: genName(makeRng(5), n.id), nation: n.id }), n.id);
  for (let seed = 1; seed <= 40; seed++) {
    const r = makeRoster(seed);
    assert.deepEqual(r, makeRoster(seed));
    assert.equal(new Set(Object.values(r).map((x) => x.name)).size, PLAYERS.length);
    for (const p of PLAYERS) {
      if (p.nation) assert.deepEqual(r[p.id], { name: p.name, nation: p.nation });
      else assert.ok(inPool(r[p.id]), r[p.id].name);
    }
  }
  assert.notDeepEqual(makeRoster(1), makeRoster(2));
});

test('the squad carries a nation and a matching name, opponents are nobody from the player list', () => {
  const run = newRun(9);
  chooseStarter(run, 0);
  for (const p of run.squad) assert.deepEqual({ name: p.name, nation: p.nation }, run.roster[p.id]);
  pickNode(run, availableNodes(run)[0].id);
  for (const p of makeOpponent(run, currentMatch(run)).players) { assert.ok(p.mystery && /^Mystery \d+$/.test(p.name)); assert.ok(!PLAYERS.some((q) => q.id === p.id)); }
});

test('player offers follow the rarity weights and improve with the stage', () => {
  const run = newRun(3), pool = availablePlayers(run), n = 8000;
  const share = (stage) => {
    const rng = makeRng(11), c = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (let i = 0; i < n; i++) c[drawPlayer(rng, pool, stage).rarity]++;
    return c;
  };
  for (const stage of [0, 4]) {
    const w = rarityWeights(stage), total = w[1] + w[2] + w[3] + w[4], c = share(stage);
    for (const r of [1, 2, 3, 4]) assert.ok(Math.abs(c[r] / n - w[r] / total) < 0.02, `stage ${stage} rarity ${r}`);
  }
  assert.ok(share(4)[4] > share(0)[4]);
  assert.equal(drawPlayer(makeRng(1), [], 0), null);
});
