// The order of a face-off: a tackle comes before what the man on the ball has chosen, intercept and block after it. Who resists with what,
// what a ball loses on its way, and that nobody is punished for an action that was never resolved.
import test from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, chooseStarter, startMatch } from '../src/engine/run.js';
import { step, beginBattle, makeCtx, evaluate, passCutters, LET_GO } from '../src/engine/match.js';
import { estimateAttack, estimateDefense } from '../src/engine/preview.js';
import { syncZone, dist, FW } from '../src/engine/field.js';
import { STUN, STUN_LANE } from '../src/engine/rules.js';
import { makeAnim, frame } from '../src/ui/match_anim.js';

const FLAT = { dri: 10, sho: 10, pas: 10, tac: 10, blk: 10, int: 10, spd: 10, pow: 10, tec: 10 };
// `side` has the ball: his midfielder 2 at 60 (attack progress), face to face with defender 1 four units ahead; mate 3 on his flank, mate 4
// further up. Everybody has the same stats and no skills, the others are out of the way.
function duel({ side = 'home', atk = {}, def = {}, p = 60, foes = {} } = {}) {
  const run = newRun(1);
  chooseStarter(run, 0);
  run.node = run.map.floors[0][0];
  const m = startMatch(run), opp = side === 'home' ? 'away' : 'home', X = (v) => (side === 'home' ? v : FW - v);
  m.live = m.noFouls = m.noSet = m.noRecv = true;
  for (const T of [m.home, m.away]) T.field.forEach((q, i) => { q.skills = []; q.fit = 1; if (i) q.stats = { ...FLAT }; });
  Object.assign(m[side].field[2].stats, atk);
  Object.assign(m[opp].field[1].stats, def);
  Object.assign(m, { poss: side, carrier: 2 });
  const put = (s, i, x, y) => Object.assign(m.f.p[s][i], { x: X(x), y, stun: 0 });
  put(side, 0, 3, 16); put(side, 1, 20, 16); put(side, 2, p, 16); put(side, 3, p - 2, 30); put(side, 4, Math.min(92, p + 24), 16);
  put(opp, 0, 97, 16); put(opp, 1, p + 4, 16); put(opp, 2, 8, 2); put(opp, 3, 8, 30); put(opp, 4, 8, 20);
  for (const [i, [x, y]] of Object.entries(foes)) put(opp, Number(i), x, y);
  syncZone(m);
  return { m, opp, X };
}
// one exchange against `counter`; `aim` in attack progress
function play(seed, choice, counter, setup = {}) {
  const d = duel(setup), { m, X } = d, rng = makeRng(seed);
  beginBattle(m, rng, 1);
  const atk = choice.aim ? { ...choice, aim: { x: X(choice.aim.x), y: choice.aim.y } } : choice;
  const who = 1;
  if (m.poss === 'away') m.pending = { atk, fake: 'long', roll: 0 };
  const guts = m[d.opp].field[1].guts, was = { ...m.f.p[d.opp][1] };
  let res;
  if (m.poss === 'away') res = step(m, { cmd: counter }, rng);
  else { m.away.aiSmart = 0; m.home.mods = { ...m.home.mods, flag: (k) => k === 'unread' }; res = forced(m, atk, counter, rng); }
  return { ...d, res, who, spent: guts - m[d.opp].field[1].guts, was, man: m.f.p[d.opp][1], car: m.f.p[m.poss] };
}
// the AI guesses its counter: roll until it is the one the test is about
function forced(m, atk, counter, rng) {
  m.away.aiSmart = m.away.iq = 0; // no thinking: one third each
  let k = 0;
  const loaded = { ...rng, next: rng.next, chance: rng.chance, int: rng.int, range: rng.range };
  loaded.next = () => (k++ === 0 ? { tackle: 0.1, intercept: 0.5, block: 0.9 }[counter] : rng.next());
  loaded.chance = (p) => (p === 0 ? false : rng.next() < p);
  const res = step(m, atk, loaded);
  assert.equal(res.defCmd, counter);
  return res;
}
const BEHIND = { cmd: 'pass', aim: { x: 80, y: 30 } }; // on the other side of him
const WIDE = { 1: [65.5, 12] }; // 6.4 units off that line, further than he could just stretch
const CHOICES = { pass: BEHIND, long: { cmd: 'long', aim: { x: 84, y: 16 } }, wall: { cmd: 'wall', target: 3 }, shoot: { cmd: 'shoot' } };
const SIDES = ['home', 'away'];
const share = (n, f) => { let k = 0; for (let s = 0; s < n; s++) if (f(s)) k++; return k / n; };

