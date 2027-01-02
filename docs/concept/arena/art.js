// Arena demo: the pictures on the cards. Nobody in particular does what the card says: art/<type>_<class>.webp, type = shoot, dribble, onetwo, block, tackle,
// intercept or one of the special cards, class = basic | special. A new picture only has to be put into the folder (448 x 475 or larger, 0.943 : 1) and the demo built again.
// A special card without a picture of its own gets the ground tactic_<class> and its sign. build.mjs puts all of them into the page as ARENA_ART.
const files = globalThis.ARENA_ART ?? {};
export const images = {};
export const loadArt = () => Promise.all(Object.entries(files).map(async ([k, src]) => { const i = new Image(); i.src = src; try { await i.decode(); images[k] = i; } catch { /* drawn without */ } }));
export const artOf = (type, special) => { const c = special ? 'special' : 'basic'; return images[`${type}_${c}`] ?? images[`${type}_basic`] ?? null; };
export const groundOf = (special) => images[`tactic_${special ? 'special' : 'basic'}`] ?? null;
export const img = (name) => images[name] ?? null;
