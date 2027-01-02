// Card mode: all the Aces of a team you may meet, with what each of their skills does, opened from the map (user's wish: you choose a path by who waits on it).
// Part of map.js. The other four are mystery players and have nothing to read.
import { enter as comes } from '../motion.js';
import { drawIcon } from '../icons.js';
import { SKILLS } from '../../data/cardmode.js';
import { WHEN } from '../../data/cardskills.js';
import { heart, mug } from './art.js';
import { menOf } from './people.js';
import { shade, cross, PLACE } from './pages.js';
import { board } from './frame.js';
import { N, txt, lines, width } from './ink.js';

// the Aces of a rival, the one they are built round first
export const acesOf = (f) => { const men = menOf(f.seats, 1); return [men[f.captain], ...men.filter((m, i) => m.skill && i !== f.captain)]; };

export const rivalPage = {
  showTeam(f) { this.teamPage = f; this.pageAt = this.t; },
  drawTeamPage(r) {
    const { ctx } = r, f = this.teamPage, L = acesOf(f), all = L.reduce((n, m) => n + m.skills.length, 0), gap = 5, row = Math.min(42, (196 - gap * L.length) / all); let y = 46;
    ctx.save(); ctx.globalAlpha = comes(this.t - this.pageAt, 0.2); shade(ctx, 0.9);
    txt(ctx, f.name, 16, 33, 24, { italic: 1, line: 4.4, max: 200 }); const x = 30 + Math.min(200, width(ctx, f.name, 24)); for (let i = 0; i < f.hp; i++) heart(ctx, x + 6 + i * 15, 25, 5.8, '#ff4354', '#ffffff');
    txt(ctx, `${f.formation}, keeps ${Math.min(f.cap, f.hp)} cards`, x + 8 + f.hp * 15, 30, 12, { c: N.dim });
    L.forEach((m, i) => {
      const h = m.skills.length * row; board(ctx, 16, y, 448, h); mug(r, m, 21, y + Math.min(5, (h - 28) / 2), 28);
      txt(ctx, m.short, 56, y + 14, 13.5, { italic: 1, line: 2.4, max: 84 }); txt(ctx, `${PLACE[m.pos]}${i ? '' : L.length > 1 ? ', first' : ''}`, 56, y + 26, 10.5, { c: N.dim, max: 84 });
      m.skills.forEach((s, j) => {
        const k = SKILLS[s], Y = y + j * row; if (j) { ctx.fillStyle = N.rim; ctx.fillRect(146, Y, 310, 0.7); }
        drawIcon(r, k.icon, 146, Y + row / 2 - 12, 24); txt(ctx, k.name, 177, Y + 12.5, 13, { italic: 1, line: 2, c: '#e9c8ff' }); txt(ctx, WHEN[k.when], 456, Y + 12, 10, { align: 'right', c: N.dim });
        lines(ctx, k.text, 10.6, 276, 500).slice(0, 2).forEach((t, q) => txt(ctx, t, 177, Y + 22.5 + q * 10.4, 10.6, { w: 500 }));
      });
      y += h + gap;
    });
    txt(ctx, 'Everybody else is a mystery player without a skill.', 16, 258, 11, { c: N.dim }); txt(ctx, '{tap}: close', 464, 258, 13, { align: 'right', c: N.gold }); cross(ctx); ctx.restore();
  },
};
