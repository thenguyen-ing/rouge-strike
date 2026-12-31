// Shirts. A kit is { main, alt, pattern, shorts, socks }; plain colour strings (opponents, keepers) work too.
// The player's team wears the kit of the current difficulty level everywhere: g.go() keeps it up to date.
import { levelOf } from '../data/levels.js';

let home = levelOf(1).kit;
export const setHomeKit = (level) => { home = levelOf(level).kit; };
export const homeKit = () => home;
export const keeperKit = () => home.keeper ?? '#ffd24a'; // the player's goalkeeper; must not look like the shirts

export const kitMain = (kit) => (typeof kit === 'string' ? kit : kit.main);

// "LV 3" in the kit's colours: the difficulty badge of every in-run header.
export function levelBadge(r, level, x, y) {
  const { kit } = levelOf(level);
  r.rect(x - 0.7, y - 0.7, 25.4, 12.6, '#292929');
  r.rect(x, y, 24, 10, kit.main);
  r.rect(x, y + 9, 24, 1.5, kit.alt === kit.main ? '#101613' : kit.alt);
  r.text(`LV ${levelOf(level).id}`, x + 12, y + 2.5, { c: { '#f4f6ff': '#a01818', '#ffcf33': '#4a2c00' }[kit.main] ?? '#ffffff', bold: true, size: 6.5, align: 'center' });
}
