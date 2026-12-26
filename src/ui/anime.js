// Drawing kit of the players, anime (cel) style. A limb is ONE continuous shape from hip to ankle / shoulder to wrist; sleeves,
// shorts and socks are slices of the same profile, so joints cannot come apart. Outer contour heavy, inner thin.
export const INK = '#1b1526';
// Outside a browser (tests) paths are empty: the data that holds them can still be read.
export const Path = globalThis.Path2D ?? class { moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} closePath() {} addPath() {} };
const P = (d) => new Path(d);

// centre line through 3 joints, softened at the middle joint
function spine(j, n = 40) {
  const [a, b, c] = j, out = [], r = 0.22;
  const mix = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
  const s = mix(b, a, r), e = mix(b, c, r);
  for (let i = 0; i <= n; i++) {
    const t = i / n; let p;
    if (t < 0.5 - r / 2) p = mix(a, s, t / (0.5 - r / 2));
    else if (t > 0.5 + r / 2) p = mix(e, c, (t - 0.5 - r / 2) / (0.5 - r / 2));
    else { const u = (t - 0.5 + r / 2) / r; p = mix(mix(s, b, u), mix(b, e, u), u); }
    out.push(p);
  }
  return out;
}
const lerpProf = (prof, t) => {
  let i = 0; while (i < prof.length - 2 && t > prof[i + 1][0]) i++;
  const [t0, l0, r0] = prof[i], [t1, l1, r1] = prof[i + 1]; let u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))); u = u * u * (3 - 2 * u);
  return [l0 + (l1 - l0) * u, r0 + (r1 - r0) * u];
};
// slice [from,to] of a limb; prof = [t, half width left, half width right] ; grow = cloth thickness [start,end]
export function limb(j, prof, from = 0, to = 1, grow = [0, 0], cap = 0) {
  const s = spine(j), L = [], R = [], N = 36;
  for (let i = 0; i <= N; i++) {
    const t = from + ((to - from) * i) / N, f = t * (s.length - 1), k = Math.min(s.length - 2, Math.floor(f)), u = f - k;
    const x = s[k][0] + (s[k + 1][0] - s[k][0]) * u, y = s[k][1] + (s[k + 1][1] - s[k][1]) * u;
    const q0 = s[Math.max(0, k - 2)], q1 = s[Math.min(s.length - 1, k + 3)], d = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]);
    const nx = (q1[1] - q0[1]) / d, ny = -(q1[0] - q0[0]) / d, g = grow[0] + ((grow[1] - grow[0]) * i) / N, [l, r] = lerpProf(prof, t);
    L.push([x - nx * (l + g), y - ny * (l + g)]); R.push([x + nx * (r + g), y + ny * (r + g)]);
  }
  const p = new Path2D(); p.moveTo(...L[0]); L.forEach((q) => p.lineTo(...q));
  const a = L.at(-1), b = R.at(-1), e = s[Math.round(to * (s.length - 1))], z = s[Math.max(0, Math.round(to * (s.length - 1)) - 3)], d = Math.hypot(e[0] - z[0], e[1] - z[1]) || 1;
  p.quadraticCurveTo((a[0] + b[0]) / 2 + ((e[0] - z[0]) / d) * cap, (a[1] + b[1]) / 2 + ((e[1] - z[1]) / d) * cap, ...b);
  R.reverse().forEach((q) => p.lineTo(...q)); p.closePath();
  return p;
}
// tapered ink stroke through a quadratic
export function ink(ctx, a, c, b, w, color = INK) {
  const L = [], R = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16, v = 1 - u, x = v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], y = v * v * a[1] + 2 * v * u * c[1] + u * u * b[1];
    const dx = v * (c[0] - a[0]) + u * (b[0] - c[0]), dy = v * (c[1] - a[1]) + u * (b[1] - c[1]), d = Math.hypot(dx, dy) || 1, q = (w / 2) * Math.sin(Math.PI * (0.08 + 0.92 * u)) ** 0.8;
    L.push([x - (dy / d) * q, y + (dx / d) * q]); R.unshift([x + (dy / d) * q, y - (dx / d) * q]);
  }
  ctx.beginPath(); [...L, ...R].forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.fillStyle = color; ctx.fill();
}
// hair clumps: points alternate valley, tip, valley, tip...; one side of a lock bulges, the other is hollow
export function spikes(pts, out = 0.16, inn = -0.1) {
  const p = new Path2D(); p.moveTo(...pts[0]);
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], k = i % 2 ? inn : out; p.quadraticCurveTo((a[0] + b[0]) / 2 + (b[1] - a[1]) * k, (a[1] + b[1]) / 2 - (b[0] - a[0]) * k, ...b); });
  p.closePath(); return p;
}
export const moved = (path, x, y, s = 1, rot = 0, flip = 1) => { const m = new DOMMatrix().translate(x, y).rotate(rot).scale(s * flip, s), p = new Path2D(); p.addPath(path, m); return p; };