test('TACKLE is resolved first against a pass, a long pass, a 1-2 and a shot: won = interrupted, lost = the action goes on', slow, () => {
  for (const side of SIDES) for (const [cmd, choice] of Object.entries(CHOICES)) {
    const seen = { won: 0, lost: 0 };
    for (let s = 0; s < 150; s++) {
      const { m, opp, res, man, who } = play(s, choice, 'tackle', { side, p: 66, def: { tac: 13 } });
      assert.ok(res.tackle && res.tackle.who === who, `${side} ${cmd}: never skipped`);
      assert.equal(m.turn, 1, 'one turn, resolved once');
      if (!res.tackle.beaten) {
        seen.won++;
        assert.equal(res.outcome, 'tackled');
        assert.ok(!res.path && !res.shot && !res.goal && !res.duels.length && !res.near.length, 'the ball was never played');
        assert.deepEqual([m.poss, m.carrier], [opp, who]);
        assert.equal(m.f.p[side][2].stun, STUN);
        assert.equal(man.stun, 0);
      } else {
        seen.lost++;
        assert.ok({ pass: ['pass_ok', 'pass_fail'], long: ['pass_ok', 'pass_fail'], wall: ['wall_ok'], shoot: ['shot_goal', 'shot_saved', 'shot_rebound', 'shot_blocked', 'shot_miss'] }[cmd].includes(res.outcome), `${cmd}: ${res.outcome}`);
        assert.equal(res.cmd, cmd);
        assert.notEqual(res.cutIdx, who);
        assert.ok(!res.near.some((o) => o.idx === who) && !res.duels.some((o) => o.idx === who), 'one attempt, not two');
        if (!['shot_goal', 'shot_saved', 'shot_miss'].includes(res.outcome)) assert.equal(man.stun, STUN); // (these three put everybody back on his place)
      }
    }
    assert.ok(seen.won > 5 && seen.lost > 40, `${side} ${cmd} ${JSON.stringify(seen)}`);
  }
});

test('a dribble keeps its own duel: Dribble against Tackle, no second roll', () => {
  const won = (atk) => share(300, (s) => { const { res } = play(s, { cmd: 'dribble' }, 'tackle', { atk }); assert.equal(res.tackle, null); assert.ok(['dribble_ok', 'dribble_fail'].includes(res.outcome)); return res.outcome === 'dribble_ok'; });
  const good = won({ dri: 14 }), bad = won({ dri: 6 });
  assert.ok(good > bad + 0.4, `${good} ${bad}`);
  assert.ok(Math.abs(won({ dri: 10, pas: 1, sho: 1 }) - won({ dri: 10, pas: 14, sho: 14 })) < 1e-9);
});

