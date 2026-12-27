// Map events: a short story with a decision, most of them "stop or go on". An event has `options` (the way in) and, for
// those that take several steps, `next(state, run)`: the options once `run.eventState` is set, with a `text` of its own.
// An option: { label, desc, can?, apply(run, rng) } -> a message (the event is over) or { state } (it goes on).
// `safe`: the option an autopilot takes in the middle of it.
import { makeRng, hashSeed } from '../rng.js';
import { RARITY_NAME, PLAYER_BY_ID, rollSignature } from '../data/players.js';
import { SKILL_LIST, SKILLS, canLearn } from '../data/skills.js';
import { RELIC_LIST, RELICS } from '../data/relics.js';
import { EDITIONS, rollEdition, pickFreeSkills, skillFits } from '../data/editions.js';
import { contentOpen } from './meta.js';
import { availablePlayers, drawPlayer } from './roster.js';
import { instantiate, maxSquad, START_SQUAD } from './run.js';
import { teachSkill, slotsFull, sellValue, canSell } from './shop.js';

const SKIP = (label = 'WALK AWAY') => ({ label, desc: 'Nothing happens.', apply: () => 'YOU MOVE ON.' });
const pct = (p) => `${Math.round(p * 100)}%`;

export const JUGGLE = { stake: 20, pot: [20, 35, 55, 85, 130, 200], keep: [0.85, 0.72, 0.6, 0.5, 0.4] };
export const HAGGLE = { bid: 100, step: 30, leave: [0.2, 0.35, 0.5, 0.65] };
export const SIPS = { relic: 0.3, lose: [0.2, 0.35, 0.5], cost: 25 };
export const PACK = { price: 50, peek: 15 };

const best = (r) => [...r.squad].filter((p) => p.pos !== 'GK' && canSell(r, p.uid).ok).sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0];
const sell = (r, coins) => {
  const p = best(r);
  r.squad.splice(r.squad.indexOf(p), 1);
  r.coins += coins;
  return `${p.name} LEAVES FOR ${coins} COINS.`;
};
const cardName = (r, c) => `${EDITIONS[c.ed].name ? `${EDITIONS[c.ed].name} ` : ''}${r.roster[c.id].name}`;
const camp = (label, share, gain, tired = false) => ({
  label, desc: `Pay ${pct(share)} of your coins: every player gets +${gain} to all stats.${tired ? ' They start the next match tired (65% Guts).' : ''}`,
  apply: (r) => {
    r.coins -= Math.floor(r.coins * share);
    for (const p of r.squad) for (const k of Object.keys(p.stats)) if (p.stats[k] > 0) p.stats[k] = Math.min(20, Math.round((p.stats[k] + gain) * 10) / 10);
    r.tired = tired;
    return tired ? 'STRONGER, BUT EXHAUSTED!' : 'THE TEAM IS STRONGER!';
  },
});

