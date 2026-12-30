// A run in progress (and the match being played) as plain data, and back. Pure: storage lives in src/save.js.
// Three things are not plain: the RNG (its state is stored), `meta.unlocked` (a Set) and the team mods and
// event options (functions, rebuilt from the content tables).
import { makeRng } from '../rng.js';
import { buildMods } from './effects.js';
import { EVENTS } from './events.js';
import { withTalk } from './talks.js';
import { runMods, startStage } from './run.js';
import { restock, everyRoom } from './shop.js';
import { generateLab } from './lab.js';
import { PLAYER_BY_ID } from '../data/players.js';
import { SKILLS, SKILL_SLOTS } from '../data/skills.js';
import { startFormations } from './formations.js';
import { PACKS, PACK_SLOTS } from '../data/packs.js';
import { makeRoster } from './roster.js';

export const SNAPSHOT_VERSION = 5; // 2: nine stats per player. 3: the shop left the map, signatures for epics. 4: a shop with four rooms, packs. 5: the national squads, three packs in the shop

// A run saved by version 2 goes on: shops on its map become Skill Coaches, it gets a shop of its own, and epics learn
// their signature skill if they have a free slot.
function upgradeV2(run) {
  Object.assign(run, { lab: null, pricedFloor: -1, shopNew: true });
  for (const n of run.map.floors.flat()) if (n.kind === 'shop') n.kind = 'lab';
  for (const p of run.squad) {
    const own = PLAYER_BY_ID[p.id].skills.find((s) => SKILLS[s].signature);
    if (own && !p.skills.includes(own) && p.skills.length < SKILL_SLOTS) p.skills.unshift(own);
  }
  if (run.phase === 'shop' && run.node.kind === 'boss') { startStage(run, run.stageIdx + 1); run.phase = 'shop'; }
  else if (run.phase === 'shop') { run.phase = 'lab'; run.lab = generateLab(run); }
}

// Four packs used to stand in the shop: the Star pack goes, unless another one was bought already.
function dropPacks(run) {
  const packs = run.shop?.items.filter((it) => it.kind === 'pack') ?? [], out = packs.slice().reverse().sort((a, b) => a.sold - b.sold).slice(0, Math.max(0, packs.length - PACK_SLOTS));
  if (out.length) run.shop.items = run.shop.items.filter((it) => !out.includes(it));
}

export function snapshotRun(run, m = null) {
  const { rng, meta, map, node, event, starters, roster, ...rest } = run;
  const bare = (T) => ({ ...T, mods: null });
  return JSON.parse(JSON.stringify({
    v: SNAPSHOT_VERSION,
    run: {
      ...rest, starters: null, roster: Object.fromEntries(Object.entries(roster).filter(([id]) => !PLAYER_BY_ID[id].nation)), // those of fixed people are in the tables
      rngState: rng.state(),
      meta: { ...meta, unlocked: meta.unlocked && [...meta.unlocked] },
      map: map && { ...map, byId: null }, node: node?.id ?? null, event: event?.id ?? null,
    },
    match: m && { ...m, home: bare(m.home), away: bare(m.away), last: null },
  }));
}

// { run, m } or null when the data is missing, broken or from another version.
export function restoreRun(data) {
  try {
    if (![2, 3, 4, SNAPSHOT_VERSION].includes(data?.v)) return null;
    const { rngState, ...run } = structuredClone(data.run);
    run.rng = makeRng(0, rngState);
    run.meta.unlocked &&= new Set(run.meta.unlocked);
    run.map.byId = Object.fromEntries(run.map.floors.flat().map((n) => [n.id, n]));
    run.node = run.node && run.map.byId[run.node];
    run.event = run.event && EVENTS.find((e) => e.id === run.event);
    if (run.node === undefined || run.event === undefined) return null;
    run.formations ??= startFormations(); // runs saved before formations could be bought
    run.roster = { ...makeRoster(run.seed), ...run.roster };
    if (data.v === 4) dropPacks(run);
    if (data.v < 4) Object.assign(run, { stock: everyRoom(0), rerolls: everyRoom(0), pack: null, packs: 0 }); // the shop got its rooms: new goods
    if (run.pack && !PACKS[run.pack.id]) run.pack = null; // won when every match still gave one
    if (data.v === 2) upgradeV2(run);
    if (data.v < 4) restock(run);
    const mods = runMods(run, data.match?.home.formation); // throws on content that no longer exists
    const m = data.match && structuredClone(data.match);
    if (m) { m.home.mods = withTalk(mods, m.home.talk); m.away.mods = withTalk(buildMods([]), m.away.talk); }
    return { run, m };
  } catch {
    return null;
  }
}
