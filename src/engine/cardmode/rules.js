// Card mode: the course of a match. Pure. `play(M)` is a generator: it hands out what happens ({ ev, ... }) for the screen
// and questions ({ ask, side, ... }) for whoever leads that side; the answer goes back in with next(answer).
//   play     one of `uses` ({ card, as }) or null = end the turn        discard  a list of cards      next  one of `men` (who goes on)
//   (a cancelled Dribble, 1-2 or pass gives the ball to the man who stopped it)
//   answer   one of `uses` ({ card, as } | { skill, who } = a duel) or null   steal    a card or null       take  one of `cards`
//   duel     a card of your hand (the higher number wins), null = he thinks better of it (only if `may`)               corner   0..2 (shooter, keeper)
//   target   one of `men` or null    look     place of the card (0..n-1)   show     `n` of `cards`, a list    give   one of `cards` or null    may   1 or 0
// Files: field.js (what can be read off), hand.js (cards and men), steps.js (judgement, duel, the ball lost), shot.js, turn.js (what happens before he plays), acts.js (skills he uses
// himself: { skill, act, who } among `uses`). Any event may carry `skills` = [[man, skill]] that had a hand in it; { ev: 'rule' } = something a boss has.
import { makeRng } from '../../rng.js';
import { SKILLS } from '../../data/cardmode.js';
import { trait, idOf, sum, rule, judges, turner, unstoppable, skillsOf } from './skills.js';
import { N, take, keeper, stun, drop, draw, grab, once, bossEvent } from './hand.js';
import { act } from './acts.js';
import { homeOf, zoneFor, moveTo, guards, nextMen, limitOf, fresh, uses, answers, sureOf, fxOf, isSpecial, AREA } from './field.js';
import { isCurse } from '../../data/cardmode.js';
import { bonus, gain, strip, judge, duel, lose } from './steps.js';
import { shoot, penalty, higher } from './shot.js';
import { opening, start, judgements, drawing, settle } from './turn.js';
export { N, take, keeper, zoneFor, guards, nextMen, limitOf, uses, answers, sureOf, fxOf, AREA };
export { out } from './hand.js';
export { worthOf, hands, isSpecial } from './field.js';

export function newMatch(seed, home, away) {
  const rng = makeRng(seed);
  const M = { rng, side: 0, z: 1, car: null, turn: 0, turns: N.turns, used: false, shot: false, coach: false, clear: false, done: new Set(), beaten: new Set(), dueled: new Set(), acted: new Set(), winner: null, count: 0, goals: 0,
    ...FRESH(), auto: new Set(), once: new Set(), span: new Set(), tried: false, passer: null, worked: [null, null], level: false, judged: null, need: 0, cursed: [],
    teams: [home, away].map((t, side) => ({ side, name: t.name, hp: t.hp, max: t.hp, rules: t.rules ?? [], extra: t.extra ?? 0, cap: t.cap ?? 99, formation: t.formation, hand: [], open: new Set(), disc: [], bricks: 0, conceded: 0, curses: t.deck.filter(isCurse).length, last: null, draw: rng.shuffle(t.deck.map((c, i) => ({ ...c, id: `${side}${i}`, side }))), men: t.men.map((m, i) => ({ ...m, side, i, skills: [...skillsOf(m)], off: null, lent: null, copy: null, stun: 0, tired: false, at: homeOf(m.pos, side) })) })), resets: 0 };
  M.teams.forEach((T, side) => { T.foe = M.teams[1 - side]; T.captain = T.men[[home, away][side].captain ?? 0]; });
  for (const T of M.teams) for (let i = 0; i < N.start + T.extra; i++) T.hand.push(take(M, T));
  M.side = rng.next() < 0.5 ? 0 : 1;
  M.teams[1 - M.side].hand.push(take(M, M.teams[1 - M.side])); // going second is worth a card
  return M;
}
// What is counted anew in every turn: power = HP more his Shoot costs, less = cards fewer he draws, skip = no draw at all, ban = a suit he cannot play,
// played = how many cards, suits / types = which
function FRESH() { return { power: 0, less: 0, skip: false, ban: null, played: 0, suits: new Set(), types: new Set() }; }
function lineUp(M) { M.resets++; for (const T of M.teams) for (const m of T.men) { m.at = homeOf(m.pos, T.side); m.stun = 0; } }
function* trim(M, side, last) {
  const T = M.teams[side], over = T.hand.length - limitOf(M, T);
  if (over > 0) { const list = yield { ask: 'discard', side, n: over, lost: last }; for (const c of list) drop(T, c); yield { ev: 'discard', side, cards: list }; }
}

