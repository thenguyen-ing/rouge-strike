// Card mode: no card is ever lost, nobody is moved about, a run keeps its deck whole, any skill can be taught to anybody it can serve, and a match
// comes back from disk as it was.
import { test } from 'node:test';
import { slow } from './slow.js';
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
      if (v.ev === 'skill') used.add(v.skill); for (const [, id] of v.skills ?? []) used.add(id); if (v.ev === 'judge' && v.reason !== 'foul') used.add(v.reason);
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
  for (const id of SKILL_IDS) if (['judge', 'duel', 'hold', 'peek', 'need', 'silent', 'dmg', 'passDraw', 'beatDraw', 'winDraw', 'rob', 'hurtDraw', 'as', 'two', 'sure', 'steady', 'keep', 'guardDraw', 'act', 'swap', 'prove', 'showDraw'].some((k) => SKILLS[id][k] !== undefined)) assert.ok(used.has(id), `${id} never came up`);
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

// ---- the screens, played with a finger ----
const { openMatch } = await import('./match_screen.js');
const { table } = await import('../src/ui/cardmode/table.js');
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
function openTable(seed = 3, learned = {}) {
  const { g } = openMatch(1), run = R.newRun(YOU.skills, YOU.formation, 4); R.goTo(run, R.openNodes(run)[0].id);
  for (const [i, L] of Object.entries(learned)) for (const s of L) R.learn(run, +i, s);
  const f = R.rival(run), away = awaySide(run, f); if (Object.keys(learned).length) f.learned = f.learned.map((_, i) => (i > 1 ? ['scout', 'tell'] : ['proof']));
  const T = Object.assign(Object.create(table), { wait4: 'key', speed: 1, onSave() {}, onExit() {}, onEnd() {} });
  T.begin({ ...homeSide(run), men: run.seats.map((s) => ({ ...general(s.skill, 0), skills: [s.skill, ...s.learned] })), deck: faces(R.deckOf(run), 0) }, { ...away, men: f.skills.map((s, i) => ({ ...general(s, 1), skills: [s, ...f.learned[i]] })), deck: faces(away.deck, 1) }, { seed, log: [] });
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
  const asked = new Set(), seen = new Set(), LEARN = [{ 4: ['tell', 'showdown'], 2: ['bluff', 'scout'], 1: ['pickpocket', 'proof'], 3: ['showdown', 'poker'] }, { 4: ['scout', 'bluff'], 3: ['tell', 'showdown'], 2: ['showdown', 'captain'] }];
  for (let s = 1; s <= 14; s++) {
    const { g, T, pull } = openTable(s, LEARN[s % 2]), rnd = makeRng(s), way = s % 3; let stuck = 0;
    for (let i = 0; i < 30000 && T.win === null; i++) {
      T.update(g, 0.1); if (i % 9 === 0) T.draw(g, g.r);
      if (T.ev) seen.add(T.ev.ev);
      if (T.scene) { seen.add('scene'); T.draw(g, g.r); if (rnd.chance(0.3)) T.event(g, finger(240, 100)); continue; }
      if (T.held) { T.event(g, way === 2 ? { type: 'key', action: 'ok' } : finger(430, 250)); continue; }
      const q = T.mine; if (!q) { stuck = 0; continue; }
      asked.add(q.ask); assert.ok(stuck++ < 400, `stuck at ${q.ask}`); T.clock += 1; T.draw(g, g.r);
      if (way === 2 && q.ask !== 'discard') { T.event(g, { type: 'key', action: rnd.pick(['left', 'right', 'right', 'ok', 'ok', 'ok']) }); continue; }
      const P = T.popCards() ?? T.corners(), K = T.buttons().filter((b) => !b.off), L = T.hand().filter((c) => T.can(c) && !T.many.includes(c)), mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];
      if (P) T.event(g, finger(...mid(rnd.pick(P)))); else if (L.length && rnd.chance(K.length ? 0.75 : 1)) { const c = rnd.pick(L); pull(c, ...mid(rnd.pick(T.drops(c))), way === 0); } else if (K.length) T.event(g, finger(...mid(rnd.pick(K).box)));
    }
    assert.notEqual(T.win, null, `match ${s} has no end`); T.draw(g, g.r);
  }
  for (const a of ['play', 'answer', 'duel', 'discard', 'next', 'target', 'look', 'show', 'give']) assert.ok(asked.has(a), `never asked: ${a}`);
  for (const e of ['show', 'ready', 'tired', 'swap', 'bonus', 'duel', 'scene']) assert.ok(seen.has(e), `never seen: ${e}`);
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
    let r = go(use((u) => u.act === 'challenge')); assert.equal(r.q.ask, 'target'); assert.ok(r.q.men.every((m) => m.pos !== 'GK'));
    const foe = r.q.men[0]; r = go(foe); assert.equal(r.q.side, 1); r = go(r.q.side === 1 ? M.teams[1].hand[0] : null); assert.equal(r.q.ask, 'duel');
    r = go(M.teams[0].hand.find((c) => c.n === n));
    assert.equal(foe.stun >= M.count && foe.stun > 0, what === 'win');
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
