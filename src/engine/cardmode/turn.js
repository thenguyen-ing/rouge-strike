// Card mode: what happens in a turn before the man on the ball plays a card: the attack begins, start, judgement, draw.
import { SUIT_IDS, SKILLS } from '../../data/cardmode.js';
import { trait, idOf, sum, rule, judges, skillsOf } from './skills.js';
import { N, out, drop, draw, rob, grab, show, real, bossEvent } from './hand.js';
import { canDuel } from './duel.js';
import { guards, zoneFor, stepOf } from './field.js';
import { judge, duel, peekAt } from './steps.js';

const skillBy = (m, key) => ({ ev: 'skill', who: m, skill: idOf(m, key) });

// Once an attack, for the side without the ball
export function* opening(M) {
  const { side } = M, T = M.teams[side], D = T.foe, K = D.men.find((m) => trait(m, 'marshal'));
  if (K) {
    const L = D.men.filter((m) => m.at && !out(M, m) && zoneFor(side, m.at) !== M.z), m = L.length ? yield { ask: 'target', side: D.side, men: L, who: K, skill: idOf(K, 'marshal'), why: 'marshal' } : null;
    if (m) { yield skillBy(K, 'marshal'); m.at += Math.sign(M.car.at - m.at); yield { ev: 'shift', side: D.side, who: m }; }
  }
  const eye = canDuel(M) ? D.men.find((m) => trait(m, 'stare')) : null;
  if (eye && (yield { ask: 'may', side: D.side, who: eye, skill: idOf(eye, 'stare'), why: 'stare' }) && (yield* duel(M, eye, idOf(eye, 'stare')))) yield* rob(M, side, sum(eye, 'stare'), 'skill');
  if (rule(D, 'double')) {
    const id = M.worked[side], when = SKILLS[id]?.when;
    for (const q of D.men) q.copy = null;
    if (id) { const m = when === 'way' ? D.men.find((q) => q.at && zoneFor(side, q.at) === 3) ?? D.men[0] : when === 'ball' ? D.men.at(-1) : D.captain; m.copy = id; yield bossEvent(D, 'double', { who: m, copy: id }); }
  }
  if (rule(D, 'coin')) { yield bossEvent(D, 'coin'); if (yield* judge(M, side, M.car, 'cointoss', ['red'])) yield* rob(M, side, 1, 'skill'); }
  if (rule(D, 'tribute')) {
    const c = real(T).length ? yield { ask: 'give', side, cards: real(T), who: D.captain, why: 'tribute' } : null;
    yield bossEvent(D, 'tribute', { paid: !!c });
    if (c) yield* grab(M, D.side, c, 'hand', { who: D.captain }); else yield* draw(M, D.side, rule(D, 'tribute'), 'skill');
  }
}

// Somebody in his area takes his own skill from the man on the ball (key mark): looked at again whenever somebody has moved
export function* settle(M) {
  const { car } = M; if (car.off === 'all') return;
  const by = guards(M).find((m) => trait(m, 'mark')), was = car.off;
  car.off = by ? 'own' : null;
  if (by && !was && car.skill && SKILLS[car.skill].when !== 'way' && !M.auto.has('mark')) { M.auto.add('mark'); yield skillBy(by, 'mark'); }
}

