// Choreography of one exchange: ball flight (with interceptors lunging in slow motion), dribbles (two
// players charging at each other), 1-2 wall passes. Shots live in shot_anim.js, the timing in
// duel_timeline.js. Everything is computed from `res` (engine result: positions before, path, who was near
// the ball, outcome) in field units. Nothing is written on the pitch: `an.label` goes to the bottom panel.
import { SKILLS } from '../data/skills.js';
import { face } from './common.js';
import { D, D as C, OPP, slab } from './theme.js';
import { rays, shade, sideTone } from './chrome.js';
import { lookOf } from './look.js';
import { homeKit, keeperKit } from './kits.js';
import { iconTile, drawIcon } from './icons.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { px, py } from './pitch.js';
import { startShot, shotFrame, moveCamera } from './shot_anim.js';
import { ballAt } from './shot_timeline.js';
import { lobHeight, stretch, wallSpots, FELLED } from '../engine/match.js';
import { DRIBBLE_LOOKS, PASS_LOOKS, CONTROL_LOOKS, DEFENCE_LOOKS } from './looks.js';
import { passTimeline, chargeAt, CHARGE_END, slowInto, lungeAt, LUNGE_END } from './duel_timeline.js';
import { dist, other } from '../engine/field.js';
import { holdsFor, held, wallTime } from './hype_timeline.js';
import { hypeClock, hypeFrame } from './hype_fx.js';
import { W } from './renderer.js';

export const LOB_PX = 17; // pixels a lob is up when it is just out of reach (lobHeight = 1)

const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const ease = (k) => k * k * (3 - 2 * k);
const CONTROL = ['trap', 'dummy'];
const PASS_TRAIL = { through: 'ribbon', laser: 'beam', needle: 'needle', cross: 'ribbon', skim: 'beam', scoop: 'rings' };
const moveOf = (look) => DRIBBLE_LOOKS[look]?.like ?? look; // whose feet he has
const WALL_AT = 0.42; // choreography time at which the ball of a 1-2 goes past the defender
const WALL_SLOW = 0.8;
const TAG = { dribble: 'DRIBBLE', wall: '1-2', pass: 'PASS', long: 'LONG PASS', lay: 'FIRST-TIME PASS', trap: 'TRAP', dummy: 'DUMMY', header: 'HEADER' };
const DEF_TAG = { tackle: 'TACKLE', intercept: 'INTERCEPT', block: 'BLOCK', press: 'CLOSE DOWN', air: 'AIR DUEL' };

export function makeAnim(m, res) {
  const sk = res.skillId ? SKILLS[res.skillId] : null;
  const dsk = !sk && res.dSkillId ? SKILLS[res.dSkillId] : null;
  const A = res.side === 'home' ? m.home : m.away;
  const D = res.side === 'home' ? m.away : m.home;
  const intro = sk || dsk ? 0.75 : 0;
  const an = {
    pre: res.tackle && !res.foul ? LUNGE_END : 0, // a tackle comes before everything else
    res, t: 0, intro, fired: new Set(), trail: [], sk, dsk, label: null, look: sk?.anim,
    cam: { x: 240, y: 93, z: 1 }, shooter: A.field[res.carrierIdx], rivals: D.field.slice(), tag: TAG[res.cmd] ?? 'SHOT',
    star: sk ? { p: A.field[res.carrierIdx], side: res.side } : dsk ? { p: D.field[res.defIdx], side: other(res.side) } : null,
  };
  // body, hit = choreography time: its length, and the moment it is decided. dur, reveal = real time, with
  // the cut-in and the holds (the panel says nothing before `reveal`)
  let body = 1.3, hit = 0.6;
  if (res.shot) { startShot(an); return withHolds(an); }
  if (res.outcome === 'gk_clear') { body = 2.1; hit = 0.95; }
  if (res.outcome === 'tackled') return withHolds(Object.assign(an, { body: 1.1, hit: 0 }));
  if (res.foul) {
    hit = res.cmd === 'dribble' ? CHARGE_END : 0.4;
    body = hit + 0.6; // the whistle and the card are cutscenes
  } else if (res.cmd === 'dribble') { hit = CHARGE_END; body = hit + (moveOf(an.look) === 'whirl' ? 1.2 : 1); }
  else if (res.cmd === 'wall') { hit = WALL_AT + (res.tackle ? 0 : WALL_SLOW - 0.16); body = hit + 1.3; }
  else if (res.path) { // a pass, a long pass or a ball laid off in the box
    an.pl = passTimeline(res, an.look);
    body = an.pl.dur;
    hit = an.pl.wind + an.pl.end;
  }
  return withHolds(Object.assign(an, { body, hit }));
}

function withHolds(an) {
  an.holds = holdsFor(an);
  const from = an.intro + an.pre;
  an.dur = from + an.body + held(an.holds);
  an.reveal = from + wallTime(an.holds, an.hit);
  an.askAt = an.ask == null ? null : from + wallTime(an.holds, an.ask);
  return an;
}

function once(an, name, fn) {
  if (an.fired.has(name)) return;
  an.fired.add(name);
  fn();
}

// Returns { players: {key: {x,y,pose,dir,h,rot}}, ball: {x,y,h,...}|null, ghosts, auras, fxs, cam, ... } for time an.t.
export function frame(an, m, dt) {
  an.t += dt;
  const w = hypeClock(an), O = play(an, m, dt, w.te);
  if (!O.frozen) hypeFrame(an, O, w, dt);
  return O;
}

