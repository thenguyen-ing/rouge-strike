// The building blocks of every screen: the page behind it, panels, plates, buttons, chips, tabs, bars and headings. All of them
// share one shape, a slab that leans forward, and take their colours from theme.js. Charcoal rim = it can be pressed, grey rim = it
// tells you something, red = chosen or the main action. Shadows are hard and flat, like a second print that slipped.
import { W, H, FONT, view } from './renderer.js';
import { C, UI, CUT, COAL, WHITE, LINE, FAINT, accent, onColor, brightness, dimmed, mixed } from './theme.js';
import { feel, heldOn, moved, reduced } from './motion.js';
import { layer } from './layers.js';

// ---- shapes ----

// A box that leans forward: its top stands a little further right than its foot. Everything stays inside x..x+w.
export function cutPath(ctx, x, y, w, h, q = CUT.m) {
  const k = Math.min(q * 0.6, w / 5, h * 0.3);
  ctx.beginPath();
  ctx.moveTo(x + k, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - k, y + h); ctx.lineTo(x, y + h);
  ctx.closePath();
}

// A fill from top to bottom; one colour stays one colour.
export function shade(ctx, y, h, tone) {
  if (typeof tone === 'string') return tone;
  const [a, b] = tone;
  if (a === b) return a;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, a); g.addColorStop(1, b);
  return g;
}

// A surface. `tone` = its colour, `edge` = its rim, `top` = a coloured band along the top, `shadow` = how far it stands off,
// `drop` = the colour of that shadow.
export function panel(r, x, y, w, h, { tone = UI.panel, edge = UI.edge, cut = CUT.m, top = null, shadow = 2, line = 0.8, drop = UI.shadow } = {}) {
  const { ctx } = r;
  if (shadow) { cutPath(ctx, x + shadow * 0.7, y + shadow, w, h, cut); ctx.fillStyle = drop; ctx.fill(); }
  cutPath(ctx, x, y, w, h, cut);
  ctx.fillStyle = shade(ctx, y, h, tone);
  ctx.fill();
  if (top) { ctx.save(); ctx.clip(); r.rect(x, y, w, 3, top); ctx.restore(); }
  if (edge) { cutPath(ctx, x + line / 2, y + line / 2, w - line, h - line, cut); ctx.strokeStyle = edge; ctx.lineWidth = line; ctx.stroke(); }
}

// The rim of what is chosen: red, and once more beside it, as if it had been printed twice.
export function chosen(r, x, y, w, h, { cut = CUT.m, color = UI.main, line = 1.6 } = {}) {
  const { ctx } = r, a = ctx.globalAlpha;
  ctx.strokeStyle = color;
  cutPath(ctx, x + 1.7, y + 1.9, w, h, cut); ctx.globalAlpha = a * 0.32; ctx.lineWidth = line; ctx.stroke();
  ctx.globalAlpha = a;
  cutPath(ctx, x, y, w, h, cut); ctx.stroke();
}

// Dots that shrink along the way: `at(k)` = radius for 0..1 down the box. For pictures that are painted once.
export function halftone(ctx, x, y, w, h, color, { step = 5, max = 2, up = false } = {}) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let j = 0; j * step * 0.5 <= h; j++) {
    const k = (j * step * 0.5) / h, rad = max * (up ? 1 - k : k);
    if (rad < 0.25) continue;
    for (let i = 0; i * step <= w; i++) { const X = x + i * step + (j % 2 ? step / 2 : 0), Y = y + j * step * 0.5; ctx.moveTo(X + rad, Y); ctx.arc(X, Y, rad, 0, 7); }
  }
  ctx.fill();
}

// The same dots on a screen that is drawn anew every frame: painted once per `name` and colour, then only copied.
export const dots = (r, name, x, y, w, h, color, opts) => layer(r, `dots ${name}`, `${color} ${w} ${h}`, x, y, w, h, (c) => halftone(c, x, y, w, h, color, opts));

// ---- things to press ----

const KEYS = {
  primary: { face: UI.main, lip: COAL, ink: UI.onMain, edge: UI.main },
  secondary: { face: WHITE, lip: '#c9c6bc', ink: COAL, edge: COAL },
  danger: { face: UI.blush, lip: UI.red, ink: '#8f1424', edge: UI.red },
  off: { face: UI.off, lip: null, ink: FAINT, edge: LINE },
};
const LIP = 2.4; // the hard shadow you see until it is pushed in

