// The building blocks of every screen: the night behind it, panels, plates, buttons, chips, tabs, bars and headings. All of them
// share one shape, a box with two slanted corners, and take their colours from theme.js.
import { W, H, FONT } from './renderer.js';
import { C, UI, CUT, INK, WHITE, LINE, FAINT, SLAB, OPP, accent, onColor, brightness, dimmed, mixed } from './theme.js';
import { feel, heldOn, moved, reduced } from './motion.js';
import { layer } from './layers.js';

// ---- shapes ----

// Square top left and bottom right; the other two corners are cut on the diagonal.
export function cutPath(ctx, x, y, w, h, q = CUT.m) {
  const k = Math.min(q, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w - k, y); ctx.lineTo(x + w, y + k); ctx.lineTo(x + w, y + h); ctx.lineTo(x + k, y + h); ctx.lineTo(x, y + h - k);
  ctx.closePath();
}

export function shade(ctx, y, h, [a, b]) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, a); g.addColorStop(1, b);
  return g;
}

// A surface. `tone` = a pair of UI, `edge` = its rim, `top` = a coloured band along the top, `shadow` = how far it stands off.
export function panel(r, x, y, w, h, { tone = UI.panel, edge = UI.edge, cut = CUT.m, top = null, shadow = 2, line = 0.8, shine = true } = {}) {
  const { ctx } = r;
  if (shadow) { cutPath(ctx, x, y + shadow, w, h, cut); ctx.fillStyle = UI.shadow; ctx.fill(); }
  cutPath(ctx, x, y, w, h, cut);
  ctx.fillStyle = typeof tone === 'string' ? tone : shade(ctx, y, h, tone);
  ctx.fill();
  if (top) { ctx.save(); ctx.clip(); r.rect(x, y, w, 2.5, top); ctx.restore(); }
  else if (shine) r.rect(x + 1, y + 0.8, w - Math.min(cut, w / 2) - 1, 0.6, UI.shine);
  if (edge) { cutPath(ctx, x + line / 2, y + line / 2, w - line, h - line, cut); ctx.strokeStyle = edge; ctx.lineWidth = line; ctx.stroke(); }
}

// The rim of what is chosen: gold, with a soft glow outside.
export function chosen(r, x, y, w, h, { cut = CUT.m, color = C.gold, line = 1.4 } = {}) {
  const { ctx } = r, a = ctx.globalAlpha;
  ctx.strokeStyle = color;
  for (const [grow, alpha, lw] of [[2, 0.18, 3.4], [0, 1, line]]) {
    cutPath(ctx, x - grow / 2, y - grow / 2, w + grow, h + grow, cut);
    ctx.globalAlpha = a * alpha; ctx.lineWidth = lw; ctx.stroke();
  }
  ctx.globalAlpha = a;
}

// ---- things to press ----

const KEYS = {
  primary: { face: UI.gold, lip: UI.goldLip, ink: UI.goldInk, edge: UI.goldEdge },
  secondary: { face: UI.key, lip: UI.keyLip, ink: WHITE, edge: UI.edgeHi },
  danger: { face: UI.red, lip: UI.redLip, ink: WHITE, edge: '#ffc0b6' },
  off: { face: UI.off, lip: null, ink: FAINT, edge: UI.edge },
};
const LIP = 2.4; // the side of the key you see until it is pushed in

