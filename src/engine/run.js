// Run state: squad, coins, relics, perks, coach, and progression through 5 stage maps.
import { DEFAULT_FORMATION, slotsOf, sizeOf, oppSize, fitOf, opponentTactics } from '../data/tactics.js';
import { bestLineup } from './tactics.js';
import { startFormations, maxSquad, formationBonus } from './formations.js';
import { makeRng, hashSeed } from '../rng.js';
import { PLAYERS, withSignature } from '../data/players.js';
import { STAT_NAME, statKeys } from '../data/stats.js';
import { SKILL_LIST, SKILLS } from '../data/skills.js';
import { RELICS, RELIC_LIST } from '../data/relics.js';
import { PERKS, PERK_LIST } from '../data/perks.js';
import { COACHES, COACH_LIST } from '../data/coaches.js';
import { NATION_LIST, uniqueName } from '../data/nations.js';
import { STAGES } from '../data/stages.js';
import { levelOf, levelRules, ELITE_MODS } from '../data/levels.js';
import { EDITIONS, rollEdition, pickFreeSkills, applyEdition, priceOf } from '../data/editions.js';
import { CURSES, CURSE_LIST } from '../data/curses.js';
import { buildMods } from './effects.js';
import { synergies } from './synergy.js';
import { offerWagers, refundWager, settleWager } from './wager.js';
import { generateMarket } from './market.js';
import { makeTeam, createMatch } from './match.js';
import { restock, everyRoom } from './shop.js';
import { drawPack } from './packs.js';
import { generateLab } from './lab.js';
import { generateStageMap } from './map.js';
import { defaultMeta, contentOpen } from './meta.js';
import { pickEvent } from './events.js';
import { makeRoster } from './roster.js';
import { arenaOf } from './arena.js';
import { dressMystery, oppKnows } from './mystery.js';
import { TRIES, drillGain, trainCap } from './drill.js';
import { boosted, squadPerkMods, perkUseful } from './squad_perks.js';

export const START_SQUAD = 5;
export const MIN_SQUAD = START_SQUAD;
export const START_COINS = 40;
export { maxSquad };

// `sig`: which of his signatures a star brings.
export function instantiate(run, tpl, edition = 'base', free = [], sig = null) {
  const inst = { ...tpl, ...run.roster[tpl.id], uid: ++run.uidN, stats: { ...tpl.stats }, skills: withSignature(tpl, sig), freeSkills: [], edition: 'base' };
  if (sig) inst.signature = sig;
  applyEdition(inst, edition, free);
  inst.value = priceOf(tpl.rarity ?? 1, edition);
  return inst;
}

export function newRun(seed, meta = defaultMeta(), level = 1) {
  const run = {
    seed: seed >>> 0, level: levelOf(level).id, meta, rng: makeRng(hashSeed('play', seed)), uidN: 0,
    roster: makeRoster(seed >>> 0),
    coins: START_COINS + (meta.coinsBonus || 0),
    squad: [], relics: [], perks: [], curses: [], coach: null, daily: null,
    shop: null, market: null, lab: null, wager: null, wagerChoices: null,
    rerolls: everyRoom(0), stock: everyRoom(0), pricedFloor: -1, shopNew: false, // the shop, per room: new stock paid since the price was reset, stocks seen in this stage
    pack: null, packs: 0, // the pack that lies open (packs.js), how many there have been
    goals: 0, conceded: 0, matchesWon: 0, bossesWon: 0,
    phase: 'starter', starters: null, perkChoices: null, rewardChoices: null, event: null, eventDone: null, eventState: null,
    drill: null, tired: false, // the training camp under way, the team that comes from a brutal boot camp
    formation: DEFAULT_FORMATION, formations: startFormations(), seats: 0, // owned formations { id: edition }, bench seats bought
    stageIdx: 0, map: null, cur: null, node: null, visited: [],
  };
  run.starters = makeStarterPacks(run);
  if (levelRules(run.level).startCurse) run.curses.push(makeRng(hashSeed('startcurse', run.seed)).pick(CURSE_LIST).id);
  return run;
}

