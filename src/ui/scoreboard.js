// The scoreboard of a match, over the stand at the top left: you, the score, them, the clock, the seconds of this turn, and a word
// about what is going on. A new goal rolls into place. It is told what to show and reads nothing by itself.
import { C, UI, COAL, WHITE } from './theme.js';
import { sideTone } from './chrome.js';
import { enter, reduced } from './motion.js';
import { football } from './common.js';
import { tip } from './tips.js';

const Y = 2, HH = 17, L = 2.6; // top, height, slant of its ends
const leaning = (ctx, x, w, y = Y, h = HH) => { ctx.beginPath(); ctx.moveTo(x + L, y); ctx.lineTo(x + w + L, y); ctx.lineTo(x + w - L, y + h); ctx.lineTo(x - L, y + h); ctx.closePath(); };
const piece = (r, x, w, tone) => { leaning(r.ctx, x, w); r.ctx.fillStyle = tone; r.ctx.fill(); };
const YOU = 46, BOX = 48, CLOCK = 48, SECS = 21;

export class Scoreboard {
  constructor() { this.shown = null; this.goal = null; this.slot = ''; this.slotAt = 0; }

  // `s` = { score, home (has the ball), name, half, turn, tph, left (0..1 of this turn), secs (null: hidden), status: { text, home, loud } }
  // A lesson has no clock (`tph` over 99). Returns where the next thing beside it may start.
  draw(r, t, s, x = 9) {
    const { ctx } = r;
    if (this.shown) for (const k of ['home', 'away']) if (s.score[k] > this.shown[k]) this.goal = { side: k, was: this.shown[k], at: t }; // first seen now, so it counts up now
    this.shown = { ...s.score };
    const age = this.goal ? t - this.goal.at : 9, hot = age < 2.4, aw = Math.max(48, Math.min(98, s.name.length * 5 + 24)), timed = s.tph < 99, total = YOU + BOX + aw + (timed ? CLOCK : 0) + (s.secs === null ? 0 : SECS);
    leaning(ctx, x - 1.2, total + 4, Y - 1.2, HH + 4.2); ctx.fillStyle = COAL; ctx.fill();
    piece(r, x, YOU, sideTone(true));
    r.text('You', x + (s.home ? 28 : 23), Y + 3.6, { c: WHITE, size: 9.6, bold: true, align: 'center' });
    const ax = x + YOU + BOX;
    piece(r, ax, aw, sideTone(false));
    r.text(s.name, ax + aw / 2 - (s.home ? 0 : 5), Y + 3.6, { c: WHITE, size: 9.6, bold: true, align: 'center', max: aw - (s.home ? 10 : 20) });
    const bx = s.home ? x + 10 : ax + aw - 8; // the ball lies on the side that has it
    r.circle(bx, Y + HH / 2, 4.9, COAL);
    football(r, bx, Y + HH / 2, 4, reduced() ? 0 : t * (s.home ? 1.5 : -1.5));
    this.score(r, x + YOU, age, hot, s.score);
    let cx = ax + aw; // the clock: turns of this half
    if (timed) {
      piece(r, cx, CLOCK, UI.raised);
      r.text(s.half === 1 ? '1st' : '2nd', cx + 7, Y + 4.4, { c: C.dim, size: 7.4, bold: true });
      r.text(`${Math.min(s.turn + 1, s.tph)}/${s.tph}`, cx + 43, Y + 3.2, { size: 9.4, bold: true, align: 'right' });
      r.rect(cx + 2, Y + HH - 2.4, 42, 1.4, UI.deep); r.rect(cx + 2, Y + HH - 2.4, (42 * s.turn) / s.tph, 1.4, UI.main);
      cx += CLOCK;
    }
    if (s.secs !== null) { // seconds before this turn is gone
      const soon = s.left < 0.4;
      piece(r, cx, SECS, soon ? UI.main : UI.sun);
      r.text(s.secs, cx + 10, Y + 2.8 - (soon && !reduced() ? Math.abs(Math.sin(t * 6)) * 0.8 : 0), { c: soon ? WHITE : COAL, size: 10.4, bold: true, align: 'center' });
      r.rect(cx + 1, Y + HH - 2.4, 17 * s.left, 1.4, soon ? WHITE : COAL);
      tip(r, { name: 'Time for this turn', desc: 'Running without an action costs a turn when it reaches zero. Every action starts it again.' }, cx, Y, SECS, HH);
      cx += SECS;
    }
    return s.status ? this.word(r, t, s.status, cx) : cx;
  }

  score(r, sx, age, hot, score) {
    const { ctx } = r, k = hot ? Math.max(0, 1 - age / 0.5) : 0, z = hot && !reduced() ? 1 + 0.22 * Math.sin(Math.min(1, age / 0.34) * Math.PI) : 1, mx = sx + BOX / 2, my = Y + HH / 2;
    ctx.save();
    ctx.translate(mx, my); ctx.scale(z, z); ctx.translate(-mx, -my);
    leaning(ctx, sx, BOX); ctx.fillStyle = hot ? UI.sun : COAL; ctx.fill();
    ctx.clip();
    const c = hot ? COAL : WHITE;
    for (const [side, X] of [['home', sx + 13], ['away', sx + BOX - 13]]) { // the old number leaves upwards, the new one comes from below
      const roll = this.goal?.side === side ? enter(age - 0.12, 0.26) : 1;
      if (roll < 1) r.text(this.goal.was, X, Y - 0.2 - roll * HH, { c, size: 13.5, bold: true, align: 'center' });
      r.text(score[side], X, Y - 0.2 + (1 - roll) * HH, { c, size: 13.5, bold: true, align: 'center' });
    }
    r.rect(mx - 3, my - 0.8, 6, 1.8, hot ? COAL : UI.main);
    ctx.restore();
    if (k > 0 && !reduced()) { ctx.save(); ctx.globalAlpha = k; leaning(ctx, sx - 4 - (1 - k) * 8, BOX + 8 + (1 - k) * 16, Y - 2, HH + 4); ctx.strokeStyle = UI.main; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
  }

  // whose ball it is, or what is about to happen; `loud` in yellow
  word(r, t, { text, home, loud }, cx) {
    const { ctx } = r;
    if (this.slot !== text) { this.slot = text; this.slotAt = t; }
    const w = text.length * 4.5 + 13, q = enter(t - this.slotAt, 0.2), X = cx + 5 - (1 - q) * 10;
    ctx.save(); ctx.globalAlpha = q;
    leaning(ctx, X, w, Y + 1.5, HH - 3); ctx.fillStyle = loud ? UI.sun : sideTone(home); ctx.fill(); ctx.strokeStyle = COAL; ctx.lineWidth = 1; ctx.stroke();
    r.text(text, X + w / 2, Y + 4.4, { c: loud ? UI.onSun : WHITE, size: 8, bold: true, align: 'center', max: w - 5 });
    ctx.restore();
    return cx + w + 8;
  }
}
