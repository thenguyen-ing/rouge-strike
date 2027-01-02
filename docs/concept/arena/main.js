// Arena demo: shop and match in the proposed look, one after the other. Built into ../arena-demo.html by build.mjs; nothing of it is part of the game.
import { Renderer } from '../../../src/ui/renderer.js';
import { audio } from '../../../src/audio.js';
import * as R from '../../../src/engine/cardmode/run.js';
import { YOU } from '../../../src/data/cardmode.js';
import { Game } from './game.js';
import { Shop } from './shop.js';
import { bind } from './input.js';
import { loadArt } from './art.js';

const canvas = document.getElementById('game'), r = new Renderer(canvas), seed = () => Math.floor(Math.random() * 1e9);
const run = R.newRun(YOU.skills, YOU.formation, seed()); run.coins = 14; // enough to try everything once
let screen = null;
function shop(say, good) { screen = new Shop(run, match); if (say) screen.say(say, good); audio.setMusic('shop'); }
function match(home) { screen = new Game(seed(), { home, onQuit: () => shop(), onEnd: (won) => { const n = won ? R.PAY.match : 2; run.coins += n; R.newStock(Object.assign(run, { coins: run.coins + R.COST.stock })); shop(`${won ? 'Won' : 'Lost'}: +${n} coins`, won); } }); }
shop(); window.__arena = () => screen;
bind(canvas, () => screen); canvas.addEventListener('pointerdown', () => { const first = !audio.ctx; audio.unlock(); if (first) audio.setMusic(screen instanceof Shop ? 'shop' : 'boss'); });
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try { screen.update(dt); r.clear('#070b18'); screen.draw(r); } catch (e) { console.error(e); window.__error = e; r.id = null; r.fit(); }
  requestAnimationFrame(frame);
}
Promise.all([loadArt(), ...[500, 700].map((w) => document.fonts?.load(`${w} 12px "Barlow Condensed"`))]).catch(() => {}).then(() => requestAnimationFrame(frame));
