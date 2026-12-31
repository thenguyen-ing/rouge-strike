// node docs/concept/duel/run_check.mjs [runs]: whole runs of three matches, with and without building the deck between them.

import { decide } from './ai.js';
import { GENERALS, RUN_RIVALS, SKILLS, TYPES, YOU } from './cards.js';
import * as R from './run.js';
import { newMatch, play } from './rules.js';

const COUNT = +(process.argv[2] ?? 300), must = (a, b) => { if (!a) throw new Error(b); };
const men = (skills) => skills.map((s) => GENERALS.find((g) => g.skill === s));
const mine = (run) => ({ name: 'You', hp: run.hp, formation: run.formation, men: men(run.seats.map((s) => s.skill)), deck: R.deckOf(run) });
export const theirs = (id) => ({ ...RUN_RIVALS[id], men: men(RUN_RIVALS[id].skills), deck: R.rivalDeck(id) });
function healthy(run) {
  const D = R.deckOf(run);
  must(D.length === 40, 'deck size'); must(D.filter((c) => TYPES[c.type].kind === 'defence').length >= R.MIN_DEFENCE - 1, 'defence'); must(run.coins >= 0, 'coins');
  for (const s of run.seats) must(s.cards.length === 8 && s.cards.filter((c) => c.sig === s.skill).length === 1 && s.cards.every((c) => !c.sig || c.sig === s.skill), 'own card');
}
// A simple builder: takes the best looking rare, throws out a plain card of the same kind, then improves cards.
const LIKE = ['power', 'double', 'talk', 'longone', 'sprint', 'slalom', 'clean', 'press', 'reading', 'curler'];
function put(run, card) {
  const all = run.seats.flatMap((s, a) => s.cards.map((c, b) => ({ c, a, b }))).filter((q) => !R.special(q.c) && !R.whyNot(run, q.a, q.b, card));
  const pick = all.find((q) => q.c.type === card.type) ?? all.find((q) => TYPES[q.c.type].kind === TYPES[card.type].kind) ?? all[0];
  R.swap(run, pick.a, pick.b, card);
}
function build(run, how) {
  for (const P of run.prizes) put(run, P.slice().sort((a, b) => (a.rare ? LIKE.indexOf(a.rare) : 9) - (b.rare ? LIKE.indexOf(b.rare) : 9))[0]);
  if (how !== 'cards') R.thicken(run);
  if (R.pay(run, 'rare')) put(run, run.sale);
  for (let n = 0; n < 12; n++) { const a = run.rng.int(5), b = run.rng.int(8); if (['fast', 'coach', 'shoot', 'block'].includes(run.seats[a].cards[b].type)) R.gild(run, a, b); }
}
export function runs(better, n = COUNT, skills = YOU.skills, formation = YOU.formation) {
  const S = { won: [0, 0, 0], met: [0, 0, 0], turns: [0, 0, 0], ev: {} };
  for (let s = 1; s <= n; s++) {
    const run = R.newRun(skills, formation, s * 7);
    for (let k = 0; k < 3; k++) {
      healthy(run); S.met[k]++;
      const M = newMatch(s * 31 + k, mine(run), theirs(R.PATH[k])), G = play(M);
      let st = G.next(), i = 0;
      while (!st.done) {
        must(i++ < 20000, 'endless');
        for (const T of M.teams) must(new Set([...T.hand, ...T.draw, ...T.disc]).size === 40 || st.value.ask === 'take', 'cards lost');
        const v = st.value; if (v.ev === 'bonus') S.ev[v.card.sig] = (S.ev[v.card.sig] ?? 0) + 1;
        st = G.next(v.ev ? undefined : decide(M, v));
      }
      S.turns[k] += M.count;
      if (M.winner) { if (!S.all) break; }
      S.won[k] += M.winner === 0 ? 1 : 0;
      R.win(run); if (better && k < 2) build(run, better); healthy(run);
    }
  }
  return S;
}
const pc = (a, b) => `${Math.round((100 * a) / Math.max(1, b))}%`;
const show = (name, S) => console.log(`${name.padEnd(22)} ${S.won.map((w, k) => `${R.PATH[k]} ${pc(w, S.met[k])} (${(S.turns[k] / S.met[k]).toFixed(0)} turns)`).join(', ')} | whole run ${pc(S.won[2], S.met[0])}`);
if (process.argv[1]?.endsWith('run_check.mjs')) {
  show('deck stays as it is', runs(false)); show('better, only cards', runs('cards')); const b = runs(true); show('better, goal and cards', b);
  console.log('own cards by their owner, a run:', Object.entries(b.ev).map(([k, v]) => `${k} ${(v / COUNT).toFixed(1)}`).join(', '));
  for (const [f, k] of [['2-1-1', ['reflex', 'duel', 'wall', 'engine', 'cannon']], ['1-1-2', ['gloves', 'duel', 'engine', 'cannon', 'finisher']], ['1-2-1', ['reader', 'allround', 'conductor', 'lob', 'silence']]]) show(k.join(' '), runs(true, COUNT, k, f));
  // signing: every change of player leaves a deck that is whole
  for (let s = 1; s < 500; s++) { const run = R.newRun(YOU.skills, YOU.formation, s); for (let n = 0; n < 14; n++) { run.coins = 9; const a = run.rng.int(5), b = run.rng.int(8), c = R.candidates(run, a); if (run.rng.chance(0.4) && c.length) { const kept = run.seats[a].cards.filter((q) => R.special(q) && !q.sig).length; R.sign(run, a, run.rng.pick(c)); must(run.seats[a].cards.filter(R.special).length === kept, 'won cards stay'); must(run.seats[a].cards.length === 8 && run.seats[a].cards[0].sig === run.seats[a].skill, 'signed'); } else if (run.rng.chance(0.5)) R.gild(run, a, b); else { R.win({ ...run, stage: 1 }); const w = { ...run, stage: 1 }; R.win(w); R.swap(run, a, b, w.prizes[0][0]); } } }
  console.log('signing: fine');
}
