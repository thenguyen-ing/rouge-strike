// Card mode: the painted pictures in assets/cards: one for each kind of card and class (`shoot_basic`, `shoot_special` ...), the stadium, the dressing room, the pitch of the map, the ball
// and the rings under the players. Loaded when the mode is opened; until then, and where a picture is missing, everything is drawn without them.
const TYPES = ['shoot', 'dribble', 'onetwo', 'block', 'tackle', 'intercept', 'coach', 'fast', 'restrict', 'foresee', 'exhaust', 'poach'];
export const FILES = [...TYPES.flatMap((t) => [`${t}_basic`, `${t}_special`]), 'confuse_basic', 'injure_basic', 'mystery', 'arena', 'room', 'sheet', 'ui_ball', 'ui_ring0', 'ui_ring1'];
const images = {};
let ready = 0, going = null;
export const loadPictures = (then = () => {}) => {
  if (!globalThis.Image) return Promise.resolve();
  going ??= Promise.all([...[500, 700].map((w) => globalThis.document?.fonts?.load(`${w} 12px "Barlow Condensed"`)), ...FILES.map(async (k) => { const i = new Image(); i.src = new URL(`../../../assets/cards/${k}.webp`, import.meta.url).href; try { await i.decode(); images[k] = i; } catch { /* drawn without it */ } })]).then(() => { ready = 1; });
  return going.then(then);
};
export const pictured = () => ready; // belongs into the key of whatever is kept: what was painted before they (and the letters) had come is painted again
export const img = (name) => images[name] ?? null;
export const artOf = (type, special) => img(`${type}_${special ? 'special' : 'basic'}`) ?? img(`${type}_basic`);
