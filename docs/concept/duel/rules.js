// DEMO, "generals" version: the rules of a match. Pure. `play(M)` is a generator: it hands out what happens ({ ev, ... }) for the screen
// and questions ({ ask, side, ... }) for whoever leads that side; the answer goes back in with next(answer).
//   play     one of `uses` ({ card, as }) or null = end the turn        discard  a list of cards      next  one of `men` (who goes on)
//   (a cancelled Dribble, 1-2 or pass gives the ball to the man who stopped it)
//   answer   one of `uses` ({ card, as } | { skill: 'duel' }) or null   steal    a card or null       take  one of `cards`
//   duel     a card of your hand (the higher number wins)               corner   0..2 (shooter, keeper)
import { makeRng } from '../../../src/rng.js';
import { COUNTER, makeDeck, AREA_POS, RARES, OWN } from './cards.js';

export const N = { start: 4, draw: 2, guard: 1, guardEvery: false, turns: 3, hand: 8, full: 10 }; // cards at kick-off (one more for the side that waits), per turn, for the side without the ball at every attack; turns of an attack; most cards you may keep at the end of a turn, and hold at any time (no drawing in circles)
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
    teams: [home, away].map((t, side) => ({ side, name: t.name, hp: t.hp, max: t.hp, rule: t.rule ?? null, formation: t.formation, hand: [], disc: [], draw: rng.shuffle(t.deck ? t.deck.map((c, i) => ({ ...c, id: `${side}${i}`, side })) : makeDeck(side)), men: t.men.map((m, i) => ({ ...m, side, i, at: homeOf(m.pos, side) })) })), resets: 0 };
  for (const T of M.teams) for (let i = 0; i < N.start; i++) T.hand.push(take(M, T));
  M.side = rng.next() < 0.5 ? 0 : 1;
  M.teams[1 - M.side].hand.push(take(M, M.teams[1 - M.side])); // going second is worth a card
  return M;
}
export function take(M, T) { if (!T.draw.length) { T.draw = M.rng.shuffle(T.disc); T.disc = []; } return T.draw.pop() ?? null; }
// Where a man stands: 1 your end, 2 the middle, 3 their end (the same count for both sides), 0 a keeper. He stays where the last play has
// left him; only a goal and a ball in the keeper's hands send everybody back into the formation.
const homeOf = (pos, side) => (pos === 'GK' ? 0 : side === 0 ? AREA_POS.indexOf(pos) + 1 : 3 - AREA_POS.indexOf(pos));
export const zoneFor = (side, at) => (side === 0 ? at : 4 - at); // an area seen by the side that attacks: 1 centre .. 3 near goal
function lineUp(M) { M.resets++; for (const T of M.teams) for (const m of T.men) m.at = homeOf(m.pos, T.side); }
export const keeper = (T) => T.men[0];
export const has = (m, s) => m.skill === s;

// Who stands in the way: everybody of the other side who is in the area of the ball and has not been beaten this turn.
export const guards = (M) => M.teams[1 - M.side].men.filter((m) => m.at && zoneFor(M.side, m.at) === M.z && !M.beaten.has(m));
// Who may take over, where he stands: this area or the next one, and only once in an attack. The ball goes to him, not he to the ball.
export const nextMen = (M) => M.teams[M.side].men.filter((m) => m.at && !M.acted.has(m) && Math.abs(zoneFor(M.side, m.at) - M.z) <= 1);
const moveTo = (M, z) => { M.z = z; M.car.at = zoneFor(M.side, z); };

// What the man on the ball can do with his cards now.
export function uses(M) {
  const T = M.teams[M.side], foes = guards(M), out = [], add = (card, as) => out.push({ card, as });
  for (const c of T.hand) {
    const can = { shoot: M.z === 3 && !M.shot, dribble: M.z < 3 || foes.length > 0, onetwo: M.z < 3 || foes.length > 0, coach: !M.coach && !M.shot, fast: true, restrict: M.teams[1 - M.side].hand.length > 0 };
    if (can[c.type]) add(c, c.type);
    if (has(M.car, 'finisher') && (c.suit === 'red' || c.suit === 'yellow') && c.type !== 'shoot' && can.shoot) add(c, 'shoot');
  }
  return out;
}
// ... and what the other side can answer with.
export function answers(M, as, foes, silent, sure = false) {
  const T = M.teams[1 - M.side], out = [], want = COUNTER[as];
  if (sure) return out;
  if (as === 'shoot') for (const c of T.hand) if (c.sig && !foes.length && fxOf(c, [keeper(T)]).alone) out.push({ card: c, as: want });
  if (!foes.length) return out;
  if (as === 'dribble') for (const c of T.hand) if (fxOf(c, foes).wide) out.push({ card: c, as: 'intercept' });
  const loose = as === 'shoot' && !silent && foes.some((m) => has(m, 'allround'));
  for (const c of T.hand) if (c.type === want || (loose && c.type === 'tackle')) out.push({ card: c, as: want });
  const d = as !== 'onetwo' && !silent && T.hand.length && M.teams[M.side].hand.length ? foes.find((m) => has(m, 'duel') && !M.dueled.has(m)) : null;
  if (d) out.push({ skill: 'duel', who: d });
  return out;
}

