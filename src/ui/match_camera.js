// The camera of the match screen between two exchanges: it leans after the ball, comes a touch closer near a goal
// and gives way when a ball is struck. During an exchange the choreography leads (`moveCamera`, shot_anim.js) and
// this one only follows, so that there is never a cut between the two. Pure: no drawing, no match rules.
// The whole pitch stays in the picture; `toWorld` turns a point of the screen back into a point of the scene.
export const MID = { x: 240, y: 93 }; // middle of the band of the screen that shows the pitch
export const REST = 1.012; // zoom while nothing special happens
export const WIDE = { z: 0.9, y: 82 }; // the whole ground, while the ball is dead and everybody waits for the whistle
export const LEAN = { x: 0.036, y: 0.03 }; // share of the ball's distance from the middle: at most about 8 and 2.4 units

const lerp = (a, b, k) => a + (b - a) * k;
const within = (v, a, b) => Math.max(a, Math.min(b, v));

// Where the camera looks when it is not close to anything: also the start and the end of every exchange.
export const restAt = (X, Y) => ({ x: MID.x + (X - MID.x) * LEAN.x, y: MID.y + (Y - MID.y) * LEAN.y });

export class MatchCamera {
  constructor({ calm = false } = {}) {
    this.calm = calm; // less motion wanted: it stands still outside the shots
    this.reset();
  }

  reset() {
    Object.assign(this, { x: MID.x, y: MID.y, z: this.calm ? 1 : REST, push: { x: 0, y: 0, vx: 0, vy: 0 }, zoom: 0, want: 0 });
  }

  // `lead` = the camera of the running choreography or null; `ball` = {X, Y} in canvas units or null;
  // `wide`: nothing is being played, show the stadium
  update(dt, lead, ball, wide = false) {
    if (lead) { this.x = lead.x; this.y = lead.y; this.z = lead.z; }
    else if (wide) {
      const k = 1 - Math.exp(-dt * 1.8);
      this.x = lerp(this.x, MID.x, k); this.y = lerp(this.y, WIDE.y, k); this.z = lerp(this.z, WIDE.z, k);
    } else {
      const to = this.calm || !ball ? { ...MID } : restAt(ball.X, ball.Y);
      const near = this.calm || !ball ? 0 : Math.max(0, (Math.abs(ball.X - MID.x) - 130) / 100) * 0.008;
      const k = 1 - Math.exp(-dt * 2.6);
      this.x = lerp(this.x, to.x, k); this.y = lerp(this.y, to.y, k);
      this.z = lerp(this.z, (this.calm ? 1 : REST) + near, k);
    }
    // a push is a damped spring: out at once, softly back
    const p = this.push;
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      p.vx += (-260 * p.x - 22 * p.vx) * h; p.vy += (-260 * p.y - 22 * p.vy) * h;
      p.x += p.vx * h; p.y += p.vy * h;
    }
    this.want *= Math.exp(-dt * 3.5);
    this.zoom = lerp(this.zoom, this.want, 1 - Math.exp(-dt * 12));
    return this.view;
  }

  // a struck ball drags the camera along for a moment; `force` 0..1
  kick(dx, dy, force) {
    if (this.calm) return;
    const l = Math.hypot(dx, dy) || 1, v = 26 + 60 * force;
    this.push.vx = (dx / l) * v; this.push.vy = (dy / l) * v * 0.5;
  }

  // a little closer for a moment, in and out without a jump
  bump(k) { if (!this.calm) this.want = Math.max(this.want, k); }

  get view() { // never further than the scene is painted
    const z = this.z + this.zoom, hw = MID.x / z, hh = MID.y / z, room = 4 + 24 * within((REST - z) * 9, 0, 1);
    return { x: within(this.x + this.push.x, hw - 45, 525 - hw), y: within(this.y + this.push.y, hh - room, 186 + room - hh), z, cx: MID.x, cy: MID.y };
  }

  toWorld(X, Y) {
    const v = this.view;
    return { x: (X - v.cx) / v.z + v.x, y: (Y - v.cy) / v.z + v.y };
  }
}
