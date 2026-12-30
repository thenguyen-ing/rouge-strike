// Rarity, nationality, names and signature skills.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { metaFor } from '../src/engine/meta.js';
import { generateMarket } from '../src/engine/market.js';
import { PLAYERS, PLAYER_BY_ID, signaturesOf, rollSignature, RARITY_NAME, RARITY_PRICE, RARITY_COLOR, RARITY_BG, rarityWeights } from '../src/data/players.js';
import { NATIONS, NATION_LIST, genName } from '../src/data/nations.js';
import { SKILLS, SKILL_LIST, canLearn } from '../src/data/skills.js';
import { AGGRESSION } from '../src/data/discipline.js';
import { skillFits } from '../src/data/editions.js';
import { makeRoster, drawPlayer, availablePlayers } from '../src/engine/roster.js';
import { newRun, chooseStarter, instantiate, makeOpponent, currentMatch, pickNode, availableNodes } from '../src/engine/run.js';
import { teachSkill, generateShop, buy } from '../src/engine/shop.js';
import { generateLab, startDuel, answerDuel, finishDuel, learnInLab, MOVES } from '../src/engine/lab.js';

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
    assert.equal(!!p.nation, p.rarity >= 3 || p.id.includes('_'), p.id); // archetypes get theirs per run
    if (p.nation) assert.ok(NATIONS[p.nation], p.id);
    if (p.pos !== 'GK') assert.ok(AGGRESSION[p.id] ?? p.agg, p.id);
  }
});

test('better rarities are stronger in the key stat of their position', () => {
  const key = { GK: ['cat', 'pun'], DF: ['tac', 'blk', 'int'], MF: ['pas'], FW: ['sho'] };
  for (const pos of Object.keys(key)) {
    const avg = [1, 2, 3, 4].map((r) => { const l = PLAYERS.filter((p) => p.pos === pos && p.rarity === r); return l.reduce((s, p) => s + key[pos].reduce((n, k) => n + p.stats[k], 0), 0) / l.length; });
    assert.ok(avg[0] < avg[1] && avg[1] < avg[2] && avg[2] < avg[3], `${pos} ${avg}`);
  }
});

test('the first epics have 2 signature skills of their own and the legendaries 4, those of the national squads 1 and 2; they never enter a pool', () => {
  for (const p of PLAYERS) assert.equal(signaturesOf(p.id).length, (p.id.includes('_') ? { 1: 0, 2: 0, 3: 1, 4: 2 } : { 1: 0, 2: 0, 3: 2, 4: 4 })[p.rarity], p.id);
  const own = PLAYERS.flatMap((p) => signaturesOf(p.id));
  for (const p of PLAYERS) for (const id of signaturesOf(p.id)) assert.ok(skillFits(p.pos, SKILLS[id]) && canLearn(p, SKILLS[id]), id);
  assert.equal(new Set(own).size, own.length);
  assert.deepEqual([...own].sort(), Object.keys(SKILLS).filter((s) => SKILLS[s].signature).sort());
  for (const p of PLAYERS) assert.equal(p.skills.filter((s) => SKILLS[s].signature).length, p.rarity >= 3 ? 1 : 0, p.id);
  assert.ok(SKILL_LIST.every((s) => !s.signature && s.price > 0));
  const p = instantiate(newRun(1), PLAYER_BY_ID.fw15);
  for (const s of ['step_over', 'one_two', 'curve_shot', 'drive_shot']) teachSkill(p, s);
  assert.deepEqual(p.skills, ['meteor_strike', 'one_two', 'curve_shot', 'drive_shot']);
  assert.equal(teachSkill(p, 'long_shot', 'meteor_strike'), null);
});

