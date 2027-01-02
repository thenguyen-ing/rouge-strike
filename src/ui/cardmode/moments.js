// Card mode: what stops the match for a moment, on a sheet of its own over the pitch so that nobody takes it for a card being played:
// a judgement, a duel of numbers, cards that have to be shown, and the cut-in when a player plays his own card. Part of the table (table.js).
import { enter, pop, reduced } from '../motion.js';
import { figure } from '../figure.js';
import { lookOf } from '../look.js';
import { noise, speedLines } from '../manga.js';
import { drawIcon } from '../icons.js';
import { audio } from '../../audio.js';
import { fx } from '../fx.js';
import { OWN, SKILLS, SUITS, SUIT_IDS, cardName, isCurse } from '../../data/cardmode.js';
import { BOSS_SKILLS } from '../../data/cardbosses.js';
import { PILES, HAND } from './flights.js';
import { drawCard, cardBack, turning, mug, picture, kitOf } from './art.js';
import { N, TONE, toneOf, clamp, lerp, ease, back, fade, txt, lines, hexa, glow, ball, view } from './ink.js';

const signed = (v) => (v > 0 ? `+${v}` : `${v}`), GOLD = ['#fff3c0', '#f0a51c', '#7a2208'];
const at = (x, y, w) => ({ x: x - w / 2, y: y - w * 0.7, w, h: w * 1.4 });
export const SHEET = { x: 80, y: 32, w: 320, h: 158 }; // a tap in here goes on
const JUDGED = at(240, 112, 68); // the card that is turned over
const SHOWN = [at(158, 114, 66), at(322, 114, 66)]; // yours, theirs
const GONE = [{ ...SHOWN[0], x: SHOWN[0].x - 150, y: 40 }, { ...SHOWN[1], x: SHOWN[1].x + 150, y: 40 }]; // where the lower card of a duel has been knocked
// A duel after both have chosen, in seconds: turned over, back, run, HIT. Returns how far a card is from its place (x towards the other one)
export const HIT = 0.8;
const MEET = 48; // half the gap between the two
function clash(u, lost) {
  const o = { x: 0, y: 0, r: 0, a: 1 }, k = (a, d) => Math.max(0, Math.min(1, (u - a) / d)), out = (v) => 1 - (1 - v) ** 3;
  if (u < 0) return o;
  if (u < HIT) { const b = out(k(0.36, 0.26)), f = k(0.64, HIT - 0.64) ** 2; o.x = -13 * b + (MEET + 13) * f; o.r = -0.1 * b * (1 - f) + 0.07 * f; return o; }
  if (!lost) { const b = k(HIT + 0.16, 0.34); o.x = MEET * (1 - out(b)) + 6 * out(k(HIT, 0.1)) * (1 - b); return o; }
  const f = k(HIT, 0.5); o.x = MEET - (MEET + 150) * out(f); o.y = -20 * Math.sin(Math.PI * Math.min(1, f * 0.8)); o.r = -2.4 * out(f); o.a = 1 - Math.max(0, f - 0.55) / 0.45; return o;
}
const title = (ctx, s, y = 52, z = 22, c = N.text) => txt(ctx, s, 240, y, z, { align: 'center', italic: 1, line: z * 0.19, c, max: 300 });
const note = (ctx, s, y, c = N.text, n = 2) => lines(ctx, s, 11.5, 300).slice(0, n).forEach((q, i) => txt(ctx, q, 240, y + i * 12.5, 11.5, { align: 'center', line: 2.8, c }));
// why there is a judgement, what the two outcomes are called, and what they mean
const FOUL = { yes: 'Foul', no: 'Clean', ask: 'Was the Tackle of {m} a foul?' };
const TIRED = { yes: 'Draws', no: 'No cards', ask: 'Has {m} any strength left?' };
// Any keeper against a Shoot that has beaten everybody: a card of its suit for every Block that is missing
const KEEPER = (n) => ({ yes: n > 1 ? 'Got a hand to it' : 'Saved', no: 'Beaten', ask: n > 1 ? `{m} needs the suit of the Shoot ${n} times` : '{m} needs the suit of the Shoot' });
export const why = (e) => e.reason === 'keeper' ? KEEPER(e.need) : (SKILLS[e.reason] ?? BOSS_SKILLS[e.reason])?.judge ?? (e.reason === 'tired' ? TIRED : FOUL);
export function outcome(e) {
  const w = why(e), when = w.when, us = e.side === 0, it = us ? 'You' : 'They';
  if (e.reason === 'tired') return e.ok ? `${it} draw as always` : `${it} draw no cards this turn`;
  if (e.reason === 'keeper') return !e.ok ? 'The Shoot gets past him' : e.need > 1 ? `${e.need - 1} more to hold the Shoot` : `${e.who.short} holds the Shoot`;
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
  revealBox(i, n) { const w = Math.min(74, 320 / n - 8), step = w + 8; return at(240 + (i - (n - 1) / 2) * step, 116, w); },
  endShow() {
    const S = this.show; this.show = null;
    if (S.stakes) { S.cards.forEach((q) => { if (!q) return; const at = SHOWN[q.side]; if (this.M.teams[0].hand.includes(q.card)) { this.born.set(q.card, this.clock); this.comes.set(q.card, at); } else this.send(q.card, at, this.M.teams[1].hand.includes(q.card) ? PILES[1].hand : PILES[q.card.side].disc, { side: 1, into: this.M.teams[1].hand.includes(q.card) ? 'hand' : 'disc' }); }); return; }
    if (S.kind === 'reveal') { S.cards.forEach((q, i) => { if (S.side === 1 && this.M.teams[1].hand.includes(q.card)) this.send(q.card, this.revealBox(i, S.cards.length), PILES[1].hand, { side: 1, into: 'hand' }); }); return; }
    S.cards.forEach((q) => { if (q) { this.send(q.card, S.kind === 'judge' ? JUDGED : S.won !== null && !S.level && S.won !== q.side ? GONE[q.side] : SHOWN[q.side], PILES[q.side].disc, { side: q.side, into: 'disc', d: 0.4 }); this.used[q.side] = this.M.teams[q.side].disc.length; } });
  },
  drawShow(r) {
    const S = this.show; if (!S) return; const { ctx } = r; ctx.save(); ctx.globalAlpha = enter(this.clock - S.at, 0.2);
    if (S.kind === 'judge') this.drawJudge(r, S); else if (S.kind === 'reveal') this.drawReveal(r, S); else this.drawDuel(r, S); ctx.restore();
  },
  // The suits that count stand beside the card, so the result is seen before it is read.
  drawJudge(r, { e, at: t0, open }) {
    const { ctx } = r, { yes, no, ask } = why(e), home = e.side === 0, foul = e.reason === 'foul', fine = e.ok !== (foul || e.reason === 'cointoss'), info = SKILLS[e.reason] ?? BOSS_SKILLS[e.reason];
    const b = this.flyBox(PILES[e.side].deck, t0, JUDGED, 0.4), t = open === null ? 0 : (this.clock - open) / 0.3 + (reduced() ? 9 : 0), done = clamp(t - 1);
    title(ctx, foul ? 'Foul?' : e.reason === 'tired' ? 'Exhausted' : e.reason === 'keeper' ? 'The keeper' : info?.name ?? 'Judgement', 50, 22, foul ? N.gold : '#e9c8ff'); if (!done) note(ctx, ask.replace('{m}', e.who.short), 63, N.text, 1);
    if (done) glow(ctx, 240, 112, 95, fine ? N.good : N.danger, 0.5 * done);
    if (open === null) cardBack(r, b, home); else turning(r, t, b, () => cardBack(r, b, home), () => drawCard(r, e.card, b));
    if (e.over) { const need = Math.min(13, e.over); txt(ctx, e.over > 13 ? 'No number' : need === 13 ? '13' : `${need} to 13`, 150, 116, 17, { align: 'center', line: 3, c: done && e.ok ? N.good : N.text }); txt(ctx, yes, 150, 130, 11, { align: 'center', line: 2.6 }); } else SUIT_IDS.forEach((s, i) => {
      const ok = e.good.includes(s), X = i < 2 ? 142 + i * 34 : 304 + (i - 2) * 34, hit = done > 0 && e.card.suit === s, z = hit ? 12 + 4 * pop(this.clock - open - 0.3, 0.25) : 13; ctx.save(); if (!ok && !hit) ctx.globalAlpha *= 0.4; if (hit) glow(ctx, X, 112, 26, '#ffffff', 0.8);
      hexa(ctx, X, 112, z); ctx.fillStyle = ok || hit ? SUITS[s].color : '#333d5c'; ctx.fill(); ctx.strokeStyle = N.ink; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = ok ? '#ffffff' : N.rim; ctx.lineWidth = 1.3; ctx.stroke(); drawIcon(r, SUITS[s].icon, X - z * 0.62, 112 - z * 0.62, z * 1.24); ctx.restore();
    });
    if (!done) return; const z = reduced() ? 1 : lerp(1.5, 1, back(done)); ctx.save(); ctx.globalAlpha *= done; ctx.translate(240, 180); ctx.scale(z, z); txt(ctx, `${e.forced ? 'Overclock: ' : isCurse(e.card) ? 'A curse: ' : ''}${e.ok ? yes : no}`, 0, 0, 22, { align: 'center', italic: 1, line: 4, c: fine ? N.good : '#ff7a80' }); txt(ctx, outcome(e), 0, 13, 11.5, { align: 'center', line: 2.8 }); ctx.restore();
  },
  drawReveal(r, S) {
    const { ctx } = r, n = S.cards.length, q = this.mine?.ask === 'give' ? this.mine : null, us = S.who.side === 0;
    title(ctx, S.judge ? 'Change it?' : S.side ? 'They show' : 'You show', 50); mug(r, S.who, 92, 40, 30); txt(ctx, S.who.short, 107, 82, 11, { align: 'center', line: 2.6, c: us ? '#ffb0a5' : '#a8ccff' });
    S.cards.forEach((c, i) => { const b = this.flyBox(c.from, c.at + i * 0.06, this.revealBox(i, n), 0.4), up = () => drawCard(r, c.card, b); if (S.side) turning(r, (this.clock - c.at - i * 0.06) / 0.4, b, () => cardBack(r, b, false), up); else up(); });
    note(ctx, q ? { tell: 'A card of this suit: nothing can block the next Shoot', scout: 'A card of one of these suits: draw 2', swap: 'Drop one of yours to take it', retry: this.sub }[q.why] ?? '' : S.side ? 'They stay open to you: tap their hand' : 'They have seen it now', 181);
  },
  // Both cards turn over, draw back, run into each other, and the lower one is knocked away.
  drawDuel(r, S) {
    const { ctx } = r, car = this.M.car, men = car.side === 0 ? [car, S.by] : [S.by, car], ask = this.mine?.ask === 'duel', u = S.open === null ? -1 : reduced() ? 9 : this.clock - S.open, t = u < 0 ? 0 : u / 0.3, hit = u >= HIT, none = S.level && S.free, K = SKILLS[S.skill] ?? SKILLS.duel, told = u > HIT + 0.3;
    title(ctx, told ? (none ? 'Level' : S.won === 0 ? 'You win' : 'They win') : 'Duel', 50, 25, told ? (none ? N.text : S.won === 0 ? N.good : '#8fbcff') : N.gold);
    if (!told) note(ctx, K.fight ? `${car.short} needs the higher number` : 'The highest number wins', 63, N.text, 1);
    SHOWN.forEach((b, i) => {
      const m = men[i], X = i ? b.x + b.w + 10 : b.x - 42; mug(r, m, X, b.y + 20, 32); txt(ctx, m.short, X + 16, b.y + 64, 11, { align: 'center', line: 2.6, c: i ? '#a8ccff' : '#ffb0a5', max: 46 });
      if (S.cards[i]) return; const beat = ask && !i && !reduced() ? Math.sin(this.t * 6) * 1.4 : 0; ctx.setLineDash([5, 4]); ctx.strokeStyle = !i && ask ? N.gold : fade('#ffffff', 0.5); ctx.lineWidth = 1.8; ctx.strokeRect(b.x - beat, b.y - beat, b.w + beat * 2, b.h + beat * 2); ctx.setLineDash([]); txt(ctx, '?', b.x + b.w / 2, b.y + b.h / 2 + 13, 36, { align: 'center', c: !i && ask ? N.gold : fade('#ffffff', 0.5) });
    });
    if (u < 0.3) txt(ctx, 'VS', 240, 122, 22, { align: 'center', italic: 1, line: 4 });
    if (hit && u < HIT + 0.3) { const k = (u - HIT) / 0.3; ctx.save(); ctx.globalAlpha *= 1 - k; for (let i = 0; i < 12; i++) { const a = i * 0.524 + 0.2, d0 = 12 + k * 32, d1 = d0 + 20 * (1 - k) + 4; ctx.beginPath(); ctx.moveTo(240 + Math.cos(a) * d0, 114 + Math.sin(a) * d0); ctx.lineTo(240 + Math.cos(a) * d1, 114 + Math.sin(a) * d1); ctx.strokeStyle = i % 2 ? N.gold : '#ffffff'; ctx.lineWidth = 3; ctx.stroke(); } ctx.restore(); }
    // the one that loses first, so that the winner lies over it
    for (const i of S.won === 0 ? [1, 0] : [0, 1]) {
      const q = S.cards[i]; if (!q) continue;
      const lost = !S.level && S.won !== null && S.won !== i, w = clash(u, lost), d = i ? -1 : 1, c = { ...this.flyBox(q.from, q.at, SHOWN[i], 0.35) }; c.x += w.x * d; c.y += w.y; if (w.a <= 0) continue;
      const cx = c.x + c.w / 2, cy = c.y + c.h / 2, up = () => drawCard(r, q.card, c, { num: true }); if (hit && !S.level && !lost) glow(ctx, cx, cy, 72, N.gold, 0.7);
      ctx.save(); ctx.globalAlpha *= w.a; ctx.translate(cx, cy); ctx.rotate(w.r * d); ctx.translate(-cx, -cy); if (i === 0) up(); else turning(r, t, c, () => cardBack(r, c, false), up); ctx.restore();
      if (hit && !lost && S.plus[i]) txt(ctx, signed(S.plus[i]), cx + 20, c.y + 30, 20, { align: 'center', line: 4, c: S.plus[i] < 0 ? '#ff8d8f' : N.good });
    }
    const won = S.won !== null && men[S.won], end = S.stakes ? (none ? 'The same number: everybody keeps his card' : `${S.won === 0 ? 'You take' : 'They take'} both cards`) : none ? 'The same number: nothing happens, both cards are gone' : K.stare ? (won === car ? 'Nothing happens, both cards are gone' : `${S.by.side ? 'You lose' : 'They lose'} 1 card more`) : K.dare ? (won === car ? { clear: 'No card can block his next Shoot this turn', hp: 'His next Shoot this turn costs 1 HP more', rob: `${car.side ? 'You lose' : 'They lose'} 1 card more`, draw: `${car.side ? 'They' : 'You'} draw ${K.dare.draw} cards` }[Object.keys(K.dare)[0]] : 'Nothing happens, both cards are gone') : K.fight ? (won === car ? `${car.short} has the ball again` : `${S.level ? 'Level: ' : ''}${S.by.short} keeps what he has stopped`) : K.standoff ? (won === car ? 'The Shoot goes in, and costs 1 HP more' : `${S.by.short} holds the Shoot`) : won && (S.free ? (won === car ? `${car.side ? 'One of yours' : 'One of theirs'} is stunned` : `${car.short} loses: no cards to play this turn`) : won === car ? `${S.level ? 'Level: ' : ''}${car.short} keeps the ball, ${S.by.short} is out of the way` : `${won.short} takes the ball from ${car.short}`);
    if (hit) note(ctx, end || '', 181); else if (ask) note(ctx, this.sub || 'Only the number counts, the card is gone afterwards', 177); else if (!S.free && !K.fight && !K.stare) note(ctx, `Level: good for ${car.short}`, 181);
  },
  // ---- a penalty: three corners, and the keeper in full size ----
  drawPenalty(r, e = null, a = 0) {
    const { ctx } = r, q = this.mine, k = e ? clamp(a / 0.45) : 0, X = (i) => 148 + i * 92, side = e ? e.dive - 1 : 0, end = e && k >= 1, K = this.M.teams[1 - (e?.side ?? this.M.side)].men[0], g = ctx.createLinearGradient(0, 154, 0, 225);
    ctx.fillStyle = fade(N.ink, 0.35); ctx.fillRect(view.x0, 0, view.w, 270); g.addColorStop(0, '#2c9a55'); g.addColorStop(1, '#0c4a2c'); ctx.fillStyle = g; ctx.fillRect(view.x0, 154, view.w, 120);
    ctx.fillStyle = fade('#0a1230', 0.8); ctx.fillRect(100, 62, 280, 92); const net = () => { ctx.beginPath(); for (let i = 0; i <= 28; i++) { ctx.moveTo(100 + i * 10, 62); ctx.lineTo(100 + i * 10, 154); } for (let i = 0; i <= 9; i++) { ctx.moveTo(100, 62 + i * 10.2); ctx.lineTo(380, 62 + i * 10.2); } ctx.stroke(); }; ctx.strokeStyle = fade(N.ink, 0.6); ctx.lineWidth = 1.6; net(); ctx.strokeStyle = fade('#ffffff', 0.35); ctx.lineWidth = 0.6; net();
    for (const [w, c] of [[9, N.ink], [5.4, '#ffffff']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); for (const [x, y] of [[100, 156], [100, 62], [380, 62], [380, 156]]) ctx.lineTo(x, y); ctx.stroke(); }
    ctx.save(); ctx.translate(e ? lerp(240, X(e.dive) - side * 8, ease(k)) : 240, e && side ? 122 - 10 * Math.sin(k * Math.PI * 0.5) : 126); ctx.scale(side < 0 ? -4.5 : 4.5, 4.5); figure(ctx, lookOf(K.p), kitOf(K), side ? 'dive' : e ? 'jump' : 'ready', this.t * 6, e ? a : null); ctx.restore(); // the picture of the dive goes to the right
    if (!e) [0, 1, 2].forEach((i) => { const on = this.keyed && this.focus === i; ctx.globalAlpha = q.out === i ? 0.2 : 0.92; for (const [s, c] of [[on ? 28 : 23, N.ink], [on ? 26 : 21, N.danger], [on ? 18 : 14, '#ffffff'], [on ? 10 : 7, N.danger]]) { ctx.beginPath(); ctx.arc(X(i), i === 1 ? 84 : 100, s + (reduced() ? 0 : Math.sin(this.t * 5)), 0, 7); ctx.fillStyle = c; ctx.fill(); } ctx.globalAlpha = 1; });
    const bx = e ? lerp(240, X(e.at), k) : 240, by = e ? lerp(184, 92, ease(k)) : 184; if (k > 0 && k < 1) for (let i = 6; i > 0; i--) { ctx.fillStyle = fade('#ff8a2a', 0.45 - i * 0.05); ctx.beginPath(); ctx.arc(lerp(bx, 240, i * 0.07), by + i * 9, 11 - i, 0, 7); ctx.fill(); } ball(ctx, bx, by, lerp(13, 8, k), (e ? this.t * 9 : 0) + 0.3);
    title(ctx, end ? (e.saved ? 'Saved' : 'In') : e ? 'Penalty' : q.role === 'keep' ? 'Which way do you dive?' : 'Pick your spot', 52, end ? 30 : 21, end ? (e.saved === (e.side === 1) ? N.good : '#ff7a80') : N.gold);
    if (!e && q.out !== null) note(ctx, 'A skill of the keeper has ruled one out', 176);
  },
  drawKick(r) { if (this.ev?.ev === 'kick') this.drawPenalty(r, this.ev, this.et); },

  // ---- his own card ----
  cutIn(who, card) { this.cut = { kind: 'own', who, card, at: this.clock, d: 1.3 }; fx.flash('#ffffff', 0.18); audio.play('shine'); audio.play('smash'); },
  // a goal against you
  concede(e) { this.cut = { kind: 'goal', who: e.who, dmg: e.dmg, hp: e.hp, at: this.clock + 0.35, d: 1.5 }; },
  // the band across the screen: a Shoot, his own card, a goal. Yours come from the left, theirs from the right.
  drawCut(r) {
    const C = this.scene ?? this.cut; if (!C) return; const { ctx } = r, a = this.scene ? C.t : this.clock - C.at; if (a < 0) return; if (a > C.d && !this.scene) { this.cut = null; return; }
    const goal = C.kind === 'goal', us = C.who.side === 0, s = us ? 1 : -1, k = reduced() ? 1 : ease(a / 0.16), o = clamp((C.d - a) / 0.14), h = (goal ? 176 : 126) * Math.min(k, o), y = 118; if (h < 2) return;
    const tone = !goal ? toneOf(C.card.type) : us ? TONE.attack : TONE.defence, L = us ? [tone[1], tone[2]] : [tone[2], tone[1]], w = goal ? 190 : 176, x = (us ? 40 : 440 - w) + s * (a * 14 - (1 - k) * 120);
    const band = () => { ctx.beginPath(); for (const [u, e] of [[view.x0 - 4, -h / 2 + 14 * s], [view.x1 + 4, -h / 2 - 14 * s], [view.x1 + 4, h / 2 - 14 * s], [view.x0 - 4, h / 2 + 14 * s]]) ctx.lineTo(u, y + e); ctx.closePath(); };
    ctx.fillStyle = fade(N.ink, 0.6 * Math.min(k, o)); ctx.fillRect(view.x0, 0, view.w, 270); ctx.save(); band(); ctx.save(); ctx.clip();
    const g = ctx.createLinearGradient(view.x0, 0, view.x1, 0); L.forEach((c, i) => g.addColorStop(i, c)); ctx.fillStyle = g; ctx.fillRect(view.x0, 0, view.w, 270); if (!reduced()) speedLines(ctx, view.x0, y - h / 2 - 10, view.w, h + 20, this.t + a, fade('#ffffff', 0.35), 34);
    ctx.beginPath(); for (const [q, v] of [[22, 0], [w, 0], [w - 22, 270], [0, 270]]) ctx.lineTo(x + q, v); ctx.clip(); picture(r, C.who, goal ? 'joy' : C.card.type, x, goal ? 8 : 20, w, goal ? 226 : 196, goal ? (us ? GOLD : TONE.defence) : tone); ctx.restore();
    band(); ctx.strokeStyle = N.ink; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    const z = reduced() ? 1 : lerp(1.7, 1, back(a / 0.24)); ctx.save(); ctx.globalAlpha = o; ctx.translate((us ? 338 : 142) + s * (1 - k) * 90, goal ? 126 : 120); ctx.scale(z, z);
    if (goal) { txt(ctx, 'GOAL', 0, 8, 74, { align: 'center', italic: 1, line: 11, c: us ? N.gold : '#cfe2ff' }); txt(ctx, `${C.who.short}   −${C.dmg} HP`, 0, 32, 18, { align: 'center', italic: 1, line: 4 }); if (us) txt(ctx, C.hp ? `Their Ace has ${C.hp} HP left` : 'Their Ace is beaten', 0, 48, 12, { align: 'center', line: 3 }); } else { const own = C.kind === 'own', name = own ? OWN[C.card.sig].name : cardName(C.card); txt(ctx, name, 0, 4, name.length > 11 ? 30 : 42, { align: 'center', italic: 1, line: 7, max: 210 }); txt(ctx, own ? OWN[C.card.sig].text.replace(/^./, (q) => q.toUpperCase()) : C.who.short, 0, 23, 14, { align: 'center', italic: 1, line: 3, max: 210, c: tone[0] }); }
    ctx.restore(); if (goal && us && !reduced()) for (let i = 0; i < 60; i++) { ctx.save(); ctx.globalAlpha = o; ctx.fillStyle = [N.gold, N.you, '#ffffff', N.good][i % 4]; ctx.translate(view.x0 + noise(i, 1) * view.w, ((noise(i, 2) * 270 + a * (70 + noise(i, 3) * 90)) % 290) - 10); ctx.rotate(a * 5 + i); ctx.fillRect(-1.6, -3, 3.2, 6); ctx.restore(); }
  },
};
