// Card mode: no card is ever lost, nobody is moved about, a run keeps its deck whole, any skill can be taught to anybody it can serve, and a match
// comes back from disk as it was.
import { test } from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { GENERALS, SKILLS, TYPES, YOU, PACKS, OWN, RARES, STAGES, goldOf } from '../src/data/cardmode.js';
import { SKILL_IDS, WHEN } from '../src/data/cardskills.js';
import { EVENTS } from '../src/data/cardevents.js';
import { BOSSES, BOSS_SKILLS } from '../src/data/cardbosses.js';
import { makeRng } from '../src/rng.js';
import { PLAYERS } from '../src/data/players.js';
import * as R from '../src/engine/cardmode/run.js';
import { homeSide, awaySide, rivalAt, plainMen } from '../src/engine/cardmode/rivals.js';
import { newMatch, play, limitOf, answers, uses, guards, nextMen, N } from '../src/engine/cardmode/rules.js';
import { decide } from '../src/engine/cardmode/ai.js';
import { encode, catchUp } from '../src/engine/cardmode/replay.js';
import { hasIcon } from '../src/ui/icons.js';

const REAL = Object.keys(TYPES).filter((t) => TYPES[t].kind !== 'curse'); // what a deck is made of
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
  const team = R.teamSkills(run); assert.equal(new Set(team).size, team.length, 'no skill twice in a team');
  run.seats.forEach((s, i) => { assert.equal(s.cards.length, 8); assert.deepEqual(s.cards.filter((c) => c.sig).map((c) => c.sig), [s.skill]); const own = R.skillsAt(run, i); assert.ok(own.length <= 3 && new Set(own).size === own.length); });
}

test('every player has a skill, eight cards and a card of his own; every type can become gold', () => {
  assert.equal(GENERALS.length, Object.values(SKILLS).filter((s) => s.pos).length);
  for (const g of GENERALS) { assert.ok(PLAYERS.some((p) => p.id === g.who), g.who); assert.equal(R.packOf(g.skill).length, 8); assert.ok(OWN[g.skill].text); assert.ok(PACKS[g.skill]); }
  for (const t of REAL) assert.equal(RARES[goldOf(t)].type, t);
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
      if (v.ev && v.skill) used.add(v.skill); for (const [, id] of v.skills ?? []) used.add(id); if (v.ev === 'judge' && v.reason !== 'foul') used.add(v.reason);
      if (v.ev === 'pass') assert.ok(M.teams[v.side].hand.length <= M.kept);
      if (v.ask === 'play') assert.ok(M.car.stun < M.count && guards(M).every((m) => m.stun < M.count), 'a stunned man takes part');
      for (const T of M.teams) { assert.ok(T.hand.length <= N.full); }
      if (v.ask !== 'take') { const all = M.teams.flatMap((T) => [...T.hand, ...T.draw, ...T.disc]); assert.equal(all.length, 80 + M.cursed.length); assert.equal(new Set(all).size, all.length); } // a card may sit in the other hand for a while
      const at = M.teams.flatMap((T) => T.men).map((m) => m.at).join('');
      if (v.ev && was !== null && !['forward', 'kickoff', 'shift'].includes(v.ev) && resets === M.resets && !(v.ev === 'attack' && v.fresh)) assert.equal(at, was, v.ev);
      if (v.ev) { was = at; resets = M.resets; }
      st = G.next(v.ev ? undefined : decide(M, v));
    }
    assert.ok(M.winner !== null);
  }
  const quiet = SKILL_IDS.filter((id) => !used.has(id)); assert.ok(quiet.length <= 10, `never came up: ${quiet.join(', ')}`); // the newer ones are tested one by one in cardskills.test.js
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
    if (no) { assert.ok(R.teamSkills(run).includes(s) || (i === 0 && SKILLS[s].when === 'ball') || (i > 0 && SKILLS[s].only === 'GK')); assert.ok(!R.learn(run, i, s)); continue; }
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
      if (t?.kind === 'event') { met.add(t.id); const L = R.eventOf(t).options.filter((o) => R.canChoose(run, o)); assert.ok(L.length); R.choose(run, run.rng.pick(L)); } else if (t?.cure) { const n = run.curses.length; assert.ok(R.cure(run, 0)); assert.equal(run.curses.length, n - 1); } else if (t?.kind === 'free') { const n = run.todo.length, w = t.gold ? 'gold' : 'suit', a = run.rng.int(5), b = 1 + run.rng.int(7), c = run.coins; if (w === 'gold') R.gild(run, a, b); else R.dye(run, a, b, run.rng.pick(['red', 'green'])); assert.equal(run.coins, c); assert.ok(run.todo.length >= n - 1); } else if (t) { if (t.kind === 'card') { assert.equal(t.cards.length, 3); R.swap(run, run.rng.int(5), 1 + run.rng.int(7), t.cards[0]); } else assert.ok(t.skills.length); R.done(run); } else if (run.phase === 'match') { const f = R.rival(run); assert.deepEqual(f, R.rival(run)); assert.equal(f.skills.length, 5); R.win(run); } else { R.thicken(run); if (run.rng.chance(0.3)) R.newStock(run); R.goTo(run, run.rng.pick(R.openNodes(run)).id); }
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