function makeStarterPacks(run) {
  const rng = makeRng(hashSeed('starters', run.seed));
  // archetypes only: a squad must not begin weaker because its men come from a weaker country (squads.js)
  const commons = (pos) => PLAYERS.filter((p) => p.pos === pos && p.rarity === 1 && !p.nation);
  const basic = ['step_over', 'one_two', 'curve_shot', 'sixth_sense', 'slide_tackle'];
  const names = ['SQUAD ALPHA', 'SQUAD BRAVO', 'SQUAD CHARLIE'];
  const open = (id) => contentOpen(run.meta, id);
  return names.map((name) => {
    const mf = rng.shuffle(commons('MF'));
    const tpls = [rng.pick(commons('GK')), rng.pick(commons('DF')), mf[0], mf[1], rng.pick(commons('FW'))];
    const players = tpls.map((t) => {
      const ed = rollEdition(rng, 0, run.meta.editionBonus || 0, true);
      return instantiate(run, t, ed, pickFreeSkills(rng, t, EDITIONS[ed].free, open));
    });
    const outfield = players.filter((p) => p.pos !== 'GK');
    const target = rng.pick(outfield);
    const sid = rng.pick(basic);
    if (!target.skills.includes(sid)) target.skills.push(sid);
    return { name, players, coach: rng.pick(COACH_LIST.filter((c) => open(c.id))).id };
  });
}

export function chooseStarter(run, i) {
  const pack = run.starters[i];
  run.squad = pack.players;
  run.coach = pack.coach;
  autoLineup(run);
  startStage(run, 0);
}

// ---- map traversal ---------------------------------------------------------------------------

export function startStage(run, idx) {
  run.stageIdx = idx;
  run.map = generateStageMap(run.seed, idx, levelRules(run.level));
  run.cur = null;
  run.node = null;
  run.visited = [];
  run.phase = 'map';
  run.stock = everyRoom(0);
  run.rerolls = everyRoom(0);
  run.pricedFloor = -1;
  restock(run); // new goods for a new stage
  run.shopNew = true;
}

export function availableNodes(run) {
  if (!run.map) return [];
  if (!run.cur) return run.map.floors[0];
  return run.map.byId[run.cur].next.map((id) => run.map.byId[id]);
}

export function pickNode(run, id) {
  const node = availableNodes(run).find((n) => n.id === id);
  if (!node) return { ok: false, msg: 'NOT REACHABLE' };
  run.node = node;
  if (node.floor !== run.pricedFloor) { // once per round: going back to the map and choosing again does not help
    run.pricedFloor = node.floor;
    run.rerolls = everyRoom(0);
  }
  if (node.kind === 'lab') {
    run.lab = generateLab(run);
    run.phase = 'lab';
  } else if (node.kind === 'rest') {
    run.phase = 'rest';
  } else if (node.kind === 'event') {
    run.event = pickEvent(run);
    run.phase = 'event';
  } else if (node.kind === 'wager') {
    run.wagerChoices = offerWagers(run);
    run.phase = 'wager';
  } else if (node.kind === 'market') {
    run.market = generateMarket(run);
    run.phase = 'market';
  } else {
    run.phase = 'intro';
  }
  return { ok: true, node };
}

// Step back to the map before playing (a placed bet is refunded).
export function cancelNode(run) {
  refundWager(run);
  run.wagerChoices = null;
  run.node = null;
  run.phase = 'map';
}

export function completeNode(run) {
  const n = run.node;
  run.cur = n.id;
  run.visited.push(n.id);
  run.node = null;
  run.lab = null;
  run.event = null;
  run.eventDone = null;
  run.eventState = null;
  run.drill = null;
  run.market = null;
  run.wagerChoices = null;
  if (n.kind === 'boss') {
    if (run.stageIdx + 1 >= STAGES.length) run.phase = 'won';
    else startStage(run, run.stageIdx + 1);
    return;
  }
  run.phase = 'map';
}

