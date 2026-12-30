// Simple auto-pilot for the player's side. Used by tools/sim.js and tests, never by the UI: Auto Mode is auto.js.
import { giveTalk, offerTalks } from './talks.js';
import { pickTalk } from './auto.js';
import { RELICS } from '../data/relics.js';
import { eff } from '../data/stats.js';
import {
  recvSkills, cmdOfSkill, rushOdds, step, startSecondHalf, getTell, idealFor, setCmds, canShoot, usableSkills, passTargets, gutsF, DEF_STAT, receptionCmds, crossAim, passOptions,
} from './match.js';
import {
  startMatch, finishMatch, currentMatch, choosePerk, chooseStarter, leaveShop, autoLineup,
  availableNodes, pickNode, completeNode, chooseReward, train, trainOptions,
} from './run.js';
import { buy, sellPlayer, skillTargets, canSell, slotsFull, refreshShelf, reroll, rerollCost } from './shop.js';
import { takePack, packRoom } from './packs.js';
import { PACKS } from '../data/packs.js';
import { PLAYER_BY_ID } from '../data/players.js';
import { canUpgrade, upgradeSkill, learnInLab } from './lab.js';
import { SKILLS } from '../data/skills.js';
import { applyEvent, eventOptionOk, eventView } from './events.js';
import { placeWager } from './wager.js';
import { buyMarket } from './market.js';
import { maxSquad, ownedFormations, canField, formationEdition, biggest } from './formations.js';
import { setFormation } from './tactics.js';
import { sizeOf } from '../data/tactics.js';
import { EDITION_ORDER, priceOf } from '../data/editions.js';

export function autoChoice(m, rng) {
  const T = m.home;
  if (m.poss === 'home') {
    const c = T.field[m.carrier];
    const skills = usableSkills(m, 'home').filter((u) => u.ok);
    const pickSkill = (cmd) => {
      const s = skills.filter((u) => cmdOfSkill(u.skill) === cmd).sort((a, b) => b.skill.mult - a.skill.mult)[0];
      return s && rng.chance(0.7) ? s.skill.id : undefined;
    };
    if (m.set) {
      if (m.set.type === 'penalty') return { cmd: ['pk_top', 'pk_bot', 'pk_mid'][rng.int(3)] };
      if (setCmds(m).includes('shoot')) return { cmd: 'shoot', skillId: pickSkill('shoot') };
      const t = passTargets(m, 'home').sort((a, b) => b.pos.x - a.pos.x)[0].i;
      return { cmd: 'long', target: t, aim: crossAim(m, 'home', t) ?? undefined };
    }
    if (m.recv) {
      if (c.stats.sho < 6) return { cmd: 'trap' };
      const special = recvSkills(m, 'home').filter((u) => u.ok && u.cmd !== 'trap' && u.cmd !== 'dummy').sort((a, b) => b.skill.mult - a.skill.mult)[0];
      if (special && rng.chance(0.7)) return { cmd: special.cmd, skillId: special.skill.id };
      return { cmd: receptionCmds(m).includes('first') ? 'first' : eff(c, 'blk') > 1.5 * eff(c, 'sho') ? 'header' : 'volley' };
    }
    const cross = (choice) => {
      const aim = rng.chance(0.6) ? crossAim(m, 'home', choice.target) : null;
      return aim ? { ...choice, aim } : choice;
    };
    // the open man further forward; over the top when the ground is closed
    const play = () => {
      const [short, long] = ['pass', 'long'].map((k) => passOptions(m, 'home', k).sort((a, b) => b.w - a.w)[0]);
      return long.open > short.open + 0.3 ? { cmd: 'long', target: long.i, skillId: pickSkill('long') } : { cmd: 'pass', target: short.i, skillId: pickSkill('pass') };
    };
    if (c.pos === 'GK') return play();
    if (m.zone >= 3) return { cmd: 'shoot', skillId: pickSkill('shoot') };
    if (m.zone === 2) {
      return rng.chance(0.5) && canShoot(m)
        ? { cmd: 'shoot', skillId: pickSkill('shoot') }
        : cross(play());
    }
    return rng.chance(0.65)
      ? play()
      : { cmd: 'dribble', skillId: pickSkill('dribble') };
  }
  const tell = getTell(m);
  const cmd = tell ? idealFor(m, tell.cmd) : 'tackle';
  if (m.recv) return { cmd, gk: rng.chance(rushOdds(m)) ? 'rush' : 'stay' };
  if (m.set) return { cmd };
  let who = 1, best = -1;
  for (let i = 1; i < T.field.length; i++) {
    if (T.field[i].off) continue;
    const v = eff(T.field[i], DEF_STAT[cmd]) * gutsF(T.field[i]);
    if (v > best) { best = v; who = i; }
  }
  return { cmd, who };
}

