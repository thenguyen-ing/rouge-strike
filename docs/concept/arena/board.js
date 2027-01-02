// A board of all cards in both classes, for looking at them. node build.mjs board.js out.html
import { Renderer } from '../../../src/ui/renderer.js';
import { drawCard } from './cards.js';
import { loadArt } from './art.js';
const GOLD = { shoot: 'power', dribble: 'slalom', onetwo: 'longone', block: 'double', tackle: 'clean', intercept: 'reading', coach: 'talk', fast: 'sprint', restrict: 'press', foresee: 'openbook', exhaust: 'burnout', poach: 'raid' }, SUITS = ['red', 'yellow', 'green', 'purple'];
const c = document.getElementById('game'), L = Object.keys(GOLD); document.body.style.cssText = 'display:block;overflow:auto'; c.style.cssText = `display:block;width:${globalThis.WIDE ?? 600}px;height:${(globalThis.WIDE ?? 600) * 9 / 16}px`;
const d = c.cloneNode(); document.body.append(d);
Promise.all([loadArt(), ...[500, 700].map((w) => document.fonts.load(`${w} 12px "Barlow Condensed"`))]).then(() => [c, d].forEach((k, page) => { const r = new Renderer(k); r.clear('#1a2340'); L.slice(page * 6, page * 6 + 6).forEach((type, i) => [0, 1].forEach((s) => { r.ctx.save(); r.ctx.translate(43 + i * 79, 69 + s * 132); drawCard(r, { type, suit: SUITS[(i + s) % 4], n: i * 2 + s + 1, ...(s ? { rare: GOLD[type] } : {}) }, 74, {}); r.ctx.restore(); })); }));
