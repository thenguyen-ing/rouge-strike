// Arena demo: what takes the whole screen for a moment: choices, judgement, duel, penalty, cut-ins, and the pages you open yourself.
import { audio } from '../../../src/audio.js';
import { SKILLS, SUITS, SUIT_IDS, OWN, TYPES, cardName } from '../../../src/data/cardmode.js';
import { why } from '../../../src/ui/cardmode/moments.js';
import { drawIcon, hasIcon } from '../../../src/ui/icons.js';
import { noise, speedLines } from '../../../src/ui/manga.js';
import { figure } from '../../../src/ui/figure.js';
import { lookOf } from '../../../src/ui/look.js';
import { drawCard, drawBack, picture, typeBadge, kitOf, RATIO } from './cards.js';
import { N, TONE, toneOf, clamp, lerp, ease, back, fade, txt, lines, plate, hexa, glow, view, ball, key } from './look.js';

const GOLD = ['#fff3c0', '#f0a51c', '#7a2208'];
const over = (p, b) => !!p && p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h;
const dark = (ctx, a) => { ctx.fillStyle = fade(N.ink, a); ctx.fillRect(view.x0, 0, view.w, 270); };
const upper = (s) => s.replace(/^./, (q) => q.toUpperCase());
const title = (ctx, s, y = 48, z = 21, c = N.text) => txt(ctx, s, 240, y, z, { align: 'center', italic: 1, line: 4, c });
function put(r, c, x, y, w, o = {}, s = 1, rot = 0) { const { ctx } = r; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(Math.max(0.02, s), 1); if (c) drawCard(r, c, w, o); else drawBack(r, w, o.side ?? 1); ctx.restore(); }
// a picture whose stamp does not depend on where it lies
function pic(r, m, type, x, y, w, h, tone) { r.ctx.save(); r.ctx.translate(x, y); picture(r, m, type, 0, 0, w, h, tone); r.ctx.restore(); }

