// Choreography and camera of a shot: slow motion and a clash with every man in the lane, bodies thrown
// about by the power of the ball, the net bulging or tearing, and the close-up of the two rivals.
import { face } from './common.js';
import { D as C, UI, COAL, LINE, OPP, inkOf, sent, slab } from './theme.js';
import { display, sideTone } from './chrome.js';
import { kindBadge } from './kind_icons.js';
import { kindOf } from '../data/skill_kinds.js';
import { lookOf } from './look.js';
import { homeKit, keeperKit } from './kits.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { SKILLS } from '../data/skills.js';
import { px, py, PXL, PWP } from './pitch.js';
import { FIELD } from './turf.js';
import { view } from './renderer.js';
import { GOAL_Y0, GOAL_Y1 } from '../engine/field.js';
import { THROW } from '../engine/match.js';
import { shotTimeline, ballAt } from './shot_timeline.js';
import { SHOT_LOOKS, DEFENCE_LOOKS } from './looks.js';
import { MID, REST, restAt } from './match_camera.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const ease = (k) => k * k * (3 - 2 * k);
const VIEW = { y0: 0, y1: 186 }; // the band of the screen the camera fills
const REACH = 3.9, GLOVE = 5.5; // a diving keeper's gloves: field units in front of him, pixels above the grass
const HIGH = [0, 5, 15, 24];
const TURNS = [0, 0.25, 1, 2];
const TRAIL = { drive: 'fire', curve: 'ribbon', volley: 'bolt', long: 'rings', knuckle: 'dots', meteor: 'fire', phantom: 'ribbon', bicycle: 'bolt', diving: 'ribbon', sliding: 'fire', heel: 'dots', howitzer: 'fire', storm: 'bolt', ram: 'rings', anvil: 'beam' };

export function startShot(an) {
  const { res } = an;
  const look = an.sk?.anim ?? (res.cmd === 'volley' ? 'volley' : undefined);
  const tl = shotTimeline(res, look);
  for (const s of tl.stops) s.skillId = s.kind === 'gk' || s.rush ? res.gkSkillId : s.eng ? res.dSkillId : s.skillId ?? null;
  const gk = tl.stops.find((s) => s.kind === 'gk'), slow = res.atGoal && tl.segs.find((g) => g.mode === 'slow' && g.stop === gk);
  an.ask = slow ? tl.wind + slow.t0 + (slow.t1 - slow.t0) * 0.45 : null; // here the picture waits for the player's keeper
  Object.assign(an, {
    tl, look, body: tl.dur, hit: tl.wind + tl.end, tag: 'SHOT',
  });
}

// `once` that stays silent when the player skipped to the end (only the final whistle of it all is played)
const once = (an, name, fn, final = false) => {
  if (an.fired.has(name)) return;
  an.fired.add(name);
  if (!an.skipped || final) fn();
};

const ballHeight = (an, u) => {
  const own = SHOT_LOOKS[an.look]?.h;
  if (own) return own(u);
  if (an.look === 'anvil') return lerp(24, 2, u * u); // from above everybody
  if (an.look === 'howitzer') return 3 + Math.sin(u * Math.PI) * 11;
  if (an.look === 'storm' || an.look === 'ram') return 3;
  if (an.res.cmd === 'header') return lerp(an.look === 'diving' ? 8 : 13, 3, u);
  if (an.look === 'bicycle') return lerp(15, 3, u);
  if (an.look === 'sliding') return 1 + Math.sin(u * Math.PI) * 2;
  if (an.look === 'drive') return 3;
  if (an.look === 'meteor') return lerp(7, 3, u);
  if (an.look === 'knuckle') return 4 + Math.sin(u * 23) * 2;
  if (an.look === 'curve' || an.look === 'phantom') return 2 + Math.sin(u * Math.PI) * 7;
  if (an.look === 'volley') return 5 + Math.sin(u * Math.PI) * 5;
  if (an.look === 'long') return 3 + Math.sin(u * Math.PI) * 20;
  return 2 + Math.sin(u * Math.PI) * 4;
};