// A key: a slab standing off the page. `primary` = the one main action of a screen, `danger` = something you cannot take back.
// `sub`: a quiet word at the right (a price, a key), then the label moves to the left.
export function button(r, box, label, { focus = false, primary = false, danger = false, disabled = false, on = false, sub = '', icon = null, size = 9, name = null } = {}) {
  const { ctx } = r, { x, y, w, h } = box, k = disabled ? KEYS.off : danger ? KEYS.danger : primary ? KEYS.primary : KEYS.secondary;
  const f = feel(name ?? `key ${x} ${y}`, { hot: focus && !disabled, held: !disabled && heldOn(box, focus) });
  const lip = k.lip ? LIP : 0, push = Math.max(0, Math.min(1, f.down)), sunk = lip * push, fh = h - lip, q = Math.min(9, h * 0.42);
  moved(ctx, box, { up: f.up, down: 0 }, () => {
    if (lip) { cutPath(ctx, x + 1.8, y + lip, w, fh, q); ctx.fillStyle = focus && !primary && !danger ? UI.main : k.lip; ctx.fill(); }
    ctx.save();
    ctx.translate(1.4 * push, sunk);
    cutPath(ctx, x, y, w, fh, q);
    ctx.fillStyle = k.face; ctx.fill();
    if (primary && !disabled) { ctx.save(); ctx.clip(); ctx.globalAlpha *= 0.12; ctx.fillStyle = WHITE; ctx.beginPath(); ctx.moveTo(x + w - fh * 1.5, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + fh); ctx.lineTo(x + w - fh * 2, y + fh); ctx.fill(); ctx.restore(); }
    const rim = focus && !disabled && !primary;
    cutPath(ctx, x + 0.5, y + 0.5, w - 1, fh - 1, q); ctx.strokeStyle = rim ? UI.main : focus && primary ? COAL : k.edge; ctx.lineWidth = rim || focus ? 1.5 : 0.9; ctx.stroke();
    const ty = y + fh / 2 - size * 0.56, ix = icon ? fh + 1 : 0, c = k.ink;
    if (icon) icon(r, x + 6, y + 2.2, fh - 4.4);
    r.text(label, sub ? x + 9 + ix : x + (w + ix) / 2, ty, { c, bold: true, size, align: sub ? 'left' : 'center', max: w - (sub ? 34 : 12) - ix });
    if (sub) r.text(sub, x + w - 8, ty + 0.5, { c: disabled ? C.red : primary ? c : C.gold, bold: true, align: 'right', size: size - 0.6 });
    ctx.restore();
    if (on) chosen(r, x - 0.6, y - 0.6 + sunk, w + 1.2, h + 1.2 - sunk, { cut: q, line: 1.1 });
  });
}

// A card you can choose: the surface moves, `inside(y)` draws what is on it. Returns nothing.
// `lit` = chosen, `off` = not available, `rim` = colour of its edge, `lift` = how far it rises.
export function plate(r, b, { lit = false, off = false, rim = null, top = null, cut = CUT.m, name = null, lift = 2.6, tone = null, press = true } = {}, inside = () => {}) {
  const f = feel(name ?? `plate ${b.x} ${b.y}`, { hot: lit, held: press && lit && heldOn(b, lit) });
  moved(r.ctx, b, f, () => {
    panel(r, b.x, b.y, b.w, b.h, { tone: tone ?? (off ? UI.off : lit ? UI.lit : UI.raised), edge: rim ?? (off ? LINE : COAL), top, cut, shadow: off && !lit ? 0 : 2.2 + f.up * 1.6, drop: lit ? UI.main : UI.shadow });
    inside();
    if (lit) { cutPath(r.ctx, b.x + 0.4, b.y + 0.4, b.w - 0.8, b.h - 0.8, cut); r.ctx.strokeStyle = UI.main; r.ctx.lineWidth = 1.6; r.ctx.stroke(); }
  }, { lift, grow: 0.022 });
}

// One of a row of pages. `badge` = something new on it.
export function tab(r, b, label, { on = false, badge = false, icon = null } = {}) {
  const f = feel(`tab ${b.x} ${b.y}`, { hot: on, held: heldOn(b) });
  moved(r.ctx, b, f, () => {
    panel(r, b.x, b.y, b.w, b.h, { tone: on ? UI.main : UI.raised, edge: on ? UI.main : COAL, cut: Math.min(7, b.h * 0.42), shadow: on ? 2 : 1.3, drop: on ? COAL : UI.shadow });
    if (icon) icon(r, b.x + (label ? 5 : (b.w - (b.h - 5)) / 2), b.y + 2.5, b.h - 5);
    if (label) r.text(label, b.x + b.w / 2 + (icon ? b.h / 2 - 1 : 0), b.y + b.h / 2 - 4.7, { c: on ? UI.onMain : C.text, bold: true, size: 8.4, align: 'center', max: b.w - 8 - (icon ? b.h : 0) });
    if (badge) { r.circle(b.x + b.w - 3, b.y + 2.5, 2.9, WHITE); r.circle(b.x + b.w - 3, b.y + 2.5, 2.1, UI.main); }
  }, { lift: 0.8, sink: 1.2, grow: 0 });
}

