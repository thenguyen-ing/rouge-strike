// Canvas renderer. All drawing uses logical units (480x270); the backing store follows the real size of the
// canvas on screen (CSS size x devicePixelRatio), so text and shapes are drawn at native resolution.
import { keyText } from './keys.js';
import { quality } from './quality.js';

export const W = 480;
export const H = 270;
export const FONT = '"Barlow Condensed", "Roboto Condensed", "Arial Narrow", "Liberation Sans Narrow", "Helvetica Neue", "Segoe UI", Arial, sans-serif';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.fit();
    window.addEventListener('resize', () => this.fit());
    if (window.ResizeObserver) new ResizeObserver(() => this.fit()).observe(canvas);
  }

  // match the backing store to the displayed size
  fit(cssW = this.canvas.clientWidth) {
    const w = Math.min(quality().cap, Math.max(960, Math.round((cssW || 960) * (window.devicePixelRatio || 1))));
    if (this.scale && this.canvas.width === w) return;
    this.fresh = true; // the canvas is empty now: draw, whatever a screen says about standing still
    this.canvas.width = w;
    this.canvas.height = Math.round((w * H) / W);
    this.scale = w / W;
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    this.ctx.textBaseline = 'top';
    this.ctx.imageSmoothingEnabled = false;
  }

  // The same pen on another canvas: for pictures that are painted once and kept.
  on(ctx) { ctx.textBaseline = 'top'; return Object.assign(Object.create(this), { ctx }); }

  clear(c = '#f8f7f2') {
    this.ctx.fillStyle = c;
    this.ctx.fillRect(0, 0, W, H);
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
