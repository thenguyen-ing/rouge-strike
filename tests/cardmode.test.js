// Card mode: no card is ever lost, nobody is moved about, a run keeps its deck whole, and a match comes back from disk as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GENERALS, RIVALS, SKILLS, TYPES, YOU, PACKS, OWN, RARES, goldOf } from '../src/data/cardmode.js';
import { makeRng } from '../src/rng.js';
import { PLAYERS } from '../src/data/players.js';
import * as R from '../src/engine/cardmode/run.js';
import { newMatch, play, N } from '../src/engine/cardmode/rules.js';
import { decide } from '../src/engine/cardmode/ai.js';
import { encode, catchUp } from '../src/engine/cardmode/replay.js';

const men = (skills) => skills.map((s) => GENERALS.find((g) => g.skill === s));
const mine = (run) => ({ name: 'You', hp: run.hp, formation: run.formation, men: men(run.seats.map((s) => s.skill)), deck: R.deckOf(run) });
const theirs = (id) => ({ ...RIVALS[id], men: men(RIVALS[id].skills), deck: R.rivalDeck(id) });
const state = (M) => JSON.stringify([M.side, M.z, M.turn, M.count, M.winner, M.rng.state(), M.teams.map((T) => [T.hp, T.hand, T.draw, T.disc, T.men.map((m) => m.at)])]);
function healthy(run) {
  const D = R.deckOf(run);
  assert.equal(D.length, 40); assert.ok(run.coins >= 0);
  for (const s of run.seats) { assert.equal(s.cards.length, 8); assert.deepEqual(s.cards.filter((c) => c.sig).map((c) => c.sig), [s.skill]); }
}

test('every player has a skill, eight cards and a card of his own; every type can become gold', () => {
  assert.equal(GENERALS.length, Object.keys(SKILLS).length);
  for (const g of GENERALS) { assert.ok(PLAYERS.some((p) => p.id === g.who), g.who); assert.equal(R.packOf(g.skill).length, 8); assert.ok(OWN[g.skill].text); assert.ok(PACKS[g.skill]); }
  for (const t of Object.keys(TYPES)) assert.equal(RARES[goldOf(t)].type, t);
});

test('a match keeps every card, ends, and moves nobody but the man on the ball', () => {
  for (const id of R.PATH) for (let s = 1; s <= 25; s++) {
    const M = newMatch(s, mine(R.newRun(YOU.skills, YOU.formation, s)), theirs(id)), G = play(M);
    let st = G.next(), i = 0, was = null, resets = null;
    while (!st.done) {
      assert.ok(i++ < 20000, 'endless');
      const v = st.value;
      for (const T of M.teams) { assert.ok(T.hand.length <= N.full); if (v.ask !== 'take') assert.equal(new Set([...T.hand, ...T.draw, ...T.disc]).size, 40); }
      const at = M.teams.flatMap((T) => T.men).map((m) => m.at).join('');
      if (v.ev && was !== null && !['forward', 'kickoff'].includes(v.ev) && resets === M.resets && !(v.ev === 'attack' && v.fresh)) assert.equal(at, was, v.ev);
      if (v.ev) { was = at; resets = M.resets; }
      st = G.next(v.ev ? undefined : decide(M, v));
    }
    assert.ok(M.winner !== null);
  }
});

test('a match is its seed and your answers: played again it stands at the same card', () => {
  const team = () => [mine(R.newRun(YOU.skills, YOU.formation, 3)), theirs('boss')];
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

test('prizes, shop and signing leave a whole deck, and what you have won stays when a player goes', () => {
  for (let s = 1; s <= 120; s++) {
    const run = R.newRun(YOU.skills, YOU.formation, s);
    R.win(run); assert.equal(run.prizes.length, 2);
    for (let n = 0; n < 14; n++) {
      run.coins = 9;
      const a = run.rng.int(5), b = run.rng.int(8), c = R.candidates(run, a);
      if (run.rng.chance(0.4) && c.length) { const kept = run.seats[a].cards.filter((q) => R.special(q) && !q.sig).length; R.sign(run, a, run.rng.pick(c)); assert.equal(run.seats[a].cards.filter((q) => R.special(q) && !q.sig).length, kept); } else if (run.rng.chance(0.5)) R.gild(run, a, b); else R.swap(run, a, b, run.prizes[0][0]);
      healthy(run);
    }
  }
});