function play(an, m, dt, te) {
  const { res } = an, { tackle } = res;
  const O = { players: {}, ball: null, ghosts: [], auras: [], rings: [], fxs: [], frozen: an.t < an.intro };
  if (O.frozen) return O;
  const a = res.side, d = other(a), dir = a === 'home' ? 1 : -1;
  const P0 = (s, i) => res.pos0[s][i];
  const car0 = P0(a, res.carrierIdx);
  const def0 = P0(d, res.defIdx);
  const key = (s, i) => `${s}${i}`;
  const set = (s, i, o) => { O.players[key(s, i)] = { ...(O.players[key(s, i)] || {}), ...o }; };
  const sk = an.sk;
  const dSkill = res.dSkillId ? SKILLS[res.dSkillId] : null;
  const move = moveOf(an.look), own = DRIBBLE_LOOKS[an.look] ?? PASS_LOOKS[an.look] ?? CONTROL_LOOKS[an.look] ?? {};
  const effect = (e, p, a_, o = {}) => e && a_ > 0 && O.fxs.push({ x: p.x, y: p.y, h: p.h ?? 0, dir, color: sk?.color, ...e, a: Math.min(1, a_), ...o });
  const guard = (p, a_) => { const e = DEFENCE_LOOKS[dSkill?.id]?.fx; if (e) O.fxs.push({ x: p.x, y: p.y, dir: -dir, color: dSkill.color, ...e, a: Math.min(1, a_) }); }; // what a defending skill looks like
  const ballOn = (p, h = 0) => ({ x: p.x + 1.1 * dir, y: p.y + 0.6, h });
  const say = (text, color) => { an.label = { text, color }; };
  const focus = { x: car0.x, y: car0.y, z: 1 };

  if (an.t < an.intro + an.pre) { lunge(an.t - an.intro); moveCamera(an, O, focus, 0, dt); return O; }
  if (res.shot) { shotFrame(an, O, te, dt, set); outOfIt(); return O; }
  if (res.outcome === 'tackled') robbed();
  else if (res.foul) foul();
  else if (res.outcome === 'gk_clear') cleared();
  else if (res.cmd === 'dribble') dribble();
  else if (res.cmd === 'wall') wall();
  else if (res.path) pass();
  else control();
  outOfIt();
  moveCamera(an, O, focus, te, dt);
  return O;

  // Tackle on a man who is about to pass or shoot. Up to the end of the clash nobody can tell.
  function lunge(t) {
    const c = lungeAt(t), way = Math.max(0.01, dist(def0, car0)), n = { x: (car0.x - def0.x) / way, y: (car0.y - def0.y) / way };
    const near = Math.max(0, way - 1.6), go = c.mode === 'run' ? c.k * 0.35 : c.mode === 'slow' ? 0.35 + c.k * 0.65 : 1;
    const shove = c.mode === 'clash' ? Math.sin(t * 80) * 0.2 : 0;
    const B = { x: def0.x + n.x * near * go, y: def0.y + n.y * near * go };
    const face = Math.abs(n.x) < 0.2 ? -dir : n.x > 0 ? 1 : -1, keeper = res.defIdx === 0;
    set(a, res.carrierIdx, { x: car0.x + shove, y: car0.y, pose: c.mode === 'run' ? 'stand' : 'wind', dir });
    set(d, res.defIdx, { ...B, pose: c.mode === 'run' ? 'run' : keeper ? 'dive' : 'slide', dir: face });
    if (c.mode !== 'run') fx.dust(px(B.x), py(B.y) + 5, face);
    if (dSkill) guard(B, c.mode === 'run' ? c.k * 0.5 : 1);
    O.ball = ballOn(car0);
    const mid = { x: (car0.x + B.x) / 2, y: (car0.y + B.y) / 2 };
    focus.x = mid.x; focus.y = mid.y; focus.z = c.mode === 'run' ? 1.5 : 2.2;
    if (c.mode === 'run') { O.shot = { stop: null, clash: 0 }; return; }
    once(an, 'lunge', () => audio.play('tackle'));
    suspense({ idx: res.defIdx, kind: 'man', tag: 'TACKLE', won: tackle.beaten, ratio: tackle.ratio, skillId: res.dSkillId, full: true }, c.mode, c.k, mid);
  }

  // He got there first: the pass or shot never happens.
  function robbed() {
    const k = clamp01(te / 0.45), out = 1 - (1 - k) * (1 - k), settle = ease(k);
    const way = Math.max(0.01, dist(def0, car0)), n = { x: (car0.x - def0.x) / way, y: (car0.y - def0.y) / way };
    const near = Math.max(0, way - 1.6), L = { x: car0.x + n.x * 2 * out, y: car0.y + n.y * 2 * out }, H = { x: def0.x + n.x * near, y: def0.y + n.y * near };
    const carEnd = m.f.p[a][res.carrierIdx], defEnd = m.f.p[d][res.defIdx];
    set(a, res.carrierIdx, { x: lerp(L.x, carEnd.x, settle), y: lerp(L.y, carEnd.y, settle), pose: k < 1 ? 'hit' : 'down', dir, h: Math.sin(k * Math.PI) * 5 });
    const w = { x: lerp(H.x, defEnd.x, settle), y: lerp(H.y, defEnd.y, settle) };
    set(d, res.defIdx, { ...w, pose: te < 0.3 ? 'slide' : 'stand', dir: -dir });
    O.ball = { x: w.x - dir * 1.1, y: w.y + 0.6, h: Math.sin(k * Math.PI) * 4 };
    focus.x = w.x; focus.y = w.y; focus.z = te < 0.5 ? 1.8 : 1;
    once(an, 'tk', () => {
      fx.shake(dSkill ? 4 : 2, 0.25);
      fx.burst(px(car0.x), py(car0.y), { n: dSkill ? 24 : 12, colors: [dSkill?.color ?? '#ffe14a', '#ffffff', '#8fc88a'], speed: 90, life: 0.45, gravity: 60 });
      say('TACKLED!', C.red);
    });
  }

  // The man of the face-off who has no part in what the ball does now: beaten by it and on the ground, or it went where he could not go.
  function outOfIt() {
    if (tackle?.beaten && !res.foul) {
      const way = Math.max(0.01, dist(def0, car0)), near = Math.max(0, way - 1.6) / way, k = ease(clamp01(te / 0.3)), keeper = res.defIdx === 0;
      const at = { x: lerp(def0.x, car0.x, near), y: lerp(def0.y, car0.y, near) };
      set(d, res.defIdx, { x: lerp(at.x, tackle.to.x, k), y: lerp(at.y, tackle.to.y, k), h: 0, rot: 0, dir: at.x > def0.x ? 1 : -1, pose: keeper ? (k < 1 ? 'dive' : 'stand') : k < 1 ? 'slide' : 'down' });
      once(an, 'held', () => fx.dust(px(car0.x), py(car0.y) + 4, dir));
    } else if (res.short) { // he tries, and pulls up where it takes him
      const t = te - (an.pl?.wind ?? an.tl?.wind ?? 0), k = ease(clamp01(t / 0.45)), { to, cmd } = res.short, block = cmd === 'block';
      set(d, res.short.who, { x: lerp(def0.x, to.x, k), y: lerp(def0.y, to.y, k), h: block ? Math.sin(clamp01(t / 0.6) * Math.PI) * 6 : 0, rot: 0, dir: car0.x > def0.x ? 1 : -1, pose: t <= 0 || t >= 0.6 ? 'stand' : block ? 'jump' : 'slide' });
    }
  }

  // darkens the grass and shows the two rivals while a duel is still open
  function suspense(stop, mode, k, at, h = 0) {
    O.shot = { stop, clash: mode === 'clash' ? k : 0 };
    if (!stop.full) return;
    O.dim = mode === 'slow' ? 0.45 * clamp01(k * 4) : 0.45;
    const id = `${stop.idx}`;
    once(an, `h1${id}`, () => audio.play('heart'));
    if (k > 0.5 || mode === 'clash') once(an, `h2${id}`, () => audio.play('heart'));
    if (mode !== 'clash') return;
    const color = sk?.color ?? '#ffffff';
    once(an, `cl${id}`, () => { audio.play('clash'); fx.shake(2.5, 0.3); });
    O.lines = { x: at.x, y: at.y, h, color };
    fx.burst(px(at.x), py(at.y) - h, { n: 2, colors: [color, '#ffe14a', '#ffffff'], speed: 120, life: 0.25, gravity: 0, size: 1.5 });
  }

  // ---------------------------------------------------------------------------------------------
  // Both players take a step back and charge at each other in slow motion. Returns where they are;
  // what the dribbler does with his feet depends on the skill, never on the result.
  function charge() {
    const c = chargeAt(te);
    const gap = Math.max(0.5, dist(car0, def0));
    const n = gap > 0.6 ? { x: (def0.x - car0.x) / gap, y: (def0.y - car0.y) / gap } : { x: dir, y: 0 };
    const mid = { x: (car0.x + def0.x) / 2, y: (car0.y + def0.y) / 2 };
    const back = c.mode === 'back' ? ease(c.k) * 3 : 3;
    // slow at first, then they rush into each other
    const run = c.mode === 'back' ? 0 : c.mode === 'slow' ? c.k * c.k * 0.55 + c.k * 0.45 : 1;
    const grind = c.mode === 'clash' ? Math.sin(te * 80) * 0.25 : 0;
    const spot = (from, s) => ({ x: lerp(from.x - s * n.x * back, mid.x - s * n.x * 1.5, run) + grind * s, y: lerp(from.y - s * n.y * back, mid.y - s * n.y * 1.5, run) });
    const A = spot(car0, 1), B = spot(def0, -1);
    const face = (v, or) => (Math.abs(v) < 0.2 ? or : v > 0 ? 1 : -1);
    const o = { pose: 'run', dir: face(n.x, dir), rot: 0 };
    let ball = 0, ballStyle = null;
    const slow = c.mode === 'slow' ? c.k : c.mode === 'back' ? 0 : 1;
    if (move === 'stepover') { // legs over the ball, left and right
      const sway = Math.sin(slow * Math.PI * 6) * 1.6;
      A.y += sway;
      for (const g of [-1, 1]) O.ghosts.push({ side: a, idx: res.carrierIdx, x: A.x - 0.6 * dir, y: A.y + g * 2.2 * slow, pose: 'run', dir: o.dir, alpha: 0.4 * slow });
    } else if (move === 'mirror') { // four more of him, and only one has the ball
      for (const g of [-2, -1, 1, 2]) O.ghosts.push({ side: a, idx: res.carrierIdx, x: A.x - Math.abs(g) * 0.5 * dir, y: A.y + g * 3 * slow, pose: 'run', dir: o.dir, alpha: 0.75 * slow });
    } else if (move === 'feint') { // the whole body leans one way
      o.rot = Math.sin(slow * Math.PI) * 0.5 * o.dir;
      A.y -= Math.sin(slow * Math.PI) * 2;
    } else if (move === 'rainbow') { // rolls the ball up the back of the leg
      ball = slow * 9;
      ballStyle = 'rainbow';
    } else if (move === 'jet') { // engines on: his own shadow is late
      for (const g of [1, 2, 3]) O.ghosts.push({ side: a, idx: res.carrierIdx, x: A.x - n.x * g * 1.6 * slow, y: A.y - n.y * g * 1.6 * slow, pose: 'run', dir: o.dir, alpha: 0.45 - g * 0.11 });
      if (slow > 0.4) fx.dust(px(A.x), py(A.y) + 4, o.dir);
    } else if (move === 'vanish') { // he fades out
      o.alpha = 1 - slow * 0.75;
      O.fxs.push({ type: 'shock', x: A.x, y: A.y, r: 4 + slow * 12, color: sk.color, a: slow });
    } else if (move === 'whirl') { // starts to spin on the spot
      if (slow > 0.25) o.dir = Math.floor(te * 14) % 2 ? 1 : -1;
      O.fxs.push({ type: 'swirl', x: A.x, y: A.y, r: 6 + slow * 9, color: sk.color, a: slow });
    }
    effect(own.charge, A, slow, { r: (own.charge?.r ?? 10) * (0.4 + slow * 0.6), dir: o.dir });
    if (dSkill) guard(B, slow);
    const q = { pose: 'run', dir: face(-n.x, -dir), rot: 0 };
    if (['slide', 'sweep'].includes(dSkill?.anim) && c.mode !== 'back') {
      q.pose = 'slide';
      fx.dust(px(B.x), py(B.y) + 5, q.dir);
      if (dSkill.anim === 'sweep') O.fxs.push({ type: 'swirl', x: B.x, y: B.y, r: 13, color: dSkill.color, a: slow * 0.9 });
    } else if (dSkill?.anim === 'charge') O.auras.push({ x: B.x, y: B.y, color: dSkill.color, r: 7 + slow * 5, a: slow * 0.7 });
    else if (c.mode === 'clash') q.pose = 'slide';
    if (c.mode === 'slow') { // afterimages: this is a sprint, seen slowly
      for (const g of [1, 2]) {
        O.ghosts.push({ side: a, idx: res.carrierIdx, x: A.x - n.x * g * 1.6 * run, y: A.y - n.y * g * 1.6 * run, pose: 'run', dir: o.dir, alpha: 0.32 - g * 0.1 });
        O.ghosts.push({ side: d, idx: res.defIdx, x: B.x + n.x * g * 1.6 * run, y: B.y + n.y * g * 1.6 * run, pose: q.pose, dir: q.dir, alpha: 0.32 - g * 0.1 });
      }
    }
    set(a, res.carrierIdx, { ...A, ...o });
    set(d, res.defIdx, { ...B, ...q });
    O.ball = { x: A.x + n.x * 1.1, y: A.y + n.y * 1.1 + 0.6, h: ball, spin: !!ball, trail: ballStyle ? [sk.color] : null, style: ballStyle };
    focus.x = mid.x; focus.y = mid.y; focus.z = c.mode === 'back' ? 1.5 : 2.3;
    if (c.mode === 'back') O.shot = { stop: null, clash: 0 };
    else suspense({ idx: res.defIdx, kind: 'man', tag: DEF_TAG[res.defCmd] ?? 'DEFENDER', won: res.outcome === 'dribble_ok', ratio: res.outcome === 'dribble_ok' ? 1.5 : 0.65, skillId: res.dSkillId, full: true }, c.mode, c.k, mid);
    return { c, n, mid, A, B };
  }

  function dribble() {
    const { c, n, mid, A, B } = charge();
    if (c.mode !== 'done') return;
    const t = te - CHARGE_END;
    const len = an.body - CHARGE_END;
    focus.z = t < 0.5 ? 1.8 : 1;
    const defEnd = m.f.p[d][res.defIdx], carEnd = m.f.p[a][res.carrierIdx];
    const settle = ease(clamp01(t / 0.45)); // while they fall they come to where the engine has them, and there they stay
    if (res.outcome === 'dribble_ok') {
      const side = car0.y >= def0.y ? 1 : -1;
      const u = clamp01(t / (len - 0.15));
      const at = (v) => {
        const k = ease(clamp01(v));
        let x = lerp(A.x, carEnd.x, k), y = lerp(A.y, carEnd.y, k) + Math.sin(clamp01(v) * Math.PI) * side * 3;
        if (move === 'stepover') y += Math.sin(clamp01(v) * Math.PI * 5) * 3 * (1 - v);
        if (move === 'whirl' && v < 0.6) { // all the way round him
          const w = (v / 0.6) * Math.PI * 2, r0 = 4;
          x = lerp(x, B.x - Math.cos(w) * r0 * dir, 0.75); y = lerp(y, B.y + Math.sin(w) * r0 * side, 0.75);
        }
        return { x, y };
      };
      const p = at(u);
      const o = { x: p.x, y: p.y, pose: 'run', dir, rot: 0, h: 0 };
      O.ball = { ...ballOn(p), trail: sk ? [sk.color] : null, style: 'ribbon' };
      let fall = { pose: t > 0.4 ? 'down' : t > 0.12 ? 'hit' : 'slide', rot: 0, x: B.x - n.x * Math.min(1, t * 4) * 2, y: B.y - side * Math.min(1, t * 4) };
      if (move === 'stepover') {
        for (const lag of [0.07, 0.14, 0.21]) { const g = at(Math.max(0, u - lag)); O.ghosts.push({ side: a, idx: res.carrierIdx, x: g.x, y: g.y, pose: 'run', dir, alpha: 0.5 - lag * 1.8 }); }
        O.ball.style = 'dots';
      } else if (move === 'mirror') { // he went for one that was not there
        for (const g of [-2, -1, 1, 2]) O.ghosts.push({ side: a, idx: res.carrierIdx, x: p.x, y: p.y + g * 3 * (1 - u), pose: 'run', dir, alpha: 0.7 * (1 - u) + 0.02 });
        fall = { pose: t < 0.4 ? 'slide' : 'down', rot: 0, x: B.x, y: B.y - side * Math.min(1, t * 2.5) * 6 };
      } else if (move === 'feint') { // a shadow of him goes the wrong way, and the defender follows it
        const s = Math.min(1, t * 2.5);
        O.ghosts.push({ side: a, idx: res.carrierIdx, x: A.x + dir * s * 6, y: A.y - side * s * 7, pose: 'run', dir, alpha: 0.6 * (1 - s) + 0.05 });
        fall = { pose: s < 1 ? 'slide' : 'down', rot: 0, x: B.x, y: B.y - side * s * 5 };
      } else if (move === 'rainbow') { // over both of them
        O.ball = { x: lerp(A.x, carEnd.x + 1.1 * dir, u), y: lerp(A.y, carEnd.y + 0.6, u), h: 9 * (1 - u) + Math.sin(u * Math.PI) * 32, spin: true, trail: [sk.color], style: 'rainbow' };
        fall = { pose: 'stand', dir, rot: 0, x: B.x, y: B.y }; // he can only turn and watch it
      } else if (move === 'jet') { // the ball goes one way round him, he goes the other, and he gets there first
        O.ball = { x: lerp(A.x, carEnd.x + 1.1 * dir, Math.min(1, u * 1.5)), y: lerp(A.y, carEnd.y + 0.6, u) - Math.sin(u * Math.PI) * side * 4, h: 1, spin: true, trail: [sk.color], style: 'beam' };
        for (const lag of [0.06, 0.12, 0.18, 0.24]) O.ghosts.push({ side: a, idx: res.carrierIdx, ...at(Math.max(0, u - lag)), pose: 'run', dir, alpha: 0.5 - lag * 1.6 });
        fall = { pose: t < 0.35 ? 'run' : 'hit', dir, rot: 0, x: B.x, y: B.y }; // turned round, and too late
      } else if (move === 'vanish') { // gone, and back again behind him
        const gone = u < 0.6;
        o.alpha = gone ? Math.max(0, 0.25 - u) : clamp01((u - 0.6) * 5);
        O.ball = { ...O.ball, style: 'dots' };
        const q = gone ? A : p;
        O.fxs.push({ type: 'shock', x: q.x, y: q.y, r: 5 + (gone ? u / 0.6 : (u - 0.6) / 0.4) * 20, color: sk.color, a: 1 - (gone ? u / 0.6 : (u - 0.6) / 0.4) });
        fall = { pose: 'stand', dir: Math.floor(t * 6) % 2 ? 1 : -1, rot: 0, x: B.x, y: B.y }; // he looks left and right
      } else if (move === 'whirl') {
        if (u < 0.6) o.dir = Math.floor(t * 16) % 2 ? 1 : -1;
        O.fxs.push({ type: 'swirl', x: p.x, y: p.y, r: 14 * (1 - u * 0.5), color: sk.color, a: 1 - u });
        fall = { pose: t < 0.5 ? 'hit' : 'down', x: B.x - n.x * 2, y: B.y, h: Math.sin(clamp01(t / 0.5) * Math.PI) * 12, rot: clamp01(t / 0.5) * Math.PI * 4 };
      }
      if (own.trail) O.ball.style = own.trail;
      for (const e of [own.run, own.run2]) effect(e, p, 1.3 - u);
      if (t < 0.45) effect(own.hit, B, 1 - t / 0.45, { r: (own.hit?.r ?? 10) * (0.3 + t * 1.6) });
      set(a, res.carrierIdx, o);
      set(d, res.defIdx, { ...fall, x: lerp(fall.x, defEnd.x, settle), y: lerp(fall.y, defEnd.y, settle) });
      focus.x = p.x; focus.y = p.y;
      once(an, 'dk', () => {
        audio.play('dribble');
        fx.sparks(px(mid.x), py(mid.y), sk?.color);
        fx.dust(px(B.x), py(B.y) + 4, -dir);
        say('PAST HIM!', sk?.color ?? C.green);
      });
      return;
    }
    // he loses it: how he goes down depends on the tackle
    const k = clamp01(t / 0.45), out = 1 - (1 - k) * (1 - k);
    const look = dSkill?.anim;
    const far = FELLED[look] ?? 1.5;
    const high = look === 'charge' ? 7 : look === 'sweep' ? 16 : look === 'slide' ? 9 : 3;
    const spin = look === 'sweep' ? 1 : look === 'slide' ? 0.5 : 0;
    const thru = look === 'slide' || look === 'sweep' ? out * 3 : 0; // a slide goes on through him
    const L = { x: A.x - n.x * far * out, y: A.y - n.y * far * out }, H = { x: B.x - n.x * thru, y: B.y - n.y * thru };
    set(a, res.carrierIdx, { x: lerp(L.x, carEnd.x, settle), y: lerp(L.y, carEnd.y, settle), pose: k < 1 ? 'hit' : 'down', dir, h: Math.sin(k * Math.PI) * high, rot: k < 1 ? -dir * spin * k * Math.PI * 2 : 0 });
    const w = { x: lerp(H.x, defEnd.x, settle), y: lerp(H.y, defEnd.y, settle) };
    set(d, res.defIdx, { ...w, pose: thru && t < 0.4 ? 'slide' : 'stand', dir: -dir, rot: 0 });
    O.ball = { x: w.x - dir * 1.1, y: w.y + 0.6, h: Math.sin(k * Math.PI) * 4, trail: null };
    if (['wrecking_ball', 'drawbridge', 'bear_trap'].includes(dSkill?.id) && t < 0.5) O.fxs.push({ type: 'shock', x: mid.x, y: mid.y, r: 6 + t * 90, color: dSkill.color, a: 1 - t * 2 });
    if (dSkill?.id === 'perpetual_motion') for (const g of [1, 2]) O.ghosts.push({ side: d, idx: res.defIdx, x: H.x - n.x * -g * 1.8, y: H.y + n.y * g * 1.8, pose: 'run', dir: -dir, alpha: Math.max(0.05, 0.5 - g * 0.15 - t) });
    if (look === 'sweep' && t < 0.5) O.fxs.push({ type: 'swirl', x: H.x, y: H.y, r: 13 + t * 30, color: dSkill.color, a: 1 - t * 2 });
    focus.x = w.x; focus.y = w.y;
    once(an, 'tk', () => {
      audio.play('tackle'); fx.shake(look ? 4 : 2, 0.25);
      fx.burst(px(mid.x), py(mid.y), { n: look ? 24 : 12, colors: [dSkill?.color ?? '#ffe14a', '#ffffff', '#8fc88a'], speed: look ? 120 : 80, life: 0.45, gravity: 60 });
      say('TACKLED!', C.red);
    });
  }

  // ---------------------------------------------------------------------------------------------
  function wall() {
    const ok = res.outcome === 'wall_ok';
    const t = tackle ? te : slowInto(te, WALL_AT, 0.16, WALL_SLOW); // the ball crawls past the defender, unless he is on the ground already
    const mate0 = P0(a, res.targetIdx);
    const post = m.f.p[a][res.carrierIdx];
    const kick = 0.12, L1 = 0.5; // the first ball takes L1 seconds
    const { at: cutAt, reach: goal } = wallSpots(car0, mate0, def0), idle = res.defCmd === 'hold'; // where on its way he can reach it
    const deciding = !tackle && te > WALL_AT - 0.16 && te < an.hit;
    const color = sk?.color ?? '#ffffff';
    const lunge = ease(clamp01((t - 0.12) / (WALL_AT - 0.12)));
    const reach = idle ? def0 : { x: lerp(def0.x, goal.x, lunge), y: lerp(def0.y, goal.y, lunge) };
    const trail = { trail: [color], style: own.trail ?? (sk ? 'ribbon' : 'plain') };
    if (own.both) for (const q of [car0, mate0]) effect(own.both, q, 1.5 - t);
    if (an.look === 'mind' || an.look === 'swap') for (const q of [P0(a, res.carrierIdx), mate0]) O.fxs.push({ type: 'eye', x: q.x, y: q.y, color, a: clamp01(1.4 - t) }); // one mind, two men
    set(a, res.targetIdx, { pose: ok && t > kick + L1 - 0.05 && t < 0.85 ? 'kick' : 'stand', dir });
    if (t < WALL_AT) { // up to here nobody can tell
      const u = clamp01((t - kick) / L1);
      set(a, res.carrierIdx, { x: car0.x + dir * Math.max(0, t - kick) * 6, y: car0.y, pose: t < kick ? 'kick' : 'run', dir });
      set(d, res.defIdx, { x: reach.x, y: reach.y, pose: idle ? 'stand' : deciding ? 'dive' : 'run', dir: -dir });
      O.ball = t < kick ? ballOn(car0) : { x: lerp(car0.x, mate0.x, u), y: lerp(car0.y, mate0.y, u), h: Math.sin(u * Math.PI) * 3, ...trail };
      if (deciding) {
        focus.x = O.ball.x; focus.y = O.ball.y; focus.z = 2;
        senses(res.defIdx, reach, (t - WALL_AT + 0.16) / 0.16, O.ball, mate0);
        suspense({ idx: res.defIdx, kind: 'man', tag: DEF_TAG[res.defCmd] ?? 'DEFENDER', won: ok, ratio: ok ? 1.5 : 0.65, skillId: res.dSkillId, full: true }, 'slow', (te - WALL_AT + 0.16) / WALL_SLOW, O.ball, O.ball.h);
      }
      return;
    }
    const s = t - WALL_AT;
    if (!ok) {
      const x = lerp(reach.x, cutAt.x, clamp01(s / 0.1)), y = lerp(reach.y, cutAt.y, clamp01(s / 0.1));
      set(a, res.carrierIdx, { x: car0.x + dir * 1.8, y: car0.y, pose: 'stand', dir });
      set(d, res.defIdx, { x, y, pose: s > 0.3 ? 'stand' : 'dive', dir: -dir });
      O.ball = { x: x - dir * 1.1, y: y + 0.6, h: 0 };
      focus.x = x; focus.y = y; focus.z = s < 0.6 ? 1.6 : 1;
      once(an, 'cut', () => { audio.play('intercept'); fx.sparks(px(cutAt.x), py(cutAt.y), dSkill?.color); fx.shake(1.5, 0.15); say('CUT OUT!', C.red); });
      return;
    }
    const r0 = { x: car0.x + dir * (WALL_AT - kick) * 6, y: car0.y };
    const u = ease(clamp01(s / 0.85));
    const at = (v) => ({ x: lerp(r0.x, post.x, v), y: lerp(r0.y, post.y, v) + Math.sin(v * Math.PI) * (car0.y >= def0.y ? 1 : -1) * 3 });
    set(a, res.carrierIdx, { ...at(u), pose: 'run', dir });
    if (sk) for (const g of [0.08, 0.16]) O.ghosts.push({ side: a, idx: res.carrierIdx, ...at(Math.max(0, u - g)), pose: 'run', dir, alpha: 0.5 - g * 2 });
    set(d, res.defIdx, { x: reach.x, y: reach.y, pose: idle ? 'stand' : s < 0.35 ? 'dive' : m.f.p[d][res.defIdx].stun > 0 ? 'down' : 'stand', dir: -dir }); // and there he stays
    const u1 = clamp01((t - kick) / L1), leg2 = clamp01((t - kick - L1 - 0.05) / 0.4);
    const end = { x: post.x + 1.1 * dir, y: post.y + 0.6 };
    O.ball = u1 < 1 ? { x: lerp(car0.x, mate0.x, u1), y: lerp(car0.y, mate0.y, u1), h: Math.sin(u1 * Math.PI) * 3, ...trail }
      : { x: lerp(mate0.x, end.x, leg2), y: lerp(mate0.y, end.y, leg2), h: res.reception === 'high' ? Math.sin(leg2 * Math.PI) * 14 + leg2 * 16 : Math.sin(leg2 * Math.PI) * 4, ...trail };
    focus.x = O.ball.x; focus.y = O.ball.y; focus.z = 1.3;
    effect(own.fly, O.ball, 1);
    say('1-2!', C.green);
    if (u1 >= 1) once(an, 'w1', () => { audio.play('pass'); fx.sparks(px(mate0.x), py(mate0.y), '#6ad0ff'); });
    if (leg2 >= 1) once(an, 'w2', () => fx.sparks(px(end.x), py(end.y), '#6ad0ff'));
  }

  // interception skills of whoever goes for it, while the ball is still coming
  function senses(idx, p, k, ball, to, dSkill = res.dSkillId && idx === res.defIdx ? SKILLS[res.dSkillId] : null) {
    if (dSkill?.type !== 'intercept') return;
    const e = DEFENCE_LOOKS[dSkill.id]?.fx;
    if (e) O.fxs.push({ x: p.x, y: p.y, dir: -dir, color: dSkill.color, ...e, a: Math.min(1, k * 2) });
    O.fxs.push({ type: 'eye', x: p.x, y: p.y, color: dSkill.color, a: clamp01(k * 3) });
    if (['lane_reader', 'checkmate', 'hawk_eye'].includes(dSkill.id)) O.fxs.push({ type: 'lane', x: ball.x, y: ball.y, x1: to.x, y1: to.y, color: dSkill.color, a: 0.8 });
    else for (const g of [0.35, 0.6]) O.ghosts.push({ side: d, idx, x: lerp(p.x, P0(d, idx).x, g), y: lerp(p.y, P0(d, idx).y, g), pose: 'run', dir: -dir, alpha: 0.55 - g * 0.5 });
  }

  // ---------------------------------------------------------------------------------------------
  // the challenge brings the carrier down; the referee has his own cutscene (cutscene.js)
  function foul() {
    const HIT = an.hit;
    const by = res.foul.by;
    let L = car0, B = def0;
    if (res.cmd === 'dribble') { const o = charge(); L = o.A; B = o.B; if (o.c.mode !== 'done') return; }
    const t = te - HIT;
    const hit = t >= 0;
    const u = ease(clamp01(te / HIT));
    const at = res.cmd === 'dribble' ? B : { x: lerp(def0.x, car0.x + dir * 1.8, u), y: lerp(def0.y, car0.y, u) };
    O.shot ??= { stop: null, clash: 0 };
    const k = clamp01(t / 0.35);
    set(a, res.carrierIdx, { x: L.x, y: L.y, pose: hit ? 'dive' : 'run', dir, rot: 0, h: hit ? Math.sin(k * Math.PI) * 6 : 0 });
    set(d, by, { x: at.x, y: at.y, pose: t > 0.5 ? 'stand' : u > 0.4 ? 'slide' : 'run', dir: -dir, rot: 0 });
    O.ball = { x: L.x + dir * (1.1 + (hit ? Math.min(3, t * 8) : 0)), y: L.y + 0.6, h: 0 };
    focus.x = L.x; focus.y = L.y; focus.z = 1.6;
    if (hit) once(an, 'foul', () => {
      audio.play('tackle');
      fx.sparks(px(L.x), py(L.y)); fx.shake(3, 0.25);
      say('FOUL!', C.red);
    });
  }

  // ---------------------------------------------------------------------------------------------
  // trap / dummy: the ball arrives, the receiver keeps it, lets it run, or the marker takes it
  function control() {
    const ok = res.outcome.endsWith('_ok');
    const dummy = res.cmd === 'dummy';
    const post = m.f.p[a][res.carrierIdx];
    const u = ease(clamp01(te / 0.5));
    const from = res.height === 'high' ? 16 : 1;
    const c = dummy && ok ? { x: lerp(car0.x, post.x, u), y: car0.y } : car0;
    set(a, res.carrierIdx, { x: c.x, y: c.y, pose: ok ? (dummy && u < 1 ? 'run' : 'stand') : u >= 1 ? 'dive' : 'stand', dir });
    let holder = c;
    if (res.rush) { // the keeper comes out and slides past him
      const g0 = P0(d, 0), k2 = ease(clamp01(te / 0.42)), g1 = res.rush.to ?? { x: car0.x + dir * 0.6, y: car0.y + (car0.y > 16 ? -3 : 3) };
      set(d, 0, { x: lerp(g0.x, g1.x, k2), y: lerp(g0.y, g1.y, k2), pose: te > 0.3 ? (te > 0.8 ? 'down' : 'dive') : 'run', dir: -dir });
    }
    if (sk) O.auras.push({ x: c.x, y: c.y, color: sk.color, r: 5 + u * 9, a: 0.6 * (1 - u) + 0.1 });
    effect(own.both, c, 1.4 - u);
    if (own.spin && u < 1) O.players[key(a, res.carrierIdx)].dir = Math.floor(te * 12) % 2 ? 1 : -1;
    if (sk && (own.like ?? an.look) === 'ghost') for (const g of [-1, 1]) O.ghosts.push({ side: a, idx: res.carrierIdx, x: c.x - dir * u * 2, y: c.y + g * 3 * u, pose: 'run', dir, alpha: 0.5 * (1 - u) + 0.1 });
    if (res.defIdx != null && !(ok && res.defCmd === 'hold')) {
      const near = { x: car0.x + dir * 1.5, y: car0.y };
      const x = lerp(def0.x, ok && dummy ? def0.x - dir * 2 : near.x, u), y = lerp(def0.y, near.y, u);
      set(d, res.defIdx, { x, y, pose: ok && dummy && te > 0.3 && te < 0.7 ? 'dive' : u < 1 ? 'run' : 'stand', dir: -dir });
      if (!ok && te > 0.45) holder = near;
    }
    O.ball = ballOn(holder, lerp(from, 0, u));
    if (u >= 1) once(an, 'ctl', () => {
      audio.play(ok ? 'pass' : 'tackle');
      fx.sparks(px(holder.x), py(holder.y), ok ? '#6ad0ff' : '#ffffff');
      say(ok ? (res.rush ? 'ROUND THE KEEPER!' : dummy ? 'DUMMY!' : res.height === 'high' ? 'CHEST TRAP!' : 'CONTROLLED') : 'ROBBED!', ok ? C.green : C.red);
    });
  }

  // ---------------------------------------------------------------------------------------------
  // the keeper comes out and gets to the ball first: he punches a high one, kicks a low one away
  function cleared() {
    const HIT = an.hit, high = res.height === 'high';
    const gk0 = P0(d, 0), at = { x: car0.x + dir * 1.6, y: car0.y };
    const u = clamp01(te / HIT), run = u * u * (3 - 2 * u), t = te - HIT;
    const from = high ? 16 : 1, up = high ? Math.sin(clamp01((te - HIT + 0.3) / 0.6) * Math.PI) * 12 : 0;
    set(a, res.carrierIdx, { x: car0.x, y: car0.y, pose: t >= 0 ? 'hit' : high && te > HIT - 0.3 ? 'jump' : te > HIT - 0.3 ? 'kick' : 'stand', dir, h: high ? up * 0.8 : 0 });
    if (res.defIdx != null) set(d, res.defIdx, { x: lerp(def0.x, car0.x - dir * 1.5, run * 0.7), y: lerp(def0.y, car0.y + (def0.y >= car0.y ? 2 : -2), run * 0.7), pose: u < 1 ? 'run' : 'stand', dir: -dir });
    set(d, 0, { x: lerp(gk0.x, at.x, run), y: lerp(gk0.y, at.y, run), pose: te > HIT - 0.3 && t < 0.5 ? (high ? 'jump' : 'slide') : u < 1 ? 'run' : 'stand', dir: -dir, h: up, rot: res.gkSkillId === 'sky_somersault' ? dir * clamp01((te - HIT + 0.35) / 0.6) * Math.PI * 2 : 0 });
    if (t < 0) suspense({ idx: 0, kind: 'man', tag: 'COMES OUT', won: false, ratio: res.rush.ratio, full: true }, t < -0.3 ? 'slow' : 'clash', t < -0.3 ? u : (t + 0.3) / 0.3, car0, from);
    if (sk && t < 0) O.auras.push({ x: car0.x, y: car0.y, color: sk.color, r: 5 + u * 9, a: 0.5 });
    const gs = SKILLS[res.gkSkillId];
    if (gs) {
      const e = DEFENCE_LOOKS[gs.id]?.fx, now = { x: lerp(gk0.x, at.x, run), y: lerp(gk0.y, at.y, run) };
      if (e && t < 0.4) O.fxs.push({ ...now, dir: -dir, color: gs.color, ...e, a: Math.min(1, u * 1.5) * (1 - Math.max(0, t) * 2.5) });
      O.auras.push({ x: lerp(gk0.x, at.x, run), y: lerp(gk0.y, at.y, run), color: gs.color, r: 6 + u * 8, a: 0.7 * Math.max(0, 1 - Math.max(0, t) * 2) });
      if (t < 0) for (const g of [0.1, 0.2]) { const q = Math.max(0, run - g); O.ghosts.push({ side: d, idx: 0, x: lerp(gk0.x, at.x, q), y: lerp(gk0.y, at.y, q), pose: 'run', dir: -dir, alpha: 0.5 - g * 1.5 }); }
    }
    focus.x = car0.x; focus.y = car0.y; focus.z = t < 0 ? 1 + u * 0.9 : t < 0.4 ? 1.7 : 1;
    if (t < 0) { O.ball = { ...ballOn(car0), h: from }; return; }
    const to = res.clearTo ?? { x: car0.x + dir * 12, y: car0.y >= 16 ? 31 : 1 }, k = clamp01(t / 0.85);
    O.ball = { x: lerp(at.x, to.x, k), y: lerp(at.y, to.y, k), h: lerp(from, 0, k) + Math.sin(k * Math.PI) * (high ? 20 : 8), spin: k < 1, trail: [gs?.color ?? '#ffffff'], style: gs ? 'fire' : 'plain' };
    if (res.clearTo) { // whoever picks it up runs to it
      const [s, i] = [m.poss, m.carrier], p = P0(s, i);
      set(s, i, { x: lerp(p.x, to.x, ease(k)), y: lerp(p.y, to.y, ease(k)), pose: k < 1 ? 'run' : 'stand', dir: s === a ? dir : -dir });
    }
    once(an, 'gkc', () => {
      audio.play('block'); audio.play('smash'); fx.shake(3, 0.25);
      fx.burst(px(at.x), py(at.y) - from, { n: 16, colors: ['#ffffff', gs?.color ?? '#d28aff', '#ffe14a'], speed: 110, life: 0.4, gravity: 40 });
      say(high ? 'PUNCHED CLEAR!' : 'KICKED CLEAR!', '#d28aff');
    });
  }

  // ---------------------------------------------------------------------------------------------
  function pass() {
    const { pl } = an;
    const ok = res.outcome === 'pass_ok';
    const { lob, through } = res.path;
    const ts = te - pl.wind;
    const b = ballAt(pl, Math.max(0, ts));
    const p = pl.at(b.u);
    const heightAt = (u) => (lob ? lobHeight(u * pl.span, pl.full) * LOB_PX : sk ? 1.5 : Math.sin(u * Math.PI) * 2.5);
    const down = res.height === 'high' ? 16 : 0; // headed on from up there
    const h = heightAt(b.u) + down * (1 - b.u);
    const color = sk?.color ?? '#ffffff';
    O.shot = { stop: null, clash: 0 };
    if (ts < 0) {
      set(a, res.carrierIdx, { pose: ts > -0.15 ? (down ? 'jump' : 'kick') : 'stand', dir, h: down && ts > -0.15 ? 5 : 0 });
      O.ball = ballOn(car0, down);
      if (sk) O.auras.push({ x: car0.x, y: car0.y, color, r: 4 + (te / pl.wind) * 12, a: 0.6 });
      effect(own.both, car0, te / pl.wind);
    } else {
      set(a, res.carrierIdx, { pose: ts < 0.3 ? (down ? 'jump' : 'kick') : 'stand', dir, h: down ? 5 * Math.max(0, 1 - ts / 0.3) : 0 });
      if (res.rush) set(d, 0, { x: lerp(P0(d, 0).x, (res.rush.to ?? car0).x, clamp01(ts / 0.3)), y: lerp(P0(d, 0).y, (res.rush.to ?? car0).y, clamp01(ts / 0.3)), pose: ts < 0.5 ? 'dive' : 'stand', dir: -dir }); // too late, but a pass does not put him on the ground
      O.ball = { x: p.x, y: p.y, h, trail: [color], style: PASS_TRAIL[an.look] ?? own.trail ?? 'plain', spin: lob };
      effect(own.fly, O.ball, 1);
      once(an, 'snd', () => { audio.play('pass'); if (sk) fx.burst(px(car0.x), py(car0.y), { n: 14, colors: [color, '#fff'], speed: 90, life: 0.3, gravity: 0 }); });
      if (an.look === 'through' && b.mode === 'fly') fx.dust(px(p.x), py(p.y) + 3, dir);
    }
    // everybody the ball meets throws himself at it, and time stops for it
    for (const s of pl.stops) {
      const from = P0(d, s.idx), at = pl.at(s.u), hand = stretch(from, at);
      const after = ts - s.at;
      const start = Math.max(0, s.u - 18 / pl.len);
      const k = ease(clamp01((b.u - start) / Math.max(0.01, s.u - start)));
      const close = b.stop === s && b.mode !== 'fly';
      const up = lob && (close || (after >= 0 && after < 0.3)) ? 2 + h * 0.35 : 0;
      const o = { x: lerp(from.x, hand.x, ts < 0 ? 0 : k), y: lerp(from.y, hand.y, ts < 0 ? 0 : k), h: up, dir: from.x > at.x ? -1 : 1, pose: ts > 0 && k > 0.02 ? (close ? (lob ? 'jump' : 'dive') : 'run') : 'stand' };
      if (after >= 0) {
        if (s.won) { // it squeezed through: he stays where he landed, on the ground if he is stunned
          const home = ease(clamp01((te - (an.body - 0.35)) / 0.35)), end = m.f.p[d][s.idx], down = end.stun > 0;
          Object.assign(o, { x: lerp(hand.x, end.x, home), y: lerp(hand.y, end.y, home), pose: after < 0.3 ? 'dive' : down ? 'down' : home > 0 ? 'stand' : 'dive', h: 0 });
          once(an, `ms${s.idx}`, () => { fx.dust(px(hand.x), py(hand.y) + 4, dir); audio.play('block'); });
        } else Object.assign(o, { x: lerp(hand.x, pl.to.x, clamp01(after / 0.15)), y: lerp(hand.y, pl.to.y, clamp01(after / 0.15)), pose: after < 0.35 ? (lob ? 'jump' : 'dive') : 'stand', h: 0 });
      }
      set(d, s.idx, o);
      if (close) {
        s.skillId ??= s.idx === res.defIdx && dSkill?.type === 'intercept' ? res.dSkillId : null;
        senses(s.idx, o, b.mode === 'slow' ? b.k : 1, O.ball, res.path.to, SKILLS[s.skillId]);
        if (b.mode === 'clash') { O.ball.x += Math.sin(te * 90) * 0.2; O.ball.y += Math.cos(te * 77) * 0.2; }
        suspense(s, b.mode, b.k, p, h);
      }
      if (b.stop === s) { focus.x = p.x; focus.y = p.y; focus.z = b.mode === 'fly' ? 1.2 : s.full ? 2.1 : 1.4; }
    }
    // a lob sails over the others
    for (const n of res.near) {
      if (!n.over || n.idx === res.cutIdx) continue;
      const j = clamp01((b.u * pl.span - n.t + 0.12) / 0.3);
      if (ts > 0 && j > 0 && j < 1) set(d, n.idx, { pose: 'jump', h: Math.sin(j * Math.PI) * 6, dir: -dir });
    }
    // whoever gets to the end of it
    if (ok || res.why === 'loose') {
      const [s, j] = ok ? [a, res.recvIdx] : [d, res.cutIdx];
      const from = P0(s, j), u = ts < 0 ? 0 : b.u, k = ease(u);
      set(s, j, { x: lerp(from.x, pl.to.x, k), y: lerp(from.y, pl.to.y, k), pose: u >= 1 ? 'stand' : 'run', dir: ok ? dir : -dir, h: 0 });
      if (ok && through && u > 0 && u < 1) for (const g of [0.1, 0.2]) { const q = ease(Math.max(0, u - g)); O.ghosts.push({ side: s, idx: j, x: lerp(from.x, pl.to.x, q), y: lerp(from.y, pl.to.y, q), pose: 'run', dir, alpha: 0.5 - g * 1.5 }); }
    }
    if (b.mode === 'done') {
      focus.x = pl.to.x; focus.y = pl.to.y; focus.z = pl.stops.length ? 1.5 : 1;
      O.ball = { x: pl.to.x, y: pl.to.y, h: res.reception === 'high' ? 16 : pl.cut ? h * (1 - clamp01((ts - pl.end) / 0.2)) : 0 };
      once(an, 'end', () => {
        if (!ok) { audio.play('intercept'); fx.shake(1.5, 0.15); }
        fx.sparks(px(pl.to.x), py(pl.to.y), ok ? '#6ad0ff' : dSkill?.color);
        say(ok ? (through ? 'THROUGH BALL!' : 'GOT IT!') : pl.cut ? 'CUT OUT!' : 'LOOSE BALL!', ok ? C.green : C.red);
      });
    }
  }
}

