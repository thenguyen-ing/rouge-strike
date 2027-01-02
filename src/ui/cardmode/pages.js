// Card mode: what opens over the match when you ask for it: a player, your piles, their hand, what has happened, the menu, and the end. Part of table.js.
import { SKILLS, TYPES, OWN } from '../../data/cardmode.js';
import { WHEN } from '../../data/cardskills.js';
import { BOSS_SKILLS } from '../../data/cardbosses.js';
import { skillsOf } from '../../engine/cardmode/skills.js';
import { drawIcon, hasIcon } from '../icons.js';
import { enter, pointer, reduced } from '../motion.js';
import { drawCard, heart, picture, typeBadge } from './art.js';
import { CLOSE, DONE, PILE_TAB } from './table_input.js';
import { N, TONE, fade, txt, lines, plate, key, view } from './ink.js';

const over = (b) => pointer.x >= b.x && pointer.x < b.x + b.w && pointer.y >= b.y && pointer.y < b.y + b.h;
export const GOLD = ['#fff3c0', '#f0a51c', '#7a2208'];
export const shade = (ctx, a) => { ctx.fillStyle = fade(N.ink, a); ctx.fillRect(view.x0, 0, view.w, 270); };
export function cross(ctx, b = CLOSE) {
  plate(ctx, b.x, b.y, b.w, b.h, { l: 6, r: 6, fill: [N.plate, N.navy], rim: over(b) ? '#ffffff' : null });
  for (const [w, c] of [[5.4, N.ink], [3, '#ffffff']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); for (const e of [1, -1]) { ctx.moveTo(b.x + b.w / 2 - 6, b.y + b.h / 2 - 6 * e); ctx.lineTo(b.x + b.w / 2 + 6, b.y + b.h / 2 + 6 * e); } ctx.stroke(); }
}
// a picture of a man with a frame of ink
export function framed(r, m, type, x, y, w, h, tone) { const { ctx } = r; picture(r, m, type, x, y, w, h, tone); ctx.lineJoin = 'round'; for (const [q, c] of [[5, N.ink], [1.8, '#ffffff']]) { ctx.strokeStyle = c; ctx.lineWidth = q; ctx.strokeRect(x, y, w, h); } }
export const POSE = { GK: 'save', DF: 'tackle', MF: 'onetwo', FW: 'shoot' }; export const PLACE = { GK: 'Keeper', DF: 'Defender', MF: 'Midfielder', FW: 'Forward' };
const upper = (s) => s.replace(/^./, (q) => q.toUpperCase());

