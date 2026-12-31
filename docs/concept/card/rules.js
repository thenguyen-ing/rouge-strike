// DEMO of the card mode: the rules of one match (docs/card-mode/CARD_MODE_DESIGN.md, sections 4 to 7). Pure: no drawing, no sound,
// randomness only from the seeded generator. A side is 0 (you) or 1 (them); zones 1..4 count in the direction of the side on the ball.
import { makeRng } from '../../../src/rng.js';

export const N = {
  hand: 5, play: 3, redraw: 2, perHalf: 10, golden: 4, mercy: 4,
  defence: { 1: 1, 2: 2, 3: 3, 4: 3 }, late: 1, // cards the challenger may play, and how many fewer when he comes late
  tie: 0.45, step: 0.15, cap: 0.92, // chance of the attack at equal Power, per point; the last word of the keeper
  support: 2, pair: 2, drain: 2, backup: 1, // a second counter of the same kind; two Intercepts against a dribble; a ball that was touched
  run: 2, runSkill: 4, wall: 2, plain: 4, bare: 2, keeperPlain: 3, range: { 2: -3, 3: -1, 4: 0 }, read: 3, rest: 0.4,
};
export const LOST = { 1: 3, 2: 2, 3: 1, 4: 1 }; // where the other side starts when the ball is lost in this zone
export const ACT = { S: 'dribble', P: 'shoot', T: 'pass' }, DEF = { S: 'tackle', P: 'block', T: 'intercept' };
const A_KEY = { S: 'dri', P: 'sho', T: 'pas' }, D_KEY = { S: 'tac', P: 'blk', T: 'int' };
const FIRST = { 1: ['FW', 'MF', 'DF'], 2: ['MF', 'DF', 'FW'], 3: ['DF', 'MF', 'FW'], 4: ['DF', 'MF', 'FW'] };

export const chance = (m) => Math.max(0, Math.min(1, Math.round((N.tie + N.step * m) * 100) / 100));
const last = (m) => Math.min(N.cap, chance(m));

// ---- cards ----
export const isSkill = (c, side) => !!c.guts && c.side === side;
export const canPay = (p, c) => p.guts >= c.guts;
export const bonusOf = (p, c, side) => p.b[(side === 'a' ? A_KEY : D_KEY)[c.fam]];
export function faceOf(p, c, side) {
  if (!isSkill(c, side)) return c[side];
  return canPay(p, c) ? c[side] - Math.min(N.read, c.reads) : Math.min(N.plain, c[side]);
}
export const powerOf = (p, c, side) => faceOf(p, c, side) + bonusOf(p, c, side);