// Cut-in while time stands still before a skill: the player, his skill icon and speed lines. The name of
// the skill is in the bottom panel.
export function drawCutIn(r, an) {
  if (!an?.star || an.t >= an.intro) return;
  const sk = an.sk || an.dsk;
  const { p, side } = an.star;
  const k = an.t / an.intro;
  const slide = k < 0.18 ? 1 - k / 0.18 : k > 0.85 ? (k - 0.85) / 0.15 : 0;
  const x = slide * (k < 0.5 ? -W : W), y = 66, h = 60;
  const { ctx } = r, tone = sideTone(side === 'home');
  r.rect(x - 20, y + 3, W + 60, h, 'rgba(3,6,14,0.5)');
  ctx.fillStyle = shade(ctx, y, h, ['#1c2850', '#070b1a']); ctx.fillRect(x - 20, y, W + 60, h);
  ctx.save(); ctx.beginPath(); ctx.rect(x - 20, y, W + 60, h); ctx.clip();
  rays(r, x + 350, y + h / 2, an.t * 6, sk.color, { alpha: 0.3, n: 16 });
  ctx.restore();
  slab(r, x + 60, y, 250, h, shade(ctx, y, h, tone), { l: 34, rt: 34 });
  for (const dx of [57, 310]) slab(r, x + dx, y, 3, h, D.gold, { l: 34, rt: 34 });
  slab(r, x + 118, y, 110, h, 'rgba(5,9,20,0.35)', { l: 34, rt: 34 }); // the shirt has the colour of the slab
  r.rect(x - 20, y, W + 60, 1.4, sk.color); r.rect(x - 20, y + h - 1.4, W + 60, 1.4, sk.color);
  for (let i = 0; i < 16; i++) r.rect(x + ((i * 53 + an.t * 700) % W), y + 4 + ((i * 11) % 52), 30 + (i % 3) * 20, 1, i % 2 ? sk.color : '#ffffff55');
  const kit = side === 'home' ? (p.pos === 'GK' ? keeperKit() : homeKit()) : p.pos === 'GK' ? '#9cf07a' : OPP;
  // his face fills the band, the hair breaks out of it
  face(r, lookOf(p), kit, x + 90, y - 30, 170, h + 30, { s: 0.68, cy: 0.68, mood: 'shout', flip: side !== 'home' });
  const z = 44 * (0.8 + 0.2 * Math.min(1, k * 6)); // his skill: the portrait of it with the badge of its kind
  if (sk.national) drawIcon(r, sk.id, x + 352 - z * 0.8, y + h / 2 - z * 0.8, z * 1.6); // the sign of his country breaks out of the band
  else iconTile(r, sk.id, x + 352 - z / 2, y + h / 2 - z / 2, z, sk.color, { tip: false, art: true });
}
