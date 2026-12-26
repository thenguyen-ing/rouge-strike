// Slay-the-Spire style stage map: 3 choice floors (2-3 nodes, 3 lanes) then a single boss node.
import { makeRng, hashSeed } from '../rng.js';

export const FLOORS = 3;
export const LANES = 3;

export const KIND_LABEL = {
  match: 'MATCH', elite: 'ELITE', lab: 'SKILL COACH', rest: 'TRAINING', event: 'EVENT', wager: 'WAGER', market: 'BLACK MARKET', boss: 'BOSS',
};

const KIND_WEIGHTS = [
  { match: 0.72, elite: 0.28 },
  { match: 0.24, elite: 0.14, wager: 0.16, lab: 0.13, rest: 0.13, event: 0.12, market: 0.08 },
  { lab: 0.23, rest: 0.25, elite: 0.14, event: 0.12, market: 0.16, wager: 0.1 },
];

function pickKind(rng, w) {
  const e = Object.entries(w);
  let x = rng.next() * e.reduce((s, [, v]) => s + v, 0);
  for (const [k, v] of e) {
    x -= v;
    if (x <= 0) return k;
  }
  return e[e.length - 1][0];
}

export function generateStageMap(seed, stageIdx, { eliteWeight = 1, eliteFloor = null } = {}) {
  const rng = makeRng(hashSeed('map', seed, stageIdx));
  const floors = [];
  const allElite = (f) => stageIdx > 0 && f === eliteFloor;
  const weights = KIND_WEIGHTS.map((w) => ({ ...w, elite: w.elite * eliteWeight }));
  for (let f = 0; f < FLOORS; f++) {
    const count = f === 0 ? 2 + rng.int(2) : rng.chance(0.4) ? 2 : 3;
    const lanes = rng.shuffle([0, 1, 2]).slice(0, count).sort((a, b) => a - b);
    floors.push(lanes.map((lane, i) => ({ id: `s${stageIdx}f${f}n${i}`, floor: f, lane, kind: pickKind(rng, weights[f]), next: [] })));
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