export function autoPlayMatch(m, rng) {
  let guard = 0;
  while (m.phase !== 'ended' && guard++ < 500) {
    if (m.phase === 'half') { giveTalk(m.home, pickTalk(m, offerTalks(m, rng))); startSecondHalf(m, rng); continue; }
    step(m, autoChoice(m, rng), rng);
  }
  return m.winner;
}

// who would learn a skill: shooters first, and nobody who has to forget something for it
const pupils = (run, id) => skillTargets(run, id).filter((p) => !slotsFull(p)).sort((a, b) => (b.stats.sho ?? 0) - (a.stats.sho ?? 0));

const worth = (c) => priceOf(PLAYER_BY_ID[c.id].rarity, c.edition);
const cheapest = (run) => [...run.squad].filter((p) => canSell(run, p.uid).ok).sort((a, b) => (a.value ?? 0) - (b.value ?? 0))[0];

// Keeps the best cards of a pack: into free places, or for a weaker man who is sold. One goalkeeper is enough.
export function autoPack(run) {
  const { cards, id } = run.pack, picks = [];
  const order = cards.map((c, i) => ({ c, i, v: worth(c) })).filter(({ c }) => PLAYER_BY_ID[c.id].pos !== 'GK' || worth(c) > Math.max(...run.squad.filter((p) => p.pos === 'GK').map((p) => p.value))).sort((a, b) => b.v - a.v);
  for (const { i, v } of order.slice(0, PACKS[id].keep)) {
    if (packRoom(run) <= picks.length) {
      const out = cheapest(run);
      if (!out || out.value >= v) break;
      sellPlayer(run, out.uid);
    }
    picks.push(i);
  }
  takePack(run, picks);
  pickShape(run);
}

// Very rough shopper: keeps lineup sorted, buys what is affordable in a sensible order.
export function autoShop(run) {
  refreshShelf(run);
  let guard = 0;
  while (guard++ < 12) {
    const items = run.shop.items.map((it, i) => ({ it, i })).filter(({ it }) => !it.sold && it.price <= run.coins);
    if (!items.length) break;
    const weakest = Math.min(...run.squad.map((p) => p.value ?? 30));
    const short = run.squad.length < biggest(run) + 1; // men missing for the biggest shape it owns
    const score = ({ it }) => {
      if (it.kind === 'formation') return sizeOf(it.id) > biggest(run) ? (run.squad.length >= biggest(run) ? 60 : 20) : -1;
      if (it.kind === 'bench') return 2;
      if (it.kind === 'player' && short) return 55 + it.price / 10;
      if (it.kind === 'pack') return short ? 57 - it.price / 100 : it.id === 'star' ? 44 : (it.id === 'scout' || it.id === 'nation') && weakest < 60 ? (it.id === 'nation' ? 42 : 41) : -1;
      if (it.kind === 'perk') return 46;
      if (it.kind === 'relic') return 50 + (RELICS[it.id].mods.revealTell ? -30 : 0);
      if (it.kind === 'player') return it.price > weakest ? 40 + it.price / 10 : -1;
      if (it.kind === 'skill') return pupils(run, it.id).length ? 45 : -1;
      if (it.kind === 'coach') return run.coach ? 5 : 30;
      return 0;
    };
    items.sort((a, b) => score(b) - score(a));
    const top = items[0];
    if (score(top) < 0) break;
    const { it, i } = top;
    if (it.kind === 'player' && run.squad.length >= maxSquad(run)) {
      const out = cheapest(run);
      if (!out) { it.sold = true; continue; }
      sellPlayer(run, out.uid);
    }
    if (it.kind === 'skill') {
      const t = pupils(run, it.id)[0];
      buy(run, i, t.uid);
    } else {
      const r = buy(run, i);
      if (!r.ok) it.sold = true;
      if (run.pack) autoPack(run);
    }
  }
  pickShape(run);
}