// ---- the screens, played with a finger ----
const { openMatch } = await import('./match_screen.js');
const { table } = await import('../src/ui/cardmode/table.js');
const { proj } = await import('../src/ui/cardmode/stage.js');
const { cardMap } = await import('../src/ui/cardmode/map.js');
const { map: sheet, placeOf } = await import('../src/ui/screens_map.js');
const { general, faces } = await import('../src/ui/cardmode/people.js');
const { setMode } = await import('../src/ui/device.js');
const finger = (x, y) => ({ type: 'click', touch: true, x, y });

test('map with a finger: a tap on the place you stand on, or a look at a closed one, never ends in a dead button', () => {
  const { g } = openMatch(1), run = R.newRun(YOU.skills, YOU.formation, 4), screen = Object.create(cardMap), words = [];
  let gone = 0;
  setMode('touch');
  R.goTo(run, R.openNodes(run)[0].id); R.win(run); while (run.todo.length) R.done(run);
  screen.open(run, { go: () => { gone++; }, shop() {}, exit() {} }); screen.scroll.at = screen.scroll.to;
  const tap = (n) => { const p = placeOf(n); screen.scroll.set(p.y - 150, true); screen.event(g, finger(p.x, p.y - screen.scroll.at)); };
  const button = () => { words.length = 0; g.r.ctx.fillText = (s) => words.push(String(s)); screen.draw(g, g.r); return words.join('\n'); };
  const here = run.map.byId[run.cur], closed = run.map.floors.flat().find((n) => n.id !== run.cur && !R.openNodes(run).includes(n));
  tap(here);
  assert.equal(screen.hover, null); assert.doesNotMatch(button(), /Already/); assert.match(button(), /Play this match|Go there/);
  tap(closed);
  assert.equal(screen.hover, closed); assert.match(button(), /Back to what is open/);
  screen.event(g, finger(396, 156)); // the button: back to the open place, and nothing is started unseen
  assert.equal(gone, 0); assert.equal(screen.hover, null); assert.match(button(), /Play this match|Go there/);
  screen.event(g, finger(396, 156));
  assert.equal(gone, 1);
  assert.equal(cardMap.playKey, sheet.playKey);
  setMode('keys');
});

// the real table with a match on it; `learned` = skills for your men by seat
function openTable(seed = 3, learned = {}, boss = null) {
  const { g } = openMatch(1), run = R.newRun(YOU.skills, YOU.formation, 4); R.goTo(run, R.openNodes(run)[0].id);
  if (boss) { run.stageIdx = BOSSES.findIndex((L) => L.some((b) => b.id === boss)); run.bosses[run.stageIdx] = boss; run.cur = Object.values(run.map.byId).find((n) => n.kind === 'boss').id; for (const s of run.seats) s.cards[6] = { ...s.cards[6], type: 'poach' }; R.addCurse(run, 'injure'); R.addCurse(run, 'confuse'); }
  for (const [i, L] of Object.entries(learned)) for (const s of L) R.learn(run, +i, s);
  const f = R.rival(run), away = awaySide(run, f); if (Object.keys(learned).length && !boss) f.learned = f.learned.map((_, i) => (i > 1 ? ['scout', 'tell'] : ['proof']));
  const T = Object.assign(Object.create(table), { wait4: 'key', speed: 1, onSave() {}, onExit() {}, onEnd() {} });
  T.begin({ ...homeSide(run), men: run.seats.map((s) => ({ ...general(s.skill, 0), skills: [s.skill, ...s.learned] })), deck: faces(R.fullDeck(run), 0) }, { ...away, men: f.skills.map((s, i) => ({ ...general(s, 1), skills: [s, ...f.learned[i]] })), deck: faces(away.deck, 1) }, { seed, log: [] });
  const at = (c) => { const L = T.hand(), b = T.boxes(L)[L.indexOf(c)]; return { x: b.x + 4, y: b.y + 20 }; };
  const untilPlay = () => { for (let i = 0; i < 5000 && T.mine?.ask !== 'play' && T.win === null; i++) { T.update(g, 0.05); if (T.held) T.goOn(); else if (T.mine && T.mine.ask !== 'play') T.reply(decide({ ...T.M, rng: makeRng(i) }, T.mine)); } T.clock += 5; };
  // a card pulled to a point, with a finger or with the mouse (which sends a click afterwards)
  const pull = (c, x, y, touch = true) => { const p = at(c), e = (type, q) => T.event(g, { type, touch, ...q }); e('down', p); e(touch ? 'drag' : 'move', { x: p.x, y: p.y - 30 }); T.draw(g, g.r); e(touch ? 'drag' : 'move', { x, y }); T.draw(g, g.r); e('up', { x, y }); if (!touch) e('click', { x, y }); };
  return { g, T, at, pull, untilPlay };
}