export function* start(M) {
  const { side, car } = M, T = M.teams[side], D = T.foe;
  if (rule(D, 'subject')) { M.ban = M.rng.pick(SUIT_IDS); yield bossEvent(D, 'subject', { suit: M.ban }); }
  if (stepOf(M)) yield bossEvent(D, 'program', { step: stepOf(M) });
  if (T.hand.length >= (rule(D, 'tax') ?? 99)) {
    yield bossEvent(D, 'tax');
    const c = (yield { ask: 'give', side, cards: T.hand.slice(), who: D.captain, why: 'tax' }) ?? T.hand[0];
    drop(T, c); yield { ev: 'discard', side, cards: [c], why: 'pay' };
  }
  yield* settle(M);
  if (trait(car, 'echo') && M.passer) {
    const id = M.passer.skill, lent = SKILLS[id]?.when === 'ball' && !skillsOf(car).includes(id) ? id : null, n = sum(car, 'echo');
    yield { ...skillBy(car, 'echo'), copy: lent }; car.lent = lent; yield* draw(M, side, n, 'skill');
  }
  if (trait(car, 'mute')) {
    const id = idOf(car, 'mute'), able = D.men.filter((q) => skillsOf(q).length), m = yield { ask: 'target', side, men: able.length ? able : D.men.slice(), who: car, skill: id, why: 'mute' };
    if (m) { yield skillBy(car, 'mute'); m.off = 'all'; yield { ev: 'mute', side, who: m }; yield* settle(M); }
  }
  if (trait(car, 'steal') && D.hand.length > T.hand.length) { yield skillBy(car, 'steal'); yield* grab(M, side, D.hand[M.rng.int(D.hand.length)], 'hand', { who: car }); }
  const peek = sum(car, 'peek'), stack = trait(car, 'stack');
  if (peek) yield* peekAt(M, side, car, idOf(car, 'peek'), peek);
  const shut = D.hand.filter((c) => !D.open.has(c));
  if (trait(car, 'reveal') && shut.length) { const id = idOf(car, 'reveal'); yield { ev: 'skill', who: car, skill: id }; yield* show(M, D.side, shut, sum(car, 'reveal'), car, id); }
  if (stack) yield* peekAt(M, side, car, idOf(car, 'stack'), stack, 'stack');
  // again and again, and the card is his
  for (const [id, j] of judges(car, 'start')) for (let i = 0; i < j.max && T.hand.length < N.full; i++) {
    if (!(yield* judge(M, side, car, id, j.good))) break;
    const c = M.judged, pile = (c.side === D.side ? D : T).disc; pile.splice(pile.indexOf(c), 1); T.hand.push(c);
    yield { ev: 'draw', side, cards: [c], why: id };
  }
}

export function* judgements(M) {
  const { side, car } = M, T = M.teams[side];
  if (car.tired) { car.tired = false; if (!(yield* judge(M, side, car, 'tired', ['yellow']))) M.skip = true; }
  for (const m of guards(M)) for (const [id, j] of judges(m, 'press')) if (yield* judge(M, 1 - side, m, id, j.good)) M.less++;
  for (const m of T.men.filter((q) => !out(M, q))) for (const [id, j] of judges(m, 'turn')) if (yield* judge(M, side, m, id, j.good)) yield* draw(M, side, j.draw, id);
}

export function* drawing(M) {
  const { side, car } = M, T = M.teams[side], D = T.foe, low = T.hp <= 2;
  // he goes without, for something else
  if (!M.skip && trait(car, 'rush') && (yield { ask: 'may', side, who: car, skill: idOf(car, 'rush'), why: 'straight' })) { M.skip = true; M.power += trait(car, 'rush'); yield skillBy(car, 'rush'); }
  if (!M.skip && trait(car, 'slow') && !M.span.has('slow') && (yield { ask: 'may', side, who: car, skill: idOf(car, 'slow'), why: 'pace' })) { M.skip = true; M.span.add('slow'); M.turns += trait(car, 'slow'); yield skillBy(car, 'slow'); }
  if (!M.skip && low && rule(T, 'lowDraw') && !M.span.has('lowDraw')) { M.span.add('lowDraw'); yield bossEvent(T, 'lowDraw'); }
  const late = low ? T.men.filter((m) => trait(m, 'lateDraw')) : [];
  if (!M.skip) yield* draw(M, side, N.draw + (low ? rule(T, 'lowDraw') ?? 0 : 0) + late.reduce((a, m) => a + sum(m, 'lateDraw'), 0) - M.less - (stepOf(M) === 1 ? 1 : 0), 'turn', late.map((m) => [m, idOf(m, 'lateDraw')]));
  if (M.turn === 1) {
    const L = D.men.filter((m) => trait(m, 'guardDraw')), eye = D.men.find((m) => trait(m, 'guardPeek'));
    if (eye) yield* peekAt(M, 1 - side, eye, idOf(eye, 'guardPeek'), trait(eye, 'guardPeek')); // instead of the blind one
    yield* draw(M, 1 - side, (eye ? 0 : N.guard) + L.reduce((a, m) => a + sum(m, 'guardDraw'), 0), 'guard', L.map((m) => [m, idOf(m, 'guardDraw')]));
  }
  const way = guards(M), line = way.length > 1 && way.find((m) => trait(m, 'line'));
  if (line) { yield skillBy(line, 'line'); yield* draw(M, 1 - side, sum(line, 'line'), 'skill'); }
}