test('a star brings one of his signatures at random: only that one is locked, the others can be learned and forgotten', () => {
  const tpl = PLAYER_BY_ID.fw15, all = signaturesOf('fw15'), rng = makeRng(4), n = {};
  for (let i = 0; i < 400; i++) { const s = rollSignature(rng, tpl); n[s] = (n[s] ?? 0) + 1; }
  assert.deepEqual(Object.keys(n).sort(), [...all].sort());
  assert.ok(Object.values(n).every((v) => v > 60));
  assert.equal(rollSignature(rng, PLAYER_BY_ID.fw1), null);
  const p = instantiate(newRun(1), tpl, 'base', [], 'solar_flare');
  assert.deepEqual(p.skills, ['solar_flare']);
  for (const s of ['meteor_strike', 'drive_shot', 'curve_shot']) assert.ok(teachSkill(p, s), s);
  assert.equal(teachSkill(p, 'long_shot', 'solar_flare'), null);
  assert.ok(teachSkill(p, 'long_shot', 'meteor_strike'));
  assert.equal(teachSkill(p, 'ghost_train', 'drive_shot'), null, 'the skill of somebody else');
  // what the shop shows is what you get
  let stars = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const run = newRun(seed); chooseStarter(run, 0); run.stageIdx = 4; run.coins = 9999; run.seats = 2;
    const shop = generateShop(run); run.shop = shop;
    assert.deepEqual(generateShop(run), shop);
    shop.items.forEach((it, i) => {
      if (it.kind !== 'player' || !it.sig || run.squad.length >= 7) return;
      stars++;
      assert.ok(signaturesOf(it.id).includes(it.sig));
      assert.ok(buy(run, i).ok);
      assert.ok(run.squad.at(-1).skills.includes(it.sig) && run.squad.at(-1).signature === it.sig);
    });
  }
  assert.ok(stars > 10);
});

test('the coach teaches a star his other signatures, for three rounds out of three and never for money', () => {
  const at = () => { const r = newRun(3); chooseStarter(r, 0); r.coins = 500; const star = instantiate(r, PLAYER_BY_ID.mf16, 'base', [], 'last_waltz'); r.squad[3] = star; r.node = { id: 's0f1n1', kind: 'lab', floor: 1, next: [] }; r.phase = 'lab'; r.lab = generateLab(r); return { r, star, id: r.lab.sig.id }; };
  const go = (wins) => { const o = at(); startDuel(o.r, { uid: o.star.uid, id: o.id, up: false, forget: null }); o.r.lab.duel.rounds.forEach((q, i) => answerDuel(o.r, i < wins ? MOVES[q.move] : 'nothing')); return { ...o, before: { ...o.star.stats }, out: finishDuel(o.r) }; };
  assert.ok(signaturesOf('mf16').includes(at().id) && at().id !== 'last_waltz');
  assert.ok(go(2).out.lost);
  const won = go(3);
  assert.ok(won.out.ok && won.star.skills.includes(won.id));
  assert.deepEqual(won.star.stats, won.before);
  const { r, star, id } = at();
  startDuel(r, { uid: star.uid, id, up: false, forget: null });
  assert.equal(finishDuel(r, { pay: true }).ok, false);
  assert.equal(r.coins, 500);
  assert.equal(learnInLab(r, r.squad[1].uid, id).ok, false);
  const plain = newRun(3); chooseStarter(plain, 0); plain.node = r.node; assert.equal(generateLab(plain).sig, null);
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

test('the Club makes epics and legendaries likelier, each on its own, and they stay rare', () => {
  const share = (stage, meta) => { const w = rarityWeights(stage, meta), t = w[1] + w[2] + w[3] + w[4]; return [w[3] / t, w[4] / t]; };
  const max = (id) => metaFor({ unlocks: [], upgrades: { [id]: 3 } }), full = metaFor({ unlocks: [], upgrades: { up_epic: 3, up_legend: 3 } });
  for (let s = 0; s < 5; s++) {
    const base = rarityWeights(s), e = rarityWeights(s, max('up_epic')), l = rarityWeights(s, max('up_legend'));
    assert.ok(e[3] > base[3] && e[4] === base[4]);
    assert.ok(l[3] === base[3] && (s ? l[4] > base[4] : l[4] === 0));
    const [epic, legend] = share(s, full);
    assert.ok(epic < 0.3 && legend < 0.075, `stage ${s + 1}: ${epic}, ${legend}`);
  }
  assert.deepEqual(rarityWeights(2, { unlocked: null }), rarityWeights(2), 'runs saved before these upgrades');
});

test('no legendaries in stage 1, on the Black Market either', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const run = newRun(seed, metaFor({ unlocks: ['u_legends_a', 'u_legends_b'], upgrades: { up_legend: 3 } }));
    chooseStarter(run, 0);
    run.node = { id: 's0f1n0', kind: 'market', floor: 1 };
    for (const it of [...run.shop.items, ...generateMarket(run).items]) if (it.kind === 'player') assert.ok(PLAYER_BY_ID[it.id].rarity < 4);
  }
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
  assert.equal(share(0)[4], 0, 'no legendaries in stage 1');
  assert.equal(drawPlayer(makeRng(1), [], 0), null);
});