// A key: a face standing on its lip. `primary` = the one main action of a screen, `danger` = something you cannot take back.
// `sub`: a quiet word at the right (a price, a key), then the label moves to the left.
export function button(r, box, label, { focus = false, primary = false, danger = false, disabled = false, on = false, sub = '', icon = null, size = 9, name = null } = {}) {
  const { ctx } = r, { x, y, w, h } = box, k = disabled ? KEYS.off : danger ? KEYS.danger : primary ? KEYS.primary : KEYS.secondary;
  const f = feel(name ?? `key ${x} ${y}`, { hot: focus && !disabled, held: !disabled && heldOn(box, focus) });
  const lip = k.lip ? LIP : 0, sunk = lip * Math.max(0, Math.min(1, f.down)), fh = h - lip, q = Math.min(CUT.m, h * 0.28);
  moved(ctx, box, { up: f.up, down: 0 }, () => {
    cutPath(ctx, x, y + lip + 1.6 - sunk * 0.6, w, fh, q); ctx.fillStyle = UI.shadow; ctx.fill();
    if (lip) { cutPath(ctx, x, y + lip, w, fh, q); ctx.fillStyle = k.lip; ctx.fill(); }
    ctx.save();
    ctx.translate(0, sunk);
    cutPath(ctx, x, y, w, fh, q);
    ctx.fillStyle = shade(ctx, y, fh, k.face); ctx.fill();
    if (!disabled) {
      if (focus && !primary) { ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill(); }
      r.rect(x + 1.2, y + 1, w - q - 2, 0.8, 'rgba(255,255,255,0.45)');
      ctx.save(); ctx.clip(); r.rect(x, y + fh * 0.52, w, fh, 'rgba(0,0,0,0.07)'); ctx.restore(); // the lower half catches less light
    }
    cutPath(ctx, x + 0.4, y + 0.4, w - 0.8, fh - 0.8, q); ctx.strokeStyle = k.edge; ctx.lineWidth = 0.7; ctx.stroke();
    const ty = y + fh / 2 - size * 0.56, ix = icon ? fh + 1 : 0, c = k.ink;
    if (icon) icon(r, x + 5, y + 2.2, fh - 4.4);
    r.text(label, sub ? x + 8 + ix : x + (w + ix) / 2, ty, { c, bold: true, size, align: sub ? 'left' : 'center', max: w - (sub ? 34 : 10) - ix });
    if (sub) r.text(sub, x + w - 7, ty + 0.5, { c: disabled ? C.red : primary ? c : C.gold, bold: true, align: 'right', size: size - 0.6 });
    ctx.restore();
    if (focus || on) chosen(r, x - 0.6, y - 0.6 + sunk, w + 1.2, h + 1.2 - sunk, { cut: q, color: primary && !disabled ? WHITE : C.gold, line: 1.1 });
  });
}

// A card you can choose: the surface moves, `inside(y)` draws what is on it. Returns nothing.
// `lit` = chosen, `off` = not available, `rim` = colour of its edge, `lift` = how far it rises.
export function plate(r, b, { lit = false, off = false, rim = null, top = null, cut = CUT.m, name = null, lift = 2.6, tone = null, press = true } = {}, inside = () => {}) {
  const f = feel(name ?? `plate ${b.x} ${b.y}`, { hot: lit, held: press && lit && heldOn(b, lit) });
  moved(r.ctx, b, f, () => {
    panel(r, b.x, b.y, b.w, b.h, { tone: tone ?? (off ? UI.off : lit ? UI.sel : UI.raised), edge: rim ?? (off ? LINE : UI.edge), top, cut, shadow: off ? 0 : 2.2 + f.up * 2 });
    inside();
    if (lit) chosen(r, b.x, b.y, b.w, b.h, { cut });
  }, { lift, grow: 0.022 });
}

// One of a row of pages. `badge` = something new on it.
export function tab(r, b, label, { on = false, badge = false, icon = null, color = C.gold } = {}) {
  const f = feel(`tab ${b.x} ${b.y}`, { hot: on, held: heldOn(b) });
  moved(r.ctx, b, f, () => {
    panel(r, b.x, b.y, b.w, b.h, { tone: on ? UI.gold : UI.raised, edge: on ? UI.goldEdge : UI.edge, cut: CUT.s, shadow: 1.6 });
    if (icon) icon(r, b.x + (label ? 4 : (b.w - (b.h - 5)) / 2), b.y + 2.5, b.h - 5);
    if (label) r.text(label, b.x + b.w / 2 + (icon ? b.h / 2 - 1 : 0), b.y + b.h / 2 - 4.7, { c: on ? UI.goldInk : C.text, bold: true, size: 8.4, align: 'center', max: b.w - 6 - (icon ? b.h : 0) });
    if (badge) { r.circle(b.x + b.w - 4, b.y + 3.5, 2.6, INK); r.circle(b.x + b.w - 4, b.y + 3.5, 1.9, color === C.gold ? C.green : color); }
  }, { lift: 0.8, sink: 1.2, grow: 0 });
}

