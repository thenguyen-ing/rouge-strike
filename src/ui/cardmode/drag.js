// Card mode: a card is played by pulling it out of the hand and dropping it on the table (user's wish: one move, no second tap). Mouse and finger alike;
// a tap only reads a card. Part of the table (table.js). Where a card may be dropped, and what that does, comes from `drops`.
import { COAL, WHITE, UI } from '../theme.js';
import { panel, display } from '../chrome.js';
import { spring, reduced } from '../motion.js';
import { audio } from '../../audio.js';
import { TYPES } from '../../data/cardmode.js';
import { drawCard } from './art.js';
import { HAND } from './flights.js';

const ZONE = { x: 66, y: 20, w: 348, h: 176 }, FAR = 5; // the pitch and the table; how far a press has to move to be a pull
const BIG = 1.22; // the card in your fingers
const nameOf = (u) => (u.as === u.card.type ? TYPES[u.as].name : `As ${TYPES[u.as].name}`);

export const drag = {
  // what card `c` can do for the question at hand: one place, or as many side by side as there are ways to use it
  drops(c) {
    const q = this.mine, one = (label, act) => [{ ...ZONE, label, act }];
    if (!q || !this.can(c)) return [];
    if (q.uses) { const L = q.uses.filter((u) => u.card === c), w = ZONE.w / L.length; return L.map((u, i) => ({ ...ZONE, x: ZONE.x + i * w, w, label: nameOf(u), sign: this.whySign(u), act: () => this.reply(u) })); }
    if (q.ask === 'steal') return one('Steal the ball', () => this.reply(c));
    if (q.ask === 'duel') return one(`Show the ${c.n}`, () => this.reply(c));
    if (q.ask === 'give') return one(q.why === 'swap' ? 'Give this one' : 'Put it down', () => this.reply(c));
    const put = () => { if (!this.many.includes(c)) this.many.push(c); if (this.many.length === q.n) this.reply(this.many); else audio.play('move'); };
    return one(q.ask === 'show' ? 'Show it' : 'Put it down', put);
  },
  // down, move, up
  pull(ev) {
    if (ev.type === 'down') {
      this.grab = null; this.eat = false;
      if (!this.mine || this.pop || this.view || this.held || this.win !== null || this.popCards() || this.corners()) return;
      const L = this.hand(), i = this.cardAt(ev, L);
      if (i >= 0) this.grab = { c: L[i], x0: ev.x, y0: ev.y, x: ev.x, y: ev.y, on: false, touch: !!ev.touch };
      return;
    }
    const G = this.grab; if (!G) return;
    if (ev.type === 'up') {
      this.grab = null; if (!G.on) return;
      this.eat = !ev.touch; // the mouse sends a click after it
      const z = this.zoneOf(G, ev);
      if (z) { this.boxOf.set(G.c, this.heldBox(G)); z.act(); } else audio.play('cancel');
      return;
    }
    G.x = ev.x; G.y = ev.y;
    if (G.on || Math.hypot(ev.x - G.x0, ev.y - G.y0) < FAR) return;
    if (!this.can(G.c)) { this.grab = null; this.eat = !ev.touch; audio.play('error'); this.sub = 'This card does not help now'; return; }
    G.on = true; this.keyed = false; this.sel = null; this.info = null; this.top = null; audio.play('move');
  },
  zoneOf(G, ev = G) { if (ev.x < -500 || ev.y > ZONE.y + ZONE.h) return null; const L = this.drops(G.c); return L.find((z) => ev.x < z.x + z.w) ?? L.at(-1) ?? null; },
  // under the mouse, above a finger
  heldBox(G) { const w = HAND.w * BIG, h = HAND.h * BIG; return { x: G.x - w / 2, y: G.y - h * (G.touch ? 0.95 : 0.5), w, h }; },
  drawZones(r) {
    const G = this.grab; if (!G?.on) return;
    const over = this.zoneOf(G), L = this.drops(G.c), { ctx } = r;
    L.forEach((z, i) => {
      const on = over?.x === z.x, k = spring(`zone ${i}`, on ? 1 : 0, { settle: 0.12 }), b = { x: z.x + 3, y: z.y + 3, w: z.w - 6, h: z.h - 6 };
      ctx.save(); ctx.globalAlpha = 0.1 + 0.26 * k; r.rect(b.x, b.y, b.w, b.h, on ? UI.main : COAL); ctx.restore();
      ctx.save(); ctx.setLineDash([7, 5]); ctx.lineDashOffset = reduced() ? 0 : -this.t * 18; r.outline(b.x, b.y, b.w, b.h, on ? UI.main : WHITE, 1.6 + k); ctx.restore();
      display(r, z.label, z.x + z.w / 2, 164, 17 + 4 * k, { align: 'center', fill: on ? UI.main : WHITE, edge: on ? WHITE : COAL, drop: COAL, max: z.w - 16 }); this.dropNote(r, z);
    });
  },
  drawHeld(r) {
    const G = this.grab; if (!G?.on) return;
    const b = this.heldBox(G), cx = b.x + b.w / 2, cy = b.y + b.h / 2, tilt = spring('held tilt', Math.max(-0.16, Math.min(0.16, (G.x - (G.px ?? G.x)) * 0.05)), { settle: 0.15 }); G.px = G.x;
    r.ctx.save(); r.ctx.translate(cx, cy); r.ctx.rotate(reduced() ? 0 : tilt); r.ctx.translate(-cx, -cy);
    drawCard(r, G.c, b, { on: !!this.zoneOf(G), num: this.mine?.ask === 'duel' }); r.ctx.restore();
  },
  // a word for who does not know it yet, where no button lies
  drawHint(r, free) {
    const q = this.mine; if (!q || !free || this.keyed || this.popCards() || this.corners() || !this.hand().some((c) => this.can(c))) return;
    panel(r, 392, 203, 82, 20, { tone: UI.sun, edge: COAL, cut: 4, shadow: 1, line: 0.7 });
    r.text({ duel: 'Drag a number up', discard: `Drag ${q.n - this.many.length} up`, show: 'Drag up to show' }[q.ask] ?? 'Drag a card up', 433, 208.6, { bold: true, size: 7.8, align: 'center', max: 76 });
  },
};
