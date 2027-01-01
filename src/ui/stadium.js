// The ground around the pitch: stands, fans, boards, floodlights and the mood of it all. It only reads the match
// and it is painted under the players, so it can neither change the game nor cover anybody.
// The fans are rows cut into blocks out of one bitmap; a block hops as one, which keeps a full house cheap.
import { accent, OPP } from './theme.js';
import { FONT, view as screen } from './renderer.js';
import { layer, bitmap, smooth, noise, mix, shade } from './layers.js';
import { FIELD } from './turf.js';

const TAU = Math.PI * 2;
const { x0: X0, y0: Y0, x1: X1, y1: Y1 } = FIELD, WIDE = X1 - X0;
const BOARD = { y: 12.2, h: 6.2, n: 10 }, CELL = WIDE / BOARD.n; // the boards along the far touchline
const SIDE = { left: -12, right: 492 }; // the stands behind the goals begin here
const SEAT = 5.5, BLOCK = 44, ROW_H = 10, ROWS = 4; // a fan, a block of 8 fans, a row in the bitmap, different rows
const TOP = [-23, -17.6, -12.2, -6.8, -1.4, 4, 9.4]; // feet of the rows behind the far boards
const AWAY_END = 330; // from here on the far stand belongs to the visitors
const ADS = ['Half Volley', 'Boot Room', 'Rogue Strikers', 'Top Corner Tea', 'Extra Time'];
const calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (k) => Math.max(0, Math.min(1, k));

// How much an exchange lifts the fans: [those of the side that had the ball, the others]
const MOOD = {
  shot_goal: [1, 0], shot_saved: [0.55, 0.6], shot_rebound: [0.7, 0.45], shot_blocked: [0.4, 0.45], shot_miss: [0.6, 0.35],
  dribble_ok: [0.35, 0], dribble_fail: [0, 0.35], wall_ok: [0.35, 0], tackled: [0, 0.35], gk_clear: [0, 0.4], foul: [0.45, 0.25],
};
export function moodOf(res) {
  const [own, others] = MOOD[res.outcome] ?? [0, 0], k = res.skillId ? 1.25 : 1;
  return res.side === 'home' ? { home: Math.min(1, own * k), away: others } : { home: others, away: Math.min(1, own * k) };
}

export class Stadium {
  constructor() {
    this.up = { home: 0, away: 0 }; // 0 seated .. 1 on their feet, arms in the air
    this.phase = 0;
    this.t = 0;
    this.goal = null; // { side, age } while a goal is being celebrated
    this.seen = null; // the exchange they have already reacted to
  }

  // `an` = the running animation, `open` = its result must not be known yet
  update(dt, m, an, open) {
    this.t += dt;
    for (const s of ['home', 'away']) {
      // a quiet murmur, and people lean forward when their team comes near the goal
      const x = m.f?.ball?.x ?? 50, p = s === 'home' ? x : 100 - x;
      const rest = m.poss === s && !an ? 0.3 * clamp01((p - 62) / 25) : 0;
      this.up[s] += (rest - this.up[s]) * (1 - Math.exp(-dt * (this.goal ? 0.25 : 0.9)));
    }
    if (an && !open && this.seen !== an.res) {
      this.seen = an.res;
      const mood = moodOf(an.res);
      for (const s of ['home', 'away']) this.up[s] = Math.max(this.up[s], mood[s]);
      if (an.res.goal) this.goal = { side: an.res.side, age: 0 };
    }
    if (this.goal && (this.goal.age += dt) > 9) this.goal = null;
    this.phase += dt * (1.6 + 7 * Math.max(this.up.home, this.up.away));
  }

  get party() { return this.goal ? clamp01(1.25 - this.goal.age / 7) : 0; }
  get color() { return this.goal?.side === 'away' ? OPP : accent(); }

  // the stands without anybody on them
  stands(r, skin) { const tone = skin ? mix(skin.base, '#131a26', 0.8) : '#18202c'; return layer(r, 'stands', tone, X0, Y0, WIDE, Y1 - Y0, (c) => paintStands(c, tone)); }

  // stands, fans, boards. `view` = the camera, to leave out what it cannot see.
  draw(r, view, skin) {
    const { x0, x1 } = view.x1 ? view : screen, left = view.x + (x0 - view.cx) / view.z, right = view.x + (x1 - view.cx) / view.z; // (card mode shows it in a box of its own)
    const seesLeft = left < SIDE.left + 8, seesRight = right > SIDE.right - 8;
    if (!this.stands(r, skin)) return;
    this.fans(r, view, left, right, seesLeft, seesRight);
    this.boards(r);
    if (this.party > 0 || this.up.home + this.up.away > 0.9) this.flashes(r);
  }

