// DEMO, "generals" version: canvas, input, sound and the frame loop for the run (run_main.js), and what its screens share.
import { Renderer } from '../../../src/ui/renderer.js';
import { Input } from '../../../src/ui/input.js';
import { setHomeKit } from '../../../src/ui/kits.js';
import { fx } from '../../../src/ui/fx.js';
import { tickMotion } from '../../../src/ui/motion.js';
import { budget } from '../../../src/ui/manga.js';
import { quality, setGraphics } from '../../../src/ui/quality.js';
import { clearTips } from '../../../src/ui/tips.js';
import { upright } from '../../../src/ui/device.js';
import { shortName } from '../../../src/data/nations.js';
import { PLAYERS } from '../../../src/data/players.js';
import { makeRoster } from '../../../src/engine/roster.js';
import { audio } from '../../../src/audio.js';
import { GENERALS, TWINS } from './cards.js';

const NAMES = makeRoster(17), KNOWN = new Map(); // commons and rares get a name of their own
export function general(skill, side) {
  const key = `${skill}${side}`;
  if (!KNOWN.has(key)) { const g = GENERALS.find((q) => q.skill === skill), id = side ? TWINS[skill] : g.who, t = PLAYERS.find((q) => q.id === id), p = { ...t, ...NAMES[id] }; KNOWN.set(key, { ...g, p, name: p.name, short: shortName(p), side }); }
  return KNOWN.get(key);
}
// a player's own card shows his face
export const faces = (deck, side) => deck.map((c) => (c.sig ? { ...c, man: general(c.sig, side) } : c));

export const g = { r: null, input: null, screen: null };
export function start(first) {
  setGraphics('auto');
  const canvas = document.getElementById('game'), r = g.r = new Renderer(canvas), input = g.input = new Input(canvas);
  setHomeKit(1); g.screen = first;
  audio.init({}); audio.setMusic('menu');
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
}

// A screen made of places to tap: spots() = [{ id, x, y, w, h, act, off }]. Keys and the gamepad go to the nearest one in a direction.
export function tapScreen(o) {
  return Object.assign({
    focus: null,
    update(q, dt) { this.t = (this.t ?? 0) + dt; },
    press(s) { if (s.off) audio.play('error'); else { audio.play('ok'); s.act(); } },
    event(q, ev) {
      const L = this.spots();
      if (ev.type === 'click') { const s = L.findLast((b) => ev.x >= b.x && ev.x < b.x + b.w && ev.y >= b.y && ev.y < b.y + b.h); if (s) { this.focus = s.id; this.press(s); } return; }
      if (ev.type !== 'key' || ev.repeat) return;
      const at = L.find((s) => s.id === this.focus) ?? L.find((s) => s.main) ?? L[0], D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[ev.action];
      if (ev.action === 'cancel') { L.find((s) => s.back)?.act(); return; }
      if (ev.action === 'ok') { if (at) this.press(at); return; }
      if (!D || !at) return;
      const cx = (s) => s.x + s.w / 2, cy = (s) => s.y + s.h / 2;
      let best = null, far = 1e9;
      for (const s of L) { const dx = cx(s) - cx(at), dy = cy(s) - cy(at), a = dx * D[0] + dy * D[1], b = Math.abs(dx * D[1]) + Math.abs(dy * D[0]); if (s !== at && a > 4 && a + b * 2.2 < far) { far = a + b * 2.2; best = s; } }
      this.focus = (best ?? at).id; audio.play('move');
    },
  }, o);
}