// ---- a match ----
export function newMatch(seed, home, away, { perHalf = N.perHalf } = {}) {
  let uid = 0;
  const rng = makeRng(seed), man = (p) => ({ ...p, deck: p.deck.map((c) => ({ ...c, uid: ++uid, reads: 0 })), hand: [], disc: [], out: 0, touched: false, setup: 0, guts: p.maxGuts });
  const M = {
    rng, perHalf, teams: [home, away].map((T) => ({ ...T, men: T.men.map(man) })), score: [0, 0], half: 1, n: 0, side: rng.next() < 0.5 ? 0 : 1,
    car: null, z: 2, late: 0, backs: 0, phase: 'play', habit: [[], []], goals: [], stats: [0, 1].map(() => ({ shots: 0, plays: 0, passes: 0, dribbles: 0, won: 0 })),
  };
  M.first = M.side;
  for (const T of M.teams) for (const p of T.men) p.draw = mix(rng, p.deck.slice());
  kickOff(M, M.side);
  return M;
}
function mix(rng, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const keeperOf = (T) => T.men[0];
export const outfield = (T) => T.men.slice(1);
const top = (M, p) => { if (!p.draw.length) { p.draw = mix(M.rng, p.disc); p.disc = []; } return p.draw.pop(); };
function drawTo(M, p, n) { const got = []; while (n-- > 0 && p.hand.length < N.hand) { const c = top(M, p); if (!c) break; p.hand.push(c); got.push(c); } return got; }

// The ball changes hands: nobody keeps his cards, nobody is late or beaten any more.
function fresh(M) { M.late = 0; M.backs = 0; for (const T of M.teams) for (const p of T.men) { p.disc.push(...p.hand); p.hand = []; p.out = 0; p.touched = false; p.setup = 0; } }
function give(M, side, car, z) { fresh(M); M.side = side; M.car = car; M.z = z; }
function kickOff(M, side) { const T = M.teams[side]; give(M, side, outfield(T).find((p) => p.pos === 'MF') ?? T.men[1], 2); }

// Who may be found by a pass, and where the ball then is (before a dribble in the same play is added).
function matesOf(M) {
  const { z, car } = M;
  return outfield(M.teams[M.side]).filter((p) => p !== car).map((p) => {
    const d = p.pos === 'FW' ? (car.pos === 'FW' && z < 3 ? 0 : 1) : p.pos === 'MF' ? (z === 1 ? 1 : 0) : -1;
    return { p, z: Math.max(1, Math.min(4, z + d)), back: d < 0, marker: null };
  }).sort((a, b) => b.z - a.z || b.p.b.sho - a.p.b.sho);
}

// Starts a play: hands are filled, places are taken, one card of each hand is seen. Everything the screen and the AI may know is in M.play.
export function beginPlay(M) {
  const D = M.teams[1 - M.side], { z, car } = M;
  const free = outfield(D).filter((p) => !p.out), order = FIRST[z];
  const pool = (free.length ? free : outfield(D)).slice().sort((a, b) => order.indexOf(a.pos) - order.indexOf(b.pos));
  const [ch, ...rest] = pool, mates = matesOf(M), guards = [];
  for (const p of rest) {
    if (p.pos === 'DF' && z >= 3) guards.push(p);
    else if (p.pos === 'FW' && z > 1) continue;
    else { const m = mates.find((q) => !q.marker && !q.back && q.z >= z); if (m) m.marker = p; }
  }
  const got = { car: drawTo(M, car, car.touched ? N.redraw : N.hand), ch: drawTo(M, ch, ch.touched ? N.redraw : N.hand) };
  car.touched = ch.touched = true;
  const limit = Math.max(1, N.defence[z] - (M.late ? N.late : 0)) + (M.backs >= 2 ? 1 : 0);
  const see = (p) => p.hand[Math.floor(M.rng.next() * p.hand.length)] ?? null;
  M.play = { side: M.side, z, car, ch, guards, mates, limit: Math.min(N.play, limit), late: !!M.late, seen: { car: see(car), ch: see(ch) }, got };
  return M.play;
}

// ---- what may be played ----
// A plan of the attack: { cards, act: 'shoot' | 'pass' | 'wall' | null, to: mate or null }. Cards of Speed are dribbles.
export const parts = (plan) => ({ runs: plan.cards.filter((c) => c.fam === 'S'), ends: plan.cards.filter((c) => c.fam !== 'S') });
export function whyNot(M, plan) {
  const { runs, ends } = parts(plan), { z } = M.play;
  if (!plan.cards.length) return 'Choose your cards';
  if (plan.cards.length > N.play) return 'Three cards at most';
  if (new Set(ends.map((c) => c.fam)).size > 1) return 'Shoot or pass, not both';
  if (plan.act === 'shoot') {
    const at = Math.min(4, z + (runs.length ? 1 : 0));
    if (at < 2 || (at === 2 && ends.some((c) => !c.long))) return runs.length ? 'Still too far to shoot' : z === 2 ? 'Too far: dribble first' : 'Too far to shoot';
  }
  if ((plan.act === 'pass' || plan.act === 'wall') && !plan.to) return 'Choose who gets the ball';
  if (plan.act === 'wall' && (!ends.some((c) => c.wall) || !canWall(M, plan.to))) return 'No 1-2 with a man behind the ball';
  return null;
}
export const canWall = (M, m) => !!m && m.p.pos !== 'DF' && m.z >= M.play.z;
export const stuck = (M) => M.play.z <= 2 && M.play.car.hand.every((c) => c.fam === 'P' && !(c.long && M.play.z === 2));

// ---- the exchange ----
// Both sides turn their cards over. Returns the list of what happens, for the screen, and changes the match.
export function resolve(M, plan, dcards) {
  const { car, ch, guards, z: z0 } = M.play, A = M.teams[M.side], B = M.teams[1 - M.side], ev = [], used = new Set(), st = M.stats[M.side];
  const roll = (p) => M.rng.next() < p, say = (e) => { ev.push(e); return e; };
  let z = z0;
  st.plays++;
  const pay = (p, c, side) => { if (used.has(c)) return; used.add(c); if (isSkill(c, side) && canPay(p, c)) { p.guts -= c.guts; c.paid = true; } };
  const by = (p, side) => (a, b) => powerOf(p, b, side) - powerOf(p, a, side);
  const left = Object.fromEntries(['S', 'P', 'T'].map((f) => [f, dcards.filter((c) => c.fam === f).sort(by(ch, 'd'))]));
  let counter = false;
  // one card of the attack against what is left of its counter
  const clash = (kind, c, a, skill, fam, pair = false) => {
    const e = { t: 'clash', kind, card: c, a, defs: [], d: null, win: true, p: 1, skill, z };
    pay(car, c, 'a');
    while (left[fam].length && (!e.defs.length || chance(a - e.d) > 0.5)) {
      const q = left[fam].shift(), v = powerOf(ch, q, 'd');
      if (isSkill(q, 'd') && canPay(ch, q)) { counter = true; e.dskill = q; }
      e.d = e.defs.length ? e.d + N.support : v; e.defs.push(q); pay(ch, q, 'd');
    }
    if (!e.defs.length && pair && left.T.length >= 2) {
      const two = left.T.splice(0, 2); e.d = powerOf(ch, two[0], 'd') - N.pair; e.pair = true; e.defs = two;
      for (const q of two) { if (isSkill(q, 'd') && canPay(ch, q)) counter = true; pay(ch, q, 'd'); }
    }
    if (e.defs.length) { e.p = chance(a - e.d); e.win = roll(e.p); }
    return say(e);
  };
  const flip = (p) => { const c = top(M, p); p.disc.push(c); return c; };
  const finish = (o) => { end(M, o, ev, plan, dcards, counter); return ev; };

  const { runs, ends } = parts(plan);
  let boost = 0;
  // the strength of every card is settled before the first one is paid for
  const Q = [...runs, ...ends].map((c) => ({ c, v: powerOf(car, c, 'a'), hot: isSkill(c, 'a') && canPay(car, c) })).sort((a, b) => b.v - a.v);
  for (const { c, v, hot } of Q.filter((q) => q.c.fam === 'S')) {
    st.dribbles++;
    const e = clash('dribble', c, v, hot, 'S', true);
    if (!e.win) return finish({ out: 'lost', by: ch, z, how: 'dribble' });
    if (!e.defs.length && left.P.length) say({ t: 'dodge', card: left.P.shift() });
    if (z === z0 && z < 4) z++;
    boost = Math.max(boost, hot ? N.runSkill : N.run);
    counter = false;
  }
  if (!plan.act) return finish({ out: 'keep', z });
  const to = plan.to;
  let extra = boost + (plan.act === 'shoot' ? car.setup : 0);
  if (plan.act === 'wall') {
    const c = flip(to.p), hit = c.fam === 'T';
    say({ t: 'partner', who: to.p, card: c, hit });
    if (hit) extra += N.wall;
  }
  if (plan.act === 'shoot') st.shots++; else st.passes++;
  const fam = plan.act === 'shoot' ? 'P' : 'T', ok = [];
  let touched = false, curve = 0, wobble = 0, setup = 0;
  for (const { c, v, hot } of Q.filter((q) => q.c.fam !== 'S')) {
    const e = clash(plan.act, c, v + extra, hot, fam);
    if (!e.win) continue;
    ok.push(e.a); touched ||= e.defs.length > 0;
    if (hot) { curve = Math.max(curve, c.curve ?? 0); wobble = Math.max(wobble, c.wobble ?? 0); setup = Math.max(setup, c.setup ?? 0); }
  }
  if (!ok.length) return finish({ out: 'lost', by: ch, z, how: plan.act });
  counter = false;
  let w = Math.max(...ok) + N.backup * (ok.length - 1) - (touched ? N.drain : 0);
  say({ t: 'away', act: plan.act, w, touched, spare: ok.length - 1, z });

  if (plan.act !== 'shoot') {
    if (to.marker) {
      const m = to.marker, c = flip(m), hit = c.fam === 'T', d = (hit ? faceOf(m, c, 'd') : N.bare) + m.b.int;
      if (hit && isSkill(c, 'd') && canPay(m, c)) { m.guts -= c.guts; c.reads++; }
      const p = chance(w - d), win = roll(p);
      say({ t: 'flip', role: 'marker', who: m, card: c, hit, a: w, d, p, win });
      if (!win) return finish({ out: 'lost', by: m, z, how: 'cut' });
    }
    if (plan.act === 'wall') return finish({ out: 'wall', z: Math.min(4, z + 1), mate: to.p });
    return finish({ out: 'pass', z: Math.max(1, Math.min(4, to.z + z - z0)), to: to.p, open: !to.marker, back: to.back, setup });
  }
  const range = N.range[z];
  if (range) { w += range; ev.at(-1).range = range; ev.at(-1).w = w; }
  for (const g of guards) {
    const c = flip(g), hit = c.fam === 'P', d = (hit ? faceOf(g, c, 'd') : N.bare) + g.b.blk - curve;
    if (hit && isSkill(c, 'd') && canPay(g, c)) { g.guts -= c.guts; c.reads++; }
    const p = chance(w - d), win = roll(p), close = win && w - d <= 2;
    say({ t: 'flip', role: 'guard', who: g, card: c, hit, a: w, d, p, win, close });
    if (!win) return finish({ out: 'block', by: g });
    if (close) w -= N.drain;
  }
  if (w <= 2) return finish({ out: 'wide' });
  const K = keeperOf(B), two = [];
  if (K.draw.length < 2) { K.draw = [...mix(M.rng, K.disc), ...K.draw]; K.disc = []; }
  for (let i = 0; i < 2; i++) { const c = K.draw.pop(); two.push({ c, v: keeperFace(K, c) + K.b[c.hand] - wobble }); }
  K.disc.push(...two.map((q) => q.c));
  const best = two.slice().sort((a, b) => b.v - a.v || (a.c.hand === 'cat' ? -1 : 1))[0];
  const paid = best.c.guts && canPay(K, best.c);
  if (paid) { K.guts -= best.c.guts; best.c.reads++; }
  const p = last(w - best.v), goal = roll(p);
  say({ t: 'keeper', who: K, two: two.map((q) => ({ ...q, best: q === best })), skill: paid ? best.c : null, a: w, d: best.v, p, win: goal, hand: best.c.hand });
  if (goal) return finish({ out: 'goal' });
  const second = best.c.hand === 'pun' ? outfield(A).find((q) => q.pos === 'FW' && q !== car) : null;
  return finish(second ? { out: 'rebound', to: second } : { out: 'save', hand: best.c.hand });
}
export const keeperFace = (K, c) => (!c.guts ? c.v : canPay(K, c) ? c.v - Math.min(N.read, c.reads) : N.keeperPlain);

// What the result does to the match: cards away, ball, clock.
function end(M, o, ev, plan, dcards, counter) {
  const { car, ch } = M.play, side = M.side, B = M.teams[1 - side];
  for (const [p, list] of [[car, plan.cards], [ch, dcards]]) for (const c of list) {
    p.hand.splice(p.hand.indexOf(c), 1); p.disc.push(c);
    if (c.paid) { c.reads++; delete c.paid; }
  }
  const kind = plan.act === 'wall' ? 'pass' : plan.act ?? 'dribble', H = M.habit[side];
  H.push(plan.cards.some((c) => c.fam === 'S') && kind !== 'dribble' ? `dribble ${kind}` : kind);
  if (H.length > 5) H.shift();
  car.setup = 0;
  for (const T of M.teams) for (const p of T.men) if (p.out) p.out--;
  const e = { t: 'end', ...o, side, car, before: M.score.slice(), was: { half: M.half, n: M.n } };
  if (o.out === 'keep' || o.out === 'wall' || o.out === 'pass') {
    ch.out = 1; M.z = o.z; M.late = o.out === 'wall' || o.open ? 1 : 0; M.backs = o.back ? M.backs + 1 : 0;
    if (o.to) { M.car = o.to; o.to.setup = o.setup ?? 0; }
  } else if (o.out === 'rebound') { M.car = o.to; M.z = 3; M.late = 0; M.backs = 0; } else if (o.out === 'goal') {
    M.score[side]++; M.goals.push({ side, who: car.name, n: M.n + 1, half: M.half }); kickOff(M, 1 - side);
  } else {
    M.stats[1 - side].won++;
    e.counter = o.out === 'lost' && counter;
    const from = o.out === 'lost' ? Math.min(3, LOST[o.z] + (counter ? 1 : 0)) : 1;
    give(M, 1 - side, o.by ?? outfield(B).filter((p) => p.pos !== 'FW').sort((a, b) => b.b.pas - a.b.pas)[0] ?? B.men[1], from);
  }
  M.n++;
  e.score = M.score.slice();
  const gap = Math.abs(M.score[0] - M.score[1]);
  if (gap >= N.mercy) { M.phase = 'over'; e.stop = 'mercy'; } else if (M.half === 3) { if (gap || M.n >= N.golden) M.phase = 'over'; } else if (M.n >= M.perHalf) {
    if (M.half === 1) { nextHalf(M, 2, 1 - M.first); e.stop = 'half'; } else if (gap) M.phase = 'over'; else { nextHalf(M, 3, M.rng.next() < 0.5 ? 0 : 1); e.stop = 'golden'; }
  }
  e.over = M.phase === 'over';
  ev.push(e);
}
function nextHalf(M, half, side) {
  M.half = half; M.n = 0;
  for (const T of M.teams) for (const p of T.men) {
    p.guts = Math.min(p.maxGuts, p.guts + Math.round(p.maxGuts * N.rest));
    p.hand = []; p.disc = []; p.draw = mix(M.rng, p.deck.slice());
    for (const c of p.deck) c.reads = Math.max(0, c.reads - 1);
  }
  kickOff(M, side);
}
// A hand full of shots far from the goal: hit it away.
export function clearBall(M) { const c = M.play.car.hand[0], ev = []; end(M, { out: 'lost', by: M.play.ch, z: M.play.z, how: 'clear' }, ev, { cards: c ? [c] : [], act: null }, [], false); return ev; }

// ---- odds: every result of two plans with its chance, without touching the match ----
// The flips of the men beside the ball are averaged over their decks.
const flipDist = (p, fam, plus) => { const D = new Map(), k = 1 / p.deck.length; for (const c of p.deck) { const v = (c.fam === fam ? faceOf(p, c, 'd') : N.bare) + plus; D.set(v, (D.get(v) ?? 0) + k); } return D; };
export function outlook(x, plan, dcards, K) {
  const { car, ch, z: z0, guards } = x, res = [], out = (p, o) => { if (p > 1e-9) res.push({ p, ...o }); };
  const { runs, ends } = parts(plan), desc = (a, b) => b - a, val = (f) => dcards.filter((c) => c.fam === f).map((c) => powerOf(ch, c, 'd')).sort(desc);
  const skillD = (f) => dcards.some((c) => c.fam === f && isSkill(c, 'd') && canPay(ch, c));
  const clash = (a, own, alt, pair, cb) => {
    if (own.length) {
      let i = 0, d = own[0];
      while (chance(a - d) > 0.5 && i + 1 < own.length) { i++; d += N.support; }
      const p = chance(a - d), rest = own.slice(i + 1);
      if (p < 1) cb(1 - p, false, true, rest, alt);
      if (p > 0) cb(p, true, true, rest, alt);
    } else if (pair && alt.length >= 2) {
      const p = chance(a - (alt[0] - N.pair)), rest = alt.slice(2);
      if (p < 1) cb(1 - p, false, true, own, rest);
      if (p > 0) cb(p, true, true, own, rest);
    } else cb(1, true, false, own, alt);
  };
  const R = runs.map((c) => powerOf(car, c, 'a')).sort(desc), hotRun = runs.some((c) => isSkill(c, 'a') && canPay(car, c)), boost = R.length ? (hotRun ? N.runSkill : N.run) : 0;
  const E = ends.map((c) => ({ v: powerOf(car, c, 'a'), c, hot: isSkill(c, 'a') && canPay(car, c) })).sort((a, b) => b.v - a.v);
  const run = (i, p, T, B, I, z) => {
    if (i === R.length) { finish(p, B, I, z); return; }
    clash(R[i], T, I, true, (q, ok, met, T2, I2) => (ok ? run(i + 1, p * q, T2, met ? B : B.slice(1), I2, Math.min(4, z0 + 1)) : out(p * q, { out: 'lost', z, counter: skillD('S') })));
  };
  const finish = (p, B, I, z) => {
    if (!plan.act) { out(p, { out: 'keep', z }); return; }
    const shoot = plan.act === 'shoot', hits = plan.act === 'wall' ? plan.to.p.deck.filter((c) => c.fam === 'T').length / plan.to.p.deck.length : 0;
    for (const [q, plus] of plan.act === 'wall' ? [[hits, N.wall], [1 - hits, 0]] : [[1, shoot ? car.setup : 0]]) if (q > 0) strike(0, p * q, shoot ? B : I, boost + plus, [], false, z);
  };
  const strike = (i, p, own, plus, ok, touched, z) => {
    if (i < E.length) { clash(E[i].v + plus, own, [], false, (q, win, met, rest) => strike(i + 1, p * q, rest, plus, win ? [...ok, E[i]] : ok, touched || (win && met), z)); return; }
    if (!ok.length) out(p, { out: 'lost', z, counter: skillD(plan.act === 'shoot' ? 'P' : 'T') });
    else away(p, Math.max(...ok.map((e) => e.v)) + plus + N.backup * (ok.length - 1) - (touched ? N.drain : 0), z, ok);
  };
  const away = (p, w, z, ok) => {
    const most = (k) => Math.max(0, ...ok.map((e) => (e.hot ? e.c[k] ?? 0 : 0)));
    if (plan.act !== 'shoot') {
      const { to } = plan, o = plan.act === 'wall' ? { out: 'wall', z: Math.min(4, z + 1) } : { out: 'pass', z: Math.max(1, Math.min(4, to.z + z - z0)), to: to.p, open: !to.marker, setup: most('setup') };
      if (!to.marker) { out(p, o); return; }
      let win = 0;
      for (const [v, q] of flipDist(to.marker, 'T', to.marker.b.int)) win += q * chance(w - v);
      out(p * win, o); out(p * (1 - win), { out: 'lost', z });
      return;
    }
    let D = new Map([[w + (N.range[z] ?? -99), p]]);
    for (const g of guards) {
      const next = new Map(), F = flipDist(g, 'P', g.b.blk - most('curve'));
      for (const [a, q] of D) for (const [d, f] of F) { const c = chance(a - d), k = a - d <= 2 ? a - N.drain : a; out(q * f * (1 - c), { out: 'block' }); if (c) next.set(k, (next.get(k) ?? 0) + q * f * c); }
      D = next;
    }
    const wob = most('wobble'), V = K.deck.map((c) => keeperFace(K, c) + K.b[c.hand] - wob).sort((a, b) => a - b), n = V.length;
    for (const [a, q] of D) {
      if (a <= 2) { out(q, { out: 'save' }); continue; }
      let g = 0;
      V.forEach((v, i) => { g += ((2 * i) / (n * (n - 1))) * last(a - v); });
      out(q * g, { out: 'goal' }); out(q * (1 - g), { out: 'save' });
    }
  };
  run(0, 1, val('S'), val('P'), val('T'), z0);
  return res;
}
export const total = (res, ...what) => res.reduce((s, r) => s + (what.includes(r.out) ? r.p : 0), 0);