test('hand: no card stands out before you choose one, then only that one; arrows bring their mark back', () => {
  const { g, T, at, untilPlay } = openTable(), up = () => T.hand().filter((c, i) => T.sel === c || (T.keyed && T.top === null && T.focus === i));
  untilPlay(); T.draw(g, g.r);
  assert.equal(up().length, 0);
  for (const c of T.hand().filter((q) => T.can(q)).slice(0, 2)) { T.event(g, finger(at(c).x, at(c).y)); assert.deepEqual(up(), [c]); T.draw(g, g.r); }
  T.sel = null; T.event(g, { type: 'key', action: 'right' }); assert.deepEqual(up(), [T.hand()[0]], 'the first arrow only shows where you are');
  T.event(g, { type: 'key', action: 'right' }); assert.deepEqual(up(), [T.hand()[1]]);
});

test('a card is played by pulling it onto the table, never by tapping it twice; let go over the hand it stays', () => {
  for (const touch of [true, false]) {
    const { g, T, at, pull, untilPlay } = openTable(5); untilPlay();
    const c = T.hand().find((q) => T.can(q)), n = T.log.length;
    for (let i = 0; i < 3; i++) T.event(g, finger(at(c).x, at(c).y));
    assert.equal(T.log.length, n, 'taps play nothing');
    pull(c, 250, 240, touch); assert.equal(T.log.length, n); assert.ok(T.M.teams[0].hand.includes(c));
    const no = T.hand().find((q) => !T.can(q)); if (no) { pull(no, 240, 90, touch); assert.equal(T.log.length, n); }
    pull(c, 240, 90, touch); assert.equal(T.log.length, n + 1); assert.ok(!T.M.teams[0].hand.includes(c)); assert.equal(T.grab, null);
  }
});