export const pages = {
  // all he can do; for the team of a boss also what the boss has for all of them
  drawMan(r, m) {
    if (!m.skills.length && !m.copy && !this.M.teams[m.side].rules.length) { // a mystery player
      const { ctx } = r; shade(ctx, 0.86); framed(r, m, 'hero', 60, 24, 140, 222); txt(ctx, m.short, 222, 92, 24, { italic: 1, line: 4 }); txt(ctx, PLACE[m.pos], 222, 110, 13, { c: N.dim }); txt(ctx, 'Mystery player', 222, 138, 15, { c: N.gold, italic: 1 }); txt(ctx, 'No skill. He plays plain cards.', 222, 156, 12, { w: 500 }); cross(ctx); return;
    }
    const { ctx } = r, T = this.M.teams[m.side], B = T.rules.map((id) => BOSS_SKILLS[id]), now = skillsOf(m), L = [...new Set([...m.skills, m.lent, m.copy])].filter(Boolean), own = OWN[m.skill]; shade(ctx, 0.86);
    framed(r, m, m.skill ? POSE[m.pos] : 'hero', 20, 30, 128, 210); plate(ctx, 160, 28, 262, 26, { l: 8, r: 8, fill: m.side ? ['#5aa2ff', '#1c55c9'] : ['#ff6a52', '#c4182f'], brush: true }); txt(ctx, m.short, 174, 48, 21, { italic: 1, line: 4, max: 150 }); txt(ctx, PLACE[m.pos], 410, 46, 12, { align: 'right', line: 2.6 });
    if (!L.length) txt(ctx, 'Mystery player: no skill of his own.', 160, 74, 12, { w: 500 }); const room = B.length ? 100 : 150, step = Math.min(50, room / L.length), few = step < 44; let y = 62;
    for (const s of L) {
      const k = SKILLS[s], off = !now.includes(s), q = this.stateOf(m, s), W = lines(ctx, k.text, 10.4, 276).slice(0, 2); ctx.save(); if (off) ctx.globalAlpha *= 0.45;
      drawIcon(r, k.icon, 160, y, few ? 20 : 28); txt(ctx, k.name, 194, y + 10, few ? 13 : 15, { c: '#e9c8ff', italic: 1, max: 130 }); txt(ctx, off ? 'Switched off' : m.skills.includes(s) ? WHEN[k.when] : 'Copied', 470, y + 10, 10, { align: 'right', c: N.dim });
      W.forEach((t, i) => txt(ctx, t, 194, y + 21 + i * 10.6, 10.4, { w: 500 })); if (q) txt(ctx, `Now: ${q}`, few ? 330 : 194, few ? y + 10 : y + 21 + W.length * 10.6, 10.4, { c: N.good, max: few ? 90 : 276 }); ctx.restore(); y += step;
    }
    if (B.length) {
      txt(ctx, `The whole team of ${T.name}`, 160, 170, 12, { c: N.gold, italic: 1 }); const h = Math.min(24, 92 / B.length);
      B.forEach((b, i) => { const Y = 174 + i * h, q = this.stateOf(T.captain, T.rules[i]); drawIcon(r, b.icon, 160, Y, h - 5); txt(ctx, b.name, 184, Y + 8.5, 11, { c: '#ffb0a5' }); txt(ctx, b.text, 184, Y + 18, 9.6, { w: 500, max: 288 }); if (q) txt(ctx, q, 470, Y + 8.5, 9.6, { align: 'right', c: N.good, max: 170 }); });
    } else { txt(ctx, `His card: ${own.name}`, 160, 224, 14, { c: N.gold, italic: 1 }); txt(ctx, upper(own.text), 160, 238, 11, { w: 500, max: 300 }); }
    cross(ctx);
  },
  // your deck (in an order that tells nothing), your discards, what you have seen of theirs, what has happened
  drawView(r) {
    const { ctx } = r, V = this.view, n = V.cards.length, T = this.M.teams[1], empty = (s) => txt(ctx, s, 240, 140, 15, { align: 'center', c: N.dim }); ctx.save(); ctx.globalAlpha = reduced() ? 1 : enter(this.t - V.at, 0.18); shade(ctx, V.big ? 0.93 : 0.84);
    if (V.big) { drawCard(r, V.big, { x: 165, y: 30, w: 150, h: 210 }, { read: true, t: this.t }); cross(ctx); ctx.restore(); return; }
    if (V.pile === 'log') {
      txt(ctx, 'Match so far', 60, 33, 22, { italic: 1, line: 4 }); if (!this.notes.length) empty('Nothing yet');
      this.notes.slice(-9).forEach((q, i) => {
        const Y = 46 + i * 23.5; plate(ctx, 64, Y, 356, 21, { l: 4, r: 4, fill: [N.plate, N.navy] }); ctx.fillStyle = q.s ? N.them : N.you; ctx.fillRect(57, Y + 1, 4, 19);
        if (TYPES[q.icon]) typeBadge(r, q.icon, 80, Y + 10.5, 8); else if (q.icon && hasIcon(q.icon)) drawIcon(r, q.icon, 72, Y + 2.5, 16);
        txt(ctx, q.text, 96, Y + 14.6, 12.5, { max: 130 }); if (q.more) txt(ctx, q.more, 410, Y + 14.4, 10.5, { align: 'right', c: N.dim, w: 500, max: 178 });
      });
    } else if (V.pile === 'open') {
      txt(ctx, 'Their cards', 30, 33, 22, { italic: 1, line: 4 }); txt(ctx, `Hand ${T.hand.length}   Deck ${T.draw.length}   Discards ${this.discards(1).length}`, 180, 31, 13, { max: 220 }); if (!n) empty('You have not seen any card in their hand');
    } else {
      ['deck', 'disc'].forEach((id, i) => { const b = PILE_TAB(i), on = V.pile === id; key(ctx, { ...b, label: `${i ? 'Discards' : 'Deck'} ${i ? this.discards(0).length : this.M.teams[0].draw.length}`, tone: on ? 'red' : 'navy', size: 15 }, !on && over(b)); });
      txt(ctx, V.pile === 'deck' ? 'Shuffled: it does not tell what comes next' : 'The latest first', 315, 29, 11.5, { align: 'center', c: N.dim, max: 200 }); if (!n) empty(V.pile === 'deck' ? 'Empty: your discards are shuffled in when you draw' : 'Nothing here yet');
    }
    if (V.pile !== 'log') this.viewBoxes().forEach((b, i) => drawCard(r, V.cards[i], { x: b.x + 1.5, y: b.y + 2, w: b.w - 3, h: b.h - 4 }, { on: !!V.keyed && V.focus === i }));
    cross(ctx); ctx.restore();
  },
  drawMenu(r) { const { ctx } = r; shade(ctx, 0.84); txt(ctx, 'Paused', 240, 54, 28, { align: 'center', italic: 1, line: 5 }); this.menuKeys().forEach((b, i) => key(ctx, { ...b, size: 15, hot: !i, tone: 'navy' }, over(b) || this.menu.focus === i, 0)); cross(ctx); },
  drawOver(r) {
    const { ctx } = r, won = this.win === 0, T = this.M.teams; ctx.save(); ctx.globalAlpha = enter(this.t - this.t0, 0.4); shade(ctx, 0.86); framed(r, T[this.win].captain, 'joy', 62, 22, 150, 212, won ? GOLD : TONE.defence);
    txt(ctx, won ? 'VICTORY' : 'DEFEAT', 325, 96, 52, { align: 'center', italic: 1, line: 9, c: won ? N.gold : '#a9c9ff' });
    T.forEach((t, s) => { const gap = Math.min(15, 90 / t.max); for (let i = 0; i < t.max; i++) heart(ctx, 325 + (s ? 24 : -24) + (s ? i : -i) * gap, 118, 5.8, i < t.hp ? '#ff4354' : '#2a3350', i < t.hp ? '#ffffff' : null); }); txt(ctx, '–', 325, 123, 16, { align: 'center' });
    txt(ctx, `${this.M.goals} ${this.M.goals === 1 ? 'goal' : 'goals'} in ${this.M.count} turns`, 325, 145, 13, { align: 'center' }); key(ctx, { ...DONE, label: 'Go on', hot: true }, over(DONE), reduced() ? 0 : this.t); ctx.restore();
  },
};