// ---- small parts ----

// A solid tag; dark or white text, whichever reads better. Returns its width.
export function chip(r, text, x, y, { color = UI.edge, w = null, h = 10, size = 7.4, align = 'left', c = null } = {}) {
  const bw = w ?? String(text).length * size * 0.52 + 9, X = align === 'right' ? x - bw : align === 'center' ? x - bw / 2 : x;
  cutPath(r.ctx, X, y, bw, h, 2.4);
  r.ctx.fillStyle = color; r.ctx.fill();
  r.text(text, X + bw / 2, y + h / 2 - size * 0.57, { c: c ?? onColor(color), size, bold: true, align: 'center', max: bw - 3 });
  return bw;
}

// How full something is, in a well.
export function gauge(r, x, y, w, h, frac, color = C.gold) {
  const k = Math.max(0, Math.min(1, frac)), { ctx } = r;
  r.rect(x - 0.6, y - 0.6, w + 1.2, h + 1.2, '#050914');
  r.rect(x, y, w, h, SLAB);
  if (k > 0) { ctx.fillStyle = shade(ctx, y, h, [mixed(color, '#ffffff', 0.35), color]); ctx.fillRect(x, y, w * k, h); }
}

// A title inside a screen: a gold marker, the words, and at the right a quiet note over a rule that fades out.
export function heading(r, text, x, y, w, { note = '', color = C.gold, size = 10 } = {}) {
  const { ctx } = r;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x + 3, y); ctx.lineTo(x + 6, y); ctx.lineTo(x + 3, y + size); ctx.lineTo(x, y + size); ctx.fill();
  const tw = r.text(text, x + 10, y - 0.8, { size, bold: true, measure: true, max: w - 12 });
  const nw = note ? r.text(note, x + w, y + 1, { c: C.dim, size: 7.5, align: 'right' }) : 0, x0 = x + 14 + tw, x1 = x + w - nw - (note ? 5 : 0);
  if (x1 - x0 < 8) return;
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(120,140,190,0.12)');
  ctx.fillStyle = g; ctx.globalAlpha *= 0.55; ctx.fillRect(x0, y + size / 2, x1 - x0, 0.8); ctx.globalAlpha /= 0.55;
}

// Big slanted letters with a dark edge: results, events, the name of the game. `fill` = a colour or a pair for a gradient.
export function display(r, text, x, y, size, { fill = UI.gold, align = 'left', max = 460, edge = '#050914', slant = -0.16, k = 1 } = {}) {
  const { ctx } = r, s = String(text);
  ctx.save();
  ctx.font = `700 ${size}px ${FONT}`;
  const w = ctx.measureText(s).width, fit = Math.min(1, max / Math.max(1, w));
  ctx.translate(x, y + size * 0.82);
  ctx.transform(k * fit, 0, slant * k * fit, k * fit, 0, 0);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1.6, size * 0.12); ctx.strokeText(s, 0, size * 0.04); }
  if (Array.isArray(fill)) { const g = ctx.createLinearGradient(0, -size * 0.72, 0, 0); g.addColorStop(0, fill[0]); g.addColorStop(0.5, mixed(fill[0], fill[1], 0.35)); g.addColorStop(0.52, fill[1]); g.addColorStop(1, mixed(fill[0], fill[1], 0.6)); ctx.fillStyle = g; } else ctx.fillStyle = fill;
  ctx.fillText(s, 0, 0);
  ctx.restore();
  return w * fit;
}

// ---- the night ----

