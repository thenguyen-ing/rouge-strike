// Player editions: base < foil < holo < poly.
// foil: slightly better stats. holo: foil + 1 free skill. poly: foil + holo + 1 more free skill.
// Free skills take slots like any other skill (SKILL_SLOTS), and can be forgotten like any other.
import { SKILL_LIST, KEEPER_SKILLS, canLearn } from './skills.js';
import { RARITY_PRICE } from './players.js';

export const EDITIONS = {
  base: { id: 'base', name: '',     statMul: 1,    priceMul: 1,   free: 0, color: '#c8c8d8' },
  foil: { id: 'foil', name: 'FOIL', statMul: 1.08, priceMul: 1.3, free: 0, color: '#9ad8ff' },
  holo: { id: 'holo', name: 'HOLO', statMul: 1.08, priceMul: 1.8, free: 1, color: '#d28aff' },
  poly: { id: 'poly', name: 'POLY', statMul: 1.08, priceMul: 2.8, free: 2, color: '#ffd24a' },
};
export const EDITION_ORDER = ['base', 'foil', 'holo', 'poly'];

export function editionWeights(stageIdx = 0, bonus = 0, starter = false) {
  if (starter) return { base: 90 - bonus, foil: 8 + bonus * 0.8, holo: 2 + bonus * 0.2, poly: 0 };
  const foil = 20 + 1.5 * stageIdx + bonus;
  const holo = 8 + 0.8 * stageIdx + bonus * 0.4;
  const poly = 2 + 0.3 * stageIdx + bonus * 0.15;
  return { base: Math.max(10, 100 - foil - holo - poly), foil, holo, poly };
}

export function rollEdition(rng, stageIdx = 0, bonus = 0, starter = false) {
  const w = editionWeights(stageIdx, bonus, starter);
  const total = EDITION_ORDER.reduce((s, k) => s + w[k], 0);
  let x = rng.next() * total;
  for (const k of EDITION_ORDER) {
    x -= w[k];
    if (x <= 0) return k;
  }
  return 'base';
}

export const skillFits = (pos, skill) => (pos === 'GK') === KEEPER_SKILLS.includes(skill.type);

export function pickFreeSkills(rng, tpl, n, isOpen = () => true) {
  if (!n) return [];
  const have = new Set(tpl.skills);
  const pool = rng.shuffle(SKILL_LIST.filter((s) => skillFits(tpl.pos, s) && canLearn(tpl, s) && !have.has(s.id) && isOpen(s.id)));
  return pool.slice(0, n).map((s) => s.id);
}

export const priceOf = (rarity, edition) => Math.round((RARITY_PRICE[rarity] * EDITIONS[edition].priceMul) / 5) * 5;

// Mutates and returns the instance.
export function applyEdition(inst, edition, free = []) {
  const ed = EDITIONS[edition];
  inst.edition = edition;
  inst.freeSkills = [];
  if (ed.statMul !== 1) {
    for (const k of Object.keys(inst.stats)) {
      if (inst.stats[k] > 0) inst.stats[k] = Math.round(inst.stats[k] * ed.statMul * 10) / 10;
    }
  }
  for (const id of free) {
    if (!inst.skills.includes(id)) inst.skills.push(id);
    inst.freeSkills.push(id);
  }
  return inst;
}