test('whole matches by hand: every question can be answered on the screen, with fingers, mouse or keys', slow, () => {
  const asked = new Set(), seen = new Set(), LEARN = [{ 4: ['tell', 'showdown'], 2: ['bluff', 'scout'], 1: ['pickpocket', 'proof'], 3: ['showdown', 'poker'] }, { 4: ['scout', 'bluff'], 3: ['tell', 'showdown'], 2: ['showdown', 'captain'] }, { 0: ['stretch', 'organiser'], 2: ['recycler', 'mindgames'], 3: ['recycler', 'nonstop'], 4: ['allin', 'firsttouch'], 1: ['offside', 'stretch'] }];
  const NEW = [{ 0: ['staredown', 'voice'], 1: ['nononsense', 'trackback'], 2: ['secondopinion', 'settable'], 3: ['mute', 'pace'], 4: ['stakes', 'scramble'] }, { 0: ['standoff', 'bounce'], 1: ['shadow', 'mirror'], 2: ['physio', 'rollon'], 3: ['overlap', 'robinhood'], 4: ['straight', 'matchboots'] }, { 0: ['marshal', 'keepsball'], 1: ['reversal', 'mantoman'], 2: ['stakes', 'secondopinion'], 3: ['physio', 'settable'], 4: ['inspired', 'longranger'] }];
  for (let s = 1; s <= 32; s++) {
    const { g, T, pull } = openTable(s, s > 14 ? NEW[s % 3] : LEARN[s % 3], s > 14 ? BOSSES.flat()[(s - 15) % 9].id : null), rnd = makeRng(s), way = (s >> 1) % 3; let stuck = 0;
    for (let i = 0; i < 30000 && T.win === null; i++) {
      T.update(g, 0.1); if (i % 9 === 0) T.draw(g, g.r);
      if (T.ev) seen.add(T.ev.ev);
      if (T.scene) { seen.add('scene'); T.draw(g, g.r); if (rnd.chance(0.3)) T.event(g, finger(240, 100)); continue; }
      if (T.held) { T.event(g, way === 2 ? { type: 'key', action: 'ok' } : finger(430, 250)); continue; }
      const q = T.mine; if (!q) { stuck = 0; continue; }
      asked.add(q.ask); if (q.why) asked.add(q.why); assert.ok(stuck++ < 400, `stuck at ${q.ask}`); T.clock += 1; T.draw(g, g.r);
      if (way === 2 && q.ask !== 'discard') { T.event(g, { type: 'key', action: rnd.pick(['left', 'right', 'right', 'ok', 'ok', 'ok']) }); continue; }
      const men = T.choices(), P = T.popCards() ?? T.corners() ?? men?.map((m) => { const q = T.stage.spot(m), p = proj(q.x, q.d); return { x: p.x - 1, y: p.y - 19, w: 2, h: 2 }; }), K = T.buttons().filter((b) => !b.off), L = T.hand().filter((c) => T.can(c) && !T.many.includes(c)), mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];
      if (P) T.event(g, finger(...mid(rnd.pick(P)))); else if (L.length && rnd.chance(K.length ? 0.75 : 1)) { const c = rnd.pick(L); pull(c, ...mid(rnd.pick(T.drops(c))), way === 0); } else if (K.length) T.event(g, finger(...mid(rnd.pick(K).box)));
    }
    assert.notEqual(T.win, null, `match ${s} has no end`); T.draw(g, g.r);
  }
  for (const a of ['play', 'answer', 'duel', 'discard', 'next', 'target', 'look', 'show', 'give', 'take', 'cycle', 'catch', 'may', 'retry', 'tribute', 'tax', 'stack', 'mute', 'push', 'heal', 'stare', 'poach']) assert.ok(asked.has(a), `never asked: ${a}`);
  for (const e of ['show', 'ready', 'tired', 'swap', 'bonus', 'duel', 'scene', 'rule', 'grab', 'shift', 'mute', 'retry', 'heal', 'curse']) assert.ok(seen.has(e), `never seen: ${e}`);
});

// ---- new cards and skills of 2027-01 ----
const put = (type, suit, n, side) => ({ type, suit, n, id: `${type}${suit}${n}${side}`, side });
// your man with the ball near goal, with the cards and skills given
function near(mine, theirs, skills = [], z = 3) {
  const [a, b] = sides('match', 0, 1); a.men = a.men.map((m, k) => ({ ...m, skills: k === 4 ? [m.skill, ...skills] : [m.skill] })); b.men = b.men.map((m) => ({ ...m, skills: ['engine'] }));
  const M = newMatch(5, a, b), G = play(M); let st = G.next();
  while (!(st.value.ask === 'play' && st.value.side === 0 && M.car === M.teams[0].men[4] && !M.used)) { const v = st.value; st = G.next(v.ev ? undefined : v.ask === 'next' ? v.men.find((m) => m === M.teams[0].men[4]) ?? v.men[0] : v.ask === 'play' ? null : decide(M, v)); assert.ok(!st.done); }
  M.z = z; M.car.at = z; M.teams[0].hand.splice(0, 99, ...mine); M.teams[1].hand.splice(0, 99, ...theirs); M.teams[1].open.clear();
  const go = (u) => { const L = []; let s = G.next(u); while (!s.done && s.value.ev) { L.push(s.value); s = G.next(); } return { q: s.value, L }; };
  return { M, go, use: (f) => uses(M).find(f) };
}

