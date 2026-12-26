// Skill Coach node: free, once per visit. One player either gets a skill raised (`plus`, each skill once, signatures
// too) or learns one of three. Deterministic per (seed, node).
import { makeRng, hashSeed } from '../rng.js';
import { SKILL_LIST, SKILLS } from '../data/skills.js';
import { contentOpen } from './meta.js';
import { skillTargets, teachSkill } from './shop.js';
import { completeNode } from './run.js';

export const LAB_OFFERS = 3;
const UPGRADE_VALUE = 10; // coins a raised skill adds to what the player is worth

export function generateLab(run) {
  const rng = makeRng(hashSeed('lab', run.seed, run.node.id));
  const pool = rng.shuffle(SKILL_LIST.filter((s) => contentOpen(run.meta, s.id) && skillTargets(run, s.id).length));
  return { skills: pool.slice(0, LAB_OFFERS).map((s) => s.id) };
}

export const canUpgrade = (p, id) => p.skills.includes(id) && !p.plus?.includes(id);

export function upgradeSkill(run, uid, id) {
  const p = run.squad.find((q) => q.uid === uid);
  if (!p || !canUpgrade(p, id)) return { ok: false, msg: 'NOT POSSIBLE' };
  p.plus = [...(p.plus ?? []), id];
  p.value = (p.value ?? 30) + UPGRADE_VALUE;
  completeNode(run);
  return { ok: true, msg: `${p.name}: ${SKILLS[id].name.toUpperCase()} IS STRONGER` };
}

export function learnInLab(run, uid, id, forget = null) {
  const p = skillTargets(run, id).find((q) => q.uid === uid);
  const msg = p && run.lab?.skills.includes(id) ? teachSkill(p, id, forget) : null;
  if (!msg) return { ok: false, msg: 'NOT POSSIBLE' };
  completeNode(run);
  return { ok: true, msg };
}
