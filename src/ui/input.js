// Collects keyboard, mouse, touch and controller events into a queue the game loop drains once per frame.
import { view, H } from './renderer.js';
import { keyId, actionOf, canBind } from './keys.js';
import { setMode } from './device.js';
import { PadReader } from './gamepad.js';

// Screens never see the real key, only what it is bound to (keys.js): moving, ok and cancel arrive as 'key'
// events, the rest as a 'char' event with the letter below. Digits and Backspace pass through for the seed.
// Keys without a job arrive as 'other': only "press any button" listens to them.
// The mouse wheel gives 'wheel' with `dy` in logical units. Two fingers at once give 'two'. How long the mouse, a finger or the ok button is held: `heldSince`.
// A finger gives 'down', 'up' and either a 'click' with `touch: true` or, once it moves, 'drag' events; never 'move'.
const CHAR = { menu: 'v', prev: 'q', next: 'e', coach: 'c', mute: 'm', pause: 'p', auto: 't' };
const REPEATS = new Set(['up', 'down', 'left', 'right', 'prev', 'next']);
const SLOP = 5; // a finger that moves less than this (logical units) taps
const GHOST = 800; // ms in which the browser may repeat a tap as mouse events

export class Input {
  constructor(canvas) {
    this.q = [];
    this.down = new Map(); // physical key or button -> action, while held
    this.stats = false; // the "all stats" key is held
    this.capture = null; // set by Settings: gets the next key instead of the game
    this.mouse = { x: 0, y: 0, t: 0 };
    this.stick = { dx: 0, dy: 0 };
    this.pads = new Map(); // index -> PadReader
    this.padOn = false; // a controller was used and is still there
    this.onPadLost = null;
    this.finger = null;
    this.fingers = new Set(); // every finger on the page
    this.press = null; // what is held down: { src, at, used }
    this.eaten = false; // the click of a press that was used up
    this.touchAt = -GHOST;
    window.addEventListener('keydown', (e) => {
      const id = keyId(e), act = actionOf(id), where = e.code || id;
      if (act || canBind(id)) setMode('keys');
      if (this.capture) {
        e.preventDefault();
        if (!e.repeat) this.capture(id);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!act) {
        if (/^\d$/.test(id) || id === 'Backspace') this.q.push({ type: 'char', key: id, repeat: e.repeat });
        else if (!e.repeat && canBind(id)) this.q.push({ type: 'other' });
        return;
      }
      if (e.target === canvas || e.target === document.body) e.preventDefault();
      this.hold(where, act);
      // `main` tells the bound key from Enter / Space
      this.fire(act, { repeat: e.repeat, main: id !== 'Enter' && id !== 'Space' });
    });
    window.addEventListener('keyup', (e) => this.let(e.code || keyId(e)));
    window.addEventListener('blur', () => this.release());
    this.listenMouse(canvas);
    this.listenTouch(canvas);
    window.addEventListener('gamepaddisconnected', (e) => {
      if (!this.pads.delete(e.gamepad.index) || !this.padOn) return;
      this.padOn = false;
      this.release();
      this.onPadLost?.();
    });
  }