test('Showdown: only before the first card; win and he is stunned, lose and no card is played, level and nothing happens', () => {
  for (const [n, d, what] of [[13, 2, 'win'], [2, 13, 'lose'], [7, 7, 'level']]) {
    const { M, go, use } = near([put('fast', 'red', n, 0), put('coach', 'green', 1, 0)], [put('tackle', 'green', d, 1), put('tackle', 'red', d, 1)], ['showdown']);
    let r = go(use((u) => u.act === 'challenge')); assert.equal(r.q.ask, 'duel'); assert.equal(r.q.side, 0); assert.ok(r.q.may, 'nobody is picked, and he may think better of it');
    r = go(M.teams[0].hand.find((c) => c.n === n)); assert.equal(r.q.side, 1); r = go(M.teams[1].hand[0]);
    if (what === 'win') { assert.equal(r.q.ask, 'target'); assert.ok(r.q.men.every((m) => m.pos !== 'GK')); const foe = r.q.men.at(-1); r = go(foe); assert.ok(foe.stun >= M.count && foe.stun > 0); } else assert.notEqual(r.q.ask, 'target');
    assert.equal(r.L.some((e) => e.phase === 'end'), what === 'lose');
    if (what !== 'lose') { assert.equal(r.q.ask, 'play'); assert.ok(!r.q.uses.some((u) => u.act === 'challenge'), 'once a turn'); }
  }
  const { M, go, use } = near([put('coach', 'red', 9, 0), put('fast', 'red', 9, 0)], [put('tackle', 'green', 1, 1)], ['showdown']);
  go(use((u) => u.as === 'coach')); assert.ok(!uses(M).some((u) => u.act === 'challenge'));
});

test('Tell: a card of the same suit, and no card can block the Shoot; Bluff: no Fist counts as a Coach', () => {
  let t = near([put('shoot', 'green', 5, 0), put('fast', 'red', 3, 0)], [put('block', 'red', 4, 1)], ['tell']);
  let r = t.go(t.use((u) => u.act === 'tell')); assert.equal(r.q.ask, 'give'); assert.deepEqual(r.q.cards.map((c) => c.suit), ['red']); assert.ok(t.M.teams[1].open.size === 1);
  r = t.go(r.q.cards[0]); assert.ok(t.M.clear); r = t.go(t.use((u) => u.as === 'shoot')); assert.ok(!(r.q?.ask === 'answer' && r.q.uses.some((u) => u.card))); assert.equal(t.M.clear, false);
  t = near([put('shoot', 'green', 5, 0), put('fast', 'green', 3, 0)], [put('block', 'green', 4, 1)], ['bluff']);
  r = t.go(t.use((u) => u.act === 'bluff')); r = t.go(r.q.cards[1]); assert.ok(t.M.coach); assert.ok(r.L.some((e) => e.ev === 'ready'));
  t = near([put('shoot', 'green', 5, 0), put('fast', 'green', 3, 0)], [put('block', 'red', 4, 1)], ['bluff']);
  r = t.go(t.use((u) => u.act === 'bluff')); r = t.go(r.q.cards[1]); assert.equal(t.M.coach, false); assert.ok(r.L.some((e) => e.ev === 'show'));
});

test('Foreseer opens a card until it leaves the hand; Exhausted waits for the ball and takes the draw unless yellow comes', () => {
  let t = near([put('foresee', 'green', 5, 0)], [put('block', 'red', 4, 1), put('tackle', 'red', 2, 1)]), r = t.go(t.use((u) => u.as === 'foresee')); assert.equal(r.q.ask, 'look');
  const seen = t.M.teams[1].hand[1]; r = t.go(1); assert.ok(t.M.teams[1].open.has(seen)); assert.equal(t.M.teams[0].hand.length, 1);
  const met = new Set();
  for (let s = 1; s <= 60; s++) {
    const M = newMatch(s, ...sides('match', 0, s)), G = play(M); let st = G.next(), dry = null;
    while (!st.done) { const v = st.value; for (const T of M.teams) for (const c of T.open) assert.ok(T.hand.includes(c), 'open cards are in the hand');
      if (v.ev === 'judge' && v.reason === 'tired') { assert.equal(v.who, M.car); assert.equal(v.ok, v.card.suit === 'yellow'); met.add(v.ok); dry = !v.ok; } if (v.ev === 'draw' && v.why === 'turn') assert.notEqual(dry, true); if (v.ev === 'phase' && v.phase === 'play') dry = null;
      st = G.next(v.ev ? undefined : decide(M, v)); }
  }
  assert.equal(met.size, 2);
});

