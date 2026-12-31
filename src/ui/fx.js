// Particles, floating text, screen shake, flash and fade transitions.
import { W, H, view } from './renderer.js';
import { COAL, UI, slab } from './theme.js';

const rnd = (a, b) => a + Math.random() * (b - a);

export class Fx {
  constructor() {
    this.parts = [];
    this.floaters = [];
    this.shakeT = 0;
    this.shakeMag = 0;
    this.shakeAge = 0;
    this.flashT = 0;
    this.flashColor = '#fff';
    this.fadeT = 0; // screen change (a wipe)
    this.fadeDur = 0.3;
    this.cam = null; // {x,y,z,cx,cy}: the match camera, so particles stay on what they belong to; set for one frame
  }

  burst(x, y, { n = 12, colors = ['#fff'], speed = 60, life = 0.5, gravity = 120, size = 2, spread = Math.PI * 2, angle = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = angle + rnd(-spread / 2, spread / 2);
      const s = rnd(speed * 0.4, speed);
      this.parts.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: gravity,
        life: rnd(life * 0.6, life), max: life, size: size * rnd(0.7, 1.3),
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  // whether anything of it is on the screen right now
  get busy() { return this.parts.length > 0 || this.floaters.length > 0 || this.shakeT > 0 || this.flashT > 0 || this.fadeT > 0; }

  confetti(x, y) {
    this.burst(x, y, {
      n: 46, colors: ['#ffd24a', '#ff5a4a', '#4aa8ff', '#7aff8a', '#ffffff', '#d28aff'],
      speed: 150, life: 1.6, gravity: 140, size: 2.2, spread: Math.PI * 1.1, angle: -Math.PI / 2,
    });
  }

  sparks(x, y, color = '#ffe14a') {
    this.burst(x, y, { n: 14, colors: [color, '#ffffff'], speed: 90, life: 0.35, gravity: 60, size: 1.6 });
  }

  dust(x, y, dir = 1) {
    this.burst(x, y, { n: 5, colors: ['#bfe8b0', '#8fc88a'], speed: 25, life: 0.4, gravity: -10, size: 2, spread: 0.8, angle: dir > 0 ? Math.PI : 0 });
  }

  float(text, x, y, color = '#fff', size = 9) {
    this.floaters.push({ text, x, y, vy: -22, life: 1.1, max: 1.1, color, size });
  }

  shake(mag = 3, t = 0.3) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = Math.max(this.shakeT, t);
  }

  flash(color = '#ffffff', t = 0.25) {
    this.flashColor = color;
    this.flashT = t;
    this.flashMax = t;
  }

  fade(dur = 0.3) {
    this.fadeT = dur;
    this.fadeDur = dur;
  }

  update(dt) {
    for (const p of this.parts) {
      p.life -= dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy *= 0.96;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    if (this.shakeT > 0) { this.shakeT -= dt; this.shakeAge += dt; }
    if (this.flashT > 0) this.flashT -= dt;
    if (this.fadeT > 0) this.fadeT -= dt;
  }

  begin(r) {
    r.ctx.save();
    if (this.shakeT > 0) {
      // a swing that dies away, not noise: the same strength, but the eye can follow the picture
      const m = this.shakeMag * Math.min(1, this.shakeT / 0.22), a = this.shakeAge;
      r.ctx.translate(m * (Math.sin(a * 97) * 0.65 + Math.sin(a * 61 + 1) * 0.35), m * (Math.sin(a * 83 + 2) * 0.55 + Math.sin(a * 53) * 0.3));
    } else this.shakeMag = 0;
  }

  end(r) {
    r.ctx.restore();
  }

  draw(r) {
    r.ctx.save();
    if (this.cam) {
      const { x, y, z, cx, cy } = this.cam;
      r.ctx.translate(cx, cy);
      r.ctx.scale(z, z);
      r.ctx.translate(-x, -y);
    }
    for (const p of this.parts) {
      const a = Math.max(0, Math.min(1, p.life / p.max));
      r.ctx.globalAlpha = a;
      r.rect(p.x, p.y, p.size, p.size, p.color);
    }
    r.ctx.globalAlpha = 1;
    const zoom = this.cam?.z > 1.005 ? Math.sqrt(this.cam.z) : 1; // words grow less than the pitch
    for (const f of this.floaters) {
      const size = f.size / zoom;
      r.ctx.globalAlpha = Math.min(1, f.life / 0.4);
      r.text(f.text, f.x + 1, f.y + 1, { c: '#000', size, bold: true, align: 'center' });
      r.text(f.text, f.x, f.y, { c: f.color, size, bold: true, align: 'center' });
    }
    r.ctx.globalAlpha = 1;
    r.ctx.restore();
    this.cam = null; // the next screen has none
  }

  drawOverlay(r) {
    if (this.flashT > 0) {
      r.ctx.globalAlpha = Math.max(0, this.flashT / (this.flashMax || 0.25)) * 0.55;
      r.band(0, H, this.flashColor);
      r.ctx.globalAlpha = 1;
    }
    if (this.fadeT > 0) {
      // a slanted sheet of paper with a red edge pulls away to the right
      const k = 1 - this.fadeT / this.fadeDur, x = view.x0 - 60 + k * k * (view.w + 120);
      slab(r, x, 0, W * 2, H, UI.main, { l: 60 });
      slab(r, x + 5, 0, W * 2, H, COAL, { l: 60 });
      slab(r, x + 8, 0, W * 2, H, UI.page, { l: 60 });
    }
  }
}

export const fx = new Fx();
