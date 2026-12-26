// Vertical menu list with keyboard + mouse support (and menu sounds).
import { audio } from '../audio.js';
import { C, D, INK, PAPER, SLAB, FAINT, WHITE, accent, inkOf, sent, ease } from './theme.js';

// Touch: the first tap chooses and shows, a second one on the same thing confirms, also when it was chosen already.
// `owner` remembers what was tapped last. A click of the mouse confirms at once.
export function confirms(owner, id, ev) {
  if (!ev.touch) return true;
  const again = owner.armed === id;
  owner.armed = again ? null : id;
  return again;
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
    if (ev.type === 'drag') { // a finger pulls the list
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

  draw(r, { active = true } = {}) {
    this.items.slice(this.top, this.top + this.rows).forEach((it, k) => {
      const y = this.y + k * this.rowH, sel = this.top + k === this.idx && active && !it.header;
      if (sel) { r.rect(this.x, y, this.w, this.rowH, INK); r.rect(this.x, y, 3, this.rowH, accent()); }
      const col = it.header ? C.dim : it.disabled ? FAINT : sel ? WHITE : it.color ? inkOf(it.color) : C.text;
      const ty = y + (this.rowH - this.size * 1.24) / 2 + 0.8;
      if (it.icon) { r.ctx.save(); if (it.disabled) r.ctx.globalAlpha = 0.4; it.icon(r, this.x + 16, y + this.rowH / 2 - 0.5); r.ctx.restore(); }
      const tx = this.x + 9 + (it.icon ? 17 : 0);
      r.text(sent(it.text), tx, ty, { c: col, size: it.header ? 7 : this.size, bold: !it.header && (sel || this.size >= 10), max: this.w - (tx - this.x) - (it.right ? (it.rightW ?? 48) : 6) });
      if (it.right) r.text(sent(it.right), this.x + this.w - 7, ty, { c: it.disabled ? FAINT : sel ? (it.rightColor ? it.rightColor : D.dim) : it.rightColor ? inkOf(it.rightColor) : C.dim, size: this.size, align: 'right', max: (it.rightW ?? 48) + 20 });
    });
    if (this.items.length > this.rows) { // how far down the list you are
      const h = this.rows * this.rowH, k = this.rows / this.items.length;
      r.rect(this.x + this.w + 3, this.y, 2, h, SLAB);
      r.rect(this.x + this.w + 3, this.y + (h * this.top) / this.items.length, 2, h * k, INK);
    }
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
      const b = this.box(i), sel = i === this.idx, off = (1 - ease((age - i * 0.025) / 0.2)) * 34;
      const y = b.y + off - (sel ? this.lift : 0), h = b.h + (sel ? this.lift : 0);
      r.rect(b.x, y, b.w, h, sel ? INK : it.disabled ? PAPER : WHITE);
      if (sel) r.rect(b.x, y, b.w, 3, accent());
      inside(it, { ...b, y, h }, sel, ease((age - 0.05) / 0.3));
    });
  }
}