function paintNight(ctx, tint) {
  ctx.fillStyle = shade(ctx, 0, H, UI.night);
  ctx.fillRect(0, 0, W, H);
  const glow = (x, y, rad, c, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, c); g.addColorStop(1, 'rgba(10,16,34,0)'); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; };
  glow(240, H + 40, 250, tint, 0.34); // light coming off the pitch
  // two banks of lamps with their beams
  for (const [x, d] of [[34, 1], [446, -1]]) {
    ctx.globalAlpha = 0.05; ctx.fillStyle = '#cfe0ff';
    for (const [a, b] of [[40, 190], [90, 300]]) { ctx.beginPath(); ctx.moveTo(x, -8); ctx.lineTo(x + d * a, H); ctx.lineTo(x + d * b, H); ctx.closePath(); ctx.fill(); }
    ctx.globalAlpha = 1;
    glow(x, -6, 90, '#9fc0ff', 0.28);
  }
  // the lines of a pitch in perspective, very faint
  ctx.strokeStyle = 'rgba(190,215,255,0.06)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(240, H - 14, 120, 34, 0, 0, Math.PI * 2); ctx.moveTo(-20, H - 14); ctx.lineTo(W + 20, H - 14);
  ctx.moveTo(96, H - 76); ctx.lineTo(384, H - 76); ctx.moveTo(96, H - 76); ctx.lineTo(-60, H + 60); ctx.moveTo(384, H - 76); ctx.lineTo(W + 60, H + 60); ctx.stroke();
}

// The background of every menu. `tint` = the light from below (green: the pitch, purple: the Black Market...).
export function night(r, tint = '#1f8a58') {
  r.rect(0, 0, W, H, UI.night[1]);
  layer(r, 'night', tint, 0, 0, W, H, (ctx) => paintNight(ctx, tint));
}

// Every menu screen starts with this: the night, a slanted title on a strip, a quiet line under it.
export function header(r, title, sub = '', { tint } = {}) {
  night(r, tint);
  const { ctx } = r;
  ctx.fillStyle = 'rgba(5,9,20,0.45)'; ctx.fillRect(0, 0, W, 26);
  r.rect(0, 26, W, 0.8, LINE);
  ctx.fillStyle = shade(ctx, 5, 16, UI.gold);
  ctx.beginPath(); ctx.moveTo(9, 5); ctx.lineTo(13, 5); ctx.lineTo(9.6, 21); ctx.lineTo(5.6, 21); ctx.fill();
  display(r, title, 17, 4, 19, { fill: ['#ffffff', '#c9d8ff'], max: 300 });
  if (sub) r.text(sub, 12, 30, { c: C.dim, size: 7.8, max: 380 });
}

// The shade behind a window that opens over a screen; `k` 0..1 how far it is open.
export function veil(r, k = 1) { const { ctx } = r, a = ctx.globalAlpha; ctx.globalAlpha = a * k; r.rect(0, 0, W, H, UI.veil); ctx.globalAlpha = a; }
export function popup(r, x, y, w, h, k, inside) {
  const { ctx } = r, s = 0.94 + 0.06 * k;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, k * 1.4);
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(s, s); ctx.translate(-x - w / 2, -y - h / 2);
  panel(r, x, y, w, h, { cut: CUT.l, top: C.gold, shadow: 5, edge: UI.edgeHi });
  inside();
  ctx.restore();
}

// Slow rays from one point: behind a trophy, a legendary, a victory.
export function rays(r, cx, cy, t, color, { n = 12, len = 420, alpha = 0.1 } = {}) {
  const { ctx } = r, a0 = reduced() ? 0 : t * 0.12;
  ctx.save();
  ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2, w = Math.PI / n / 2; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - w) * len, cy + Math.sin(a - w) * len); ctx.lineTo(cx + Math.cos(a + w) * len, cy + Math.sin(a + w) * len); }
  ctx.fill(); ctx.restore();
}

// The colours of a side: you wear your kit, they are blue.
export const sideColor = (home) => (home ? accent() : OPP);
// a gradient dark enough for white words, whatever the kit
export const sideTone = (home) => { const c = sideColor(home), k = brightness(c) > 0.42 ? 0.66 : brightness(c) > 0.2 ? 0.84 : 1; return [dimmed(c, k), dimmed(c, k * 0.62)]; };
