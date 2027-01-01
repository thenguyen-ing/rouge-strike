// Card mode: what stops the match for a moment, on a sheet of its own over the pitch so that nobody takes it for a card being played:
// a judgement, a duel of numbers, cards that have to be shown, and the cut-in when a player plays his own card. Part of the table (table.js).
import { C, D, COAL, WHITE, UI, LINE, OPP, accent, slab } from '../theme.js';
import { display, panel, rays } from '../chrome.js';
import { enter, pop, reduced } from '../motion.js';
import { audio } from '../../audio.js';
import { fx } from '../fx.js';
import { OWN, SKILLS, SUITS, SUIT_IDS, isCurse } from '../../data/cardmode.js';
import { BOSS_SKILLS } from '../../data/cardbosses.js';
import { BOX } from './stage.js';
import { PILES, HAND } from './flights.js';
import { drawCard, cardBack, turning, mug, suitIcon } from './art.js';

const signed = (v) => (v > 0 ? `+${v}` : `${v}`);
export const SHEET = { x: 104, y: 26, w: 272, h: 118 }, SUN = '#f4d77a';
const JUDGED = { x: 120, y: 53, w: 58, h: 76.5 }; // the card that is turned over
const SHOWN = [{ x: 146, y: 60, w: 49, h: 65 }, { x: 285, y: 60, w: 49, h: 65 }]; // yours, theirs
const GONE = [{ ...SHOWN[0], x: SHOWN[0].x - 130, y: 40 }, { ...SHOWN[1], x: SHOWN[1].x + 130, y: 40 }]; // where the lower card of a duel has been knocked
// A duel after both have chosen, in seconds: turned over, back, run, HIT. Returns how far a card is from its place (x towards the other one)
export const HIT = 0.8;
const MEET = 45.5; // half the gap between the two
function clash(u, lost) {
  const o = { x: 0, y: 0, r: 0, a: 1 }, k = (a, d) => Math.max(0, Math.min(1, (u - a) / d)), out = (v) => 1 - (1 - v) ** 3;
  if (u < 0) return o;
  if (u < HIT) { const b = out(k(0.36, 0.26)), f = k(0.64, HIT - 0.64) ** 2; o.x = -13 * b + (MEET + 13) * f; o.r = -0.1 * b * (1 - f) + 0.07 * f; return o; }
  if (!lost) { const b = k(HIT + 0.16, 0.34); o.x = MEET * (1 - out(b)) + 6 * out(k(HIT, 0.1)) * (1 - b); return o; }
  const f = k(HIT, 0.5); o.x = MEET - (MEET + 130) * out(f); o.y = -20 * Math.sin(Math.PI * Math.min(1, f * 0.8)); o.r = -2.4 * out(f); o.a = 1 - Math.max(0, f - 0.55) / 0.45; return o;
}
// why there is a judgement, what the two outcomes are called, and what they mean
const FOUL = { yes: 'Foul', no: 'Clean', ask: 'Was the Tackle of {m} a foul?' };
const TIRED = { yes: 'Draws', no: 'No cards', ask: 'Has {m} any strength left?' };
export const why = (e) => (SKILLS[e.reason] ?? BOSS_SKILLS[e.reason])?.judge ?? (e.reason === 'tired' ? TIRED : FOUL);
export function outcome(e) {
  const w = why(e), when = w.when, us = e.side === 0, it = us ? 'You' : 'They';
  if (e.reason === 'tired') return e.ok ? `${it} draw as always` : `${it} draw no cards this turn`;
  if (e.reason === 'fullcourt') return e.ok ? `${e.who.short} gets to the pass` : 'The pass goes through';
  if (e.reason === 'cointoss') return e.ok ? `${it} lose a card` : 'Nothing happens';
  if (!when) return e.ok ? (e.good.length > 1 ? 'Foul near goal: penalty' : 'Foul: free kick, one area forward') : `Clean: ${e.who.short} has the ball`;
  return { turn: e.ok ? `${it} draw 1 more card` : 'No extra card', shot: e.ok ? 'It counts as a Block' : 'It does not help', last: e.ok ? `${e.who.short} holds the Shoot` : 'The Shoot gets past him', strike: e.ok ? 'This Shoot costs 1 HP more' : 'A Shoot like any other', pass: e.ok ? `Offside: ${e.who.short} has the ball` : 'The 1-2 goes on', start: e.ok ? `${it} take the card` : 'That was the last one', press: e.ok ? `${us ? 'They' : 'You'} draw 1 card less` : `${us ? 'They' : 'You'} draw as always`, match: e.ok ? 'No card can block this Shoot' : 'A Shoot like any other', miss: e.ok ? 'He keeps the ball and may shoot again' : 'The ball is gone' }[when];
}

