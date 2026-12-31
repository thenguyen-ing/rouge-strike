// DEMO of the card mode: the page around the match (docs/concept/card-demo.html).
import { Renderer } from '../../../src/ui/renderer.js';
import { Input } from '../../../src/ui/input.js';
import { setHomeKit } from '../../../src/ui/kits.js';
import { fx } from '../../../src/ui/fx.js';
import { C } from '../../../src/ui/theme.js';
import { tickMotion } from '../../../src/ui/motion.js';
import { budget } from '../../../src/ui/manga.js';
import { quality, setGraphics } from '../../../src/ui/quality.js';
import { clearTips } from '../../../src/ui/tips.js';
import { page, display, button } from '../../../src/ui/chrome.js';
import { upright, coarse, canFull, goFull } from '../../../src/ui/device.js';
import { audio } from '../../../src/audio.js';
import { table } from './screen.js';
import { cardBack, drawCard } from './card_art.js';
import { cast } from './cast.js';

setGraphics('auto');
const canvas = document.getElementById('game'), r = new Renderer(canvas), input = new Input(canvas);
setHomeKit(1);
const START = { x: 176, y: 216, w: 128, h: 26 }, fw = cast(17).home.men[4], show = ['S', 'P', 'T'].map((f) => fw.deck.filter((c) => c.fam === f).sort((a, b) => b.a - a.a)[0]).map((c) => ({ ...c, reads: 0 })), man = { ...fw, guts: 99 };
const title = {
  event(g, ev) { if ((ev.type === 'key' && ev.action === 'ok') || ev.type === 'click') { if (coarse() && canFull()) goFull(); fx.fade(0.3); g.screen = table; table.start(); table.topKey('rules'); } },
  update() {},
  draw(g, q) {
    page(q);
    display(q, 'Card match', 240, 18, 38, { align: 'center' });
    q.text('Two teams of five. Every player has his own deck, every card is a football move.', 240, 66, { align: 'center', size: 9.4, c: C.dim });
    const w = 62, h = 83;
    [-1, 0, 1].forEach((i) => { const { ctx } = q; ctx.save(); ctx.translate(240 + i * 74, 146 + Math.abs(i) * 5); ctx.rotate(i * 0.09); drawCard(q, show[i + 1], man, 'a', { x: -w / 2, y: -h / 2, w, h }); ctx.restore(); });
    for (const s of [-1, 1]) { const { ctx } = q; ctx.save(); ctx.translate(240 + s * 158, 158); ctx.rotate(s * 0.22); cardBack(q, -25, -34, 50, 68, s < 0); ctx.restore(); }
    button(q, START, 'Kick off', { primary: true, focus: true, size: 12 });
    q.text('Demo of one match, not part of the game yet', 240, 250, { align: 'center', size: 7.8, c: C.dim });
  },
};
const g = { r, input, screen: title };
window.__card = { g, table };
audio.init({});
for (const w of [500, 700]) document.fonts?.load(`${w} 12px "Barlow Condensed"`);
canvas.focus();
for (const t of ['keydown', 'pointerdown', 'pointerup']) window.addEventListener(t, () => audio.unlock());
let last = performance.now();
function frame(at) {
  const dt = Math.min(0.05, Math.max(0, (at - last) / 1000)); last = at;
  try {
    input.poll(at);
    const away = upright();
    for (const ev of input.drain()) if (!away) { if (ev.type === 'char' && ev.key === 'm') audio.toggleMute(); else g.screen.event(g, ev); }
    if (!away) g.screen.update(g, dt);
    fx.update(dt); tickMotion(input, at); budget(quality().paint); r.clear(); clearTips();
    fx.begin(r); g.screen.draw(g, r, dt); fx.draw(r); fx.end(r); fx.drawOverlay(r);
  } catch (err) { console.error(err); r.clear('#300'); r.text(`Error: ${err.message}`, 10, 10, { c: '#fff' }); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