// The special rule of a boss, or of an elite at the levels that give them one (never the stage boss's own).
export function matchMod(run, node) {
  const boss = STAGES[run.stageIdx].boss.mod;
  if (node.kind === 'boss') return boss;
  if (node.kind !== 'elite' || !levelRules(run.level).eliteMods) return null;
  return makeRng(hashSeed('elitemod', run.seed, node.id)).pick(Object.keys(ELITE_MODS).filter((k) => k !== boss));
}

export function currentMatch(run) {
  const n = run.node;
  return {
    level: run.level, mod: matchMod(run, n), node: n, stageIdx: run.stageIdx, stage: STAGES[run.stageIdx], kind: n.kind, floor: n.floor,
    isBoss: n.kind === 'boss', isElite: n.kind === 'elite', arena: n.kind === 'boss' ? arenaOf(run) : null, number: run.matchesWon + 1,
  };
}

// `formation`: the one in use, when half time changed it
export function runMods(run, formation = run.formation) {
  const items = [
    ...run.relics.map((id) => RELICS[id]), ...run.perks.map((id) => PERKS[id]), ...run.curses.map((id) => CURSES[id]),
    ...squadPerkMods(run), formationBonus(run, formation),
    ...synergies(run).map((s) => s.tier).filter(Boolean),
  ];
  if (run.relics.includes('cursed_idol') && run.curses.length) {
    const mul = 1 + RELICS.cursed_idol.mods.cursePower.add * run.curses.length;
    items.push({ mods: Object.fromEntries(['shoot', 'pass', 'dribble', 'def', 'gk'].map((k) => [k, { mul }])) });
  }
  const { priceMul, actionCost, tell } = levelRules(run.level);
  if (priceMul) items.push({ mods: { priceMul: { mul: priceMul } } });
  if (actionCost) items.push({ mods: { actionCost: { mul: actionCost } } });
  if (tell) items.push({ mods: { tell: { add: tell } } });
  if (run.meta.tellBonus) items.push({ mods: { tell: { add: run.meta.tellBonus } } });
  return buildMods(items);
}

// ---- opponents -------------------------------------------------------------------------------

export const PROFILE = {
  GK: { cat: 1.1, pun: 1.05, spd: 0.85, pow: 0.9, tec: 0.9 },
  DF: { dri: 0.5, sho: 0.4, pas: 0.6, tac: 1.05, blk: 1.05, int: 1.05, spd: 0.85, pow: 0.95, tec: 0.8 },
  MF: { dri: 0.9, sho: 0.65, pas: 1.0, tac: 0.7, blk: 0.65, int: 0.75, spd: 0.9, pow: 0.8, tec: 0.95 },
  FW: { dri: 0.9, sho: 1.1, pas: 0.55, tac: 0.3, blk: 0.3, int: 0.3, spd: 0.95, pow: 1.0, tec: 0.85 },
};

// Extra strength in the first stages, where the starting squad used to walk over ordinary teams. Elites and
// bosses get a little less of it.
const EARLY = [0.6, 0.4];
export const OPP_BASE = 6.6;
export const OPP_STEP = 1.75; // per stage
export const SPEARHEAD = 0.9; // share of a striker's Shot and Power for the front man of a team that has none
export const OPP_KEEPER = [1.12, 1.09, 1.09, 1.09, 1.09]; // keepers, by stage

export const GROWTH = [1, 1.12, 1.2, 1.25, 1.28]; // by stage: they grow with what shop and boss packs give you

export function opponentLevel(stageIdx, kind, floor = 0, level = 1) {
  const early = (EARLY[stageIdx] ?? 0) * (kind === 'match' || kind === 'wager' ? 1 : kind === 'boss' ? 0.8 : 0.75);
  const base = (OPP_BASE + OPP_STEP * stageIdx + 0.15 * floor + early) * (stageIdx > 0 ? levelRules(level).oppMul ?? 1 : 1);
  return base * GROWTH[stageIdx] * (kind === 'boss' ? 0.94 : kind === 'elite' ? 1.04 * (levelRules(level).eliteMul ?? 1) : 1);
}

