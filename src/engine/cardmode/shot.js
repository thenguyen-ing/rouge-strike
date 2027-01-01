// Card mode: a Shoot from the foot to the net, a penalty, a goal.
import { trait, idOf, sum, rule, judges, turner, holder } from './skills.js';
import { keeper, out, stun, once, bossEvent, drop, grab, show } from './hand.js';
import { guards, ghosts, hands, answers, helper, fxOf, worthOf, zoneFor, stepOf } from './field.js';
import { bonus, gain, strip, judge, duel, lose, held } from './steps.js';

// u = { card, as }, F = its extras, was = { first, left, prev }: his first card of the turn? cards left in the hand, the card before
export function* shoot(M, u, F, was) {
  const { side } = M, T = M.teams[side], D = T.foe, car = M.car, c = u.card, K = keeper(D), silent = !!trait(car, 'silent') || !!F.silent, said = [];
  const mark = (v, key) => { if (v) said.push(idOf(car, key)); return v; };
  const duo = T.men.some((m) => m !== car && m.pos === 'FW' && zoneFor(side, m.at) === 3 && !out(M, m));
  mark(silent && trait(car, 'silent'), 'silent');
  let need = 1 + (F.need ?? 0) + mark(sum(car, 'need'), 'need') + mark(was.first ? sum(car, 'early') : 0, 'early') + mark(was.left >= (trait(car, 'stock') ?? 99) ? 1 : 0, 'stock')
    + mark(was.prev?.suit === c.suit ? sum(car, 'flow') : 0, 'flow') + mark(duo ? sum(car, 'duo') : 0, 'duo');
  let dmg = 1 + (M.coach ? 1 : 0) + (F.dmg ?? 0) + M.power + mark(c.n >= (trait(car, 'dmg')?.from ?? 99) ? 1 : 0, 'dmg') + mark(T.hp < D.hp ? sum(car, 'behind') : 0, 'behind')
    + mark(D.hand.length <= (trait(car, 'blood') ?? -1) ? 1 : 0, 'blood');
  let clear = M.clear || !!mark(was.left <= (trait(car, 'bullet') ?? -1), 'bullet'), foes = [...guards(M), ...ghosts(M)], last = foes[0] ?? K;
  if (M.z === 2) mark(true, 'range');
  const loud = ghosts(M).length ? T.foe.men.find((m) => trait(m, 'voice')) : null;
  M.shot = M.tried = true; M.coach = M.clear = false;
  for (const id of said) yield { ev: 'skill', who: car, skill: id };
  if (loud) yield { ev: 'skill', who: loud, skill: idOf(loud, 'voice') };
  if (rule(T, 'crown')) { dmg += rule(T, 'crown'); yield bossEvent(T, 'crown'); }
  for (const [id, j] of judges(car, 'strike')) if (yield* judge(M, side, car, id, j.good)) dmg++;
  for (const [id] of judges(car, 'match')) if (yield* judge(M, side, car, id, [c.suit])) clear = true;
  if (M.z === 2) dmg = 1; // from far out
  const old = D.last; D.last = c.suit;
  if (!silent) for (const m of foes) yield* strip(M, m, 'shotRob');
  // what stands there without a skill: bricks, a Block the program has ready
  if (D.bricks) { need -= D.bricks; D.bricks = 0; yield bossEvent(D, 'bricks', { broken: true, stops: need <= 0 }); }
  if (need > 0 && stepOf(M) === 3) { need--; yield bossEvent(D, 'program', { step: 3 }); }
  // everybody in this area has a go: first the skills that work by themselves, then the cards
  if (!silent) for (const m of foes) {
    const id = holder(m, c, old);
    if (need > 0 && id) { yield { ev: 'skill', who: m, skill: id }; return yield* stopped(M, m, c); }
    for (const [j, q] of judges(m, 'shot')) if (need > 0 && (yield* judge(M, 1 - side, m, j, q.good))) { need--; last = m; }
  }
  if (!silent) for (const m of [...foes, K]) {
    const walls = [trait(m, 'bare') && D.hand.length <= 1 && 'bare', trait(m, 'brink') && D.hp === 1 && 'brink', trait(m, 'crowd') && D.hand.length >= T.hand.length + trait(m, 'crowd') && 'crowd'];
    for (const key of walls) if (key && need > 0) { need--; last = m; yield { ev: 'ready', side: 1 - side, who: m, skill: idOf(m, key), what: 'wall' }; }
    const id = idOf(m, 'prove'); if (!id || need <= 0) continue;
    const L = T.hand.filter((q) => q.suit === c.suit); yield { ev: 'skill', who: m, skill: id };
    if (L.length) yield* show(M, side, L, 1, m, id); else { need--; last = m; yield { ev: 'ready', side: 1 - side, who: m, skill: id, what: 'block' }; }
  }
  while (need > 0) {
    const list = answers(M, 'shoot', foes, silent, false, c).filter((q) => q.skill || !clear), a = list.length ? yield { ask: 'answer', side: 1 - side, uses: list, against: u, need, dmg } : null;
    if (!a) break;
    if (a.skill) { M.dueled.add(a.who); if (yield* duel(M, a.who, a.skill)) return yield* held(M, 'duel', a.who, c); yield* stun(M, [a.who], 1 - side); foes = [...guards(M), ...ghosts(M)]; continue; }
    const A = fxOf(a.card, hands(M, foes)), turn = a.card.type !== a.as ? turner([...foes, K], a.card, a.as, c) : null; last = A.by ?? turn?.[0] ?? foes[0] ?? K; need = Math.max(0, need - worthOf(M, a.card, hands(M, foes)));
    const help = !foes.length && !turn && !A.alone ? helper(M, D) : null;
    if (!D.conceded && rule(D, 'sheet') && once(M, D.captain, 'sheet')) yield bossEvent(D, 'sheet');
    drop(D, a.card);
    yield { ev: 'answer', side: 1 - side, use: a, who: last, stops: need === 0, need, skills: turn ? [turn] : help ? [[help, idOf(help, 'alone')]] : [] };
    yield* bonus(M, 1 - side, a.card, A);
    yield* higher(M, foes, a.card, c);
  }
  if (need <= 0) return yield* stopped(M, last, c);
  // it beats everybody: the skills for this moment, the keeper last
  if (!silent) for (const m of [...foes, K]) {
    const how = m === K ? 'save' : 'block', id = m === K ? holder(m, c, old) : null;
    if (id) { yield { ev: 'skill', who: m, skill: id }; return yield* held(M, 'save', m, c); }
    if (m === K) { for (const [j, q] of judges(m, 'shot')) if (need > 0 && (yield* judge(M, 1 - side, m, j, q.good))) need--; if (need <= 0) return yield* held(M, 'save', m, c); }
    const gave = yield* pays(M, m, c);
    if (gave) return yield* held(M, how, m, c);
    for (const [j, q] of judges(m, 'last')) if (yield* judge(M, 1 - side, m, j, q.good ?? [], q.higher ? (k) => k.n >= c.n + q.higher : undefined, q.higher ? c.n + q.higher : null)) return yield* held(M, how, m, c);
    const sid = idOf(m, 'standoff');
    if (sid && !M.span.has(sid) && D.hand.length && T.hand.length && (yield { ask: 'may', side: 1 - side, who: m, skill: sid, why: 'standoff', dmg })) { M.span.add(sid); if (yield* duel(M, m, sid)) return yield* held(M, how, m, c); dmg++; }
  }
  yield* goal(M, dmg, 'shoot');
  return { goal: true };
}
// Cards he puts down to hold a Shoot that has beaten everybody: one higher card of its suit, or two of its suit, whatever their numbers
function* pays(M, m, c) {
  const D = M.teams[1 - M.side], side = D.side, one = idOf(m, 'catch'), two = idOf(m, 'pair');
  const lay = function* (L, skill) { yield { ev: 'skill', who: m, skill }; for (const q of L) drop(D, q); yield { ev: 'discard', side, cards: L, why: 'pay' }; return true; };
  const high = one ? D.hand.filter((q) => q.suit === c.suit && q.n > c.n) : [];
  if (high.length) { const g = yield { ask: 'give', side, cards: high, who: m, skill: one, why: 'catch' }; if (g) return yield* lay([g], one); }
  const pairs = two ? D.hand.filter((q) => q.suit === c.suit) : [];
  if (pairs.length > 1) {
    const a = yield { ask: 'give', side, cards: pairs, who: m, skill: two, why: 'pair' }, b = a && (yield { ask: 'give', side, cards: pairs.filter((q) => q !== a), who: m, skill: two, why: 'pair', first: a });
    if (b) return yield* lay([a, b], two);
  }
  return false;
}
// He has stopped card `c` with a higher number
export function* higher(M, foes, a, c) { const m = a.n > c.n && foes.find((q) => trait(q, 'higher')); if (m) yield* gain(M, m, 'higher'); }