test('against a tackle everybody resists with the stat of his own command, never with Dribble', () => {
  const tackled = (cmd, atk, partner) => {
    const { m, X } = duel({ atk, p: 66 }), c = CHOICES[cmd];
    if (partner) Object.assign(m.home.field[3].stats, partner);
    m.eng = 1;
    const ctx = makeCtx(m, 'home', c.aim ? { ...c, aim: { x: X(c.aim.x), y: c.aim.y } } : c, { cmd: 'tackle', who: 1 }), rng = makeRng(3);
    return share(3000, () => evaluate(ctx, rng).outcome === 'tackled');
  };
  for (const [cmd, main] of [['pass', 'pas'], ['long', 'pas'], ['wall', 'pas'], ['shoot', 'sho']]) {
    assert.equal(tackled(cmd, { dri: 1 }), tackled(cmd, { dri: 14 }), `${cmd}: Dribble does not count`);
    assert.ok(tackled(cmd, { dri: 1, [main]: 14 }) < 0.12, `${cmd}: a poor dribbler who is good at it gets it away`);
    assert.ok(tackled(cmd, { dri: 14, [main]: 5 }) > tackled(cmd, { dri: 1, [main]: 14 }) + 0.25, cmd);
    assert.ok(tackled(cmd, { tec: 4 }) > tackled(cmd, { tec: 18 }), `${cmd}: Technique counts`);
  }
  assert.equal(tackled('shoot', { pas: 1 }), tackled('shoot', { pas: 14 }));
  assert.ok(tackled('wall', {}, { pas: 4 }) > tackled('wall', {}, { pas: 14 }), 'a 1-2 needs two');
});

test('a tackler who is too far away has no tackle, and a foul is only whistled when he got there first', () => {
  const { m } = duel({ p: 60, foes: { 1: [75, 16] } });
  assert.equal(makeCtx(m, 'home', BEHIND, { cmd: 'tackle', who: 1 }).tackle, false);
  let fouls = 0;
  for (let s = 0; s < 400; s++) {
    const d = duel({ side: 'away' });
    d.m.noFouls = false;
    beginBattle(d.m, makeRng(s), 1);
    d.m.pending = { atk: { cmd: 'pass', target: 4 }, fake: 'long', roll: 0 };
    const res = step(d.m, { cmd: 'tackle' }, makeRng(s));
    if (!res.foul) continue;
    fouls++;
    assert.equal(res.tackle.beaten, false);
  }
  assert.ok(fouls > 3);
});

test('INTERCEPT goes after a pass that is played past the defender: a chance, not a certainty, and better hands help', slow, () => {
  for (const side of SIDES) {
    const cut = (def) => share(250, (s) => {
      const { res, man } = play(s, BEHIND, 'intercept', { side, def, foes: WIDE });
      const o = res.near.find((n) => n.idx === 1);
      assert.ok(o && !res.short, 'he always gets his attempt');
      if (!o.caught && res.outcome === 'pass_ok') { assert.equal(man.stun, STUN_LANE); assert.ok(res.path, 'the ball goes on'); }
      return res.cutIdx === 1 && res.why === 'cut';
    });
    const plain = cut({}), good = cut({ int: 14, tec: 14 }), poor = cut({ int: 5 });
    assert.ok(plain > 0.01 && plain < 0.6, `${side} ${plain}`);
    assert.ok(good > plain + 0.15 && poor <= plain, `${side} ${poor} ${plain} ${good}`);
  }
  // the same ball, the same spot: BLOCK does not read it
  assert.equal(share(200, (s) => play(s, BEHIND, 'block', { side: 'away', foes: WIDE }).res.why === 'cut'), 0);
});

test('nobody intercepts from anywhere: only ahead of the passer, within reach, and never a man who is not in the face-off', () => {
  const at = (x, y, lunge) => {
    const { m } = duel({ foes: { 1: [x, y] } });
    return passCutters(m, 'home', { x: 60, y: 16 }, { x: 90, y: 16 }, false, 1, lunge).map((o) => o.j);
  };
  assert.deepEqual(at(64, 21, true), [1]);
  assert.deepEqual(at(64, 21, false), []);
  assert.deepEqual(at(64, 27, true), [], 'too far to the side');
  assert.deepEqual(at(57, 16, true), [], 'behind him');
  const { m } = duel({ foes: { 1: [78, 23] } }); // 18 units away: near the line, but in no face-off
  assert.equal(makeCtx(m, 'home', BEHIND, { cmd: 'intercept', who: 1 }).faced, false);
  const grip = (y) => passCutters(duel({ foes: { 1: [64, y] } }).m, 'home', { x: 60, y: 16 }, { x: 90, y: 16 }, false, 1, true)[0].grip;
  assert.ok(grip(16) > grip(19) && grip(19) > grip(21) && grip(21) > grip(23));
});