// ---- small parts ----

// A solid tag; dark or white text, whichever reads better. Returns its width.
export function chip(r, text, x, y, { color = UI.deep, w = null, h = 10, size = 7.4, align = 'left', c = null } = {}) {
  const bw = w ?? String(text).length * size * 0.52 + 9, X = align === 'right' ? x - bw : align === 'center' ? x - bw / 2 : x;
  cutPath(r.ctx, X, y, bw, h, 5);
  r.ctx.fillStyle = color; r.ctx.fill();
  r.text(text, X + bw / 2, y + h / 2 - size * 0.57, { c: c ?? onColor(color), size, bold: true, align: 'center', max: bw - 4 });
  return bw;
}

// How full something is, in a well with a thin charcoal rim, so that a light colour shows too.
export function gauge(r, x, y, w, h, frac, color = UI.main) {
  const k = Math.max(0, Math.min(1, frac));
  r.rect(x - 0.6, y - 0.6, w + 1.2, h + 1.2, '#8d8b84');
  r.rect(x, y, w, h, UI.deep);
  if (k > 0) { r.ctx.fillStyle = color; r.ctx.fillRect(x, y, w * k, h); }
}

// A title inside a screen: a slanted marker, the words, and at the right a quiet note over a rule.
export function heading(r, text, x, y, w, { note = '', color = UI.main, size = 10 } = {}) {
  const { ctx } = r;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x + 3, y); ctx.lineTo(x + 7, y); ctx.lineTo(x + 4, y + size); ctx.lineTo(x, y + size); ctx.fill();
  const tw = r.text(text, x + 10, y - 0.8, { size, bold: true, measure: true, max: w - 12 });
  const nw = note ? r.text(note, x + w, y + 1, { c: C.dim, size: 7.5, align: 'right' }) : 0, x0 = x + 14 + tw, x1 = x + w - nw - (note ? 5 : 0);
  if (x1 - x0 >= 8) r.rect(x0, y + size / 2, x1 - x0, 0.8, LINE);
}

// Big slanted letters: titles, results, events, the name of the game. `fill` = a colour, or a pair for a gradient on a drawing;
// `edge` = a rim around them, `drop` = a hard shadow in that colour.
export function display(r, text, x, y, size, { fill = COAL, align = 'left', max = 460, edge = null, drop = null, slant = -0.16, k = 1 } = {}) {
  const { ctx } = r, s = String(text);
  ctx.save();
  ctx.font = `700 ${size}px ${FONT}`;
  const w = ctx.measureText(s).width, fit = Math.min(1, max / Math.max(1, w)), rim = Math.max(1.6, size * 0.12);
  ctx.translate(x, y + size * 0.82);
  ctx.transform(k * fit, 0, slant * k * fit, k * fit, 0, 0);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  if (drop) { const o = Math.max(1, size * 0.065); ctx.fillStyle = drop; ctx.fillText(s, o, o); if (edge) { ctx.strokeStyle = drop; ctx.lineWidth = rim; ctx.strokeText(s, o, o); } }
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = rim; ctx.strokeText(s, 0, 0); }
  ctx.fillStyle = Array.isArray(fill) ? shade(ctx, -size * 0.72, size * 0.72, fill) : fill;
  ctx.fillText(s, 0, 0);
  ctx.restore();
  return w * fit;
}

// A title on a slab of its own, letters in white. Returns the right end of the slab.
export function banner(r, text, x, y, size, { color = UI.main, max = 300, drop = COAL } = {}) {
  const { ctx } = r, h = size * 1.24;
  ctx.font = `700 ${size}px ${FONT}`;
  const w = Math.min(max, ctx.measureText(String(text)).width), x1 = x + w + size * 0.75, slabAt = (o, c) => {
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - size * 0.6 + o, y + 1.4 + o); ctx.lineTo(x1 + 4 + o, y - 1.4 + o); ctx.lineTo(x1 - 3 + o, y + h + o); ctx.lineTo(x - size * 0.9 + o, y + h + 1 + o); ctx.fill();
  };
  if (drop) slabAt(2, drop);
  slabAt(0, color);
  display(r, text, x + 1, y + size * 0.09, size, { fill: onColor(color), max });
  return x1;
}