export function* play(M) {
  const G = flow(M); let s = G.next();
  while (!s.done) { remember(M, s.value); s = G.next(yield s.value); }
}
// the last skill of each side that has worked (the key `double` of a boss asks for it)
function remember(M, e) {
  const L = e.ev === 'skill' ? [[e.who, e.skill]] : e.ev === 'judge' && e.ok && SKILLS[e.reason] ? [[e.who, e.reason]] : e.ev ? e.skills ?? [] : [];
  for (const [m, id] of L) if (SKILLS[id] && !SKILLS[id].only) M.worked[m.side] = id;
}
function* flow(M) {
  let side = M.side, by = null;
  yield { ev: 'kickoff', side };
  while (M.winner === null) {
    const r = yield* attack(M, side, by), D = M.teams[1 - side];
    if (M.winner !== null) break;
    if (rule(D, 'bricks') && !M.tried && D.bricks < rule(D, 'bricks')) { D.bricks++; yield bossEvent(D, 'bricks', { n: D.bricks }); }
    side = 1 - side; by = r.by ?? null;
    if (!by) { lineUp(M); if (r.goal) by = M.teams[side].men.find((m) => m.pos === 'MF'); if (r.throws) by = M.teams[side].men.find((m) => m.at === 2); }
  }
  yield { ev: 'over', winner: M.winner };
}

// One attack: up to three turns, each by another man, beginning with whoever has won the ball. Returns { by } = who has it now;
// without him the keeper has it (or it was a goal) and both sides line up again.
function* attack(M, side, first) {
  const T = M.teams[side], D = T.foe, still = (m) => { m.off = m.lent = null; };
  Object.assign(M, { side, turn: 0, turns: N.turns, tried: false, passer: null, acted: new Set(), beaten: new Set(), span: new Set() });
  M.car = first ?? T.men.find((m) => m.pos === (M.count ? 'DF' : 'MF')) ?? T.men[1];
  M.z = zoneFor(side, M.car.at);
  for (const q of M.teams) q.men.forEach(still);
  yield { ev: 'attack', side, car: M.car, z: M.z, fresh: !first };
  const clock = D.men.find((m) => D.hp <= (trait(m, 'clock') ?? 0));
  if (clock) { M.turns--; yield { ev: 'skill', who: clock, skill: idOf(clock, 'clock') }; }
  for (;;) {
    M.turn++; M.count++; M.acted.add(M.car);
    Object.assign(M, FRESH(), { used: false, shot: false, coach: false, clear: false, done: new Set(), beaten: new Set(), dueled: new Set(), auto: new Set() });
    for (const q of M.teams) q.men.forEach(still);
    yield { ev: 'turn', side, car: M.car, turn: M.turn };
    yield { ev: 'phase', phase: 'start' };
    if (M.turn === 1) yield* opening(M);
    yield* start(M);
    yield { ev: 'phase', phase: 'judge' };
    yield* judgements(M);
    yield { ev: 'phase', phase: 'draw' };
    yield* drawing(M);
    yield { ev: 'phase', phase: 'play' };
    for (;;) {
      yield* settle(M);
      const list = uses(M), u = yield { ask: 'play', side, uses: list };
      if (!u) break;
      if (u.act) { if ((yield* act(M, u)) === 'over') break; continue; }
      const r = yield* use(M, u);
      if (M.winner !== null) return {};
      if (r) { yield* trim(M, side, true); return r; }
    }
    // end: the ball goes to a teammate
    yield { ev: 'phase', phase: 'end', skills: T.hand.length > limitOf(M, T) - T.men.reduce((a, m) => a + sum(m, 'keep'), 0) ? T.men.filter((m) => trait(m, 'keep')).map((m) => [m, idOf(m, 'keep')]) : [] };
    if (trait(M.car, 'push') && M.turn < M.turns) {
      const L = T.men.filter((m) => m.at && m !== M.car && m.stun <= M.count && zoneFor(side, m.at) < 3), id = idOf(M.car, 'push');
      const m = L.length ? yield { ask: 'target', side, men: L, who: M.car, skill: id, why: 'push' } : null;
      if (m) { yield { ev: 'skill', who: M.car, skill: id }; m.at = zoneFor(side, zoneFor(side, m.at) + 1); yield { ev: 'shift', side, who: m }; }
    }
    const held = guards(M).filter((m) => trait(m, 'smother') && T.hand.length > limitOf(M, T));
    for (const m of held) yield { ev: 'skill', who: m, skill: idOf(m, 'smother') };
    yield* trim(M, side, M.turn >= M.turns || !nextMen(M).length); M.kept = limitOf(M, T);
    const men = nextMen(M);
    if (M.turn >= M.turns || !men.length) return yield* lose(M, 'time', guards(M)[0] ?? null, false);
    const foes = guards(M), cuts = D.hand.filter((c) => c.type === 'intercept');
    const to = men.length === 1 ? men[0] : yield { ask: 'next', side, men };
    if (!M.used && foes.length && cuts.length) {
      const c = yield { ask: 'steal', side: 1 - side, cards: cuts, by: foes[0], to };
      if (c) { const F = fxOf(c, foes), by = F.by ?? foes[0]; drop(D, c); yield { ev: 'answer', side: 1 - side, use: { card: c, as: 'intercept' }, who: by, steal: true }; yield* bonus(M, 1 - side, c, F); return yield* lose(M, 'steal', by); }
    }
    if (!M.used && foes.length && rule(D, 'court')) { yield bossEvent(D, 'court'); if (yield* judge(M, 1 - side, foes[0], 'fullcourt', ['red'])) return yield* lose(M, 'steal', foes[0]); }
    const from = M.car, was = M.z; M.car = to; M.z = zoneFor(side, to.at); M.passer = from;
    yield { ev: 'pass', side, to, z: M.z, skills: M.acted.has(to) ? [[to, idOf(to, 'again')]] : [] };
    const dog = Math.abs(was - M.z) === 1 && !M.span.has('follow') && foes.find((m) => trait(m, 'follow'));
    if (dog && (yield { ask: 'may', side: 1 - side, who: dog, skill: idOf(dog, 'follow'), why: 'follow', to })) { M.span.add('follow'); yield { ev: 'skill', who: dog, skill: idOf(dog, 'follow') }; dog.at = to.at; yield { ev: 'shift', side: 1 - side, who: dog }; }
    yield* gain(M, from, 'passDraw');
    if (!M.used) yield* gain(M, from, 'calmDraw');
  }
}