export function shotFrame(an, O, te, dt, set) {
  const { res, tl, sk } = an;
  const { dir, wind: WIND } = tl;
  const a = res.side, d = a === 'home' ? 'away' : 'home';
  const car0 = res.pos0[a][res.carrierIdx];
  const color = sk?.color ?? '#ffffff';
  const header = res.cmd === 'header', L = SHOT_LOOKS[an.look] ?? {};
  const effect = (e, x, y, o) => e && O.fxs.push({ x, y, dir, color, ...e, ...o });
  const ts = te - WIND;
  const wu = clamp01(te / WIND);
  const focus = { x: car0.x, y: car0.y, z: 1 };
  O.shot = { t: ts, stop: null, clash: 0 };

  if (ts < 0) {
    const meteor = an.look === 'meteor';
    const flat = an.look === 'diving' || an.look === 'sliding' || !!L.flat; // he throws himself at it
    const air = ['volley', 'bicycle'].includes(an.look) || meteor || !!L.air || (header && !flat);
    const up = clamp01((te - (WIND - 0.4)) / 0.4); // the jump just before he strikes it
    const top = an.look === 'anvil' || L.high; // struck at the top of his jump
    const h = air ? Math.sin(up * (top ? 0.55 : 1) * Math.PI) * (top ? 26 : 11) : 0; // the anvil strikes at the top of his jump
    const x = car0.x - dir * 0.8 * wu;
    set(a, res.carrierIdx, flat && up > 0 ? { pose: header ? 'dive' : 'slide', dir, x: car0.x - dir * 3 * (1 - up), y: car0.y, h: header ? Math.sin(up * Math.PI) * 6 : 0, rot: 0 }
      : { pose: air && up > 0 ? 'jump' : te > WIND - 0.06 ? 'kick' : te > WIND - 0.45 ? 'wind' : 'stand', dir, x, y: car0.y, h, rot: sk && ['volley', 'bicycle'].includes(an.look) ? -dir * up * Math.PI * 2 : 0 });
    // a high ball drops onto the receiver's head or boot
    O.ball = { x: x + 1.1 * dir, y: car0.y + 0.6, h: top ? lerp(16, 34, wu) : res.height === 'high' ? lerp(16, header ? 13 : 7, wu) : h * 0.6 };
    if (meteor) { // up into the sky, and back down in flames
      O.ball = { ...O.ball, h: 7 + Math.sin(wu * Math.PI) * 62, spin: true, style: 'fire', trail: [color] };
      O.fxs.push({ type: 'swirl', x: car0.x, y: car0.y, r: 10 + wu * 10, color, a: wu });
    }
    for (const w of [L.wind, L.wind2]) if (w) effect(w, car0.x, car0.y, { a: w.type === 'lightning' ? up : wu, r: (w.r ?? 10) * (w.inward ? 1.15 - wu : 0.4 + wu * 0.6) });
    if (an.look === 'storm' && up > 0) O.fxs.push({ type: 'lightning', x: car0.x + 1.1 * dir, y: car0.y, color, a: up });
    if (an.look === 'howitzer') O.fxs.push({ type: 'shock', x: car0.x, y: car0.y, r: 34 * (1 - wu) + 5, color, a: wu }); // all the air is drawn in
    if (an.look === 'ram') { O.players[`${a}${res.carrierIdx}`].x -= dir * 2.5 * Math.sin(wu * Math.PI); fx.dust(px(car0.x), py(car0.y) + 5, dir); } // paws the ground like a bull
    if (sk) {
      O.auras.push({ x: car0.x, y: car0.y, color, r: 4 + wu * 14, a: 0.25 + wu * 0.5 });
      focus.z = 1.5;
    }
  } else {
    set(a, res.carrierIdx, { pose: header ? 'jump' : ts < 0.4 ? 'kick' : 'stand', h: header ? Math.max(0, 6 - ts * 30) : 0, dir });
    once(an, 'kick', () => {
      audio.play('shoot');
      const s = tl.from;
      if (sk) {
        fx.shake(3, 0.25);
        fx.flash(color, 0.18);
        fx.burst(px(s.x), py(s.y), { n: 18, colors: [color, '#ffffff'], speed: 110, life: 0.35, gravity: 0, spread: 1.6, angle: dir > 0 ? 0 : Math.PI });
      } else fx.dust(px(s.x), py(s.y), dir);
    });
  }

  const b = ballAt(tl, Math.max(0, ts));
  const p = tl.at(b.u);
  if (ts >= 0) {
    const h = ballHeight(an, b.u);
    O.ball = { x: p.x, y: p.y, h, spin: true, trail: [color], style: sk ? TRAIL[an.look] ?? L.trail ?? 'ribbon' : 'plain' };
    if (b.mode !== 'done') for (const f of [L.fly2, L.fly]) if (f) effect(f, p.x, p.y, { h, a: 1, r: f.r * (f.grow ? 0.6 + b.u * (f.grow === true ? 1.5 : f.grow) : 1) });
    if (L.clash && b.mode === 'clash') effect(L.clash, p.x, p.y, { a: 1 - b.k * 0.6, r: (L.clash.r ?? 10) * (0.3 + b.k * 0.7) });
    for (let q = 1; q <= (b.mode === 'done' ? 0 : L.balls ?? 0); q++) O.fxs.push({ type: 'ghostball', x: p.x - dir * 0.6, y: p.y - Math.sin(Math.min(1, b.u) * Math.PI) * 6 * q, h, a: 0.5, color });
    if ((['howitzer', 'anvil'].includes(an.look) || L.start) && ts < 0.35) O.fxs.push({ type: 'shock', x: tl.from.x, y: tl.from.y, r: 6 + ts * 110, color, a: 1 - ts / 0.35 });
    if (an.look === 'storm' && b.mode === 'clash') O.fxs.push({ type: 'lightning', x: p.x, y: p.y, color, a: 1 - b.k * 0.5 });
    if (an.look === 'ram' && b.mode !== 'done') O.fxs.push({ type: 'horns', x: p.x, y: p.y, h, dir, color, a: b.mode === 'clash' ? 1 : 0.7 });
    if (an.look === 'phantom' && b.mode !== 'done') { // two more balls that are not there
      const off = Math.sin(Math.min(1, b.u) * Math.PI) * 4.5;
      for (const q of [-1, 1]) O.fxs.push({ type: 'ghostball', x: p.x - dir * 0.6, y: p.y + q * off, h, a: 0.4 + Math.sin(te * 30 + q) * 0.15, color });
    }
    if (sk && b.mode === 'fly' && (L.dust || ['drive', 'meteor', 'ram', 'howitzer'].includes(an.look))) fx.dust(px(p.x), py(p.y) + 3, dir); // it scorches the grass
    if (b.mode === 'clash') { // it grinds against him
      O.ball.x += Math.sin(te * 90) * 0.25;
      O.ball.y += Math.cos(te * 77) * 0.25;
    }
    if (sk && b.mode !== 'done') fx.burst(px(p.x), py(p.y) - h, { n: 1, colors: [color, '#fff'], speed: 22, life: 0.3, gravity: 0, size: 2.2 });
  }

  // ---- the men in the way ----
  for (const s of tl.stops) {
    if (ts < 0 && !s.eng && !s.rush && s.kind !== 'gk') continue;
    const from = res.pos0[d][s.idx];
    const hit = tl.at(s.u);
    const clashEnds = s.at;
    const arrive = clashEnds - (s.full ? 0.42 : 0.12);
    const after = ts - clashEnds;
    if (after < 0) {
      const start = s.eng || s.rush ? -WIND : Math.max(0, arrive - 1.1);
      const k = ease(clamp01((ts - start) / Math.max(0.05, arrive - start)));
      const close = ts > arrive - (s.full ? 0.5 : 0.2);
      const shove = ts > arrive ? clamp01((ts - arrive) / 0.4) * 0.8 * dir : 0; // the ball pushes him back
      const gk = s.kind === 'gk';
      set(d, s.idx, {
        x: lerp(from.x, hit.x + dir * (gk ? REACH - 0.6 : 0.9), k) + shove, h: gk && close ? Math.max(0, ballHeight(an, s.u) - GLOVE) : 0, y: lerp(from.y, hit.y, k),
        pose: close ? (header && s.eng ? 'jump' : 'dive') : s.kind === 'gk' ? 'stand' : 'run', dir: -dir,
      });
    } else beaten(s, hit, after);
  }
  // nobody to beat: the keeper is on the ground, went the other way, or watches it go wide
  if (res.gkDown) set(d, 0, { x: res.pos0[d][0].x, y: res.pos0[d][0].y, pose: 'down', dir: -dir });
  else if (!tl.stops.some((s) => s.kind === 'gk' || s.rush) && res.outcome !== 'shot_blocked' && ts > 0) {
    const g = res.pos0[d][0];
    const gy = tl.pkDive ?? lerp(g.y, tl.to.y, 0.5);
    set(d, 0, { x: g.x, y: lerp(g.y, gy, ease(clamp01(ts / 0.3))), pose: 'dive', dir: -dir });
  }

  // ---- slow motion, clash, close-up ----
  if (ts >= 0 && b.stop?.skillId && b.mode !== 'fly') defenceSkill(b.stop, b.mode === 'slow' ? b.k : 1);
  if (ts >= 0 && b.stop) {
    const s = b.stop;
    const id = `${s.kind}${s.idx}`;
    O.shot.stop = s;
    O.shot.clash = b.mode === 'clash' ? b.k : 0;
    focus.x = p.x + dir * 1.5; focus.y = p.y; focus.z = b.mode === 'fly' ? 1.25 : s.full ? 2.1 : 1.4;
    if (s.full && b.mode !== 'fly') O.dim = b.mode === 'slow' ? 0.45 * clamp01(b.k * 4) : 0.45;
    if (s.full && b.mode === 'slow') {
      once(an, `h1${id}`, () => audio.play('heart'));
      if (b.k > 0.5) once(an, `h2${id}`, () => audio.play('heart'));
    }
    if (b.mode === 'clash') {
      once(an, `cl${id}`, () => { audio.play('clash'); fx.shake(s.full ? 3 : 1.5, s.full ? 0.45 : 0.15); fx.flash('#ffffff', 0.08); });
      if (s.full) {
        fx.burst(px(p.x), py(p.y) - O.ball.h, { n: 2, colors: [color, '#ffe14a', '#ffffff'], speed: 130, life: 0.25, gravity: 0, size: 1.6 });
        O.lines = { x: p.x, y: p.y, h: O.ball.h, color };
      }
    }
  } else if (ts >= 0) { focus.x = p.x; focus.y = p.y; focus.z = 1.25; }

  if (ts >= tl.end) ending(ts - tl.end);
  moveCamera(an, O, focus, te, dt);

  // -------------------------------------------------------------------------------------------
  function beaten(s, hit, t) {
    const id = `${s.kind}${s.idx}`;
    const X = px(hit.x), Y = py(hit.y);
    if (!s.won) { // he stopped it; a close one drives him back first
      const slide = s.tier === 0 ? ease(clamp01(t / 0.45)) : 0;
      // the keeper never slides over his own line
      const gk = s.kind === 'gk', stay = ease(clamp01(t / 0.5)); // play goes on: he stays where the engine has him (`to`)
      const x = gk ? lerp(hit.x + dir * (REACH + 0.2), s.to?.x ?? tl.goalX - dir * 0.5, s.to ? stay : slide) : lerp(hit.x + dir * 1.7, s.to?.x ?? hit.x + dir * 4.7, slide || clamp01(t / 0.3));
      const y = gk ? lerp(hit.y, s.to?.y ?? hit.y, stay) : lerp(hit.y, s.to?.y ?? hit.y, clamp01(t / 0.3));
      set(d, s.idx, { x, y, pose: gk && t < 0.8 ? 'dive' : 'stand', dir: -dir, h: gk ? Math.max(0, ballHeight(an, s.u) - GLOVE) * (1 - ease(clamp01(t / 0.3))) : 0 });
      const arms = gk ? lerp(REACH, 1.2, res.outcome === 'shot_saved' && !res.corner ? clamp01((t - 0.7) / 0.15) : 0) : 1.2; // up again, the ball against his chest
      s.end = { x: x - dir * arms, y };
      if (slide > 0 && slide < 1) fx.dust(px(x), py(hit.y) + 4, -dir);
      return;
    }
    const tier = s.tier;
    // a keeper hit hard goes into the net with the ball
    const inNet = s.kind === 'gk' && tier >= 2;
    const dur = 0.35 + tier * 0.13;
    const k = clamp01(t / dur);
    const near = s.kind === 'gk' ? REACH + 0.2 : 0.9;
    const far = inNet ? Math.max(1, Math.abs(tl.goalX - hit.x) + 2.5 - near) : THROW[tier];
    const side = hit.y >= 16 ? 1 : -1;
    let x = hit.x + dir * (near + far * (1 - (1 - k) * (1 - k)));
    if (s.kind === 'man') x = dir > 0 ? Math.min(x, tl.goalX - 2) : Math.max(x, tl.goalX + 2); // he lands on the pitch
    let y = hit.y + (inNet ? 0 : side * tier * 1.2 * k);
    if (s.to) { const u = 1 - (1 - k) * (1 - k); x = lerp(hit.x + dir * near, s.to.x, u); y = lerp(hit.y, s.to.y, u); } // where the engine has him, and there he stays
    set(d, s.idx, {
      x, y, pose: k < 1 ? 'hit' : 'down', dir: -dir,
      h: Math.sin(k * Math.PI) * (inNet ? 5 : HIGH[tier]), rot: k < 1 && !inNet ? dir * TURNS[tier] * k * Math.PI * 2 : 0,
    });
    if (tier >= 2 && k < 1) O.ghosts.push({ side: d, idx: s.idx, x: x - dir * 1.8, y, pose: 'hit', dir: -dir, alpha: 0.3 });
    once(an, `bt${id}`, () => {
      if (tier) { audio.play(tier >= 2 ? 'smash' : 'tackle'); fx.shake(1.5 + tier * 1.5, 0.25); }
      fx.burst(X, Y, { n: 6 + tier * 9, colors: ['#ffffff', color, '#8fc88a'], speed: 60 + tier * 45, life: 0.45, gravity: 60, spread: 1.8, angle: dir > 0 ? 0 : Math.PI });
    });
  }

  // Auto-used skills of the man in the way: walls for blockers, hands and footwork for keepers.
  function defenceSkill(s, k) {
    const g = SKILLS[s.skillId];
    const o = O.players[`${d}${s.idx}`];
    if (!g || !o) return;
    const at = { x: o.x - dir * 1.2, y: o.y, dir: -dir, color: g.color, a: Math.min(1, k * 2) };
    const L = DEFENCE_LOOKS[g.id] ?? {};
    if (L.fx) O.fxs.push({ x: o.x, y: o.y, dir: -dir, color: g.color, a: Math.min(1, k * 1.5), ...L.fx, r: (L.fx.r ?? 12) * (0.5 + k * 0.5) });
    if (g.type === 'block' || g.type === 'air') { O.fxs.push({ type: 'barrier', ...at, big: !!L.big, small: !!L.small }); return; }
    if (L.hands) { O.fxs.push({ type: 'hands', ...at, n: L.hands[0], size: L.hands[1] }); return; }
    if (g.id === 'absolute_zero') { O.fxs.push({ type: 'ice', ...at }); return; } // a sheet of ice across the goal
    if (g.id === 'vacuum_grip') { O.fxs.push({ type: 'hands', ...at, n: 1, size: 3.2 }, { type: 'shock', x: at.x, y: o.y, r: 30 * (1 - k) + 4, color: g.color, a: k }); return; }
    if (g.id === 'titan_hands') O.fxs.push({ type: 'hands', ...at, n: 1, size: 5 });
    else if (g.id === 'quick_hands') O.fxs.push({ type: 'hands', ...at, n: 5, size: 1.6 });
    else if (g.id === 'super_save') O.fxs.push({ type: 'hands', ...at, n: 1, size: 2.6 }, { type: 'swirl', x: o.x, y: o.y, r: 9 + k * 8, color: g.color, a: k });
    else { // cat reflex zigzags to the ball, angle cut comes charging off the line
      const zig = g.id === 'cat_reflex' ? 3 : L.zig ?? 0;
      for (let i = 1; i <= 4; i++) O.ghosts.push({ side: d, idx: s.idx, x: o.x + dir * i * (zig ? 0.5 : 1.3), y: o.y + (i % 2 ? zig : -zig), pose: zig ? 'dive' : 'run', dir: -dir, alpha: 0.5 - i * 0.1 });
      O.auras.push({ x: o.x, y: o.y, color: g.color, r: 9 + k * 5, a: 0.6 * k });
    }
  }

  function ending(t) {
    const e = tl.at(1);
    if (res.goal) {
      const last = tl.stops[tl.stops.length - 1];
      const force = last?.kind === 'gk' ? last.tier : 1;
      const depth = 2.6; // into the net, field units
      O.net = { t, y: e.y, amp: res.netTorn ? 13 : [3, 6, 9, 12][force], torn: res.netTorn };
      if (res.netTorn) O.ball = { x: e.x + dir * Math.min(26, t * 34), y: e.y - Math.min(1, t) * 2, h: 3 + Math.min(26, t * 34) * 0.9, spin: true, trail: [color, '#ffffff'] };
      else {
        const k = clamp01(t / 0.18);
        O.ball = { x: e.x + dir * depth * (t < 0.5 ? k : Math.max(0.5, 1 - (t - 0.5))), y: e.y, h: Math.max(0, 4 - t * 9), spin: t < 0.5 };
      }
      focus.x = tl.goalX - dir * 3; focus.y = e.y; focus.z = t < tl.tail - 0.45 ? (res.netTorn || force >= 2 ? 2 : 1.6) : 1;
      once(an, 'gl', () => {
        audio.play(a === 'home' ? 'goal' : 'concede');
        if (a === 'home') audio.goalMusic();
        audio.play(res.netTorn ? 'rip' : 'whistle');
        if (a === 'home') { fx.confetti(px(e.x) - 24 * dir, py(e.y)); fx.flash('#ffffff', 0.3); fx.shake(4, 0.4); }
        else { fx.flash('#ff3030', 0.3); fx.shake(3, 0.4); }
        an.label = { text: a === 'home' ? (res.netTorn ? 'GOAL! THROUGH THE NET!' : 'GOAL!') : 'THEY SCORE', color: a === 'home' ? C.gold : C.red };
        if (res.netTorn) {
          fx.shake(7, 0.6);
          fx.burst(px(e.x) + dir * 12, py(e.y), { n: 30, colors: ['#ffffff', '#cfd8e8', color], speed: 140, life: 0.9, gravity: 90, size: 1.6, spread: 2.2, angle: dir > 0 ? 0 : Math.PI });
        }
      }, true);
      return;
    }
    if (res.outcome === 'shot_miss') {
      O.ball = { x: e.x + dir * Math.min(6, t * 14), y: e.y, h: 2, spin: true };
      focus.z = 1;
      once(an, 'sv', () => { audio.play('whistle'); an.label = { text: 'WIDE!', color: C.dim }; }, true);
      return;
    }
    const s = tl.stops[tl.stops.length - 1];
    const hold = s.end ?? tl.at(s.u);
    focus.x = hold.x; focus.y = hold.y; focus.z = t < 0.5 ? 1.7 : 1;
    if (res.corner) { // off him and behind
      const hx = tl.at(s.u);
      const k = clamp01(t / 0.7);
      O.ball = { x: lerp(hx.x, tl.goalX + dir, k), y: lerp(hx.y, hx.y >= 16 ? 27 : 5, k), h: Math.sin(k * Math.PI) * 22, spin: true };
    } else if (res.outcome === 'shot_rebound') {
      const k = clamp01(t / (tl.tail - 0.1)), to = res.loose; // to where somebody runs onto it
      O.ball = { x: lerp(hold.x, to.x + 1.1 * dir, k), y: lerp(hold.y, to.y + 0.6, k), h: 2 + Math.sin(clamp01(t) * Math.PI) * 8, spin: true };
    } else O.ball = { x: hold.x, y: hold.y + 0.4, h: s.kind === 'gk' ? GLOVE : Math.max(0, Math.sin(clamp01(t / 0.4) * Math.PI) * 9) };
    once(an, 'sv', () => {
      const X = px(hold.x) - 6 * dir, Y = py(hold.y) - 20;
      if (s.kind === 'man') {
        const g = s.skillId ? SKILLS[s.skillId] : null;
        audio.play('block'); fx.sparks(X, Y + 16, '#ffffff');
        an.label = { text: 'BLOCKED!', color: g?.color ?? C.blue };
      } else {
        audio.play('save'); fx.sparks(X, Y + 16, '#d28aff');
        const label = res.outcome === 'shot_rebound' ? 'PARRIED!' : res.corner ? 'TIPPED BEHIND!' : s.tier === 0 ? 'HELD ON THE LINE!' : 'SAVED!';
        an.label = { text: label, color: '#d28aff' };
      }
      fx.shake(2, 0.15);
    }, true);
  }
}