// ---- forty players, the draft, the deck in order (2027-01) ----
const D = await import('../src/engine/cardmode/draft.js');
const { FORMATIONS, SHAPES } = await import('../src/data/cardmode.js');
const { sorted, tally } = await import('../src/ui/cardmode/deck.js');
const { ACT } = await import('../src/ui/cardmode/flare.js');
const { club } = await import('../src/ui/cardmode/club.js');
const { draft } = await import('../src/ui/cardmode/draft.js');
const { drawCard } = await import('../src/ui/cardmode/art.js');
const press = (g, screen, id) => { const b = screen.spots(g).find((q) => q.id === id); assert.ok(b, `no place ${id}`); screen.event(g, finger(b.x + b.w / 2, b.y + b.h / 2)); screen.draw(g, g.r); };

test('draft: three formations, then five players for each position, the keeper first; every choice makes a run that can be played', () => {
  const shapes = new Set(), met = new Set();
  for (const pos of ['GK', 'DF', 'MF', 'FW']) assert.equal(GENERALS.filter((g) => g.pos === pos).length, 20);
  for (const g of GENERALS) { assert.ok(ACT[g.skill], g.skill); assert.notEqual(general(g.skill, 0).name, general(g.skill, 1).name); }
  for (const f of Object.keys(FORMATIONS)) { assert.equal(FORMATIONS[f].reduce((a, b) => a + b), 4); assert.ok(SHAPES[f]); }
  for (let s = 1; s <= 80; s++) {
    const d = D.newDraft(s), rng = makeRng(s); assert.deepEqual(d, D.newDraft(s));
    assert.equal(new Set(d.formations).size, 3); assert.equal(D.stepOf(d), 'formation');
    const f = d.formations[s % 3]; assert.ok(D.chooseShape(d, f)); shapes.add(f); assert.equal(D.stepOf(d), 'GK');
    while (D.stepOf(d)) {
      const L = D.offerOf(d); assert.equal(new Set(L).size, 5); assert.ok(L.every((q) => SKILLS[q].pos === D.stepOf(d)));
      const k = rng.pick(L.filter((q) => !d.picks.includes(q))); D.choosePlayer(d, k); met.add(k); assert.ok(!D.choosePlayer(d, k), 'nobody twice');
      if (rng.chance(0.2)) { D.undo(d); assert.deepEqual(D.offerOf(d), L); }
    }
    assert.equal(d.picks.length, 5);
    const run = R.newRun(d.picks, f, s); healthy(run); R.goTo(run, R.openNodes(run)[0].id);
    const r = R.rival(run), M = newMatch(s, { ...homeSide(run), men: plainMen(run.seats.map((q) => q.skill), run.seats.map(() => [])) }, { ...awaySide(run, r), men: plainMen(r.skills, r.learned) }), G = play(M);
    let st = G.next(), n = 0; while (!st.done) { assert.ok(n++ < 20000); st = G.next(st.value.ev ? undefined : decide(M, st.value)); } assert.ok(M.winner !== null);
  }
  assert.equal(shapes.size, 6); assert.ok(met.size > 70);
});

test('draft with a finger: a tap only looks, the button takes, Back gives the last one back', () => {
  const { g } = openMatch(1), T = Object.create(draft); let got = null;
  T.open({ saved: null, exit() {}, begin: (d) => { got = d; } }, () => 7);
  press(g, T, T.d.formations[0]); press(g, T, 's3'); assert.equal(T.d.picks.length, 0); const who = T.row()[3];
  press(g, T, 'go'); assert.deepEqual(T.d.picks, [who]); press(g, T, 'back'); assert.deepEqual(T.d.picks, []); assert.equal(D.stepOf(T.d), 'GK');
  press(g, T, 'back'); assert.equal(D.stepOf(T.d), 'formation'); press(g, T, T.d.formations[1]);
  for (let i = 0; i < 5; i++) press(g, T, 'go'); assert.equal(got, null); press(g, T, 'go'); assert.equal(got.picks.length, 5);
});

