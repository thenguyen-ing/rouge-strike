// Card mode: the rules of a match. Pure. `play(M)` is a generator: it hands out what happens ({ ev, ... }) for the screen
// and questions ({ ask, side, ... }) for whoever leads that side; the answer goes back in with next(answer).
//   play     one of `uses` ({ card, as }) or null = end the turn        discard  a list of cards      next  one of `men` (who goes on)
//   (a cancelled Dribble, 1-2 or pass gives the ball to the man who stopped it)
//   answer   one of `uses` ({ card, as } | { skill: 'duel' }) or null   steal    a card or null       take  one of `cards`
//   duel     a card of your hand (the higher number wins)               corner   0..2 (shooter, keeper)
//   target   one of `men` or null    look     place of the card (0..n-1)   show     `n` of `cards`, a list    give   one of `cards` or null
// Cards and men: hand.js. Skills he uses himself ({ skill, act, who } among `uses`): acts.js. Any event may carry `skills` = [[man, skill]] that had a hand in it.
import { makeRng } from '../../rng.js';
import { COUNTER, AREA_POS, RARES, OWN } from '../../data/cardmode.js';
import { trait, idOf, sum, rule, judges, turnsInto, turner, holder, unstoppable, skillsOf } from './skills.js';
import { N, take, keeper, out, stun, drop, draw, rob, show } from './hand.js';
import { actsOf, act, swap } from './acts.js';
export { N, take, keeper, out };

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
  const M = { rng, side: 0, z: 1, car: null, turn: 0, used: false, shot: false, coach: false, clear: false, done: new Set(), beaten: new Set(), dueled: new Set(), acted: new Set(), winner: null, count: 0, goals: 0,
    teams: [home, away].map((t, side) => ({ side, name: t.name, hp: t.hp, max: t.hp, rule: t.rule ?? null, extra: t.extra ?? 0, cap: t.cap ?? 99, formation: t.formation, hand: [], open: new Set(), disc: [], draw: rng.shuffle(t.deck.map((c, i) => ({ ...c, id: `${side}${i}`, side }))), men: t.men.map((m, i) => ({ ...m, side, i, skills: [...skillsOf(m)], stun: 0, tired: false, at: homeOf(m.pos, side) })) })), resets: 0 };
  for (const T of M.teams) for (let i = 0; i < N.start + T.extra; i++) T.hand.push(take(M, T));
  M.side = rng.next() < 0.5 ? 0 : 1;
  M.teams[1 - M.side].hand.push(take(M, M.teams[1 - M.side])); // going second is worth a card
  return M;
}
// Where a man stands: 1 your end, 2 the middle, 3 their end (the same count for both sides), 0 a keeper. He stays where the last play has
// left him; only a goal and a ball in the keeper's hands send everybody back into the formation.
const homeOf = (pos, side) => (pos === 'GK' ? 0 : side === 0 ? AREA_POS.indexOf(pos) + 1 : 3 - AREA_POS.indexOf(pos));
export const zoneFor = (side, at) => (side === 0 ? at : 4 - at); // an area seen by the side that attacks: 1 centre .. 3 near goal
function lineUp(M) { M.resets++; for (const T of M.teams) for (const m of T.men) { m.at = homeOf(m.pos, T.side); m.stun = 0; } }
// Cards a side keeps when its turn is over: as many as its goal has HP (his choice, like Tam Quoc Sat), a rival at most `cap`, plus what skills add
export const limitOf = (M, T) => Math.max(N.floor, Math.min(T.cap, T.hp) + T.men.reduce((a, m) => a + sum(m, 'keep'), 0) + (rule(M.teams[1 - T.side], 'foeKeep') ?? 0));
function* trim(M, side, lost) {
  const T = M.teams[side], over = T.hand.length - limitOf(M, T);
  if (over > 0) { const list = yield { ask: 'discard', side, n: over, lost }; for (const c of list) drop(T, c); yield { ev: 'discard', side, cards: list }; }
}

// Who stands in the way: everybody of the other side who is in the area of the ball and has not been beaten this turn.
export const guards = (M) => M.teams[1 - M.side].men.filter((m) => m.at && zoneFor(M.side, m.at) === M.z && !M.beaten.has(m) && !out(M, m));
// Who may take over, where he stands: this area or the next one, and only once in an attack. The ball goes to him, not he to the ball.
export const nextMen = (M) => M.teams[M.side].men.filter((m) => m.at && m !== M.car && (!M.acted.has(m) || trait(m, 'again')) && m.stun <= M.count && Math.abs(zoneFor(M.side, m.at) - M.z) <= 1);
const moveTo = (M, z) => { M.z = z; M.car.at = zoneFor(M.side, z); };

