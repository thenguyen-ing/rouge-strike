// How the grounds of the bosses look: the colours of the pitch, what lies on it and the weather over it (data/arenas.js).
import { W, H, view } from './renderer.js';
import { FIELD } from './turf.js';
import { px, py, SX, SY } from './pitch.js';
import { highTide } from '../engine/arena.js';
import { SIGHT } from '../data/arenas.js';

// base + stripe of the grass, and the lines
export const SKIN = {
  rain: { base: '#1d5f45', stripe: '#1a5740', line: '#a9c9bd' },
  quake: { base: '#7a6138', stripe: '#715932', line: '#e3d3ac' },
  lava: { base: '#3b2a2c', stripe: '#342426', line: '#d99a6a' },
  snow: { base: '#b9d3e2', stripe: '#abc8da', line: '#4d7f9e' },
  fog: { base: '#3a5a52', stripe: '#35534b', line: '#9db5ac' },
  ocean: { base: '#c9b47a', stripe: '#c0aa6f', line: '#fff6d8' },
  space: { base: '#23264a', stripe: '#1f2242', line: '#8f9bff' },
};
const calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const noise = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// on the ground, under the players
export function drawGround(r, m, t) {
  const { ctx } = r;
  if (m.arena === 'lava') {
    for (const q of m.pools ?? []) {
      const pulse = 1 + Math.sin(t * 2.5 + q.x) * 0.05;
      for (const [k, c] of [[1.12, '#1d1113'], [1, '#d8401c'], [0.7, '#ff8a2a'], [0.35, '#ffd86a']]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(px(q.x), py(q.y), q.r * SX * k * pulse, q.r * SY * k * pulse, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (m.arena === 'quake') {
    ctx.strokeStyle = '#3f3018'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 6; i++) {
      let x = noise(i) * W, y = 24 + noise(i + 9) * 150;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) ctx.lineTo(x += 5 + noise(i * 7 + k) * 9, y += (noise(i * 11 + k) - 0.5) * 14);
      ctx.stroke();
    }
  } else if (m.arena === 'snow') {
    ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 1;
    for (let i = 0; i < 16; i++) { const x = noise(i) * W, y = 22 + noise(i + 31) * 155; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14, y - 5); ctx.stroke(); }
  } else if (m.arena === 'ocean' && highTide(m)) {
    r.rect(FIELD.x0, -60, FIELD.x1 - FIELD.x0, H + 120, 'rgba(40,140,180,0.55)');
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
    for (let y = 26; y < 180; y += 17) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 12) ctx.lineTo(x, y + Math.sin(x * 0.06 + t * 1.6 + y) * 2.2);
      ctx.stroke();
    }
  } else if (m.arena === 'space') {
    for (let i = 0; i < 40; i++) r.rect(noise(i) * W, noise(i + 50) * 186, 1, 1, i % 4 ? '#ffffff66' : '#ffffffcc');
  } else if (m.arena === 'rain') {
    ctx.fillStyle = 'rgba(160,200,215,0.18)';
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(noise(i) * W, 28 + noise(i + 5) * 145, 12 + noise(i + 7) * 16, 4, 0, 0, Math.PI * 2); ctx.fill(); }
  }
}

// in the air: over the players, under the scoreboard and the panels
export function drawWeather(r, m, t) {
  const { ctx } = r, T = calm ? 0 : t, many = (n) => n * view.w / W; // as thick on a long screen
  if (m.arena === 'rain') {
    ctx.strokeStyle = 'rgba(210,230,240,0.4)'; ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < many(70); i++) { const y = ((noise(i) + T * (1.5 + noise(i + 3))) % 1) * 200 - 10, x = view.x0 + noise(i + 40) * (view.w + 60) - y * 0.22; ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 9); }
    ctx.stroke();
  } else if (m.arena === 'snow') {
    for (let i = 0; i < many(45); i++) { const y = ((noise(i) + T * (0.1 + noise(i + 3) * 0.12)) % 1) * 190; r.circle(view.x0 + noise(i + 40) * view.w + Math.sin(T + i) * 6, y, 0.8 + noise(i + 8), '#ffffffdd'); }
  } else if (m.arena === 'lava') {
    for (let i = 0; i < many(26); i++) { const k = (noise(i) + T * (0.1 + noise(i + 3) * 0.15)) % 1; ctx.globalAlpha = 1 - k; r.rect(view.x0 + noise(i + 40) * view.w + Math.sin(T * 2 + i) * 4, 188 - k * 180, 1.4, 1.4, '#ffb04a'); }
    ctx.globalAlpha = 1;
  } else if (m.arena === 'fog') {
    const x = px(m.f.ball.x), y = py(m.f.ball.y), R = SIGHT * SX, g = ctx.createRadialGradient(x, y, R * 0.45, x, y, R * 1.15);
    g.addColorStop(0, 'rgba(196,208,204,0)'); g.addColorStop(1, 'rgba(196,208,204,0.78)');
    ctx.fillStyle = g; ctx.fillRect(FIELD.x0, -60, FIELD.x1 - FIELD.x0, H + 120);
  }
}
