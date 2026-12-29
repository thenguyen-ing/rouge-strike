// The formations a run owns, how many players they need, and the bench. A run starts with every 5-a-side shape;
// bigger ones (6 to 8 players), better editions and bench seats are bought in shops.
import { FORMATIONS, FORMATION_LIST, FORMATION_EDITIONS, FORMATION_PRICE, MIN_SIZE, MAX_SIZE, sizeOf } from '../data/tactics.js';
import { EDITIONS, EDITION_ORDER, rollEdition } from '../data/editions.js';

export const BASE_BENCH = 2;
export const MAX_BENCH = 4;
const SEAT_PRICE = [35, 60]; // the 3rd and the 4th seat

export const startFormations = () => Object.fromEntries(FORMATION_LIST.filter((f) => f.slots.length === MIN_SIZE).map((f) => [f.id, 'base']));

export const starterCount = (run) => sizeOf(run.formation);
export const startersOf = (run) => run.squad.slice(0, starterCount(run));
export const biggest = (run) => Math.max(...Object.keys(run.formations).map(sizeOf));
export const benchSeats = (run) => Math.min(MAX_BENCH, BASE_BENCH + (run.meta.benchBonus || 0) + (run.seats || 0));
export const maxSquad = (run) => biggest(run) + benchSeats(run);

// edition of a formation the run owns ('base' for anything else), and what it gives
export const formationEdition = (run, id = run.formation) => run.formations[id] ?? 'base';
export const formationBonus = (run, id) => FORMATION_EDITIONS[formationEdition(run, id)];

// a keeper and enough outfield players for every slot?
export function canField(list, id) {
  const n = sizeOf(id), out = list.filter((p) => p.pos !== 'GK').length;
  return out >= n - 1 && list.length > out;
}

export const ownedFormations = (run) => FORMATION_LIST.filter((f) => run.formations[f.id]);

const rank = (ed) => EDITION_ORDER.indexOf(ed);

// What the tactics room sells: two shapes for one player more than the run can field now, and shapes of a size it already knows
// (a new one, or a better edition of an owned one), four in all. Then the next bench seat.
export function formationOffers(run, rng) {
  const top = biggest(run), better = (f) => run.formations[f.id] !== 'poly';
  const next = top < MAX_SIZE ? rng.shuffle(FORMATION_LIST.filter((f) => sizeOf(f.id) === top + 1)).slice(0, 2) : [];
  const known = rng.shuffle(FORMATION_LIST.filter((f) => sizeOf(f.id) <= top && sizeOf(f.id) >= top - 1 && better(f))).slice(0, 4 - next.length);
  const out = [...next, ...known].map((f) => {
    let edition = rollEdition(rng, run.stageIdx, run.meta.editionBonus || 0);
    const own = run.formations[f.id];
    if (own && rank(edition) <= rank(own)) edition = EDITION_ORDER[rank(own) + 1];
    return { kind: 'formation', id: f.id, edition, price: Math.round((FORMATION_PRICE[sizeOf(f.id)] * EDITIONS[edition].priceMul) / 5) * 5 };
  });
  const seats = benchSeats(run);
  if (seats < MAX_BENCH) out.push({ kind: 'bench', id: 'bench', price: SEAT_PRICE[seats - BASE_BENCH] });
  return out;
}

export function buyFormation(run, { id, edition }) {
  run.formations[id] = edition;
  const f = FORMATIONS[id];
  return canField(run.squad, id) ? `${f.name.toUpperCase()}: CHOOSE IT ON THE SQUAD SCREEN` : `${f.name.toUpperCase()}: YOU NEED ${sizeOf(id)} PLAYERS TO USE IT`;
}