// Eases the match camera towards `focus` {x, y, z} (field units) and back out before the animation ends.
export function moveCamera(an, O, focus, te, dt) {
  const c = an.cam;
  if (te > an.body - 0.4) focus.z = 1; // back to where the match camera takes over (match_camera.js)
  else focus.z += an.punch ?? 0; // closer while the world stands still
  const k = 1 - Math.exp(-dt * (an.punch ? 16 : focus.z > c.z ? 9 : 7));
  // far away it only leans after the ball; the closer it is, the more it goes to where things happen
  const X = px(focus.x), Y = py(focus.y), far = restAt(X, Y), near = clamp01((c.z - REST) * 2.5);
  c.z = lerp(c.z, Math.max(REST, focus.z), k);
  c.x = lerp(c.x, lerp(far.x, X, near), k);
  c.y = lerp(c.y, lerp(far.y, Y, near), k);
  // keep the view on the pitch, with a little room behind each goal
  const hw = 240 / c.z, hh = (VIEW.y1 - VIEW.y0) / 2 / c.z;
  const room = 10 + 30 * clamp01((c.z - 1) * 2);
  O.cam = {
    z: c.z, x: Math.max(hw - room, Math.min(480 + room - hw, c.x)), y: Math.max(VIEW.y0 + hh - 3, Math.min(VIEW.y1 - hh + 3, c.y)),
    cx: MID.x, cy: MID.y,
  };
}

