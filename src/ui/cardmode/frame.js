// Card mode: what the screens around the match share: the dressing room behind them, what you own, keys that are places of tapScreen (people.js).
import { pointer, reduced } from '../motion.js';
import { img } from './pictures.js';
import { heart } from './art.js';
import { N, fade, txt, plate, key, coin, view } from './ink.js';

export const over = (b) => pointer.x >= b.x && pointer.x < b.x + b.w && pointer.y >= b.y && pointer.y < b.y + b.h;
// the room; dark = how far it steps back
export function room(r, dark = 0) {
  const { ctx } = r, i = img('room'); ctx.fillStyle = '#0e1426'; ctx.fillRect(view.x0 - 1, 0, view.w + 2, 270); if (i) { ctx.imageSmoothingEnabled = true; ctx.drawImage(i, -90, 0, 660, 270); }
  const g = ctx.createLinearGradient(0, 0, 0, 60); g.addColorStop(0, fade(N.ink, 0.8)); g.addColorStop(1, fade(N.ink, 0)); ctx.fillStyle = g; ctx.fillRect(view.x0, 0, view.w, 60); if (dark) { ctx.fillStyle = fade(N.ink, dark); ctx.fillRect(view.x0, 0, view.w, 270); }
}
// your goal and your coins
export function purse(r, run, x = 346, w = 128) { const { ctx } = r, gap = Math.min(12.5, (w - 62) / Math.max(1, run.hp - 1)); plate(ctx, x, 5, w, 33, { l: 9, r: 0, fill: { h: [N.navy, '#c4182f', '#ff6a52'] }, brush: true }); for (let i = 0; i < run.hp; i++) heart(ctx, x + 18 + i * gap, 21.5, 5.6, '#ff4354', '#ffffff'); coin(ctx, x + w - 30, 21.5, 7.5); txt(ctx, run.coins, x + w - 20, 27.5, 17, { c: '#fff2c0', line: 3 }); }
// every place that has a label is a key: { label, cost, off, tone, hot }; focus = id of the one the arrows stand on
export function keys(r, spots, focus, t = 0) { for (const b of spots) if (b.label) key(r.ctx, b, over(b) || focus === b.id, reduced() ? 0 : t); }
// a board for words and pictures
export const board = (ctx, x, y, w, h, o = {}) => plate(ctx, x, y, w, h, { l: 0, r: 0, fill: ['#1d2a58', N.navy], ...o });
export const title = (ctx, s, max = 320, c = N.text) => txt(ctx, s, 10, 31, 22, { italic: 1, line: 4, c, max });
