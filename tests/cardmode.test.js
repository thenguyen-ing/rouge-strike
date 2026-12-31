// Card mode: no card is ever lost, nobody is moved about, a run keeps its deck whole, any skill can be taught to anybody it can serve, and a match
// comes back from disk as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GENERALS, SKILLS, TYPES, YOU, PACKS, OWN, RARES, STAGES, goldOf } from '../src/data/cardmode.js';
import { SKILL_IDS, WHEN } from '../src/data/cardskills.js';
import { EVENTS } from '../src/data/cardevents.js';
import { makeRng } from '../src/rng.js';
import { PLAYERS } from '../src/data/players.js';
import * as R from '../src/engine/cardmode/run.js';
import { homeSide, awaySide, rivalAt, plainMen } from '../src/engine/cardmode/rivals.js';
import { newMatch, play, limitOf, answers, uses, guards, N } from '../src/engine/cardmode/rules.js';
import { decide } from '../src/engine/cardmode/ai.js';
import { encode, catchUp } from '../src/engine/cardmode/replay.js';
import { hasIcon } from '../src/ui/icons.js';

const NODES = [['match', 0], ['elite', 1], ['boss', 2], ['boss', 0], ['boss', 1]];
// the two sides of a match in stage `st`; your men know two skills more each, others with every seed
function sides(kind, st, seed) {
  const run = R.newRun(YOU.skills, YOU.formation, seed); run.stageIdx = st;
  for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) { const s = run.rng.shuffle(SKILL_IDS).find((q) => !R.cannotLearn(run, i, q)); R.learn(run, i, s); }
  const f = rivalAt(run, { id: `x${seed}`, kind });
  return [{ ...homeSide(run), men: plainMen(run.seats.map((s) => s.skill), run.seats.map((s) => s.learned)) }, { ...awaySide(run, f), men: plainMen(f.skills, f.learned) }];
}
const state = (M) => JSON.stringify([M.side, M.z, M.turn, M.count, M.winner, M.rng.state(), M.teams.map((T) => [T.hp, T.hand, T.draw, T.disc, T.men.map((m) => [m.at, m.stun])])]);
function healthy(run) {
  const D = R.deckOf(run);
  assert.equal(D.length, 40); assert.ok(run.coins >= 0);
  run.seats.forEach((s, i) => { assert.equal(s.cards.length, 8); assert.deepEqual(s.cards.filter((c) => c.sig).map((c) => c.sig), [s.skill]); const own = R.skillsAt(run, i); assert.ok(own.length <= 3 && new Set(own).size === own.length); });
}

test('every player has a skill, eight cards and a card of his own; every type can become gold', () => {
  assert.equal(GENERALS.length, Object.values(SKILLS).filter((s) => s.pos).length);
  for (const g of GENERALS) { assert.ok(PLAYERS.some((p) => p.id === g.who), g.who); assert.equal(R.packOf(g.skill).length, 8); assert.ok(OWN[g.skill].text); assert.ok(PACKS[g.skill]); }
  for (const t of Object.keys(TYPES)) assert.equal(RARES[goldOf(t)].type, t);
  for (const s of SKILL_IDS) { assert.ok(hasIcon(SKILLS[s].icon), s); assert.ok(WHEN[SKILLS[s].when], s); assert.ok(SKILLS[s].text.length < 105, s); }
});

test('a match keeps every card, ends, and moves nobody but the man on the ball', () => {
  const used = new Set();
  for (const [kind, stage] of NODES) for (let s = 1; s <= 40; s++) {
    const M = newMatch(s, ...sides(kind, stage, s)), G = play(M);
    let st = G.next(), i = 0, was = null, resets = null;
    while (!st.done) {
      assert.ok(i++ < 20000, 'endless');
      const v = st.value;
      if (v.ev === 'skill') used.add(v.skill); if (v.ev === 'judge' && v.reason !== 'foul') used.add(v.reason);
      if (v.ev === 'pass') assert.ok(M.teams[v.side].hand.length <= limitOf(M, M.teams[v.side]));
      if (v.ask === 'play') assert.ok(M.car.stun < M.count && guards(M).every((m) => m.stun < M.count), 'a stunned man takes part');
      for (const T of M.teams) { assert.ok(T.hand.length <= N.full); if (v.ask !== 'take') assert.equal(new Set([...T.hand, ...T.draw, ...T.disc]).size, 40); }
      const at = M.teams.flatMap((T) => T.men).map((m) => m.at).join('');
      if (v.ev && was !== null && !['forward', 'kickoff'].includes(v.ev) && resets === M.resets && !(v.ev === 'attack' && v.fresh)) assert.equal(at, was, v.ev);
      if (v.ev) { was = at; resets = M.resets; }
      st = G.next(v.ev ? undefined : decide(M, v));
    }
    assert.ok(M.winner !== null);
  }
  for (const id of SKILL_IDS) if (['judge', 'duel', 'hold', 'peek', 'need', 'silent', 'dmg', 'passDraw', 'beatDraw', 'winDraw', 'rob', 'hurtDraw'].some((k) => SKILLS[id][k] !== undefined)) assert.ok(used.has(id), `${id} never came up`);
});

