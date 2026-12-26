// Balance helper: node tools/content_check.js [runs=600] [wagers|relics|curses|perks]   (sections can run in parallel)
// 1) how often each wager would have hit in normal/wager matches (win included), vs its break-even rate
// 2) how much a single relic / curse moves the win rate of a stage-1 boss for a starter squad
import { makeRng } from '../src/rng.js';
import { newRun, chooseStarter, startMatch, startStage } from '../src/engine/run.js';
import { autoRun, autoPlayMatch } from '../src/engine/ai.js';
import { WAGERS } from '../src/engine/wager.js';
import { RELIC_LIST } from '../src/data/relics.js';
import { CURSE_LIST } from '../src/data/curses.js';
import { PERK_LIST } from '../src/data/perks.js';
import { perkUseful } from '../src/engine/squad_perks.js';
import { instantiate } from '../src/engine/run.js';
import { drawPlayer, availablePlayers } from '../src/engine/roster.js';

const N = Number(process.argv[2] || 600);
const part = process.argv[3];
const hit = {}; let n = 0;
if (!part || part === 'wagers') {
for (let s = 1; s <= N; s++) {
  autoRun(newRun(s), makeRng(s), ({ info, m }) => {
    if (!['match', 'wager'].includes(info.kind)) return;
    n++;
    for (const w of Object.values(WAGERS)) if (m.winner === 'home' && w.check(m)) hit[w.id] = (hit[w.id] || 0) + 1;
  });
}
console.log(`wagers (${n} matches)`);
for (const w of Object.values(WAGERS)) console.log(`  ${w.name.padEnd(14)} hits ${((hit[w.id] / n) * 100).toFixed(0)}%   break-even ${(100 / w.odds).toFixed(0)}%`);
}

function rate(setup) {
  let win = 0;
  for (let s = 1; s <= N; s++) {
    const run = newRun(s);
    chooseStarter(run, s % 3);
    setup(run);
    run.node = run.map.byId.s0boss;
    const m = startMatch(run);
    if (autoPlayMatch(m, run.rng) === 'home') win++;
  }
  return (win / N) * 100;
}
if (!['wagers', 'perks'].includes(part)) {
const base = rate(() => {});
console.log(`stage-1 boss, starter squad: ${base.toFixed(1)}% wins`);
if (part !== 'curses') for (const r of RELIC_LIST) console.log(`  ${r.name.padEnd(18)} ${(rate((run) => run.relics.push(r.id)) - base).toFixed(1).padStart(6)}`);
if (part !== 'relics') for (const c of CURSE_LIST) console.log(`  curse ${c.name.padEnd(12)} ${(rate((run) => run.curses.push(c.id)) - base).toFixed(1).padStart(6)}`);
}

// perks: a mixed stage-2 squad (two starters replaced by shop-grade players) at the stage-2 boss, only when the perk may be offered
if (!part || part === 'perks') {
  console.log('perks: win rate change at the stage-2 boss (squads where the perk can be offered)');
  for (const k of PERK_LIST) {
    let n = 0, a = 0, b = 0;
    for (let s = 1; s <= N; s++) {
      const play = (perk) => {
        const run = newRun(s), rng = makeRng(s);
        chooseStarter(run, s % 3);
        for (let j = 0; j < 2; j++) {
          const pool = availablePlayers(run, 2).filter((p) => p.pos !== 'GK' && run.squad.some((q) => q.rarity === 1 && q.pos === p.pos));
          const p = drawPlayer(rng, pool, 2);
          run.squad[run.squad.findIndex((q) => q.rarity === 1 && q.pos === p.pos)] = instantiate(run, p);
        }
        if (!perkUseful(run, k)) return null;
        if (perk) run.perks.push(k.id);
        startStage(run, 1);
        run.node = run.map.byId.s1boss;
        return autoPlayMatch(startMatch(run), run.rng) === 'home' ? 1 : 0;
      };
      const base = play(false);
      if (base === null) continue;
      n++; a += base; b += play(true);
    }
    console.log(`  ${k.name.padEnd(18)} ${(((b - a) / n) * 100).toFixed(1).padStart(6)}   (base ${((a / n) * 100).toFixed(0)}%, ${n} squads)`);
  }
}
