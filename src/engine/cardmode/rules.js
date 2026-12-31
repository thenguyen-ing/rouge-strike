// Card mode: the rules of a match. Pure. `play(M)` is a generator: it hands out what happens ({ ev, ... }) for the screen
// and questions ({ ask, side, ... }) for whoever leads that side; the answer goes back in with next(answer).
//   play     one of `uses` ({ card, as }) or null = end the turn        discard  a list of cards      next  one of `men` (who goes on)
//   (a cancelled Dribble, 1-2 or pass gives the ball to the man who stopped it)
//   answer   one of `uses` ({ card, as } | { skill: 'duel' }) or null   steal    a card or null       take  one of `cards`
//   duel     a card of your hand (the higher number wins)               corner   0..2 (shooter, keeper)
import { makeRng } from '../../rng.js';
import { COUNTER, AREA_POS, RARES, OWN } from '../../data/cardmode.js';
import { trait, idOf, sum, rule, judges, turnsInto, holder, unstoppable, skillsOf } from './skills.js';

export const N = { start: 4, draw: 2, guard: 1, turns: 3, full: 10, floor: 2, stun: 1 };
// start = cards at kick-off (one more for the side that waits), draw = per turn, guard = for the side without the ball at every attack, turns of an attack,
// full = most cards you may hold at any time (no drawing in circles), floor = you always keep this many after a turn, stun = turns that whoever loses a challenge sits out
export const AREA = { 1: 'centre', 2: 'middle', 3: 'near goal' };

// What this card does beyond its type when one of `men` plays it (see cards.js).
export function fxOf(c, men = []) {
  const F = { ...(c.rare ? RARES[c.rare].fx : null) }, own = c.sig ? men.find((m) => m.skill === c.sig) : null;
  if (own) { for (const [k, v] of Object.entries(OWN[c.sig].fx)) F[k] = typeof v === 'number' ? (F[k] ?? 0) + v : v; F.by = own; }
  return F;
}
// Those of the side without the ball who can answer: the men in the area, and the keeper with his own card
const hands = (M, foes) => [...foes, keeper(M.teams[1 - M.side])];

export function newMatch(seed, home, away) {
  const rng = makeRng(seed);
  const M = { rng, side: 0, z: 1, car: null, turn: 0, used: false, shot: false, coach: false, beaten: new Set(), dueled: new Set(), acted: new Set(), winner: null, count: 0, goals: 0,
    teams: [home, away].map((t, side) => ({ side, name: t.name, hp: t.hp, max: t.hp, rule: t.rule ?? null, extra: t.extra ?? 0, cap: t.cap ?? 99, formation: t.formation, hand: [], disc: [], draw: rng.shuffle(t.deck.map((c, i) => ({ ...c, id: `${side}${i}`, side }))), men: t.men.map((m, i) => ({ ...m, side, i, skills: [...skillsOf(m)], stun: 0, at: homeOf(m.pos, side) })) })), resets: 0 };
  for (const T of M.teams) for (let i = 0; i < N.start + T.extra; i++) T.hand.push(take(M, T));
  M.side = rng.next() < 0.5 ? 0 : 1;
  M.teams[1 - M.side].hand.push(take(M, M.teams[1 - M.side])); // going second is worth a card
  return M;
}
export function take(M, T) { if (!T.draw.length) { T.draw = M.rng.shuffle(T.disc); T.disc = []; } return T.draw.pop() ?? null; }
// Where a man stands: 1 your end, 2 the middle, 3 their end (the same count for both sides), 0 a keeper. He stays where the last play has
// left him; only a goal and a ball in the keeper's hands send everybody back into the formation.
const homeOf = (pos, side) => (pos === 'GK' ? 0 : side === 0 ? AREA_POS.indexOf(pos) + 1 : 3 - AREA_POS.indexOf(pos));
export const zoneFor = (side, at) => (side === 0 ? at : 4 - at); // an area seen by the side that attacks: 1 centre .. 3 near goal
function lineUp(M) { M.resets++; for (const T of M.teams) for (const m of T.men) { m.at = homeOf(m.pos, T.side); m.stun = 0; } }
export const keeper = (T) => T.men[0];
export const out = (M, m) => m.stun > 0 && m.stun >= M.count; // he has lost a challenge: no part in this turn (m.stun = the last turn he misses)
// Cards a side keeps when its turn is over: as many as its goal has HP (his choice, like Tam Quoc Sat), a rival at most `cap`, plus what skills add
export const limitOf = (M, T) => Math.max(N.floor, Math.min(T.cap, T.hp) + T.men.reduce((a, m) => a + sum(m, 'keep'), 0) + (rule(M.teams[1 - T.side], 'foeKeep') ?? 0));
function* stun(M, L, side) {
  const men = rule(M.teams[side], 'steadyAll') ? [] : L.filter((m) => m && m.pos !== 'GK' && !trait(m, 'steady'));
  for (const m of men) m.stun = M.count + N.stun;
  if (men.length) yield { ev: 'stun', side, men };
}
function* trim(M, side, lost) {
  const T = M.teams[side], over = T.hand.length - limitOf(M, T);
  if (over > 0) { const list = yield { ask: 'discard', side, n: over, lost }; for (const c of list) drop(T, c); yield { ev: 'discard', side, cards: list }; }
}