// A card is played. Returns nothing (the turn goes on) or { by } = the attack is over.
function* use(M, u) {
  const { side, car } = M, T = M.teams[side], D = T.foe, { card, as } = u, F = fxOf(card, [car]), was = { first: !M.used }, special = isSpecial(card);
  drop(T, card); M.used = true; M.played++; was.left = T.hand.length;
  const skills = card.type !== as ? [turner([car], card, as)] : as !== 'shoot' && guards(M).length && unstoppable(car, card, as) ? [[car, idOf(car, 'sure')]] : [];
  yield { ev: 'use', side, who: car, use: u, z: M.z, skills };
  // a boss: late cards cost something, and some do nothing at all
  if (M.played >= (rule(D, 'fee') ?? 99)) { yield bossEvent(D, 'fee'); yield* draw(M, D.side, 1, 'skill'); }
  if (special && rule(D, 'homework') && once(M, D.captain, 'homework')) { yield bossEvent(D, 'homework'); yield* draw(M, D.side, rule(D, 'homework'), 'skill'); }
  const dead = rule(D, 'bait') && !M.span.has('bait') ? 'bait' : rule(D, 'learn') && M.types.has(card.type) ? 'learn' : null;
  M.types.add(card.type); M.span.add('bait');
  if (dead) { yield bossEvent(D, dead, { card }); return null; }
  const guard = isSpecial({ type: as }) ? guards(M).find((m) => trait(m, 'veto') && !M.auto.has(`veto${m.side}`)) : null, pay = guard ? D.hand.filter(isSpecial) : [];
  if (pay.length) {
    const skill = idOf(guard, 'veto'), c = yield { ask: 'give', side: 1 - side, cards: pay, who: guard, skill, why: 'veto', against: u };
    if (c) { M.auto.add(`veto${guard.side}`); yield { ev: 'skill', who: guard, skill }; drop(D, c); yield { ev: 'discard', side: 1 - side, cards: [c], why: 'pay' }; yield { ev: 'veto', side: 1 - side, who: guard, card }; return null; }
  }
  if (as !== 'restrict') yield* bonus(M, side, card, F);
  // what the card was worth to him besides
  M.suits.add(card.suit);
  if (M.suits.size >= 3) yield* gain(M, car, 'colours');
  if (special) yield* gain(M, car, 'show');
  if (as === 'coach') { M.coach = true; return null; }
  if (as === 'fast') { yield* draw(M, side, 2, 'fast'); return null; }
  if (as === 'restrict') {
    if (D.hand.length) {
      const c = yield { ask: 'pick', side, n: D.hand.length }, lost = D.hand[Math.max(0, Math.min(D.hand.length - 1, c ?? 0))];
      drop(D, lost); yield { ev: 'discard', side: 1 - side, cards: [lost], why: 'restrict' };
    }
    yield* bonus(M, side, card, F);
    return null;
  }
  if (as === 'poach') {
    const c = T.hand.length ? (yield { ask: 'give', side, cards: T.hand.slice(), who: car, why: 'poach' }) ?? T.hand[0] : null;
    if (c) { drop(T, c); yield { ev: 'discard', side, cards: [c], why: 'pay' }; }
    if (c && D.hand.length) { const i = yield { ask: 'pick', side, n: D.hand.length, why: 'poach' }; yield* grab(M, side, D.hand[Math.max(0, Math.min(D.hand.length - 1, i ?? 0))], 'hand', { who: car }); }
    return null;
  }
  if (as === 'foresee') {
    if (D.hand.length) {
      const c = F.all ? null : yield { ask: 'look', side, n: D.hand.length }, seen = F.all ? D.hand.slice() : [D.hand[Math.max(0, Math.min(D.hand.length - 1, c ?? 0))]];
      for (const q of seen) D.open.add(q);
      yield { ev: 'show', side: 1 - side, cards: seen, who: car };
    }
    yield* draw(M, side, 1, 'foresee');
    return null;
  }
  if (as === 'exhaust') {
    const men = fresh(M), m = men.length > 1 ? (yield { ask: 'target', side, men, why: 'exhaust' }) ?? men[0] : men[0];
    m.tired = true; yield { ev: 'tired', side, who: m };
    return null;
  }
  if (as === 'shoot') return yield* shoot(M, u, F, was);
  // Dribble and 1-2: the men of this area may stop it
  const foes = guards(M);
  if (as === 'onetwo' && !sureOf(M, u)) for (const m of foes) for (const [id, j] of judges(m, 'pass')) if (yield* judge(M, 1 - side, m, id, j.good)) return yield* lose(M, 'cut', m);
  const list = answers(M, as, foes, false, sureOf(M, u), card), a = list.length ? yield { ask: 'answer', side: 1 - side, uses: list, against: u, need: 1 } : null;
  if (a?.skill) {
    M.dueled.add(a.who);
    const won = yield* duel(M, a.who, a.skill);
    if (won) return yield* lose(M, 'duel', a.who);
  } else if (a) {
    const A = fxOf(a.card, foes), turn = a.card.type !== a.as ? turner(foes, a.card, a.as, card) : null, by = A.by ?? turn?.[0] ?? foes[0];
    const fair = a.as === 'tackle' && !A.clean ? foes.find((m) => trait(m, 'clean')) : null;
    drop(D, a.card); yield { ev: 'answer', side: 1 - side, use: a, who: by, stops: true, skills: [...(turn ? [turn] : []), ...(fair ? [[fair, idOf(fair, 'clean')]] : [])] };
    yield* bonus(M, 1 - side, a.card, A);
    yield* higher(M, foes, a.card, card);
    // a Tackle can be a foul: judgement of the man who made it
    if (a.as === 'tackle' && !A.clean && !fair && (yield* judge(M, 1 - side, by, 'foul', M.z === 3 ? ['red', 'yellow'] : ['red']))) {
      if (M.z === 3) return yield* penalty(M);
      moveTo(M, M.z + 1); yield { ev: 'forward', side, z: M.z, why: 'freekick' };
      yield* stun(M, [by], 1 - side);
      return null;
    }
    return yield* lose(M, a.as === 'tackle' ? 'tackle' : 'cut', by); // cancelled: the ball is his
  }
  const past = function* (L) { if (L.length) { yield* gain(M, car, 'beatDraw'); yield* strip(M, car, 'beatRob'); } for (const m of L) yield* gain(M, m, 'pastDraw'); };
  if (M.z === 3) {
    const m = guards(M)[0]; if (!m) return null;
    M.beaten.add(m); yield { ev: 'beaten', side, who: m, as }; yield* stun(M, [m], 1 - side); yield* past([m]);
    const back = rule(D, 'gaps') && !M.span.has('gaps') ? D.men.find((q) => q.at && zoneFor(side, q.at) === 2 && q.stun < M.count) : null;
    if (back) { M.span.add('gaps'); yield bossEvent(D, 'gaps'); back.at = m.at; yield { ev: 'shift', side: 1 - side, who: back }; }
    return null;
  }
  const far = trait(car, 'two') === as && M.z === 1;
  moveTo(M, Math.min(3, M.z + (far || F.two ? 2 : 1)));
  yield { ev: 'forward', side, z: M.z, why: as, skills: far ? [[car, idOf(car, 'two')]] : [] };
  yield* stun(M, foes, 1 - side);
  yield* past(foes);
  return null;
}