test('shop: one deck in order, every card there once, the counts are right, and a tap changes the card that was tapped', () => {
  const { g } = openMatch(1), run = R.newRun(YOU.skills, YOU.formation, 4), T = Object.create(club), deck = R.deckOf(run), n = tally(deck);
  T.open(run, { leave() {}, exit() {}, save() {} }); press(g, T, 'deck');
  for (const k of REAL) assert.equal(n.type[k], deck.filter((c) => c.type === k).length);
  for (const L of [n.type, n.suits, n.kinds]) assert.equal(Object.values(L).reduce((a, b) => a + b), 40);
  for (const by of ['type', 'suit', 'number']) {
    press(g, T, `by ${by}`); const L = T.cards().map((q) => q.c); assert.equal(new Set(L).size, 40); assert.deepEqual(L, sorted(deck, by));
    const key = { type: (c) => c.type, suit: (c) => c.suit, number: (c) => c.n }[by], seen = L.map(key).filter((v, i, a) => v !== a[i - 1]); assert.equal(seen.length, new Set(seen).size, `${by}: each in one block`);
  }
  press(g, T, 'only shoot'); assert.equal(T.only, 'shoot'); press(g, T, 'only shoot'); assert.equal(T.only, null);
  run.coins = 9; const q = T.cards().find((k) => !k.c.sig && k.c.suit !== 'red'); press(g, T, `c${q.i},${q.j}`); press(g, T, 'dred'); assert.equal(run.seats[q.i].cards[q.j].suit, 'red');
  press(g, T, 'back'); press(g, T, 'team'); press(g, T, 's0'); press(g, T, 'other'); const all = T.spots().filter((k) => k.man), back = T.spots().find((k) => k.id === 'back'); assert.equal(all.length, 3); all.forEach((k, i) => assert.ok(k.h >= 18 && k.y + k.h <= (all[i + 1] ?? back).y, 'everybody fits above the button')); press(g, T, T.spots().find((k) => k.man).id); press(g, T, 'sign'); assert.notEqual(run.seats[0].skill, YOU.skills[0]); healthy(run);
});

test('Non-stop: who has passed the ball on may have it again, but never straight from himself; others may not', () => {
  const { M } = near([], [], []), m = M.teams[0].men[3]; m.at = M.car.at; m.stun = 0; M.acted.add(m);
  m.skills = ['lob']; assert.ok(!nextMen(M).includes(m)); m.skills = ['lob', 'nonstop']; assert.ok(nextMen(M).includes(m));
  M.car.skills = [...M.car.skills, 'nonstop']; assert.ok(!nextMen(M).includes(M.car));
});

test('First Touch and All or Nothing; Recycler; Sweeper Keeper, Full Stretch and Soft Hands', () => {
  let t = near([put('shoot', 'green', 5, 0), put('coach', 'red', 2, 0)], [put('block', 'green', 4, 1), put('block', 'red', 4, 1)], ['firsttouch']), r;
  const base = (skills) => near([put('shoot', 'green', 5, 0), put('coach', 'red', 2, 0)], [put('block', 'green', 4, 1), put('block', 'red', 4, 1)], skills);
  const need = (q) => q.q.need; t.M.beaten.clear();
  const a = base([]), b = base(['firsttouch']), c = base(['firsttouch']);
  for (const q of [a, b, c]) q.M.teams[1].men[1].at = 3, q.M.teams[1].men[1].stun = 0; // somebody stands in the way
  const na = need(a.go(a.use((u) => u.as === 'shoot'))), nb = need(b.go(b.use((u) => u.as === 'shoot'))); c.go(c.use((u) => u.as === 'coach')); const nc = need(c.go(c.use((u) => u.as === 'shoot')));
  assert.equal(nb, na + 1); assert.equal(nc, na, 'only as the first card');
  t = near([put('fast', 'yellow', 3, 0), put('shoot', 'red', 3, 0)], [], ['recycler']); r = t.go(t.use((u) => u.act === 'cycle')); r = t.go(r.q.cards.find((k) => k.suit === 'yellow')); assert.equal(t.M.teams[0].hand.length, 3); assert.ok(!t.use((u) => u.act === 'cycle'));
  // nobody in the way: a plain Block is no answer, with the skill it is
  const alone = (skills, hand, mine = []) => { const q = near([put('shoot', 'green', 5, 0), ...mine], hand, ['allin']); q.M.teams[1].men[0].skills = skills; for (const m of q.M.teams[1].men.slice(1)) m.at = 1; return q; };
  t = alone(['engine'], [put('block', 'red', 4, 1)]); r = t.go(t.use((u) => u.as === 'shoot')); assert.notEqual(r.q?.ask, 'answer'); assert.ok(r.L.some((e) => e.ev === 'judge' && e.reason === 'allin')); assert.ok(r.L.some((e) => e.ev === 'goal'));
  t = alone(['rushout'], [put('block', 'red', 4, 1), put('block', 'green', 4, 1)]); r = t.go(t.use((u) => u.as === 'shoot')); assert.equal(r.q.need, 2, 'he is a Cannon too'); r = t.go(r.q.uses[0]); r = t.go(r.q.uses[0]); assert.ok(r.L.some((e) => e.ev === 'lost'));
  t = alone(['stretch'], [put('fast', 'green', 4, 1), put('fast', 'green', 9, 1)]); r = t.go(t.use((u) => u.as === 'shoot')); assert.equal(r.q.why, 'catch'); assert.deepEqual(r.q.cards.map((k) => k.n), [9]); r = t.go(r.q.cards[0]); assert.ok(r.L.some((e) => e.why === 'save'));
  t = alone(['softhands'], [], [put('coach', 'red', 2, 0)]); t.M.teams[1].hp = 6; t.go(t.use((u) => u.as === 'coach')); r = t.go(t.use((u) => u.as === 'shoot')); const J = r.L.find((e) => e.reason === 'allin'); assert.equal(r.L.find((e) => e.ev === 'goal').dmg, J.ok ? 2 : 1);
});

