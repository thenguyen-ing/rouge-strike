// Which music belongs to this moment of a run. Pure: it only reads the run and the match, the screen passes its mode.
import { attackP } from '../engine/field.js';
import { STAGES } from '../data/stages.js';

const IN = 60, OUT = 48;   // how far up the pitch an attack starts and ends to count as one (0..100)
const LAST_TURNS = 3;      // the end of the second half, when a level or one-goal match gets the extra drums
const JINGLE_AT = 1.3;     // seconds into the full-time scene: after the whistles

// every stage has its own song outside the matches
export const mapTrack = (run) => `map${Math.min(run?.stageIdx ?? 0, STAGES.length - 1) + 1}`;

// `special`: 'elite' or 'boss', matches with one song of their own from start to end
export function matchMusic(m, { mode, scene = null, tutorial = false, special = null }, was = { track: null, pressure: false }) {
  const base = special ?? 'match';
  if (tutorial) return { track: 'match', pressure: false };
  // the engine already knows how a duel or a shot ends: the music must not tell before the picture does
  if (was.track && (mode === 'result' || mode === 'save')) return was;
  if (m.phase === 'ended') {
    if (mode === 'end' || (scene?.kind === 'full' && scene.t >= JINGLE_AT)) return { track: m.winner === 'home' ? 'victory' : 'defeat', pressure: false };
    return { track: null, pressure: false }; // the whistles have the ground to themselves
  }
  if (m.phase !== 'play') return { track: base, pressure: false };
  const pressure = !special && m.half === 2 && m.turn >= m.tph - LAST_TURNS && Math.abs(m.score.home - m.score.away) <= 1;
  if (special) return { track: special, pressure };
  const p = attackP(m.poss, m.f.p[m.poss][m.carrier].x), name = m.poss === 'home' ? 'attack' : 'defense';
  const on = !m.kick && !['ready', 'kick', 'talk', 'half'].includes(mode) && p >= (was.track === name ? OUT : IN);
  return { track: on ? name : 'match', pressure };
}
