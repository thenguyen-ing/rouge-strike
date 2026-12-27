// What the ball does to the picture: it glides between two places instead of jumping, leaves a streak when it is
// fast, lights up the grass during a special shot, kicks up turf and rings when it is struck or stopped.
// All of it is read off the ball as it is drawn; the match knows nothing about it.
import { fx } from './fx.js';
import { bitmap, smooth } from './layers.js';

const TAU = Math.PI * 2;
const FAST = 150; // canvas units per second from which a streak shows
const SHUTTER = 0.13; // seconds of flight in the streak
const rnd = (a, b) => a + Math.random() * (b - a);

export class BallFx {
  constructor() { this.reset(); }

  reset() { Object.assign(this, { at: null, last: null, off: { x: 0, y: 0 }, pts: [], rings: [], speed: 0, cool: 0, glow: null, told: null, clock: 0 }); }

  // (X, Y) on the grass, h above it. `led`: the choreography moves it, every point is meant. Returns where to draw it.
  move(X, Y, h, dt, led) {
    const l = this.last, jump = l ? Math.hypot(X - l.X, Y - l.Y) : 0;
    this.clock += dt;
    if (!l || (!led && jump > 60)) { this.off = { x: 0, y: 0 }; this.pts = []; } // a new place, not a movement
    else if (jump > 3 && (!led || !l.led)) this.off = { x: this.off.x + l.X - X, y: this.off.y + l.Y - Y }; // glide from the old one
    const k = Math.exp(-dt * 16);
    this.off.x *= k; this.off.y *= k;
    const now = { X: X + this.off.x, Y: Y + this.off.y, h };
    const was = this.speed, d = this.at && this.pts.length ? Math.hypot(now.X - this.at.X, now.Y - h - this.at.Y + this.at.h) : 0;
    if (dt > 0) this.speed = d / dt;
    this.cool -= dt;
    // it was slow and is fast: somebody hit it
    const hit = dt > 0 && this.speed > FAST && was < FAST * 0.6 && this.cool <= 0 && d < 60 ? { from: this.at, dx: now.X - this.at.X, dy: now.Y - this.at.Y, force: Math.min(1, this.speed / 650) } : null;
    if (hit) this.cool = 0.25;
    this.pts.push({ X: now.X, Y: now.Y - h, t: this.clock });
    while (this.pts.length > 1 && this.clock - this.pts[0].t > SHUTTER) this.pts.shift();
    this.last = { X, Y, led };
    this.at = now;
    for (const g of this.rings) g.age += dt;
    this.rings = this.rings.filter((g) => g.age < g.life);
    return { ...now, hit };
  }

  // turf in the air and a ring in the grass; a special shot does it in its own colour
  struck({ from, dx, dy, force }, color = null) {
    const a = Math.atan2(dy, dx);
    this.ring(from.X, from.Y + 3, 9 + 15 * force, color ?? '#ffffff', 0.32);
    fx.burst(from.X, from.Y + 3, { n: Math.round(4 + 9 * force), colors: ['#3f8a4c', '#8fc88a', '#5b3d25'], speed: 40 + 70 * force, life: 0.45, gravity: 170, size: 1.3, spread: 1.5, angle: -Math.PI / 2 - Math.cos(a) * 0.5 });
    if (color) {
      this.ring(from.X, from.Y + 3, 34, color, 0.5);
      fx.burst(from.X, from.Y - from.h, { n: 14, colors: [color, '#ffffff'], speed: 120, life: 0.4, gravity: 0, size: 1.3, spread: 1.1, angle: a + Math.PI });
    }
  }

  // gloves or a body on the ball
  stopped(color) {
    const { X, Y, h } = this.at;
    this.ring(X, Y - h, 16, '#ffffff', 0.3, true);
    this.ring(X, Y - h, 25, color, 0.42, true);
    fx.burst(X, Y - h, { n: 12, colors: [color, '#ffffff'], speed: 85, life: 0.35, gravity: 30, size: 1.2 });
  }

  ring(X, Y, R, color, life, air = false) { this.rings.push({ X, Y, R, color, life, air, age: 0 }); }

  // under the players: a pale spot that lifts the ball off the grass, the light of a special shot, the rings
  drawUnder(r, t) {
    const { ctx } = r, b = this.at;
    if (b) {
      this.halo(r, b.X, b.Y + 2, 9, 5.5, '#ffffff', 0.26);
      if (this.glow) this.halo(r, b.X, b.Y + 3, 38 + Math.sin(t * 30) * 3, 17, this.glow, 0.6);
    }
    for (const g of this.rings) if (!g.air) this.drawRing(ctx, g, 0.42);
  }

  halo(r, X, Y, rx, ry, color, a) {
    const e = bitmap(r, `halo${color === '#ffffff' ? '' : 'c'}`, color, 0, 0, 32, 32, (c) => {
      const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, `${color}ff`); g.addColorStop(0.4, `${color}77`); g.addColorStop(1, `${color}00`);
      c.fillStyle = g; c.fillRect(0, 0, 32, 32);
    });
    if (!e) return;
    r.ctx.globalAlpha = a;
    smooth(r.ctx, () => r.ctx.drawImage(e.img, X - rx, Y - ry, rx * 2, ry * 2));
    r.ctx.globalAlpha = 1;
  }

  drawRing(ctx, g, flat) {
    const u = g.age / g.life, R = g.R * (1 - (1 - u) ** 3);
    ctx.save();
    ctx.globalAlpha = 0.8 * (1 - u); ctx.strokeStyle = g.color; ctx.lineWidth = 0.4 + 1.8 * (1 - u);
    ctx.beginPath(); ctx.ellipse(g.X, g.Y, R, R * flat, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  // with the ball: rings in the air, and the streak of a fast ordinary ball (skills have trails of their own)
  drawOver(r, streak) {
    const { ctx } = r, p = this.pts, n = p.length;
    for (const g of this.rings) if (g.air) this.drawRing(ctx, g, 1);
    if (!streak || n < 3 || this.speed < FAST) return;
    const a = Math.min(1, (this.speed - FAST) / 300) * 0.55 + 0.15, tail = p[0], head = p[n - 1];
    const g = ctx.createLinearGradient(tail.X, tail.Y, head.X, head.Y);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${a})`);
    // one tapering shape along the path
    const side = (i, q) => { const o = p[Math.max(0, i - 1)], s = p[Math.min(n - 1, i + 1)], l = Math.hypot(s.X - o.X, s.Y - o.Y) || 1, w = 2 * (i / (n - 1)) * q; return [p[i].X - ((s.Y - o.Y) / l) * w, p[i].Y + ((s.X - o.X) / l) * w]; };
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(tail.X, tail.Y);
    for (let i = 1; i < n; i++) ctx.lineTo(...side(i, 1));
    for (let i = n - 1; i > 0; i--) ctx.lineTo(...side(i, -1));
    ctx.fill();
  }
}

// Embers that a special shot leaves in the grass behind it.
export function embers(X, Y, color) { if (Math.random() < 0.7) fx.burst(X + rnd(-2, 2), Y + 3, { n: 1, colors: [color, '#ffffff'], speed: 14, life: 0.7, gravity: -22, size: 1.1 }); }