test('deck and match are cheap to draw: cards, seats and faces are painted once, then copied; screens where nothing moves say so', async () => {
  const { keep } = await import('../src/ui/cardmode/kept.js'), { g, T, untilPlay } = openTable(); untilPlay();
  const make = document.createElement, run = R.newRun(YOU.skills, YOU.formation, 4), shop = Object.create(club);
  shop.open(run, { leave() {}, exit() {}, save() {} });
  for (const show of [() => T.draw(g, g.r), () => shop.draw(g, g.r)]) {
    for (let i = 0; i < 20; i++) { T.update(g, 0.1); show(); } let made = 0, cuts = 0;
    document.createElement = (...a) => { made++; return make(...a); }; g.r.ctx.clip = () => { cuts++; };
    try { show(); } finally { document.createElement = make; delete g.r.ctx.clip; }
    assert.equal(made, 0, 'nothing is painted anew'); assert.ok(cuts < 12, `${cuts} clips in one picture`);
  }
  let drawn = 0; keep(g.r, 'test', { x: 1, y: 1, w: 20, h: 20 }, 2, () => { drawn++; }); keep(g.r, 'test', { x: 50, y: 9, w: 20, h: 20 }, 2, () => { drawn++; }); assert.equal(drawn, 1);
  assert.ok(club.still && draft.still); assert.ok(!table.still && !cardMap.still, 'these have a clock of their own');
});

test('a run that comes back from disk still knows its open places on the map: they can be seen, tapped and chosen', () => {
  const run = R.unpack(JSON.parse(JSON.stringify(R.pack(R.newRun(YOU.skills, YOU.formation, 4))))), all = run.map.floors.flat();
  assert.ok(R.openNodes(run).length); for (const n of R.openNodes(run)) assert.ok(all.includes(n));
  const { g } = openMatch(1), screen = Object.create(cardMap); let gone = 0; screen.open(run, { go: () => { gone++; }, shop() {}, exit() {} }); screen.scroll.at = screen.scroll.to;
  const n = R.openNodes(run).at(-1), p = placeOf(n); screen.event(g, { type: 'move', x: p.x, y: p.y - screen.scroll.at }); screen.draw(g, g.r);
  assert.equal(screen.nodes(g)[screen.sel], n); screen.event(g, { type: 'click', x: p.x, y: p.y - screen.scroll.at }); assert.equal(gone, 1); assert.equal(run.cur, n.id);
});

test('a card can be drawn as whatever a skill turns it into (a purple card as a Coach once stopped the match)', () => {
  const { g } = openTable(), L = Object.values(SKILLS).flatMap((s) => Object.keys(s.as ?? {})); assert.ok(L.includes('coach'));
  for (const as of new Set([...L, ...Object.keys(TYPES).filter((t) => TYPES[t].kind !== 'curse')])) for (const type of ['shoot', 'block', 'fast']) drawCard(g.r, { type, suit: 'purple', n: 7, id: `as${type}` }, { x: 0, y: 0, w: 29, h: 38 }, { as });
});

test('every question can be asked with a curse at the front of the hand (putting a card down once stopped the match)', () => {
  const { T } = openTable(), who = T.M.teams[0].men[1], cards = [{ type: 'injure', suit: 'black', n: 0, id: 'x0' }, { type: 'shoot', suit: 'red', n: 4, id: 'x1' }];
  for (const why of ['cycle', 'catch', 'tell', 'scout', 'bluff', 'swap']) assert.doesNotThrow(() => T.prompt({ ask: 'give', side: 0, why, who, skill: who.skills[0], cards, seen: [cards[1]] }), why);
});