const drop = (T, c) => { T.hand.splice(T.hand.indexOf(c), 1); T.disc.push(c); };
function* draw(M, side, n, why) {
  const T = M.teams[side], got = [];
  for (let i = 0; i < n && T.hand.length < N.full; i++) { const c = take(M, T); if (c) { T.hand.push(c); got.push(c); } }
  if (got.length) yield { ev: 'draw', side, cards: got, why };
}
// The extras of a card that has been played by `side`: cards drawn, cards the others lose
function* bonus(M, side, card, F) {
  if (F.by) yield { ev: 'bonus', side, who: F.by, card };
  if (F.lose) { const O = M.teams[1 - side], L = []; for (let i = 0; i < F.lose && O.hand.length; i++) { const c = O.hand[M.rng.int(O.hand.length)]; drop(O, c); L.push(c); } if (L.length) yield { ev: 'discard', side: 1 - side, cards: L, why: 'card' }; }
  if (F.draw) yield* draw(M, side, F.draw, 'card');
}
// Judgement: the top card of your own deck is turned over.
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
    if (has(M.car, 'conductor')) {
      yield { ev: 'skill', who: M.car };
      const three = [take(M, T), take(M, T), take(M, T)].filter(Boolean);
      if (three.length) {
        const c = (yield { ask: 'take', side, cards: three, who: M.car }) ?? three[0];
        T.hand.push(c); T.draw.push(...three.filter((q) => q !== c).reverse());
        yield { ev: 'draw', side, cards: [c], why: 'conductor' };
      }
    }
    // judgement
    yield { ev: 'phase', phase: 'judge' };
    for (const m of T.men.filter((q) => has(q, 'engine'))) if (yield* judge(M, side, m, 'engine', ['green', 'purple'])) yield* draw(M, side, 1, 'engine');
    // draw
    yield { ev: 'phase', phase: 'draw' };
    yield* draw(M, side, N.draw + (T.rule === 'angry' && T.hp <= 2 ? 1 : 0), 'turn');
    if (M.turn === 1 || N.guardEvery) yield* draw(M, 1 - side, N.guard, 'guard');
    // play
    yield { ev: 'phase', phase: 'play' };
    for (;;) {
      const list = uses(M), u = yield { ask: 'play', side, uses: list };
      if (!u) break;
      const r = yield* use(M, u);
      if (M.winner !== null) return {};
      if (r) return r;
    }
    // end: the ball goes to a teammate
    yield { ev: 'phase', phase: 'end' };
    const over = T.hand.length - N.hand;
    if (over > 0) { const list = yield { ask: 'discard', side, n: over }; for (const c of list) drop(T, c); yield { ev: 'discard', side, cards: list }; }
    const men = nextMen(M);
    if (M.turn >= N.turns || !men.length) { const by = guards(M)[0] ?? null; yield { ev: 'lost', side, why: 'time', by }; return { by }; }
    const foes = guards(M), D = M.teams[1 - side], cuts = D.hand.filter((c) => c.type === 'intercept');
    const to = men.length === 1 ? men[0] : yield { ask: 'next', side, men };
    if (!M.used && foes.length && cuts.length) {
      const c = yield { ask: 'steal', side: 1 - side, cards: cuts, by: foes[0], to };
      if (c) { const F = fxOf(c, foes), by = F.by ?? foes[0]; drop(D, c); yield { ev: 'answer', side: 1 - side, use: { card: c, as: 'intercept' }, who: by, steal: true }; yield* bonus(M, 1 - side, c, F); yield { ev: 'lost', side, why: 'steal', by }; return { by }; }
    }
    M.car = to; M.z = zoneFor(side, to.at);
    yield { ev: 'pass', side, to, z: M.z };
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
  const foes = guards(M), list = answers(M, as, foes, false, F.sure), a = list.length ? yield { ask: 'answer', side: 1 - side, uses: list, against: u, need: 1 } : null;
  if (a?.skill) {
    const won = yield* duel(M, a.who);
    if (won) { yield { ev: 'lost', side, why: 'duel', by: a.who }; return { by: a.who }; }
  } else if (a) {
    const A = fxOf(a.card, foes), by = A.by ?? foes[0];
    drop(D, a.card); yield { ev: 'answer', side: 1 - side, use: a, who: by, stops: true };
    yield* bonus(M, 1 - side, a.card, A);
    // a Tackle can be a foul: judgement of the man who made it
    if (a.as === 'tackle' && !A.clean && (yield* judge(M, 1 - side, by, 'foul', M.z === 3 ? ['red', 'yellow'] : ['red']))) {
      if (M.z === 3) return yield* penalty(M);
      moveTo(M, M.z + 1); yield { ev: 'forward', side, z: M.z, why: 'freekick' };
      return null;
    }
    yield { ev: 'lost', side, why: a.as === 'tackle' ? 'tackle' : 'cut', by }; // cancelled: the ball is his
    return { by };
  }
  if (M.z === 3) { const m = guards(M)[0]; if (m) { M.beaten.add(m); yield { ev: 'beaten', side, who: m, as }; } return null; }
  moveTo(M, Math.min(3, M.z + (as === 'onetwo' && (has(M.car, 'lob') || F.two) ? 2 : 1)));
  yield { ev: 'forward', side, z: M.z, why: as };
  return null;
}