// Somebody has blocked it. The ball may still come back to the man who shot.
function* stopped(M, by, c) {
  const { car } = M, T = M.teams[M.side];
  for (const [id, j] of judges(car, 'miss')) if (yield* judge(M, M.side, car, id, j.good)) { M.shot = false; return null; }
  const id = idOf(car, 'fight');
  if (id && T.hand.length && T.foe.hand.length && once(M, car, 'fight') && (yield { ask: 'may', side: M.side, who: car, skill: id, why: 'scramble' })) {
    const gone = yield* duel(M, by, id, car);
    // level is not enough to win the ball back
    if (!gone && !M.level) return null;
  }
  return yield* held(M, by.pos === 'GK' ? 'save' : 'block', by, c);
}
function* goal(M, dmg, how) {
  const T = M.teams[M.side], D = T.foe, S = dmg > 1 && how === 'shoot' ? D.men.find((m) => trait(m, 'soft')) : null, cap = rule(D, 'cap') ?? 99;
  if (dmg > cap) { dmg = cap; yield bossEvent(D, 'cap'); }
  if (S && dmg > 1) { dmg = Math.max(1, dmg - sum(S, 'soft')); yield { ev: 'skill', who: S, skill: idOf(S, 'soft') }; }
  const L = D.hp <= dmg && !M.once.has(`life${D.side}`) ? D.men.find((m) => trait(m, 'extraLife')) : null, was = D.hp;
  if (L) { M.once.add(`life${D.side}`); yield { ev: 'skill', who: L, skill: idOf(L, 'extraLife') }; }
  D.hp = L ? 1 : Math.max(0, D.hp - dmg); D.conceded++; M.goals++;
  yield { ev: 'goal', side: M.side, who: M.car, dmg: was - D.hp, hp: D.hp, how };
  if (!D.hp) { M.winner = M.side; return; }
  yield* gain(M, M.car, 'goalDraw');
  for (const m of D.men) yield* gain(M, m, 'hurtDraw');
  if (rule(T, 'bailiff') && D.hand.length) { yield bossEvent(T, 'bailiff'); yield* grab(M, T.side, D.hand[M.rng.int(D.hand.length)], 'hand', { who: T.captain }); }
}
export function* penalty(M) {
  const { side } = M, D = M.teams[1 - side], K = keeper(D); M.tried = true;
  yield { ev: 'penalty', side, who: M.car, keeper: K };
  const at = yield { ask: 'corner', side, role: 'shoot', out: null };
  let no = null;
  if (trait(K, 'corner')) { const wrong = [0, 1, 2].filter((c) => c !== at); no = wrong[M.rng.int(2)]; yield { ev: 'skill', who: K, skill: idOf(K, 'corner') }; }
  const dive = yield { ask: 'corner', side: 1 - side, role: 'keep', out: no };
  yield { ev: 'kick', side, at, dive, saved: at === dive };
  if (at === dive) return yield* lose(M, 'save', K);
  yield* goal(M, 1, 'penalty');
  return { goal: true };
}