test('a defender whose action could not reach the ball is not stunned: it says so, costs no skill and he needs a moment', () => {
  const away = { cmd: 'pass', aim: { x: 40, y: 28 } }; // back, away from him
  for (const [counter, choice] of [['intercept', away], ['block', away], ['block', BEHIND]]) for (let s = 0; s < 40; s++) {
    const d = duel({ side: 'away', foes: WIDE });
    d.m.home.field[1].skills = ['sixth_sense', 'iron_wall'];
    beginBattle(d.m, makeRng(s), 1);
    d.m.pending = { atk: { ...choice, aim: { x: d.X(choice.aim.x), y: choice.aim.y } }, fake: 'long', roll: 0 };
    const guts = d.m.home.field[1].guts, res = step(d.m, { cmd: counter }, makeRng(s));
    assert.deepEqual([res.short.who, res.short.cmd], [1, counter]);
    if (res.outcome === 'pass_ok') assert.deepEqual([d.m.f.p.home[1].x, d.m.f.p.home[1].y], [res.short.to.x, res.short.to.y], 'and he stays where that took him');
    assert.ok(res.lines.some((l) => l.includes('cannot get to it')));
    assert.equal(res.dSkillId, null);
    assert.ok(guts - d.m.home.field[1].guts <= 3);
    assert.equal(d.m.f.p.home[1].stun, 0);
    if (res.outcome === 'pass_ok') assert.equal(d.m.f.p.home[1].wait, LET_GO);
  }
});

test('BLOCK takes power off a shot, more than a man who just stands there, and the next one meets a weaker ball', () => {
  let through = 0;
  for (let s = 0; s < 300; s++) {
    const { res } = play(s, { cmd: 'shoot' }, 'block', { side: 'away', p: 80, atk: { sho: 20, pow: 20 }, def: { blk: 8 } });
    const d = res.duels.find((o) => o.eng);
    assert.ok(d, 'he always gets his block');
    if (!d.won) { assert.equal(res.outcome, 'shot_blocked'); assert.equal(d.left, 0); continue; }
    through++;
    assert.ok(d.left < 1 && d.left > 0.5);
  }
  assert.ok(through > 60, `${through}`);
  // the same striker: with a beaten blocker in front of the keeper / with the keeper alone
  const goals = (counter, foes = {}) => {
    const { m } = duel({ p: 84, atk: { sho: 20, pow: 20 }, def: { blk: 5 }, foes });
    Object.assign(m.away.field[0].stats, { cat: 13, pun: 5, spd: 10, tec: 10 });
    m.eng = 1;
    const ctx = makeCtx(m, 'home', { cmd: 'shoot' }, { cmd: counter, who: 1 }), rng = makeRng(8);
    let n = 0, g = 0, sum = 0;
    for (let i = 0; i < 6000; i++) { const ev = evaluate(ctx, rng); if (!ev.keeper) continue; n++; if (ev.outcome === 'shot_goal') g++; sum += ev.sp; }
    return { rate: g / n, power: sum / n };
  };
  const free = goals('hold'), blocked = goals('block'), two = goals('block', { 2: [92, 16] });
  assert.ok(blocked.power < free.power * 0.85 && blocked.rate < free.rate - 0.04, JSON.stringify({ free, blocked }));
  assert.ok(two.power < blocked.power, 'every man takes some of it');
});

test('a pass that somebody touched is easier for the next man', () => {
  const rate = (first) => {
    const { m } = duel({ atk: { pas: 13, tec: 13 }, def: { int: 9 }, foes: { 2: [76, 17.5], ...(first ? {} : { 1: [58, 2] }) } });
    if (first) Object.assign(m.f.p.away[1], { x: 65, y: 16 });
    m.eng = 1;
    const ctx = makeCtx(m, 'home', { cmd: 'pass', aim: { x: 84, y: 16 } }, { cmd: 'block', who: 1 }), rng = makeRng(4);
    let n = 0, cut = 0;
    for (let i = 0; i < 8000; i++) {
      const ev = evaluate(ctx, rng), a = ev.near.find((o) => o.idx === 1), b = ev.near.find((o) => o.idx === 2);
      if (!b || (first && (!a || a.caught))) continue;
      if (first) assert.ok(a.left < 1);
      n++;
      if (b.caught) cut++;
    }
    return cut / n;
  };
  assert.ok(rate(true) > rate(false) + 0.03, `${rate(false)} -> ${rate(true)}`);
});

