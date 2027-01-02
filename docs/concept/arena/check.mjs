// Plays whole matches through the screen of the demo, in Node: every question is answered by pulling, tapping or keys, and the frames are drawn.
import '../../../tests/match_screen.js';
const { Renderer } = await import('../../../src/ui/renderer.js'), { Game } = await import('./game.js');
const n = +(process.argv[2] ?? 20), r = new Renderer(document.createElement('canvas')), asked = {}, seen = new Set(); let won = 0;
for (let s = 1; s <= n; s++) {
  const g = new Game(s * 7919); let i = 0, still = 0, x = s; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647, any = (L) => L[Math.floor(rnd() * L.length)], tap = (p) => { g.down(p); g.up_(p); };
  g.draw(r); g.update(1); tap({ x: 240, y: 224 });
  while (g.win === null) {
    if (++i > 60000) throw new Error(`seed ${s}: no end, ${g.ask?.ask}`);
    g.update(1 / 20); if (i % 3 === 0) g.draw(r); if (g.ev) seen.add(g.ev.ev);
    if (g.held) { tap({ x: 240, y: 100 }); continue; }
    const q = g.mine; if (!q || g.et < 0.6) continue; asked[q.ask] = (asked[q.ask] ?? 0) + 1;
    if (rnd() < 0.05 && !g.spots()) { any(g.buttons().slice(0, 4)).act(); for (let k = 0; k < 8 && g.page; k++) { g.draw(r); tap({ x: rnd() * 480, y: rnd() * 270 }); } while (g.page) tap({ x: 457, y: 24 }); }
    const was = g.ask, S = g.spots()?.filter((k) => !k.off), able = g.able().filter((v) => !g.many.includes(v) && g.boxOf(v)), B = g.buttons().filter((b) => (b.main || b.skill) && !b.off);
    if (S) { const v = any(S); tap({ x: v.x + 5, y: v.y + 5 }); } else if (['next', 'target'].includes(q.ask)) { const p = g.scene.spot(any(q.men)); tap({ x: p.x, y: p.y - 18 }); } else if (able.length && (rnd() < 0.75 || !B.length)) {
      const v = any(able), b = g.boxOf(v); g.hover = v; g.draw(r); if (rnd() < 0.2) { g.focus = g.M.teams[0].hand.indexOf(v); g.key('Enter'); } else { g.hover = null; g.grab = { c: v, x0: b.x, y0: b.y, x: b.x, y: b.y, on: false }; const to = { x: 100 + rnd() * 280, y: 120 }; g.drag(to); g.draw(r); g.update(1 / 60); g.up_(to); }
    } else if (B.length) { const b = any(B); tap({ x: b.x + b.w / 2, y: b.y + b.h / 2 }); } else g.key(' ');
    still = g.ask === was ? still + 1 : 0; if (still > 60) throw new Error(`seed ${s}: stuck at ${q.ask} ${q.why ?? ''}`);
  }
  g.update(1); g.draw(r); if (g.win === 0) won++;
}
console.log(`${n} matches, ${won} won by random play`, asked, [...seen].join(' '));
// ... and the shop: random taps; whatever happens the deck has 40 cards and the coins never go below nothing
const { Shop } = await import('./shop.js'), R = await import('../../../src/engine/cardmode/run.js'), { YOU } = await import('../../../src/data/cardmode.js'); let taps = 0, games = 0; const did = {};
for (let s = 1; s <= n; s++) {
  const run = R.newRun(YOU.skills, YOU.formation, s); run.coins = 40; let home = null, x = s * 31; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647, S = new Shop(run, (h) => { home = h; });
  for (let i = 0; i < 400; i++) { const L = S.spots(), b = L[Math.floor(rnd() * L.length)]; for (const q of L) if (q.w < 34 || q.h < 34) throw new Error(`too small for a finger: ${JSON.stringify(q)}`); did[b.label?.split(' ')[0] ?? 'tap'] = 1; const p = rnd() < 0.9 ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : { x: rnd() * 480, y: rnd() * 270 }; S.down(p); S.up_(p); S.update(0.1); S.draw(r); taps++; if (R.deckOf(run).length !== 40 || run.coins < 0) throw new Error(`seed ${s}: ${R.deckOf(run).length} cards, ${run.coins} coins`); }
  const g = new Game(s, { home: home ?? S.home() }); g.update(1); g.start(); for (let i = 0; i < 400; i++) { g.update(0.05); g.draw(r); } games++;
}
console.log(`shop: ${taps} taps, ${games} kick-offs`, Object.keys(did).join(' '));
