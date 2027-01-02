// Card mode: a card is played by pulling it out of the hand and dropping it on the table (user's wish: one move, no second tap). Mouse and finger alike;
// a tap only reads a card. Part of the table (table.js). Where a card may be dropped, and what that does, comes from `drops`.
import { reduced, spring } from '../motion.js';
import { audio } from '../../audio.js';
import { TYPES } from '../../data/cardmode.js';
import { nextMen } from '../../engine/cardmode/rules.js';
import { drawCard, typeBadge, badge } from './art.js';
import { HAND } from './flights.js';
import { LINE_Y } from './table_input.js';
import { N, toneOf, fade, txt, width, plate, view } from './ink.js';

const ZONE = { x: 90, y: 30, w: 300, h: LINE_Y - 30 }, FAR = 5; // the pitch; how far a press has to move to be a pull
const BIG = 1.22; // the card in your fingers
const nameOf = (u) => (u.as === u.card.type ? TYPES[u.as].name : `As ${TYPES[u.as].name}`);

export const drag = {
  // what card `c` can do for the question at hand: one place, or as many side by side as there are ways to use it
  drops(c) {
    const q = this.mine, one = (label, act) => [{ ...ZONE, label, act }];
    if (!q || !this.can(c)) return [];
    if (q.uses) { const L = q.uses.filter((u) => u.card === c), w = ZONE.w / L.length; return L.map((u, i) => ({ ...ZONE, x: ZONE.x + i * w, w, as: u.as, use: u, label: nameOf(u), sign: this.whySign(u), act: () => this.reply(u) })); }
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
      if (!this.mine || this.pop || this.view || this.menu || this.info || this.held || this.peek || this.choices() || this.win !== null || this.popCards() || this.corners()) return;
      const L = this.hand(), i = this.cardAt(ev, L);
      if (i < 0 && this.mine.ask === 'play' && this.more() && ev.y < LINE_Y && this.stage.hit(ev.x, ev.y) === this.M.car) { this.grab = { ball: true, x0: ev.x, y0: ev.y, x: ev.x, y: ev.y, on: false }; return; }
      if (i >= 0) this.grab = { c: L[i], x0: ev.x, y0: ev.y, x: ev.x, y: ev.y, on: false, touch: !!ev.touch };
      return;
    }
    const G = this.grab; if (!G) return;
    if (ev.type === 'up') {
      this.grab = null; if (!G.on) return;
      this.eat = !ev.touch; // the mouse sends a click after it
      if (G.ball) { const m = this.stage.hit(ev.x, ev.y, nextMen(this.M)); if (m) { this.wants = m; this.reply(null); } else audio.play('cancel'); return; }
      const z = this.zoneOf(G, ev);
      if (z) { this.boxOf.set(G.c, this.heldBox(G)); z.act(); } else audio.play('cancel');
      return;
    }
    G.x = ev.x; G.y = ev.y;
    if (G.on || Math.hypot(ev.x - G.x0, ev.y - G.y0) < FAR) return;
    if (G.ball) { G.on = true; this.sel = null; audio.play('move'); return; }
    if (!this.can(G.c)) { this.grab = null; this.eat = !ev.touch; audio.play('error'); this.say = 'Not now'; this.sub = ''; return; }
    G.on = true; this.keyed = false; this.sel = this.hover = null; this.top = null; audio.play('move');
  },
  zoneOf(G, ev = G) { if (ev.x < -500 || ev.y > ZONE.y + ZONE.h) return null; const L = this.drops(G.c); return L.find((z) => ev.x < z.x + z.w) ?? L.at(-1) ?? null; },
  // under the mouse, above a finger
  heldBox(G) { const w = HAND.w * BIG, h = HAND.h * BIG; return { x: G.x - w / 2, y: G.y - h * (G.touch ? 0.95 : 0.5), w, h }; },
drawZones(r) {
    const G = this.grab; if (!G?.on || G.ball) return;
    const over = this.zoneOf(G), L = this.drops(G.c), { ctx } = r, k = spring('on the pitch', over ? 1 : 0, { settle: 0.12 }), g = ctx.createLinearGradient(0, LINE_Y - 26, 0, LINE_Y + 8);
    g.addColorStop(0, fade(N.good, 0)); g.addColorStop(1, fade(N.good, 0.24 + 0.26 * k)); ctx.fillStyle = g; ctx.fillRect(view.x0, LINE_Y - 26, view.w, 34);
    if (L.length > 1) L.forEach((z) => { const on = over?.x === z.x; plate(ctx, z.x + 3, 32, z.w - 6, 26, { fill: on ? [toneOf(z.as)[0], toneOf(z.as)[1]] : [N.plate, N.navy], rim: on ? '#ffffff' : null }); typeBadge(r, z.as, z.x + 20, 45, 9); txt(ctx, TYPES[z.as].name, z.x + 35, 50.5, 14, { italic: 1, line: 3, max: z.w - 46 }); });
    const s = over?.sign ?? (L.length === 1 ? L[0].sign : null); if (!s) return;
    const w = width(ctx, s.short, 12) + 40, x = 240 - w / 2; plate(ctx, x, 62, w, 20, { fill: s.bad ? ['#ff7a5c', '#a3142a'] : ['#35b26c', '#12663a'] }); badge(r, x + 14, 72, 5.4, s.bad ? 'bad' : 'good'); txt(ctx, s.short, x + 25, 76.4, 12, { line: 2.4 });
  },
  drawHeld(r) {
    const G = this.grab; if (!G?.on || G.ball) return;
    const b = this.heldBox(G), cx = b.x + b.w / 2, cy = b.y + b.h / 2, tilt = spring('held tilt', Math.max(-0.16, Math.min(0.16, (G.x - (G.px ?? G.x)) * 0.05)), { settle: 0.15 }); G.px = G.x; this.ents.set(G.c, { ...b, rot: 0 });
    r.ctx.save(); r.ctx.translate(cx, cy); r.ctx.rotate(reduced() ? 0 : tilt); r.ctx.translate(-cx, -cy); drawCard(r, G.c, b, { lit: this.zoneOf(G) ? N.good : null, num: this.mine?.ask === 'duel', t: this.t }); r.ctx.restore();
  },
};
