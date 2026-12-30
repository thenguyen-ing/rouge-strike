// The two teams: building them, who stands on which slot, changes during the match, what an extra man is worth.
import { DEFAULT_FORMATION, slotsOf, sizeOf, fitOf } from '../../data/tactics.js';
import { swapPlayers, arrange } from '../tactics.js';
import { aggOf } from '../rules.js';
import { withTalk } from '../talks.js';
import { MEN, teamOf, clamp } from './numbers.js';

export function makeTeam({ name, players, mods, boss = null, aiSmart = 0.4, iq = 0.3, coach = null, formation = DEFAULT_FORMATION, flex = false }) {
  const n = sizeOf(formation);
  const rt = (p) => {
    const maxGuts = Math.round(p.guts * mods.mul('gutsMax'));
    const stats = { ...p.stats };
    const boost = p.rarity === 1 ? mods.add('commonBoost') : 0;
    if (boost) for (const k of Object.keys(stats)) if (stats[k] > 0) stats[k] = Math.round((stats[k] + boost) * 10) / 10;
    return {
      uid: p.uid ?? p.id, id: p.id, name: p.name, nation: p.nation, pos: p.pos, stats, skills: [...p.skills], plus: p.plus ?? [], freeSkills: p.freeSkills ?? [], maxGuts, guts: maxGuts,
      base: { ...stats }, tendency: p.tendency ?? 'balanced', role: null, fit: 1, tags: p.tags,
      rarity: p.rarity, box: p.box ?? null, edition: p.edition ?? 'base', lastGasp: mods.flag('lastGasp'), agg: aggOf(p), masked: p.masked ?? false, mystery: p.mystery ?? false, style: p.style ?? null, yellow: 0, off: false,
    };
  };
  return seat({
    name, mods, boss, aiSmart, iq, coach, formation, flex, // flex: nobody loses stats out of position
    field: players.slice(0, n).map(rt),
    bench: players.slice(n).map(rt),
    coachUsed: false, buff: { mul: 1, turns: 0 }, mind: 0, decoy: 0,
    hot: 0, edge: 1, chain: 0, goals: 0, // Hot Streak turns, Twelfth Man factor, passes in a row, goals scored
    dribbled: false, freeSkillUsed: false, skillsUsed: 0,
    reads: {}, // how often they have seen each skill shot, see READ
    habit: { near: [], far: [] }, // counters to the last commands, see HABIT
  });
}

// Gives every starter the role of his slot and the matching stats (see fitOf); the bench keeps its own.
function seat(T) {
  slotsOf(T.formation).forEach(({ role }, i) => {
    const p = T.field[i];
    if (!p) return;
    const fit = fitOf(p.pos, role, T.flex);
    if (p.role === role && p.fit === fit) return;
    p.role = role;
    p.fit = fit;
    p.stats = Object.fromEntries(Object.entries(p.base).map(([k, v]) => [k, fit === 1 ? v : Math.round(v * fit * 10) / 10]));
  });
  for (const p of T.bench) if (p.role) { p.role = null; p.fit = 1; p.stats = { ...p.base }; }
  return T;
}

// Half-time changes: swap two players (index over field + bench) or switch formation.
export function swapInTeam(T, a, b) {
  const list = [...T.field, ...T.bench];
  if (list[a]?.off || list[b]?.off) return { ok: false, msg: 'SENT OFF PLAYERS CANNOT RETURN' };
  const res = swapPlayers(list, a, b, T.field.length);
  if (res.ok) { const n = T.field.length; T.field = list.slice(0, n); T.bench = list.slice(n); seat(T); }
  return res;
}

// `mods` / `flex`: what the edition of the new formation makes of the team.
export function changeFormation(T, id, { mods = null, flex = T.flex } = {}) {
  if (sizeOf(id) !== T.field.length) return { ok: false, msg: 'SAME NUMBER OF PLAYERS ONLY' };
  Object.assign(T, { formation: id, mods: mods ? withTalk(mods, T.talk) : T.mods, flex });
  arrange(T.field, id, { flex });
  seat(T);
  return { ok: true };
}

export function updateEdge(m) {
  const lead = m.score.home - m.score.away;
  m.home.edge = lead < 0 && m.home.mods.flag('underdog') ? 1.15 : 1;
  m.away.edge = lead > 0 && m.away.mods.flag('underdog') ? 1.15 : 1;
  countMen(m);
}

export function countMen(m) {
  const n = (T) => T.field.filter((p, i) => i && !p.off).length, h = n(m.home), a = n(m.away);
  const more = clamp((h - a) * MEN.each, -MEN.max, MEN.max);
  m.home.men = 1 + Math.max(0, more);
  m.away.men = 1 + Math.max(0, -more);
  m.home.crowd = m.away.crowd = Math.min(1, (8 / Math.max(1, h + a)) ** MEN.crowd);
}

export function substitute(m, side, fieldIdx, benchIdx) {
  const T = teamOf(m, side);
  if (!T.bench[benchIdx] || !T.field[fieldIdx]) return false;
  return swapInTeam(T, fieldIdx, T.field.length + benchIdx).ok;
}
