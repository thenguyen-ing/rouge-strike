// Skill Coach node: free, once per visit. One player either gets a skill raised (`plus`, each skill once, signatures
// too) or learns one of three. With a star in the squad the coach also knows one of the signatures he is missing. Deterministic per (seed, node).
import { makeRng, hashSeed } from '../rng.js';
import { SKILL_LIST, SKILLS } from '../data/skills.js';
import { signaturesOf } from '../data/players.js';
import { contentOpen } from './meta.js';
import { skillTargets, teachSkill } from './shop.js';
import { completeNode } from './run.js';

export const LAB_OFFERS = 3;
const UPGRADE_VALUE = 10; // coins a raised skill adds to what the player is worth

export function generateLab(run) {
  const rng = makeRng(hashSeed('lab', run.seed, run.node.id));
  const pool = rng.shuffle(SKILL_LIST.filter((s) => contentOpen(run.meta, s.id) && skillTargets(run, s.id).length));
  const own = makeRng(hashSeed('labsig', run.seed, run.node.id)), missing = (p) => signaturesOf(p.id).filter((id) => !p.skills.includes(id));
  const stars = run.squad.filter((p) => missing(p).length), star = stars.length ? own.pick(stars) : null;
  return { skills: pool.slice(0, LAB_OFFERS).map((s) => s.id), sig: star ? { uid: star.uid, id: own.pick(missing(star)) } : null };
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
  const msg = p && (run.lab?.skills.includes(id) || (run.lab?.sig?.id === id && run.lab.sig.uid === uid)) ? teachSkill(p, id, forget) : null;
  if (!msg) return { ok: false, msg: 'NOT POSSIBLE' };
  completeNode(run);
  return { ok: true, msg };
}

// ---- the duel with the coach -----------------------------------------------------------------
// Before the lesson he attacks three times and you call the counter. Two rounds won: the lesson. All three: a bonus on top.
// He never makes the same move twice running, and what his body says is true `TELL` of the time.
export const DUEL = { rounds: 3, need: 2, sigNeed: 3, tell: 0.6, fee: 25, bonus: 0.5 };
export const MOVES = { dribble: 'tackle', pass: 'intercept', shoot: 'block' };

// `plan`: the lesson it is about, { uid, id, up, forget }.
export function startDuel(run, plan) {
  const rng = makeRng(hashSeed('duel', run.seed, run.node.id)), all = Object.keys(MOVES), rounds = [];
  for (let i = 0; i < DUEL.rounds; i++) {
    const move = rng.pick(all.filter((k) => k !== rounds[i - 1]?.move));
    rounds.push({ move, tell: rng.chance(DUEL.tell) ? move : rng.pick(all.filter((k) => k !== move)) });
  }
  run.lab.duel = { plan, rounds, won: [] };
}

// A signature takes all three rounds, and no money buys it.
export const isSigPlan = (plan) => !plan.up && !!SKILLS[plan.id]?.signature;
export const duelNeed = (plan) => (isSigPlan(plan) ? DUEL.sigNeed : DUEL.need);
export const duelOver = (d) => d.won.length >= DUEL.rounds;
export const duelWins = (d) => d.won.filter(Boolean).length;

// `counter`: tackle, intercept or block.
export function answerDuel(run, counter) {
  const d = run.lab.duel, { move } = d.rounds[d.won.length], won = MOVES[move] === counter;
  d.won.push(won);
  return { won, move };
}

// The lesson, after the duel or for the fee. A lost duel ends the visit without one.
export function finishDuel(run, { pay = false } = {}) {
  const { plan, won } = run.lab.duel ?? {}, wins = won?.filter(Boolean).length ?? 0;
  if (!plan) return { ok: false, msg: 'NOT POSSIBLE' };
  if (pay && isSigPlan(plan)) return { ok: false, msg: 'NOT FOR SALE' };
  if (pay && run.coins < DUEL.fee) return { ok: false, msg: 'NOT ENOUGH COINS' };
  if (!pay && wins < duelNeed(plan)) { completeNode(run); return { ok: true, lost: true, msg: 'NO LESSON THIS TIME' }; }
  const p = run.squad.find((q) => q.uid === plan.uid);
  const out = plan.up ? upgradeSkill(run, plan.uid, plan.id) : learnInLab(run, plan.uid, plan.id, plan.forget);
  if (!out.ok) return out;
  if (pay) run.coins -= DUEL.fee;
  else if (wins === DUEL.rounds && !isSigPlan(plan)) {
    for (const k of Object.keys(p.stats)) if (p.stats[k] > 0) p.stats[k] = Math.min(20, Math.round((p.stats[k] + DUEL.bonus) * 10) / 10);
    out.msg += `, ALL STATS +${DUEL.bonus}`;
  }
  return out;
}
