// Card mode: whole cards, seats and faces painted once and then only copied. A card is about 30 paths, words and clips, and there are up to 40 of them
// on a screen: drawn anew in every picture they cost more than the whole match scene of the main game.
import { stampIfTime, spare } from '../manga.js';

// Sizes at which cards lie still somewhere; each has a picture of its own, pixel by pixel. On its way a card changes its size in every frame:
// then the picture of the hand is scaled, or every flight would paint a new one per frame.
const HAND = { w: 44, h: 58 }, WIDTHS = [15, 17, 20, 29, 31, 34, 38, 40, 44, 48, 49, 50, 54, 58];
export const sizeOf = (b) => (WIDTHS.some((w) => Math.abs(w - b.w) < 0.01) ? b : HAND);

let letters = false; // what was painted before the font had come is painted again
const font = () => (letters ||= globalThis.document?.fonts?.check?.('700 12px "Barlow Condensed"') ?? true);

// `paint(r, box)` draws into any box of this shape and may reach `edge` units beyond it; `key` names everything it depends on but for the size.
// While there is no time left for new pictures in this frame (`budget`, manga.js) it is simply drawn: nothing ever looks different. `size` = the box of the
// picture, when that is not `b` itself.
export function keep(r, key, b, edge, paint, size = b) {
  const { ctx } = r, pad = r.scale ? Math.ceil(edge * r.scale) / r.scale : edge; // whole pixels: two pictures of one card lie exactly over each other
  if (!r.on || ctx.canvas.base || !globalThis.document?.createElement) { paint(r, b); return; }
  const t = ctx.getTransform(), W = size.w + pad * 2, H = size.h + pad * 2;
  ctx.save();
  if (size !== b) { ctx.translate(b.x, b.y); ctx.scale(b.w / size.w, b.h / size.h); ctx.translate(-pad, -pad); } else if (!t.b && !t.c && Math.abs(t.a - r.scale) < 1e-3) ctx.translate((Math.round((b.x - pad) * t.a + t.e) - t.e) / t.a, (Math.round((b.y - pad) * t.d + t.f) - t.f) / t.d); // on whole pixels, so that it stays sharp
  else ctx.translate(b.x - pad, b.y - pad);
  const done = stampIfTime(ctx, `kept ${key} ${W.toFixed(1)} ${H.toFixed(1)} ${font()}`, 0, 0, W, H, 1, (c) => paint(r.on(c), { x: pad, y: pad, w: size.w, h: size.h }));
  ctx.restore();
  if (!done) paint(r, b);
}

// Pictures that will be needed soon, painted unseen a few at a time: `list` = functions that draw them; what is done is taken off.
export function ahead({ ctx }, list) {
  if (!list.length || !spare()) return;
  ctx.save(); ctx.globalAlpha = 0;
  while (list.length && spare()) list.pop()();
  ctx.restore();
}