export class Fig {
  constructor(outer = 3.4, inner = 2.1) { this.items = []; this.outer = outer; this.inner = inner; }
  // one material: all `paths` melt into one outline
  part(paths, fill, shades = [], shadeColor = null, o = {}) { this.items.push({ paths: [].concat(paths), fill, shades, shadeColor, ...o }); return this; }
  draw(fn) { this.items.push({ fn }); return this; }
  render(ctx) {
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = INK;
    for (const it of this.items) if (it.paths && !it.noOuter) { ctx.lineWidth = this.outer * 2; for (const p of it.paths) ctx.stroke(p); }
    for (const it of this.items) {
      if (it.fn) { ctx.save(); it.fn(ctx); ctx.restore(); continue; }
      ctx.lineWidth = this.inner * 2; if (!it.noInk) for (const p of it.paths) ctx.stroke(p);
      ctx.fillStyle = it.fill; for (const p of it.paths) ctx.fill(p);
      if (it.shades.length) {
        for (const p of it.paths) { // one by one: melted paths may wind in opposite directions
          ctx.save(); ctx.clip(p);
          for (const s of it.shades) { if (typeof s === 'function') { ctx.save(); s(ctx); ctx.restore(); } else { ctx.fillStyle = it.shadeColor; ctx.fill(s); } }
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }
}

// ---- shared pieces ----
export const HAND = P('M -9,-6 C -11,2 -16,8 -15,18 C -15,25 -13,31 -8,33 C -2,36 7,36 12,32 C 16,28 17,20 15,12 C 13,5 10,1 9,-6 Z');
const THUMB = P('M 8,2 C 14,6 18,12 16,19 C 14,24 7,26 1,24 C -2,22 -1,18 3,17 C 6,16 7,14 6,10 Z');
const SHOE = P('M -13,-10 C -15,6 -19,20 -16,31 C -12,39 26,41 40,36 C 47,31 41,18 28,9 C 19,3 14,-2 13,-10 Z');
export function fist(f, x, y, s, rot, flip, skin, shade) { // finger lines + thumb, over an arm part that contains HAND
  f.draw((c) => {
    c.translate(x, y); c.rotate((rot * Math.PI) / 180); c.scale(s * flip, s);
    c.save(); c.clip(HAND); c.fillStyle = shade; c.fill(P('M -20,22 C -8,27 4,27 20,22 L 20,44 L -20,44 Z')); c.scale(flip, 1); c.fill(P('M -20,-8 L -4,-8 C -6,6 -9,16 -9,36 L -20,40 Z')); c.restore();
    for (const [a, b] of [[-8, -7], [-1.5, -1], [5, 5]]) ink(c, [a, 23], [a + 0.6, 28], [b, 34.4], 2 / s ** 0.5);
    c.lineWidth = 3.2 / s ** 0.5; c.strokeStyle = INK; c.stroke(THUMB); c.fillStyle = skin; c.fill(THUMB);
  });
}
export const disc = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, 7); return p; };
export const handPath = (x, y, s, rot, flip) => moved(HAND, x, y, s, rot, flip);
// An eye; +x is the outer corner. h = openness
export function eye(c, x, y, s, flip, { iris, irisDark, h = 1, lid = 1, look = 0, tilt = 0, r = 1 }) {
  c.save(); c.translate(x, y); c.scale(s * flip, s); c.rotate(tilt);
  const w = P(`M -13,3 C -11,${-8 * h} 0,${-13 * h} 10,${-10 * h} C 14,${-7 * h} 15,-3 14,1 C 13,${8 * h} 8,${12 * h} 0,${12 * h} C -7,${12 * h} -12,${9 * h} -13,3 Z`);
  c.fillStyle = '#fff'; c.fill(w); c.save(); c.clip(w);
  c.fillStyle = '#c9c6da'; c.fillRect(-20, -20, 40, 20 - 5.5 * h);
  const ix = look * flip, E = (rx, ry, dx = 0, dy = 0) => { c.beginPath(); c.ellipse(ix + dx, 1 + dy, rx * r, ry * r, 0, 0, 7); };
  E(8.2, 11.4); c.fillStyle = INK; c.fill(); E(6.7, 9.8); c.fillStyle = iris; c.fill();
  c.save(); c.clip(); c.fillStyle = irisDark; c.fillRect(-20, -20, 40, 20.5); c.restore();
  E(3.3, 5); c.fillStyle = INK; c.fill();
  c.beginPath(); c.ellipse(ix - 3 * flip, -4.2 * h, 2.7, 3.3, 0, 0, 7); c.fillStyle = '#fff'; c.fill();
  c.beginPath(); c.ellipse(ix + 3 * flip, 5.4 * h, 1.4, 1.7, 0, 0, 7); c.fill();
  c.restore();
  c.fillStyle = INK; const k = lid;
  c.fill(P(`M -15.5,5 C -13,${-9 * h - k} 0,${-15 * h - 2 * k} 12,${-12 * h - k} L 20,${-13 * h} C 17.5,${-7 * h} 17,-3 15.5,3 C 14,${-4 * h} 9,${-8.4 * h} 2,${-8.8 * h} C -5,${-9 * h} -11,${-4 * h} -15.5,5 Z`));
  ink(c, [-6, 12.4 * h], [4, 14.6 * h], [13, 7.4 * h], 2);
  c.restore();
}
export { P };
