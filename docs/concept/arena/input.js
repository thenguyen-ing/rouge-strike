// Arena demo: mouse, finger and keys. A card is played by pulling it onto the pitch; a tap only reads (user's decision). The ball can be pulled to a teammate.
import { audio } from '../../../src/audio.js';
import { nextMen } from '../../../src/engine/cardmode/rules.js';
import { view } from './look.js';

const inside = (p, b) => p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h;
export const LINE_Y = 190; // above it a card is on the pitch
export const input = {
  cardAt(p) { const up = this.up(), L = this.M.teams[0].hand.filter((c) => c !== up); if (up) L.push(up); return L.findLast((c) => { const b = this.boxOf(c); return b && inside(p, b); }) ?? null; },
  manAt(p) { let best = null, far = 24; for (const m of this.scene.men.keys()) { const q = this.scene.spot(m), d = Math.hypot(p.x - q.x, (p.y - (q.y - 18)) * 0.72); if (d < far) { far = d; best = m; } } return best; },
  buttonAt(p) { return this.buttons().findLast((b) => inside(p, b)) ?? null; },
  down(p) {
    this.point = p; this.grab = null; if (this.intro !== null || this.win !== null || this.page || this.held || this.buttonAt(p) || this.spots()) return;
    const c = this.cardAt(p), G = { x0: p.x, y0: p.y, x: p.x, y: p.y, on: false };
    if (c) this.grab = { ...G, c }; else if (this.mine?.ask === 'play' && this.more() && this.manAt(p) === this.M.car) this.grab = { ...G, ball: true };
  },
  drag(p) {
    this.point = p; const G = this.grab;
    if (!G) { const c = p.touch || this.intro !== null || this.spots() || this.page ? null : this.cardAt(p); if (c !== this.hover) { this.hover = c; if (c) audio.play('move'); } return; }
    G.x = p.x; G.y = p.y;
    if (!G.on && Math.hypot(p.x - G.x0, p.y - G.y0) > 5 && (G.ball || this.able().includes(G.c))) { G.on = true; this.hover = this.sel = null; }
  },
  up_(p) {
    const G = this.grab; this.grab = null; this.point = p;
    if (!G?.on) { this.tap(p); return; }
    if (G.ball) { const m = this.manAt(p); if (this.mine && nextMen(this.M).includes(m)) { this.reply(null, this.wants = m); return; } audio.play('cancel'); return; }
    if (p.y < LINE_Y) this.give(G.c, p); else audio.play('cancel');
  },
  // card `c` is the answer
  give(c, p) {
    const q = this.mine; if (!q || !this.able().includes(c)) { audio.play('error'); return; }
    if (q.uses) { const L = this.waysOf(c); this.reply(L[p ? this.wayAt(L, p) : 0]); return; }
    if (q.ask === 'discard' || q.ask === 'show') { if (!this.many.includes(c)) this.toggle(c); if (this.many.length === q.n) this.reply(this.many); return; }
    this.reply(c);
  },
  wayAt(L, p) { return Math.max(0, Math.min(L.length - 1, Math.floor(((p.x - 90) / 300) * L.length))); },
  toggle(c) { const q = this.mine, i = this.many.indexOf(c); if (i >= 0) this.many.splice(i, 1); else if (this.many.length < q.n) this.many.push(c); audio.play('move'); },
  tap(p) {
    if (this.intro !== null) { if (this.intro > 0.3) this.start(); return; }
    if (this.win !== null) { if (this.t - this.t0 > 0.8 && this.onEnd) { this.onEnd(this.win === 0); return; } if (this.t - this.t0 > 0.8) { this.begin(Math.floor(Math.random() * 1e9)); this.take(this.G.next()); audio.setMusic('boss'); } return; }
    if (this.page) { this.tapPage(p); return; }
    const b = this.buttonAt(p); if (b) { if (b.off) audio.play('error'); else b.act(); return; }
    if (this.held) { this.goOn(); return; }
    const S = this.spots(); if (S) { const s = S.find((v) => inside(p, v)); if (s && !s.off) s.act(); return; }
    const q = this.mine, c = this.cardAt(p), m = this.manAt(p);
    if (c) { if (q && ['discard', 'show'].includes(q.ask) && this.able().includes(c)) this.toggle(c); else if (p.touch) { this.sel = this.sel === c ? null : c; audio.play('move'); } return; }
    if (q && ['next', 'target'].includes(q.ask) && q.men.includes(m)) { this.reply(m); return; }
    if (this.sel) { this.sel = null; return; }
    if (!q) { this.rush = true; return; }
    if (m && p.y < LINE_Y) { this.page = { kind: 'man', m, at: this.t }; audio.play('ok'); }
  },
  key(k) {
    const go = ['Enter', ' ', 'x'].includes(k);
    if (this.intro !== null || this.win !== null || this.page || (this.held && go)) { if (go || k === 'Escape') this.tap({ x: -999, y: 0 }); return; }
    const q = this.mine, S = this.spots(), men = q && ['next', 'target'].includes(q.ask) ? q.men : null, hand = this.M.teams[0].hand, L = S ?? men ?? hand;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { if (!L.length) return; const d = k === 'ArrowLeft' ? -1 : 1; this.focus = this.focus < 0 ? (d > 0 ? 0 : L.length - 1) : (this.focus + d + L.length) % L.length; if (L === hand) { this.hover = null; this.sel = hand[this.focus]; } audio.play('move'); return; }
    if (k === 'ArrowUp' || k === 'Enter' || k === 'x') { const v = L[this.focus]; if (!v) return; if (S) { if (!v.off) v.act(); } else if (men) this.reply(v); else this.give(v); return; }
    if (k === ' ') { const b = this.buttons().find((v) => v.main && !v.off); if (b) b.act(); else this.rush = true; }
    if (k === 'Escape') this.sel = null;
  },
};
// Fingers, mouse and keys go to the screen that is open
export function bind(canvas, screen) {
  const at = (e) => { const b = canvas.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * view.w + view.x0, y: ((e.clientY - b.top) / b.height) * 270, touch: e.pointerType === 'touch' }; };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture?.(e.pointerId); screen().down(at(e)); });
  canvas.addEventListener('pointermove', (e) => screen().drag(at(e))); canvas.addEventListener('pointerup', (e) => screen().up_(at(e)));
  canvas.addEventListener('pointercancel', () => { screen().grab = null; }); canvas.addEventListener('pointerleave', () => { screen().hover = null; });
  addEventListener('keydown', (e) => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', ' ', 'Enter', 'x', 'Escape'].includes(e.key)) { e.preventDefault(); screen().key(e.key); } });
}