export const sheets = {
  // ---- choices that lie over the pitch: a list of boxes, or null ----
  spots() {
    const q = this.mine; if (!q) return null;
    const row = (n, w, y) => { const h = w * RATIO, step = Math.min(w + 8, 330 / n); return Array.from({ length: n }, (_, i) => ({ x: 240 + (i - (n - 1) / 2) * step - w / 2, y: y - h / 2, w, h })); };
    if (q.ask === 'take') return row(q.cards.length, 74, 122).map((b, i) => ({ ...b, card: q.cards[i], act: () => this.reply(q.cards[i]) }));
    if (q.ask === 'pick' || q.ask === 'look') { const T = this.M.teams[1]; return row(q.n, 52, 118).map((b, i) => ({ ...b, card: T.open.has(T.hand[i]) ? T.hand[i] : null, act: () => this.reply(i) })); }
    if (q.ask === 'corner') return [0, 1, 2].map((i) => ({ x: 105 + i * 92, y: 66, w: 86, h: 88, off: q.out === i, act: () => this.reply(i) }));
    if (q.ask === 'may') return [{ x: 150, y: 150, w: 84, h: 36, label: 'Yes', act: () => this.reply(1) }, { x: 246, y: 150, w: 84, h: 36, label: 'No', act: () => this.reply(0) }];
    return null;
  },
  drawSpots(r) {
    const { ctx } = r, q = this.mine, L = this.spots(); if (!L || q.ask === 'corner') return; dark(ctx, 0.55);
    title(ctx, { take: 'Take one', pick: q.why === 'poach' ? 'Steal one of their cards' : 'Which card do they lose?', look: 'Look at one of their cards', may: SKILLS[q.skill]?.name }[q.ask], 56, 20);
    L.forEach((b, i) => {
      const on = this.focus === i || over(this.point, b); if (!b.label) { put(r, b.card, b.x + b.w / 2, b.y + b.h / 2 - (on ? 7 : 0), b.w, { lit: on ? '#ffffff' : null, t: this.t }); return; }
      plate(ctx, b.x, b.y, b.w, b.h, { l: 6, r: 6, fill: i ? ['#2c3c70', '#141f42'] : ['#ff7a5c', '#c3192f'], rim: on ? '#ffffff' : null, brush: !i }); txt(ctx, b.label, b.x + b.w / 2, b.y + 24, 17, { align: 'center', italic: 1 });
    });
    if (q.ask === 'may') { drawIcon(r, SKILLS[q.skill].icon, 222, 64, 36); lines(ctx, SKILLS[q.skill].text, 11, 230).slice(0, 3).forEach((s, i) => txt(ctx, s, 240, 116 + i * 12, 11, { align: 'center', w: 500 })); }
  },
  drawModal(r) { this[{ judge: 'drawJudge', duel: 'drawDuel', penalty: 'drawPenalty', show: 'drawShown' }[this.modal.kind]](r); this.drawSpots(r); },

  // A card of the deck is turned over. The suits that count stand beside it, so the result is seen before it is read.
  drawJudge(r) {
    const { ctx } = r, { e, at, result } = this.modal, a = this.clock - at, k = clamp((a - 0.55) / 0.4), open = k >= 0.5, done = clamp((a - 1) / 0.25), foul = e.reason === 'foul', fine = e.ok !== foul;
    title(ctx, foul ? 'Foul?' : e.reason === 'tired' ? 'Any strength left?' : SKILLS[e.reason]?.name ?? 'Judgement', 50, 22, foul ? N.gold : '#e9c8ff');
    if (done) glow(ctx, 240, 108, 95, fine ? N.good : N.danger, 0.5 * done);
    put(r, open ? e.card : null, 240, 109 - Math.sin(k * Math.PI) * 12, 68, { side: e.side }, Math.abs(Math.cos(k * Math.PI)));
    if (e.good.length) SUIT_IDS.forEach((s, i) => {
      const ok = e.good.includes(s), X = i < 2 ? 146 + i * 30 : 304 + (i - 2) * 30, hit = done && e.card.suit === s; ctx.globalAlpha = ok || hit ? 1 : 0.4; if (hit) glow(ctx, X, 108, 24, '#ffffff', 0.8);
      hexa(ctx, X, 108, hit ? 15 : 12); ctx.fillStyle = ok || hit ? SUITS[s].color : '#333d5c'; ctx.fill(); ctx.strokeStyle = ok ? '#ffffff' : N.rim; ctx.lineWidth = 1.5; ctx.stroke(); drawIcon(r, SUITS[s].icon, X - 7.5, 100.5, 15); ctx.globalAlpha = 1;
    }); else if (e.over) txt(ctx, `${e.over} or more`, 156, 112, 14, { align: 'center' });
    if (!done) return; const w = why(e), z = lerp(1.5, 1, back(done)); ctx.save(); ctx.globalAlpha = done; ctx.translate(240, 177); ctx.scale(z, z); txt(ctx, e.ok ? w.yes : w.no, 0, 0, 24, { align: 'center', italic: 1, line: 4, c: fine ? N.good : '#ff7a80' }); txt(ctx, result, 0, 14, 11, { align: 'center', line: 2.6 }); ctx.restore();
  },
  drawDuel(r) {
    const { ctx } = r, D = this.modal, a = D.open ? this.clock - D.open : -1, k = clamp(a / 0.35), run = clamp((a - 0.6) / 0.35) ** 2, hit = a > 0.95, h = clamp((a - 0.95) / 0.4);
    if (!hit) { title(ctx, 'Duel', 50, 25, N.gold); ctx.save(); ctx.globalAlpha = 1 - run; title(ctx, 'VS', 118, 20); ctx.restore(); if (this.mine) txt(ctx, 'Highest number wins', 240, 63, 11, { align: 'center', line: 2.6 }); } else title(ctx, D.level ? 'Level' : D.won === 0 ? 'You win it' : 'They win it', 50, 26, D.won === 0 ? N.good : '#8fbcff');
    for (const s of [0, 1]) {
      const c = D.cards[s], e = s ? 1 : -1, lost = hit && !D.level && D.won !== s, X = 240 + e * (82 - run * 46 + (hit ? (lost ? ease(h) * 190 : ease(h) * 20) : 0)), Y = 112 - (lost ? Math.sin(h * Math.PI) * 26 : 0), open = a >= 0 ? k > 0.5 : s === 0;
      if (!c) { ctx.strokeStyle = fade('#ffffff', 0.5); ctx.setLineDash([5, 4]); ctx.lineWidth = 1.4; ctx.strokeRect(X - 33, Y - 46, 66, 92); ctx.setLineDash([]); continue; }
      if (hit && !lost) glow(ctx, X, Y, 72, N.gold, 0.7); ctx.save(); ctx.globalAlpha = lost ? 1 - h * 0.9 : 1; put(r, open ? c : null, X, Y, 66, { num: true, side: s }, a >= 0 && s ? Math.abs(Math.cos(k * Math.PI)) : 1, lost ? e * h * 2 : 0); ctx.restore();
      if (open && D.plus?.[s] && !lost) txt(ctx, `${D.plus[s] > 0 ? '+' : ''}${D.plus[s]}`, X, Y + 66, 18, { align: 'center', line: 4, c: N.good });
    }
  },
  drawShown(r) { const D = this.modal, n = D.cards.length, w = 74; title(r.ctx, D.side ? 'They show' : 'You show', 52, 20); D.cards.forEach((c, i) => { const k = clamp((this.clock - D.at - i * 0.1) / 0.3); put(r, k > 0.5 ? c : null, 240 + (i - (n - 1) / 2) * (w + 8), 118, w, { side: D.side }, Math.abs(Math.cos(k * Math.PI))); }); },
  drawPenalty(r) {
    const { ctx } = r, D = this.modal, e = D.kick, a = this.clock - D.at, k = e ? clamp(a / 0.45) : 0, X = (i) => 148 + i * 92, K = this.M.teams[1 - D.side].men[0], end = e && k >= 1, side = e ? e.dive - 1 : 0;
    dark(ctx, 0.35); const g = ctx.createLinearGradient(0, 154, 0, 225); g.addColorStop(0, '#2c9a55'); g.addColorStop(1, '#0c4a2c'); ctx.fillStyle = g; ctx.fillRect(view.x0, 154, view.w, 120);
    ctx.fillStyle = fade('#0a1230', 0.8); ctx.fillRect(100, 62, 280, 92); ctx.strokeStyle = fade('#ffffff', 0.25); ctx.lineWidth = 0.7; ctx.beginPath(); for (let i = 0; i <= 28; i++) { ctx.moveTo(100 + i * 10, 62); ctx.lineTo(100 + i * 10, 154); } for (let i = 0; i <= 9; i++) { ctx.moveTo(100, 62 + i * 10.2); ctx.lineTo(380, 62 + i * 10.2); } ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath(); for (const [x, y] of [[100, 156], [100, 62], [380, 62], [380, 156]]) ctx.lineTo(x, y); ctx.stroke();
    // the keeper, full size; the picture of the dive goes to the right
    ctx.save(); ctx.translate(e ? lerp(240, X(e.dive) - side * 8, ease(k)) : 240, e && side ? 122 - 10 * Math.sin(k * Math.PI * 0.5) : 126); ctx.scale(side < 0 ? -4.5 : 4.5, 4.5); figure(ctx, lookOf(K.p), kitOf(K), side ? 'dive' : e ? 'jump' : 'ready', this.t * 6, e ? a : null); ctx.restore();
    if (!e) (this.spots() ?? []).forEach((b, i) => { const on = this.focus === i || over(this.point, b); ctx.globalAlpha = b.off ? 0.2 : 0.92; for (const [q, c] of [[on ? 25 : 20, N.danger], [on ? 18 : 14, '#ffffff'], [on ? 10 : 7, N.danger]]) { ctx.beginPath(); ctx.arc(b.x + 43, i === 1 ? 84 : 100, q + Math.sin(this.t * 5), 0, 7); ctx.fillStyle = c; ctx.fill(); } ctx.globalAlpha = 1; });
    const bx = e ? lerp(240, X(e.at), k) : 240, by = e ? lerp(184, 92, ease(k)) : 184; if (k > 0 && k < 1) for (let i = 6; i > 0; i--) { ctx.fillStyle = fade('#ff8a2a', 0.45 - i * 0.05); ctx.beginPath(); ctx.arc(lerp(bx, 240, i * 0.07), by + i * 9, 11 - i, 0, 7); ctx.fill(); } ball(ctx, bx, by, lerp(13, 8, k), (e ? this.t * 9 : 0) + 0.3);
    title(ctx, end ? (e.saved ? 'Saved' : 'In') : D.role === 'keep' ? 'Which way do you dive?' : D.role === 'shoot' ? 'Pick your spot' : 'Penalty', 52, end ? 30 : 21, end ? (e.saved === (D.side === 1) ? N.good : '#ff7a80') : N.gold);
  },

  // ---- cut-ins: a Shoot, his own card, a goal ----
  drawCine(r) {
    const { ctx } = r, C = this.cine, a = this.clock - C.at, goal = C.kind === 'goal', k = ease(a / 0.16), o = clamp((C.d - a) / 0.14), s = C.m.side ? -1 : 1, h = (goal ? 176 : 126) * Math.min(k, o), y = 118; if (a < 0 || h < 2) return;
    const tone = !goal ? toneOf(C.card.type) : s < 0 ? TONE.defence : TONE.attack, L = s > 0 ? [tone[1], tone[2]] : [tone[2], tone[1]]; dark(ctx, 0.6 * Math.min(k, o));
    const band = () => { ctx.beginPath(); for (const [x, e] of [[view.x0 - 4, -h / 2 + 14 * s], [view.x1 + 4, -h / 2 - 14 * s], [view.x1 + 4, h / 2 - 14 * s], [view.x0 - 4, h / 2 + 14 * s]]) ctx.lineTo(x, y + e); ctx.closePath(); }; ctx.save(); band(); ctx.save(); ctx.clip();
    const g = ctx.createLinearGradient(view.x0, 0, view.x1, 0); L.forEach((c, i) => g.addColorStop(i, c)); ctx.fillStyle = g; ctx.fillRect(view.x0, 0, view.w, 270); speedLines(ctx, view.x0, y - h / 2 - 10, view.w, h + 20, this.t, fade('#ffffff', 0.35), 34);
    const w = goal ? 190 : 176, x = (s > 0 ? 40 : 440 - w) + s * (a * 14 - (1 - k) * 120); ctx.beginPath(); for (const [q, v] of [[22, 0], [w, 0], [w - 22, 270], [0, 270]]) ctx.lineTo(x + q, v); ctx.clip();
    pic(r, C.m, goal ? 'joy' : C.card.type, x, goal ? 8 : 20, w, goal ? 226 : 196, goal ? (s > 0 ? GOLD : TONE.defence) : tone); ctx.restore(); band(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    const z = lerp(1.7, 1, back(a / 0.24)); ctx.save(); ctx.globalAlpha = o; ctx.translate((s > 0 ? 338 : 142) + s * (1 - k) * 90, goal ? 126 : 120); ctx.scale(z, z);
    if (goal) { txt(ctx, 'GOAL', 0, 8, 74, { align: 'center', italic: 1, line: 11, c: s > 0 ? N.gold : '#cfe2ff' }); txt(ctx, `${C.m.short}   −${C.dmg} HP`, 0, 32, 18, { align: 'center', italic: 1, line: 4 }); } else { const own = C.kind === 'own', name = own ? OWN[C.card.sig].name : cardName(C.card); txt(ctx, name, 0, 4, name.length > 11 ? 30 : 42, { align: 'center', italic: 1, line: 7, max: 210 }); txt(ctx, own ? upper(OWN[C.card.sig].text) : C.m.short, 0, 23, 14, { align: 'center', italic: 1, line: 3, max: 210, c: tone[0] }); }
    ctx.restore(); if (goal && s > 0) for (let i = 0; i < 60; i++) { ctx.save(); ctx.globalAlpha = o; ctx.fillStyle = [N.gold, N.you, '#ffffff', N.good][i % 4]; ctx.translate(view.x0 + noise(i, 1) * view.w, ((noise(i, 2) * 270 + a * (70 + noise(i, 3) * 90)) % 290) - 10); ctx.rotate(a * 5 + i); ctx.fillRect(-1.6, -3, 3.2, 6); ctx.restore(); }
  },

  // ---- before and after ----
  drawIntro(r) {
    const { ctx } = r, a = this.intro, M = this.M; dark(ctx, 0.5);
    for (const s of [0, 1]) {
      const k = ease((a - 0.1) / 0.4), T = M.teams[s], e = s ? 1 : -1, L = [T.men[4], T.men[2], T.men[1], T.men[3], T.men[0]];
      for (let i = 4; i >= 0; i--) { const w = i ? 40 : 84, h = i ? 58 : 124, X = 240 + e * (i ? 126 + ((i - 1) % 2) * 44 + 8 : 66) + e * (1 - k) * 260, Y = i ? 88 + Math.floor((i - 1) / 2) * 62 : 118; ctx.save(); ctx.beginPath(); for (const [u, v] of [[-w / 2 + 7, -h / 2], [w / 2, -h / 2], [w / 2 - 7, h / 2], [-w / 2, h / 2]]) ctx.lineTo(X + u, Y + v); ctx.closePath(); ctx.save(); ctx.clip(); pic(r, L[i], 'hero', X - w / 2, Y - h / 2, w, h); ctx.restore(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = i ? 1 : 2; ctx.stroke(); ctx.restore(); }
      txt(ctx, T.name, 240 + e * 124, 44, 23, { align: 'center', italic: 1, line: 4, c: s ? '#a9c9ff' : '#ffb0a5' });
    }
    title(ctx, 'VS', 134, 46, N.gold); const k = 1 + Math.sin(a * 4) * 0.03; ctx.save(); ctx.translate(240, 224); ctx.scale(k, k); plate(ctx, -58, -17, 116, 34, { l: 9, r: 9, fill: ['#ffe28a', '#e39a14'], brush: true }); txt(ctx, 'Kick off', 0, 7, 21, { align: 'center', italic: 1, c: '#3a1d00' }); ctx.restore();
  },
  drawEnd(r) {
    const { ctx } = r, won = this.win === 0; ctx.save(); ctx.globalAlpha = ease((this.t - this.t0) / 0.4); dark(ctx, 0.82); pic(r, this.M.teams[this.win].men[4], 'joy', 62, 22, 150, 212, won ? GOLD : TONE.defence); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.strokeRect(62, 22, 150, 212);
    txt(ctx, won ? 'VICTORY' : 'DEFEAT', 325, 110, 52, { align: 'center', italic: 1, line: 9, c: won ? N.gold : '#a9c9ff' }); txt(ctx, `${this.M.goals} ${this.M.goals === 1 ? 'goal' : 'goals'} in ${this.M.count} turns`, 325, 133, 13, { align: 'center' }); plate(ctx, 270, 160, 110, 32, { l: 9, r: 9, fill: ['#ffe28a', '#e39a14'], brush: true }); txt(ctx, this.onEnd ? 'To the shop' : 'Play again', 325, 182, 17, { align: 'center', italic: 1, c: '#3a1d00' }); ctx.restore();
  },

  // ---- pages you open: a player, the menu, what has happened, your piles ----
  // as large as they can be: all of them always fit
  pileBoxes() { const n = this.page.cards.length, H = 214, W = 440; let w = 74; for (; w > 30; w--) if (Math.floor(W / w) * Math.floor(H / (w * RATIO)) >= n) break; const per = Math.min(Math.floor(W / w), Math.max(1, n)), h = w * RATIO, rows = Math.ceil(n / per); return this.page.cards.map((_, i) => ({ x: 240 - (per * w) / 2 + (i % per) * w, y: 48 + Math.max(0, (H - rows * h) / 2) * 0.5 + Math.floor(i / per) * h, w, h })); },
  pageKeys() {
    const P = this.page, X = { x: 438, y: 6, w: 38, h: 36, act: () => { if (P.big) P.big = null; else this.page = null; audio.play('cancel'); } }, big = (i, label, act) => ({ x: 160, y: 58 + i * 41, w: 160, h: 36, label, act });
    if (P.kind === 'pile' && !P.big) return [X, ...['Deck', 'Discards'].map((t, i) => ({ x: 8 + i * 92, y: 6, w: 88, h: 36, on: P.i === i, label: `${t} ${i ? this.discards().length : this.M.teams[0].draw.length}`, act: () => this.openPile(i) }))];
    if (P.kind === 'menu') return [X, big(0, 'Play on', X.act), big(1, 'Match so far', () => { this.page = { kind: 'log', at: this.t }; audio.play('ok'); }), big(2, `Speed ${this.speed}x`, () => { this.speed = 3 - this.speed; audio.play('ok'); }), big(3, this.mute ? 'Sound off' : 'Sound on', () => { this.mute = !this.mute; if (audio.master) audio.master.gain.value = this.mute ? 0 : 1; }), ...(this.onQuit ? [big(4, 'To the shop', () => this.onQuit())] : [])];
    return [X];
  },
  tapPage(p) {
    const k = this.pageKeys().find((b) => over(p, b)), P = this.page; if (k) { k.act(); return; }
    if (P.kind === 'pile' && !P.big) { const i = this.pileBoxes().findIndex((b) => over(p, b)); if (i >= 0) { P.big = P.cards[i]; audio.play('move'); return; } }
    if (P.kind !== 'menu') this.pageKeys()[0].act();
  },
  drawPage(r) {
    const { ctx } = r, P = this.page; ctx.save(); ctx.globalAlpha = ease((this.t - P.at) / 0.18); dark(ctx, 0.78);
    if (P.kind === 'man') {
      const m = P.m, own = OWN[m.skill]; pic(r, m, { GK: 'save', DF: 'tackle', MF: 'onetwo', FW: 'shoot' }[m.pos], 66, 30, 142, 200, m.side ? TONE.defence : TONE.attack); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(66, 30, 142, 200);
      plate(ctx, 224, 30, 200, 30, { l: 8, r: 8, fill: fade(m.side ? N.them : '#d8283a', 0.95), brush: true }); txt(ctx, m.short, 238, 53, 24, { italic: 1 }); txt(ctx, { GK: 'Keeper', DF: 'Defender', MF: 'Midfielder', FW: 'Forward' }[m.pos], 410, 50, 12, { align: 'right' });
      m.skills.forEach((s, i) => { const Y = 70 + i * 54, S = SKILLS[s]; drawIcon(r, S.icon, 224, Y, 30); txt(ctx, S.name, 262, Y + 12, 16, { c: '#e9c8ff' }); lines(ctx, S.text, 11, 166).slice(0, 3).forEach((q, j) => txt(ctx, q, 262, Y + 25 + j * 11.5, 11, { w: 500 })); });
      txt(ctx, `His card: ${own.name}`, 226, 200, 14, { c: N.gold }); lines(ctx, upper(own.text), 11, 196).forEach((q, j) => txt(ctx, q, 226, 214 + j * 11.5, 11, { w: 500 }));
    } else if (P.kind === 'log') {
      txt(ctx, 'Match so far', 124, 40, 21, { italic: 1 }); if (!this.log.length) txt(ctx, 'Nothing yet', 126, 64, 12, { c: N.dim });
      this.log.slice(-9).forEach((q, i) => { const Y = 52 + i * 21.5; plate(ctx, 126, Y, 236, 19, { l: 4, r: 4, fill: fade(N.plate, 0.9), rim: null }); ctx.fillStyle = q.s ? N.them : N.you; ctx.fillRect(121, Y, 3.4, 19); if (TYPES[q.icon]) typeBadge(r, q.icon, 141, Y + 9.5, 7.6); else if (hasIcon(q.icon)) drawIcon(r, q.icon, 133.5, Y + 2, 15); txt(ctx, q.text, 156, Y + 13.4, 11.5, { max: 198 }); });
    } else if (P.kind === 'menu') title(ctx, 'Paused', 46, 24);
    else if (P.big) put(r, P.big, 240, 138, 150, { read: true, t: this.t });
    else {
      const n = P.cards.length, B = this.pileBoxes(); txt(ctx, P.i ? 'Latest first' : 'In random order', 240, 29, 11, { align: 'center', c: N.dim });
      if (!n) txt(ctx, P.i ? 'Nothing put down yet' : 'Empty: the discards are shuffled in', 240, 140, 15, { align: 'center', c: N.dim }); P.cards.forEach((c, i) => { const b = B[i]; put(r, c, b.x + b.w / 2, b.y + b.h / 2, b.w - 3); });
    }
    for (const b of this.pageKeys()) { const on = b.on || over(this.point, b); plate(ctx, b.x, b.y, b.w, b.h, { l: 6, r: 6, fill: b.on ? ['#ff7a5c', '#c3192f'] : ['#2c3c70', '#141f42'], rim: on && !b.on ? '#ffffff' : null, brush: !!b.on }); if (b.label) txt(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 5.4, 15, { align: 'center', italic: 1, line: 3 }); else { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); for (const e of [1, -1]) { ctx.moveTo(b.x + b.w / 2 - 6, b.y + b.h / 2 - 6 * e); ctx.lineTo(b.x + b.w / 2 + 6, b.y + b.h / 2 + 6 * e); } ctx.stroke(); } }
    ctx.restore();
  },
};
