// Canvas renderer. All drawing uses logical units; the backing store follows the real size of the
// canvas on screen (CSS size x devicePixelRatio), so text and shapes are drawn at native resolution.
// The stage is always 480x270 (x 0..480, y 0..270). A screen longer than 16:9 shows more to the left and right of it: `view`.
import { keyText } from './keys.js';
import { quality } from './quality.js';

export const W = 480;
export const H = 270;
const LONGEST = 648; // units: a screen longer than 2.4 : 1 keeps a margin
// What the canvas shows, in units. x0..x1: from edge to edge, for backgrounds, bands and sheets. l..r: the part that no camera hole
// and no button of touch_bar.js covers, for words and keys that belong to an edge. On a 16:9 screen both are 0..480.
export const view = { x0: 0, x1: W, w: W, l: 0, r: W };
// `w` units are visible, `left` / `right` of them are covered. The stage stands in the middle of what is free.
export function setView(w = W, left = 0, right = 0) {
  const free = Math.max(0, w - left - right - W) / 2, x0 = w - W < 0.5 ? 0 : -Math.min(w - W, left + free);
  Object.assign(view, { x0, x1: x0 + w, w, l: x0 + left, r: x0 + w - right });
  if (view.l > 0) view.l = 0; // no room for it: the stage goes first
  if (view.r < W) view.r = W;
}
// how much of the canvas is covered (CSS pixels): custom properties of style.css
const covered = (canvas) => {
  const s = globalThis.getComputedStyle?.(canvas), num = (k) => parseFloat(s?.getPropertyValue(k)) || 0;
  return [num('--safe-l'), num('--safe-r') + num('--bar')];
};
export const FONT = '"Barlow Condensed", "Roboto Condensed", "Arial Narrow", "Liberation Sans Narrow", "Helvetica Neue", "Segoe UI", Arial, sans-serif';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.fit();
    for (const t of ['resize', 'orientationchange']) window.addEventListener(t, () => this.fit());
    if (window.ResizeObserver) new ResizeObserver(() => this.fit()).observe(canvas);
  }

  // match the backing store to the displayed size
  fit(cssW = this.canvas.clientWidth || 960, cssH = this.canvas.clientHeight || (cssW * H) / W) {
    const css = cssH / H; // CSS pixels per unit
    let wide = Math.min(LONGEST, cssW / css);
    if (wide < W + 1) wide = W;
    // `base` = the pixels of the 480 units of the stage. A longer picture costs a weak device as many pixels in all as a 16:9 one.
    const base = Math.round(Math.min(quality().cap * Math.sqrt(W / wide), Math.max(960, css * W * (window.devicePixelRatio || 1))));
    const [left, right] = covered(this.canvas), id = [base, wide, left / css, right / css].map((v) => v.toFixed(2)).join();
    if (this.id === id) return;
    this.id = id;
    this.fresh = true; // the canvas is empty now: draw, whatever a screen says about standing still
    setView(wide, left / css, right / css);
    this.scale = base / W;
    this.canvas.stage = base; // (`base` marks a picture that is kept: on this canvas it would switch every stamp off)
    this.canvas.width = Math.round(wide * this.scale);
    this.canvas.height = Math.round(H * this.scale);
    this.ctx.setTransform(this.scale, 0, 0, this.scale, Math.round(-view.x0 * this.scale), 0);
    this.ctx.textBaseline = 'top';
    this.ctx.imageSmoothingEnabled = false;
  }

  // After an error in the middle of a picture: every save() and clip() it has left open is gone, or all later pictures would end up in that corner.
  reset() { this.id = null; this.fit(); }

  // The same pen on another canvas: for pictures that are painted once and kept.
  on(ctx) { ctx.textBaseline = 'top'; return Object.assign(Object.create(this), { ctx }); }

  clear(c = '#f8f7f2') {
    this.ctx.fillStyle = c;
    this.ctx.fillRect(view.x0 - 1, 0, view.w + 2, H);
  }

  // Moves the edges of a box onto whole device pixels: pixel art stays seamless and lines stay sharp.
  snap(x, y, w, h) {
    const t = this.ctx.getTransform();
    if (t.b || t.c) return [x, y, w, h];
    const X0 = Math.round(x * t.a + t.e), Y0 = Math.round(y * t.d + t.f);
    let X1 = Math.round((x + w) * t.a + t.e), Y1 = Math.round((y + h) * t.d + t.f);
    if (w && X1 === X0) X1 += Math.sign(t.a * w);
    if (h && Y1 === Y0) Y1 += Math.sign(t.d * h);
    return [(X0 - t.e) / t.a, (Y0 - t.f) / t.d, (X1 - X0) / t.a, (Y1 - Y0) / t.d];
  }

  rect(x, y, w, h, c) {
    this.ctx.fillStyle = c;
    this.ctx.fillRect(...this.snap(x, y, w, h));
  }

  // From edge to edge of the screen, whatever its length: y, height, colour; `out` = how far beyond (a picture that shakes).
  band(y, h, c, out = 0) { this.rect(view.x0 - out, y, view.w + 2 * out, h, c); }

  outline(x, y, w, h, c, t = 1) {
    this.rect(x, y, w, t, c);
    this.rect(x, y + h - t, w, t, c);
    this.rect(x, y, t, h, c);
    this.rect(x + w - t, y, t, h, c);
  }

  // Draws one line of text and returns its width.
  text(s, x, y, { c = '#292929', size = 8, align = 'left', bold = false, max, measure = false } = {}) {
    const ctx = this.ctx;
    const str = keyText(String(s));
    // Letters are drawn about 25% taller than `size`; a condensed face keeps the width of the layout
    // (0.6 x size per character), and longer strings are squeezed to that budget.
    const px = size >= 14 ? size * 1.1 : Math.max(6, size) * 1.24;
    ctx.font = `${bold ? 700 : 500} ${px}px ${FONT}`;
    ctx.textAlign = align;
    ctx.fillStyle = c;
    const room = Math.min(max ?? Infinity, str.length * Math.max(6, size) * 0.62 + 4);
    ctx.fillText(str, x, y - (px - size) * 0.45, room);
    return align === 'right' || measure ? Math.min(room, ctx.measureText(str).width) : 0;
  }

  bar(x, y, w, h, frac, c = '#2f9a61', bg = '#e8e7e3') {
    this.rect(x, y, w, h, bg);
    this.rect(x, y, Math.max(0, Math.min(1, frac)) * w, h, c);
  }

  circle(x, y, rad, c, fill = true) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = c; ctx.fill(); } else { ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.stroke(); }
  }

  wrap(s, maxChars) {
    const out = [];
    for (const para of keyText(String(s)).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        if ((line + ' ' + word).trim().length > maxChars) {
          out.push(line);
          line = word;
        } else {
          line = (line + ' ' + word).trim();
        }
      }
      out.push(line);
    }
    return out;
  }
}
