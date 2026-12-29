// DEMO: a small loop around the new shop screens, with a real run behind them.
import { Renderer } from '../../../src/ui/renderer.js';
import { Input } from '../../../src/ui/input.js';
import { setHomeKit } from '../../../src/ui/kits.js';
import { fx } from '../../../src/ui/fx.js';
import { C, UI } from '../../../src/ui/theme.js';
import { tickMotion, enter } from '../../../src/ui/motion.js';
import { panel } from '../../../src/ui/chrome.js';
import { clearTips, drawTip } from '../../../src/ui/tips.js';
import { audio } from '../../../src/audio.js';
import { squad } from '../../../src/ui/screens_squad.js';
import { newRun, chooseStarter, startStage } from '../../../src/engine/run.js';
import { SCREENS } from './screens.js';
import { opening, won } from './reveal.js';
import { openShop, openPack } from './stock.js';

const canvas = document.getElementById('game'), r = new Renderer(canvas), input = new Input(canvas);
const all = { ...SCREENS, opening, won, squad };
const g = {
  r, input, overlay: null, run: null, m: null, save: { speed: 1, level: 1 }, coinsShown: 0, toasts: [],
  go(name, data) { this.screenName = name; this.screen = all[name]; if (name !== 'opening') fx.fade(0.25); this.screen.enter?.(this, data); },
  route() { this.go('hub'); }, autosave() {}, pause() {}, bumpCoins() {},
  toast(text) { this.toasts = [{ text, t: 2.2, age: 0 }]; },
};
window.__demo = g;
let seed = 20261229;
function start() {
  const run = newRun(seed); chooseStarter(run, 0); startStage(run, 1); run.coins = 400; run.phase = 'map';
  g.run = run; g.coinsShown = run.coins; setHomeKit(run.level); openShop(run); g.go('hub');
}
start();
const on = (id, fn) => document.getElementById(id)?.addEventListener('click', () => { fn(); canvas.focus(); });
on('coins', () => { g.run.coins += 200; });
for (const kind of ['match', 'elite', 'boss']) on(kind, () => g.go('won', { kind }));
on('rare', () => { const it = { kind: 'pack', id: 'star', price: 0 }; g.go('opening', { it, cards: openPack(g.run, it, { show: [1, 2, 3, 4] }), back: 'hub' }); }); // one card of every rarity
on('again', () => { seed += 1; start(); });
for (const w of [500, 700]) document.fonts?.load(`${w} 12px "Barlow Condensed"`);
canvas.focus();
for (const t of ['keydown', 'pointerdown', 'pointerup']) window.addEventListener(t, () => audio.unlock());
let last = performance.now();
function frame(at) {
  const dt = Math.min(0.05, Math.max(0, (at - last) / 1000)); last = at;
  input.poll(at);
  for (const ev of input.drain()) g.screen.event?.(g, ev);
  g.screen.update?.(g, dt); fx.update(dt);
  const d = g.run.coins - g.coinsShown; g.coinsShown += Math.abs(d) < 1 ? d : d * Math.min(1, dt * 10);
  tickMotion(input, at); r.clear(); clearTips();
  fx.begin(r); g.screen.draw(g, r, dt); fx.draw(r); fx.end(r);
  drawTip(r, input.mouse, g.run);
  for (const t of g.toasts) { t.t -= dt; t.age += dt; r.ctx.globalAlpha = Math.max(0, Math.min(1, t.t * 3)) * enter(t.age); panel(r, 142, 30, 196, 18, { tone: UI.panel, edge: C.gold, shadow: 3 }); r.text(t.text, 240, 34.4, { align: 'center', bold: true, size: 8.8, max: 180 }); r.ctx.globalAlpha = 1; }
  g.toasts = g.toasts.filter((t) => t.t > 0);
  fx.drawOverlay(r);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