// The squad's strength on the same scale as opponentLevel (each starter's key stat vs the opponent profile).
export function teamLevel(run) {
  const keys = { GK: ['cat', 'pun'], DF: ['tac', 'blk', 'int'], MF: ['pas', 'dri'], FW: ['sho'] }, { flex } = formationBonus(run);
  const mean = (st, ks) => ks.reduce((n, k) => n + (st[k] ?? 0), 0) / ks.length;
  return slotsOf(run.formation).reduce((s, { role }, i) => {
    const p = run.squad[i];
    return s + (mean(p.stats, keys[role]) * fitOf(p.pos, role, flex)) / mean(PROFILE[role], keys[role]);
  }, 0) / sizeOf(run.formation);
}

// How clever they are. `aiSmart`: how often they see through your command and pick the right counter. `iq` (0..1): how well they
// choose their own move and their counter: 0 = by habit, 1 = always what promises most (aiAttack, guessOdds in match/mind.js). An ordinary team is
// about as good as Auto Mode (user's wish: with equal players each wins half of the matches; tools/auto_check.js), elites and bosses are in another class.
export const IQ = { base: 0.28, stage: 0.04, elite: 0.5, boss: 0.65, top: 0.03 };
function minds(run, info) {
  const s = info.stageIdx, class_ = info.isBoss ? IQ.boss : info.isElite ? IQ.elite : null;
  return {
    aiSmart: Math.max(0.35, 0.25 + 0.05 * s) + (info.isBoss ? 0.12 : info.isElite ? 0.08 : 0) + (levelRules(run.level).aiSmart ?? 0),
    iq: Math.min(1, (class_ === null ? IQ.base + IQ.stage * s : class_ + IQ.top * s) + (levelRules(run.level).aiSmart ?? 0)),
  };
}

export function makeOpponent(run, info) {
  const rng = makeRng(hashSeed('opp', run.seed, info.node.id));
  const lvl = opponentLevel(info.stageIdx, info.kind, info.floor, run.level);
  const names = makeRng(hashSeed('names', run.seed, info.node.id));
  const used = new Set(run.squad.map((p) => p.name));
  const tactics = opponentTactics(makeRng(hashSeed('tactics', run.seed, info.node.id)), {
    size: oppSize(info.stageIdx, info.floor, info.isBoss),
    bossMod: info.isBoss ? info.stage.boss.mod : null, plain: info.stageIdx === 0 && info.floor === 0,
  });
  const players = slotsOf(tactics.formation).map(({ role: pos }, i) => {
    const nation = names.pick(NATION_LIST).id;
    const name = uniqueName(names, nation, used);
    const stats = {};
    for (const [k, v] of Object.entries(PROFILE[pos])) stats[k] = Math.round(lvl * tactics.power * v * rng.range(0.92, 1.08) * 10) / 10;
    return { id: `opp${i}`, uid: `opp${i}`, name, nation, pos, stats, guts: 70 + info.stageIdx * 5 + (info.isBoss ? 10 : 0), skills: [], tendency: tactics.tendency[pos] ?? 'balanced' };
  });
  if (!players.some((p) => p.pos === 'FW')) { // a team without strikers: the man in front can shoot like one
    const front = players[slotsOf(tactics.formation).reduce((b, q, i, all) => (q.p > all[b].p ? i : b), 0)];
    for (const k of ['sho', 'pow']) front.stats[k] = Math.max(front.stats[k], Math.round(lvl * tactics.power * SPEARHEAD * PROFILE.FW[k] * 10) / 10);
  }
  for (const k of ['cat', 'pun']) players[0].stats[k] = Math.round(players[0].stats[k] * OPP_KEEPER[info.stageIdx] * 10) / 10;
  const name = info.isBoss ? info.stage.boss.team : info.isElite ? `${info.stage.team} Pros` : info.stage.team;
  if (!info.isBoss) { // nobody anyone knows: made up for this match
    dressMystery(makeRng(hashSeed('mystery', run.seed, info.node.id)), players, { stageIdx: info.stageIdx, elite: info.isElite, level: run.level });
    return { name, players, ...minds(run, info), formation: tactics.formation, hidden: !!info.isElite };
  }
  const shootS = SKILL_LIST.filter((s) => s.type === 'shoot' && s.zoneMin === undefined && oppKnows(s.id, info.stageIdx, true) && !oppKnows(s.id, info.stageIdx - 3));
  const other = SKILL_LIST.filter((s) => (s.type === 'pass' || s.type === 'dribble') && oppKnows(s.id, info.stageIdx, true));
  const fw = players.at(-1), mf = players.find((p) => p.pos === 'MF') ?? players[2];
  fw.skills = [rng.pick(shootS).id, rng.pick(shootS).id].filter((v, i, a) => a.indexOf(v) === i);
  mf.skills.push(rng.pick(other).id);
  // the striker is special in the box, and others know something for it
  const extra = makeRng(hashSeed('box', run.seed, info.node.id));
  const h = extra.pick(['high', 'low']);
  fw.box = { [h]: 0.15 };
  if (info.stageIdx >= 1) fw.skills.push(h === 'high' ? 'diving_header' : 'sliding_finish');
  if (info.stageIdx >= 2) mf.skills.push(extra.pick(['rising_cross', 'skimming_cross']));
  players[0].skills = [['quick_hands'], ['quick_hands'], ['angle_cut'], ['super_save', 'flying_punch'], ['aurora_save', 'sky_hook']][info.stageIdx];
  if (info.stage.boss.skill) armBoss(run, info, players, fw, mf);
  return { name, players, ...minds(run, info), formation: tactics.formation };
}

