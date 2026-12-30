// Every skill can be played from the first frame to the last, and every effect it asks for has a drawing.
import test from 'node:test';
import { slow } from './slow.js';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { newRun, startMatch, chooseStarter } from '../src/engine/run.js';
import { step, cmdOfSkill } from '../src/engine/match.js';
import { syncZone } from '../src/engine/field.js';
import { SKILLS, isShotSkill } from '../src/data/skills.js';
import { makeAnim, frame } from '../src/ui/match_anim.js';
import { drawSkillFx } from '../src/ui/skill_fx.js';
import { bend } from '../src/ui/shot_timeline.js';
import { SHOT_LOOKS, DRIBBLE_LOOKS, PASS_LOOKS, CONTROL_LOOKS, DEFENCE_LOOKS } from '../src/ui/looks.js';

// `atk` / `def`: skills of the carrier, and of everybody on the other side
function play(seed, cmd, { atk = null, def = null, recv = null, gk = 'stay' } = {}) {
  const run = newRun(1);
  chooseStarter(run, 0);
  run.node = { id: 'looks', kind: 'match', floor: 0 };
  const m = startMatch(run);
  m.noFouls = m.noSet = m.live = true;
  Object.assign(m, { poss: 'home', carrier: 4, eng: 1 });
  for (const p of [...m.home.field, ...m.away.field]) Object.assign(p, { skills: [], guts: 200, maxGuts: 200 });
  if (atk) m.home.field[4].skills = [atk];
  if (def) for (const p of m.away.field) if ((p.pos === 'GK') === ['save', 'rush'].includes(SKILLS[def].type)) p.skills = [def];
  const x = recv ? 90 : 80;
  Object.assign(m.f.p.home[4], { x, y: 16 });
  Object.assign(m.f.p.home[2], { x: x - 8, y: 10 });
  m.f.p.away.forEach((p, i) => { if (i) Object.assign(p, { x: 40, y: 2 + i * 4 }); });
  Object.assign(m.f.p.away[1], { x: x + 2, y: 17 });
  syncZone(m);
  if (recv) m.recv = { height: recv, marker: 1, serve: 1, laid: false };
  m.away.aiSmart = 1;
  const res = step(m, { cmd, skillId: atk ?? undefined, aim: ['pass', 'long'].includes(cmd) ? { x: x - 6, y: 11 } : undefined, gk }, makeRng(seed));
  return { m, an: makeAnim(m, res), res };
}

// a canvas that swallows everything but insists on numbers
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)}(${a})`); }), set: (o, k, v) => { o[k] = v; return true; } });
const r = { ctx, rect: (...a) => ctx.fillRect(...a.slice(0, 4)), circle: (...a) => ctx.arc(...a.slice(0, 3)), outline: () => {} };

function watch({ m, an }, seen) {
  for (let i = 0; i < 600 && an.t < an.dur + 0.1; i++) {
    const O = frame(an, m, 1 / 30);
    for (const p of Object.values(O.players)) for (const k of ['x', 'y']) if (p[k] !== undefined) assert.ok(Number.isFinite(p[k]));
    for (const f of O.fxs) {
      seen.add(f.type);
      assert.ok([f.x, f.y].every(Number.isFinite) && (f.r === undefined || Number.isFinite(f.r)), JSON.stringify(f));
      assert.ok(f.color, `${f.type} has no colour`);
    }
    drawSkillFx(r, O.fxs.filter((f) => f.type !== 'ghostball'), i / 30);
  }
}

test('every attacking skill plays to the end, won or lost', slow, () => {
  const seen = new Set();
  for (const s of Object.values(SKILLS)) {
    if (!['shoot', 'pass', 'dribble', 'high', 'low'].includes(s.type)) continue;
    const recv = ['high', 'low'].includes(s.type) ? s.type : null;
    for (let seed = 1; seed <= 5; seed++) {
      const q = play(seed, cmdOfSkill(s), { atk: s.id, recv });
      assert.equal(q.res.skillId, s.id);
      watch(q, seen);
    }
  }
  for (const t of ['motes', 'sun', 'cone', 'cracks', 'train', 'wings', 'blade', 'heat', 'moon', 'flames', 'orbit', 'board', 'horns', 'lightning']) assert.ok(seen.has(t), t);
});

test('every defending skill plays to the end', slow, () => {
  const seen = new Set(), used = new Set();
  for (const s of Object.values(SKILLS)) {
    const [cmd, recv, gk] = { tackle: ['dribble'], intercept: ['wall'], block: ['shoot'], save: ['shoot'], air: ['header', 'high'], rush: ['volley', 'high', 'rush'] }[s.type] ?? [];
    if (!cmd) continue;
    for (let seed = 1; seed <= 12; seed++) {
      const q = play(seed, cmd, { def: s.id, recv, gk });
      if ([q.res.dSkillId, q.res.gkSkillId].includes(s.id)) used.add(s.id);
      watch(q, seen);
    }
  }
  assert.ok(used.size >= 38, `${used.size}`);
  for (const t of ['aurora', 'hole', 'jaws', 'barrier', 'hands']) assert.ok(seen.has(t), t);
});

test('the tables of looks belong to skills, and bent shots start and end on the line', () => {
  const all = Object.values(SKILLS), anims = (f) => new Set(all.filter(f).map((s) => s.anim));
  for (const look of Object.keys(SHOT_LOOKS)) {
    assert.ok(anims(isShotSkill).has(look), look);
    for (const u of [0, 1]) assert.ok(Math.abs(bend(look, u, 25)) < 1e-9, look);
  }
  for (const look of Object.keys(DRIBBLE_LOOKS)) assert.ok(anims((s) => s.type === 'dribble').has(look), look);
  for (const look of Object.keys(PASS_LOOKS)) assert.ok(anims((s) => s.type === 'pass').has(look), look);
  for (const look of Object.keys(CONTROL_LOOKS)) assert.ok(anims((s) => s.type === 'low').has(look), look);
  for (const id of Object.keys(DEFENCE_LOOKS)) assert.ok(SKILLS[id], id);
  for (const type of ['high', 'low']) { const l = all.filter((s) => s.type === type).map((s) => s.anim); assert.equal(new Set(l).size, l.length); }
});
