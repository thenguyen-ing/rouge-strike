// Big still pictures of the match scene (turf, stands, rows of fans), painted once and then only copied.
// One bitmap per name: another ground, kit or window size replaces it. Small stamps live in manga.js.
import { W } from './renderer.js';
import { baseW } from './manga.js';

const MAX_SCALE = 4; // the turf at 4x is about 2.6 million pixels, sharp enough under moving players
const kept = new Map(); // name -> { id, img, s }

export const noise = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
// `k` of colour b in colour a (#rrggbb)
export const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return `#${A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
export const shade = (c, k) => mix(c, k < 0 ? '#000000' : '#ffffff', Math.abs(k));

// The bitmap `name` for a w x h box, painted by `draw(ctx)` with the box's corner at x, y. Null without a DOM.
export function bitmap(r, name, id, x, y, w, h, draw) {
  if (!globalThis.document?.createElement) return null;
  const s = Math.min(MAX_SCALE, Math.max(1, baseW(r.ctx) / W)), full = `${s}|${x}|${w}|${id}`;
  let e = kept.get(name);
  if (e?.id !== full) {
    const img = e?.img ?? document.createElement('canvas');
    img.base = baseW(r.ctx); img.width = Math.ceil(w * s); img.height = Math.ceil(h * s); // this also wipes it
    const c = img.getContext('2d');
    c.setTransform(s, 0, 0, s, -x * s, -y * s);
    draw(c);
    kept.set(name, e = { id: full, img, s });
  }
  return e;
}

// Paints the whole bitmap where it belongs. False without a DOM.
export function layer(r, name, id, x, y, w, h, draw) {
  const e = bitmap(r, name, id, x, y, w, h, draw);
  if (!e) return false;
  smooth(r.ctx, () => r.ctx.drawImage(e.img, x, y, e.img.width / e.s, e.img.height / e.s));
  return true;
}

export function smooth(ctx, draw) {
  const was = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  draw();
  ctx.imageSmoothingEnabled = was;
}
