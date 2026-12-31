// Card mode: what stops the match for a moment, on a sheet of its own over the pitch so that nobody takes it for a card being played:
// a judgement, a duel of numbers, and the cut-in when a player plays his own card. Part of the table (table.js).
import { C, D, COAL, WHITE, UI, LINE, OPP, accent, slab } from '../theme.js';
import { display, panel, rays } from '../chrome.js';
import { enter, pop, reduced } from '../motion.js';
import { audio } from '../../audio.js';
import { fx } from '../fx.js';
import { OWN, SKILLS, SUITS, SUIT_IDS } from '../../data/cardmode.js';
import { BOX } from './stage.js';
import { PILES, HAND } from './flights.js';
import { drawCard, cardBack, turning, mug, suitIcon } from './art.js';

export const SHEET = { x: 104, y: 26, w: 272, h: 118 }, SUN = '#f4d77a';
const JUDGED = { x: 120, y: 53, w: 58, h: 76.5 }; // the card that is turned over
const SHOWN = [{ x: 146, y: 60, w: 49, h: 65 }, { x: 285, y: 60, w: 49, h: 65 }]; // yours, theirs
// why there is a judgement, what the two outcomes are called, and what they mean
const FOUL = { yes: 'Foul', no: 'Clean', ask: 'Was the Tackle of {m} a foul?' };
const why = (e) => SKILLS[e.reason]?.judge ?? FOUL;
export function outcome(e) {
  const w = why(e), when = w.when, us = e.side === 0, it = us ? 'You' : 'They';
  if (!when) return e.ok ? (e.good.length > 1 ? 'Foul near goal: penalty' : 'Foul: free kick, one area forward') : `Clean: ${e.who.short} has the ball`;
  return { turn: e.ok ? `${it} draw 1 more card` : 'No extra card', shot: e.ok ? 'It counts as a Block' : 'It does not help', last: e.ok ? `${e.who.short} holds the Shoot` : 'The Shoot gets past him', miss: e.ok ? 'He keeps the ball and may shoot again' : 'The ball is gone' }[when];
}