// Men an Exhausted can be put on: it waits there until he has the ball, one at a time
const fresh = (M) => M.teams[1 - M.side].men.filter((m) => m.at && !m.tired);

// What the man on the ball can do with his cards now.
export function uses(M) {
  const T = M.teams[M.side], foes = guards(M), out = [], add = (card, as) => out.push({ card, as });
  const can = { shoot: M.z === 3 && !M.shot, dribble: M.z < 3 || foes.length > 0, onetwo: M.z < 3 || foes.length > 0, coach: !M.coach && !M.shot, fast: true, restrict: M.teams[1 - M.side].hand.length > 0,
    foresee: M.teams[1 - M.side].hand.some((c) => !M.teams[1 - M.side].open.has(c)), exhaust: fresh(M).length > 0 };
  for (const c of T.hand) for (const as of Object.keys(can)) if (can[as] && (c.type === as || turnsInto([M.car], c, as))) add(c, as);
  return [...out, ...actsOf(M)];
}
const helper = (M, T) => T.men.find((m) => trait(m, 'alone') && !out(M, m));
// ... and what the other side can answer with. Against a Shoot the keeper is in the way too.
export function answers(M, as, foes, silent, sure = false) {
  const T = M.teams[1 - M.side], out = [], want = COUNTER[as];
  if (sure) return out;
  const K = keeper(T), shot = as === 'shoot', men = silent ? [] : shot ? [...foes, K] : foes;
  for (const c of T.hand) {
    if ((c.type === want && foes.length) || turnsInto(men, c, want) || (shot && c.sig && !foes.length && fxOf(c, [K]).alone)) out.push({ card: c, as: want });
    if (as === 'dribble' && foes.length && fxOf(c, foes).wide) out.push({ card: c, as: 'intercept' });
  }
  // with nobody in the way a Block only works thanks to a skill (`helper`)
  if (shot && !foes.length && !silent && helper(M, T)) for (const c of T.hand) if (c.type === want && !out.some((u) => u.card === c)) out.push({ card: c, as: want });
  const d = as !== 'onetwo' && T.hand.length && M.teams[M.side].hand.length ? men.find((m) => trait(m, 'duel') && !M.dueled.has(m)) : null;
  if (d) out.push({ skill: 'duel', who: d });
  return out;
}
export const sureOf = (M, u) => !!fxOf(u.card, [M.car]).sure || unstoppable(M.car, u.card, u.as);