export const moments = {
  // ---- judgement ----
  openJudge(e) { this.show = { kind: 'judge', e, at: this.clock, open: null, cards: [{ card: e.card, side: e.side, at: this.clock }] }; this.used[e.side] = this.M.teams[e.side].disc.length; },
  // ---- duel: both choose a number ----
  openDuel(q) { if (this.show?.kind !== 'duel') { if (this.show) this.endShow(); this.show = { kind: 'duel', free: !!q.free, skill: q.skill, plus: [0, 0], by: q.who === this.M.car ? q.against : q.who, at: this.clock, open: null, won: null, level: false, cards: [null, null] }; } },
  showNumber(side, card) { if (this.show) this.show.cards[side] = { card, side, at: this.clock, from: side === 0 ? this.boxOf.get(card) ?? HAND : PILES[1].hand }; },
  // the two cards meet
  crash(e) {
    const S = this.show, n = (m) => m.short, { car } = this.M, by = (S?.won === e.side) ? car : e.by; if (S?.kind !== 'duel') return;
    audio.play('clash'); fx.shake(S.level ? 2 : 4, 0.25); fx.flash('#ffffff', 0.1); fx.sparks(240, SHOWN[0].y + 32);
    const what = e.level && e.free ? 'Level: nobody wins' : `${n(by)} wins the duel`, more = e.stakes ? (e.level ? 'Everybody keeps his card' : 'The winner takes both cards') : e.free && !e.dare && e.won ? `${n(car)} plays no cards this turn` : '', num = (c, i) => `${c.n}${S.plus[i] ? signed(S.plus[i]) : ''}`;
    this.tell(`${num(e.side === 0 ? e.mine : e.theirs, 0)} against ${num(e.side === 0 ? e.theirs : e.mine, 1)}: ${what}`, more);
    this.stage.at(0.15, () => audio.play(S.level && e.free ? 'move' : S.won === 0 ? 'coin' : 'cancel'));
    if (!(e.level && e.free)) this.stage.pose(e.won ? car : e.by, 'down');
  },
  // ---- cards a side has to show ----
  openReveal(e) { if (this.show) this.endShow(); this.show = { kind: 'reveal', side: e.side, who: e.who, skill: e.skill ?? null, at: this.clock, cards: e.cards.map((card) => ({ card, side: e.side, at: this.clock, from: e.side ? PILES[1].hand : this.boxOf.get(card) ?? HAND })) }; },
  revealBox(i, n) { const w = Math.min(49, 250 / n - 5), step = w + 6; return { x: 240 - ((n - 1) * step + w) / 2 + i * step, y: 84 - (w * 1.32) / 2, w, h: w * 1.32 }; },
  endShow() {
    const S = this.show; this.show = null;
    if (S.stakes) { S.cards.forEach((q) => { if (!q) return; const at = SHOWN[q.side]; if (this.M.teams[0].hand.includes(q.card)) { this.born.set(q.card, this.clock); this.comes.set(q.card, at); } else this.send(q.card, at, this.M.teams[1].hand.includes(q.card) ? PILES[1].hand : PILES[q.card.side].disc, { side: 1, into: this.M.teams[1].hand.includes(q.card) ? 'hand' : 'disc' }); }); return; }
    if (S.kind === 'reveal') { S.cards.forEach((q, i) => { if (S.side === 1 && this.M.teams[1].hand.includes(q.card)) this.send(q.card, this.revealBox(i, S.cards.length), PILES[1].hand, { side: 1, into: 'hand' }); }); return; }
    S.cards.forEach((q) => { if (q) { this.send(q.card, S.kind === 'judge' ? JUDGED : S.won !== null && !S.level && S.won !== q.side ? GONE[q.side] : SHOWN[q.side], PILES[q.side].disc, { side: q.side, into: 'disc', d: 0.4 }); this.used[q.side] = this.M.teams[q.side].disc.length; } });
  },
  drawShow(r) {
    const S = this.show; if (!S) return;
    const { ctx } = r, k = enter(this.clock - S.at, 0.2);
    ctx.save(); ctx.globalAlpha = k;
    r.rect(BOX.x, BOX.y, BOX.w, BOX.h, 'rgba(248,247,242,0.55)');
    panel(r, SHEET.x, SHEET.y, SHEET.w, SHEET.h, { tone: WHITE, edge: COAL, cut: 9, shadow: 3, drop: S.kind === 'judge' ? SUN : UI.main });
    if (S.kind === 'judge') this.drawJudge(r, S); else if (S.kind === 'reveal') this.drawReveal(r, S); else this.drawDuel(r, S);
    ctx.restore();
  },
  drawJudge(r, { e, at, open }) {
    const { yes, no, ask } = why(e), T = (s, x, y, o = {}) => r.text(s, x, y, { size: 8, ...o }), home = e.side === 0;
    display(r, 'Judgement', 192, 30, 17, { fill: COAL }); T(e.reason === 'foul' ? 'Every Tackle' : e.reason === 'tired' ? 'Exhausted' : `${SKILLS[e.reason] ? 'Skill' : 'Boss'}: ${(SKILLS[e.reason] ?? BOSS_SKILLS[e.reason]).name}`, 366, 34, { size: 7.4, bold: true, c: home ? C.red : C.blue, align: 'right', max: 84 });
    T(ask.replace('{m}', e.who.short), 192, 51, { bold: true, size: 9, max: 176 });
    const b = this.flyBox(PILES[e.side].deck, at, JUDGED, 0.4), t = open === null ? 0 : (this.clock - open) / 0.3 + (reduced() ? 9 : 0);
    if (open === null) cardBack(r, b, home); else turning(r, t, b, () => cardBack(r, b, home), () => drawCard(r, e.card, b));
    T(home ? 'Top of your deck' : 'Top of their deck', JUDGED.x + JUDGED.w / 2, 132, { size: 6.8, c: C.dim, align: 'center', max: 74 });
    // what each suit would mean, then the one that came
    if (e.over) this.drawNumber(r, e, t, open); else SUIT_IDS.forEach((s, i) => {
      const x = 192 + i * 44, good = e.good.includes(s), hit = t >= 1 && s === e.card.suit, p = hit ? pop(this.clock - open - 0.3, 0.25) : 0;
      faint(r, t >= 1 && !hit ? 0.35 : 1, () => {
        panel(r, x, 68, 40, 40, { tone: hit ? (good ? UI.sun : UI.off) : WHITE, edge: hit ? COAL : LINE, cut: 4, shadow: hit ? 2.4 : 0, line: hit ? 1.5 : 0.8 });
        const z = 15 + p * 3; suitIcon(r, s, x + 20 - z / 2, 79.5 - z / 2, z); T(good ? yes : no, x + 20, 96, { bold: good || hit, size: 7.2, c: good ? C.text : C.dim, align: 'center', max: 37 });
      });
    });
    if (t >= 1) { display(r, `${e.forced ? 'Overclock' : e.over ? e.card.n : isCurse(e.card) ? 'A curse' : SUITS[e.card.suit].name}: ${(e.ok ? yes : no).toLowerCase()}`, 192, 109, 15, { fill: e.ok ? UI.main : COAL, max: 172, k: 0.8 + 0.2 * pop(this.clock - open - 0.3, 0.25) }); T(outcome(e), 192, 129, { size: 8, c: C.text, max: 176 }); } else T(e.over ? 'The number of the card decides. Nothing to play.' : 'The suit of the card decides. Nothing to play.', 192, 118, { c: C.dim, max: 176 });
  },
  // a judgement that asks for a number: what it takes, and what has come
  drawNumber(r, e, t, open) {
    const T = (s, x, y, o = {}) => r.text(s, x, y, { size: 8, align: 'center', ...o }), need = Math.min(13, e.over), none = e.over > 13, box = (x, a, b, on, hit) => faint(r, t >= 1 && !hit ? 0.35 : 1, () => { panel(r, x, 68, 84, 40, { tone: hit ? (on ? UI.sun : UI.off) : WHITE, edge: hit ? COAL : LINE, cut: 4, shadow: hit ? 2.4 : 0, line: hit ? 1.5 : 0.8 }); display(r, a, x + 42, 73, 15, { align: 'center', fill: on ? UI.main : COAL, k: hit ? 0.8 + 0.2 * pop(this.clock - open - 0.3, 0.25) : 1 }); T(b, x + 42, 96, { bold: on, size: 7.2, c: on ? C.text : C.dim, max: 78 }); });
    const { yes, no } = why(e); box(192, none ? 'No number' : need === 13 ? '13' : `${need} to 13`, yes, true, t >= 1 && e.ok); box(280, `1 to ${need - (none ? 0 : 1)}`, no, false, t >= 1 && !e.ok);
  },
  drawReveal(r, S) {
    const T = (s, x, y, o = {}) => r.text(s, x, y, { size: 8, ...o }), n = S.cards.length, q = this.mine?.ask === 'give' ? this.mine : null, us = S.who.side === 0;
    display(r, S.judge ? 'Judgement' : S.side ? 'Their cards' : 'You show', 116, 30, 16, { fill: COAL }); mug(r, S.who, 342, 30, 20, !us); T(`${S.who.short}: ${S.skill ? SKILLS[S.skill].name : 'Foreseer'}`, 338, 36, { bold: true, size: 7.8, c: us ? C.red : C.blue, align: 'right', max: 120 });
    S.cards.forEach((c, i) => { const b = this.flyBox(c.from, c.at + i * 0.06, this.revealBox(i, n), 0.4), up = () => drawCard(r, c.card, b); if (S.side) turning(r, (this.clock - c.at - i * 0.06) / 0.4, b, () => cardBack(r, b, false), up); else up(); });
    T(q ? { tell: 'A card of this suit from your hand: nothing can block the next Shoot', scout: 'A card of one of these suits from your hand: draw 2', swap: 'Drop one of yours here to take it', retry: 'Put one of your cards in its place, or leave it' }[q.why] ?? '' : S.side ? 'These cards stay open to you (tap their hand)' : 'They have seen it now', 240, 129, { c: q ? C.text : C.dim, bold: !!q, align: 'center', max: 258 });
  },
  // Both cards turn over, draw back, run into each other, and the lower one is knocked off the sheet.
  drawDuel(r, S) {
    const T = (s, x, y, o = {}) => r.text(s, x, y, { size: 8, ...o }), car = this.M.car, men = car.side === 0 ? [car, S.by] : [S.by, car], ask = this.mine?.ask === 'duel', u = S.open === null ? -1 : reduced() ? 9 : this.clock - S.open, t = u < 0 ? 0 : u / 0.3, hit = u >= HIT, none = S.level && S.free;
    display(r, 'Duel of numbers', 240, 29, 17, { align: 'center' }); const K = SKILLS[S.skill] ?? SKILLS.duel; T(S.free ? `Skill: ${K.name}. ${car.short} asks for a duel.` : `Skill: ${K.name}. ${(K.fight ? car : S.by).short} goes for the ball.`, 240, 47.5, { size: 7.6, bold: true, c: (S.free ? car : S.by).side === 0 ? C.red : C.blue, align: 'center', max: 250 });
    SHOWN.forEach((b, i) => {
      const m = men[i], fx0 = i ? b.x + b.w + 6 : b.x - 34;
      mug(r, m, fx0, b.y + 6, 28, i === 1); T(m.short, fx0 + 14, b.y + 38, { bold: true, size: 7.4, align: 'center', max: 36 }); T(i ? 'They' : 'You', fx0 + 14, b.y + 48, { size: 6.8, c: i ? C.blue : C.red, align: 'center' });
      if (S.cards[i]) return; // an empty place that waits for a card
      const beat = ask && !i && !reduced() ? Math.sin(this.t * 6) * 1.2 : 0; r.ctx.setLineDash([4, 3]); r.outline(b.x - beat, b.y - beat, b.w + beat * 2, b.h + beat * 2, !i && ask ? UI.main : '#a9a69c', 1.6); r.ctx.setLineDash([]);
      T('?', b.x + b.w / 2, b.y + 20, { bold: true, size: 24, align: 'center', c: !i && ask ? UI.main : '#a9a69c' });
    });
    if (u < 0.3) display(r, 'vs', 240, 80, 16, { align: 'center', fill: UI.main });
    if (hit && u < HIT + 0.3) { const k = (u - HIT) / 0.3; r.ctx.save(); r.ctx.globalAlpha *= 1 - k; for (let i = 0; i < 10; i++) { const a = i * 0.628 + 0.2, d0 = 10 + k * 26, d1 = d0 + 16 * (1 - k) + 4; r.ctx.beginPath(); r.ctx.moveTo(240 + Math.cos(a) * d0, 92 + Math.sin(a) * d0); r.ctx.lineTo(240 + Math.cos(a) * d1, 92 + Math.sin(a) * d1); r.ctx.strokeStyle = i % 2 ? UI.main : COAL; r.ctx.lineWidth = 2.6; r.ctx.stroke(); } r.ctx.restore(); }
    if (u > HIT + 0.45) display(r, none ? 'Level' : S.won === 0 ? 'You win' : 'They win', 240, 78, 13, { align: 'center', fill: none ? COAL : S.won === 0 ? UI.main : '#416f9f', max: 80, k: 0.7 + 0.3 * pop(u - HIT - 0.45, 0.2) });
    // the one that loses first, so that the winner lies over it
    for (const i of S.won === 0 ? [1, 0] : [0, 1]) {
      const q = S.cards[i]; if (!q) continue;
      const b = SHOWN[i], lost = !S.level && S.won !== null && S.won !== i, w = clash(u, lost), d = i ? -1 : 1, c = { ...this.flyBox(q.from, q.at, b, 0.35) }; c.x += w.x * d; c.y += w.y;
      if (w.a <= 0) continue;
      const up = () => drawCard(r, q.card, c, { num: true, on: hit && !S.level && !lost }), { ctx } = r, cx = c.x + c.w / 2, cy = c.y + c.h / 2;
      ctx.save(); ctx.globalAlpha *= w.a; ctx.translate(cx, cy); ctx.rotate(w.r * d); ctx.translate(-cx, -cy);
      if (hit && !lost && S.plus[i]) r.text(signed(S.plus[i]), c.x + c.w - 4, c.y + 30, { bold: true, size: 10, align: 'right', c: S.plus[i] < 0 ? COAL : UI.main });
      if (i === 0) up(); else turning(r, t, c, () => cardBack(r, c, false), up);
      ctx.restore();
    }
    const won = S.won !== null && men[S.won], end = S.stakes ? (none ? 'The same number: everybody keeps his card' : `${S.won === 0 ? 'You take' : 'They take'} both cards`) : none ? 'The same number: nothing happens, both cards are gone' : K.stare ? (won === car ? 'Nothing happens, both cards are gone' : `${S.by.side ? 'You lose' : 'They lose'} 1 card more`) : K.dare ? (won === car ? { clear: 'No card can block his next Shoot this turn', hp: 'His next Shoot this turn costs 1 HP more', rob: `${car.side ? 'You lose' : 'They lose'} 1 card more`, draw: `${car.side ? 'They' : 'You'} draw ${K.dare.draw} cards` }[Object.keys(K.dare)[0]] : 'Nothing happens, both cards are gone') : K.fight ? (won === car ? `${car.short} has the ball again` : `${S.level ? 'Level: ' : ''}${S.by.short} keeps what he has stopped`) : K.standoff ? (won === car ? 'The Shoot goes in, and costs 1 HP more' : `${S.by.short} holds the Shoot`) : won && (S.free ? (won === car ? `${car.side ? 'One of yours' : 'One of theirs'} is stunned` : `${car.short} loses: no cards to play this turn`) : won === car ? `${S.level ? 'Level: ' : ''}${car.short} keeps the ball, ${S.by.short} is out of the way` : `${won.short} takes the ball from ${car.short}`);
    T(ask ? `Drag a number here. ${S.free || K.stare ? 'The higher one wins.' : 'The higher one wins the ball.'}` : hit ? end : S.free ? 'The higher number wins.' : K.stare ? 'The higher number wins. Level: nothing happens.' : K.fight ? `${car.short} needs the higher number.` : `The higher number wins. Level: good for ${car.short}.`, 240, 130, { c: hit ? C.text : C.dim, bold: hit, align: 'center', max: 256 });
  },

  // ---- his own card ----
  cutIn(who, card) { this.cut = { who, card, at: this.clock }; fx.flash('#ffffff', 0.18); fx.shake(2, 0.2); audio.play('shine'); audio.play('smash'); },
  // a goal against you: a short one
  concede(e) { this.cut = { who: e.who, goal: e.dmg, at: this.clock + 0.35 }; },
  drawCut(r) {
    const S = this.cut; if (!S) return;
    const D0 = S.goal ? 1.05 : 1.2, t = this.clock - S.at; if (t < 0) return; if (t > D0) { this.cut = null; return; }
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
      r.text(S.goal ? `${S.who.short} scores` : `${S.who.short} plays his own card`, tx, y + 14, { c: WHITE, bold: true, size: 9.4, max: 200 });
      display(r, S.goal ? 'Goal' : OWN[S.card.sig].name, tx, y + 25, 30, { fill: us ? SUN : WHITE, edge: COAL, drop: COAL, max: 200, k: 0.7 + 0.3 * p });
      const s = S.goal ? `your goal loses ${S.goal} HP` : OWN[S.card.sig].text; r.wrap(s[0].toUpperCase() + s.slice(1), 44).slice(0, 2).forEach((l, i) => r.text(l, tx, y + 62 + i * 10, { c: D.text, size: 8.8, max: 204 }));
    }
    ctx.restore();
  },
};
function faint(r, a, inside) { const { ctx } = r, was = ctx.globalAlpha; ctx.globalAlpha = was * a; inside(); ctx.globalAlpha = was; }
