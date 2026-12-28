// Runs the real match screen in Node: a canvas that swallows everything, and just enough of a browser. Not a test itself.
class Matrix { constructor() { Object.assign(this, { a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }); } inverse() { return this; } multiply() { return this; } translate() { return this; } rotate() { return this; } scale() { return this; } transformPoint(p) { return p; } }
globalThis.DOMMatrix ??= Matrix;
globalThis.Path2D ??= class { constructor() { return new Proxy(this, { get: () => () => undefined }); } };
globalThis.window ??= { devicePixelRatio: 1, addEventListener() {} };
const context = (canvas) => new Proxy({}, {
  get: (o, k) => {
    if (k === 'canvas') return canvas;
    if (k in o) return o[k];
    if (k === 'getTransform') return () => new Matrix();
    if (k === 'measureText') return (s) => ({ width: String(s).length * 4 });
    if (/^create.*Gradient$/.test(k)) return () => ({ addColorStop() {} });
    if (k === 'createPattern') return () => ({ setTransform() {} });
    if (/ImageData$/.test(k)) return (w = 1, h = 1, c = w, d = h) => ({ data: new Uint8ClampedArray(4 * Math.max(1, Math.ceil(c * d))), width: c, height: d });
    return () => undefined;
  },
  set: (o, k, v) => { o[k] = v; return true; },
});
const makeCanvas = () => { const c = { width: 960, height: 540, clientWidth: 960, style: {} }; const ctx = context(c); c.getContext = () => ctx; return c; };
globalThis.document ??= { createElement: makeCanvas, addEventListener() {}, body: { append() {} } };

const { Renderer } = await import('../src/ui/renderer.js');
const { match } = await import('../src/ui/screens_match.js');
const { newRun, chooseStarter } = await import('../src/engine/run.js');

// A match screen just after kick-off. `frame(n)` = n pictures of 1/30 s, drawn like in the game.
export function openMatch(seed = 1) {
  const run = newRun(seed), r = new Renderer(makeCanvas()), screen = Object.create(match);
  chooseStarter(run, 0);
  run.node = run.map.floors[0][0];
  const g = {
    run, r, m: null, save: { speed: 1 }, screen, screenName: 'match', toasts: [], autosave() {}, toast(t) { this.toasts.push(t); }, go() {}, route() {}, pause() {},
    input: { dir: () => ({ dx: 0, dy: 0 }), heldSince: () => 0, usePress() {}, stats: false, finger: null },
  };
  screen.enter(g);
  const frame = (n = 1) => { for (let i = 0; i < n && g.m; i++) { screen.update(g, 1 / 30); if (g.m) screen.draw(g, r, 1 / 30); } };
  const key = (k) => screen.event(g, k.length === 1 ? { type: 'char', key: k } : { type: 'key', action: k, main: true });
  return { g, screen, frame, key, get m() { return g.m; }, pose: (side, i) => screen.cast[`${side}${i}`]?.o.pose };
}