// ---- the page ----

const TINT = UI.main;
function paintPage(ctx, tint) {
  const { x0, x1 } = view, soft = mixed(tint, UI.page, 0.8), softer = mixed(tint, UI.page, 0.9);
  ctx.fillStyle = UI.page; ctx.fillRect(x0, 0, view.w, H);
  // speed lines out of the lower left corner
  ctx.fillStyle = '#efede6';
  ctx.beginPath();
  for (let i = 0; i < 16; i++) { const o = x0 - 30, a = -0.04 - i * 0.098, q = 0.008 + ((i * 7) % 5) * 0.004; ctx.moveTo(o + Math.cos(a) * 170, H + 20 + Math.sin(a) * 170); ctx.lineTo(o + Math.cos(a - q) * 860, H + 20 + Math.sin(a - q) * 860); ctx.lineTo(o + Math.cos(a + q) * 860, H + 20 + Math.sin(a + q) * 860); }
  ctx.fill();
  // a sheet of colour across the upper right corner, and one that has slipped behind it
  ctx.fillStyle = softer; ctx.beginPath(); ctx.moveTo(300, 0); ctx.lineTo(x1, 0); ctx.lineTo(x1, 150); ctx.fill();
  ctx.fillStyle = soft; ctx.beginPath(); ctx.moveTo(352, 0); ctx.lineTo(x1, 0); ctx.lineTo(x1, 92); ctx.fill();
  // printed dots
  ctx.save(); ctx.beginPath(); ctx.moveTo(x0, 150); ctx.lineTo(x0 + 150, H); ctx.lineTo(x0, H); ctx.clip(); halftone(ctx, x0, 150, 150, H - 150, soft, { step: 6, max: 2.1 }); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.moveTo(x1 - 80, 0); ctx.lineTo(x1, 0); ctx.lineTo(x1, 62); ctx.clip(); halftone(ctx, x1 - 80, 0, 80, 62, mixed(tint, UI.page, 0.62), { step: 5, max: 1.6, up: true }); ctx.restore();
}

// The background of every menu. `tint` = the colour of the sheets and dots on it (purple: the Black Market...).
export function page(r, tint = TINT) {
  r.band(0, H, UI.page);
  layer(r, 'page', tint, view.x0, 0, view.w, H, (ctx) => paintPage(ctx, tint));
}

// Every menu screen starts with this: the page, its title on a slab, a quiet line under it.
export function header(r, title, sub = '', { tint, color = UI.main, under = null } = {}) { // `under` draws on the bare page
  page(r, tint);
  under?.();
  banner(r, title, 13, 3, 17, { color });
  if (sub) r.text(sub, 12, 31, { c: C.dim, size: 7.8, max: 400 });
}

// The shade behind a window that opens over a screen; `k` 0..1 how far it is open.
export function veil(r, k = 1) { const { ctx } = r, a = ctx.globalAlpha; ctx.globalAlpha = a * k; r.band(0, H, UI.veil); ctx.globalAlpha = a; }
export function popup(r, x, y, w, h, k, inside) {
  const { ctx } = r, s = 0.94 + 0.06 * k;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, k * 1.4);
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(s, s); ctx.translate(-x - w / 2, -y - h / 2);
  panel(r, x, y, w, h, { cut: CUT.l, top: UI.main, shadow: 4, edge: COAL, line: 1.2, drop: UI.main });
  inside();
  ctx.restore();
}

// Slow rays from one point: behind a trophy, a legendary, a victory.
export function rays(r, cx, cy, t, color, { n = 12, len = 420 + view.w - W, alpha = 0.1 } = {}) {
  const { ctx } = r, a0 = reduced() ? 0 : t * 0.12;
  ctx.save();
  ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2, w = Math.PI / n / 2; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - w) * len, cy + Math.sin(a - w) * len); ctx.lineTo(cx + Math.cos(a + w) * len, cy + Math.sin(a + w) * len); }
  ctx.fill(); ctx.restore();
}

// The colours of a side on a plate, dark enough for white words: you wear your kit, they are a muted blue.
const THEIRS = '#416f9f', tones = new Map();
export function sideTone(home) {
  if (!home) return THEIRS;
  const c = accent();
  if (!tones.has(c)) { let v = c; while (brightness(v) > 0.185) v = dimmed(v, 0.97); tones.set(c, v); }
  return tones.get(c);
}