export const EVENTS = [
  {
    id: 'betting', title: 'STREET JUGGLING',
    text: 'A crowd bets that you cannot keep the ball up. Every touch makes the pot bigger, and the next one harder.',
    options: [
      { label: `PUT DOWN ${JUGGLE.stake} COINS`, desc: 'Keep the ball up and stop when you like. Drop it and the pot is gone.', can: (r) => r.coins >= JUGGLE.stake, apply: (r) => { r.coins -= JUGGLE.stake; return { state: { n: 0 } }; } },
      SKIP(),
    ],
    safe: 1,
    next: ({ n }) => ({
      text: `${n ? `${n} ${n > 1 ? 'touches' : 'touch'}. ` : ''}There are ${JUGGLE.pot[n]} coins in the pot.`,
      options: [
        {
          label: 'ONE MORE TOUCH', desc: n < JUGGLE.keep.length ? `${pct(JUGGLE.keep[n])}: the pot grows to ${JUGGLE.pot[n + 1]}. Otherwise you lose it.` : 'The crowd has no money left.',
          can: () => n < JUGGLE.keep.length,
          apply: (r, rng) => (rng.chance(JUGGLE.keep[n]) ? { state: { n: n + 1 } } : 'THE BALL DROPS. THE POT IS GONE.'),
        },
        { label: `TAKE ${JUGGLE.pot[n]} COINS`, desc: 'Bow and leave.', apply: (r) => { r.coins += JUGGLE.pot[n]; return `YOU TAKE ${JUGGLE.pot[n]} COINS.`; } },
      ],
    }),
  },
  {
    id: 'scout', title: 'OLD SCOUT',
    text: 'A retired scout has watched your team. For 40 coins he tells you three things he could teach.',
    options: [
      {
        label: 'PAY 40 COINS', desc: 'See three lessons, then choose one of them.', can: (r) => r.coins >= 40,
        apply: (r, rng) => {
          const ideas = [];
          for (const p of rng.shuffle([...r.squad.filter((q) => !slotsFull(q)), ...rng.shuffle(r.squad.filter(slotsFull))]).slice(0, 5)) {
            const pool = SKILL_LIST.filter((s) => skillFits(p.pos, s) && canLearn(p, s) && !p.skills.includes(s.id) && contentOpen(r.meta, s.id) && !ideas.some((o) => o.id === s.id));
            if (pool.length && ideas.length < 3) ideas.push({ uid: p.uid, id: rng.pick(pool).id });
          }
          if (!ideas.length) return 'HE HAS NOTHING LEFT TO TEACH.';
          r.coins -= 40;
          return { state: { ideas } };
        },
      },
      SKIP('DECLINE'),
    ],
    safe: 0,
    next: ({ ideas }, r) => ({
      text: 'He has three ideas. Which one is it?',
      options: ideas.map(({ uid, id }) => {
        const p = r.squad.find((q) => q.uid === uid);
        return { label: SKILLS[id].name.toUpperCase(), desc: `For ${p.name} (${p.pos})${slotsFull(p) ? ', who forgets an old skill' : ''}. ${SKILLS[id].desc}`, apply: () => teachSkill(p, id) };
      }),
    }),
  },
  {
    id: 'bootcamp', title: 'BOOT CAMP',
    text: 'A training camp in the hills. How hard do you want it?',
    options: [camp('A LIGHT WEEK', 0.1, 0.2), camp('A HARD WEEK', 0.25, 0.5), camp('A BRUTAL WEEK', 0.25, 0.9, true), SKIP('SKIP')],
  },
  {
    id: 'pack', title: 'MYSTERY PACK',
    text: 'Three cards, face down. You may keep one. Higher editions are more likely here.',
    options: [
      {
        label: `BUY A CARD (${PACK.price})`, desc: `Pick one of three. A look at a card first costs ${PACK.peek} more.`,
        can: (r) => r.coins >= PACK.price && r.squad.length < maxSquad(r),
        apply: (r, rng) => {
          const cards = [];
          for (let i = 0; i < 3; i++) {
            const pool = availablePlayers(r).filter((t) => !cards.some((c) => c.id === t.id));
            if (!pool.length) break;
            const tpl = drawPlayer(rng, pool, r.stageIdx, r.meta), ed = rollEdition(rng, r.stageIdx, 15 + (r.meta.editionBonus || 0));
            cards.push({ id: tpl.id, ed, free: pickFreeSkills(rng, tpl, EDITIONS[ed].free, (id) => contentOpen(r.meta, id)), sig: rollSignature(rng, tpl) });
          }
          if (!cards.length) return 'THE PACK IS EMPTY!';
          r.coins -= PACK.price;
          return { state: { cards, seen: 0 } };
        },
      },
      SKIP('SKIP'),
    ],
    safe: 0,
    next: ({ cards, seen }, r) => ({
      text: seen ? 'You know what you could have. Is there something better under the others?' : 'Which one?',
      options: [
        ...cards.map((c, i) => ({
          label: i < seen ? cardName(r, c) : `CARD ${i + 1}`,
          desc: i < seen ? `${PLAYER_BY_ID[c.id].pos}, ${RARITY_NAME[PLAYER_BY_ID[c.id].rarity].toLowerCase()}.` : 'Face down.',
          apply: () => {
            const p = instantiate(r, PLAYER_BY_ID[c.id], c.ed, c.free, c.sig);
            r.squad.push(p);
            return `YOU GOT ${RARITY_NAME[p.rarity]} ${cardName(r, c)}!`;
          },
        })),
        {
          label: `LOOK (${PACK.peek})`, desc: `Turn over card ${seen + 1}.`, can: () => seen < cards.length - 1 && r.coins >= PACK.peek,
          apply: () => { r.coins -= PACK.peek; return { state: { cards, seen: seen + 1 } }; },
        },
      ],
    }),
  },
  {
    id: 'rival', title: 'RIVAL OFFER',
    text: 'A rival club wants your most valuable outfield player.',
    options: [
      { label: 'LISTEN', desc: `They open with ${HAGGLE.bid} coins.`, can: (r) => r.squad.length > START_SQUAD && !!best(r), apply: () => ({ state: { n: 0 } }) },
      SKIP('REFUSE'),
    ],
    safe: 2,
    next: ({ n }, r) => {
      const bid = HAGGLE.bid + n * HAGGLE.step, p = best(r);
      return {
        text: `They bid ${bid} coins for ${p.name}. The shop would pay ${sellValue(p)}.`,
        options: [
          { label: `ACCEPT ${bid}`, desc: `${p.name} leaves.`, apply: () => sell(r, bid) },
          {
            label: 'ASK FOR MORE', desc: n < HAGGLE.leave.length ? `${pct(1 - HAGGLE.leave[n])}: they go up to ${bid + HAGGLE.step}. Otherwise they walk out.` : 'That was their last word.', can: () => n < HAGGLE.leave.length,
            apply: (_, rng) => (rng.chance(HAGGLE.leave[n]) ? 'THEY WALK OUT. NO DEAL.' : { state: { n: n + 1 } }),
          },
          SKIP('REFUSE'),
        ],
      };
    },
  },
  {
    id: 'fountain', title: 'LUCKY FOUNTAIN',
    text: 'They say something lies at the bottom of the fountain. They also say it bites.',
    options: [{ label: 'REACH IN', desc: `${pct(SIPS.relic)}: a relic. ${pct(SIPS.lose[0])}: you lose ${SIPS.cost} coins.`, apply: (r, rng) => reach(r, rng, 0) }, SKIP('LEAVE')],
    safe: 1,
    next: ({ n }) => ({
      text: 'Nothing yet, but something moved. Deeper?',
      options: [{ label: 'REACH DEEPER', desc: `${pct(SIPS.relic + 0.1 * n)}: a relic. ${pct(SIPS.lose[n])}: you lose ${SIPS.cost} coins.`, apply: (r, rng) => reach(r, rng, n) }, SKIP('LEAVE')],
    }),
  },
];

