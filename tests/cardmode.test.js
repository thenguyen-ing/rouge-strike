// Card mode: no card is ever lost, nobody is moved about, a run keeps its deck whole, the Ace learns what serves him, and a match
// comes back from disk as it was.
import { test } from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { GENERALS, SKILLS, TYPES, YOU, PACKS, OWN, RARES, STAGES, FORMATIONS, SHAPES, goldOf, curseCard } from '../src/data/cardmode.js';
import { SKILL_IDS, WHEN } from '../src/data/cardskills.js';
import { EVENTS } from '../src/data/cardevents.js';
import { BOSSES, BOSS_SKILLS } from '../src/data/cardbosses.js';
import { makeRng } from '../src/rng.js';
import { PLAYERS } from '../src/data/players.js';
import * as R from '../src/engine/cardmode/run.js';
import { homeSide, awaySide, rivalAt, plainMen, yourSeats } from '../src/engine/cardmode/rivals.js';
import { packOf, posOf, buildDeck, better, isDefence, DECK, LEAST, MAX_COPIES } from '../src/engine/cardmode/cards.js';
import * as D from '../src/engine/cardmode/draft.js';
import { five, anyFive, rivalFive } from './card_side.js';
import { newMatch, play, limitOf, answers, uses, guards, nextMen, N } from '../src/engine/cardmode/rules.js';
import { decide } from '../src/engine/cardmode/ai.js';
import { encode, catchUp } from '../src/engine/cardmode/replay.js';
import { hasIcon } from '../src/ui/icons.js';

const REAL = Object.keys(TYPES).filter((t) => TYPES[t].kind !== 'curse'); // what a deck is made of
const NODES = [['match', 0], ['elite', 1], ['boss', 2], ['boss', 0], ['boss', 1]];
// the two sides of a match in stage `st`: five men with skills each, who know more, others with every seed
const sides = (kind, st, seed) => [five(YOU.skills, Object.fromEntries(anyFive(seed, 2).men.map((m, i) => [i, m.skills.slice(1).filter((s) => !YOU.skills.includes(s))]))), rivalFive(kind, st, seed)];
// ... and the two sides of a match in the run
const both = (run) => { const a = homeSide(run), b = awaySide(run, R.rival(run)); return [{ ...a, men: plainMen(a.seats) }, { ...b, men: plainMen(b.seats) }]; };
const state = (M) => JSON.stringify([M.side, M.z, M.turn, M.count, M.winner, M.rng.state(), M.teams.map((T) => [T.hp, T.hand, T.draw, T.disc, T.men.map((m) => [m.at, m.stun])])]);
function healthy(run) {
  const D = run.deck, n = (t) => D.filter(t).length; assert.equal(D.length, DECK); assert.ok(run.coins >= 0);
  assert.ok(R.copies(run) >= 1 && R.copies(run) <= MAX_COPIES); assert.ok(D.every((c) => !c.sig || c.sig === run.ace), 'nobody else has a card of his own');
  for (const t of ['shoot', 'block']) assert.ok(n((c) => c.type === t) >= LEAST[t], t); assert.ok(n(isDefence) >= LEAST.defence);
  assert.equal(run.skills[0], run.ace); assert.ok(run.skills.length <= 4 && new Set(run.skills).size === run.skills.length); assert.ok(run.hp <= R.MAX_HP);
  for (const s of [...run.books, ...run.skills.slice(1)]) assert.notEqual(SKILLS[s].pos, 'GK'); assert.ok(run.books.every((s) => !run.skills.includes(s)), 'no book about what he knows');
}

