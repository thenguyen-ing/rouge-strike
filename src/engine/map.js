// Slay-the-Spire style stage map: 5 choice floors (2-3 nodes, 3 lanes) then a single boss node.
import { makeRng, hashSeed } from '../rng.js';

export const FLOORS = 5;
export const LANES = 3;

export const KIND_LABEL = {
  match: 'MATCH', elite: 'ELITE', lab: 'SKILL COACH', rest: 'TRAINING', event: 'EVENT', wager: 'WAGER', market: 'BLACK MARKET', boss: 'BOSS',
};

// The rhythm of a stage: play, grow, play, grow, get ready, boss. Rounds to grow in never offer the same thing twice.
const KIND_WEIGHTS = [
  { match: 0.72, elite: 0.28 },
  { lab: 0.27, rest: 0.27, event: 0.28, market: 0.18 },
  { match: 0.34, wager: 0.26, elite: 0.2, event: 0.2 },
  { lab: 0.27, rest: 0.25, event: 0.28, market: 0.2 },
  { rest: 0.36, lab: 0.32, market: 0.32 },
];
const GROW = [1, 3, 4];

function pickKind(rng, w) {
  const e = Object.entries(w);
  let x = rng.next() * e.reduce((s, [, v]) => s + v, 0);
  for (const [k, v] of e) {
    x -= v;
    if (x <= 0) return k;
  }
  return e[e.length - 1][0];
}

export function generateStageMap(seed, stageIdx, { eliteWeight = 1, eliteFloor = null, kinds = KIND_WEIGHTS } = {}) { // `kinds`: another mix of places (card mode)
  const rng = makeRng(hashSeed('map', seed, stageIdx));
  const floors = [];
  const allElite = (f) => stageIdx > 0 && f === eliteFloor;
  const weights = kinds.map((w) => (w.elite ? { ...w, elite: w.elite * eliteWeight } : w));
  for (let f = 0; f < FLOORS; f++) {
    const count = f === 0 ? 2 + rng.int(2) : rng.chance(0.4) ? 2 : 3;
    const lanes = rng.shuffle([0, 1, 2]).slice(0, count).sort((a, b) => a - b);
    const w = { ...weights[f] };
    floors.push(lanes.map((lane, i) => {
      const kind = pickKind(rng, w);
      if (GROW.includes(f)) delete w[kind];
      return { id: `s${stageIdx}f${f}n${i}`, floor: f, lane, kind, next: [] };
    }));
    if (allElite(f)) floors[f].forEach((n) => { n.kind = 'elite'; });
  }
  const boss = { id: `s${stageIdx}boss`, floor: FLOORS, lane: 1, kind: 'boss', next: [] };
  floors.push([boss]);

  const near = (a, list) => [...list].sort((x, y) => Math.abs(x.lane - a.lane) - Math.abs(y.lane - a.lane) || x.lane - y.lane);
  for (let f = 0; f < FLOORS - 1; f++) {
    const cur = floors[f], nxt = floors[f + 1];
    for (const a of cur) {
      const c = near(a, nxt);
      a.next.push(c[0].id);
      if (c[1] && Math.abs(c[1].lane - a.lane) <= 1 && rng.chance(0.5)) a.next.push(c[1].id);
    }
    for (const b of nxt) {
      if (!cur.some((a) => a.next.includes(b.id))) near(b, cur)[0].next.push(b.id);
    }
  }
  for (const a of floors[FLOORS - 1]) a.next.push(boss.id);

  const byId = {};
  floors.flat().forEach((n) => { byId[n.id] = n; });
  return { stageIdx, floors, byId };
}
