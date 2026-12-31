// Checks the demo rules: node docs/concept/card/check.mjs [matches]. Two AIs play each other; every card is counted after every play, the
// examples of the design are played again, and the odds shown are compared with what really happens.
import { newMatch, beginPlay, resolve, outlook, clearBall, keeperOf, total, stuck, whyNot } from './rules.js';
import { aiAttack, aiDefence, attackPlans, defencePlans } from './ai.js';
import { cast } from './cast.js';

const COUNT = +(process.argv[2] ?? 200), { home, away } = cast(), must = (a, b) => { if (!a) throw new Error(b); };
for (const T of [home, away]) for (const p of T.men) console.log(p.pos, p.name.padEnd(20), p.style.padEnd(18), Object.entries(p.b).map(([k, v]) => `${k}${v}`).join(' '), '|', p.deck.map((c) => (c.hand ? `${c.hand}${c.v}` : `${c.fam}${c.a}/${c.d}`) + (c.wall ? 'w' : '') + (c.id ? `(${c.name})` : '')).join(' '));

const goals = [0, 0], wins = [0, 0, 0], outs = {};
let shots = 0, plays = 0, ms = 0, worst = 0, golden = 0;
for (let s = 1; s <= COUNT; s++) {
  const M = newMatch(s, home, away);
  for (let i = 0; M.phase === 'play'; i++) {
    must(i < 60, 'endless');
    const P = beginPlay(M);
    must(P.car.hand.length && P.ch.hand.length, 'empty hand');
    const t0 = performance.now(), a = aiAttack(M), d = a && aiDefence(M), dt = performance.now() - t0;
    ms += dt; worst = Math.max(worst, dt);
    if (a) {
      must(!whyNot(M, a), 'plan not allowed'); must(d.length > 0 && d.length <= P.limit, 'too many cards');
      const sum = outlook(P, a, d, keeperOf(M.teams[1 - M.side])).reduce((x, r) => x + r.p, 0);
      must(Math.abs(sum - 1) < 1e-6, `odds add up to ${sum}`);
    } else must(stuck(M), 'no plan although not stuck');
    const e = (a ? resolve(M, a, d) : clearBall(M)).at(-1);
    outs[e.out] = (outs[e.out] ?? 0) + 1; plays++;
    for (const T of M.teams) for (const p of T.men) {
      const all = [...p.hand, ...p.draw, ...p.disc];
      must(all.length === p.deck.length && new Set(all).size === all.length, `cards of ${p.name}: ${all.length} of ${p.deck.length} after ${e.out}`);
      must(p.guts >= 0, 'guts');
    }
  }
  if (M.half === 3) golden++;
  M.score.forEach((v, i) => { goals[i] += v; });
  wins[M.score[0] > M.score[1] ? 0 : M.score[0] < M.score[1] ? 2 : 1]++;
  shots += M.stats[0].shots + M.stats[1].shots;
}
console.log(`\nwin/draw/loss ${wins.join('/')}, goals ${goals.map((x) => (x / COUNT).toFixed(2)).join(' - ')}, shots ${(shots / COUNT).toFixed(1)}, plays ${(plays / COUNT).toFixed(1)}, golden goal ${golden}`);
console.log(outs, `AI ${(ms / plays).toFixed(1)} ms per play, worst ${worst.toFixed(0)}`);