// Who stands in the way: everybody of the other side who is in the area of the ball and has not been beaten this turn.
export const guards = (M) => M.teams[1 - M.side].men.filter((m) => m.at && zoneFor(M.side, m.at) === M.z && !M.beaten.has(m) && !out(M, m));
// Who may take over, where he stands: this area or the next one, and only once in an attack. The ball goes to him, not he to the ball.
export const nextMen = (M) => M.teams[M.side].men.filter((m) => m.at && !M.acted.has(m) && m.stun <= M.count && Math.abs(zoneFor(M.side, m.at) - M.z) <= 1);
const moveTo = (M, z) => { M.z = z; M.car.at = zoneFor(M.side, z); };

// What the man on the ball can do with his cards now.
export function uses(M) {
  const T = M.teams[M.side], foes = guards(M), out = [], add = (card, as) => out.push({ card, as });
  const can = { shoot: M.z === 3 && !M.shot, dribble: M.z < 3 || foes.length > 0, onetwo: M.z < 3 || foes.length > 0, coach: !M.coach && !M.shot, fast: true, restrict: M.teams[1 - M.side].hand.length > 0 };
  for (const c of T.hand) for (const as of Object.keys(can)) if (can[as] && (c.type === as || turnsInto([M.car], c, as))) add(c, as);
  return out;
}
// ... and what the other side can answer with. Against a Shoot the keeper is in the way too.
export function answers(M, as, foes, silent, sure = false) {
  const T = M.teams[1 - M.side], out = [], want = COUNTER[as];
  if (sure) return out;
  const K = keeper(T), shot = as === 'shoot', men = silent ? [] : shot ? [...foes, K] : foes;
  for (const c of T.hand) {
    if ((c.type === want && foes.length) || turnsInto(men, c, want) || (shot && c.sig && !foes.length && fxOf(c, [K]).alone)) out.push({ card: c, as: want });
    if (as === 'dribble' && foes.length && fxOf(c, foes).wide) out.push({ card: c, as: 'intercept' });
  }
  const d = as !== 'onetwo' && T.hand.length && M.teams[M.side].hand.length ? men.find((m) => trait(m, 'duel') && !M.dueled.has(m)) : null;
  if (d) out.push({ skill: 'duel', who: d });
  return out;
}
export const sureOf = (M, u) => !!fxOf(u.card, [M.car]).sure || unstoppable(M.car, u.card, u.as);

const drop = (T, c) => { T.hand.splice(T.hand.indexOf(c), 1); T.disc.push(c); };
function* draw(M, side, n, why) {
  const T = M.teams[side], got = [];
  for (let i = 0; i < n && T.hand.length < N.full; i++) { const c = take(M, T); if (c) { T.hand.push(c); got.push(c); } }
  if (got.length) yield { ev: 'draw', side, cards: got, why };
}
// The extras of a card that has been played by `side`: cards drawn, cards the others lose
function* bonus(M, side, card, F) {
  if (F.by) yield { ev: 'bonus', side, who: F.by, card };
  if (F.lose) yield* rob(M, 1 - side, F.lose, 'card');
  if (F.draw) yield* draw(M, side, F.draw, 'card');
}
// Cards a side loses, whichever they are
function* rob(M, side, n, why) {
  const O = M.teams[side], L = [];
  for (let i = 0; i < n && O.hand.length; i++) { const c = O.hand[M.rng.int(O.hand.length)]; drop(O, c); L.push(c); }
  if (L.length) yield { ev: 'discard', side, cards: L, why };
}
// The ball is gone. `by` has it now (null: nobody, the keeper kicks off); who lost it to him in a challenge is stunned.
function* lose(M, why, by, challenge = true) {
  const side = M.side, gk = by?.pos === 'GK';
  yield { ev: 'lost', side, why, by };
  if (challenge && !gk) yield* stun(M, [M.car], side);
  if (challenge && by) {
    if (trait(by, 'winDraw')) { yield { ev: 'skill', who: by, skill: idOf(by, 'winDraw') }; yield* draw(M, 1 - side, sum(by, 'winDraw'), 'skill'); }
    if (trait(by, 'rob') && M.teams[side].hand.length) { yield { ev: 'skill', who: by, skill: idOf(by, 'rob') }; yield* rob(M, side, sum(by, 'rob'), 'skill'); }
  }
  return gk || !by ? {} : { by };
}
// Judgement: the top card of your own deck is turned over.
// `reason` = the skill that asks for it, or foul
function* judge(M, side, who, reason, good) {
  const T = M.teams[side], card = take(M, T);
  T.disc.push(card);
  const ok = good.includes(card.suit);
  yield { ev: 'judge', side, who, reason, card, ok, good };
  return ok;
}

