// Vertical menu list with keyboard + mouse support (and menu sounds).
import { audio } from '../audio.js';
import { C, UI, SLAB, FAINT, CUT, inkOf, sent } from './theme.js';
import { panel, plate, chosen, heading } from './chrome.js';
import { feel, heldOn, enter, spring } from './motion.js';

// Touch: the first tap chooses and shows, a second one on the same thing confirms, also when it was chosen already.
// `owner` remembers what was tapped last. A click of the mouse confirms at once.
export function confirms(owner, id, ev) {
  if (!ev.touch) return true;
  const again = owner.armed === id;
  owner.armed = again ? null : id;
  return again;
}

// How far down you are: `at` and `part` as shares of the whole.
export function scrollbar(r, x, y, h, at, part) {
  r.rect(x, y, 2.4, h, SLAB);
  r.rect(x, y + h * at, 2.4, Math.max(8, h * part), UI.edgeHi);
}

export class List {
  constructor({ x, y, w, rows = 8, rowH = 11, items = [], size = 8, silent = false }) {
    Object.assign(this, { x, y, w, rows, rowH, size, items, idx: 0, top: 0, silent });
  }

  setItems(items) {
    this.items = items;
    if (this.idx >= items.length) this.idx = Math.max(0, items.length - 1);
    this.scroll();
  }

  get cur() {
    return this.items[this.idx];
  }

  scroll() {
    if (this.idx < this.top) this.top = this.idx;
    if (this.idx >= this.top + this.rows) this.top = this.idx - this.rows + 1;
  }

  move(d) {
    const n = this.items.length;
    if (!n) return;
    this.idx = (this.idx + d + n) % n;
    this.scroll();
    if (!this.silent) audio.play('move');
  }

  hit(x, y) {
    if (x < this.x || x > this.x + this.w || y < this.y || y >= this.y + this.rows * this.rowH) return -1;
    const i = this.top + Math.floor((y - this.y) / this.rowH);
    return i < this.items.length ? i : -1;
  }

  // returns { ok: index } | { cancel: true } | null. Screens play 'ok'/'error' themselves
  // (they know if the item is enabled); 'cancel' is played here.
  handle(ev) {
    if (ev.type === 'wheel') this.top = Math.max(0, Math.min(this.items.length - this.rows, this.top + Math.sign(ev.dy)));
    else if (ev.type === 'drag') { // a finger pulls the list
      if (ev.first) this.pull = ev.x0 >= this.x && ev.x0 <= this.x + this.w && ev.y0 >= this.y && ev.y0 < this.y + this.rows * this.rowH ? this.top : null;
      if (this.pull != null) this.top = Math.max(0, Math.min(this.items.length - this.rows, this.pull + Math.round((ev.y0 - ev.y) / this.rowH)));
    } else if (ev.type === 'key') {
      this.armed = null;
      if (ev.action === 'up') this.move(-1);
      else if (ev.action === 'down') this.move(1);
      else if (ev.action === 'ok') return this.items.length ? { ok: this.idx } : null;
      else if (ev.action === 'cancel') { if (!this.silent) audio.play('cancel'); return { cancel: true }; }
    } else if (ev.type === 'move' || ev.type === 'click') {
      const i = this.hit(ev.x, ev.y);
      if (i >= 0) {
        if (i !== this.idx && !this.silent) audio.play('move');
        this.idx = i;
        if (ev.type === 'click') return confirms(this, i, ev) ? { ok: i } : null;
      }
    }
    return null;
  }