  listenMouse(canvas) {
    const ghost = () => performance.now() - this.touchAt < GHOST;
    const on = (el, type, fn) => el.addEventListener(type, (e) => { if (!ghost()) fn(e); });
    const pos = this.pos = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * view.w + view.x0, y: ((e.clientY - r.top) / r.height) * H };
    };
    on(canvas, 'mousemove', (e) => {
      const p = pos(e);
      this.mouse = { ...p, t: performance.now() };
      this.q.push({ type: 'move', ...p });
    });
    on(canvas, 'mousedown', (e) => {
      setMode('keys');
      if (e.button !== 0) return;
      this.eaten = false;
      this.begin('mouse');
      this.q.push({ type: 'down', ...pos(e) }); });
    on(window, 'mouseup', (e) => { if (e.button === 0) { this.eaten = this.finish('mouse'); this.q.push({ type: 'up', ...pos(e) }); } });
    canvas.addEventListener('wheel', (e) => { // one notch = 40 units, whatever the browser counts in
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 13 : e.deltaMode === 2 ? e.deltaY * 120 : e.deltaY * 0.4;
      if (d) this.q.push({ type: 'wheel', dy: Math.max(-90, Math.min(90, d)), ...pos(e) });
    }, { passive: false });
    on(canvas, 'click', (e) => { canvas.focus(); if (this.eaten) return; this.q.push({ type: 'click', ...pos(e) }); });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!ghost() && !this.finger) this.q.push({ type: 'key', action: 'cancel' }); });
  }

  listenTouch(canvas) {
    const ours = (e) => e.target === canvas || !e.target?.closest?.('#bar, .cover'); // also the dark edges beside the picture
    document.addEventListener('touchstart', (e) => { if (ours(e)) e.preventDefault(); }, { passive: false }); // no scrolling, no copied mouse events
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || !ours(e)) return;
      this.touched();
      this.fingers.add(e.pointerId);
      if (this.finger) { // a second one, whether the first just came down or has been leading a player
        if (this.fingers.size === 2) { this.finger.used = true; this.press = null; this.q.push({ type: 'two', touch: true }); }
        return;
      }
      if (this.fingers.size > 1) return; // left over from the last gesture
      this.begin('finger');
      const p = this.pos(e);
      this.finger = { id: e.pointerId, ...p, drag: false };
      this.mouse = { ...p, t: 0 }; // an open tip goes away
      this.q.push({ type: 'down', touch: true, ...p });
    });
    window.addEventListener('pointermove', (e) => {
      const f = this.finger;
      if (f?.id !== e.pointerId || f.used) return;
      const p = this.pos(e), first = !f.drag;
      if (first && Math.hypot(p.x - f.x, p.y - f.y) < SLOP) return;
      f.drag = true;
      this.mouse = { ...p, t: 0 };
      this.q.push({ type: 'drag', touch: true, first, x0: f.x, y0: f.y, ...p });
    });
    const lift = (e, lost) => {
      this.fingers.delete(e.pointerId);
      const f = this.finger;
      if (f?.id !== e.pointerId) return;
      this.finger = null;
      if (this.finish('finger')) f.used = true;
      this.touchAt = performance.now();
      const p = lost ? { x: -999, y: -99 } : this.pos(e);
      this.q.push({ type: 'up', touch: true, ...p });
      if (f.drag || f.used || lost) return;
      this.mouse = { x: f.x, y: f.y, t: performance.now(), tap: true };
      this.q.push({ type: 'click', touch: true, x: f.x, y: f.y });
    };
    window.addEventListener('pointerup', (e) => lift(e, false));
    window.addEventListener('pointercancel', (e) => lift(e, true));
  }

  begin(src) { this.press = { src, at: performance.now(), used: false }; }

  // -> whether that press had been used for something already
  finish(src) {
    if (this.press?.src !== src) return false;
    const { used } = this.press;
    this.press = null;
    return used;
  }

  // Seconds the current press has lasted, if it began after `since` and has not been used (`usePress`).
  heldSince(since) { return this.press && !this.press.used && this.press.at >= since ? (performance.now() - this.press.at) / 1000 : 0; }

  usePress() { if (this.press) this.press.used = true; }

  touched() { this.touchAt = performance.now(); setMode('touch'); }

  // an action from a key, a button on the screen or a controller
  fire(act, { repeat = false, main = true } = {}) {
    if (this.capture) { if (act === 'back') this.capture('Escape'); return; } // Settings waits for a real key
    if (repeat && !REPEATS.has(act)) return; // holding a key must not run through the next menu
    if (CHAR[act]) this.q.push({ type: 'char', key: CHAR[act], repeat });
    else if (!act || act === 'stats') this.q.push({ type: 'other' });
    else this.q.push({ type: 'key', action: act === 'back' ? 'cancel' : act, main, repeat });
  }

  hold(where, act) {
    if (act === 'ok' && !this.down.has(where)) this.begin(where);
    this.down.set(where, act); this.stats = [...this.down.values()].includes('stats');
  }

  let(where) {
    this.finish(where);
    this.down.delete(where); this.stats = [...this.down.values()].includes('stats');
  }

  // Controllers have no events: the game loop asks once per frame.
  poll(now = performance.now()) {
    let list = [];
    try { list = [...(navigator.getGamepads?.() ?? [])].filter((p) => p?.connected); } catch { /* not allowed on this page */ }
    this.stick = { dx: 0, dy: 0 };
    for (const pad of list) {
      if (!this.pads.has(pad.index)) this.pads.set(pad.index, new PadReader());
      const s = this.pads.get(pad.index).read(pad, now);
      if (s.active) { setMode('pad'); this.padOn = true; this.mouse.t = 0; }
      if (s.dx || s.dy) this.stick = { dx: s.dx, dy: s.dy };
      for (const [k] of [...this.down]) if (k.startsWith(`pad${pad.index}:`) && !s.held.has(k.split(':')[1])) this.let(k);
      for (const act of s.held) this.hold(`pad${pad.index}:${act}`, act);
      for (const { act, repeat } of s.press) this.fire(act, { repeat });
    }
  }

  release() { this.down.clear(); this.stats = false; this.press = null; }

  // direction from the held keys, or from the stick of a controller
  dir() {
    if (this.stick.dx || this.stick.dy) return { ...this.stick };
    const h = new Set(this.down.values());
    return { dx: (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0), dy: (h.has('down') ? 1 : 0) - (h.has('up') ? 1 : 0) };
  }

  drain() {
    const q = this.q;
    this.q = [];
    return q;
  }
}
