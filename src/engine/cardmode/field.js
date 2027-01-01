// Card mode: what can be read off a match without changing it: who stands where, who is in the way, what may be played and with what it can be answered.
import { COUNTER, AREA_POS, RARES, OWN, TYPES, INJURED, isCurse } from '../../data/cardmode.js';
import { trait, traits, idOf, sum, rule, turnsInto, unstoppable } from './skills.js';
import { N, keeper, out } from './hand.js';
import { actsOf } from './acts.js';
import { canDuel } from './duel.js';

export const AREA = { 1: 'centre', 2: 'middle', 3: 'near goal' };
export const isSpecial = (c) => TYPES[c.type].kind === 'tactic';

// What this card does beyond its type when one of `men` plays it (see cards.js).
export function fxOf(c, men = []) {
  const F = { ...(c.rare ? RARES[c.rare].fx : null) }, own = c.sig ? men.find((m) => m.skill === c.sig) : null;
  if (own) { for (const [k, v] of Object.entries(OWN[c.sig].fx)) F[k] = typeof v === 'number' ? (F[k] ?? 0) + v : v; F.by = own; }
  return F;
}
// Those of the side without the ball who can answer: the men in the area, and the keeper with his own card
export const hands = (M, foes) => [...foes, keeper(M.teams[1 - M.side])];
// Blocks a card counts for against the Shoot at hand
export const worthOf = (M, c, men) => { const D = M.teams[1 - M.side]; return (fxOf(c, men).worth ?? 1) + (D.conceded ? 0 : rule(D, 'sheet') ?? 0); };

// Where a man stands: 1 your end, 2 the middle, 3 their end (the same count for both sides), 0 a keeper. He stays where the last play has
// left him; only a goal and a ball in the keeper's hands send everybody back into the formation.
export const homeOf = (pos, side) => (pos === 'GK' ? 0 : side === 0 ? AREA_POS.indexOf(pos) + 1 : 3 - AREA_POS.indexOf(pos));
export const zoneFor = (side, at) => (side === 0 ? at : 4 - at); // an area seen by the side that attacks: 1 centre .. 3 near goal
export const moveTo = (M, z) => { M.z = z; M.car.at = zoneFor(M.side, z); };

// Who stands in the way: everybody of the other side who is in the area of the ball and has not been beaten this turn.
export const guards = (M) => M.teams[1 - M.side].men.filter((m) => m.at && zoneFor(M.side, m.at) === M.z && !M.beaten.has(m) && !out(M, m));
// Men who lie beaten or stunned near their goal, but still stand in the way of a Shoot because somebody shouts at them (key voice)
export function ghosts(M) {
  const D = M.teams[1 - M.side], up = guards(M);
  return M.z === 3 && D.men.some((m) => trait(m, 'voice')) ? D.men.filter((m) => m.at && zoneFor(M.side, m.at) === 3 && !up.includes(m)) : [];
}
// Who may take over, where he stands: this area or the next one, and only once in an attack (`again`: more often). The ball goes to him, not he to the ball.
export const nextMen = (M) => M.teams[M.side].men.filter((m) => m.at && m !== M.car && (!M.acted.has(m) || trait(m, 'again')) && m.stun <= M.count && Math.abs(zoneFor(M.side, m.at) - M.z) <= 1);
// Cards a side keeps when its turn is over: as many as its goal has HP (his choice, like Tam Quoc Sat), a rival at most `cap`, plus what skills add or take
export function limitOf(M, T) {
  const held = T.side === M.side ? guards(M).reduce((a, m) => a + sum(m, 'smother'), 0) : 0;
  return Math.max(N.floor, Math.min(T.cap, T.hp) + T.men.reduce((a, m) => a + sum(m, 'keep'), 0) + (rule(T.foe, 'foeKeep') ?? 0) - held);
}
// Men an Exhausted can be put on: it waits there until he has the ball, one at a time
export const fresh = (M) => M.teams[1 - M.side].men.filter((m) => m.at && !m.tired);
// The step of a boss's program that holds in this turn (0: none)
export const stepOf = (M) => (rule(M.teams[1 - M.side], 'program') ? Math.min(3, M.turn) : 0);

// Cards the side with the ball may still play in this turn: only an Injure in its hand sets a limit
export const cardsLeft = (M) => (M.teams[M.side].hand.some((c) => c.type === 'injure') ? Math.max(0, INJURED - M.played) : Infinity);

// What the man on the ball can do with his cards now.
export function uses(M) {
  const T = M.teams[M.side], D = T.foe, foes = guards(M), L = [], run = M.z < 3 || foes.length > 0, free = stepOf(M) !== 2;
  const can = { shoot: (M.z === 3 || (M.z === 2 && !!trait(M.car, 'range'))) && !M.shot, dribble: run, onetwo: run, coach: free && !M.coach && !M.shot, fast: free, restrict: free && D.hand.length > 0,
    foresee: free && D.hand.some((c) => !D.open.has(c)), exhaust: free && fresh(M).length > 0, poach: free && D.hand.length > 0 && T.hand.length > 1 };
  if (!(cardsLeft(M) <= 0)) for (const c of T.hand) if (!isCurse(c) && c.suit !== M.ban) for (const as of Object.keys(can)) if (can[as] && (c.type === as || turnsInto([M.car], c, as))) L.push({ card: c, as });
  return [...L, ...actsOf(M)];
}
// He may play Blocks with nobody in the way
export const helper = (M, T) => T.men.find((m) => trait(m, 'alone') && !out(M, m));
// ... and what the other side can answer card `c` with. Against a Shoot the keeper is in the way too.
export function answers(M, as, foes, silent, sure = false, c = null) {
  const T = M.teams[1 - M.side], L = [], want = COUNTER[as];
  if (sure) return L;
  const K = keeper(T), shot = as === 'shoot', men = silent ? [] : shot ? [...foes, K] : foes;
  for (const q of T.hand) {
    if ((q.type === want && foes.length) || turnsInto(men, q, want, c) || (shot && q.sig && !foes.length && fxOf(q, [K]).alone)) L.push({ card: q, as: want });
    if (as === 'dribble' && foes.length && fxOf(q, foes).wide) L.push({ card: q, as: 'intercept' });
  }
  // with nobody in the way a Block only works thanks to a skill (`helper`)
  if (shot && !foes.length && !silent && helper(M, T)) for (const q of T.hand) if (q.type === want && !L.some((u) => u.card === q)) L.push({ card: q, as: want });
  const key = as === 'onetwo' ? 'duelPass' : 'duel', duels = (m) => traits(m, key).find(([, v]) => v === true || v === as)?.[0], d = canDuel(M) ? men.find((m) => duels(m) && !M.dueled.has(m)) : null;
  if (d) L.push({ skill: duels(d), who: d });
  return L;
}
export const sureOf = (M, u) => !!fxOf(u.card, [M.car]).sure || unstoppable(M.car, u.card, u.as);
export const has = (L, key) => L.find((m) => traits(m, key).length) ?? null;