// Runs `draw` through the camera, clipped to the pitch band (`y1`: how far down that goes).
export function withCamera(r, cam, draw, y1 = VIEW.y1) {
  if (!cam) { draw(); return; }
  const { ctx } = r;
  ctx.save();
  ctx.beginPath();
  ctx.rect(view.x0, VIEW.y0, view.w, y1 - VIEW.y0);
  ctx.clip();
  applyCam(ctx, cam);
  draw();
  ctx.restore();
}

export function applyCam(ctx, cam) {
  ctx.translate(cam.cx, cam.cy);
  ctx.scale(cam.z, cam.z);
  ctx.translate(-cam.x, -cam.y);
}

// The goal being shot at, seen from close up: a deep net that bulges or tears. The stands behind it: stadium.js.
export function drawGoal(r, an, O) {
  const { tl } = an;
  if (!tl || !O?.cam) return;
  const right = tl.dir > 0;
  const x0 = right ? PXL + PWP : PXL, dir = tl.dir;
  const deep = 6 + 10 * clamp01((O.cam.z - 1) * 2);
  const { ctx } = r;
  const X = (v) => x0 + dir * v;
  const box = (v, y, w, h, c) => r.rect(right ? X(v) : X(v + w), y, w, h, c);
  const y0 = py(GOAL_Y0), y1 = py(GOAL_Y1);
  box(0, y0, deep, y1 - y0, '#0d3a18');
  const net = O.net;
  const iy = net ? py(net.y) : 0;
  const amp = net ? net.amp * Math.exp(-net.t * 2.2) * Math.cos(net.t * 13) + net.amp * 0.25 * Math.exp(-net.t) : 0;
  const bulge = (v, y) => X(v + (net ? amp * (v / deep) * Math.exp(-(((y - iy) / 11) ** 2)) : 0));
  const hole = (v, y) => net?.torn && v > deep * 0.45 && Math.abs(y - iy) < 6 + Math.sin(v * 3) * 1.5;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  const line = (pts) => { let pen = false; for (const [v, y] of pts) { if (hole(v, y)) { pen = false; continue; } if (pen) ctx.lineTo(bulge(v, y), y); else ctx.moveTo(bulge(v, y), y); pen = true; } };
  const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
  for (let v = 0; v <= deep + 0.01; v += deep / 5) line(steps(26).map((k) => [v, lerp(y0, y1, k)]));
  for (let y = y0; y <= y1 + 0.01; y += (y1 - y0) / 12) line(steps(6).map((k) => [k * deep, y]));
  if (net?.torn) for (let i = 0; i < 7; i++) { // loose threads
    const y = iy + (i < 4 ? -6 : 6), v = deep * (0.5 + (i % 4) * 0.15);
    ctx.moveTo(X(v), y);
    ctx.lineTo(X(v + 3 + Math.sin(net.t * 8 + i) * 2), y + (i < 4 ? 4 : -4) * Math.cos(net.t * 6 + i));
  }
  ctx.stroke();
  ctx.restore();
  r.rect(x0 - (right ? 0 : 1), y0, 1, y1 - y0, '#ffffff');
  const ring = net ? Math.sin(net.t * 70) * Math.exp(-net.t * 5) * net.amp * 0.12 : 0; // the frame trembles with the net
  for (const y of [y0 - 1, y1 + 1]) { r.circle(x0 + ring * 0.5, y + ring, 1.7, '#ffffff'); r.circle(x0 + ring * 0.5 + 0.4, y + ring + 0.4, 0.8, '#c4ccd2'); }
}

