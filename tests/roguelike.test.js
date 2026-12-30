// Synergies, rule-changing relics, wagers, black market / curses, daily run + scores.
import test from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { PLAYERS } from '../src/data/players.js';
import { RELICS, RELIC_LIST } from '../src/data/relics.js';
import { TAGS } from '../src/data/tags.js';
import { CURSE_LIST } from '../src/data/curses.js';
import { newRun, chooseStarter, runMods, startMatch, finishMatch, pickNode, cancelNode, offerRelics } from '../src/engine/run.js';
import { generateShop } from '../src/engine/shop.js';
import { tagCounts, synergies } from '../src/engine/synergy.js';
import { WAGERS, placeWager } from '../src/engine/wager.js';
import { generateMarket, buyMarket, liftCurse } from '../src/engine/market.js';
import { newDailyRun, dailySeed, dateKey, dailyTwist, calcScore, recordScore, TOP_N } from '../src/engine/daily.js';
import { makeCtx, evaluate, step, setZone, skillCost, gutsF, viewOf, startSecondHalf } from '../src/engine/match.js';
import { SKILLS } from '../src/data/skills.js';
import { autoRun } from '../src/engine/ai.js';

function started(seed, relics = [], curses = []) {
  const r = newRun(seed);
  chooseStarter(r, 0);
  r.relics.push(...relics);
  r.curses.push(...curses);
  return r;
}
function inMatch(seed, relics, kind = 'match') {
  const r = started(seed, relics);
  r.node = { id: `t-${kind}`, kind, floor: 0, next: [] };
  r.map.byId[r.node.id] = r.node;
  return { r, m: startMatch(r) };
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('every player has 1-2 known tags; relic tags exist', () => {
  for (const p of PLAYERS) {
    assert.equal(p.tags.length, p.rarity === 1 ? 1 : 2, p.id);
    p.tags.forEach((t) => assert.ok(TAGS[t]));
  }
  for (const r of RELIC_LIST) if (r.tag) assert.ok(TAGS[r.tag], r.id);
});

test('synergy counts starters + relics (not the bench) and only the best tier applies', () => {
  const r = started(3);
  r.squad.forEach((p) => { p.tags = []; });
  r.squad[0].tags = ['swift'];
  r.squad[1].tags = ['swift'];
  r.squad.push({ ...r.squad[0], uid: 99, tags: ['swift'] });
  assert.equal(tagCounts(r).swift, 2);
  near(runMods(r).mul('dribble'), 1.06);
  r.squad[2].tags = ['swift'];
  r.squad[3].tags = ['swift'];
  near(runMods(r).mul('dribble'), 1.15);
  assert.equal(runMods(r).flag('freeRun'), true);
  r.relics.push('metronome');
  assert.equal(synergies(r).find((s) => s.tag.id === 'maestro').count, 1);
});

test('ghost boots: only the first dribble of a half is guaranteed, and the preview context agrees', () => {
  const { r, m } = inMatch(5, ['ghost_boots']);
  m.noFouls = true; // a foul would hide the guaranteed dribble
  setZone(m, 1);
  m.away.field.forEach((p) => { p.stats.tac = 99; });
  assert.equal(evaluate(makeCtx(m, 'home', { cmd: 'dribble' }, { cmd: 'tackle', who: 1 }), makeRng(1)).outcome, 'dribble_ok');
  assert.equal(step(m, { cmd: 'dribble' }, r.rng).outcome, 'dribble_ok');
  assert.equal(evaluate(makeCtx(m, 'home', { cmd: 'dribble' }, { cmd: 'tackle', who: 1 }), makeRng(1)).outcome, 'dribble_fail');
  startSecondHalf(m, r.rng);
  assert.equal(m.home.dribbled, false);
});

test('wild card, last gasp and sniper scope change costs and power', () => {
  const { m } = inMatch(6, ['wild_card', 'last_gasp', 'sniper_scope']);
  assert.equal(skillCost(m.home, SKILLS.drive_shot), 0);
  assert.ok(skillCost(m.home, SKILLS.super_save) > 0, 'defence skills are not free');
  m.home.freeSkillUsed = true;
  assert.ok(skillCost(m.home, SKILLS.drive_shot) > 0);
  const p = m.home.field[2];
  p.guts = 0;
  assert.equal(gutsF(p), 1.25);
  assert.ok(gutsF({ guts: 0, maxGuts: 50 }) < 1);
  assert.equal(viewOf('home', { x: 60, y: 16 }, null, m.home).dist, 1);
  assert.ok(viewOf('away', { x: 40, y: 16 }, null, m.away).dist < 0.7);
});

test('hat-trick hat doubles exactly the 3rd goal; hot streak and twelfth man follow the score', () => {
  const { r, m } = inMatch(9, ['hat_trick', 'hot_streak', 'twelfth_man']);
  m.home.field.forEach((p) => { p.stats.sho = 500; });
  const totals = [];
  for (let k = 0; k < 4; k++) {
    m.noMercy = true; m.poss = 'home'; m.carrier = 4; m.pending = null; m.turn = 0;
    setZone(m, 3);
    const res = step(m, { cmd: 'shoot' }, r.rng);
    assert.equal(res.goal, true, res.outcome);
    totals.push(m.score.home);
  }
  assert.deepEqual(totals, [1, 2, 4, 5]);
  assert.equal(m.home.hot, 3);
  assert.equal(m.home.edge, 1);
  const b = inMatch(8, ['twelfth_man']);
  b.m.away.field.forEach((p) => { p.stats.sho = 500; });
  b.m.poss = 'away'; b.m.carrier = 4; setZone(b.m, 3);
  b.m.pending = { atk: { cmd: 'shoot' }, fake: 'pass', roll: 0 };
  assert.equal(step(b.m, { cmd: 'tackle', who: 1 }, b.r.rng).goal, true);
  assert.equal(b.m.home.edge, 1.15);
});

test('street team only boosts commons, and match players keep their edition for the UI', () => {
  const r = started(9, ['street_team']);
  r.squad[4] = { ...r.squad[4], rarity: 3, edition: 'holo' };
  r.node = { id: 'x', kind: 'match', floor: 0 };
  const m = startMatch(r);
  near(m.home.field[1].stats.tac, Math.round((r.squad[1].stats.tac + 0.5) * 10) / 10);
  assert.equal(m.home.field[4].stats.sho, r.squad[4].stats.sho);
  assert.equal(m.home.field[4].edition, 'holo');
});

test('wager: pays on a hit, keeps the stake on a miss, refunds on step back', () => {
  const setup = () => {
    const r = started(11);
    const n = { id: 'w', kind: 'wager', floor: 0, lane: 0, next: [] };
    r.map.floors[0] = [n]; r.map.byId.w = n;
    r.coins = 100;
    assert.equal(pickNode(r, 'w').ok, true);
    assert.equal(r.phase, 'wager');
    assert.equal(r.wagerChoices.length, 3);
    return r;
  };
  let r = setup();
  assert.equal(placeWager(r, r.wagerChoices[0], 33).ok, false);
  assert.equal(placeWager(r, r.wagerChoices[0], 40).ok, true);
  assert.equal(r.coins, 60);
  assert.equal(placeWager(r, r.wagerChoices[0], 40).ok, false, 'no second bet');
  cancelNode(r);
  assert.equal(r.coins, 100);
  assert.equal(r.phase, 'map');

  for (const [away, hit] of [[0, true], [1, false]]) {
    r = setup();
    r.wagerChoices = ['clean', 'margin', 'goals3'];
    placeWager(r, 'clean', 40);
    const m = startMatch(r);
    m.score = { home: 2, away }; m.winner = 'home';
    const out = finishMatch(r, m);
    assert.equal(out.wager.hit, hit);
    assert.equal(r.coins, 60 + out.coins + (hit ? 40 * WAGERS.clean.odds : 0));
    assert.equal(r.wager, null);
  }
});

test('black market: deterministic, half price, each buy adds a distinct curse; training lifts one', () => {
  const r = started(12);
  r.node = r.map.floors[1][0];
  r.coins = 999;
  r.market = generateMarket(r);
  assert.deepEqual(generateMarket(r), r.market);
  assert.equal(r.market.items.length, 3);
  const want = r.market.items.map((i) => i.curse);
  assert.equal(new Set(want).size, 3);
  r.market.items.forEach((it, i) => assert.equal(buyMarket(r, i).ok, true));
  assert.deepEqual(r.curses, want);
  assert.equal(buyMarket(r, 0).ok, false);
  assert.ok(r.relics.includes('cursed_idol'));
  assert.equal(liftCurse(r, 'nope').ok, false);
  assert.equal(liftCurse(r, want[1]).ok, true);
  assert.equal(r.curses.length, 2);
  assert.equal(r.phase, 'map');
});

test('curses and the cursed idol feed the mods; bad press raises shop prices', () => {
  const r = started(3, [], ['cold_feet']);
  near(runMods(r).mul('shoot'), 0.92);
  r.relics.push('cursed_idol');
  near(runMods(r).mul('shoot'), 0.92 * 1.06);
  const a = started(4), b = started(4, [], ['bad_press']);
  const pa = generateShop(a).items, pb = generateShop(b).items;
  assert.ok(pa.every((it, i) => it.id === pb[i].id && pb[i].price > it.price));
});

test('the cursed idol never shows up outside the black market', () => {
  for (let s = 1; s <= 60; s++) {
    const r = started(s);
    r.node = r.map.floors[1][0];
    assert.ok(!generateShop(r).items.some((i) => i.id === 'cursed_idol'));
    assert.ok(!offerRelics(r, 99).includes('cursed_idol'));
    assert.ok(!RELICS[dailyTwist(`2027-01-${s}`).relic].market);
  }
});

test('daily: same date = same run whatever the profile, different date = different seed', () => {
  assert.equal(dateKey(new Date(2026, 0, 5)), '2026-01-05');
  const a = newDailyRun('2026-12-25'), b = newDailyRun('2026-12-25');
  assert.equal(a.seed, b.seed);
  assert.deepEqual(a.starters, b.starters);
  assert.equal(a.relics.length, 1);
  assert.equal(a.curses.length, 1);
  assert.equal(a.meta.unlocked, null);
  assert.notEqual(dailySeed('2026-12-25'), dailySeed('2026-12-26'));
});

test('scores: sorted, capped, ranked; daily counts tries and prunes old days; works on old saves', () => {
  const save = {};
  const run = (w, daily = null) => ({ matchesWon: w, bossesWon: 0, goals: 0, conceded: 0, phase: 'over', seed: w, daily });
  for (let i = 1; i <= TOP_N; i++) recordScore(save, run(i), 'd');
  assert.equal(save.scores.runs.length, TOP_N);
  assert.equal(save.scores.runs[0].wins, TOP_N);
  assert.equal(recordScore(save, run(0), 'd').rank, null);
  assert.equal(recordScore(save, run(50), 'd').rank, 1);
  assert.equal(save.scores.runs.length, TOP_N);
  assert.equal(recordScore(save, run(2, '2026-01-01'), 'd').attempt, 1);
  assert.equal(recordScore(save, run(3, '2026-01-01'), 'd').attempt, 2);
  for (let i = 10; i < 45; i++) recordScore(save, run(1, `2026-02-${i}`), 'd');
  assert.equal(Object.keys(save.scores.daily).length, 30);
  assert.equal(save.scores.daily['2026-01-01'], undefined);
  assert.equal(calcScore({ ...run(3), bossesWon: 1, goals: 4, conceded: 2, phase: 'won' }), 300 + 250 + 80 - 20 + 1500);
});

test('full auto runs visit the new nodes, keep coins sane and never duplicate curses', slow, () => {
  const seen = new Set();
  for (let s = 1; s <= 150; s++) {
    const r = autoRun(newRun(s), makeRng(s), ({ info }) => { seen.add(info.kind); });
    assert.ok(['over', 'won'].includes(r.phase));
    assert.ok(r.coins >= 0 && Number.isFinite(r.coins));
    assert.equal(new Set(r.curses).size, r.curses.length);
    assert.ok(r.curses.every((c) => CURSE_LIST.some((k) => k.id === c)));
    if (r.curses.length) seen.add('market');
  }
  assert.ok(seen.has('wager') && seen.has('market'));
});
