// Card mode: the steps an exchange is made of: a judgement, a duel, a card that does more, the ball lost. Generators like `play` in rules.js.
import { trait, idOf, sum, rule, ruleId } from './skills.js';
import { N, take, out, stun, once, bossEvent, drop, draw, rob, grab, real } from './hand.js';
import { weigh } from './duel.js';
import { swap } from './acts.js';

// The extras of a card that has been played by `side`: cards drawn, cards the others lose
export function* bonus(M, side, card, F) {
  if (F.by) yield { ev: 'bonus', side, who: F.by, card };
  if (F.lose) yield* rob(M, 1 - side, F.lose, 'card');
  if (F.draw) yield* draw(M, side, F.draw, 'card');
}
// He looks at the top `n` cards of his deck and takes one, the others stay on top. why = 'stack': he only says which one comes first.
export function* peekAt(M, side, who, id, n, why = null) {
  const T = M.teams[side]; if (!why && T.hand.length >= N.full) return;
  yield { ev: 'skill', who, skill: id };
  const top = Array.from({ length: n }, () => take(M, T)).filter(Boolean);
  if (!top.length) return;
  const c = (yield { ask: 'take', side, cards: top, who, skill: id, why }) ?? top[0];
  T.draw.push(...top.filter((q) => q !== c).reverse());
  if (why) { T.draw.push(c); return; }
  T.hand.push(c);
  yield { ev: 'draw', side, cards: [c], why: id };
}
// Keys that are a number of cards, each once a turn: he draws them (gain), or the others lose them (strip)
export function* gain(M, m, key) { if (trait(m, key) && once(M, m, key)) { yield { ev: 'skill', who: m, skill: idOf(m, key) }; yield* draw(M, m.side, sum(m, key), 'skill'); } }
export function* strip(M, m, key) { if (trait(m, key) && M.teams[1 - m.side].hand.length && once(M, m, key)) { yield { ev: 'skill', who: m, skill: idOf(m, key) }; yield* rob(M, 1 - m.side, sum(m, key), 'skill'); } }

// Judgement: the top card of the deck of `side` is turned over. `reason` = the skill that asks for it, foul, tired, keeper (M.need = how many he still needs, this one too), or a rule of a boss.
// good = suits, or test = how the card is read (over = the number it takes). Both sides may put another card in its place (key retry), the one with the ball first.
// M.judged = the card that counted in the end.
const BAD = new Set(['foul', 'cointoss']); // here the good suits are bad for the side that is judged
export function* judge(M, side, who, reason, good, test = (c) => good.includes(c.suit), over = null) {
  const T = M.teams[side], need = reason === 'keeper' ? M.need : 0; let card = take(M, T);
  if (!card) return false;
  (card.side === T.foe.side ? T.foe : T).disc.push(card);
  let ok = test(card), forced = false;
  for (const s of [M.side, 1 - M.side]) {
    const U = M.teams[s], m = U.men.find((q) => trait(q, 'retry') && !out(M, q)), pen = m ? null : ruleId(U, 'retry');
    if (!(m || pen) || M.auto.has(`retry${s}`) || !real(U).length) continue;
    const skill = m ? idOf(m, 'retry') : null, by = m ?? U.captain;
    const c = yield { ask: 'give', side: s, cards: real(U), seen: [card], who: by, skill, why: 'retry', judge: { who, reason, good, over, ok, need }, test, likes: (s === side) !== BAD.has(reason) };
    if (!c) continue;
    M.auto.add(`retry${s}`); drop(U, c);
    yield { ev: 'retry', side: s, who: by, skill, rule: pen, was: card, card: c };
    card = c; ok = test(c);
  }
  if (!ok && side === M.side && reason !== 'foul' && rule(T, 'surely')) { ok = true; forced = true; }
  M.judged = card;
  yield { ev: 'judge', side, who, reason, card, ok, good, over, forced, need };
  return ok;
}

// Both show a card at once, the higher number wins; level = the man on the ball keeps it. `by` = the man without the ball, `skill` = why they duel.
export function* duel(M, by, skill, who = by) {
  const { side } = M, A = M.teams[side], D = A.foe;
  yield { ev: 'skill', who, skill };
  const d = yield { ask: 'duel', side: 1 - side, who: by, skill }, a = yield { ask: 'duel', side, who: M.car, against: by, skill };
  const w = weigh(M, a, d), won = w.theirs > w.mine; M.level = w.theirs === w.mine;
  drop(D, d); drop(A, a);
  yield { ev: 'duel', side, by, mine: a, theirs: d, plus: w.plus, skills: w.skills, won, skill };
  return won;
}

// The ball is gone. `by` has it now (null: nobody, the keeper kicks off); who lost it to him in a challenge is stunned.
export function* lose(M, why, by, challenge = true) {
  const side = M.side, D = M.teams[1 - side], gk = by?.pos === 'GK';
  yield { ev: 'lost', side, why, by };
  if (by) by.stun = 0; // beaten or not (key voice): who has the ball is up again
  if (challenge && !gk) yield* stun(M, [M.car], side);
  if (challenge && by) {
    yield* gain(M, by, 'winDraw');
    if (trait(by, 'swap')) yield* swap(M, by, side, idOf(by, 'swap'));
    yield* strip(M, by, 'rob');
    if (rule(D, 'leash') && M.teams[side].hand.length) { yield bossEvent(D, 'leash'); yield* rob(M, side, rule(D, 'leash'), 'skill'); }
  }
  if (gk && trait(by, 'throws')) { yield* gain(M, by, 'throws'); return { throws: true }; }
  return gk || !by ? {} : { by };
}
// The Shoot `c` has been stopped: the side that did it may get the card
export function* held(M, why, by, c) {
  const r = yield* lose(M, why, by), D = M.teams[1 - M.side], m = c && D.men.find((q) => trait(q, 'keepShot'));
  if (m) { yield* grab(M, D.side, c, 'pile', { who: m, skill: idOf(m, 'keepShot') }); yield* draw(M, D.side, sum(m, 'keepShot'), 'skill'); }
  return r;
}