// darkens the grass, not the players
export function drawDim(r, O) {
  if (O?.dim) r.rect(FIELD.x0, FIELD.y0, FIELD.x1 - FIELD.x0, FIELD.y1 - FIELD.y0, `rgba(4,6,20,${O.dim})`);
}

export function drawSpeedLines(r, O, t) {
  if (!O?.lines) return;
  const { ctx } = r;
  const X = px(O.lines.x), Y = py(O.lines.y) - O.lines.h;
  ctx.save();
  ctx.strokeStyle = O.lines.color;
  ctx.lineWidth = 0.8;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + Math.floor(t * 24) * 0.7;
    const near = 26 + ((i * 37) % 22);
    ctx.moveTo(X + Math.cos(a) * near, Y + Math.sin(a) * near);
    ctx.lineTo(X + Math.cos(a) * 170, Y + Math.sin(a) * 170);
  }
  ctx.stroke();
  ctx.restore();
}

// Lower third until an exchange is decided: the man on the ball against whoever is next in his way.
// All the words of the animation live here, so that the pitch only shows the action.
export function drawCloseUp(r, an, O, t) {
  const { res } = an, Y = 186, HH = 84;
  const s = O?.shot?.stop ?? null;
  const kitOf = (side, p) => (side === 'home' ? (p.pos === 'GK' ? keeperKit() : homeKit()) : p.pos === 'GK' ? '#9cf07a' : OPP);
  const colOf = (side) => sideTone(side === 'home');
  const d = res.side === 'home' ? 'away' : 'home';
  const shooter = { p: an.shooter, side: res.side, tag: an.tag };
  const rival = s ? { p: an.rivals[s.idx], side: d, tag: s.kind === 'gk' ? 'KEEPER' : s.tag ?? 'BLOCK' } : null;
  const [L, R] = res.side === 'home' ? [shooter, rival] : [rival, shooter];
  r.band(Y, HH, UI.page);
  const shake = O?.shot?.clash ? 1.5 : 0;
  const side = (o, left) => {
    if (!o) return;
    const jx = Math.sin(t * 70 + (left ? 0 : 2)) * shake, jy = Math.cos(t * 83) * shake, { ctx } = r;
    ctx.save();
    ctx.beginPath();
    if (left) { ctx.moveTo(view.x0, Y); ctx.lineTo(190, Y); ctx.lineTo(160, Y + HH); ctx.lineTo(view.x0, Y + HH); } else { ctx.moveTo(320, Y); ctx.lineTo(view.x1, Y); ctx.lineTo(view.x1, Y + HH); ctx.lineTo(290, Y + HH); }
    ctx.clip();
    ctx.fillStyle = sideTone(o.side === 'home'); ctx.fillRect(view.x0, Y, view.w, HH);
    const fx0 = left ? 74 + view.l / 2 : 290 + (view.r - 480) / 2; // between his name and the middle
    r.rect(fx0, Y, 116, HH, 'rgba(255,255,255,0.35)'); // the shirt has the colour of the slab
    face(r, lookOf(o.p), kitOf(o.side, o.p), fx0 + jx, Y + jy, 116, HH, { s: 0.74, cx: left ? 0.45 : 0.5, cy: 0.62, mood: shake || o === shooter ? 'shout' : 'stern', flip: !left });
    ctx.restore();
    const c = '#ffffff', x = left ? view.l + 8 : view.r - 8, align = left ? 'left' : 'right';
    r.text(o.p.name, x, Y + 6, { c, bold: true, size: 11, align, max: 74 });
    r.text(sent(o.tag), x, Y + 20, { c, size: 8, align });
  };
  side(L, true);
  side(R, false);
  slab(r, 189, Y, 3, HH, COAL, { l: 30, rt: 30 }); slab(r, 318, Y, 3, HH, COAL, { l: 30, rt: 30 });
  r.band(Y, 1.4, COAL);
  for (let i = 0; i < 9; i++) r.rect(186 + ((i * 47 + t * 400) % 96), Y + 6 + ((i * 29) % 72), 10, 1, LINE);
  const mid = 240;
  if (!s) {
    const g = an.sk ?? (an.t < an.intro ? an.dsk : null);
    if (g) kindBadge(r, kindOf(g), mid - 11, Y + 7, 22, { rim: g.color });
    r.text(g ? g.name : sent(an.tag), mid, Y + 34, { c: inkOf(g?.color), size: 16, bold: true, align: 'center', max: 110 });
    return;
  }
  display(r, 'VS', mid, Y + 7, 26, { align: 'center', fill: UI.main, drop: COAL });
  // tug of war: swings while it is open, tips over during the clash
  const win = (s.won ? 1 : -1) * (res.side === 'home' ? 1 : -1) * Math.min(1, 0.35 + Math.abs(Math.log(s.ratio)) * 0.9);
  const swing = Math.sin(t * 13) * 0.25;
  const k = O.shot.clash;
  const v = lerp(swing, win, ease(clamp01((k - 0.45) / 0.55)));
  r.rect(192, Y + 42, 96, 7, colOf(R.side));
  r.rect(192, Y + 42, 48 + v * 46, 7, colOf(L.side));
  r.rect(192 + 47 + v * 46, Y + 39, 2.5, 13, COAL);
  const names = [an.sk, s.skillId ? SKILLS[s.skillId] : null].filter(Boolean);
  names.forEach((g, i) => r.text(g.name, mid, Y + 55 + i * 10, { c: inkOf(g.color), bold: true, align: 'center', max: 100 }));
}
