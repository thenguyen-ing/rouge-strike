// node docs/concept/duel/check.mjs [matches]: two AIs play each other. Counts the cards after every step and prints how matches go.
import { newMatch, play, uses, N } from './rules.js';
import { decide } from './ai.js';
import { GENERALS, RIVALS, YOU, FORMATIONS, SKILLS, SUIT_IDS, makeDeck } from './cards.js';

const COUNT = +(process.argv[2] ?? 400), must = (a, b) => { if (!a) throw new Error(b); };
export const team = (t, name = t.name) => ({ ...t, name, men: t.skills.map((s) => GENERALS.find((g) => g.skill === s)) });
const D0 = makeDeck(0), types = {};
for (const c of D0) (types[c.type] ??= []).push(`${c.suit[0]}${c.n}`);
console.log(`deck of ${D0.length}:`, Object.entries(types).map(([k, v]) => `${k} ${v.join(' ')}`).join(' | '), '|', SUIT_IDS.map((s) => `${s} ${D0.filter((c) => c.suit === s).length}`).join(', '));

export function run(home, away, n = COUNT, brain = [decide, decide]) {
  const S = { win: 0, turns: 0, attacks: 0, ev: {}, asks: {}, long: 0, z: {}, first: 0 };
  for (let s = 1; s <= n; s++) {
    const M = newMatch(s, home, away), G = play(M);
    let step = G.next(), i = 0;
    const first = M.side;
    while (!step.done) {
      must(i++ < 20000, 'endless');
      for (const T of M.teams) { const all = [...T.hand, ...T.draw, ...T.disc]; must(new Set(all).size === all.length && (all.length === 40 || step.value.ask === 'take'), `cards ${all.length}`); }
      const v = step.value;
      if (v.ev) {
        // nobody changes his area except the man on the ball (forward) and everybody after a goal or a save
        const where = M.teams.flatMap((T) => T.men).map((m) => m.at).join('');
        must(where === S.where || v.ev === 'forward' || v.ev === 'kickoff' || (v.ev === 'attack' && v.fresh) || M.resets !== S.resets, `moved at ${v.ev}`); S.where = where; S.resets = M.resets;
        if (v.ev === 'answer' && v.side !== M.side && v.use.as !== 'block') S.stop = true; else if (S.stop && !['judge', 'bonus', 'draw', 'discard'].includes(v.ev)) { must(['lost', 'forward', 'penalty'].includes(v.ev), `cancelled, then ${v.ev}`); S.stop = false; }
        const k = v.ev === 'lost' ? `lost:${v.why}` : v.ev === 'judge' ? `judge:${v.reason}${v.ok ? '+' : '-'}` : v.ev === 'goal' ? `goal:${v.how}` : v.ev === 'use' ? `use:${v.use.as}` : v.ev;
        S.ev[k] = (S.ev[k] ?? 0) + 1;
        if (v.ev === 'attack') S.attacks++;
        step = G.next();
      } else { S.asks[v.ask] = (S.asks[v.ask] ?? 0) + (v.side === 0 ? 1 : 0); if (v.ask === 'play') must(v.uses.length === uses(M).length, 'uses'); step = G.next(brain[v.side](M, v)); }
    }
    must(M.winner !== null, 'no winner');
    S.win += M.winner === 0 ? 1 : 0; S.turns += M.count; S.long = Math.max(S.long, M.count); S.first += M.winner === first ? 1 : 0;
  }
  return S;
}
const show = (name, S, n = COUNT) => console.log(`${name.padEnd(26)} you win ${Math.round((100 * S.win) / n)}%, turns ${(S.turns / n).toFixed(1)} (longest ${S.long}), attacks ${(S.attacks / n).toFixed(1)}, side that starts wins ${Math.round((100 * S.first) / n)}%, your clicks ${(Object.values(S.asks).reduce((a, b) => a + b, 0) / n).toFixed(0)}`);
if (process.argv[1]?.endsWith('check.mjs')) {
  const you = team(YOU, 'You'), base = run(you, you);
  console.log('cards kept', N); show('same team', base);
  console.log(Object.entries(base.ev).filter(([k]) => /use|goal|lost|judge|penalty|duel|beaten|forward/.test(k)).map(([k, v]) => `${k} ${(v / COUNT).toFixed(1)}`).join(', '));
  for (const [k, t] of Object.entries(RIVALS)) show(`against ${k}`, run(you, team(t)));
  for (const f of Object.keys(FORMATIONS)) { const men = { '1-2-1': YOU.skills, '2-1-1': ['reflex', 'duel', 'wall', 'engine', 'cannon'], '1-1-2': ['reflex', 'duel', 'engine', 'cannon', 'finisher'] }[f]; show(`formation ${f}`, run(team({ ...YOU, formation: f, skills: men }, 'You'), you)); }
  // one general exchanged for another of his position
  const at = { GK: 0, DF: 1, MF: 2, FW: 4 };
  for (const s of Object.keys(SKILLS)) { const skills = YOU.skills.slice(); if (skills.includes(s) && s !== 'lob') continue; skills[at[SKILLS[s].pos]] = s; if (s === 'lob') continue; show(`${s} for ${YOU.skills[at[SKILLS[s].pos]]}`, run(team({ ...YOU, skills }, 'You'), you)); }
}
