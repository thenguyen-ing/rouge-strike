// The foot of the title screen: a strip of anime grass that runs by under a rolling ball. The camera goes along with the ball, so it
// stays where it is and the ground moves. Flat colours and ink, from edge to edge of the screen; still when less motion is wanted.
import { H, view } from './renderer.js';
import { INK, WHITE } from './theme.js';
import { football } from './common.js';
import { noise } from './layers.js';
import { reduced } from './motion.js';

export const FIELD_Y = 218; // nothing of the field is above this line, no key and no text below it
const LIGHT = '#6cc274', DARK = '#57b065', DEEP = '#2f8a4c', PALE = '#a4e09a';
const SPEED = 84, RAD = 15, STRIPE = 46, BALL = { x: 150, y: 260 }; // units a second; `y` = where the ball touches the grass

const mod = (a, n) => ((a % n) + n) % n;
// x on the ground at height y: what is near runs faster than what is far away
const near = (y) => 0.62 + 0.62 * ((y - FIELD_Y) / (H - FIELD_Y));
const at = (o, y) => BALL.x + o * near(y);

// a row of tufts, three blades each, that passes by; `k` = how fast against the ball
function tufts(ctx, y, size, step, k, run, color) {
  const off = run * k, n0 = Math.floor((view.x0 + off) / step) - 1, n1 = Math.ceil((view.x1 + off) / step) + 1;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let n = n0; n <= n1; n++) {
    const s = size * (0.65 + noise(n + y) * 0.6), x = n * step - off + (noise(n * 3 + y) - 0.5) * step * 0.7;
    for (const [d, h] of [[-0.55, 0.7], [0, 1], [0.6, 0.62]]) { ctx.moveTo(x + (d - 0.2) * s, y); ctx.lineTo(x + (d * 1.7 - 0.35) * s, y - h * s); ctx.lineTo(x + (d + 0.2) * s, y); }
  }
  ctx.fill();
}

export function drawField(r, time) {
  const { ctx } = r, t = reduced() ? 0.6 : time, run = t * SPEED, { x0, x1 } = view;
  // a small hop now and then
  const c = mod(t, 3.4), hop = c < 0.5 ? Math.sin((c / 0.5) * Math.PI) * 5 : c < 0.75 ? Math.sin(((c - 0.5) / 0.25) * Math.PI) * 1.6 : 0;
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, FIELD_Y, x1 - x0, H - FIELD_Y); ctx.clip();
  tufts(ctx, FIELD_Y + 7, 6, 7, 0.6, run, DEEP);
  r.band(FIELD_Y + 6, H, LIGHT);
  // mown stripes, wider in front
  ctx.fillStyle = DARK;
  ctx.beginPath();
  const top = FIELD_Y + 6, first = Math.floor((run + (x0 - BALL.x) / near(top)) / STRIPE) - 1, last = Math.ceil((run + (x1 - BALL.x) / near(top)) / STRIPE) + 1;
  for (let n = first; n <= last; n++) {
    if (mod(n, 2)) continue;
    const a = n * STRIPE - run, b = a + STRIPE;
    ctx.moveTo(at(a, top), top); ctx.lineTo(at(b, top), top); ctx.lineTo(at(b, H), H); ctx.lineTo(at(a, H), H);
  }
  ctx.fill();
  r.band(FIELD_Y + 6, 1, DEEP);
  r.band(FIELD_Y + 13, 1.6, '#eef8ea'); // the touchline
  tufts(ctx, 244, 4, 31, near(244), run, PALE);
  // the wind behind the ball
  ctx.fillStyle = WHITE;
  for (let i = 0; i < 6; i++) {
    const k = mod(t * 1.5 + noise(i + 3), 1), len = 26 + noise(i * 5) * 40, x = BALL.x - RAD - 5 - k * 60, y = BALL.y - 3 - i * 4.7;
    ctx.globalAlpha = 0.8 * (1 - k);
    ctx.beginPath(); ctx.moveTo(x, y - 0.8); ctx.lineTo(x - len, y); ctx.lineTo(x, y + 0.8); ctx.fill();
  }
  // its shadow, and blades that fly up where it has passed
  ctx.globalAlpha = 0.32; ctx.fillStyle = '#0c3a20';
  ctx.beginPath(); ctx.ellipse(BALL.x + 3, BALL.y, RAD * (1 - hop * 0.03), 3.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = DEEP;
  for (let i = 0; i < 7; i++) {
    const k = mod(t * 1.9 + i / 7, 1), x = BALL.x - 7 - k * (26 + noise(i) * 26), y = BALL.y - Math.sin(k * Math.PI) * (6 + noise(i + 9) * 13);
    ctx.globalAlpha = 1 - k * k;
    ctx.save(); ctx.translate(x, y); ctx.rotate(k * 7 + i); ctx.fillRect(-1.9, -0.6, 3.8, 1.2); ctx.restore();
  }
  ctx.globalAlpha = 1;
  const by = BALL.y - RAD - hop;
  football(r, BALL.x, by, RAD, run / RAD);
  // cel shading: it does not turn with the ball
  ctx.save();
  ctx.beginPath(); ctx.arc(BALL.x, by, RAD - 0.6, 0, 7); ctx.clip();
  ctx.fillStyle = INK; ctx.globalAlpha = 0.2;
  ctx.beginPath(); ctx.rect(BALL.x - 20, by - 20, 40, 40); ctx.arc(BALL.x - 3.4, by - 4, RAD, 0, 7, true); ctx.fill('evenodd');
  ctx.restore();
  tufts(ctx, H + 1, 9, 17, 1.35, run, DEEP); // in front of everything
  ctx.restore();
}