test('three counters, three jobs: each is the best one against its own command and none against all', () => {
  const stop = (cmd, counter) => {
    const { m, X } = duel({ p: 84, atk: { sho: 13 } }), c = CHOICES[cmd] ?? { cmd };
    m.eng = 1;
    const ctx = makeCtx(m, 'home', c.aim ? { ...c, aim: { x: X(92), y: 21 } } : c, { cmd: counter, who: 1 }), rng = makeRng(6);
    return share(3000, () => !/_ok|goal/.test(evaluate(ctx, rng).outcome));
  };
  for (const [cmd, best] of [['dribble', 'tackle'], ['pass', 'intercept'], ['wall', 'intercept'], ['shoot', 'block']]) {
    for (const o of ['tackle', 'intercept', 'block']) if (o !== best) assert.ok(stop(cmd, best) > stop(cmd, o), `${cmd}: ${best} ${stop(cmd, best)} v ${o} ${stop(cmd, o)}`);
    assert.ok(stop(cmd, best) < 1, `${cmd}: never certain`);
  }
});

test('the odds on the cards include all of it', slow, () => {
  for (const cmd of ['pass', 'wall', 'shoot']) {
    const { m, X } = duel({ p: 66, def: { tac: 13 } }), c = CHOICES[cmd];
    m.away.aiSmart = 0;
    m.eng = 1;
    const choice = c.aim ? { ...c, aim: { x: X(c.aim.x), y: c.aim.y } } : c, est = estimateAttack(m, choice, { n: 4000 });
    assert.ok(est.tackled > 0.02, cmd);
    const real = share(2500, (s) => { const d = duel({ p: 66, def: { tac: 13 } }); d.m.away.aiSmart = 0; d.m.eng = 1; return /_ok|goal/.test(step(d.m, choice, makeRng(s * 7 + 1)).outcome); });
    assert.ok(Math.abs(real - est.p) < 0.05, `${cmd} ${real} ${est.p}`);
  }
  const { m } = duel({ side: 'away' });
  beginBattle(m, makeRng(2), 1);
  assert.ok(estimateDefense(m, 'tackle').byCmd.pass.stop > 0);
});

test('the animation tells the same story: the tackle first, no result before it, and who fell stays down', () => {
  const seen = new Set();
  for (const side of SIDES) for (const [cmd, choice] of Object.entries(CHOICES)) for (let s = 0; s < 14; s++) {
    const q = play(s, choice, 'tackle', { side, p: 66 }), an = makeAnim(q.m, q.res), key = `${q.opp}1`;
    assert.ok(an.pre > 0 && an.reveal >= an.pre && an.dur > an.pre);
    const poses = [];
    for (let i = 0; i < 600 && an.t < an.dur; i++) {
      const O = frame(an, q.m, 1 / 30);
      if (an.t < an.pre) assert.equal(an.label, null);
      if (O.players[key]?.pose) poses.push(O.players[key].pose);
    }
    assert.ok(poses.includes('slide'));
    assert.equal(poses.at(-1), q.res.tackle.beaten ? 'down' : 'stand');
    if (!q.res.tackle.beaten) assert.equal(an.label.text, 'TACKLED!');
    else assert.notEqual(an.label?.text, 'TACKLED!');
    seen.add(`${cmd} ${q.res.tackle.beaten}`);
    if (q.res.tackle.beaten && q.man.stun) assert.ok(dist(q.man, q.res.tackle.to) < 0.01, 'the engine has him where the picture leaves him');
  }
  assert.ok(seen.size >= 7, [...seen].join());
});