  // Every row is a key of its own; the chosen one is gold and steps out to the right.
  draw(r, { active = true } = {}) {
    const { ctx } = r, q = Math.min(CUT.s, this.rowH * 0.25);
    this.items.slice(this.top, this.top + this.rows).forEach((it, k) => {
      const y = this.y + k * this.rowH, sel = this.top + k === this.idx && active && !it.header;
      if (it.header) { heading(r, sent(it.text), this.x, y + this.rowH / 2 - 4, this.w, { size: 8 }); return; }
      const b = { x: this.x, y: y + 0.4, w: this.w, h: this.rowH - 1.6 }, f = feel(`row ${this.x} ${this.y} ${k}`, { hot: sel, held: sel && !it.disabled && heldOn(b, sel) });
      ctx.save();
      ctx.translate(2 * f.up, Math.max(0, f.down) * 0.9);
      panel(r, b.x, b.y, b.w, b.h, { tone: it.disabled ? UI.off : sel ? UI.gold : UI.raised, edge: sel && !it.disabled ? UI.goldEdge : it.disabled ? SLAB : UI.edge, cut: q, shadow: it.disabled ? 0 : 1.2, line: 0.6 });
      if (sel && it.disabled) chosen(r, b.x, b.y, b.w, b.h, { cut: q, line: 0.9, color: FAINT });
      const dark = sel && !it.disabled, col = it.disabled ? FAINT : dark ? UI.goldInk : it.color ? inkOf(it.color) : C.text;
      const ty = y + (this.rowH - this.size * 1.24) / 2 + 0.6;
      if (it.icon) { ctx.save(); if (it.disabled) ctx.globalAlpha = 0.4; it.icon(r, this.x + 16, y + this.rowH / 2 - 0.5); ctx.restore(); }
      const tx = this.x + 9 + (it.icon ? 17 : 0);
      r.text(sent(it.text), tx, ty, { c: col, size: this.size, bold: true, max: this.w - (tx - this.x) - (it.right ? (it.rightW ?? 48) : 6) });
      if (it.right) r.text(sent(it.right), this.x + this.w - 7, ty, { c: it.disabled ? FAINT : dark ? '#6b4508' : it.rightColor ? inkOf(it.rightColor) : C.dim, bold: dark || !!it.rightColor, size: this.size, align: 'right', max: (it.rightW ?? 48) + 20 });
      ctx.restore();
    });
    if (this.items.length > this.rows) scrollbar(r, this.x + this.w + 4, this.y, this.rows * this.rowH, this.top / this.items.length, this.rows / this.items.length);
  }
}

// A row of cards: the choices of a face-off, an event or a reward. Same interface as List; left / right (and
// up / down) move. Cards slide in, the chosen one stands taller and turns to ink.
export class Cards {
  constructor({ x, y, w, h, gap = 3, maxW = 999, items = [], lift = 5, silent = false }) {
    Object.assign(this, { x, y, h, gap, items, lift, silent, idx: 0, t0: performance.now() });
    this.cw = Math.min(maxW, (w - gap * (items.length - 1)) / Math.max(1, items.length));
  }

  get cur() { return this.items[this.idx]; }

  box(i) { return { x: this.x + i * (this.cw + this.gap), y: this.y, w: this.cw, h: this.h }; }

  move(d) {
    if (!this.items.length) return;
    this.idx = (this.idx + d + this.items.length) % this.items.length;
    if (!this.silent) audio.play('move');
  }

  handle(ev) {
    if (ev.type === 'key') {
      this.armed = null;
      if (!ev.repeat) this.fresh = true;
      else if (!this.fresh) return null; // still running with the arrow held when the cards came up
      if (ev.action === 'left' || ev.action === 'up') this.move(-1);
      else if (ev.action === 'right' || ev.action === 'down') this.move(1);
      else if (ev.action === 'ok') return this.items.length ? { ok: this.idx } : null;
      else if (ev.action === 'cancel') { if (!this.silent) audio.play('cancel'); return { cancel: true }; }
    } else if (ev.type === 'move' || ev.type === 'click') {
      const i = this.items.findIndex((_, k) => { const b = this.box(k); return ev.x >= b.x && ev.x < b.x + b.w && ev.y >= b.y - this.lift && ev.y < b.y + b.h; });
      if (i < 0) return null;
      if (i !== this.idx) this.move(i - this.idx);
      if (ev.type === 'click') return confirms(this, i, ev) ? { ok: i } : null;
    }
    return null;
  }

  // paints every card and calls inside(item, box, selected) for its content
  draw(r, inside) {
    const age = (performance.now() - this.t0) / 1000;
    this.items.forEach((it, i) => {
      const b = this.box(i), sel = i === this.idx, off = (1 - enter(age - i * 0.025, 0.2)) * 34, lift = spring(`card ${this.x} ${this.y} ${i}`, sel ? this.lift : 0);
      const y = b.y + off - lift, h = b.h + lift, open = b.y + b.h >= 268 ? 8 : 0; // cards at the bottom edge go on below it
      plate(r, { x: b.x, y, w: b.w, h: h + open }, { lit: sel, off: !!it.disabled, name: `cards ${this.x} ${this.y} ${i}`, lift: 0 }, () => inside(it, { ...b, y, h }, sel, enter(age - 0.05, 0.3)));
    });
  }
}