  fans(r, view, left, right, seesLeft, seesRight) {
    const mine = accent(), e = bitmap(r, 'fans', mine, 0, 0, WIDE, ROW_H * ROWS * 2, (c) => paintFans(c, mine));
    if (!e) return;
    const { ctx } = r, { img, s } = e;
    const block = (x, y, w, row, from, side, k) => {
      const u = this.up[side], hop = calm ? 0 : Math.abs(Math.sin(this.phase + k * 1.7)) * (0.35 + 3 * u * u);
      const cheer = u > 0.28 + noise(k * 3.1 + Math.floor(this.t * 1.5)) * 0.5; // not everybody at once
      const sy = (row % ROWS + (cheer ? ROWS : 0)) * ROW_H;
      ctx.drawImage(img, from * s, sy * s, w * s, ROW_H * s, x, y - ROW_H - hop, w, ROW_H);
    };
    smooth(ctx, () => {
      TOP.forEach((y, row) => {
        for (let i = 0; i < WIDE / BLOCK; i++) {
          const x = X0 + i * BLOCK;
          if (x < right && x + BLOCK > left) block(x, y, BLOCK, row, i * BLOCK, x < AWAY_END ? 'home' : 'away', i + row * 5);
        }
      });
      if (view.y + (208 - view.cy) / view.z > 192) { // the near stand, seen from behind: heads against the light
        for (const [row, y] of [[0, 202], [1, 209], [2, 216], [3, 223]]) for (let i = 0; i < WIDE / BLOCK; i++) block(X0 + i * BLOCK, y, BLOCK, row, i * BLOCK, 'home', i * 2 + row * 3);
        ctx.fillStyle = 'rgba(8,12,18,0.6)'; ctx.fillRect(X0, 191.4, WIDE, Y1 - 191.4);
      }
      const w = SEAT * 14;
      for (let y = 6, k = 0; y < 190; y += 6.2, k++) {
        // both ends are shared, so there is always somebody to cheer behind the goal
        const far = y < 100, L = far ? 'home' : 'away', R = far ? 'away' : 'home';
        for (const q of [0, 1]) { // the second one is only seen on a screen longer than 16:9
          if (seesLeft && SIDE.left - w * q > left) block(SIDE.left - w * (q + 1), y, w, k + q, L === 'home' ? w * q : WIDE - w * (q + 1), L, k + q * 17);
          if (seesRight && SIDE.right + w * q < right) block(SIDE.right + w * q, y, w, k + 1 + q, R === 'home' ? w * q : WIDE - w * (q + 1), R, k + 40 + q * 17);
        }
      }
    });
    // big flags over the heads, slow while the game is quiet
    for (const [x, y, side, c, d] of [[-44, 40, 'home', mine, 1], [-34, 150, 'away', OPP, -1], [286, 6, 'home', mine, 1], [446, 6, 'away', OPP, -1], [524, 62, 'away', OPP, 1], [534, 150, 'home', mine, -1]]) {
      if (x + 20 < left || x - 20 > right) continue;
      const u = this.up[side], q = calm ? 0.3 : Math.sin(this.phase * 0.55 + x), sway = q * (0.12 + u * 0.3);
      ctx.save(); ctx.translate(x, y); ctx.rotate(sway * d); ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#c9cfd4'; ctx.fillRect(-0.4, -15, 0.8, 15);
      ctx.fillStyle = shade(c, -0.18); ctx.beginPath(); ctx.moveTo(0, -15);
      ctx.quadraticCurveTo(d * 6, -17 + q * 2, d * 13, -14.5 - q); ctx.lineTo(d * 13, -7.5 - q); ctx.quadraticCurveTo(d * 6, -9 + q * 2, 0, -7.5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(d * 6, -11.8 + q, 1.8, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  // Boards along the far side: they slide on to the next advert now and then, and run in the scorer's colour after a goal.
  boards(r) {
    const { ctx } = r, { y, h } = BOARD, party = this.party > 0.15;
    ctx.fillStyle = 'rgba(0,10,6,0.35)'; ctx.fillRect(X0, y + h, WIDE, 2);
    if (party) {
      const c = this.color, d = this.goal.side === 'home' ? 1 : -1, off = calm ? 0 : (((this.t * 60 * d) % 24) + 24) % 24;
      ctx.fillStyle = shade(c, -0.55); ctx.fillRect(X0, y, WIDE, h);
      ctx.fillStyle = c; ctx.beginPath();
      for (let x = X0 - 24 + off; x < X1; x += 24) { ctx.moveTo(x, y); ctx.lineTo(x + 10, y); ctx.lineTo(x + 10 + d * 5, y + h / 2); ctx.lineTo(x + 10, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x + d * 5, y + h / 2); ctx.closePath(); }
      ctx.fill();
    } else {
      const font = !!document.fonts?.check?.('700 12px "Barlow Condensed"'); // painted again once the letters are there
      const e = bitmap(r, 'boards', `${accent()}${font}`, 0, 0, WIDE, h, (c) => paintBoards(c, accent()));
      const every = 11, turn = this.t / every, k = clamp01((turn % 1) * every / 1.2), slide = calm ? 0 : CELL * ((Math.floor(turn) + (turn < 1 ? 0 : k * k * (3 - 2 * k) - 1)) % BOARD.n);
      smooth(ctx, () => { for (const x of [X0 - slide, X0 - slide + WIDE, X0 - slide - WIDE]) if (x < X1 && x + WIDE > X0) ctx.drawImage(e.img, x, y, WIDE, h); });
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(X0, y, WIDE, 0.5);
  }

  flashes(r) { // cameras in the crowd
    const tick = Math.floor(this.t * 9), k = Math.max(this.party, (this.up.home + this.up.away) / 2);
    for (let i = 0; i < 7 * k; i++) {
      const u = noise(tick * 3.7 + i * 11), top = i % 3 === 0, x = top ? X0 + u * WIDE : i % 2 ? SIDE.left - 4 - u * 60 : SIDE.right + 4 + u * 60, y = top ? 1 + noise(tick + i) * 6 : 8 + noise(tick + i) * 176;
      r.ctx.fillStyle = 'rgba(255,255,255,0.9)';
      r.ctx.fillRect(x - 2, y - 0.3, 4, 0.6); r.ctx.fillRect(x - 0.3, y - 2, 0.6, 4);
    }
  }

  // Light and air over the grass, still under the players: beams, lamps, dust in the light, the party after a goal.
  // `box` = the part that is seen: then the light is one picture that is kept and only its strength breathes.
  atmosphere(r, natural, box = null) {
    const { ctx } = r, t = calm ? 0 : this.t, party = this.party;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const breathe = 1 + Math.sin(t * 0.7) * 0.08;
    ctx.globalAlpha = breathe / 1.08;
    const kept = box && layer(r, 'light', '', box.x, box.y, box.w, box.h, (c) => { c.globalCompositeOperation = 'lighter'; lamps(c, 1.08); c.globalCompositeOperation = 'source-over'; });
    ctx.globalAlpha = 1;
    if (!kept) lamps(ctx, breathe);
    if (party > 0) { // coloured lights sweep the pitch
      const c = this.color, rgb = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join();
      for (const [x, d] of [[-8, 1], [488, -1]]) for (const q of [0, 2.4]) beam(ctx, x, 2, x + d * (200 + Math.sin(t * 1.7 + q) * 150), 200, 30, rgb, 0.24 * party);
    }
    if (natural && !calm) for (let i = 0; i < 18; i++) { // midges and grass dust drifting through the light
      const x = ((noise(i) * 520 + t * (3 + noise(i + 9) * 5)) % 520) - 20, y = 24 + noise(i + 31) * 146 + Math.sin(t * 0.8 + i * 2) * 5;
      ctx.fillStyle = `rgba(255,255,214,${0.1 + 0.16 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 1.9))})`;
      ctx.fillRect(x, y, 0.9, 0.9);
    }
    ctx.restore();
    if (this.goal && !calm) this.paper(ctx);
  }

  paper(ctx) { // thrown from the stands; it lands on the grass and is gone before it gets in the way
    const { age } = this.goal, colors = [this.color, '#ffffff', shade(this.color, 0.4)];
    for (let i = 0; i < 60; i++) {
      const start = noise(i) * 1.6, fall = 1.6 + noise(i + 5) * 1.6, u = (age - start) / fall;
      if (u < 0 || age > 8) continue;
      const k = Math.min(1, u), land = 24 + noise(i + 77) ** 1.6 * 146, x = screen.x0 + noise(i + 33) * screen.w + Math.sin(k * 7 + i) * 5 * (1 - k * 0.4), y = -8 + (land + 8) * k;
      ctx.globalAlpha = 0.75 * clamp01((8 - age) / 2);
      ctx.fillStyle = colors[i % 3];
      const w = u < 1 ? Math.abs(Math.cos(age * 7 + i)) * 2 + 0.4 : 1.8;
      ctx.fillRect(x - w / 2, y, w, 1.2);
    }
    ctx.globalAlpha = 1;
  }
}

function lamps(ctx, breathe) { // the lamps and their beams
  for (const [x, d] of [[-8, 1], [488, -1]]) {
    beam(ctx, x, 2, x + d * 190, 196, 46, '255,255,225', 0.075 * breathe);
    beam(ctx, x, 2, x + d * 330, 150, 34, '255,255,225', 0.05 * breathe);
    const g = ctx.createRadialGradient(x, 2, 0, x, 2, 34);
    g.addColorStop(0, `rgba(255,255,235,${0.6 * breathe})`); g.addColorStop(0.25, 'rgba(255,255,220,0.2)'); g.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 34, -32, 68, 68);
  }
}

function beam(ctx, x, y, tx, ty, w, rgb, a) {
  const g = ctx.createLinearGradient(x, y, tx, ty), l = Math.hypot(tx - x, ty - y), nx = -(ty - y) / l * w, ny = (tx - x) / l * w;
  g.addColorStop(0, `rgba(${rgb},${a / 4})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  for (const k of [1.15, 0.85, 0.58, 0.3]) { ctx.beginPath(); ctx.moveTo(x, y - 1); ctx.lineTo(tx + nx * k, ty + ny * k); ctx.lineTo(tx - nx * k, ty - ny * k); ctx.fill(); } // soft edges
}

// ---- the still pictures -------------------------------------------------------------------------------

function paintStands(c, tone) { // everything but the grass; the middle stays transparent
  const step = (x, y, w, h, i) => { c.fillStyle = shade(tone, 0.03 + (i % 2) * 0.045); c.fillRect(x, y, w, h); };
  for (let y = -28.4, i = 0; y < 11; y += 5.4, i++) step(X0, y - 5.4, WIDE, 5.4, i);
  for (const [x, w] of [[X0, SIDE.left - X0], [SIDE.right, X1 - SIDE.right]]) {
    for (let y = 10, i = 0; y < Y1; y += 6.2, i++) step(x, y, w, 6.2, i);
    c.fillStyle = shade(tone, 0.2); // stairs
    for (const y of [52, 146]) for (let q = 0; q < w; q += 3) c.fillRect(x + q, y, 1.6, 5);
  }
  c.fillStyle = shade(tone, 0.2);
  for (const x of [-110, 22, 154, 286, 418, 550]) for (let y = Y0; y < 11; y += 2.7) c.fillRect(x - 1.6, y, 3.2, 1.3);
  // a rail in front of the seats
  c.fillStyle = shade(tone, 0.45); c.fillRect(X0, 11.2, WIDE, 0.6);
  // boards behind the goals, seen from the side: plain blocks of colour
  const blocks = ['#e9ece4', '#c9493c', '#e2b23c', '#2f5fae', '#e9ece4', '#2f8a5a'];
  for (const [x, d] of [[SIDE.left, 1], [SIDE.right, -1]]) {
    for (let y = 10, i = 0; y < Y1; y += 22, i++) { c.fillStyle = shade(blocks[i % 6], -0.22); c.fillRect(d > 0 ? x : x - 3.6, y, 3.6, 21.4); }
    c.fillStyle = 'rgba(0,10,6,0.35)'; c.fillRect(d > 0 ? x + 3.6 : x - 5.6, 10, 2, Y1);
  }
  // near side: the backs of the boards, with their light spilling over the top
  c.fillStyle = 'rgba(255,255,225,0.16)'; c.fillRect(X0, 183.2, WIDE, 1.2);
  c.fillStyle = shade(tone, -0.45); c.fillRect(X0, 184.4, WIDE, Y1 - 184.4);
  c.fillStyle = '#121a1c'; c.fillRect(X0, 184.4, WIDE, 7);
  c.fillStyle = '#4a575a'; c.fillRect(X0, 184.4, WIDE, 0.6);
  for (let x = X0; x < X1; x += 22) { c.fillStyle = '#2a3538'; c.fillRect(x, 185, 0.8, 6.4); }
  // two lamp masts on the far corners
  for (const x of [-8, 488]) {
    c.fillStyle = '#39434d'; c.fillRect(x - 1, 2, 2, 10);
    c.fillStyle = '#232b33'; c.fillRect(x - 9, -5, 18, 10);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(x - 6.4 + i * 4.3, -2.4 + j * 4.6, 1.6, 0, TAU); c.fill(); }
  }
}

const COATS = ['#5d6675', '#7a6a5a', '#8a8f99', '#4b5a52', '#6d5570', '#a39a86', '#3f4a63'];
const FACES = ['#e8c09a', '#c98f66', '#8a5a3c', '#f0d0b0', '#6d4630'];

function paintFans(c, mine) { // ROWS rows sitting, then the same people with their arms up
  for (let up = 0; up < 2; up++) for (let row = 0; row < ROWS; row++) for (let i = 0; i < WIDE / SEAT; i++) {
    const id = row * 191 + i, x = (i + 0.5) * SEAT + (noise(id) - 0.5) * 1.1, y = (up * ROWS + row + 1) * ROW_H - noise(id + 40) * 0.5;
    if (noise(id + 11) < 0.05) continue; // an empty seat
    const club = X0 + x < AWAY_END ? mine : OPP, shirt = noise(id + 3) < 0.62 ? shade(club, -0.12 - noise(id + 4) * 0.25) : COATS[Math.floor(noise(id + 5) * 7)], skin = FACES[Math.floor(noise(id + 6) * 5)];
    if (up) {
      c.strokeStyle = skin; c.lineWidth = 0.9; c.lineCap = 'round'; c.beginPath();
      for (const q of [-1, 1]) { c.moveTo(x + q * 1.6, y - 3.4); c.lineTo(x + q * (2 + noise(id + q) * 0.5), y - 7 - noise(id + 20 + q) * 1.6); }
      c.stroke();
    }
    c.fillStyle = shirt; c.beginPath(); c.moveTo(x - 2.2, y); c.lineTo(x - 2, y - 3); c.quadraticCurveTo(x, y - 4.8, x + 2, y - 3); c.lineTo(x + 2.2, y); c.fill();
    c.fillStyle = skin; c.beginPath(); c.arc(x, y - 5.4, 1.4, 0, TAU); c.fill();
    c.fillStyle = noise(id + 8) < 0.2 ? shade(club, 0.1) : ['#1d1a1c', '#3a2a20', '#6b4a2a', '#8d8d90'][Math.floor(noise(id + 9) * 4)];
    c.beginPath(); c.arc(x, y - 5.7, 1.5, Math.PI, 0); c.fill();
    if (up && noise(id + 15) < 0.18) { c.fillStyle = club; c.fillRect(x - 2.6, y - 9, 5.2, 1.3); c.fillStyle = '#ffffff'; c.fillRect(x - 0.8, y - 9, 1.6, 1.3); } // a scarf held up
  }
  // the stands lie in the half dark: the crowd must stay behind the game
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = 'rgba(12,18,30,0.42)'; c.fillRect(0, 0, WIDE, ROW_H * ROWS * 2);
  c.globalCompositeOperation = 'source-over';
}

function paintBoards(c, mine) {
  const looks = [['#eef0ea', '#16201b'], [shade(mine, -0.25), '#ffffff'], ['#16201b', '#eef0ea'], ['#e3b545', '#2a1f08'], ['#24508c', '#ffffff']];
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < BOARD.n; i++) {
    const [bg, ink] = looks[i % 5], x = i * CELL;
    c.fillStyle = shade(bg, -0.12); c.fillRect(x, 0, CELL + 0.5, BOARD.h);
    c.fillStyle = ink; c.globalAlpha = 0.85;
    c.font = `700 5.6px ${FONT}`;
    c.fillText(ADS[i % 5], x + CELL / 2 + 4, BOARD.h / 2 + 0.3);
    const w = c.measureText(ADS[i % 5]).width / 2; // a small mark in front of the name
    const mx = x + CELL / 2 - w - 1.5, my = BOARD.h / 2;
    c.beginPath();
    if (i % 5 === 0) c.arc(mx, my, 1.8, 0, Math.PI); else if (i % 5 === 1) c.rect(mx - 1.5, my - 1.5, 3, 3); else if (i % 5 === 2) { c.moveTo(mx - 2, my + 1.8); c.lineTo(mx, my - 2); c.lineTo(mx + 2, my + 1.8); } else if (i % 5 === 3) c.arc(mx, my, 1.7, 0, TAU); else { c.moveTo(mx - 1.6, my - 1.8); c.lineTo(mx + 1.8, my); c.lineTo(mx - 1.6, my + 1.8); }
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + CELL - 0.6, 0, 0.6, BOARD.h);
  }
}
