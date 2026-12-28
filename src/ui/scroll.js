// A window onto something taller than itself: wheel, finger, mouse and keys all move `to`, and `at` follows smoothly.
import { reduced } from './motion.js';

export class Scroll {
  constructor({ y, h, max = 0 }) { Object.assign(this, { y, h, max, at: 0, to: 0, grab: null, moved: false }); }

  set(to, jump = false) { this.to = Math.max(0, Math.min(this.max, to)); if (jump || reduced()) this.at = this.to; }

  by(d) { this.set(this.to + d); }

  // brings the stretch top..top+h into view, with some air around it
  show(top, h, air = 12) {
    if (top - air < this.to) this.set(top - air);
    else if (top + h + air > this.to + this.h) this.set(top + h + air - this.h);
  }

  update(dt) { this.at += (this.to - this.at) * (1 - Math.exp(-dt * 14)); if (Math.abs(this.to - this.at) < 0.1) this.at = this.to; }

  // True when the event was a movement of this window, or the click that ends a pull. `inside(ev)`: is this point on it?
  handle(ev, inside) {
    if (ev.type === 'wheel') { if (!inside(ev)) return false; this.by(ev.dy); return true; }
    if (ev.type === 'down') { this.moved = false; this.grab = inside(ev) ? { y: ev.y, at: this.to } : null; return false; }
    if ((ev.type === 'move' || ev.type === 'drag') && this.grab) {
      if (!this.moved && Math.abs(ev.y - this.grab.y) < 4) return false;
      this.moved = true;
      this.set(this.grab.at + this.grab.y - ev.y);
      this.at = this.to;
      return true;
    }
    if (ev.type === 'up') { this.grab = null; return false; }
    if (ev.type === 'click' && this.moved) { this.moved = false; return true; }
    return false;
  }
}