test('every player has a skill, eight cards and a card of his own; every type can become gold', () => {
  assert.equal(GENERALS.length, Object.values(SKILLS).filter((s) => s.pos).length);
  for (const g of GENERALS) { assert.ok(PLAYERS.some((p) => p.id === g.who), g.who); assert.equal(packOf(g.skill).length, 8); assert.ok(OWN[g.skill].text); assert.ok(PACKS[g.skill]); }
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

test('the Ace learns whatever is not for keepers, three skills more; when he is full he forgets one, never his own', () => {
  for (const s of SKILL_IDS) for (const ace of ['cannon', 'lob', 'wall']) {
    const run = R.newRun(ace, '1-2-1', 1), no = R.cannotLearn(run, s);
    if (no) { assert.ok(s === ace || SKILLS[s].pos === 'GK' || SKILLS[s].only || SKILLS[s].echo, s); assert.ok(!R.learn(run, s)); continue; }
    assert.ok(R.learn(run, s)); const more = SKILL_IDS.filter((q) => !R.cannotLearn(run, q)); R.learn(run, more[0]); R.learn(run, more[1]); assert.ok(R.full(run));
    assert.ok(!R.learn(run, more[2])); assert.ok(!R.learn(run, more[2], 0), 'his own stays'); assert.ok(R.learn(run, more[2], 1)); assert.deepEqual(run.skills, [ace, more[2], more[0], more[1]]);
  }
});

test('decks: 20 cards with enough of everything, for every Ace in every formation, and for teams with two and three of them', () => {
  for (const ace of D.ACES) for (const f of Object.keys(FORMATIONS).filter((q) => posOf(q).includes(SKILLS[ace].pos))) { const run = R.newRun(ace, f, 7); healthy(run); assert.equal(R.copies(run), 1); assert.equal(yourSeats(run).filter((s) => s.skills.length).length, 1); assert.ok(run.deck.every((c) => !c.rare)); }
  assert.ok(D.ACES.every((s) => SKILLS[s].pos !== 'GK'), 'no keeper is an Ace');
  const run = R.newRun(YOU.ace, YOU.formation, 1), names = new Set();
  for (let s = 1; s <= 60; s++) for (let st = 0; st < 3; st++) for (const kind of ['match', 'elite', 'boss']) {
    run.stageIdx = st; const f = rivalAt(run, { id: `n${s}`, kind }), A = f.seats.filter((q) => q.skills.length), K = A.flatMap((q) => q.skills); assert.equal(A.length, STAGES[st].aces[kind], `${f.name}: Aces`); assert.equal(new Set(K).size, K.length, 'no skill twice'); assert.deepEqual(f.seats.map((q) => q.pos), posOf(f.formation));
    assert.ok(f.seats[f.captain].skills.length >= Math.max(...A.map((q) => q.skills.length)), 'the first one knows most'); if (kind !== 'boss') assert.ok(f.captain > 0); if (kind === 'match') assert.equal(f.seats[0].skills.length, 0); if (f.seats[0].skills.length) names.add(kind);
    assert.equal(f.deck.length, DECK); assert.equal(f.deck.filter((c) => c.rare).length, Math.min(STAGES[st].gold[kind], DECK - f.deck.filter((c) => c.sig).length)); for (const t of ['shoot', 'block']) assert.ok(f.deck.filter((c) => c.type === t).length >= LEAST[t], `${f.name}: ${t}`); assert.ok(f.deck.filter(isDefence).length >= LEAST.defence);
  }
  assert.ok(names.has('elite'), 'an elite may have a keeper among its Aces');
  const rng = makeRng(3), seats = [[], ['wall'], ['lob'], [], ['cannon']].map((skills, i) => ({ pos: posOf('1-2-1')[i], skills })); assert.deepEqual(buildDeck(rng, seats, 4).filter((c) => c.sig).map((c) => c.sig).sort(), ['cannon', 'lob', 'wall']);
});

test('matches of the run: one Ace each side or more, mystery players have no skill and none is ever asked of them', () => {
  for (let s = 1; s <= 90; s++) {
    const d = D.newDraft(s); D.chooseAce(d, d.offer[s % 5]); D.chooseShape(d, D.shapesOf(d)[s % 3]); const run = R.newRun(d.ace, d.formation, s); run.stageIdx = s % 3; run.cur = Object.values(run.map.byId).find((n) => n.kind === (s % 2 ? 'boss' : 'match')).id; for (let k = 0; k < run.stageIdx + 1; k++) R.learn(run, R.someSkills(run, 3)[0]); R.addCurse(run);
    const M = newMatch(s, ...both(run)), G = play(M); let st = G.next(), n = 0;
    while (!st.done) { assert.ok(n++ < 20000, 'endless'); const v = st.value; for (const [m, id] of [...(v.skills ?? []), ...(v.ev === 'skill' ? [[v.who, v.skill]] : [])]) assert.ok(m.skills.includes(id) || m.copy === id || m.lent === id, `${id} of a man who does not have it`); st = G.next(v.ev ? undefined : decide(M, v)); }
    assert.ok(M.winner !== null); assert.equal(M.teams.flatMap((T) => [...T.hand, ...T.draw, ...T.disc]).length, DECK * 2 + 1 + M.cursed.length);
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
  const met = new Set(); let own = 0;
  for (let s = 1; s <= 60; s++) {
    const ace = D.ACES[s % D.ACES.length]; let run = R.newRun(ace, Object.keys(FORMATIONS).find((f) => posOf(f).includes(SKILLS[ace].pos)), s), stages = new Set();
    for (let i = 0; i < 400 && run.phase !== 'won'; i++) {
      stages.add(run.stageIdx); healthy(run);
      if (i % 3 === 0) { const back = R.unpack(JSON.parse(JSON.stringify(R.pack(run)))); assert.deepEqual(R.pack(back), R.pack(run)); run = back; }
      const t = run.todo[0];
      if (t?.kind === 'event') { met.add(t.id); const L = R.eventOf(t).options.filter((o) => R.canChoose(run, o)); assert.ok(L.length); R.choose(run, run.rng.pick(L)); } else if (t?.cure) { const n = run.curses.length; assert.ok(R.cure(run, 0)); assert.equal(run.curses.length, n - 1); } else if (t?.kind === 'free') { const n = run.todo.length, w = t.gold ? 'gold' : 'suit', a = run.rng.int(20), c = run.coins; if (w === 'gold') R.gild(run, a); else R.dye(run, a, run.rng.pick(['red', 'green'])); assert.equal(run.coins, c); assert.ok(run.todo.length >= n - 1); } else if (t) { if (t.kind === 'card') { assert.equal(t.cards.length, 3); if (t.cards[2].sig) own++; R.swap(run, run.rng.int(20), t.cards.at(-1)); } else { assert.equal(t.skills.length, 3); R.learn(run, t.skills[0], 1 + run.rng.int(3)); } R.done(run); } else if (run.phase === 'match') { const f = R.rival(run); assert.deepEqual(f, R.rival(run)); assert.equal(f.seats.length, 5); R.win(run); } else { R.thicken(run); if (run.rng.chance(0.3)) R.newStock(run); R.goTo(run, run.rng.pick(R.openNodes(run)).id); }
    }
    assert.equal(run.phase, 'won'); assert.equal(stages.size, STAGES.length); assert.ok(run.won >= 6);
  }
  for (const e of EVENTS) assert.ok(met.has(e.id), e.id); assert.ok(own > 20, 'elites and bosses have a card of his own kind');
});

test('shop: prices are paid once, nothing for nothing, the deck stays whole, and a card of his own kind is never more than three times in it', () => {
  for (let s = 1; s <= 120; s++) {
    const run = R.newRun(YOU.ace, YOU.formation, s), { rng } = run;
    for (let n = 0; n < 24; n++) {
      run.coins = rng.int(10); const had = run.coins, i = rng.int(DECK), was = run.deck[i], paid = (what, ok) => { assert.equal(run.coins, ok ? had - R.COST[what] : had, what); if (ok) assert.ok(had >= R.COST[what]); return ok; };
      const k = rng.int(6), card = k === 2 ? run.own : run.sale[0], book = run.books[0];
      if (k === 0) { if (paid('gold', R.gild(run, i))) { assert.deepEqual(run.deck[i], better(was)); assert.ok(run.deck[i].rare); } } else if (k === 1) paid('suit', R.dye(run, i, 'red')); else if (k < 4 && card) { const why = R.whyNot(run, i, card), ok = R.buy(run, i, card); paid(R.priceOf(card), ok); if (why) assert.ok(!ok); if (ok) assert.ok(run.own !== card && !run.sale.includes(card)); } else if (k === 4 && book) { const ok = R.buyBook(run, book, R.full(run) ? 1 : null); paid('skill', ok); if (ok) assert.ok(run.skills.includes(book) && !run.books.includes(book)); } else paid('stock', R.newStock(run));
      healthy(run);
    }
    run.coins = 99; run.grown = false; run.hp = 5; assert.ok(R.thicken(run)); assert.ok(!R.thicken(run), 'once a stage'); run.grown = false; assert.ok(!R.thicken(run), 'never over the most');
  }
});
test('a run from before the Ace does not open; what it knew about bosses is kept elsewhere', () => { assert.equal(R.unpack({ v: 2, seats: [] }), null); assert.equal(R.unpack(null), null); });

// ---- the screens, played with a finger ----
const { openMatch } = await import('./match_screen.js');
const { table } = await import('../src/ui/cardmode/table.js');
const { proj } = await import('../src/ui/cardmode/stage.js');
const { cardMap } = await import('../src/ui/cardmode/map.js');
const { map: sheet, placeOf } = await import('../src/ui/screens_map.js');
const { general, faced } = await import('../src/ui/cardmode/people.js');
const { setMode } = await import('../src/ui/device.js');
const finger = (x, y) => ({ type: 'click', touch: true, x, y });

test('map with a finger: a tap on the place you stand on, or a look at a closed one, never ends in a dead button', () => {
  const { g } = openMatch(1), run = R.newRun(YOU.ace, YOU.formation, 4), screen = Object.create(cardMap), words = [];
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

// the real table with a match on it; `learned` = skills for your men by seat. Without them it is a match of the run: Aces and mystery players
function openTable(seed = 3, learned = null, boss = null) {
  const { g } = openMatch(1), run = R.newRun(YOU.ace, YOU.formation, 4); R.goTo(run, R.openNodes(run)[0].id); let home = faced(homeSide(run), 0), away = faced(awaySide(run, R.rival(run)), 1);
  if (learned) {
    const st = boss ? BOSSES.findIndex((L) => L.some((b) => b.id === boss)) : 0, seat = (L) => L.map((m) => ({ pos: m.pos, skills: m.skills })), a = five(YOU.skills, learned), b = boss ? rivalFive('boss', st, BOSSES[st].findIndex((q) => q.id === boss)) : five(['bounce', 'offside', 'palette', 'control', 'finisher'], { 0: ['proof'], 1: ['proof'], 2: ['scout', 'tell'], 3: ['scout', 'tell'], 4: ['scout', 'tell'] }, { hp: 2 });
    if (boss) { a.deck = a.deck.map((c, i) => (i % 8 === 6 ? { ...c, type: 'poach' } : c)); a.deck.push(curseCard('injure'), curseCard('confuse')); }
    home = faced({ ...a, seats: seat(a.men), captain: 4 }, 0); away = faced({ ...b, seats: seat(b.men), captain: b.captain ?? 4 }, 1);
  }
  const T = Object.assign(Object.create(table), { wait4: 'key', speed: 1, onSave() {}, onExit() {}, onEnd() {} });
  T.begin(home, away, { seed, log: [] });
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
const { sorted, tally } = await import('../src/ui/cardmode/deck.js');
const { ACT } = await import('../src/ui/cardmode/flare.js');
const { club } = await import('../src/ui/cardmode/club.js');
const { draft } = await import('../src/ui/cardmode/draft.js');
const { learn } = await import('../src/ui/cardmode/learn.js');
const { drawCard } = await import('../src/ui/cardmode/art.js');
const press = (g, screen, id) => { const b = screen.spots(g).find((q) => q.id === id); assert.ok(b, `no place ${id}`); screen.event(g, finger(b.x + b.w / 2, b.y + b.h / 2)); screen.draw(g, g.r); };

test('draft: five Aces, then three formations with a place for him; every choice makes a run that can be played', () => {
  const shapes = new Set(), met = new Set();
  for (const pos of ['GK', 'DF', 'MF', 'FW']) assert.equal(GENERALS.filter((g) => g.pos === pos).length, 20);
  for (const g of GENERALS) { assert.ok(ACT[g.skill], g.skill); assert.notEqual(general(g.skill, 0).name, general(g.skill, 1).name); }
  for (const f of Object.keys(FORMATIONS)) { assert.equal(FORMATIONS[f].reduce((a, b) => a + b), 4); assert.ok(SHAPES[f]); }
  for (let s = 1; s <= 80; s++) {
    const d = D.newDraft(s), ace = d.offer[s % 5]; assert.deepEqual(d, D.newDraft(s)); assert.equal(new Set(d.offer).size, 5); d.offer.forEach((q) => met.add(q)); assert.equal(D.stepOf(d), 'ace'); assert.ok(!D.chooseShape(d, '1-2-1'));
    assert.ok(D.chooseAce(d, ace)); assert.ok(!D.chooseAce(d, d.offer[0])); const L = D.shapesOf(d); assert.equal(new Set(L).size, 3); assert.ok(L.every((f) => posOf(f).includes(SKILLS[ace].pos))); D.undo(d); assert.equal(D.stepOf(d), 'ace'); D.chooseAce(d, ace);
    assert.ok(D.chooseShape(d, L[s % 3])); shapes.add(L[s % 3]); assert.equal(D.stepOf(d), null); healthy(R.newRun(d.ace, d.formation, s));
  }
  assert.equal(shapes.size, 6); assert.ok(met.size > 50);
});

test('draft with a finger: a tap only looks, the button takes him, Back gives him back, a formation begins the run', () => {
  const { g } = openMatch(1), T = Object.create(draft); let got = null;
  T.open({ saved: null, exit() {}, begin: (d) => { got = d; } }, () => 7);
  press(g, T, 's3'); assert.equal(T.d.ace, null); press(g, T, 'go'); assert.equal(T.d.ace, T.d.offer[3]); press(g, T, 'back'); assert.equal(T.d.ace, null); press(g, T, 'go');
  const f = D.shapesOf(T.d)[1]; press(g, T, f); assert.equal(got.formation, f); assert.equal(got.ace, got.offer[3]);
});

const tap = (g, T, c) => press(g, T, T.spots().find((b) => b.cell && b.cell.c === c).id), openClub = (run, more = {}) => { const { g } = openMatch(1), T = Object.create(club); T.open(run, { leave() {}, exit() {}, save() {}, ...more }); T.draw(g, g.r); return { g, T }; };
test('shop, Upgrade: one deck in order, a tap shows a card, the key makes it special, another suit, a curse goes', () => {
  const run = R.newRun(YOU.ace, YOU.formation, 4), { g, T } = openClub(run), n = tally(run.deck); R.addCurse(run, 'confuse'); run.coins = 20;
  for (const L of [n.type, n.suits, n.kinds]) assert.equal(Object.values(L).reduce((a, b) => a + b), DECK);
  for (const by of ['type', 'suit', 'number']) { press(g, T, `by ${by}`); assert.deepEqual(T.cards().map((q) => q.c), sorted(R.fullDeck(run), by)); }
  const c = run.deck.find((q) => better(q) && q.suit !== 'red'), i = run.deck.indexOf(c); tap(g, T, c); assert.equal(run.coins, 20, 'a tap buys nothing'); press(g, T, 'dred'); assert.equal(run.deck[i].suit, 'red'); assert.equal(run.coins, 19);
  press(g, T, 'look'); assert.ok(T.zoom); press(g, T, 'up'); assert.ok(run.deck[i].rare); assert.equal(run.coins, 16); assert.ok(T.show, 'it is shown'); T.t += 2; T.draw(g, g.r); press(g, T, 'on'); assert.equal(T.show, null);
  press(g, T, 'up'); assert.equal(run.coins, 16, 'once only'); T.sel = null; tap(g, T, run.curses[0]); press(g, T, 'cure'); assert.equal(run.curses.length, 0); assert.equal(run.coins, 13); healthy(run);
});
test('shop, Cards and Ace: a new card takes the place you choose; a full man has to forget something first', () => {
  const run = R.newRun(YOU.ace, YOU.formation, 4), { g, T } = openClub(run); run.coins = 60;
  press(g, T, 'cards'); const card = run.sale[0]; press(g, T, 'b0'); assert.equal(run.coins, 60); assert.equal(T.mode, 'swap'); press(g, T, 'swap'); assert.equal(run.coins, 60, 'which one goes out?');
  const out = T.spots().find((b) => b.cell && !R.whyNot(run, b.cell.i, card)).cell; press(g, T, T.spots().find((b) => b.cell?.i === out.i).id); press(g, T, 'swap'); assert.deepEqual(run.deck[out.i], card); assert.equal(run.coins, 58); assert.equal(T.page, 'cards');
  for (let k = 0; k < 2; k++) { press(g, T, 'b3'); const at = T.spots().find((b) => b.cell && !R.whyNot(run, b.cell.i, T.card)); press(g, T, at.id); press(g, T, 'swap'); press(g, T, 'stock'); } assert.equal(R.copies(run), 3); const coins = run.coins; press(g, T, 'b3'); assert.equal(T.mode, 'shop'); assert.equal(run.coins, coins);
  press(g, T, 'ace'); for (let k = 0; k < 3; k++) press(g, T, 'k0'); assert.ok(R.full(run)); press(g, T, 'stock'); const was = run.skills.slice(), c2 = run.coins; press(g, T, 'k0'); assert.deepEqual(run.skills, was); assert.equal(run.coins, c2); press(g, T, 's0'); press(g, T, 'k0'); assert.deepEqual(run.skills, was, 'his own stays'); press(g, T, 's2'); press(g, T, 'k0'); assert.notEqual(run.skills[2], was[2]);
  const hp = run.hp; press(g, T, 'hp'); press(g, T, 'hp'); assert.equal(run.hp, hp + 1); healthy(run);
});
test('what you win and what is free: a prize is put in for nothing, a free upgrade ends by itself, and the way goes on', () => {
  const run = R.newRun(YOU.ace, YOU.formation, 4); run.coins = 0; run.todo = [{ kind: 'card', cards: [...run.sale.slice(0, 2), run.own] }, { kind: 'free', gold: 1 }, { kind: 'free', suit: 2 }]; let left = 0; const { g, T } = openClub(run, { leave() { left++; } });
  press(g, T, 'p2'); press(g, T, T.spots().find((b) => b.cell && !R.whyNot(run, b.cell.i, T.card)).id); press(g, T, 'swap'); assert.equal(R.copies(run), 2); assert.equal(T.mode, 'free');
  tap(g, T, run.deck.find((c) => better(c))); assert.ok(!T.spots().some((b) => b.suit), 'only what is free'); press(g, T, 'up'); assert.equal(left, 0); press(g, T, 'on'); assert.equal(T.mode, 'free'); assert.equal(run.todo[0].suit, 2);
  for (const s of ['red', 'green']) { const c = run.deck.find((q) => q.suit !== s); T.sel = null; tap(g, T, c); press(g, T, `d${s}`); } assert.equal(left, 1); assert.equal(run.todo.length, 0); assert.equal(run.coins, 0);
});
test('the keys of shop, teaching and draft never lie on each other, and a thumb finds them', () => {
  const run = R.newRun(YOU.ace, YOU.formation, 4), { g, T } = openClub(run); run.todo = [{ kind: 'skill', skills: R.someSkills(run, 3), from: 'lab' }]; const S = Object.create(learn); S.open(run, { leave() {}, exit() {}, save() {} }); S.draw(g, g.r); const Dr = Object.create(draft); Dr.open({ saved: null }, () => 9); const pages = [S, Dr]; run.todo = [];
  const look = (L, name) => { const V = L.filter((b) => b.w > 2 && !b.cell && !['shut', 'on'].includes(b.id)); for (const a of V) { if (a.label) assert.ok(a.w >= 34 && a.h >= 34 && a.x >= 0 && a.x + a.w <= 480 && a.y + a.h <= 270, `${name} ${a.id}`); for (const b of V) if (a !== b) assert.ok(a.x + 1 >= b.x + b.w || b.x + 1 >= a.x + a.w || a.y + 1 >= b.y + b.h || b.y + 1 >= a.y + a.h, `${name}: ${a.id} on ${b.id}`); } };
  run.todo = [{ kind: 'skill', skills: R.someSkills(run, 3), from: 'lab' }]; for (const p of pages) look(p.spots(), 'page'); run.todo = [];
  for (const p of ['deck', 'cards', 'ace']) { press(g, T, p); look(T.spots(), p); } press(g, T, 'deck'); tap(g, T, run.deck[3]); look(T.spots(), 'picked'); for (let i = 0; i < 8; i++) { R.addCurse(run); T.draw(g, g.r); } const last = T.spots().filter((b) => b.cell).at(-1); assert.ok(last.y + last.h <= 228, 'all 28 cards fit');
});
test('teaching: choose, and when he is full tap the one that goes', () => {
  const run = R.newRun(YOU.ace, YOU.formation, 4), { g } = openMatch(1), S = Object.create(learn), go = () => { run.todo = [{ kind: 'skill', skills: R.someSkills(run, 3), from: 'win' }]; S.open(run, { leave() {}, exit() {}, save() {} }); S.draw(g, g.r); };
  for (let i = 0; i < 3; i++) { go(); const s = run.todo[0].skills[1]; press(g, S, 'k1'); press(g, S, 'teach'); assert.equal(run.skills.at(-1), s); assert.equal(run.todo.length, 0); }
  go(); const s = run.todo[0].skills[0]; press(g, S, 'k0'); press(g, S, 'teach'); assert.equal(run.todo.length, 1, 'he is full'); press(g, S, 'o0'); assert.equal(S.forget, null); press(g, S, 'o3'); press(g, S, 'teach'); assert.equal(run.skills[3], s);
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
  const make = document.createElement, run = R.newRun(YOU.ace, YOU.formation, 4), shop = Object.create(club);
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
  const run = R.unpack(JSON.parse(JSON.stringify(R.pack(R.newRun(YOU.ace, YOU.formation, 4))))), all = run.map.floors.flat();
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
  const { T } = openTable(), who = T.M.teams[0].captain, cards = [{ type: 'injure', suit: 'black', n: 0, id: 'x0' }, { type: 'shoot', suit: 'red', n: 4, id: 'x1' }];
  for (const why of ['cycle', 'catch', 'tell', 'scout', 'bluff', 'swap']) assert.doesNotThrow(() => T.prompt({ ask: 'give', side: 0, why, who, skill: who.skills[0], cards, seen: [cards[1]] }), why);
});