export function* play(M) {
  let side = M.side, by = null;
  yield { ev: 'kickoff', side };
  while (M.winner === null) {
    const r = yield* attack(M, side, by);
    if (M.winner !== null) break;
    side = 1 - side; by = r.by ?? null;
    if (!by) { lineUp(M); if (r.goal) by = M.teams[side].men.find((m) => m.pos === 'MF'); }
  }
  yield { ev: 'over', winner: M.winner };
}

// One attack: up to three turns, each by another man, beginning with whoever has won the ball. Returns { by } = who has it now;
// without him the keeper has it (or it was a goal) and both sides line up again.
function* attack(M, side, first) {
  const T = M.teams[side], fresh = !first;
  M.side = side; M.turn = 0; M.acted = new Set(); M.beaten = new Set();
  M.car = first ?? T.men.find((m) => m.pos === (M.count ? 'DF' : 'MF')) ?? T.men[1];
  M.z = zoneFor(side, M.car.at);
  yield { ev: 'attack', side, car: M.car, z: M.z, fresh };
  for (;;) {
    M.turn++; M.count++; M.acted.add(M.car);
    Object.assign(M, { used: false, shot: false, coach: false, beaten: new Set(), dueled: new Set() });
    yield { ev: 'turn', side, car: M.car, turn: M.turn };
    // start
    yield { ev: 'phase', phase: 'start' };
    const peek = sum(M.car, 'peek');
    if (peek) {
      const id = idOf(M.car, 'peek'); yield { ev: 'skill', who: M.car, skill: id };
      const top = Array.from({ length: peek }, () => take(M, T)).filter(Boolean);
      if (top.length) {
        const c = (yield { ask: 'take', side, cards: top, who: M.car, skill: id }) ?? top[0];
        T.hand.push(c); T.draw.push(...top.filter((q) => q !== c).reverse());
        yield { ev: 'draw', side, cards: [c], why: id };
      }
    }
    // judgement
    yield { ev: 'phase', phase: 'judge' };
    for (const m of T.men.filter((q) => !out(M, q))) for (const [id, j] of judges(m, 'turn')) if (yield* judge(M, side, m, id, j.good)) yield* draw(M, side, j.draw, id);
    // draw
    yield { ev: 'phase', phase: 'draw' };
    yield* draw(M, side, N.draw + (T.hp <= 2 ? rule(T, 'lowDraw') ?? 0 : 0), 'turn');
    if (M.turn === 1) yield* draw(M, 1 - side, N.guard + M.teams[1 - side].men.reduce((a, m) => a + sum(m, 'guardDraw'), 0), 'guard');
    // play
    yield { ev: 'phase', phase: 'play' };
    for (;;) {
      const list = uses(M), u = yield { ask: 'play', side, uses: list };
      if (!u) break;
      const r = yield* use(M, u);
      if (M.winner !== null) return {};
      if (r) { yield* trim(M, side, true); return r; }
    }
    // end: the ball goes to a teammate
    yield { ev: 'phase', phase: 'end' };
    yield* trim(M, side, M.turn >= N.turns || !nextMen(M).length);
    const men = nextMen(M);
    if (M.turn >= N.turns || !men.length) return yield* lose(M, 'time', guards(M)[0] ?? null, false);
    const foes = guards(M), D = M.teams[1 - side], cuts = D.hand.filter((c) => c.type === 'intercept');
    const to = men.length === 1 ? men[0] : yield { ask: 'next', side, men };
    if (!M.used && foes.length && cuts.length) {
      const c = yield { ask: 'steal', side: 1 - side, cards: cuts, by: foes[0], to };
      if (c) { const F = fxOf(c, foes), by = F.by ?? foes[0]; drop(D, c); yield { ev: 'answer', side: 1 - side, use: { card: c, as: 'intercept' }, who: by, steal: true }; yield* bonus(M, 1 - side, c, F); return yield* lose(M, 'steal', by); }
    }
    const from = M.car; M.car = to; M.z = zoneFor(side, to.at);
    yield { ev: 'pass', side, to, z: M.z };
    if (trait(from, 'passDraw')) { yield { ev: 'skill', who: from, skill: idOf(from, 'passDraw') }; yield* draw(M, side, sum(from, 'passDraw'), 'skill'); }
  }
}

