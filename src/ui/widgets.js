// Vertical menu list with keyboard + mouse support (and menu sounds).
import { audio } from '../audio.js';
import { C, UI, COAL, LINE, FAINT, inkOf, sent } from './theme.js';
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

// Whether an event lies in a box. A finger is thicker than a pointer: for it the box reaches a little further, mostly up and down.
export function inside(ev, b) {
  const v = ev.touch ? 4 : 0, h = ev.touch ? 1.2 : 0;
  return ev.x >= b.x - h && ev.x < b.x + b.w + h && ev.y >= b.y - v && ev.y < b.y + b.h + v;
}

// How far down you are: `at` and `part` as shares of the whole.
export function scrollbar(r, x, y, h, at, part) {
  r.rect(x, y, 2.6, h, UI.deep);
  r.rect(x, y + h * at, 2.6, Math.max(8, h * part), COAL);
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

  // Every row is a key of its own; the chosen one is red, leans further and steps out to the right.
  draw(r, { active = true } = {}) {
    this.items.slice(this.top, this.top + this.rows).forEach((it, k) => {
      const y = this.y + k * this.rowH;
      if (it.header) heading(r, sent(it.text), this.x, y + this.rowH / 2 - 4, this.w, { size: 8 });
      else this.row(r, it, { x: this.x, y: y + 0.4, w: this.w, h: this.rowH - 1.6 }, this.top + k === this.idx && active, k);
    });
    if (this.items.length > this.rows) scrollbar(r, this.x + this.w + 4, this.y, this.rows * this.rowH, this.top / this.items.length, this.rows / this.items.length);
  }

  row(r, it, b, sel, k, size = this.size, small = size) {
      const { ctx } = r, q = Math.min(7, b.h * 0.42), f = feel(`row ${this.x} ${this.y} ${k}`, { hot: sel, held: sel && !it.disabled && heldOn(b, sel) });
      ctx.save();
      ctx.translate(4 * f.up, Math.max(0, f.down) * 0.9);
      panel(r, b.x, b.y, b.w, b.h, { tone: it.disabled ? UI.off : sel ? UI.main : UI.raised, edge: sel && !it.disabled ? UI.main : it.disabled ? LINE : COAL, cut: q, shadow: it.disabled ? 0 : sel ? 2 : 1.2, line: 0.7, drop: sel ? COAL : UI.shadow });
      if (sel && it.disabled) chosen(r, b.x, b.y, b.w, b.h, { cut: q, line: 0.9, color: FAINT });
      const dark = sel && !it.disabled, col = it.disabled ? FAINT : dark ? UI.onMain : it.color ? inkOf(it.color) : C.text;
      const ty = b.y + (b.h - size * 1.24) / 2 + 1;
      if (it.icon) { ctx.save(); if (it.disabled) ctx.globalAlpha = 0.4; it.icon(r, b.x + 16, b.y + b.h / 2 - 0.2); ctx.restore(); }
      const tx = b.x + 9 + (it.icon ? 17 : 0);
      r.text(sent(it.text), tx, ty, { c: col, size, bold: true, max: b.w - (tx - b.x) - (it.right ? (it.rightW ?? 48) : 8) });
      if (it.right) r.text(sent(it.right), b.x + b.w - 8, ty, { c: it.disabled ? FAINT : dark ? UI.onMain : it.rightColor ? inkOf(it.rightColor) : C.dim, bold: dark || !!it.rightColor, size: small, align: 'right', max: it.rightW ? it.rightW + 20 : b.w * 0.55 });
      ctx.restore();
  }
}

// Keys of any size in rows: `rows` = lists of items, each with its `box`. The arrows go along a row, and up or down to the nearest key
// above or below; the last row leads back to the top. A key that lies on another one comes in a later row. The screen draws them.
export class Board extends List {
  constructor({ rows, silent = false }) {
    super({ items: rows.flat(), rows: 99, silent });
    this.lines = rows.filter((l) => l.length);
  }

  hit(x, y) { return this.items.findLastIndex(({ box: b }) => x >= b.x - 1 && x < b.x + b.w + 2 && y >= b.y - 1 && y < b.y + b.h + 2); }

  handle(ev) {
    if (ev.type === 'wheel' || ev.type === 'drag') return null; // nothing to scroll
    const d = { left: -1, right: 1, up: -1, down: 1 }[ev.action];
    if (ev.type !== 'key' || !d) return super.handle(ev);
    const cur = this.cur, n = this.lines.length, row = this.lines.findIndex((l) => l.includes(cur)), line = this.lines[row];
    let to = line[(line.indexOf(cur) + d + line.length) % line.length];
    if (ev.action === 'up' || ev.action === 'down') {
      const { x, w } = cur.box, far = ({ box: b }) => Math.abs(b.x + b.w / 2 - x - w / 2);
      for (let k = 1; k <= n; k++) { // a row with nothing above or below this key is passed over
        const near = this.lines[(row + d * k + n * k) % n].filter(({ box: b }) => b.x < x + w && b.x + b.w > x);
        if (near.length) { to = near.reduce((a, b) => (far(b) < far(a) ? b : a)); break; }
      }
    }
    this.armed = null;
    this.move(this.items.indexOf(to) - this.idx);
    return null;
  }
}

// A row of cards: the choices of a face-off, an event or a reward. Same interface as List; left / right (and
// up / down) move. Cards slide in, the chosen one stands taller and turns to charcoal: use D for what stands on it.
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
      plate(r, { x: b.x, y, w: b.w, h: h + open }, { lit: sel, off: !!it.disabled, name: `cards ${this.x} ${this.y} ${i}`, lift: 0, tone: sel && !it.disabled ? UI.sel : null }, () => inside(it, { ...b, y, h }, sel, enter(age - 0.05, 0.3)));
    });
  }
}