export const moments = {
  // ---- judgement ----
  openJudge(e) { this.show = { kind: 'judge', e, at: this.clock, open: null, cards: [{ card: e.card, side: e.side, at: this.clock }] }; this.used[e.side] = this.M.teams[e.side].disc.length; },
  // ---- duel: both choose a number ----
  openDuel(q) { if (this.show?.kind !== 'duel') { if (this.show) this.endShow(); this.show = { kind: 'duel', by: q.against ?? q.who, at: this.clock, open: null, won: null, cards: [null, null] }; } },
  showNumber(side, card) { if (this.show) this.show.cards[side] = { card, side, at: this.clock, from: side === 0 ? this.boxOf.get(card) ?? HAND : PILES[1].hand }; },
  endShow() {
    const S = this.show; this.show = null;
    S.cards.forEach((q) => { if (q) { this.send(q.card, S.kind === 'judge' ? JUDGED : SHOWN[q.side], PILES[q.side].disc, { side: q.side, into: 'disc', d: 0.4 }); this.used[q.side] = this.M.teams[q.side].disc.length; } });
  },
  drawShow(r) {
    const S = this.show; if (!S) return;
    const { ctx } = r, k = enter(this.clock - S.at, 0.2);
    ctx.save(); ctx.globalAlpha = k;
    r.rect(BOX.x, BOX.y, BOX.w, BOX.h, 'rgba(248,247,242,0.55)');
    panel(r, SHEET.x, SHEET.y, SHEET.w, SHEET.h, { tone: WHITE, edge: COAL, cut: 9, shadow: 3, drop: S.kind === 'judge' ? SUN : UI.main });
    if (S.kind === 'judge') this.drawJudge(r, S); else this.drawDuel(r, S);
    ctx.restore();
  },
  drawJudge(r, { e, at, open }) {
    const { yes, no, ask } = why(e), T = (s, x, y, o = {}) => r.text(s, x, y, { size: 8, ...o }), home = e.side === 0;
    display(r, 'Judgement', 192, 30, 17, { fill: COAL }); T(e.reason === 'foul' ? 'Every Tackle' : `Skill: ${SKILLS[e.reason].name}`, 366, 34, { size: 7.4, bold: true, c: home ? C.red : C.blue, align: 'right', max: 84 });
    T(ask.replace('{m}', e.who.short), 192, 51, { bold: true, size: 9, max: 176 });
    const b = this.flyBox(PILES[e.side].deck, at, JUDGED, 0.4), t = open === null ? 0 : (this.clock - open) / 0.3 + (reduced() ? 9 : 0);
    if (open === null) cardBack(r, b, home); else turning(r, t, b, () => cardBack(r, b, home), () => drawCard(r, e.card, b));
    T(home ? 'Top of your deck' : 'Top of their deck', JUDGED.x + JUDGED.w / 2, 132, { size: 6.8, c: C.dim, align: 'center', max: 74 });
    // what each suit would mean, then the one that came
    SUIT_IDS.forEach((s, i) => {
      const x = 192 + i * 44, good = e.good.includes(s), hit = t >= 1 && s === e.card.suit, p = hit ? pop(this.clock - open - 0.3, 0.25) : 0;
      faint(r, t >= 1 && !hit ? 0.35 : 1, () => {
        panel(r, x, 68, 40, 40, { tone: hit ? (good ? UI.sun : UI.off) : WHITE, edge: hit ? COAL : LINE, cut: 4, shadow: hit ? 2.4 : 0, line: hit ? 1.5 : 0.8 });
        const z = 15 + p * 3; suitIcon(r, s, x + 20 - z / 2, 79.5 - z / 2, z); T(good ? yes : no, x + 20, 96, { bold: good || hit, size: 7.2, c: good ? C.text : C.dim, align: 'center', max: 37 });
      });
    });
    if (t >= 1) { display(r, `${SUITS[e.card.suit].name}: ${(e.ok ? yes : no).toLowerCase()}`, 192, 109, 15, { fill: e.ok ? UI.main : COAL, max: 172, k: 0.8 + 0.2 * pop(this.clock - open - 0.3, 0.25) }); T(outcome(e), 192, 129, { size: 8, c: C.text, max: 176 }); } else T('The suit of the card decides. Nothing to play.', 192, 118, { c: C.dim, max: 176 });
  },
  drawDuel(r, S) {
    const T = (s, x, y, o = {}) => r.text(s, x, y, { size: 8, ...o }), car = this.M.car, men = car.side === 0 ? [car, S.by] : [S.by, car], ask = this.mine?.ask === 'duel', t = S.open === null ? 0 : (this.clock - S.open) / 0.3 + (reduced() ? 9 : 0);
    display(r, 'Duel of numbers', 240, 29, 17, { align: 'center' }); T(`Skill: Shoulder. ${S.by.short} goes for the ball.`, 240, 47.5, { size: 7.6, bold: true, c: S.by.side === 0 ? C.red : C.blue, align: 'center', max: 250 });
    SHOWN.forEach((b, i) => {
      const q = S.cards[i], m = men[i], fx0 = i ? b.x + b.w + 6 : b.x - 34, won = t >= 1 && S.won === i;
      mug(r, m, fx0, b.y + 6, 28, i === 1); T(m.short, fx0 + 14, b.y + 38, { bold: true, size: 7.4, align: 'center', max: 36 }); T(i ? 'They' : 'You', fx0 + 14, b.y + 48, { size: 6.8, c: i ? C.blue : C.red, align: 'center' });
      if (!q) { // an empty place that waits for a card
        const beat = ask && !i && !reduced() ? Math.sin(this.t * 6) * 1.2 : 0; r.ctx.setLineDash([4, 3]); r.outline(b.x - beat, b.y - beat, b.w + beat * 2, b.h + beat * 2, !i && ask ? UI.main : '#a9a69c', 1.6); r.ctx.setLineDash([]);
        T('?', b.x + b.w / 2, b.y + 20, { bold: true, size: 24, align: 'center', c: !i && ask ? UI.main : '#a9a69c' }); return;
      }
      const c = this.flyBox(q.from, q.at, b, 0.35), up = () => drawCard(r, q.card, c, { num: true, dead: t >= 1 && !won, on: won });
      if (i === 0) up(); else turning(r, t, c, () => cardBack(r, c, false), up);
    });
    if (t >= 1) { display(r, S.won === 0 ? 'You win' : 'They win', 240, 78, 13, { align: 'center', fill: S.won === 0 ? UI.main : '#416f9f', max: 80 }); } else display(r, 'vs', 240, 80, 16, { align: 'center', fill: UI.main });
    const won = S.won !== null && men[S.won];
    T(ask ? 'Choose a number from your hand. The higher one wins the ball.' : t >= 1 && won ? (won === car ? `${S.cards[0].card.n === S.cards[1].card.n ? 'Level: ' : ''}${car.short} keeps the ball, ${S.by.short} is out of the way` : `${won.short} takes the ball from ${car.short}`) : `The higher number wins. Level: ${car.short} keeps the ball.`, 240, 130, { c: t >= 1 ? C.text : C.dim, bold: t >= 1, align: 'center', max: 256 });
  },

  // ---- his own card ----
  cutIn(who, card) { this.cut = { who, card, at: this.clock }; fx.flash('#ffffff', 0.18); fx.shake(2, 0.2); audio.play('shine'); audio.play('smash'); },
  drawCut(r) {
    const S = this.cut; if (!S) return;
    const D0 = 1.65, t = this.ev?.ev === 'bonus' ? Math.min(D0 - 0.23, this.clock - S.at) : this.clock - S.at; if (t > D0) { this.cut = null; return; }
    const { ctx } = r, us = S.who.side === 0, a = reduced() ? 1 : Math.min(1, t / 0.18), z = reduced() ? 0 : Math.max(0, (t - D0 + 0.22) / 0.22), col = us ? accent() : OPP, dir = us ? 1 : -1, y = 42, h = 86, e = 1 - (1 - a) ** 3;
    ctx.save(); ctx.beginPath(); ctx.rect(BOX.x, BOX.y, BOX.w, BOX.h); ctx.clip();
    r.rect(BOX.x, BOX.y, BOX.w, BOX.h, `rgba(41,41,41,${0.4 * e * (1 - z)})`);
    ctx.translate(-dir * (1 - e) * 380 + dir * z * z * 400, 0);
    slab(r, BOX.x - 30, y - 4, BOX.w + 60, h + 8, WHITE, { l: 0 }); slab(r, BOX.x - 30, y, BOX.w + 60, h, col, { l: 0 });
    ctx.beginPath(); ctx.rect(BOX.x - 30, y, BOX.w + 60, h); ctx.clip();
    rays(r, us ? 130 : 350, y + 44, this.t, WHITE, { alpha: 0.22, n: 16 });
    // lines of speed
    if (!reduced()) { ctx.fillStyle = 'rgba(255,255,255,0.45)'; for (let i = 0; i < 12; i++) { const v = (i * 0.37 + t * (1.4 + (i % 4) * 0.35)) % 1, w = 40 + (i % 3) * 26; ctx.fillRect(us ? BOX.x + BOX.w - v * (BOX.w + w) : BOX.x - w + v * (BOX.w + w), y + 4 + ((i * 29) % (h - 8)), w, 1); } }
    const push = reduced() ? 0 : t * 7 * dir, X = us ? 78 : 300;
    ctx.save(); ctx.translate(push, 0); mug(r, S.who, X, y - 6, 102, !us); ctx.restore();
    const tx = us ? 196 : 82, p = reduced() ? 1 : pop(t - 0.14, 0.24);
    if (t > 0.14 || reduced()) {
      r.text(`${S.who.short} plays his own card`, tx, y + 14, { c: WHITE, bold: true, size: 9.4, max: 200 });
      display(r, OWN[S.card.sig].name, tx, y + 25, 30, { fill: us ? SUN : WHITE, edge: COAL, drop: COAL, max: 200, k: 0.7 + 0.3 * p });
      const s = OWN[S.card.sig].text; r.wrap(s[0].toUpperCase() + s.slice(1), 44).slice(0, 2).forEach((l, i) => r.text(l, tx, y + 62 + i * 10, { c: D.text, size: 8.8, max: 204 }));
    }
    ctx.restore();
  },
};
function faint(r, a, inside) { const { ctx } = r, was = ctx.globalAlpha; ctx.globalAlpha = was * a; inside(); ctx.globalAlpha = was; }