// The extras of a card that has been played by `side`: cards drawn, cards the others lose
function* bonus(M, side, card, F) {
  if (F.by) yield { ev: 'bonus', side, who: F.by, card };
  if (F.lose) yield* rob(M, 1 - side, F.lose, 'card');
  if (F.draw) yield* draw(M, side, F.draw, 'card');
}
// He looks at the top `n` cards of his deck and takes one, the others stay on top.
function* peekAt(M, side, who, id, n) {
  const T = M.teams[side]; if (T.hand.length >= N.full) return;
  yield { ev: 'skill', who, skill: id };
  const top = Array.from({ length: n }, () => take(M, T)).filter(Boolean);
  if (!top.length) return;
  const c = (yield { ask: 'take', side, cards: top, who, skill: id }) ?? top[0];
  T.hand.push(c); T.draw.push(...top.filter((q) => q !== c).reverse());
  yield { ev: 'draw', side, cards: [c], why: id };
}
// Keys that are a number of cards: he draws them (gain), or the others lose them (strip)
function* gain(M, m, key) { if (trait(m, key)) { yield { ev: 'skill', who: m, skill: idOf(m, key) }; yield* draw(M, m.side, sum(m, key), 'skill'); } }
function* strip(M, m, key) { if (trait(m, key) && M.teams[1 - m.side].hand.length) { yield { ev: 'skill', who: m, skill: idOf(m, key) }; yield* rob(M, 1 - m.side, sum(m, key), 'skill'); } }
// The ball is gone. `by` has it now (null: nobody, the keeper kicks off); who lost it to him in a challenge is stunned.
function* lose(M, why, by, challenge = true) {
  const side = M.side, gk = by?.pos === 'GK';
  yield { ev: 'lost', side, why, by };
  if (challenge && !gk) yield* stun(M, [M.car], side);
  if (challenge && by) {
    yield* gain(M, by, 'winDraw');
    if (trait(by, 'swap')) yield* swap(M, by, side, idOf(by, 'swap'));
    yield* strip(M, by, 'rob');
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
    Object.assign(M, { used: false, shot: false, coach: false, clear: false, done: new Set(), beaten: new Set(), dueled: new Set() });
    yield { ev: 'turn', side, car: M.car, turn: M.turn };
    // start
    yield { ev: 'phase', phase: 'start' };
    const peek = sum(M.car, 'peek');
    if (peek) yield* peekAt(M, side, M.car, idOf(M.car, 'peek'), peek);
    const shut = M.teams[1 - side].hand.filter((c) => !M.teams[1 - side].open.has(c));
    if (trait(M.car, 'reveal') && shut.length) { const id = idOf(M.car, 'reveal'); yield { ev: 'skill', who: M.car, skill: id }; yield* show(M, 1 - side, shut, sum(M.car, 'reveal'), M.car, id); }
    // judgement
    yield { ev: 'phase', phase: 'judge' };
    let rest = false;
    if (M.car.tired) { M.car.tired = false; rest = !(yield* judge(M, side, M.car, 'tired', ['yellow'])); }
    for (const m of T.men.filter((q) => !out(M, q))) for (const [id, j] of judges(m, 'turn')) if (yield* judge(M, side, m, id, j.good)) yield* draw(M, side, j.draw, id);
    // draw
    yield { ev: 'phase', phase: 'draw' };
    const late = T.hp <= 2 ? T.men.filter((m) => trait(m, 'lateDraw')) : [];
    if (!rest) yield* draw(M, side, N.draw + (T.hp <= 2 ? rule(T, 'lowDraw') ?? 0 : 0) + late.reduce((a, m) => a + sum(m, 'lateDraw'), 0), 'turn', late.map((m) => [m, idOf(m, 'lateDraw')]));
    if (M.turn === 1) {
      const O = M.teams[1 - side].men, L = O.filter((m) => trait(m, 'guardDraw')), eye = O.find((m) => trait(m, 'guardPeek'));
      if (eye) yield* peekAt(M, 1 - side, eye, idOf(eye, 'guardPeek'), trait(eye, 'guardPeek')); // instead of the blind one
      yield* draw(M, 1 - side, (eye ? 0 : N.guard) + L.reduce((a, m) => a + sum(m, 'guardDraw'), 0), 'guard', L.map((m) => [m, idOf(m, 'guardDraw')]));
    }
    // play
    yield { ev: 'phase', phase: 'play' };
    for (;;) {
      const list = uses(M), u = yield { ask: 'play', side, uses: list };
      if (!u) break;
      if (u.act) { if ((yield* act(M, u)) === 'over') break; continue; }
      const r = yield* use(M, u);
      if (M.winner !== null) return {};
      if (r) { yield* trim(M, side, true); return r; }
    }
    // end: the ball goes to a teammate
    yield { ev: 'phase', phase: 'end', skills: T.hand.length > limitOf(M, T) - T.men.reduce((a, m) => a + sum(m, 'keep'), 0) ? T.men.filter((m) => trait(m, 'keep')).map((m) => [m, idOf(m, 'keep')]) : [] };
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
    yield { ev: 'pass', side, to, z: M.z, skills: M.acted.has(to) ? [[to, idOf(to, 'again')]] : [] };
    yield* gain(M, from, 'passDraw');
    if (!M.used) yield* gain(M, from, 'calmDraw');
  }
}

