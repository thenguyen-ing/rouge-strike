// Card mode: the picture of the match (docs/ART_STYLE.md): the pitch over the whole screen, cards on it, the hand, and the little that has to be known all the time.
// Part of table.js. Pages that open over it: pages.js. What stops the match for a moment: moments.js.
import { guards, nextMen, sureOf, fxOf, out } from '../../engine/cardmode/rules.js';
import { SKILLS, COUNTER } from '../../data/cardmode.js';
import { drawIcon } from '../icons.js';
import { pointer, reduced, spring } from '../motion.js';
import { drawCard, cardBack, turning, heart, mug, picture } from './art.js';
import { ahead } from './kept.js';
import { drawRules } from './help.js';
import { PILES, pileKey, HAND_W } from './flights.js';
import { MENU, GO_ON, EYE } from './table_input.js';
import { areaX } from './stage.js';
import { N, toneOf, clamp, lerp, ease, back, fade, mixed, txt, lines, width, plate, key, hexa, glow, round, ball, eye, view } from './ink.js';

const TEAM = [['#ff6a52', '#c4182f'], ['#5aa2ff', '#1c55c9']];
export const tableDraw = {
  // What the card in your fingers would do: the way of the ball, and who could stop it with what. Only what everybody can see, never their hand.
  preview(u) {
    const { M, stage: S } = this, foes = guards(M), marks = new Map(), sure = !!u.card && sureOf(M, u), c = toneOf(u.as)[1]; if (!COUNTER[u.as]) return { marks };
    for (const m of foes) marks.set(m, { type: COUNTER[u.as], off: u.as === 'shoot' ? M.clear : sure });
    if (u.as === 'shoot') return { marks, hurt: 1 + (M.coach ? 1 : 0) + M.power + (fxOf(u.card, [M.car]).dmg ?? 0), path: { to: { x: 101, d: 0.43, h: 14 }, up: 7, c } };
    const a = S.where(), g = foes[0] && S.spot(foes[0]), up = u.as === 'onetwo' ? 22 : 0;
    if (M.z < 3) return { marks, path: { to: { x: areaX(M.z + 1) - 6, d: clamp(a.d, 0.25, 0.75) }, up, c } };
    return { marks, path: g ? { to: { x: g.x + 9, d: clamp(g.d + 0.12, 0.2, 0.85) }, up, c } : null };
  },
  draw(g, r) {
    const { M, grab: G, stage: S } = this, q = this.mine, rings = new Map(), tags = new Map(), over = this.win !== null, steals = () => new Map(M.used ? [] : guards(M).map((m) => [m, { type: 'intercept' }]));
    // the cards of both sides as they will be seen, and the ten players: painted before they are needed, while nothing moves
    const lay = (T, w) => [...T.hand, ...T.draw].map((c) => () => drawCard(r, c, { x: 0, y: 0, w, h: w * 1.4 }));
    this.soon ??= [...M.teams.flatMap((T) => lay(T, 62)), ...lay(M.teams[0], HAND_W).reverse()];
    if (!S.jobs.length && !this.air.length && !this.show && !this.cut && this.clock - Math.max(0, ...this.born.values()) > 0.4) { ahead(r, this.soon); S.warm(r); }
    this.topBox = this.top === null ? null : this.extras()[this.top];
    if (this.peek) { this.drawPeek(r); return; }
    const look = G?.on ? G.c : this.big(), W = look && q?.ask === 'play' ? q.uses.filter((u) => u.card === look) : [], pre = W.length ? this.preview(G?.on ? this.zoneOf(G)?.use ?? W[0] : W[0]) : null; let path = pre?.path, marks = pre?.marks;
    if (!over && M.car) for (const m of [M.car, ...guards(M), ...M.teams.flatMap((T) => T.men.filter((q) => q.skill))]) tags.set(m, true);
    const may = this.choices(); if (may) { may.forEach((m, i) => { rings.set(m, this.keyed && this.focus === i ? '#ffffff' : N.good); tags.set(m, 'good'); }); if (q.ask === 'next') marks = steals(); }
    if (G?.ball && G.on) { const L = nextMen(M), m = S.hit(G.x, G.y, L); for (const k of L) { rings.set(k, k === m ? '#ffffff' : N.good); tags.set(k, 'good'); } marks = steals(); if (m) path = { to: S.foot(m), up: 12, c: N.good }; }
    if (this.topBox?.man) { rings.set(this.topBox.man, '#ffffff'); tags.set(this.topBox.man, true); }
    if (this.show || this.popCards()) tags.clear(); // what lies over the pitch is read alone
    S.draw(r, { rings, tags, marks, path, idle: over, dark: this.show || this.popCards() || this.corners() || q?.ask === 'may' ? 0.55 : 0, flares: this.flares() });
    this.drawZones(r); this.drawTable(r); this.drawShow(r); if (q) this.drawLaid(r);
    this.drawKick(r); this.drawHud(r, pre); this.drawTabs(r); this.drawSay(r); this.drawHand(r); this.drawKeys(r); this.drawHex(r); this.drawAir(r); this.drawHeld(r); this.drawCut(r); if (!over && !this.scene) this.drawEye(r);
    if (over) this.drawOver(r);
    if (this.info) this.drawMan(r, this.info); if (this.view) this.drawView(r); if (this.menu) this.drawMenu(r);
    if (this.pop) drawRules(r, this.pop.page, this.t - this.pop.t);
  },

  // ---- a look at the pitch ----
  // Everybody where he stands now, with his name, seen from the usual place; what was on the screen waits (peekEvent in table_input.js)
  drawPeek(r) {
    const { ctx } = r, S = this.stage, { cam, star, jolt } = S, tags = new Map(this.M.teams.flatMap((T) => T.men.map((m) => [m, true]))), rings = new Map(), man = this.topBox?.man; if (man) rings.set(man, '#ffffff');
    S.cam = { x: 240, y: 130, z: 1 }; S.star = null; S.jolt = 0; S.draw(r, { rings, tags }); Object.assign(S, { cam, star, jolt });
    this.drawHud(r, null); this.drawTabs(r); this.drawHero(r); this.drawPiles(r); this.drawEye(r);
    if (!this.M.coach) { plate(ctx, 150, 31, 180, 17, { l: 5, r: 5, fill: [N.plate, N.navy] }); txt(ctx, 'Tap a player to read his skills', 240, 43.4, 11.5, { align: 'center', w: 500 }); }
    key(ctx, { ...GO_ON(), label: 'Back', hot: true }, true, reduced() ? 0 : this.t); if (this.info) this.drawMan(r, this.info); if (this.view) this.drawView(r);
  },
  drawEye(r) {
    const { ctx } = r, b = EYE(), x = b.x + b.w / 2 - 1, y = b.y + b.h / 2 - 1, on = this.peek, lit = on || this.topBox?.id === 'eye' || (pointer.x >= b.x && pointer.x < b.x + b.w && pointer.y >= b.y && pointer.y < b.y + b.h);
    plate(ctx, b.x, b.y + 3, b.w - 2, b.h - 8, { l: 4, r: 4, fill: on ? ['#ffe28a', '#e39a14'] : [N.plate, N.navy], rim: lit ? '#ffffff' : null });
    eye(ctx, x, y, on ? '#3a1d00' : '#ffffff');
  },

  // ---- top of the screen ----
  drawHud(r, pre) {
    const { ctx } = r, { M } = this, q = this.mine, g = ctx.createLinearGradient(0, 0, 0, 40); g.addColorStop(0, fade(N.ink, 0.85)); g.addColorStop(1, fade(N.ink, 0)); ctx.fillStyle = g; ctx.fillRect(view.x0, 0, view.w, 40);
    const risk = [q?.ask === 'answer' && q.against.as === 'shoot' ? q.dmg ?? 1 : 0, pre?.hurt ?? 0], beat = reduced() ? 0 : Math.sin(this.t * 9); // hearts that are at stake beat white
    for (const s of [0, 1]) {
      const T = M.teams[s], hit = clamp(1 - (this.t - this.hurt[s]) / 0.8), x = (s ? view.r - 138 : view.l + 4) + Math.sin(hit * 40) * 2.5 * hit, c = TEAM[s], gap = T.max > 5 ? Math.min(17, 82 / (T.max - 1)) : 17, size = T.max > 5 ? 5.6 : 6.8;
      plate(ctx, x, 5, 134, 25, { l: s ? 9 : 0, r: s ? 0 : 9, fill: { h: s ? [N.plate, c[1], c[0]] : [c[0], c[1], N.plate] }, brush: true });
      if (s) mug(r, this.foe(), x + 110, 6.5, 21); txt(ctx, T.name, s ? x + 105 : x + 7, 13.5, 9.4, { align: s ? 'right' : 'left', italic: 1, line: 2.4, max: 84 });
      for (let i = 0; i < T.max; i++) {
        const on = i < this.hp[s], stake = on && i >= this.hp[s] - risk[s], hx = s ? x + 98 - i * gap : x + 14 + i * gap, k = stake ? 1 + beat * 0.16 : hit && i >= this.hp[s] ? 1 + hit * 0.8 : 1;
        if (stake) glow(ctx, hx, 22, 15, '#ffffff', 0.5 + beat * 0.3); heart(ctx, hx, 21.5, size * k, on ? (stake ? '#ffffff' : '#ff4354') : '#2a3350', on ? '#ffffff' : null);
      }
    }
    // whose ball, and for how many turns they still have it
    const e = M.side ? -1 : 1, n = Math.max(M.turns, M.turn, 1), X = M.side ? 199 : 281; plate(ctx, 184, 4, 112, 23, { l: 8, r: 8, fill: TEAM[M.side], brush: true });
    ctx.beginPath(); ctx.moveTo(X + 7 * e, 15.5); ctx.lineTo(X - 3 * e, 8.5); ctx.lineTo(X - 0.5 * e, 15.5); ctx.lineTo(X - 3 * e, 22.5); ctx.closePath(); ctx.strokeStyle = N.ink; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.fill();
    for (let i = 0; i < n; i++) { const x = 240 + e * (i - (n - 1) / 2) * Math.min(19, 60 / n), now = i + 1 === Math.max(1, M.turn); ctx.globalAlpha = i + 1 >= M.turn ? 1 : 0.28; if (now) glow(ctx, x, 15.5, 15, '#fff2b0', 0.95); ball(ctx, x, 15.5, now ? 8 : 5.6, now && !reduced() ? this.t : 0.4); ctx.globalAlpha = 1; }
    if (M.coach) { plate(ctx, 208, 29, 64, 13, { l: 3, r: 3, fill: [toneOf('coach')[0], toneOf('coach')[1]] }); txt(ctx, 'Shoot +1 HP', 240, 39, 10, { align: 'center', c: '#3a1d00' }); }
    // their hand: backs, open where you have seen a card
    const T = M.teams[1], k = Math.max(0, this.theirHand()), x0 = view.r - 40, gap = Math.min(10, 50 / Math.max(1, k)); for (let i = 0; i < k; i++) { const c = T.hand[i], b = { x: -7, y: -10, w: 14, h: 20 }; ctx.save(); ctx.translate(x0 - (k - 1 - i) * gap, 45); ctx.rotate((i - (k - 1) / 2) * 0.06); if (c && T.open.has(c)) drawCard(r, c, b); else cardBack(r, b, false); ctx.restore(); }
    if (this.topBox?.id === 'open') { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.strokeRect(view.r - 92, 32, 88, 31); }
    ctx.beginPath(); ctx.arc(x0 + 15, 49, 7, 0, 7); ctx.fillStyle = N.ink; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke(); txt(ctx, k, x0 + 15, 52.6, 10, { align: 'center' });
  },
  // one big word for what happens, gone as soon as it is read; while you are asked a line that says what is wanted
  drawSay(r) {
    const { ctx } = r, C = this.call, q = this.mine; if (this.show || this.win !== null || this.cut || this.scene) return;
    if (q) {
      if (this.grab?.on || this.popCards() || this.corners() || q.ask === 'may') return; const S = this.sub ? lines(ctx, this.sub, 10.5, 250, 500).slice(0, 2) : []; if (!this.say && !S.length) return;
      const w = Math.round(Math.max(this.say ? width(ctx, this.say, 13) : 0, ...S.map((s) => width(ctx, s, 10.5, 500)))) + 28, y = this.M.coach ? 44 : 31, h = (this.say ? 17 : 6) + S.length * 11.5; plate(ctx, 240 - w / 2, y, w, h, { l: 5, r: 5, fill: [N.plate, N.navy] });
      if (this.say) txt(ctx, this.say, 240, y + 13, 13, { align: 'center', italic: 1, line: 2.4 }); S.forEach((s, i) => txt(ctx, s, 240, y + (this.say ? 25 : 13) + i * 11.5, 10.5, { align: 'center', w: 500 })); return;
    }
    if (!C || (!this.held && this.clock - C.at > 1.3)) return;
    const a = this.clock - C.at, z = Math.min(C.big ? 36 : 23, 600 / Math.max(10, C.text.length)), s = reduced() ? 1 : lerp(1.5, 1, back(a / 0.22)), y = C.big ? 68 : 60, more = C.sub ? lines(ctx, C.sub, 11.5, 300).slice(0, this.held ? 3 : 1) : [], short = C.sub.length <= 34;
    ctx.save(); ctx.globalAlpha = this.held ? 1 : 1 - clamp((a - 1.1) / 0.2); ctx.translate(240 - (reduced() ? 0 : (1 - ease(a / 0.2)) * 60), y); ctx.scale(s, s); txt(ctx, C.text, 0, 0, z, { align: 'center', italic: 1, c: C.c, line: z * 0.2, max: 380 });
    if (this.held || short) more.forEach((t, i) => txt(ctx, t, 0, 15 + i * 13, 11.5, { align: 'center', line: 3 })); ctx.restore();
  },

  // ---- cards ----
  drawTable(r) { const gone = spring('table aside', this.aims() ? 1 : 0, { settle: 0.12 }); if (this.popCards() || gone > 0.97) return; this.cards.forEach((q, i) => { const b = this.flyBox(q.from, q.at, this.slot(i)), k = (this.clock - q.at) / 0.34, hit = q.dead && q.dead !== true ? clamp((this.clock - q.dead) * 5) : q.dead ? 1 : 0, face = () => drawCard(r, q.card, b, { dead: hit, as: q.as, t: this.t }), { ctx } = r, e = q.side ? 1 : -1; ctx.save(); ctx.globalAlpha *= 1 - clamp(gone); ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.rotate(e * 0.05 * clamp(k)); ctx.translate(-b.x - b.w / 2, -b.y - b.h / 2); if (q.side === 1 && k < 1) turning(r, k, b, () => cardBack(r, b, false), face); else face(); ctx.restore(); }); },
  drawHand(r) {
    const { ctx } = r, q = this.mine, L = this.hand(), B = this.boxes(L), at = this.big(), g = ctx.createLinearGradient(0, 196, 0, 270), shut = this.show && !q;
    g.addColorStop(0, fade(N.ink, 0)); g.addColorStop(0.55, fade(N.ink, 0.72)); g.addColorStop(1, fade(N.ink, 0.94)); ctx.fillStyle = g; ctx.fillRect(view.x0, 196, view.w, 74);
    this.drawHero(r); this.drawPiles(r);
    const paint = (c, i) => {
      if (this.grab?.on && this.grab.c === c) return; const t = B[i], born = this.born.get(c) ?? -9, k = (this.clock - born) / 0.34; this.boxOf.set(c, t); if (k < 0) return;
      const from = this.comes.get(c), b = k < 1 ? { ...this.flyBox(from ?? PILES[0].deck, born, t), rot: 0 } : this.ents.get(c) ?? t, can = this.can(c), read = c === at && b.w > 76;
      // gold rim = it can be a Shoot now, green = it answers what is asked
      const rim = !q || !can || c === at ? null : this.many.includes(c) ? N.gold : q.ask !== 'play' ? N.good : q.uses.some((u) => u.card === c && u.as === 'shoot') ? '#ffb02e' : null, front = () => drawCard(r, c, b, { lit: rim, on: c === at || this.sel === c, off: (!!q && !can && c !== at) || !!shut, num: q?.ask === 'duel', hot: this.acts(c), known: this.M.teams[0].open.has(c), mark: this.signOf(c), read, t: this.t });
      ctx.save(); ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.rotate(b.rot); ctx.translate(-b.x - b.w / 2, -b.y - b.h / 2); if (k < 1) turning(r, k, b, () => cardBack(r, b, !from), front); else front(); ctx.restore();
    };
    L.forEach((c, i) => { if (c !== at) paint(c, i); }); if (at) paint(at, L.indexOf(at));
    if (this.keyed && q?.ask === 'duel' && this.top === null && B[this.focus]) { const b = B[this.focus]; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; round(ctx, b.x - 2, b.y - 2, b.w + 4, b.h + 4, 5); ctx.stroke(); }
  },
  // your Ace, big in the corner: face, name, skills. Gold = he has a part in this turn; a skill that can do something now is lit
  drawHero(r) {
    const { ctx } = r, m = this.hero(), x = view.l + 4, y = 199, w = 60, h = 67, asleep = this.M.car && out(this.M, m), on = this.M.car && this.busy(m), edge = () => { ctx.beginPath(); for (const [u, v] of [[5, 0], [w, 0], [w - 5, h], [0, h]]) ctx.lineTo(x + u, y + v); ctx.closePath(); };
    if (on) glow(ctx, x + w / 2, y + h / 2, 52, N.gold, 0.35 + (reduced() ? 0 : Math.sin(this.t * 4) * 0.12));
    ctx.save(); edge(); ctx.fillStyle = N.ink; ctx.fill(); ctx.save(); ctx.clip(); picture(r, m, 'hero', x, y, w, h); const g = ctx.createLinearGradient(0, y + 36, 0, y + h); g.addColorStop(0, fade(N.ink, 0)); g.addColorStop(1, fade(N.ink, 0.95)); ctx.fillStyle = g; ctx.fillRect(x, y + 30, w, h); if (asleep) { ctx.fillStyle = fade(N.ink, 0.6); ctx.fillRect(x, y, w, h); } ctx.restore();
    edge(); ctx.lineJoin = 'round'; ctx.strokeStyle = N.ink; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = on || this.topBox?.id === 'hero' ? N.gold : '#ffffff'; ctx.lineWidth = on ? 1.8 : 1.1; ctx.stroke(); ctx.restore();
    if (asleep) txt(ctx, 'Stunned', x + w / 2, y + 38, 13, { align: 'center', italic: 1, line: 3, c: '#a9c9ff' });
    txt(ctx, m.short, x + 6, y + h - 5, 11, { italic: 1, line: 2.4, max: w - 14 });
    const gap = m.skills.length > 3 ? 16.5 : 18; m.skills.forEach((s, i) => { const X = x + 9 + i * gap, Y = y - 3, v = this.glow.get(m), hot = v?.icon === SKILLS[s].icon && this.glowOf(m) > 0, lit = this.M.car && this.live(m, s); if (hot) glow(ctx, X, Y, 20, '#d58bff', 0.9); hexa(ctx, X, Y, 9); ctx.fillStyle = hot || lit ? '#9a4bea' : N.plate; ctx.fill(); ctx.strokeStyle = lit ? '#ffffff' : '#55607e'; ctx.lineWidth = 1; ctx.stroke(); if (!lit && !hot) ctx.globalAlpha = 0.5; drawIcon(r, SKILLS[s].icon, X - 6, Y - 6, 12); ctx.globalAlpha = 1; });
  },
  // your deck and your discards: how many, and the last card that was put down lies open. A key each: pages.js
  drawPiles(r) {
    const { ctx } = r, D = this.M.teams[0].draw, off = this.discards(0);
    [[D.length, null, 'deck'], [off.length, off.at(-1), 'disc']].forEach(([n, top, id], i) => {
      const b = pileKey(i), on = this.topBox?.id === id, p = PILES[0][id], cy = b.y + 17; plate(ctx, b.x, b.y, b.w, b.h - 1, { l: 4, r: 4, fill: [N.plate, N.navy], rim: on ? '#ffffff' : null });
      if (n > 1) { ctx.fillStyle = mixed(N.you, N.ink, 0.5); round(ctx, p.x + 1.5, p.y, 20, 27.5, 2); ctx.fill(); }
      if (!n) { ctx.strokeStyle = fade('#ffffff', 0.35); ctx.lineWidth = 1; ctx.setLineDash([3, 2]); ctx.strokeRect(p.x + 1, p.y + 1, 18, 26); ctx.setLineDash([]); } else if (top) drawCard(r, top, p); else cardBack(r, p, true);
      ctx.beginPath(); ctx.arc(b.x + 27.5, cy + 8, 7.2, 0, 7); ctx.fillStyle = N.ink; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke(); txt(ctx, n, b.x + 27.5, cy + 11.4, 9.6, { align: 'center' });
    });
  },
  // what lies over the pitch to choose from: the top of your deck, their hand, the corners of a goal, yes or no
  drawLaid(r) {
    const { ctx } = r, q = this.mine, P = this.popCards(); if (this.corners()) { this.drawPenalty(r); return; }
    if (q.ask === 'may') { const S = SKILLS[q.skill]; txt(ctx, S.name, 240, 58, 22, { align: 'center', italic: 1, line: 4, c: '#e9c8ff' }); drawIcon(r, S.icon, 222, 66, 36); lines(ctx, S.text, 12, 260).slice(0, 3).forEach((s, i) => txt(ctx, s, 240, 118 + i * 13, 12, { align: 'center', line: 2.6 })); return; }
    if (!P) return; const T = this.M.teams[1];
    txt(ctx, { take: q.why === 'stack' ? 'Which one comes first?' : 'Take one', pick: q.why === 'poach' ? 'Steal one of their cards' : 'Which card do they lose?', look: 'Look at one of their cards' }[q.ask], 240, 56, 21, { align: 'center', italic: 1, line: 4 });
    P.forEach((b, i) => { const on = (this.keyed && this.focus === i) || (pointer.x >= b.x && pointer.x < b.x + b.w && pointer.y >= b.y && pointer.y < b.y + b.h), c = q.ask === 'take' ? q.cards[i] : T.open.has(T.hand[i]) ? T.hand[i] : null, B = { ...b, y: b.y - (on ? 7 : 0) }; if (c) drawCard(r, c, B, { on, off: q.ask === 'look' }); else { cardBack(r, B, false); if (on) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; round(ctx, B.x, B.y, B.w, B.h, 4); ctx.stroke(); } } });
  },

  // ---- keys ----
  drawKeys(r) {
    const { ctx } = r, m = MENU(), over = (b) => pointer.x >= b.x && pointer.x < b.x + b.w && pointer.y >= b.y && pointer.y < b.y + b.h, K = this.buttons(), P = this.popCards() ?? this.corners() ?? this.choices() ?? this.hand();
    plate(ctx, m.x, m.y + 3, m.w - 2, m.h - 8, { l: 4, r: 4, fill: [N.plate, N.navy], rim: this.topBox?.id === 'menu' || over(m) ? '#ffffff' : null }); ctx.fillStyle = '#ffffff'; for (const k of [-6, 0, 6]) ctx.fillRect(m.x + 8, m.y + 15 + k - 2.2 + 2, 16, 2.4);
    if (this.win !== null) return;
    if (this.held) { key(ctx, { ...GO_ON(), label: 'Go on', hot: true }, true, reduced() ? 0 : this.t); return; }
    K.forEach((b, i) => {
      const on = (this.keyed && this.top === null && this.focus === P.length + i) || over(b.box), way = i === K.length - 1;
      if (b.skill && this.mine.ask !== 'may') { const B = b.box; glow(ctx, B.x + B.w / 2, B.y + B.h / 2, 40, '#b46bff', 0.4); plate(ctx, B.x, B.y, B.w, B.h, { l: 6, r: 6, fill: ['#b46bff', '#5d1fb0'], rim: on ? '#ffffff' : null, brush: true }); drawIcon(r, SKILLS[b.skill].icon, B.x + 7, B.y + 8, 20); txt(ctx, b.label, B.x + 30, B.y + 22, 12, { max: B.w - 38, line: 2.4 }); return; }
      key(ctx, { ...b.box, label: b.label, sub: b.sub, off: b.off, hot: b.gold, tone: way || b.primary ? 'red' : 'navy' }, on, reduced() ? 0 : this.t);
    });
    if (!this.mine && this.M.side === 1) txt(ctx, 'Their turn', view.r - 38, 250, 13, { align: 'center', italic: 1, c: '#a9c9ff', line: 2.4 });
  },
};
