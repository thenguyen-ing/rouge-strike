// The drill of a training camp: three tries at stopping a moving mark in time. Pure; screens_run.js draws it.
// `run.drill` = { uid, stat, hits: [bool] } is saved after every try, so that reloading does not give another go.
import { makeRng, hashSeed } from '../rng.js';

export const TRIES = 3;
export const QUICK = 1; // what a session without the drill is worth
export const drillGain = (hits) => Math.max(QUICK, hits.filter(Boolean).length);
// The better he already is, the less one session can add: up to +3 below 12, +2 from 12 to 15, +1 above 15.
export const trainCap = (v) => (v < 12 ? TRIES : v <= 15 ? 2 : 1);

// bar: the mark sweeps over a bar. gap: the gap moves, your line stands still. ring: a ring closes in on the ball.
const KIND = { sho: 'bar', pow: 'bar', spd: 'bar', dri: 'gap', pas: 'gap', tec: 'gap', tac: 'ring', blk: 'ring', int: 'ring', cat: 'ring', pun: 'ring' };
export const drillKind = (stat) => KIND[stat];

// One try: where the target lies on 0..1, how wide it is (narrower the better he already is) and sweeps per second.
export function drillTry(run, i) {
  const d = run.drill, p = run.squad.find((q) => q.uid === d.uid), rng = makeRng(hashSeed('drill', run.seed, run.node.id, d.stat, i));
  return { at: rng.range(0.25, 0.8), width: Math.max(0.11, 0.27 - 0.009 * p.stats[d.stat]), speed: 0.7 + i * 0.2 };
}

// Where the mark is after t seconds: there and back again (the ring starts anew every time).
export function markAt(kind, tr, t) {
  const s = t * tr.speed;
  if (kind === 'ring') return s % 1;
  const u = s % 2;
  return u < 1 ? u : 2 - u;
}

export const isHit = (tr, pos) => Math.abs(pos - tr.at) <= tr.width / 2;

export function startDrill(run, uid, stat) {
  run.drill = { uid, stat, hits: [] };
}

export function tryDrill(run, pos) {
  const hit = isHit(drillTry(run, run.drill.hits.length), pos);
  run.drill.hits.push(hit);
  return hit;
}
