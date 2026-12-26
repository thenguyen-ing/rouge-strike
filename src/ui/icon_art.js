// Icons for skills, relics, coaches, perks, curses, tags and map nodes in the manga style of the players:
// ink outline, flat colour, one hard cel shadow, a pale edge around it so that it stands off the ink tile.
// Every icon is a function that draws into a 48x48 box with the pen `k` below; icons.js paints and keeps them.
import { INK, WHITE } from './theme.js';
import { ball } from './manga.js';

const PALE = '#f1f3ee', SHADE = 'rgba(38,18,58,0.34)';
const RED = '#e2463a', ORANGE = '#f0862e', GOLD = '#f2bf3c', GREEN = '#4fa565', DARK = '#2b6a48', BLUE = '#3f7fd6', SKY = '#8fd0ee';
const VIOLET = '#9a63cf', PINK = '#ea8fae', STEEL = '#aab4c0', IRON = '#667080', WOOD = '#9c6236', SKIN = '#f4cda6', NAVY = '#2b3358', BONE = '#efe9d6', TEAL = '#58c4a4';

// The pen. `s` = a solid (fill, shadow, outline), `f` = fill only, `l` = an ink line, `c` = a round solid,
// `fx` / `burst` = streaks and flashes behind the object, without the pale edge.
export function pen(ctx, bold, back) {
  const k = {
    s(d, color, { cut = 3, line = 2.3 } = {}) {
      const p = d instanceof Path2D ? d : new Path2D(d);
      ctx.fillStyle = color; ctx.fill(p);
      if (cut) {
        ctx.save(); ctx.clip(p);
        const q = new Path2D(); q.rect(-90, -90, 240, 240); q.addPath(p, new DOMMatrix([1, 0, 0, 1, cut, -cut]));
        ctx.fillStyle = SHADE; ctx.fill(q, 'evenodd'); ctx.restore();
      }
      if (line) { ctx.strokeStyle = INK; ctx.lineWidth = line * bold; ctx.stroke(p); }
    },
    f(d, color) { ctx.fillStyle = color; ctx.fill(new Path2D(d)); },
    l(d, w = 1.8, color = INK) { ctx.strokeStyle = color; ctx.lineWidth = w * bold; ctx.stroke(new Path2D(d)); },
    c(x, y, r, color, o) { const p = new Path2D(); p.arc(x, y, r, 0, Math.PI * 2); k.s(p, color, o); },
    dot(x, y, r, color = INK) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); },
    ball(x, y, r, rot = 0.3) { ball(ctx, x, y, r, rot, 2 * bold); },
    star(x, y, r, color = GOLD, o = { cut: 0, line: 1.6 }) { k.s(starPath(x, y, r, 5, 0.45), color, o); },
    shine(d) { k.l(d, 2, 'rgba(255,255,255,0.85)'); },
    at(x, y, rot, scale, draw) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, Math.abs(scale)); draw(); ctx.restore(); },
    fx(d, color, w = 2.6) { back.strokeStyle = color; back.lineWidth = w * Math.min(bold, 1.4); back.stroke(new Path2D(d)); },
    fill(d, color) { back.fillStyle = color; back.fill(new Path2D(d)); },
    burst(x, y, r, color, n = 11) { back.fillStyle = color; back.fill(starPath(x, y, r, n, 0.62)); },
  };
  return k;
}
function starPath(x, y, r, n, inner) {
  const p = new Path2D();
  for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI - Math.PI / 2, q = i % 2 ? r * inner : r; p[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
  p.closePath();
  return p;
}

// ---- motifs ----
const boot = (k, color, sole = WHITE) => {
  k.s('M8 8 Q15 11 22 7 L25 17 Q31 23 39 25 Q46 28 44 37 L6 37 Q3 24 8 8Z', color);
  k.s('M5 35 L45 35 L43.5 40 L6.5 40Z', sole, { cut: 0 });
  for (const x of [9, 17, 31, 38]) k.f(`M${x} 40h4v4h-4z`, PALE);
  k.l('M24 17 L18 20 M27 21 L21 24.5 M31 23.5 L26 28'); k.l('M10 31 L14 18 M15.5 32 L19 24', 2.4, WHITE);
};
const glove = (k, color, cuff = WHITE) => {
  k.s('M14 40 L14 30 Q6 25 4.5 17 Q5 13 9 15 L14 21 L12.5 8 Q14 4 18 6.5 L20 17 L21 5 Q24 1.5 27.5 5 L27.5 17 L31 6.5 Q34.5 4 36 8 L34 21 L38 13.5 Q42 11.5 43 16 Q41 25 35 31 L35 40Z', color);
  k.s('M12.5 35 L36.5 35 L36.5 45 L12.5 45Z', cuff);
  k.l('M17 28 Q24 23 31 27 M20.5 17 L20.5 21 M27.5 17 L27.5 21'); k.l('M17 40 L32 40', 2.2, color);
};
const eye = (k, iris) => {
  k.s('M2 25 Q22 3 46 23 Q27 44 2 25Z', WHITE, { cut: 0 });
  k.f('M4 24 Q22 5 45 22 Q24 13 4 24Z', 'rgba(50,40,90,0.3)');
  k.c(25, 24, 10, iris, { cut: 4 }); k.dot(25, 24.5, 4.6); k.dot(28.5, 20, 3, WHITE); k.dot(21, 28.5, 1.4, WHITE);
  k.l('M2 25 Q22 2 46 23', 4.2);
};
const flame = (k, a, b, c = null) => {
  k.s('M25 2 Q26 11 34 16 Q42 23 40 33 Q37 46 24 46 Q10 46 8 33 Q7 25 13 17 Q15 23 19 24 Q16 11 25 2Z', a);
  k.f('M26 19 Q34 27 33 35 Q31 43 24 43 Q15 43 15 35 Q15 30 19 27 Q22 30 24 29 Q24 24 26 19Z', b);
  if (c) k.f('M25 30 Q29 35 28 38 Q27 42 24 42 Q20 42 20 38 Q20 35 25 30Z', c);
};
const wall = (k, a, b) => {
  k.s('M4 9 L44 9 L44 42 L4 42Z', a);
  k.f('M17 9h14v11h-14z M4 20h9v11h-9z M29 20h15v11h-15z M17 31h14v11h-14z', b);
  k.l('M4 20 H44 M4 31 H44 M17 9 V20 M31 9 V20 M13 20 V31 M29 20 V31 M17 31 V42 M31 31 V42', 2);
};
const coin = (k, x, y, r) => { k.c(x, y, r, GOLD); k.l(`M${x - r * 0.62} ${y} A${r * 0.62} ${r * 0.62} 0 1 1 ${x + r * 0.62} ${y} A${r * 0.62} ${r * 0.62} 0 1 1 ${x - r * 0.62} ${y}`, 1.6, '#a8741a'); };
const shirt = (k, color, trim) => {
  k.s('M16 6 L4 13 L8 24 L13 22 L13 43 L35 43 L35 22 L40 24 L44 13 L32 6 Q24 12 16 6Z', color);
  k.s('M16 6 L20 14 L24 10 L28 14 L32 6 Q24 11 16 6Z', trim, { cut: 0, line: 1.8 }); k.l('M13 22 L14 17 M35 22 L34 17');
};
const crown = (k, color, gem) => {
  k.s('M6 38 L3 14 L14 24 L24 7 L34 24 L45 14 L42 38Z', color); k.s('M6 35 L42 35 L41 43 L7 43Z', color, { cut: 2 });
  for (const [x, y] of [[3.5, 13], [24, 6], [44.5, 13]]) k.c(x, y, 3, gem, { cut: 0, line: 1.8 });
  k.s('M24 22 L29 28 L24 34 L19 28Z', gem, { cut: 0, line: 1.8 });
};
const paper = (k) => k.s('M9 4 L33 4 L40 11 L40 45 L9 45Z', WHITE);
const lines = (k, ys, x0 = 14, x1 = 34) => k.l(ys.map((y) => `M${x0} ${y} H${x1}`).join(' '), 2, '#8a94a2');
const globe = (k) => { k.c(24, 24, 20, BLUE, { cut: 5 }); k.f('M11 12 Q20 6 25 9 L22 16 L27 20 L21 27 L16 22 L8 23 Q7 17 11 12Z M30 22 L41 19 Q43 28 36 36 L31 34 L33 28Z M16 32 L23 33 L22 41 Q16 38 16 32Z', GREEN); k.l('M4.5 24 H43.5 M24 4 Q10 24 24 44 M24 4 Q38 24 24 44', 1.1); k.c(24, 24, 20, 'rgba(0,0,0,0)', { cut: 0 }); };
const arrow = (k, d, head, color) => { k.l(d, 8); k.l(d, 4.6, color); k.s(head, color, { cut: 0 }); };
const signed = (k) => k.star(8, 8, 7.5, GOLD); // signature skills carry a gold star
const slider = (k, color, sock) => { // a leg sweeping over the turf
  k.s('M1 14 L10 8 L27 22 L22 32Z', sock); k.l('M8 19 L14 12 M12 23 L18 16', 2.6, WHITE);
  k.at(20, 18, 0.32, 0.56, () => { k.s('M2 6 L14 2 Q24 14 38 16 Q46 19 44 28 L6 28 Q0 18 2 6Z', color); k.s('M4 27 L45 27 L44 33 L6 33Z', WHITE, { cut: 0 }); });
  k.fx('M2 43 H20 M26 45 H44 M4 37 H13', GREEN); k.fill('M36 40 L40 31 L41 39 L47 35 L44 44 L34 44Z', GREEN);
};

const ART = {
  // ---- relics ----
  lucky_boots: (k) => { boot(k, GREEN); for (const a of [0, 1, 2, 3]) k.at(37, 11, a * 1.57 + 0.4, 1, () => k.s('M0 0 Q-6 -3 -3 -8 L0 -6.5 L3 -8 Q6 -3 0 0Z', TEAL, { cut: 0, line: 1.6 })); },
  magic_whistle: (k) => {
    k.fx('M5 9 L10 14 M15 3 L17 10 M3 20 L9 21', GOLD, 3);
    k.s('M15 15 L45 11 L46 20 L33 23 Q35 42 20 43 Q6 42 6 29 Q7 18 15 15Z', STEEL); k.s('M27 13.5 L35 12.5 L35.5 18 L29 19Z', INK, { cut: 0 }); k.c(20, 30, 6.5, NAVY, { cut: 0 }); k.dot(18.5, 32, 3, ORANGE); k.shine('M11 25 Q12 20 17 19');
  },
  shin_guards: (k) => { k.at(18, 25, -0.12, 1, () => guard(k)); k.at(33, 26, 0.12, 0.9, () => guard(k)); },
  armband: (k) => { k.s('M5 13 Q24 20 43 13 L42 35 Q24 43 6 35Z', GOLD, { cut: 4 }); k.l('M5.5 18 Q24 25 42.5 18 M6 31 Q24 38 42 31', 2.6, RED); k.l('M29.5 25 Q24 20.5 20 25.5 Q18 31 24 33 Q27 33.5 30 31', 3.6); },
  golden_gloves: (k) => { glove(k, GOLD); k.fx('M44 2 V10 M40 6 H48', WHITE, 2); },
  scout_report: (k) => { paper(k); lines(k, [12, 18, 24], 14, 31); k.l('M29 31 L42 44', 7); k.l('M31 33 L41 43', 3.4, WOOD); k.c(24, 27, 10, SKY, { cut: 3 }); k.dot(24, 28, 3.4); k.shine('M18 26 Q19 21 24 20.5'); },
  energy_drink: (k) => { k.s('M13 8 L35 8 L38 13 L38 40 L34 45 L14 45 L10 40 L10 13Z', DARK); k.s('M13 4 L35 4 L36 9 L12 9Z', STEEL, { cut: 0 }); k.s('M27 12 L15 29 L23 29 L20 42 L34 23 L26 23 L30 12Z', GOLD, { cut: 0 }); },
  clipboard: (k) => { k.s('M7 7 L41 7 L41 45 L7 45Z', WOOD); k.s('M11 12 L37 12 L37 41 L11 41Z', WHITE, { cut: 0, line: 1.8 }); k.s('M17 3 L31 3 L33 12 L15 12Z', STEEL, { cut: 2 }); k.l('M15 20 L20 25 M20 20 L15 25', 2.4, RED); k.c(31, 34, 3, 'rgba(0,0,0,0)', { cut: 0, line: 2 }); k.l('M20 32 Q24 20 32 20 L28 17 M32 20 L29 24', 2, BLUE); },
  piggy_bank: (k) => { k.s('M12 36 L13 45 L19 45 L20 39 L31 39 L32 45 L38 45 L38 35Z', PINK); k.s('M13 15 L12 7 L20 12 Q31 9 38 17 L44 21 L45 30 L39 32 Q34 41 23 41 Q7 40 5 28 Q5 19 13 15Z', PINK, { cut: 4 }); k.l('M5 25 Q0 24 2 19', 2.4); k.dot(34, 21, 2); k.l('M42 24 V28', 2); k.l('M19 16 H29', 3); k.at(24, 7, 0, 1, () => coin(k, 0, 0, 5.5)); },
  glass_ball: (k) => { k.s('M12 38 L36 38 L40 46 L8 46Z', WOOD); k.c(24, 22, 18, SKY, { cut: 5 }); k.f('M18 14 L28 24 L22 27 L31 36 L20 29 L25 25Z', WHITE); k.l('M29 5 L26 13 L32 18 L28 25 L35 30 M26 13 L20 11 M32 18 L39 17', 1.8); k.shine('M11 22 Q11 14 17 10'); },
  dribble_gel: (k) => { k.s('M8 17 L40 17 L38 42 Q24 48 10 42Z', TEAL); k.s('M7 6 L41 6 L41 17 L7 17Z', NAVY); k.l('M14 8 V15 M21 8 V15 M28 8 V15 M35 8 V15', 1.6, STEEL); k.s('M17 25 Q24 20 31 25 L30 36 Q24 40 18 36Z', WHITE, { cut: 0, line: 1.8 }); k.ball(24, 30, 5); k.s('M36 17 Q44 17 43 26 Q43 31 40 31 Q37 30 38 25Z', TEAL, { cut: 0 }); },
  sports_drink: (k) => { k.c(24, 24, 20, ORANGE, { cut: 5 }); k.c(24, 24, 15.5, '#ffe3b0', { cut: 0, line: 0 }); for (let i = 0; i < 6; i++) k.at(24, 24, (i * Math.PI) / 3 + 0.2, 1, () => k.s('M0 -2.5 L5.5 -12 Q0 -15.5 -5.5 -12Z', ORANGE, { cut: 0, line: 1.2 })); k.s('M27 5 Q32 -2 41 3 Q36 11 27 5Z', GREEN, { cut: 2 }); },
  hot_streak: (k) => { flame(k, RED, ORANGE); k.ball(24, 34, 9); },
  sniper_scope: (k) => { k.c(24, 24, 20, IRON, { cut: 4 }); k.c(24, 24, 14.5, '#f08a74', { cut: 0 }); k.f('M12 20 L36 20 L36 32 L31 32 L31 24 L17 24 L17 32 L12 32Z', WHITE); k.l('M24 6 V20 M24 28 V42 M6 24 H20 M28 24 H42', 2.2); k.dot(24, 24, 2.4, RED); },
  last_gasp: (k) => { k.s('M24 44 Q3 30 4 16 Q6 5 16 6 Q22 7 24 13 Q26 7 32 6 Q42 5 44 16 Q45 30 24 44Z', RED, { cut: 4 }); k.shine('M9 17 Q10 11 15 11'); k.l('M2 25 H14 L18 17 L23 34 L28 21 L31 25 H46', 5.2); k.l('M2 25 H14 L18 17 L23 34 L28 21 L31 25 H46', 2.4, WHITE); },
  ghost_boots: (k) => { k.fx('M1 14 H10 M0 24 H8 M2 34 H10', SKY, 2.6); k.at(6, 2, 0, 0.92, () => { k.s('M8 8 Q15 11 22 7 L25 17 Q31 23 39 25 Q46 28 44 36 L41 43 L36 38 L31 44 L25 38 L19 44 L14 38 L8 43 L6 34 Q3 24 8 8Z', '#c4e6f4'); k.l('M24 17 L18 20 M27 21 L21 24.5 M31 23.5 L26 28'); k.dot(33, 31, 1.8); k.dot(39, 31, 1.8); }); },
  metronome: (k) => { k.s('M18 4 L30 4 L40 44 L8 44Z', WOOD, { cut: 4 }); k.s('M19 11 L29 11 L34 34 L14 34Z', BONE, { cut: 0, line: 1.8 }); k.l('M17 28 H20 M18 22 H21 M19 16 H21', 1.6); k.l('M24 36 L38 8', 3); k.s('M29 15 L36 18 L33 25 L26 22Z', GOLD, { cut: 0 }); k.c(24, 37, 3, GOLD, { cut: 0 }); k.fx('M42 4 Q47 10 45 17', WHITE); },
  second_wind: (k) => { k.l('M3 18 H28 Q38 18 37 11 Q35 5 29 8 M8 27 H38 Q46 28 45 35 Q42 41 36 37 M3 35 H22 Q29 36 28 41 Q26 45 21 43', 7.4); k.l('M3 18 H28 Q38 18 37 11 Q35 5 29 8 M3 35 H22 Q29 36 28 41 Q26 45 21 43', 4, SKY); k.l('M8 27 H38 Q46 28 45 35 Q42 41 36 37', 4, TEAL); },
  twelfth_man: (k) => {
    k.s('M3 46 Q3 31 12 30 Q21 31 21 46Z', BLUE); k.c(12, 24, 6.5, SKIN, { cut: 2 }); k.s('M27 46 Q27 31 36 30 Q45 31 45 46Z', GREEN); k.c(36, 24, 6.5, '#b87848', { cut: 2 });
    k.s('M13 46 Q13 26 24 25 Q35 26 35 46Z', RED); k.c(24, 19, 8, SKIN, { cut: 2 }); k.s('M15 18 Q14 8 24 8 Q34 8 33 18 Q29 13 24 14 Q19 13 15 18Z', INK, { cut: 0 }); k.f('M20 21 H28 Q27 27 24 27 Q21 27 20 21Z', '#4a0f1c');
    k.s('M2 2 L46 2 L46 9 L2 9Z', GOLD, { cut: 0 }); k.f('M10 2h6v7h-6z M21 2h6v7h-6z M32 2h6v7h-6z', RED); k.l('M2 2 H46 V9 H2Z', 2); k.l('M7 9 L9 30 M41 9 L39 30', 5); k.l('M7 9 L9 29', 2.6, SKIN); k.l('M41 9 L39 29', 2.6, '#b87848');
  },
  wild_card: (k) => { k.at(20, 25, -0.25, 1, () => k.s('M-12 -18 H12 V18 H-12Z', VIOLET)); k.at(27, 25, 0.16, 1, () => { k.s('M-13 -19 H13 V19 H-13Z', WHITE); k.star(0, 0, 10, GOLD, { cut: 2, line: 2 }); k.s('M-9 -16 L-7 -12.5 L-9 -9 L-11 -12.5Z M9 16 L11 12.5 L9 9 L7 12.5Z', RED, { cut: 0, line: 0 }); }); },
  hat_trick: (k) => { k.s('M12 7 Q24 2 36 7 L34 34 L14 34Z', NAVY, { cut: 5 }); k.s('M14 25 L34 25 L34 34 L14 34Z', RED, { cut: 0 }); k.s('M3 34 Q24 27 45 34 Q42 43 24 43 Q6 43 3 34Z', NAVY); for (const x of [16, 24, 32]) k.ball(x, 17 - (x === 24 ? 3 : 0), 4.6); },
  street_team: (k) => { wall(k, '#b05a3c', '#c46e4a'); k.ball(24, 26, 11); k.fx('M8 4 L14 7 M40 4 L34 7', WHITE); },
  lucky_coin: (k) => { k.fx('M4 8 Q2 24 8 38 M44 8 Q46 24 40 38', GOLD); coin(k, 24, 24, 18); k.s('M23 13 Q14 15 15 24 Q15 32 23 35Z', '#fbe39a', { cut: 0, line: 1.8 }); k.s('M25 13 Q34 15 33 24 Q33 32 25 35Z', '#fbe39a', { cut: 0, line: 1.8 }); k.l('M15 23 L12.5 26 L15.5 27 M33 23 L35.5 26 L32.5 27', 1.6); k.dot(19, 22, 1.6); k.dot(29, 22, 1.6); },
  goal_clause: (k) => { paper(k); lines(k, [12, 18, 24]); k.l('M14 37 Q17 30 19 36 Q21 40 25 34', 2, BLUE); k.at(36, 35, 0, 1, () => coin(k, 0, 0, 9.5)); k.ball(36, 35, 5.5); },
  compound_bank: (k) => { k.s('M24 3 L45 16 L45 20 L3 20 L3 16Z', BONE); k.c(24, 13, 3.6, GOLD, { cut: 0, line: 1.6 }); for (const x of [8, 20, 32]) k.s(`M${x} 20 h8 v18 h-8Z`, WHITE, { cut: 2.4 }); k.s('M3 37 L45 37 L46 45 L2 45Z', BONE); },
  cursed_idol: (k) => {
    k.burst(24, 23, 25, VIOLET, 12); k.s('M12 38 L36 38 L39 46 L9 46Z', WOOD); k.s('M12 6 L36 6 L41 20 L36 40 L12 40 L7 20Z', DARK, { cut: 5 });
    k.s('M10 16 L22 20 L20 26 L11 23Z M38 16 L26 20 L28 26 L37 23Z', RED, { cut: 0 }); k.s('M24 21 L28 30 L20 30Z', GREEN, { cut: 0, line: 1.8 }); k.s('M14 32 H34 L32 38 H16Z', BONE, { cut: 0, line: 1.8 }); k.l('M19 32 V38 M24 32 V38 M29 32 V38', 1.6); k.l('M16 11 H32 M24 7 V15', 2, GOLD);
  },

  // ---- coaches ----
  pep: (k) => { k.fx('M40 4 L46 1 M43 22 H48 M40 38 L46 42', GOLD, 3); k.s('M12 27 L19 27 L22 42 L14 42Z', NAVY); k.s('M4 17 L16 15 L38 4 L38 40 L16 30 L4 28Z', RED, { cut: 4 }); k.s('M36 4 Q45 22 36 40 Q31 22 36 4Z', WHITE, { cut: 0 }); k.l('M16 15 V30'); },
  tactician: (k) => { k.s('M3 6 L45 6 L45 40 L3 40Z', DARK); k.l('M3 6 H45 V40 H3Z', 3.4, WOOD); k.l('M3 6 H45 V40 H3Z', 1); k.l('M9 13 L15 19 M15 13 L9 19', 2.6, WHITE); k.l('M29.5 31 A5 5 0 1 0 39.5 31 A5 5 0 1 0 29.5 31', 2.4, WHITE); k.l('M12 32 Q18 18 30 17 L26 13 M30 17 L27 22', 2.6, GOLD); },
  mind: (k) => { k.burst(24, 24, 25, VIOLET, 14); eye(k, VIOLET); k.l('M10 7 L13 12 M24 2 V8 M38 7 L35 12', 2.4, GOLD); },
  decoy: (k) => { k.at(30, 19, 0.2, 0.8, () => k.s('M-18 -17 Q0 -23 18 -17 Q18 13 0 23 Q-18 13 -18 -17Z', VIOLET)); k.s('M3 10 Q18 3 34 10 Q35 34 19 45 Q3 35 3 10Z', WHITE, { cut: 4 }); k.f('M8 19 Q13 14 17 20 Q12 24 8 19Z M21 20 Q25 14 30 19 Q26 24 21 20Z', INK); k.f('M9 28 Q19 34 29 28 Q26 39 19 39 Q12 38 9 28Z', RED); k.l('M9 28 Q19 34 29 28', 2.2); k.star(40, 38, 6); },

  // ---- skills ----
  drive_shot: (k) => { k.fill('M0 10 L30 12 L36 38 L4 40 L16 32 L0 30 L14 24 L-2 20 L14 17Z', RED); k.fill('M10 15 L32 16 L34 34 L14 35 L24 29 L12 26 L22 22Z', GOLD); k.ball(33, 25, 12.5); },
  curve_shot: (k) => { arrow(k, 'M5 40 Q3 8 30 10', 'M27 3 L39 11 L27 18Z', SKY); k.ball(34, 33, 11); },
  knuckle_shot: (k) => { k.fx('M2 24 Q6 14 10 24 T18 24 T25 24', TEAL, 4); k.fx('M4 36 Q8 29 12 36 T20 36 M4 12 Q8 5 12 12 T20 12', TEAL, 2.4); k.at(22, 24, 0, 1, () => k.c(9, 0, 13, 'rgba(154,255,224,0.45)', { cut: 0, line: 1 })); k.ball(35, 24, 11.5); },
  power_volley: (k) => { k.burst(24, 24, 25, GOLD, 10); k.burst(24, 24, 18, ORANGE, 10); k.ball(24, 24, 12.5); },
  long_shot: (k) => { k.s('M22 4 L45 4 L45 24 L40 24 L40 9 L27 9 L27 24 L22 24Z', WHITE, { cut: 0 }); k.l('M27 14 H40 M27 19 H40 M31.5 9 V24 M36 9 V24', 1, STEEL); k.fx('M14 32 L32 16', VIOLET, 5); k.fx('M22 36 L34 24 M10 25 L22 13', VIOLET, 2.4); k.ball(12, 35, 9.5); },
  through_pass: (k) => { for (const [x, y] of [[23, 10], [23, 38]]) { k.s(`M${x - 6} ${y + 8} Q${x - 6} ${y} ${x} ${y} Q${x + 6} ${y} ${x + 6} ${y + 8}Z`, RED, { cut: 2 }); k.c(x, y - 3, 4, SKIN, { cut: 1.4 }); } arrow(k, 'M12 25 H34', 'M33 17 L46 25 L33 33Z', SKY); k.ball(9, 25, 7.5); },
  laser_pass: (k) => { k.fx('M14 24 H42', '#8affff', 11); k.fx('M14 24 H42', WHITE, 5); k.fx('M20 12 H40 M24 36 H46', '#8affff', 2); k.ball(13, 24, 11); },
  one_two: (k) => { arrow(k, 'M9 34 L24 12 L38 30', 'M42 22 L44 38 L30 33Z', SKY); k.ball(9, 36, 7.5); k.s('M14 3 H34 V10 H14Z', RED, { cut: 2 }); },
  step_over: (k) => { k.fx('M4 26 Q8 6 28 6 M4 40 Q0 33 4 26', GOLD, 3); k.at(9, 0, 0, 0.8, () => boot(k, GOLD, WHITE)); k.ball(14, 38, 8.5); },
  body_feint: (k) => { const man = (c, o) => { k.s('M-7 20 L-3 4 L-9 -6 Q0 -12 9 -6 L4 4 L8 20 L2 20 L0 10 L-2 20Z', c, o); k.c(1, -14, 5.4, c, o); }; k.at(15, 25, -0.45, 1, () => man('rgba(255,224,138,0.35)', { cut: 0, line: 1 })); k.at(31, 26, 0.35, 1, () => man(ORANGE)); k.fx('M4 44 H44', WHITE, 2); },
  rainbow_flick: (k) => { [[20, RED], [16.5, ORANGE], [13, GOLD], [9.5, GREEN], [6, BLUE]].forEach(([r, c]) => k.fx(`M${24 - r} 36 A${r} ${r * 1.25} 0 0 1 ${24 + r} 36`, c, 3.6)); k.ball(39, 36, 8); k.at(1, 30, 0, 0.36, () => boot(k, RED)); },
  slide_tackle: (k) => slider(k, RED, GREEN),
  shoulder_charge: (k) => { k.burst(36, 20, 14, ORANGE, 9); k.s('M4 45 Q2 24 12 17 Q26 9 34 20 Q36 28 28 32 L28 45Z', ORANGE, { cut: 4 }); k.c(15, 11, 7, SKIN, { cut: 2 }); k.s('M8 10 Q9 1 18 3 Q23 5 21 9 Q14 6 12 12Z', INK, { cut: 0 }); k.l('M28 32 Q22 32 20 26', 2); },
  iron_wall: (k) => { wall(k, STEEL, '#c6ced6'); for (const [x, y] of [[8, 14], [40, 14], [8, 37], [40, 37], [21, 25.5]]) k.dot(x, y, 1.7, IRON); k.shine('M20 12 H28 M33 23 H40'); },
  sixth_sense: (k) => { eye(k, GREEN); k.l('M12 5 L15 11 M25 1 V8 M38 5 L35 11', 2.6, GOLD); k.fx('M10 44 Q25 50 40 42', GREEN, 2.4); },
  lane_reader: (k) => { eye(k, TEAL); k.l('M6 42 H36', 3.4, WHITE); k.s('M34 37 L44 42 L34 47Z', WHITE, { cut: 0, line: 1.6 }); },
  super_save: (k) => { k.burst(24, 20, 25, GOLD, 12); glove(k, VIOLET); },
  quick_hands: (k) => { k.fx('M0 12 H12 M0 22 H9 M0 32 H12', SKY, 3); k.at(8, 3, 0.12, 0.86, () => glove(k, VIOLET)); },
  angle_cut: (k) => { k.fill('M2 46 L46 6 L46 46Z', 'rgba(127,178,255,0.55)'); k.l('M3 45 L45 7 M3 45 H46', 2.4, WHITE); k.at(12, 9, 0, 0.76, () => glove(k, BLUE)); },
  // ---- boss skills: a violet glow behind them ----
  iron_palm: (k) => { k.burst(24, 24, 24, VIOLET); glove(k, STEEL, IRON); },
  rising_wall: (k) => { k.burst(24, 24, 24, VIOLET); k.at(5, 3, 0, 0.8, () => wall(k, WOOD, ORANGE)); k.l('M10 46 L10 40 M24 47 L24 40 M38 46 L38 40', 2.4); },
  life_drain: (k) => { k.burst(24, 24, 24, VIOLET); k.s('M24 5 Q38 22 38 31 Q38 43 24 43 Q10 43 10 31 Q10 22 24 5Z', GREEN, { cut: 4 }); k.l('M24 20 V35 M18 29 L24 35 L30 29', 3, WHITE); },
  twin_shot: (k) => { k.fx('M2 12 L18 20 M2 34 L18 40', RED, 4); k.ball(28, 15, 10); k.ball(33, 35, 10); },
  mirror_step: (k) => { k.burst(24, 24, 24, VIOLET); k.s('M8 6 H40 V42 H8Z', SKY, { cut: 3 }); k.dot(18, 17, 5, NAVY); k.f('M11 38 Q12 24 18 24 Q24 24 25 38Z', NAVY); k.dot(31, 17, 5, VIOLET); k.f('M24 38 Q25 24 31 24 Q37 24 38 38Z', VIOLET); },
  shadow_swap: (k) => { k.burst(24, 24, 24, VIOLET); k.c(15, 24, 9, SKIN); k.c(33, 24, 9, NAVY, { cut: 0 }); k.l('M12 9 Q24 1 35 9 L31 4 M35 9 L29 10', 2.4); k.l('M36 39 Q24 47 13 39 L17 44 M13 39 L19 38', 2.4); },
  titan_hands: (k) => { k.at(-2, 7, -0.12, 0.76, () => glove(k, GOLD, RED)); k.at(49, 2, 0.12, -0.76, () => glove(k, GOLD, RED)); signed(k); },
  cat_reflex: (k) => { k.s('M24 22 Q36 22 37 33 Q37 43 24 42 Q11 43 11 33 Q12 22 24 22Z', ORANGE, { cut: 3 }); for (const [x, y] of [[8, 21], [18, 11], [31, 11], [41, 21]]) { k.s(`M${x - 5} ${y + 2} Q${x - 5} ${y - 6} ${x} ${y - 6} Q${x + 5} ${y - 6} ${x + 5} ${y + 2} Q${x} ${y + 9} ${x - 5} ${y + 2}Z`, ORANGE, { cut: 1.6 }); k.s(`M${x - 2} ${y - 5} L${x} ${y - 11} L${x + 2} ${y - 5}Z`, WHITE, { cut: 0, line: 1.4 }); } k.f('M24 28 Q31 28 31 34 Q30 38 24 37 Q18 38 17 34 Q17 28 24 28Z', PINK); signed(k); },
  great_wall: (k) => { k.s('M4 14 V5 H12 V11 H19 V5 H29 V11 H36 V5 H44 V44 H4Z', GOLD, { cut: 4 }); k.l('M4 20 H44 M4 28 H44 M4 36 H44 M14 20 V28 M32 20 V28 M9 28 V36 M38 28 V36', 1.8); k.s('M17 44 V34 Q24 26 31 34 V44Z', NAVY, { cut: 0 }); signed(k); },
  clean_sweep: (k) => { slider(k, GOLD, ORANGE); k.fx('M20 6 Q42 2 45 20', GOLD, 3.4); signed(k); },
  eye_of_needle: (k) => { k.at(30, 24, 0.5, 1, () => { k.s('M-5 -20 Q0 -25 5 -20 L5 -6 L0 24 L-5 -6Z', STEEL, { cut: 2 }); k.s('M-1.8 -18 H1.8 V-8 H-1.8Z', INK, { cut: 0, line: 1 }); }); k.l('M12 37 Q14 14 32 14 Q42 12 46 5', 3.8); k.l('M12 37 Q14 14 32 14 Q42 12 46 5', 1.9, GOLD); k.ball(11, 36, 8); signed(k); },
  whirlwind: (k) => { k.s('M5 8 Q24 0 43 8 Q44 14 36 17 Q38 23 32 26 Q34 32 28 34 Q28 40 21 46 Q20 40 18 35 Q12 33 14 27 Q8 24 11 18 Q3 15 5 8Z', SKY, { cut: 3 }); k.l('M8 11 Q24 18 40 10 M13 20 Q24 26 34 19 M16 29 Q23 33 30 28 M20 36 Q23 38 26 36', 2.2); k.shine('M14 7 Q24 4 34 7'); k.ball(37, 36, 8); signed(k); },
  meteor_strike: (k) => { k.at(48, 0, 1.0, 1.05, () => k.s('M2 2 Q-6 6 -4 20 L-8 14 Q-12 26 -4 38 Q4 48 14 38 Q20 28 14 16 L11 21 Q11 8 2 2Z', RED, { cut: 0 })); k.f('M38 6 Q22 12 16 24 L26 34 Q34 24 38 6Z', GOLD); k.ball(17, 32, 11.5); signed(k); },
  phantom_curl: (k) => { k.fx('M6 24 Q12 44 30 38', 'rgba(210,138,255,0.5)', 5); arrow(k, 'M8 36 Q8 12 32 12', 'M29 5 L42 13 L29 20Z', VIOLET); k.c(26, 36, 8, 'rgba(210,138,255,0.4)', { cut: 0, line: 1 }); k.ball(36, 34, 9.5); signed(k); },

  absolute_zero: (k) => { k.burst(24, 24, 25, '#8fe4ff', 6); glove(k, '#bfefff'); k.l('M24 21 V35 M18 24.5 L30 31.5 M30 24.5 L18 31.5', 2.2, BLUE); signed(k); },
  sky_somersault: (k) => { k.fx('M6 40 A20 20 0 1 1 42 32', GOLD, 4); k.at(24, 25, 2.5, 0.9, () => { k.s('M-8 14 L-5 -4 Q0 -8 6 -4 L8 14Z', VIOLET, { cut: 2 }); k.c(0, -11, 6, SKIN, { cut: 2 }); }); k.ball(39, 11, 7.5); signed(k); },
  vacuum_grip: (k) => { k.fx('M6 6 L16 16 M44 6 L33 16 M2 26 H12 M46 26 H36', VIOLET, 3.4); k.at(8, 8, 0, 0.68, () => glove(k, VIOLET)); k.ball(24, 27, 8); signed(k); },
  wrecking_ball: (k) => { k.l('M44 2 L30 18', 5); k.l('M44 2 L30 18', 2, STEEL); k.burst(12, 38, 13, ORANGE, 9); k.c(25, 27, 14, IRON, { cut: 5 }); k.shine('M17 22 Q19 17 25 16.5'); signed(k); },
  checkmate: (k) => { k.f('M2 40 H46 V46 H2Z', WHITE); k.f('M2 40 h11 v6 h-11z M24 40 h11 v6 h-11z', INK); k.s('M15 40 L18 24 H30 L33 40Z', BONE, { cut: 3 }); k.s('M14 24 Q13 13 24 12 Q35 13 34 24Z', BONE, { cut: 3 }); k.l('M24 1 V12 M19.5 5.5 H28.5', 5); k.l('M24 1 V12 M19.5 5.5 H28.5', 2.4, GOLD); signed(k); },
  touchline_jet: (k) => { k.fx('M0 16 H14 M0 26 H10 M0 36 H14', TEAL, 3.4); k.fill('M2 30 L16 24 L16 38Z', ORANGE); k.at(11, 1, 0, 0.8, () => boot(k, TEAL, WHITE)); k.l('M2 45 H46', 2.4, WHITE); signed(k); },
  telepathy: (k) => { k.fx('M15 15 Q24 4 33 15 M12 10 Q24 -4 36 10', VIOLET, 3); for (const [x, c] of [[11, RED], [37, BLUE]]) { k.s(`M${x - 9} 44 Q${x - 9} 31 ${x} 31 Q${x + 9} 31 ${x + 9} 44Z`, c, { cut: 2 }); k.c(x, 24, 7, SKIN, { cut: 2 }); } k.ball(24, 38, 6); signed(k); },
  perpetual_motion: (k) => { arrow(k, 'M8 30 A17 17 0 0 1 36 12', 'M32 4 L44 14 L30 20Z', ORANGE); arrow(k, 'M40 20 A17 17 0 0 1 13 37', 'M18 44 L5 35 L18 29Z', GOLD); k.at(13, 13, 0, 0.46, () => boot(k, RED)); signed(k); },
  howitzer: (k) => { k.burst(40, 10, 11, GOLD, 9); k.at(22, 27, -0.6, 1, () => { k.s('M-14 -8 H16 V6 H-14 Q-20 -1 -14 -8Z', IRON, { cut: 3 }); k.s('M14 -10 H20 V8 H14Z', IRON, { cut: 0 }); }); k.c(17, 36, 9, WOOD, { cut: 3 }); k.dot(17, 36, 2.6); k.ball(41, 9, 6.5); signed(k); },
  thunderstorm: (k) => { k.s('M9 24 Q1 23 4 15 Q7 9 14 11 Q18 2 28 5 Q35 7 35 13 Q45 12 45 20 Q44 25 38 25Z', IRON, { cut: 4 }); k.s('M27 21 L14 36 L22 36 L18 47 L35 31 L26 31 L32 21Z', GOLD, { cut: 0 }); k.ball(39, 38, 7); signed(k); },
  vanishing_act: (k) => { k.s('M13 8 H35 L32 30 H16Z', NAVY, { cut: 4 }); k.f('M15.5 23 H32.5 L32 29 H16Z', VIOLET); k.s('M4 30 Q24 24 44 30 Q42 38 24 38 Q6 38 4 30Z', NAVY); k.fx('M8 46 Q16 38 24 44 T42 43', VIOLET, 3.4); k.star(41, 9, 5, WHITE, { cut: 0, line: 1.4 }); signed(k); },
  battering_ram: (k) => { k.s('M14 12 L34 12 L31 36 L24 45 L17 36Z', BONE, { cut: 4 }); k.l('M15 14 Q-2 12 4 30 Q9 37 13 28 M33 14 Q50 12 44 30 Q39 37 35 28', 7.6); k.l('M15 14 Q-2 12 4 30 Q9 37 13 28 M33 14 Q50 12 44 30 Q39 37 35 28', 4.4, WOOD); k.dot(19, 23, 2); k.dot(29, 23, 2); k.l('M21 38 H27', 2); signed(k); },
  falling_anvil: (k) => { k.fx('M14 1 V9 M24 0 V7 M34 1 V9', SKY, 3); k.s('M3 14 H42 Q46 14 46 18 Q36 19 33 25 L36 34 H12 L17 25 Q5 24 3 14Z', STEEL, { cut: 4 }); k.burst(24, 43, 9, GOLD, 9); k.ball(24, 40, 6.5); signed(k); },

  rising_cross: (k) => { k.s('M27 26 H46 V44 H41 V31 H32 V44 H27Z', WHITE, { cut: 0 }); arrow(k, 'M4 42 Q4 12 27 10', 'M24 2 L39 11 L25 19Z', SKY); k.ball(9, 37, 8.5); },
  skimming_cross: (k) => { k.s('M27 6 H46 V27 H41 V11 H32 V27 H27Z', WHITE, { cut: 0 }); arrow(k, 'M10 36 H32', 'M30 27 L45 36 L30 45Z', GREEN); k.ball(9, 36, 8.5); k.fx('M4 47 H30', GREEN, 2.4); },
  scoop_pass: (k) => { k.s('M18 44 V32 Q18 25 25 25 Q32 25 32 32 V44Z', RED, { cut: 2 }); k.c(25, 20, 4.6, SKIN, { cut: 1.6 }); k.fx('M8 36 Q12 4 27 5 Q38 6 41 22', PINK, 4); k.ball(41, 30, 7.5); },
  lofted_one_two: (k) => { arrow(k, 'M9 34 L21 14 Q36 -4 40 22', 'M32 20 L47 20 L40 34Z', ORANGE); k.ball(9, 36, 7.5); k.s('M9 5 H25 V12 H9Z', RED, { cut: 2 }); },
  diving_header: (k) => { k.fx('M2 16 H14 M0 24 H10 M4 32 H14', ORANGE, 3); k.s('M2 45 Q4 30 18 28 L26 36 L20 46Z', RED, { cut: 3 }); k.c(25, 25, 10.5, SKIN, { cut: 3 }); k.s('M14 24 Q13 12 25 12 Q35 13 35 20 Q27 17 22 21 Q20 26 17 28Z', INK, { cut: 0 }); k.burst(40, 17, 9, GOLD, 8); k.ball(41, 16, 6.5); },
  bicycle_kick: (k) => { k.fx('M5 30 A20 20 0 0 1 32 5', GOLD, 4); k.s('M12 33 L30 29 L35 38 L17 44Z', RED, { cut: 3 }); k.c(9, 40, 6, SKIN, { cut: 2 }); k.l('M31 32 L38 25 L33 14', 7.6); k.l('M31 32 L38 25 L33 14', 4.4, SKIN); k.l('M32 36 L44 39', 7.6); k.l('M32 36 L44 39', 4.4, SKIN); k.ball(29, 10, 7.5); },
  chest_turn: (k) => { shirt(k, BLUE, WHITE); k.fx('M8 30 Q24 50 42 30', GOLD, 3); k.ball(24, 24, 9.5); },
  sliding_finish: (k) => { slider(k, GREEN, WHITE); k.ball(40, 10, 7.5); },
  heel_flick: (k) => { k.at(48, 2, 0, -0.8, () => boot(k, VIOLET, WHITE)); k.fx('M4 12 Q-2 26 8 34', VIOLET, 3); k.ball(40, 38, 8); },
  ghost_dummy: (k) => { k.at(16, 26, -0.1, 1, () => { k.s('M-7 20 L-3 4 L-9 -6 Q0 -12 9 -6 L4 4 L8 20 L2 20 L0 10 L-2 20Z', 'rgba(192,200,255,0.55)', { cut: 0 }); k.c(1, -14, 5.4, 'rgba(192,200,255,0.55)', { cut: 0 }); }); arrow(k, 'M8 40 H34', 'M32 32 L46 40 L32 47Z', SKY); k.ball(16, 40, 6.5); },
  sky_guard: (k) => { k.s('M3 24 Q3 10 14 8 L19 24 L14 38Z M45 24 Q45 10 34 8 L29 24 L34 38Z', WHITE, { cut: 2 }); k.s('M24 6 L37 11 Q38 32 24 43 Q10 32 11 11Z', TEAL, { cut: 4 }); k.ball(24, 22, 8); },
  flying_punch: (k) => { k.burst(35, 14, 15, GOLD, 10); k.l('M2 44 L20 28', 12); k.l('M2 44 L20 28', 8, VIOLET); k.at(3, 9, 0, 0.76, () => k.s('M14 22 Q14 13 21 13 Q36 12 38 21 L37 33 Q33 39 23 38 Q14 37 14 30Z', RED, { cut: 3 })); k.ball(38, 11, 7.5); },

  // ---- perks ----
  all_in: (k) => { for (const [y, c] of [[36, NAVY], [28, RED], [20, GREEN]]) { k.s(`M8 ${y - 5} Q24 ${y + 3} 40 ${y - 5} V${y + 2} Q24 ${y + 12} 8 ${y + 2}Z`, c, { cut: 0 }); k.l(`M15 ${y - 1} V${y + 5} M24 ${y + 1} V${y + 7} M33 ${y - 1} V${y + 5}`, 3, WHITE); } k.s('M8 15 Q8 7 24 7 Q40 7 40 15 Q40 22 24 22 Q8 22 8 15Z', RED, { cut: 2 }); k.star(24, 14.5, 5.5, GOLD, { cut: 0, line: 1.2 }); },
  fortress: (k) => { k.s('M5 5 H12 V10 H17 V5 H24 V5 H31 V10 H36 V5 H43 V19 L39 23 V45 H9 V23 L5 19Z', STEEL, { cut: 5 }); k.s('M18 45 V34 Q24 25 30 34 V45Z', WOOD, { cut: 0 }); k.l('M5 19 H43 M14 28 H19 M31 27 H36 M12 36 H16', 1.8); },
  stamina_freak: (k) => { k.burst(24, 24, 25, 'rgba(242,191,60,0.35)', 12); k.s('M29 2 L9 27 L21 28 L15 46 L40 19 L27 18 L36 2Z', GOLD); k.shine('M28 7 L17 22'); },
  skill_master: (k) => { k.fx('M4 6 L9 11 M44 6 L39 11 M4 42 L8 38 M44 42 L40 38', VIOLET, 3); k.star(24, 25, 21, GOLD, { cut: 4, line: 2.3 }); k.shine('M22 14 L19 20'); },
  rich_club: (k) => { k.s('M17 13 Q3 25 5 36 Q8 45 24 45 Q40 45 43 36 Q45 25 31 13Z', GREEN, { cut: 5 }); k.s('M14 4 Q19 8 24 4 Q29 8 34 4 L31 13 H17Z', GREEN, { cut: 0 }); k.l('M16 13.5 H32', 3.6, GOLD); coin(k, 24, 30, 9.5); k.s('M24 24.5 L28 30 L24 35.5 L20 30Z', '#a8741a', { cut: 0, line: 0 }); },
  rebound_hunter: (k) => { k.s('M39 3 H45 V45 H39Z', WHITE); k.burst(38, 18, 10, GOLD, 9); arrow(k, 'M13 8 L36 18 L16 34', 'M20 25 L9 39 L25 40Z', RED); k.ball(11, 10, 8); },
  tiki_taka: (k) => { k.l('M11 36 L24 10 L38 36Z', 6.4); k.l('M11 36 L24 10 L38 36Z', 3.2, SKY); for (const [x, y] of [[10, 36], [38, 36]]) k.c(x, y, 7, RED, { cut: 2.4 }); k.ball(24, 10, 8); },
  samba_school: (k) => { k.l('M34 5 L46 1 M36 11 L47 13', 3.4, WOOD); k.s('M7 15 L11 40 Q24 48 37 40 L41 15Z', GREEN, { cut: 4 }); k.l('M8 18 L16 42 L21 21 L28 44 L31 21 L37 38 L40 18', 2, GOLD); k.s('M6 14 Q6 7 24 7 Q42 7 42 14 Q42 22 24 22 Q6 22 6 14Z', BONE, { cut: 0 }); },
  northern_steel: (k) => { k.burst(24, 22, 25, 'rgba(143,208,238,0.4)', 6); k.at(24, 24, 0.6, 1, () => { k.s('M-3 -12 H3 V24 H-3Z', WOOD, { cut: 2 }); k.s('M-16 -20 L14 -20 L18 -14 L14 -5 L-16 -5Z', STEEL); k.shine('M-12 -16 H8'); }); },
  latin_touch: (k) => { k.burst(24, 24, 25, ORANGE, 12); k.c(24, 24, 14, GOLD, { cut: 4 }); k.l('M17 22 Q19 19 21 22 M27 22 Q29 19 31 22 M17 28 Q24 34 31 28', 2.2); },
  lions_roar: (k) => { k.s(starPath(24, 24, 23, 13, 0.76), WOOD, { cut: 3 }); k.s('M12 16 Q24 6 36 16 L34 32 Q24 44 14 32Z', GOLD, { cut: 3 }); k.f('M14 18 L22 21 L15 24Z M34 18 L26 21 L33 24Z', INK); k.f('M20 24 H28 L24 28Z', INK); k.s('M17 30 Q24 27 31 30 Q30 39 24 39 Q18 39 17 30Z', '#7a1c24', { cut: 0, line: 1.8 }); k.f('M19 30 L21 34 L23 29.5Z M29 30 L27 34 L25 29.5Z', WHITE); },
  rising_tigers: (k) => { k.s('M8 16 L7 4 L17 9 Q24 7 31 9 L41 4 L40 16 Q43 30 33 39 Q24 46 15 39 Q5 30 8 16Z', ORANGE, { cut: 4 }); k.s('M16 29 Q24 25 32 29 Q32 39 24 40 Q16 39 16 29Z', WHITE, { cut: 0, line: 0 }); k.f('M24 8 L27 19 H21Z M16 10 L20 19 L15 17Z M32 10 L28 19 L33 17Z M7 24 L15 26 L8 29Z M41 24 L33 26 L40 29Z', INK); k.f('M13 20 L21 23 L14 25Z M35 20 L27 23 L34 25Z', INK); k.dot(18, 23, 1.2, GOLD); k.dot(30, 23, 1.2, GOLD); k.f('M20.5 28 H27.5 L24 32Z', INK); k.l('M24 32 V35 M19 36 Q24 38 29 36'); },
  national_core: (k) => { shirt(k, RED, GOLD); k.star(24, 28, 9, GOLD, { cut: 0, line: 1.8 }); },
  world_tour: globe,
  working_class: (k) => { shirt(k, STEEL, WHITE); k.l('M20 32 L28 24 M20 24 L28 32', 5); k.l('M20 32 L28 24', 2.6, GOLD); k.l('M20 24 L28 32', 2.6, WOOD); },
  rare_breed: (k) => { shirt(k, BLUE, WHITE); k.s('M24 20 L30 27 L24 36 L18 27Z', SKY, { cut: 0, line: 1.8 }); },
  talisman: (k) => crown(k, GOLD, RED),
  galacticos: (k) => { k.fx('M2 30 Q24 48 46 20', SKY, 2.6); crown(k, VIOLET, GOLD); k.star(9, 7, 5); k.star(40, 5, 4); },
  full_spectrum: (k) => { [[STEEL, -0.75], [BLUE, -0.25], [VIOLET, 0.25], [GOLD, 0.75]].forEach(([c, a]) => k.at(24, 48, a, 0.86, () => k.s('M-8 -45 H8 V-16 H-8Z', c, { cut: 2.4 }))); k.star(24, 38, 8); },

  // ---- synergy tags: simple shapes, they are shown very small ----
  guardian: (k) => { k.s('M24 3 L43 9 Q44 33 24 45 Q4 33 5 9Z', GREEN, { cut: 0, line: 3 }); k.f('M24 5 L41 10 Q42 31 24 42Z', DARK); k.l('M24 13 V33 M15 21 H33', 4.4, WHITE); },
  maestro: (k) => { k.l('M16 37 V10 L38 6 V32', 9); k.l('M16 37 V10 L38 6 V32', 5, SKY); k.s('M4 38 Q5 31 12 31 Q18 32 18 38 Q17 45 10 45 Q4 44 4 38Z M26 34 Q27 27 34 27 Q40 28 40 34 Q39 41 32 41 Q26 40 26 34Z', SKY, { cut: 0 }); },
  power: (k) => { k.s('M7 19 Q7 10 14 11 Q18 6 23 9 Q28 6 32 10 Q41 9 41 18 L41 31 Q38 43 27 44 L17 43 Q7 40 7 28Z', RED, { cut: 3, line: 3 }); k.l('M15 12 V22 M23.5 10 V22 M32 11 V22', 2.4); k.s('M6 25 Q17 20 29 25 Q32 33 24 35 L10 35Z', '#f0705e', { cut: 0 }); },
  swift: (k) => { // a wing
    k.s('M5 40 Q2 20 14 12 Q26 5 46 5 Q45 13 36 16 L43 17 Q40 25 31 26 L37 28 Q33 35 24 35 Q17 36 13 43Z', GOLD, { cut: 3, line: 3 });
    k.l('M36 16 Q25 16 18 21 M31 26 Q23 25 17 29', 2.2);
  },
  flair: (k) => { k.s('M24 2 Q26 21 46 24 Q26 27 24 46 Q22 27 2 24 Q22 21 24 2Z', VIOLET, { cut: 0, line: 3 }); k.f('M24 12 Q25 23 36 24 Q25 25 24 36 Q23 25 12 24 Q23 23 24 12Z', '#e6c8ff'); },

  // ---- map nodes ----
  node_match: (k) => k.ball(24, 24, 20, 0),
  node_elite: (k) => { k.s('M24 3 Q44 4 44 23 Q44 31 37 34 L36 45 H12 L11 34 Q4 31 4 23 Q4 4 24 3Z', BONE, { cut: 4 }); k.f('M9 21 L21 25 Q20 33 14 32 Q8 30 9 21Z M39 21 L27 25 Q28 33 34 32 Q40 30 39 21Z', INK); k.dot(15.5, 27.5, 2, RED); k.dot(32.5, 27.5, 2, RED); k.f('M24 30 L27 36 H21Z', INK); k.l('M18 39 V45 M24 39 V45 M30 39 V45', 2); },
  node_shop: (k) => { k.s('M7 20 H41 V45 H7Z', BONE); k.s('M25 27 H36 V45 H25Z', WOOD, { cut: 0 }); k.s('M11 27 H21 V37 H11Z', SKY, { cut: 0 }); k.s('M7 5 H41 L46 19 Q42 26 38 20 Q34 26 29 20 Q24 26 19 20 Q14 26 10 20 Q6 26 2 19Z', WHITE, { cut: 0 }); k.f('M13 6 H20 L19 20 Q14 25 10.5 20Z M28 6 H35 L38 20 Q34 25 29.5 20Z', RED); },
  node_lab: (k) => { k.s('M4 6 H44 V33 H4Z', GREEN, { cut: 0 }); k.l('M4 6 H44 V33 H4Z', 3.4, WOOD); k.l('M10 26 Q14 12 24 14', 2, WHITE); k.star(32, 19, 8.5, GOLD, { cut: 2, line: 1.8 }); k.ball(11, 26, 4); k.l('M14 33 L8 46 M34 33 L40 46', 3.4, WOOD); k.l('M24 45 V37 M19.5 40.5 L24 36 L28.5 40.5', 3, WHITE); },
  node_rest: (k) => k.at(24, 24, -0.45, 1, () => { k.s('M-14 -3 H14 V3 H-14Z', STEEL, { cut: 0 }); for (const d of [-1, 1]) { k.at(0, 0, 0, d, () => { k.s('M10 -13 H17 V13 H10Z', NAVY, { cut: 2.4 }); k.s('M17 -9 H22 V9 H17Z', RED, { cut: 2 }); }); } }),
  node_event: (k) => { k.burst(24, 24, 25, VIOLET, 12); k.s('M12 17 Q12 4 25 4 Q38 5 37 16 Q36 23 28 27 L28 32 H19 V24 Q28 20 28 16 Q28 12 24.5 12 Q21 12 21 17Z', GOLD, { cut: 2.6 }); k.c(23.5, 40, 5, GOLD, { cut: 1.6 }); },
  node_wager: (k) => { k.s('M5 17 L24 25 V46 L5 37Z', RED, { cut: 0 }); k.s('M43 17 L24 25 V46 L43 37Z', '#a92f2a', { cut: 0 }); k.s('M24 4 L43 17 L24 25 L5 17Z', '#f0705e', { cut: 0 }); for (const [x, y] of [[24, 15], [11, 26], [18, 37], [29, 37], [34, 31], [39, 25]]) k.dot(x, y, 2.6, WHITE); },
  node_market: (k) => { k.s('M24 2 Q41 9 40 28 L46 46 H2 L8 28 Q7 9 24 2Z', VIOLET, { cut: 4 }); k.s('M24 11 Q34 17 32 28 Q30 37 24 38 Q18 37 16 28 Q14 17 24 11Z', INK, { cut: 0 }); k.f('M18 23 L23 26 L18.5 28Z M30 23 L25 26 L29.5 28Z', TEAL); k.c(24, 42, 3.4, GOLD, { cut: 0, line: 1.8 }); },
  node_boss: (k) => crown(k, GOLD, BLUE),

  // ---- curses ----
  heavy_legs: (k) => { k.l('M17 14 Q17 3 24 3 Q31 3 31 14', 7.4); k.l('M17 14 Q17 3 24 3 Q31 3 31 14', 3.6, STEEL); k.s('M13 13 H35 L44 44 H4Z', IRON, { cut: 5 }); k.l('M17 24 V37 M31 24 V37 M17 30.5 H31', 3.4, WHITE); },
  butterfingers: (k) => { k.at(1, -2, 0, 0.82, () => glove(k, STEEL)); k.s('M7 26 Q24 20 41 26 L43 34 Q41 46 38 40 Q35 34 32 40 Q29 48 26 40 Q22 34 19 39 Q15 46 12 38 Q8 38 5 33Z', GOLD, { cut: 0 }); k.shine('M12 29 Q22 25 32 28'); },
  cold_feet: (k) => { boot(k, SKY); k.s('M3 34 H45 V46 L41 40 L37 47 L32 40 L27 46 L22 40 L17 47 L12 40 L7 45Z', '#d8f2ff', { cut: 0 }); k.fx('M38 3 V17 M32 6.5 L44 13.5 M44 6.5 L32 13.5', WHITE, 2.4); },
  short_breath: (k) => { k.l('M24 3 V16 M24 16 L17 22 M24 16 L31 22', 7); k.l('M24 3 V16 M24 16 L17 22 M24 16 L31 22', 3.4, BONE); k.s('M19 15 Q19 44 14 44 Q3 45 3 34 Q4 17 14 11 Q19 10 19 15Z M29 15 Q29 44 34 44 Q45 45 45 34 Q44 17 34 11 Q29 10 29 15Z', PINK, { cut: 4 }); k.l('M7 25 L15 33 M15 25 L7 33 M33 25 L41 33 M41 25 L33 33', 2.6, '#8c2f44'); },
  tax_man: (k) => { k.s('M12 20 H36 V31 Q34 44 24 45 Q14 44 12 31Z', SKIN, { cut: 3 }); k.s('M13 4 H35 V18 H13Z', NAVY, { cut: 4 }); k.f('M13 13 H35 V18 H13Z', RED); k.s('M5 17 H43 V22 H5Z', NAVY, { cut: 0 }); k.s('M14 25 H22 V31 H14Z M26 25 H34 V31 H26Z', INK, { cut: 0 }); k.l('M22 27 H26', 2); k.s('M24 33 Q19 32 15 37 Q21 39 24 36 Q27 39 33 37 Q29 32 24 33Z', INK, { cut: 0, line: 1 }); },
  bad_press: (k) => { k.s('M8 8 H46 V44 H8Z', STEEL); k.s('M3 4 H40 V44 H6 Q3 44 3 40Z', WHITE, { cut: 0 }); k.f('M8 9 H35 V15 H8Z', RED); k.s('M8 20 H21 V32 H8Z', IRON, { cut: 0, line: 1.6 }); k.l('M10 30 L14 24 L17 28 L19 26', 1.6, WHITE); k.l('M25 21 H35 M25 26 H35 M25 31 H35 M8 37 H35', 2, '#8a94a2'); },
};

function guard(k) { k.s('M-9 -18 Q0 -23 9 -18 Q12 4 5 19 Q0 23 -5 19 Q-12 4 -9 -18Z', STEEL); k.l('M-5 -13 Q0 -16 5 -13 M0 -14 V15', 2); k.l('M-9 -5 H9.5 M-7.6 8 H8', 3, RED); k.shine('M-5 -9 L-4.6 -1'); }

export const hasArt = (name) => Object.hasOwn(ART, name);

// Paints one icon into the box 0..48. `px` = real pixels it covers: small icons get bolder lines.
export function paintIcon(ctx, name, px) {
  const bold = px < 26 ? 1.45 : px < 44 ? 1.2 : 1, size = Math.max(48, Math.ceil(px * 1.15)), PAD = 4;
  const layer = () => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.scale(size / (48 + PAD * 2), size / (48 + PAD * 2)); g.translate(PAD, PAD); g.lineCap = g.lineJoin = 'round'; return [c, g]; };
  const [back, backCtx] = layer(), [front, frontCtx] = layer(), [edge, edgeCtx] = layer();
  ART[name](pen(frontCtx, bold, backCtx));
  const w = 1.7 * bold, box = [-PAD, -PAD, 48 + PAD * 2, 48 + PAD * 2];
  for (let i = 0; i < 16; i++) edgeCtx.drawImage(front, box[0] + Math.cos((i / 8) * Math.PI) * w, box[1] + Math.sin((i / 8) * Math.PI) * w, box[2], box[3]);
  edgeCtx.globalCompositeOperation = 'source-in'; edgeCtx.fillStyle = PALE; edgeCtx.fillRect(...box);
  for (const c of [back, edge, front]) ctx.drawImage(c, 0, 0, 48, 48);
}