test('a match is its seed and your answers: played again it stands at the same card', () => {
  const team = () => sides('boss', 2, 3);
  for (let s = 1; s <= 12; s++) {
    const M = newMatch(s, ...team()), G = play(M), log = [], you = makeRng(s); // a person does not use the dice of the match
    let st = G.next();
    while (!st.done) {
      const v = st.value;
      if (v.ask && v.side === 0) {
        if (log.length % 7 === 0) { const M2 = newMatch(s, ...team()), G2 = play(M2), at = catchUp(M2, G2, JSON.parse(JSON.stringify(log))); assert.equal(at.value.ask, v.ask); assert.ok(state(M2) === state(M), `seed ${s}, answer ${log.length}`); }
        const a = decide({ ...M, rng: you }, v); log.push(encode(M, v, a)); st = G.next(a);
      } else st = G.next(v.ev ? undefined : decide(M, v));
    }
    const M3 = newMatch(s, ...team()); assert.ok(catchUp(M3, play(M3), log).done); assert.equal(M3.winner, M.winner);
  }
});

test('any skill can be taught to anybody it can serve; a full man forgets one, never his own', () => {
  for (const s of SKILL_IDS) for (let i = 0; i < 5; i++) {
    const run = R.newRun(YOU.skills, YOU.formation, 1), no = R.cannotLearn(run, i, s);
    if (no) { assert.ok(R.skillsAt(run, i).includes(s) || (i === 0 && SKILLS[s].when === 'ball')); assert.ok(!R.learn(run, i, s)); continue; }
    assert.ok(R.learn(run, i, s)); assert.ok(R.skillsAt(run, i).includes(s));
    const more = SKILL_IDS.filter((q) => !R.cannotLearn(run, i, q)); R.learn(run, i, more[0]);
    assert.ok(!R.learn(run, i, more[1])); assert.ok(R.learn(run, i, more[1], 0)); assert.deepEqual(R.skillsAt(run, i), [YOU.skills[i], more[1], more[0]]);
  }
});

test('a skill works for whoever has it: cards turn into others, unstoppable ones cannot be answered', () => {
  const [a, b] = sides('match', 0, 1), strip = (t, i, L) => { t.men = t.men.map((m, k) => ({ ...m, skills: k === i ? [m.skill, ...L] : [m.skill] })); };
  strip(a, 1, ['route', 'nutmeg']); strip(b, 0, ['allround']);
  const M = newMatch(5, a, b); M.side = 0; M.count = 1; M.car = M.teams[0].men[1]; M.z = 1;
  const card = (type, suit, side) => ({ type, suit, n: 5, id: `${type}${suit}`, side });
  M.teams[0].hand = [card('coach', 'green', 0), card('dribble', 'green', 0), card('dribble', 'red', 0)]; M.teams[1].hand = [card('tackle', 'red', 1)];
  assert.ok(uses(M).some((u) => u.card.type === 'coach' && u.as === 'onetwo'));
  assert.ok(answers(M, 'shoot', [], false).some((u) => u.as === 'block'), 'a keeper who has learnt Last Man');
  assert.equal(answers(M, 'shoot', [], true).length, 0);
});

test('a run: three stages, every place leads on, what waits is always done, and it comes back from disk', () => {
  const met = new Set();
  for (let s = 1; s <= 60; s++) {
    let run = R.newRun(YOU.skills, YOU.formation, s), stages = new Set();
    for (let i = 0; i < 400 && run.phase !== 'won'; i++) {
      stages.add(run.stageIdx); healthy(run);
      if (i % 3 === 0) { const back = R.unpack(JSON.parse(JSON.stringify(R.pack(run)))); assert.deepEqual(R.pack(back), R.pack(run)); run = back; }
      const t = run.todo[0];
      if (t?.kind === 'event') { met.add(t.id); const L = R.eventOf(t).options.filter((o) => R.canChoose(run, o)); assert.ok(L.length); R.choose(run, run.rng.pick(L)); } else if (t?.kind === 'free') { const n = run.todo.length, w = t.gold ? 'gold' : 'suit', a = run.rng.int(5), b = 1 + run.rng.int(7), c = run.coins; if (w === 'gold') R.gild(run, a, b); else R.dye(run, a, b, run.rng.pick(['red', 'green'])); assert.equal(run.coins, c); assert.ok(run.todo.length >= n - 1); } else if (t) { if (t.kind === 'card') { assert.equal(t.cards.length, 3); R.swap(run, run.rng.int(5), 1 + run.rng.int(7), t.cards[0]); } else assert.ok(t.skills.length); R.done(run); } else if (run.phase === 'match') { const f = R.rival(run); assert.deepEqual(f, R.rival(run)); assert.equal(f.skills.length, 5); R.win(run); } else { R.thicken(run); if (run.rng.chance(0.3)) R.newStock(run); R.goTo(run, run.rng.pick(R.openNodes(run)).id); }
    }
    assert.equal(run.phase, 'won'); assert.equal(stages.size, STAGES.length); assert.ok(run.won >= 6);
  }
  for (const e of EVENTS) assert.ok(met.has(e.id), e.id);
});

test('shop and signing leave a whole deck, and what you have won or taught stays when a player goes', () => {
  for (let s = 1; s <= 120; s++) {
    const run = R.newRun(YOU.skills, YOU.formation, s);
    for (let n = 0; n < 14; n++) {
      run.coins = 9;
      const a = run.rng.int(5), b = run.rng.int(8), c = R.candidates(run, a);
      if (run.rng.chance(0.4) && c.length) { const kept = run.seats[a].cards.filter((q) => R.special(q) && !q.sig).length, had = run.seats[a].learned, who = run.rng.pick(c); R.sign(run, a, who); assert.deepEqual(run.seats[a].learned, had.filter((q) => q !== who)); assert.equal(run.seats[a].cards.filter((q) => R.special(q) && !q.sig).length, kept); } else if (run.rng.chance(0.5)) R.gild(run, a, b); else R.swap(run, a, b, run.sale[0]);
      healthy(run);
    }
  }
});