// examples of the design, section 12: [name, attack bonuses, zone, plan, defence bonuses, cards, keeper, guards, expected]
const c = (fam, v, more = {}) => ({ fam, a: v, d: v, reads: 0, ...more }), B = (dri, sho, pas, tac, blk, int) => ({ dri, sho, pas, tac, blk, int }), man = (b, deck = []) => ({ b, deck, guts: 99, setup: 0 });
const keeper = (v) => ({ b: { cat: v, pun: v }, guts: 99, deck: [2, 2, 2, 3, 3, 3, 4, 4].map((x) => ({ hand: 'cat', v: x, reads: 0 })) });
const FW = B(3, 4, 2, 1, 1, 1), MF = B(3, 2, 4, 2, 2, 3), DF = B(2, 2, 2, 3, 4, 3), DC = B(2, 1, 2, 3, 2, 3);
for (const [name, b, z, cards, act, db, dc, kv, what, want] of [
  ['1 dribble and shot', FW, 3, [c('S', 5), c('P', 5)], 'shoot', DF, [c('S', 4), c('P', 4)], 4, 'goal', 0.38],
  ['1 wrong guess', FW, 3, [c('S', 5), c('P', 5)], 'shoot', DF, [c('T', 4), c('T', 3), c('P', 4)], 4, 'goal', 0.56],
  ['2 plain shot', FW, 3, [c('P', 5)], 'shoot', DC, [c('P', 3), c('S', 4), c('T', 4)], 3, 'goal', 0.4],
  ['3 weak shot', B(2, 3, 2, 1, 1, 1), 3, [c('P', 3)], 'shoot', DF, [c('P', 5)], 3, 'lost', 1],
  ['4 pass against an intercept', MF, 2, [c('T', 4)], 'pass', B(2, 2, 2, 2, 1, 2), [c('T', 4), c('S', 4)], 3, 'pass', 0.75],
  ['5.4 of the brief', FW, 3, [c('S', 4), c('P', 5), c('P', 4)], 'shoot', DF, [c('P', 5), c('P', 4), c('T', 4)], 4, 'lost', 0],
  ['10 two tackles', FW, 2, [c('S', 5), c('S', 4), c('P', 5)], 'shoot', MF, [c('S', 5), c('S', 4)], 4, 'goal', 0.25],
]) {
  const res = outlook({ car: man(b), ch: man(db), z, guards: [] }, { cards, act, to: act === 'pass' ? { p: man(FW), z: 3, marker: null } : null }, dc, keeper(kv)), got = total(res, what);
  must(Math.abs(got - want) < 0.012, `${name}: ${what} ${got.toFixed(3)}, the design says ${want}`);
}
console.log('examples of the design: as written');

// the odds shown against 1500 real plays each
let gap = 0;
for (let k = 0; k < 12; k++) {
  const make = () => { const M = newMatch(900 + k, home, away); for (let i = 0; i <= k % 6; i++) { beginPlay(M); const a = aiAttack(M); if (a) resolve(M, a, aiDefence(M)); else clearBall(M); } beginPlay(M); return M; };
  const M0 = make(), L = attackPlans(M0, M0.play.car, M0.play.car.hand), D = defencePlans(M0.play.ch, M0.play.ch.hand, M0.play.limit), i = (k * 7) % L.length, j = (k * 3) % D.length, n = {};
  if (!L.length) continue;
  const want = outlook(M0.play, L[i], D[j], keeperOf(M0.teams[1 - M0.side]));
  for (let q = 0; q < 1500; q++) {
    const M = make(), a = attackPlans(M, M.play.car, M.play.car.hand)[i], d = defencePlans(M.play.ch, M.play.ch.hand, M.play.limit)[j];
    M.rng.next = Math.random;
    for (const T of M.teams) for (const p of T.men) if (p !== M.play.car && p !== M.play.ch) { p.draw = [...p.draw, ...p.disc].map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]); p.disc = []; }
    const o = resolve(M, a, d).at(-1).out, w = { rebound: 'save', wide: 'save' }[o] ?? o;
    n[w] = (n[w] ?? 0) + 1;
  }
  for (const o of ['goal', 'save', 'lost', 'block', 'pass', 'wall', 'keep']) { const x = Math.abs(total(want, o) - (n[o] ?? 0) / 1500); gap = Math.max(gap, x); if (x > 0.05) console.log('differs', k, L[i].act, o, total(want, o).toFixed(3), ((n[o] ?? 0) / 1500).toFixed(3)); }
}
console.log(`largest gap between shown and real odds: ${(gap * 100).toFixed(1)} points`);