// The skill only this boss has, for the man it fits. A masked team hides names, faces and stats, and all of them know something odd.
const MYSTERY = { GK: ['iron_palm'], DF: ['rising_wall', 'life_drain'], MF: ['mirror_step', 'shadow_swap', 'life_drain'], FW: ['twin_shot', 'mirror_step'] };
export const MASKED = 0.25; // chance for a boss who does not always wear them
export const isMasked = (run, stageIdx = run.stageIdx) => !!STAGES[stageIdx].boss.masked || makeRng(hashSeed('mask', run.seed, stageIdx)).chance(MASKED);
function armBoss(run, info, players, fw, mf) {
  const id = info.stage.boss.skill, add = (p, s) => { if (!p.skills.includes(s)) p.skills = [s, ...p.skills].slice(0, 4); };
  if (isMasked(run, info.stageIdx)) {
    const rng = makeRng(hashSeed('mystery', run.seed, info.node.id));
    players.forEach((p, i) => Object.assign(p, { masked: true, name: i ? `Mask ${i}` : 'Mask Zero' }));
    players.forEach((p) => add(p, rng.pick(MYSTERY[p.pos])));
  }
  const to = { save: [players[0]], block: players.filter((p) => p.pos === 'DF'), tackle: players.filter((p) => p.pos === 'DF' || p.pos === 'MF'), shoot: [fw], dribble: [mf, fw] }[SKILLS[id].type];
  to.forEach((p) => add(p, id));
}

export function startMatch(run) {
  const info = currentMatch(run);
  const mods = runMods(run);
  const home = makeTeam({ name: 'YOU', players: run.squad.map((p) => boosted(run, p)), mods, coach: run.coach, formation: run.formation, flex: formationBonus(run).flex });
  const opp = makeOpponent(run, info);
  const away = makeTeam({
    name: opp.name, players: opp.players, mods: buildMods([]), formation: opp.formation,
    boss: info.mod, aiSmart: opp.aiSmart, iq: opp.iq,
  });
  if (run.tired) for (const p of [...home.field, ...home.bench]) p.guts = Math.round(p.maxGuts * TIRED);
  return createMatch({ home, away, rng: run.rng, arena: info.arena });
}

export const TIRED = 0.65; // Guts at kick-off after a brutal boot camp

export const PAY = { match: 40, elite: 60, boss: 80 }; // coins of a win; a boss leaves a pack on top

