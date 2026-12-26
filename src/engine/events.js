// Map events: a short story with 2 options. Options may be unavailable (`can`) and return a result message.
import { makeRng, hashSeed } from '../rng.js';
import { RARITY_NAME } from '../data/players.js';
import { SKILL_LIST } from '../data/skills.js';
import { RELIC_LIST, RELICS } from '../data/relics.js';
import { EDITIONS, rollEdition, pickFreeSkills, skillFits } from '../data/editions.js';
import { contentOpen } from './meta.js';
import { availablePlayers, drawPlayer } from './roster.js';
import { instantiate, maxSquad, START_SQUAD } from './run.js';
import { teachSkill, slotsFull, sellValue, canSell } from './shop.js';

const SKIP = (label = 'WALK AWAY') => ({ label, desc: 'Nothing happens.', apply: () => 'YOU MOVE ON.' });

export const EVENTS = [
  {
    id: 'betting', title: 'STREET BETTING',
    text: 'A hustler offers a coin-flip bet on your next match.',
    options: [
      {
        label: 'BET 30 COINS', desc: '50%: win 70 coins. 50%: lose 30.', can: (r) => r.coins >= 30,
        apply: (r, rng) => (rng.chance(0.5) ? ((r.coins += 70), 'YOU WIN 70 COINS!') : ((r.coins -= 30), 'YOU LOSE 30 COINS...')),
      },
      SKIP(),
    ],
  },
  {
    id: 'scout', title: 'OLD SCOUT',
    text: 'A retired scout offers to teach one of your players a trick.',
    options: [
      {
        label: 'PAY 40 COINS', desc: 'A random player learns a random skill, one with a free slot first.',
        can: (r) => r.coins >= 40,
        apply: (r, rng) => {
          const room = r.squad.filter((q) => !slotsFull(q)), p = rng.pick(room.length ? room : r.squad);
          const pool = SKILL_LIST.filter((s) => skillFits(p.pos, s) && !p.skills.includes(s.id) && contentOpen(r.meta, s.id));
          if (!pool.length) return 'HE HAS NOTHING LEFT TO TEACH.';
          r.coins -= 40;
          return teachSkill(p, rng.pick(pool).id);
        },
      },
      SKIP('DECLINE'),
    ],
  },
  {
    id: 'bootcamp', title: 'BOOT CAMP',
    text: 'A brutal training camp. It costs money but the team comes out sharper.',
    options: [
      {
        label: 'JOIN (-25% COINS)', desc: 'Every player gets +0.5 to all stats.',
        apply: (r) => {
          r.coins -= Math.floor(r.coins * 0.25);
          for (const p of r.squad) for (const k of Object.keys(p.stats)) if (p.stats[k] > 0) p.stats[k] = Math.round((p.stats[k] + 0.5) * 10) / 10;
          return 'THE TEAM IS STRONGER!';
        },
      },
      SKIP('SKIP'),
    ],
  },
  {
    id: 'pack', title: 'MYSTERY PACK',
    text: 'A vendor sells sealed player cards. Higher editions are more likely here.',
    options: [
      {
        label: 'OPEN PACK (50)', desc: 'Get a random player with a boosted edition chance.',
        can: (r) => r.coins >= 50 && r.squad.length < maxSquad(r),
        apply: (r, rng) => {
          const pool = availablePlayers(r);
          if (!pool.length) return 'THE PACK IS EMPTY!';
          const tpl = drawPlayer(rng, pool, r.stageIdx);
          const ed = rollEdition(rng, r.stageIdx, 15 + (r.meta.editionBonus || 0));
          const free = pickFreeSkills(rng, tpl, EDITIONS[ed].free, (id) => contentOpen(r.meta, id));
          r.coins -= 50;
          const p = instantiate(r, tpl, ed, free);
          r.squad.push(p);
          return `YOU GOT ${RARITY_NAME[p.rarity]} ${EDITIONS[ed].name ? EDITIONS[ed].name + ' ' : ''}${p.name}!`;
        },
      },
      SKIP('SKIP'),
    ],
  },
  {
    id: 'rival', title: 'RIVAL OFFER',
    text: 'A rival club bids 100 coins for your most valuable outfield player.',
    options: [
      {
        label: 'ACCEPT +100', desc: 'Lose that player, gain 100 coins.',
        can: (r) => r.squad.length > START_SQUAD && r.squad.some((p) => p.pos !== 'GK' && canSell(r, p.uid).ok),
        apply: (r) => {
          const best = [...r.squad].filter((p) => p.pos !== 'GK' && canSell(r, p.uid).ok).sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0];
          r.squad.splice(r.squad.indexOf(best), 1);
          r.coins += 100;
          return `${best.name} LEAVES FOR 100 COINS.`;
        },
      },
      SKIP('REFUSE'),
    ],
  },
  {
    id: 'fountain', title: 'LUCKY FOUNTAIN',
    text: 'You toss a coin into an old fountain...',
    options: [
      {
        label: 'DRINK', desc: '50%: a random relic. 50%: lose 20 coins.',
        apply: (r, rng) => {
          const pool = RELIC_LIST.filter((x) => !x.market && !r.relics.includes(x.id) && contentOpen(r.meta, x.id));
          if (pool.length && rng.chance(0.5)) {
            const rel = rng.pick(pool);
            r.relics.push(rel.id);
            return `YOU FOUND ${RELICS[rel.id].name.toUpperCase()}!`;
          }
          r.coins = Math.max(0, r.coins - 20);
          return 'THE WATER WAS COLD. -20 COINS.';
        },
      },
      SKIP('LEAVE'),
    ],
  },
];

export function pickEvent(run) {
  const rng = makeRng(hashSeed('event', run.seed, run.node.id));
  return rng.pick(EVENTS);
}

export function eventOptionOk(run, i) {
  const o = run.event.options[i];
  return !run.eventDone && !!o && (!o.can || o.can(run));
}

export function applyEvent(run, i) {
  if (!eventOptionOk(run, i)) return { ok: false, msg: 'NOT AVAILABLE' };
  const rng = makeRng(hashSeed('evroll', run.seed, run.node.id, i));
  run.eventDone = run.event.options[i].apply(run, rng); // kept, so that a reloaded run cannot choose twice
  return { ok: true, msg: run.eventDone };
}

export { sellValue };
