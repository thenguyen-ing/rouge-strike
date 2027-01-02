// Arena demo: the picture of the match: pitch, cards on the table, hand, and the little that has to be known all the time.
import { audio } from '../../../src/audio.js';
import { guards, nextMen } from '../../../src/engine/cardmode/rules.js';
import { SKILLS, TYPES } from '../../../src/data/cardmode.js';
import { drawIcon } from '../../../src/ui/icons.js';
import { drawCard, drawBack, picture, typeBadge, RATIO } from './cards.js';
import { LINE_Y } from './input.js';
import { N, toneOf, clamp, lerp, ease, back, fade, mixed, txt, plate, heart, hexa, glow, round, view, width, ball, key } from './look.js';

const HAND_W = 51, READ_W = 98;
// Where a card that is played lies: yours, theirs. Never over the place where the ball is, and out of the way when something is shown in the middle.
const slots = (at, modal) => (modal ? [72, 408, 46] : at === 1 ? [292, 362, 62] : at === 3 ? [118, 188, 62] : [88, 392, 62]);
const TEAM = [['#ff6a52', '#c4182f'], ['#5aa2ff', '#1c55c9']];
// Everything that is pressed is at least 34 units high and wide: on a phone 360 px high that is 45 px, a thumb (user's wish: this is a game for phones)
export const TOUCH = 34;
// your two piles, beside whoever acts for you: 0 = deck, 1 = discards
const PILE = (i) => ({ x: view.l + 68, y: 199 + i * 35, w: 36, h: TOUCH });
export const draw = {
  // ---- where cards are ----
  goalOf(c) { // its place in the hand
    const L = this.M.teams[0].hand, i = L.indexOf(c), n = L.length, left = view.l + 106, right = view.r - 78, step = Math.min(47, (right - left - HAND_W) / Math.max(1, n - 1)), k = i - (n - 1) / 2, up = this.up(), at = L.indexOf(up), q = this.mine; let x = clamp(240, left + ((n - 1) * step + HAND_W) / 2, right - ((n - 1) * step + HAND_W) / 2) + k * step;
    if (c === up) return { x: clamp(x, left + READ_W / 2, right + 6 - READ_W / 2), y: 268 - (READ_W * RATIO) / 2, w: READ_W, rot: 0 };
    if (up) x += Math.sign(i - at) * clamp(26 - Math.abs(i - at) * 7, 0, 26);
    return { x, y: 232 + k * k * 0.55 + (q && !this.able().includes(c) ? 9 : 0) - (this.many.includes(c) ? 18 : 0), w: HAND_W, rot: k * 0.032 };
  },
  up() { return this.grab?.on ? null : this.M.teams[0].hand.find((c) => c === (this.hover ?? this.sel)) ?? null; },
  boxOf(c) { const e = this.ents.get(c); if (!e || this.clock < e.born) return null; const h = e.w * RATIO; return { x: e.x - e.w / 2, y: e.y - h / 2, w: e.w, h: h + 20 }; },
  move(dt) {
    const go = (c, to, v) => { const e = this.ents.get(c); if (!e || this.clock < e.born) return; const k = 1 - Math.exp(-dt * v); for (const q of ['x', 'y', 'w', 'rot']) e[q] += (to[q] - e[q]) * k; e.turn = Math.min(1, e.turn + dt * 4.5); };
    for (const c of this.M.teams[0].hand) {
      if (!this.ents.has(c)) this.deal(c);
      if (this.grab?.on && this.grab.c === c) go(c, { x: this.grab.x, y: this.grab.y - 12, w: 60, rot: clamp((this.grab.x - this.ents.get(c).x) * 0.012, -0.3, 0.3) }, 30); else go(c, this.goalOf(c), 15);
    }
    const S = slots(this.M.car?.at, this.modal); this.table.forEach((q, i) => { const n = this.table.filter((v, j) => v.side === q.side && j > i).length, e = q.side ? 1 : -1, hit = q.dead ? Math.sin(clamp((this.clock - q.dead) / 0.3) * Math.PI) * 14 : 0; go(q.card, { x: S[q.side] + e * (n * 22 + hit), y: 106, w: S[2], rot: e * (0.05 + hit * 0.01) }, 13); });
    for (const q of this.gone) if (this.clock > q.at) { const shown = q.show && this.clock - q.at < 0.55; go(q.card, shown ? { x: (q.side ? 372 : 240) + q.i * 44, y: q.side ? 88 : 150, w: 48, rot: q.i * 0.06 } : q.side ? { x: view.r - 24, y: 42, w: 5, rot: 1 } : { x: PILE(1).x + 17, y: PILE(1).y + 17, w: 22, rot: 0 }, 11); }
    this.gone = this.gone.filter((q) => { const on = this.clock < q.at + (q.show ? 1.05 : 0.5); if (!on && !this.M.teams[0].hand.includes(q.card)) this.ents.delete(q.card); return on; });
  },
  card(r, c, o = {}) {
    const e = this.ents.get(c); if (!e || this.clock < e.born) return; const { ctx } = r, s = Math.abs(Math.cos(Math.PI * (1 - clamp(e.turn))));
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot); ctx.scale(Math.max(0.03, s), 1); if (e.turn < 0.5) drawBack(r, e.w, c.side); else drawCard(r, c, e.w, { t: this.t, ...o }); ctx.restore();
  },

  // ---- the whole picture ----
  draw(r) {
    const { M, grab: G } = this, q = this.mine, rings = new Map(), tags = new Map(), idle = this.intro !== null, team = (m) => (m.side ? N.them : N.you), steals = () => new Map(M.used ? [] : guards(M).map((m) => [m, { type: 'intercept' }]));
    const look = G?.on && G.c ? G.c : this.up(), W = look ? this.waysOf(look) : []; let pre = null, path = null, marks = null;
    if (q?.ask === 'play' && W.length) { pre = this.preview(W[G?.on ? this.wayAt(W, G) : 0]); path = pre.path; marks = pre.marks; }
    if (M.car && !idle) for (const m of [M.car, ...guards(M)]) tags.set(m, team(m));
    if (q && ['next', 'target'].includes(q.ask)) { q.men.forEach((m, i) => { rings.set(m, this.focus === i ? '#ffffff' : N.good); tags.set(m, N.good); }); if (q.ask === 'next') marks = steals(); }
    if (G?.ball && G.on) { const L = nextMen(M), m = this.manAt(G); for (const k of L) { rings.set(k, k === m ? '#ffffff' : N.good); tags.set(k, N.good); } marks = steals(); if (L.includes(m)) path = { to: this.scene.foot(m), up: 12, c: N.good }; }
    this.scene.draw(r, { rings, tags, marks, path, dir: idle ? null : M.side, zone: !idle && M.car ? M.car.at : 0, dark: this.modal ? 0.55 : 0 });
    if (idle) { this.drawIntro(r); return; }
    this.drawZones(r, look, W); this.drawTable(r); if (this.modal) this.drawModal(r); else if (this.spots()) this.drawSpots(r);
    this.drawHud(r, pre); this.drawCall(r); this.drawHand(r); this.drawButtons(r);
    if (this.cine) this.drawCine(r); if (this.page) this.drawPage(r); if (this.win !== null) this.drawEnd(r);
  },
  // a card in your fingers: how far it has to go, and which of several ways to play it
  drawZones(r, c, W) {
    const { ctx } = r, G = this.grab; if (!G?.on || !G.c) return; const on = G.y < LINE_Y, i = this.wayAt(W, G), g = ctx.createLinearGradient(0, LINE_Y - 26, 0, LINE_Y + 8);
    g.addColorStop(0, fade(N.good, 0)); g.addColorStop(1, fade(N.good, on ? 0.5 : 0.24)); ctx.fillStyle = g; ctx.fillRect(view.x0, LINE_Y - 26, view.w, 34);
    if (W.length > 1) W.forEach((u, k) => { const w = 300 / W.length, x = 90 + k * w, hot = on && k === i; plate(ctx, x + 3, 34, w - 6, 24, { fill: fade(hot ? toneOf(u.as)[1] : N.navy, 0.94), rim: hot ? '#ffffff' : null }); typeBadge(r, u.as, x + 20, 46, 8); txt(ctx, TYPES[u.as].name, x + 34, 51, 13, { italic: 1 }); });
  },
  drawTable(r) { for (const q of this.table) this.card(r, q.card, { as: q.as, dead: q.dead ? clamp((this.clock - q.dead) * 5) : 0 }); for (const q of this.gone) if (this.clock > q.at) this.card(r, q.card, { as: q.as }); },
  drawHand(r) {
    const { ctx } = r, H = this.M.teams[0].hand, q = this.mine, ok = this.able(), up = this.up(), held = this.grab?.on ? this.grab.c : null, g = ctx.createLinearGradient(0, 196, 0, 270);
    g.addColorStop(0, fade(N.ink, 0)); g.addColorStop(0.55, fade(N.ink, 0.72)); g.addColorStop(1, fade(N.ink, 0.94)); ctx.fillStyle = g; ctx.fillRect(view.x0, 196, view.w, 74);
    this.drawHero(r); this.drawPiles(r);
    // gold rim = it can be a Shoot now, green = it answers what is asked
    const rim = (c) => (!q || !ok.includes(c) ? null : this.many.includes(c) ? N.gold : q.ask !== 'play' ? N.good : this.waysOf(c).some((u) => u.as === 'shoot') ? '#ffb02e' : null);
    for (const c of H) if (c !== up && c !== held) this.card(r, c, { dim: q ? !ok.includes(c) : false, lit: rim(c), num: q?.ask === 'duel', hot: this.acts(c) });
    if (up) this.card(r, up, { read: (this.ents.get(up)?.w ?? 0) > 76, hot: this.acts(up) });
    if (held) this.card(r, held, { lit: this.grab.y < LINE_Y ? N.good : null });
  },
  // whoever acts for you right now, big in the corner: face, name, skills
  drawHero(r) {
    const { ctx } = r, m = this.hero(), x = view.l + 4, y = 199, w = 60, h = 67;
    ctx.save(); ctx.beginPath(); ctx.moveTo(x + 5, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - 5, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fillStyle = N.ink; ctx.fill();
    ctx.save(); ctx.clip(); picture(r, m, 'hero', x, y, w, h); const g = ctx.createLinearGradient(0, y + 36, 0, y + h); g.addColorStop(0, fade(N.ink, 0)); g.addColorStop(1, fade(N.ink, 0.95)); ctx.fillStyle = g; ctx.fillRect(x, y + 30, w, h); ctx.restore();
    ctx.lineJoin = 'round'; ctx.strokeStyle = N.ink; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.1; ctx.stroke(); ctx.restore();
    txt(ctx, m.short, x + 6, y + h - 5, 11, { italic: 1, line: 2.4, max: w - 14 });
    m.skills.forEach((s, i) => { const X = x + 14 + i * 19, Y = y - 1, sp = this.spark, hot = sp?.m === m && sp.skill === s && this.clock - sp.at < 1.2; if (hot) glow(ctx, X, Y, 20, '#d58bff', 0.9); hexa(ctx, X, Y, 9.5); ctx.fillStyle = hot ? '#9a4bea' : N.plate; ctx.fill(); ctx.strokeStyle = '#ffb9ae'; ctx.lineWidth = 1; ctx.stroke(); drawIcon(r, SKILLS[s].icon, X - 6.5, Y - 6.5, 13); });
  },
  // deck and discards: how many, and the last card that was put down lies open
  drawPiles(r) {
    const { ctx } = r, T = this.M.teams[0], off = this.discards();
    [[T.draw.length, null], [off.length, off.at(-1)]].forEach(([n, top], i) => {
      const b = PILE(i), cx = b.x + 13, cy = b.y + 17, on = this.over(b); plate(ctx, b.x, b.y, b.w, b.h - 1, { l: 4, r: 4, fill: fade(on ? N.plate : N.navy, 0.92), rim: on ? '#ffffff' : null });
      if (n > 1) { ctx.fillStyle = mixed(N.you, N.ink, 0.5); round(ctx, cx - 8.5, cy - 14, 20, 27.5, 2); ctx.fill(); }
      ctx.save(); ctx.translate(cx, cy); if (!n) { ctx.strokeStyle = fade('#ffffff', 0.35); ctx.setLineDash([3, 2]); ctx.strokeRect(-9, -13, 18, 26); } else if (top) drawCard(r, top, 20); else drawBack(r, 20, 0); ctx.restore();
      ctx.beginPath(); ctx.arc(b.x + 27.5, cy + 8, 7.2, 0, 7); ctx.fillStyle = N.ink; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke(); txt(ctx, n, b.x + 27.5, cy + 11.4, 9.6, { align: 'center' });
    });
  },
  // without the cards that are still on the table or on their way
  discards() { const out = new Set([...this.table, ...this.gone].map((q) => q.card)); return this.M.teams[0].disc.filter((c) => !out.has(c)); },
  over(b) { const p = this.point; return !!p && p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h; },

  // ---- top of the screen ----
  drawHud(r, pre) {
    const { ctx } = r, { M } = this, q = this.mine, g = ctx.createLinearGradient(0, 0, 0, 40); g.addColorStop(0, fade(N.ink, 0.85)); g.addColorStop(1, fade(N.ink, 0)); ctx.fillStyle = g; ctx.fillRect(view.x0, 0, view.w, 40);
    const risk = [q?.ask === 'answer' && q.against.as === 'shoot' ? q.dmg ?? 1 : 0, pre?.hurt ?? 0]; // hearts that are at stake beat white
    for (const s of [0, 1]) {
      const T = M.teams[s], hit = clamp(1 - (this.clock - this.hurt[s]) / 0.8), x = (s ? view.r - 138 : view.l + 4) + Math.sin(hit * 40) * 2.5 * hit, c = TEAM[s];
      plate(ctx, x, 5, 134, 25, { l: s ? 9 : 0, r: s ? 0 : 9, fill: { h: s ? [N.plate, c[1], c[0]] : [c[0], c[1], N.plate] }, brush: true });
      if (s) { ctx.save(); round(ctx, x + 110, 6.5, 21, 21, 2); ctx.clip(); ctx.translate(x + 110, 6.5); picture(r, this.foe(), 'hero', 0, 0, 21, 21); ctx.restore(); }
      txt(ctx, s ? T.name : 'You', s ? x + 105 : x + 7, 13.5, 9.4, { align: s ? 'right' : 'left', italic: 1, line: 2.4 });
      for (let i = 0; i < T.max; i++) {
        const on = i < this.hp[s], stake = on && i >= this.hp[s] - risk[s], hx = s ? x + 98 - i * 17 : x + 14 + i * 17, k = stake ? 1 + Math.sin(this.t * 9) * 0.16 : hit && i >= this.hp[s] ? 1 + hit * 0.8 : 1;
        if (stake) glow(ctx, hx, 22, 15, '#ffffff', 0.5 + Math.sin(this.t * 9) * 0.3); heart(ctx, hx, 21.5, 6.8 * k, on ? (stake ? '#ffffff' : '#ff4354') : '#2a3350', on ? '#ffffff' : null);
      }
    }
    // whose ball, and for how many turns they still have it
    const e = M.side ? -1 : 1, X = M.side ? 199 : 281; plate(ctx, 184, 4, 112, 23, { l: 8, r: 8, fill: TEAM[M.side], brush: true }); ctx.beginPath(); ctx.moveTo(X + 7 * e, 15.5); ctx.lineTo(X - 3 * e, 8.5); ctx.lineTo(X - 0.5 * e, 15.5); ctx.lineTo(X - 3 * e, 22.5); ctx.closePath(); ctx.strokeStyle = N.ink; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.fill();
    for (let i = 0; i < M.turns; i++) { const x = 240 + e * (i - (M.turns - 1) / 2) * 19, now = i + 1 === Math.max(1, M.turn); ctx.globalAlpha = i + 1 >= M.turn ? 1 : 0.28; if (now) glow(ctx, x, 15.5, 15, '#fff2b0', 0.95); ball(ctx, x, 15.5, now ? 8 : 5.6, now ? this.t : 0.4); ctx.globalAlpha = 1; }
    if (M.coach) { plate(ctx, 212, 26, 56, 11, { l: 3, r: 3, fill: fade(toneOf('coach')[1], 0.95), rim: '#ffffff', line: 0.6 }); txt(ctx, 'Shoot +1 HP', 240, 34.6, 8.6, { align: 'center' }); }
    // their hand: backs, open where you have seen a card
    const T = M.teams[1], n = T.hand.length, x0 = view.r - 26; for (let i = 0; i < n; i++) { ctx.save(); ctx.translate(x0 - (n - 1 - i) * 10, 43); ctx.rotate((i - (n - 1) / 2) * 0.06); if (T.open.has(T.hand[i])) drawCard(r, T.hand[i], 15); else drawBack(r, 14, 1); ctx.restore(); }
    ctx.beginPath(); ctx.arc(x0 + 13, 48, 5.6, 0, 7); ctx.fillStyle = N.ink; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.8; ctx.stroke(); txt(ctx, n, x0 + 13, 51, 8.4, { align: 'center' });
  },
  // one big word for what happens, gone as soon as it is read; else, if need be, one short line that says what is wanted
  drawCall(r) {
    const { ctx } = r, C = this.call; if (this.modal) return;
    if (C && !(this.mine && this.clock - C.at > 0.7)) {
      const a = this.clock - C.at, z = C.big ? 36 : 23, s = lerp(1.5, 1, back(a / 0.22)); ctx.save(); ctx.globalAlpha = 1 - clamp((a - C.d + 0.2) / 0.2); ctx.translate(240 - (1 - ease(a / 0.2)) * 60, C.big ? 66 : 58); ctx.scale(s, s);
      txt(ctx, C.text, 0, 0, z, { align: 'center', italic: 1, c: C.c, line: z * 0.2 }); if (C.sub) txt(ctx, C.sub, 0, z * 0.45, Math.max(9.5, z * 0.38), { align: 'center', italic: 1, line: 2.6 }); ctx.restore(); return;
    }
    const s = this.prompt(); if (!s) return; const w = width(ctx, s, 11) + 26, y = this.M.coach ? 40 : 30; plate(ctx, 240 - w / 2, y, w, 16, { l: 5, r: 5, fill: fade(N.ink, 0.85), rim: null }); txt(ctx, s, 240, y + 11.8, 11, { align: 'center' });
  },
  prompt() {
    const q = this.mine, M = this.M; if (!q || this.grab?.on || this.spots()) return null;
    return { play: this.hint ? 'Drag a card onto the pitch' : null, answer: q.ask === 'answer' ? `${M.car.short}: ${TYPES[q.against.as].name}${q.need > 1 ? `, takes ${q.need} Blocks` : ''}` : null, steal: 'Steal this pass?', next: 'Pass to', target: 'Choose a player', discard: `Hand limit ${this.limit()}: put ${q.n} down`, show: `Show ${q.n}`, give: { cycle: 'Put one down, draw a new one', poach: 'Put one down' }[q.why] ?? 'Choose a card' }[q.ask] ?? null;
  },

  // ---- buttons ----
  buttons() {
    if (this.intro !== null || this.win !== null || this.page) return [];
    const q = this.mine, M = this.M, x = view.r - 68, B = { x, y: 226, w: 64, h: 38, main: true }, open = (kind, more) => { this.page = { kind, at: this.t, ...more }; this.sel = null; audio.play('ok'); };
    const L = [{ x: view.l + 4, y: 32, w: TOUCH, h: TOUCH, icon: 'menu', act: () => open('menu') }, { x: view.l + 4, y: 210, w: 60, h: 56, id: 'hero', act: () => open('man', { m: this.hero() }) }, { ...PILE(0), id: 'deck', act: () => this.openPile(0) }, { ...PILE(1), id: 'disc', act: () => this.openPile(1) }];
    if (this.held) return [...L, { ...B, label: 'Go on', hot: true, act: () => this.goOn() }];
    if (!q || this.spots()) return L;
    const main = (label, act, o = {}) => L.push({ ...B, label, act, ...o });
    if (q.ask === 'play') main(this.more() ? 'Pass' : 'End', () => this.reply(null), { sub: !M.used && guards(M).length && this.more() ? 'May be stolen' : null, hot: !q.uses.length });
    if (q.ask === 'answer' || q.ask === 'steal') main('Let it go', () => this.reply(null));
    if ((q.ask === 'give' && q.why !== 'poach') || (q.ask === 'duel' && q.may)) main('Skip', () => this.reply(null));
    if (q.ask === 'discard' || q.ask === 'show') main(`${this.many.length}/${q.n}`, () => this.reply(this.many), { hot: this.many.length === q.n, off: this.many.length !== q.n });
    (q.uses ?? []).filter((u) => !u.card).forEach((u, i) => L.push({ x: x - 4, y: 188 - i * 38, w: 70, h: TOUCH, skill: u.skill, act: () => this.reply(u) }));
    return L;
  },
  // a pile opened: the deck in an order that tells nothing, the discards with the latest first
  openPile(i) { const L = i ? this.discards().reverse() : [...this.M.teams[0].draw].sort(() => Math.random() - 0.5); this.page = { kind: 'pile', i, cards: L, at: this.t, big: null }; this.sel = this.hover = null; audio.play('ok'); },
  drawButtons(r) {
    const { ctx } = r, p = this.point ?? { x: -99, y: -99 };
    for (const b of this.buttons()) {
      const on = p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      if (b.main) { key(ctx, b, on, this.t); continue; }
      if (b.skill) { const S = SKILLS[b.skill]; glow(ctx, cx, cy, 36, '#b46bff', 0.3 + Math.sin(this.t * 4) * 0.15); plate(ctx, b.x, b.y, b.w, b.h, { l: 6, r: 6, fill: ['#b46bff', '#5d1fb0'], rim: on ? '#ffffff' : null, brush: true }); drawIcon(r, S.icon, b.x + 8, b.y + 7, 20); txt(ctx, S.name, b.x + 31, b.y + 21, 11, { max: 34, line: 2.2 }); continue; }
      if (b.icon !== 'menu') continue; // the corner and the piles draw themselves
      plate(ctx, b.x, b.y + 3, b.w - 2, b.h - 8, { l: 4, r: 4, fill: fade(on ? N.plate : N.navy, 0.92), rim: on ? '#ffffff' : null }); ctx.fillStyle = '#ffffff'; for (const k of [-6, 0, 6]) ctx.fillRect(cx - 9, cy + k - 2.2, 16, 2.4);
    }
    if (!this.mine && !this.held && this.M.side === 1) txt(ctx, 'Their turn', view.r - 36, 250, 12, { align: 'center', italic: 1, c: '#a9c9ff', line: 2 });
  },
};