// What a won match pays, before the bet: { coins, base, goals, extra (relics, perks, interest) }. Changes nothing.
export function matchPay(run, m, info = currentMatch(run)) {
  const mods = runMods(run);
  const base = PAY[prizeOf(info)], goals = m.score.home * 8, mercy = m.mercy ?? 0; // stopped early: a coin for every turn that was left
  let coins = Math.round((base + m.score.home * (8 + mods.add('goalCoins'))) * mods.mul('coinsMul'));
  coins += Math.min(30, Math.floor(run.coins * mods.add('interest'))) + mercy;
  return { coins, base, goals, extra: coins - base - goals - mercy };
}

const prizeOf = (info) => (info.isBoss ? 'boss' : info.isElite ? 'elite' : 'match');

export function finishMatch(run, m) {
  run.tired = false;
  const info = currentMatch(run);
  const won = m.winner === 'home';
  run.goals += m.score.home;
  run.conceded += m.score.away;
  if (!won) {
    run.phase = 'over';
    run.wager = null;
    return { won: false, coins: 0, info };
  }
  const { coins } = matchPay(run, m, info);
  run.coins += coins;
  if (info.isBoss && run.stageIdx + 1 < STAGES.length) run.pack = { ...drawPack(run, 'boss'), won: { kind: 'boss', coins } }; // only a boss leaves one; opened before the run goes on
  const wager = settleWager(run, m);
  run.matchesWon++;
  if (info.isBoss) {
    run.bossesWon++;
    if (run.stageIdx + 1 >= STAGES.length) {
      run.phase = 'won';
    } else {
      run.phase = 'perk';
      run.perkChoices = offerPerks(run);
    }
  } else if (info.isElite) {
    run.rewardChoices = offerRelics(run, 2);
    if (run.rewardChoices.length) run.phase = 'reward';
    else completeNode(run);
  } else {
    completeNode(run);
  }
  return { won: true, coins, info, wager };
}

function offerPerks(run) {
  const rng = makeRng(hashSeed('perks', run.seed, run.node.id));
  const pool = PERK_LIST.filter((p) => !run.perks.includes(p.id) && contentOpen(run.meta, p.id) && perkUseful(run, p));
  return rng.shuffle(pool).slice(0, 3).map((p) => p.id);
}

export function offerRelics(run, n) {
  const rng = makeRng(hashSeed('relics', run.seed, run.node.id));
  const pool = RELIC_LIST.filter((r) => !r.market && !run.relics.includes(r.id) && contentOpen(run.meta, r.id));
  return rng.shuffle(pool).slice(0, n).map((r) => r.id);
}

export function choosePerk(run, id) {
  const p = PERKS[id];
  run.perks.push(id);
  if (p.instantCoins) run.coins += p.instantCoins;
  run.perkChoices = null;
  completeNode(run); // on to the next stage, whose shop opens first
  run.phase = 'shop';
}

export function chooseReward(run, id) {
  run.relics.push(id);
  run.rewardChoices = null;
  completeNode(run);
}

// The shop can be visited at any time (the UI just opens it); it is a phase of its own only after a boss.
export function leaveShop(run) {
  if (run.phase === 'shop') run.phase = 'map';
}

// ---- training camp ---------------------------------------------------------------------------

export const TRAIN = TRIES; // the most one training is worth; less for a high stat (trainCap in engine/drill.js)
export function trainOptions(p) {
  return statKeys(p);
}

export function train(run, uid, stat, gain = drillGain(run.drill?.hits ?? [])) {
  const p = run.squad.find((q) => q.uid === uid);
  if (!p || !(p.stats[stat] > 0)) return { ok: false, msg: 'INVALID' };
  gain = Math.min(gain, trainCap(p.stats[stat]));
  p.stats[stat] = Math.min(20, Math.round((p.stats[stat] + gain) * 10) / 10);
  p.value = (p.value ?? 30) + 5;
  completeNode(run);
  return { ok: true, msg: `${p.name} ${STAT_NAME[stat].toUpperCase()} +${gain}` };
}

// Put the best fitting players into the starting slots of the chosen formation.
export function autoLineup(run) {
  run.squad = bestLineup(run.squad, run.formation);
}

export const skillName = (id) => SKILLS[id]?.name ?? id;
export const coachName = (id) => COACHES[id]?.name ?? '-';
