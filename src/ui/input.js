// Collects keyboard + mouse events into a queue the game loop drains once per frame.
import { W, H } from './renderer.js';
import { keyId, actionOf, canBind } from './keys.js';

// Screens never see the real key, only what it is bound to (keys.js): moving, ok and cancel arrive as 'key'
// events, the rest as a 'char' event with the letter below. Digits and Backspace pass through for the seed.
// Keys without a job arrive as 'other': only "press any button" listens to them.
const CHAR = { menu: 'v', prev: 'q', next: 'e', coach: 'c', mute: 'm', pause: 'p' };
const REPEATS = new Set(['up', 'down', 'left', 'right', 'prev', 'next']);

export class Input {
  constructor(canvas) {
    this.q = [];
    this.down = new Map(); // physical key -> action, while held
    this.stats = false; // the "all stats" key is held
    this.capture = null; // set by Settings: gets the next key instead of the game
    this.mouse = { x: 0, y: 0, t: 0 };
    window.addEventListener('keydown', (e) => {
      const id = keyId(e), act = actionOf(id), where = e.code || id;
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
      this.down.set(where, act);
      if (act === 'stats') this.stats = true;
      if (e.repeat && !REPEATS.has(act)) return; // holding a key must not run through the next menu
      if (CHAR[act]) this.q.push({ type: 'char', key: CHAR[act], repeat: e.repeat });
      else if (act === 'stats') this.q.push({ type: 'other' });
      else {
        // `main` tells the bound key from Enter / Space
        this.q.push({ type: 'key', action: act === 'back' ? 'cancel' : act, main: id !== 'Enter' && id !== 'Space', repeat: e.repeat });
      }
    });
    window.addEventListener('keyup', (e) => {
      this.down.delete(e.code || keyId(e));
      this.stats = [...this.down.values()].includes('stats');
    });
    window.addEventListener('blur', () => this.release());
    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    canvas.addEventListener('mousemove', (e) => {
      const p = pos(e);
      this.mouse = { ...p, t: performance.now() };
      this.q.push({ type: 'move', ...p });
    });
    canvas.addEventListener('mousedown', (e) => { if (e.button === 0) this.q.push({ type: 'down', ...pos(e) }); });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.q.push({ type: 'up', ...pos(e) }); });
    canvas.addEventListener('click', (e) => { canvas.focus(); this.q.push({ type: 'click', ...pos(e) }); });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); this.q.push({ type: 'key', action: 'cancel' }); });
  }

  release() { this.down.clear(); this.stats = false; }

  // unit-ish direction from the held keys
  dir() {
    const h = new Set(this.down.values());
    return { dx: (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0), dy: (h.has('down') ? 1 : 0) - (h.has('up') ? 1 : 0) };
  }

  drain() {
    const q = this.q;
    this.q = [];
    return q;
  }
}
