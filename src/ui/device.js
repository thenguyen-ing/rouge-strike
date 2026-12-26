// How the player is playing right now, not which machine he has: 'touch', 'keys' (keyboard + mouse) or 'pad'.
// The first guess comes from the main pointer; after that the last thing used decides (input.js calls setMode).
const media = (q) => globalThis.matchMedia?.(q) ?? { matches: false };

export const coarse = () => media('(pointer: coarse)').matches; // the main pointer is a finger: phone or tablet
export const upright = () => coarse() && media('(orientation: portrait)').matches;

let mode = coarse() ? 'touch' : 'keys';
export const modeOf = () => mode;
export const isTouch = () => mode === 'touch';
export function setMode(m) { mode = m; }

// ---- full screen -----------------------------------------------------------------------------------
// Browsers only allow it from a tap, never when the page opens by itself.

const installed = () => ['fullscreen', 'standalone'].some((d) => media(`(display-mode: ${d})`).matches);
export const canFull = () => !!document.fullscreenEnabled && !document.fullscreenElement && !installed();

export async function goFull() {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape');
  } catch { /* refused or not supported: the game plays on in the page */ }
}