// the biggest formation it can fill, then the best edition
function pickShape(run) {
  const v = (f) => sizeOf(f.id) * 10 + EDITION_ORDER.indexOf(formationEdition(run, f.id)) + (f.id === run.formation ? 0.5 : 0);
  const best = ownedFormations(run).filter((f) => canField(run.squad, f.id)).sort((a, b) => v(b) - v(a))[0];
  if (best.id !== run.formation) setFormation(run, best.id);
  autoLineup(run);
}

// Skill Coach: raise the best skill of a starter, or teach one
function autoLab(run) {
  const best = run.squad.flatMap((p, i) => p.skills.filter((id) => canUpgrade(p, id)).map((id) => ({ p, id, v: SKILLS[id].mult - i * 0.001 }))).sort((a, b) => b.v - a.v)[0];
  if (best) { upgradeSkill(run, best.p.uid, best.id); return; }
  const id = run.lab.skills.find((s) => pupils(run, s).length);
  if (id) learnInLab(run, pupils(run, id)[0].uid, id);
  else completeNode(run);
}

function chooseNode(run, rng) {
  const nodes = availableNodes(run);
  const pref = { match: 3, lab: 2.1, rest: 2, event: 1.5, elite: 2.2, wager: 2.8, market: run.coins >= 40 ? 2.4 : 1, boss: 9 };
  const scored = nodes.map((n) => ({ n, s: (pref[n.kind] ?? 1) + rng.next() * 1.5 }));
  scored.sort((a, b) => b.s - a.s);
  return scored[0].n;
}

export function autoRun(run, rng, onMatch) {
  chooseStarter(run, rng.int(3));
  autoLineup(run);
  let guard = 0;
  while (run.phase !== 'over' && run.phase !== 'won' && guard++ < 300) {
    if (run.pack) autoPack(run);
    else if (run.phase === 'map') {
      autoShop(run); // before every round, with a fresh shelf when there is money to spend on it
      if (run.coins >= rerollCost(run, 'store') + 60 && reroll(run, 'store').ok) autoShop(run);
      pickNode(run, chooseNode(run, rng).id);
    } else if (run.phase === 'intro') {
      const info = currentMatch(run);
      const m = startMatch(run);
      autoPlayMatch(m, run.rng);
      const r = finishMatch(run, m);
      onMatch?.({ info, m, r });
    } else if (run.phase === 'perk') {
      choosePerk(run, run.perkChoices[rng.int(run.perkChoices.length)]);
    } else if (run.phase === 'reward') {
      chooseReward(run, run.rewardChoices[0]);
    } else if (run.phase === 'shop') {
      leaveShop(run);
    } else if (run.phase === 'lab') {
      autoLab(run);
    } else if (run.phase === 'wager') {
      const stake = run.coins >= 80 ? 40 : 20;
      if (!placeWager(run, run.wagerChoices[0], stake).ok) placeWager(run, null);
    } else if (run.phase === 'market') {
      const i = run.market.items.findIndex((it) => it.price <= run.coins);
      if (i >= 0) buyMarket(run, i);
      pickShape(run);
      completeNode(run);
    } else if (run.phase === 'rest') {
      const fw = [...run.squad].sort((a, b) => (b.stats.sho ?? 0) - (a.stats.sho ?? 0))[0];
      train(run, fw.uid, trainOptions(fw).includes('sho') ? 'sho' : trainOptions(fw)[0], 2); // an average drill
    } else if (run.phase === 'event') {
      for (let k = 0; !run.eventDone && k < 12; k++) {
        const { options } = eventView(run), ok = options.map((o, i) => i).filter((i) => eventOptionOk(run, i));
        const want = run.eventState ? run.event.safe : 0;
        applyEvent(run, ok.includes(want) ? want : ok[ok.length - 1]);
      }
      pickShape(run);
      completeNode(run);
    }
  }
  return run;
}