// Both show a card at once, the higher number wins; level = the man on the ball keeps it.
function* duel(M, by) {
  const { side } = M; M.dueled.add(by);
  yield { ev: 'skill', who: by };
  const d = yield { ask: 'duel', side: 1 - side, who: by }, a = yield { ask: 'duel', side, who: M.car, against: by };
  drop(M.teams[1 - side], d); drop(M.teams[side], a);
  const won = d.n > a.n;
  yield { ev: 'duel', side, by, mine: a, theirs: d, won };
  return won;
}

function* shoot(M, u, F) {
  const { side } = M, D = M.teams[1 - side], foes = guards(M), silent = has(M.car, 'silence') || !!F.silent, K = keeper(D), dmg = 1 + (M.coach ? 1 : 0) + (F.dmg ?? 0);
  let need = (has(M.car, 'cannon') ? 2 : 1) + (F.need ?? 0), last = foes[0];
  M.shot = true; M.coach = false;
  if (has(M.car, 'silence') || has(M.car, 'cannon')) yield { ev: 'skill', who: M.car };
  // everybody in this area has a go: first the skills that work by themselves, then the cards
  if (!silent) for (const m of foes) if (need > 0 && has(m, 'wall') && (yield* judge(M, 1 - side, m, 'wall', N.wall ?? ['green']))) need--;
  while (need > 0) {
    const list = answers(M, 'shoot', foes, silent), a = list.length ? yield { ask: 'answer', side: 1 - side, uses: list, against: u, need, dmg } : null;
    if (!a) break;
    if (a.skill) { if (yield* duel(M, a.who)) { yield { ev: 'lost', side, why: 'duel', by: a.who }; return { by: a.who }; } continue; }
    const A = fxOf(a.card, hands(M, foes)); last = A.by ?? foes[0]; need = Math.max(0, need - (A.worth ?? 1));
    drop(D, a.card);
    yield { ev: 'answer', side: 1 - side, use: a, who: last, stops: need === 0, need };
    yield* bonus(M, 1 - side, a.card, A);
  }
  if (need <= 0) { yield { ev: 'lost', side, why: last === K ? 'save' : 'block', by: last }; return last === K ? {} : { by: last }; }
  // the keeper
  if (!silent) {
    const held = has(K, 'gloves') ? u.card.suit === 'yellow' : has(K, 'reader') ? u.card.n <= 4 : false;
    if (held) { yield { ev: 'skill', who: K }; yield { ev: 'lost', side, why: 'save', by: K }; return {}; }
    if (has(K, 'reflex') && (yield* judge(M, 1 - side, K, 'reflex', ['green']))) { yield { ev: 'lost', side, why: 'save', by: K }; return {}; }
  }
  yield* goal(M, dmg, 'shoot');
  return { goal: true };
}
function* goal(M, dmg, how) {
  const D = M.teams[1 - M.side];
  D.hp = Math.max(0, D.hp - dmg); M.goals++;
  yield { ev: 'goal', side: M.side, who: M.car, dmg, hp: D.hp, how };
  if (!D.hp) M.winner = M.side;
}
function* penalty(M) {
  const { side } = M, D = M.teams[1 - side], K = keeper(D);
  yield { ev: 'penalty', side, who: M.car, keeper: K };
  const at = yield { ask: 'corner', side, role: 'shoot', out: null };
  let out = null;
  if (has(K, 'reader')) { const wrong = [0, 1, 2].filter((c) => c !== at); out = wrong[M.rng.int(2)]; yield { ev: 'skill', who: K }; }
  const dive = yield { ask: 'corner', side: 1 - side, role: 'keep', out };
  yield { ev: 'kick', side, at, dive, saved: at === dive };
  if (at === dive) { yield { ev: 'lost', side, why: 'save', by: K }; return {}; }
  yield* goal(M, 1, 'penalty');
  return { goal: true };
}