// A card is played. Returns nothing (the turn goes on) or { by } = the attack is over.
function* use(M, u) {
  const { side } = M, T = M.teams[side], D = M.teams[1 - side], { card, as } = u, F = fxOf(card, [M.car]);
  drop(T, card); M.used = true;
  yield { ev: 'use', side, who: M.car, use: u, z: M.z };
  if (as !== 'restrict') yield* bonus(M, side, card, F);
  if (as === 'coach') { M.coach = true; return null; }
  if (as === 'fast') { yield* draw(M, side, 2, 'fast'); return null; }
  if (as === 'restrict') {
    const c = yield { ask: 'pick', side, n: D.hand.length }, lost = D.hand[Math.max(0, Math.min(D.hand.length - 1, c ?? 0))];
    drop(D, lost); yield { ev: 'discard', side: 1 - side, cards: [lost], why: 'restrict' };
    yield* bonus(M, side, card, F);
    return null;
  }
  if (as === 'shoot') return yield* shoot(M, u, F);
  // Dribble and 1-2: the men of this area may stop it
  const foes = guards(M), list = answers(M, as, foes, false, sureOf(M, u)), a = list.length ? yield { ask: 'answer', side: 1 - side, uses: list, against: u, need: 1 } : null;
  if (a?.skill) {
    const won = yield* duel(M, a.who);
    if (won) return yield* lose(M, 'duel', a.who);
  } else if (a) {
    const A = fxOf(a.card, foes), by = A.by ?? foes[0];
    drop(D, a.card); yield { ev: 'answer', side: 1 - side, use: a, who: by, stops: true };
    yield* bonus(M, 1 - side, a.card, A);
    // a Tackle can be a foul: judgement of the man who made it
    if (a.as === 'tackle' && !A.clean && (yield* judge(M, 1 - side, by, 'foul', M.z === 3 ? ['red', 'yellow'] : ['red']))) {
      if (M.z === 3) return yield* penalty(M);
      moveTo(M, M.z + 1); yield { ev: 'forward', side, z: M.z, why: 'freekick' };
      yield* stun(M, [by], 1 - side);
      return null;
    }
    return yield* lose(M, a.as === 'tackle' ? 'tackle' : 'cut', by); // cancelled: the ball is his
  }
  const past = function* () { if (foes.length && trait(M.car, 'beatDraw')) { yield { ev: 'skill', who: M.car, skill: idOf(M.car, 'beatDraw') }; yield* draw(M, side, sum(M.car, 'beatDraw'), 'skill'); } };
  if (M.z === 3) { const m = guards(M)[0]; if (m) { M.beaten.add(m); yield { ev: 'beaten', side, who: m, as }; yield* stun(M, [m], 1 - side); yield* past(); } return null; }
  moveTo(M, Math.min(3, M.z + (trait(M.car, 'two') === as || F.two ? 2 : 1)));
  yield { ev: 'forward', side, z: M.z, why: as };
  yield* stun(M, foes, 1 - side);
  yield* past();
  return null;
}

// Both show a card at once, the higher number wins; level = the man on the ball keeps it.
function* duel(M, by) {
  const { side } = M; M.dueled.add(by);
  yield { ev: 'skill', who: by, skill: 'duel' };
  const d = yield { ask: 'duel', side: 1 - side, who: by }, a = yield { ask: 'duel', side, who: M.car, against: by };
  drop(M.teams[1 - side], d); drop(M.teams[side], a);
  const won = d.n > a.n;
  yield { ev: 'duel', side, by, mine: a, theirs: d, won };
  return won;
}

