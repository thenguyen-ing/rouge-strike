// Stills of the demo for looking at it: SHOTS = which ones. node build.mjs shots.js out.html
import { Renderer } from '../../../src/ui/renderer.js';
import { Game } from './game.js';
import { loadArt } from './art.js';
import { decide } from '../../../src/engine/cardmode/ai.js';
const W = {
  intro: (g) => g.intro > 1, play: (g) => g.mine?.ask === 'play' && g.M.z === 3 && g.able().length > 2 && g.et > 1, mid: (g) => g.mine?.ask === 'play' && g.M.z === 2 && g.et > 1.4,
  answer: (g) => g.mine?.ask === 'answer' && g.et > 0.9, cine: (g) => g.cine?.kind === 'shoot' && g.clock - g.cine.at > 0.5, own: (g) => g.cine?.kind === 'own' && g.clock - g.cine.at > 0.5, goal: (g) => g.cine?.kind === 'goal' && g.cine.side === 0 && g.clock - g.cine.at > 0.8,
  clash: (g) => g.ev?.ev === 'answer' && g.et > 0.62, judge: (g) => g.held && g.modal?.kind === 'judge', duel: (g) => g.modal?.kind === 'duel' && g.modal.open && g.clock - g.modal.open > 1.15, next: (g) => g.mine?.ask === 'next' && g.et > 0.9, corner: (g) => g.mine?.ask === 'corner' && g.et > 0.5, pick: (g) => g.mine?.ask === 'pick' && g.et > 0.5, skill: (g) => g.mine?.ask === 'play' && g.buttons().some((b) => b.skill) && g.et > 1, end: (g) => g.win === 0 && g.t - g.t0 > 1,
};
const L = (globalThis.SHOTS ?? 'play,drag').split(','); document.body.innerHTML = ''; document.body.style.cssText = 'display:block;overflow:auto';
const go = () => L.forEach((name) => {
  const [id, more] = name.split(':'), key = id === 'hover' || id === 'drag' || id === 'man' || ['log', 'deck', 'disc', 'menu', 'big'].includes(id) || id === 'corner' || id === 'kick' ? 'play' : id; let g = null;
  for (let s = 1; s < 60 && !g; s++) { const q = new Game(s * 977), r0 = q.draw; for (let i = 0; i < 9000; i++) { if (q.intro !== null && key !== 'intro' && q.intro > 0.4) q.start(); q.update(1 / 30); if (W[key](q)) { g = q; break; } if (q.win !== null && key !== 'end') break; if (q.held) q.goOn(); else if (q.mine && q.et > 1.5) q.reply(decide(q.M, q.mine)); } void r0; }
  const c = document.createElement('canvas'); c.style.cssText = `display:block;width:${globalThis.WIDE ?? 600}px;height:${globalThis.HIGH ?? 337}px;margin-bottom:2px`; document.body.append(c); const r = new Renderer(c); if (!g) return;
  const shoot = g.able().find((v) => g.waysOf(v).some((u) => u.as === (more ?? 'shoot'))) ?? g.able()[0];
  if (id === 'hover') g.hover = shoot; if (id === 'drag') { const b = g.boxOf(shoot); g.grab = { c: shoot, x0: b.x, y0: b.y, x: 205, y: 160, on: true }; } if (id === 'man') g.page = { kind: 'man', m: g.M.teams[0].men[2], at: g.t - 1 }; if (id === 'log') g.page = { kind: 'log', at: g.t - 1 }; if (['deck', 'disc', 'big'].includes(id)) { g.openPile(id === 'disc' ? 1 : 0); g.page.at -= 1; if (id === 'big') g.page.big = g.page.cards.find((c) => c.rare); } if (id === 'menu') g.page = { kind: 'menu', at: g.t - 1 };
  if (id === 'corner') { g.modal = { kind: 'penalty', role: 'shoot', side: 0, at: g.clock }; g.ask = { ask: 'corner', side: 0, role: 'shoot', out: null, cards: [] }; }
  if (id === 'kick') g.modal = { kind: 'penalty', side: 0, at: g.clock - 1, kick: { at: 0, dive: 2, saved: false, side: 0 } };
  if (['hover', 'drag'].includes(id)) for (let i = 0; i < 20; i++) g.update(1 / 30); r.clear('#070b18'); g.draw(r);
});
Promise.all([loadArt(), ...[500, 700].map((w) => document.fonts?.load(`${w} 12px "Barlow Condensed"`))]).catch(() => {}).then(go);