function reach(r, rng, n) {
  const pool = RELIC_LIST.filter((x) => !x.market && !r.relics.includes(x.id) && contentOpen(r.meta, x.id)), x = rng.next();
  if (pool.length && x < SIPS.relic + 0.1 * n) {
    const rel = rng.pick(pool);
    r.relics.push(rel.id);
    return `YOU FOUND ${RELICS[rel.id].name.toUpperCase()}!`;
  }
  if (x > 1 - SIPS.lose[n]) {
    const lost = Math.min(r.coins, SIPS.cost);
    r.coins -= lost;
    return `IT BITES! -${lost} COINS.`;
  }
  return n + 1 < SIPS.lose.length ? { state: { n: n + 1 } } : 'THERE WAS NOTHING IN IT.';
}

export function pickEvent(run) {
  const rng = makeRng(hashSeed('event', run.seed, run.node.id));
  return rng.pick(EVENTS);
}

// What can be done right now: { text, options }.
export const eventView = (run) => (run.eventState ? EVENTS.find((e) => e.id === run.event.id).next(run.eventState, run) : run.event);

export function eventOptionOk(run, i) {
  if (run.eventDone) return false;
  const o = eventView(run).options[i];
  return !!o && (!o.can || o.can(run));
}

// -> { ok, msg, more }: `more` = the event goes on with new options.
export function applyEvent(run, i) {
  if (!eventOptionOk(run, i)) return { ok: false, msg: 'NOT AVAILABLE' };
  const step = run.eventState?.step ?? 0, rng = makeRng(hashSeed('evroll', run.seed, run.node.id, i, step));
  const out = eventView(run).options[i].apply(run, rng);
  if (typeof out === 'object') {
    run.eventState = { ...out.state, step: step + 1 }; // kept, so that a reloaded run cannot choose twice
    return { ok: true, msg: '', more: true };
  }
  run.eventDone = out;
  return { ok: true, msg: out };
}

export { sellValue };