function* shoot(M, u, F) {
  const { side } = M, D = M.teams[1 - side], car = M.car, c = u.card, silent = !!trait(car, 'silent') || !!F.silent, K = keeper(D);
  const hard = c.n >= (trait(car, 'dmg')?.from ?? 99) ? 1 : 0, dmg = 1 + (M.coach ? 1 : 0) + (F.dmg ?? 0) + hard;
  let foes = guards(M), need = 1 + sum(car, 'need') + (F.need ?? 0), last = foes[0];
  M.shot = true; M.coach = false;
  for (const id of [trait(car, 'silent') && idOf(car, 'silent'), sum(car, 'need') && idOf(car, 'need'), hard && idOf(car, 'dmg')]) if (id) yield { ev: 'skill', who: car, skill: id };
  // everybody in this area has a go: first the skills that work by themselves, then the cards
  if (!silent) for (const m of foes) {
    const id = holder(m, c);
    if (id) { yield { ev: 'skill', who: m, skill: id }; return yield* stopped(M, m); }
    for (const [j, q] of judges(m, 'shot')) if (need > 0 && (yield* judge(M, 1 - side, m, j, q.good))) { need--; last = m; }
  }
  while (need > 0) {
    const list = answers(M, 'shoot', foes, silent), a = list.length ? yield { ask: 'answer', side: 1 - side, uses: list, against: u, need, dmg } : null;
    if (!a) break;
    if (a.skill) { if (yield* duel(M, a.who)) return yield* lose(M, 'duel', a.who); yield* stun(M, [a.who], 1 - side); foes = guards(M); continue; }
    const A = fxOf(a.card, hands(M, foes)); last = A.by ?? foes[0] ?? K; need = Math.max(0, need - (A.worth ?? 1));
    drop(D, a.card);
    yield { ev: 'answer', side: 1 - side, use: a, who: last, stops: need === 0, need };
    yield* bonus(M, 1 - side, a.card, A);
  }
  if (need <= 0) return yield* stopped(M, last);
  // it beats everybody: the skills for this moment, the keeper last
  if (!silent) for (const m of [...foes, K]) {
    const id = m === K ? holder(m, c) : null;
    if (id) { yield { ev: 'skill', who: m, skill: id }; return yield* lose(M, 'save', m); }
    if (m === K) { for (const [j, q] of judges(m, 'shot')) if (need > 0 && (yield* judge(M, 1 - side, m, j, q.good))) need--; if (need <= 0) return yield* lose(M, 'save', m); }
    for (const [j, q] of judges(m, 'last')) if (yield* judge(M, 1 - side, m, j, q.good)) return yield* lose(M, m === K ? 'save' : 'block', m);
  }
  yield* goal(M, dmg, 'shoot');
  return { goal: true };
}
// Somebody has blocked it. The ball may still come back to the man who shot.
function* stopped(M, by) {
  for (const [id, j] of judges(M.car, 'miss')) if (yield* judge(M, M.side, M.car, id, j.good)) { M.shot = false; return null; }
  return yield* lose(M, by.pos === 'GK' ? 'save' : 'block', by);
}
function* goal(M, dmg, how) {
  const D = M.teams[1 - M.side];
  D.hp = Math.max(0, D.hp - dmg); M.goals++;
  yield { ev: 'goal', side: M.side, who: M.car, dmg, hp: D.hp, how };
  if (!D.hp) { M.winner = M.side; return; }
  for (const m of D.men) if (trait(m, 'hurtDraw')) { yield { ev: 'skill', who: m, skill: idOf(m, 'hurtDraw') }; yield* draw(M, D.side, sum(m, 'hurtDraw'), 'skill'); }
}
function* penalty(M) {
  const { side } = M, D = M.teams[1 - side], K = keeper(D);
  yield { ev: 'penalty', side, who: M.car, keeper: K };
  const at = yield { ask: 'corner', side, role: 'shoot', out: null };
  let out = null;
  if (trait(K, 'corner')) { const wrong = [0, 1, 2].filter((c) => c !== at); out = wrong[M.rng.int(2)]; yield { ev: 'skill', who: K, skill: idOf(K, 'corner') }; }
  const dive = yield { ask: 'corner', side: 1 - side, role: 'keep', out };
  yield { ev: 'kick', side, at, dive, saved: at === dive };
  if (at === dive) return yield* lose(M, 'save', K);
  yield* goal(M, 1, 'penalty');
  return { goal: true };
}