// A card is played. Returns nothing (the turn goes on) or { by } = the attack is over.
function* use(M, u) {
  const { side } = M, T = M.teams[side], D = M.teams[1 - side], { card, as } = u, F = fxOf(card, [M.car]), first = !M.used;
  drop(T, card); M.used = true;
  const skills = card.type !== as ? [turner([M.car], card, as)] : as !== 'shoot' && guards(M).length && unstoppable(M.car, card, as) ? [[M.car, idOf(M.car, 'sure')]] : [];
  yield { ev: 'use', side, who: M.car, use: u, z: M.z, skills };
  if (as !== 'restrict') yield* bonus(M, side, card, F);
  if (as === 'coach') { M.coach = true; return null; }
  if (as === 'fast') { yield* draw(M, side, 2, 'fast'); return null; }
  if (as === 'restrict') {
    const c = yield { ask: 'pick', side, n: D.hand.length }, lost = D.hand[Math.max(0, Math.min(D.hand.length - 1, c ?? 0))];
    drop(D, lost); yield { ev: 'discard', side: 1 - side, cards: [lost], why: 'restrict' };
    yield* bonus(M, side, card, F);
    return null;
  }
  if (as === 'foresee') {
    const c = F.all ? null : yield { ask: 'look', side, n: D.hand.length }, seen = F.all ? D.hand.slice() : [D.hand[Math.max(0, Math.min(D.hand.length - 1, c ?? 0))]];
    for (const q of seen) D.open.add(q);
    yield { ev: 'show', side: 1 - side, cards: seen, who: M.car };
    yield* draw(M, side, 1, 'foresee');
    return null;
  }
  if (as === 'exhaust') {
    const men = fresh(M), m = men.length > 1 ? (yield { ask: 'target', side, men, why: 'exhaust' }) ?? men[0] : men[0];
    m.tired = true; yield { ev: 'tired', side, who: m };
    return null;
  }
  if (as === 'shoot') return yield* shoot(M, u, F, first);
  // Dribble and 1-2: the men of this area may stop it
  const foes = guards(M);
  if (as === 'onetwo' && !sureOf(M, u)) for (const m of foes) for (const [id, j] of judges(m, 'pass')) if (yield* judge(M, 1 - side, m, id, j.good)) return yield* lose(M, 'cut', m);
  const list = answers(M, as, foes, false, sureOf(M, u)), a = list.length ? yield { ask: 'answer', side: 1 - side, uses: list, against: u, need: 1 } : null;
  if (a?.skill) {
    const won = yield* duel(M, a.who);
    if (won) return yield* lose(M, 'duel', a.who);
  } else if (a) {
    const A = fxOf(a.card, foes), turn = a.card.type !== a.as ? turner(foes, a.card, a.as) : null, by = A.by ?? turn?.[0] ?? foes[0];
    const fair = a.as === 'tackle' && !A.clean ? foes.find((m) => trait(m, 'clean')) : null;
    drop(D, a.card); yield { ev: 'answer', side: 1 - side, use: a, who: by, stops: true, skills: [...(turn ? [turn] : []), ...(fair ? [[fair, idOf(fair, 'clean')]] : [])] };
    yield* bonus(M, 1 - side, a.card, A);
    // a Tackle can be a foul: judgement of the man who made it
    if (a.as === 'tackle' && !A.clean && !fair && (yield* judge(M, 1 - side, by, 'foul', M.z === 3 ? ['red', 'yellow'] : ['red']))) {
      if (M.z === 3) return yield* penalty(M);
      moveTo(M, M.z + 1); yield { ev: 'forward', side, z: M.z, why: 'freekick' };
      yield* stun(M, [by], 1 - side);
      return null;
    }
    return yield* lose(M, a.as === 'tackle' ? 'tackle' : 'cut', by); // cancelled: the ball is his
  }
  const past = function* (L) { if (L.length) { yield* gain(M, M.car, 'beatDraw'); yield* strip(M, M.car, 'beatRob'); } for (const m of L) yield* gain(M, m, 'pastDraw'); };
  if (M.z === 3) { const m = guards(M)[0]; if (m) { M.beaten.add(m); yield { ev: 'beaten', side, who: m, as }; yield* stun(M, [m], 1 - side); yield* past([m]); } return null; }
  const far = trait(M.car, 'two') === as && M.z === 1;
  moveTo(M, Math.min(3, M.z + (far || F.two ? 2 : 1)));
  yield { ev: 'forward', side, z: M.z, why: as, skills: far ? [[M.car, idOf(M.car, 'two')]] : [] };
  yield* stun(M, foes, 1 - side);
  yield* past(foes);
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

function* shoot(M, u, F, first) {
  const { side } = M, D = M.teams[1 - side], car = M.car, c = u.card, clear = M.clear, silent = !!trait(car, 'silent') || !!F.silent, K = keeper(D);
  const hard = c.n >= (trait(car, 'dmg')?.from ?? 99) ? 1 : 0, early = first ? sum(car, 'early') : 0;
  let dmg = 1 + (M.coach ? 1 : 0) + (F.dmg ?? 0) + hard, foes = guards(M), need = 1 + sum(car, 'need') + early + (F.need ?? 0), last = foes[0];
  M.shot = true; M.coach = false; M.clear = false;
  for (const id of [trait(car, 'silent') && idOf(car, 'silent'), sum(car, 'need') && idOf(car, 'need'), early && idOf(car, 'early'), hard && idOf(car, 'dmg')]) if (id) yield { ev: 'skill', who: car, skill: id };
  for (const [id, j] of judges(car, 'strike')) if (yield* judge(M, side, car, id, j.good)) dmg++;
  if (!silent) for (const m of foes) yield* strip(M, m, 'shotRob');
  // everybody in this area has a go: first the skills that work by themselves, then the cards
  if (!silent) for (const m of foes) {
    const id = holder(m, c);
    if (id) { yield { ev: 'skill', who: m, skill: id }; return yield* stopped(M, m); }
    for (const [j, q] of judges(m, 'shot')) if (need > 0 && (yield* judge(M, 1 - side, m, j, q.good))) { need--; last = m; }
  }
  if (!silent) for (const m of [...foes, K]) {
    const id = idOf(m, 'prove'); if (!id || need <= 0) continue;
    const L = M.teams[side].hand.filter((q) => q.suit === c.suit); yield { ev: 'skill', who: m, skill: id };
    if (L.length) yield* show(M, side, L, 1, m, id); else { need--; last = m; yield { ev: 'ready', side: 1 - side, who: m, skill: id, what: 'block' }; }
  }
  while (need > 0) {
    const list = answers(M, 'shoot', foes, silent).filter((q) => q.skill || !clear), a = list.length ? yield { ask: 'answer', side: 1 - side, uses: list, against: u, need, dmg } : null;
    if (!a) break;
    if (a.skill) { if (yield* duel(M, a.who)) return yield* lose(M, 'duel', a.who); yield* stun(M, [a.who], 1 - side); foes = guards(M); continue; }
    const A = fxOf(a.card, hands(M, foes)), turn = a.card.type !== a.as ? turner([...foes, K], a.card, a.as) : null; last = A.by ?? turn?.[0] ?? foes[0] ?? K; need = Math.max(0, need - (A.worth ?? 1));
    const help = !foes.length && !turn && !A.alone ? helper(M, D) : null;
    drop(D, a.card);
    yield { ev: 'answer', side: 1 - side, use: a, who: last, stops: need === 0, need, skills: turn ? [turn] : help ? [[help, idOf(help, 'alone')]] : [] };
    yield* bonus(M, 1 - side, a.card, A);
  }
  if (need <= 0) return yield* stopped(M, last);
  // it beats everybody: the skills for this moment, the keeper last
  if (!silent) for (const m of [...foes, K]) {
    const id = m === K ? holder(m, c) : null;
    if (id) { yield { ev: 'skill', who: m, skill: id }; return yield* lose(M, 'save', m); }
    if (m === K) { for (const [j, q] of judges(m, 'shot')) if (need > 0 && (yield* judge(M, 1 - side, m, j, q.good))) need--; if (need <= 0) return yield* lose(M, 'save', m); }
    const hold = idOf(m, 'catch'), cards = hold ? D.hand.filter((q) => q.suit === c.suit && q.n > c.n) : [], g = cards.length ? yield { ask: 'give', side: 1 - side, cards, who: m, skill: hold, why: 'catch' } : null;
    if (g) { yield { ev: 'skill', who: m, skill: hold }; drop(D, g); yield { ev: 'discard', side: 1 - side, cards: [g], why: 'pay' }; return yield* lose(M, m === K ? 'save' : 'block', m); }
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
  const D = M.teams[1 - M.side], S = dmg > 1 && how === 'shoot' ? D.men.find((m) => trait(m, 'soft')) : null;
  if (S) { dmg = Math.max(1, dmg - sum(S, 'soft')); yield { ev: 'skill', who: S, skill: idOf(S, 'soft') }; }
  D.hp = Math.max(0, D.hp - dmg); M.goals++;
  yield { ev: 'goal', side: M.side, who: M.car, dmg, hp: D.hp, how };
  if (!D.hp) { M.winner = M.side; return; }
  yield* gain(M, M.car, 'goalDraw');
  for (const m of D.men) yield* gain(M, m, 'hurtDraw');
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
