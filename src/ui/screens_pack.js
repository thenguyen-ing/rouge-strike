// A pack is opened (`run.pack`, engine/packs.js). It rattles harder and harder, bursts, and deals its cards face down. A ball flies into the edge of a card
// and sends it spinning; epics and legendaries land with a flash. Also the screen of a beaten boss, who leaves you a pack.
import { W, H } from './renderer.js';
import { C, button, portrait, statGrid, football, coin, coinsBar, editionFrame } from './common.js';
import { UI, CUT, RARITY_EDGE, FAINT, WHITE, sent, title as named } from './theme.js';
import { night, panel, chip, gauge, display, rays, cutPath, shade, chosen } from './chrome.js';
import { enter as opened, pop, spring, reduced } from './motion.js';
import { posTag, stars } from './cards.js';
import { star } from './icons.js';
import { kindBadge } from './kind_icons.js';
import { kindOf } from '../data/skill_kinds.js';
import { previewPlayer } from './screens_run.js';
import { drawFlag } from './flags.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { RANKS, skillOf } from '../data/skills.js';
import { ovr } from '../data/tactics.js';
import { maxSquad } from '../engine/run.js';
import { takePack, packRoom } from '../engine/packs.js';
import { PACKS } from '../data/packs.js';
import { isTouch } from './device.js';
import { pack as drawPack, glow, poly } from './shop_art.js';
import { cardBack, glint, glints, TONE } from './card_back.js';
import { Windows, top, rarityName } from './screens_shop.js';

const tap = () => (isTouch() ? 'Tap' : 'Click');
const now = () => performance.now() / 1000;
const inside = (e, b) => e.x >= b.x && e.x < b.x + b.w && e.y >= b.y && e.y < b.y + b.h;
const part = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));

// Seconds: the ball in the air, the card spinning (`turns`), the moment it has for itself after that.
const FLIP = {
  1: { fly: 0.3, spin: 0.5, turns: 0.5, pop: 0 }, 2: { fly: 0.32, spin: 0.8, turns: 1.5, pop: 0 },
  3: { fly: 0.42, spin: 1.25, turns: 2.5, pop: 0.9 }, 4: { fly: 0.6, spin: 1.8, turns: 3.5, pop: 1.4 },
};
const CALM = { fly: 0, spin: 0.01, turns: 0.5, pop: 0 };
const flipOf = (c) => c.flip ?? (reduced() ? CALM : FLIP[c.p.rarity]);
const HOLD = 0.35, SHORT = 0.6; // held this long: every card at once; how much of the rattling is left then
// The pack: three rattles, each stronger; [from, to, how far]
const RATTLE = [[0, 0.4, 2], [0.62, 1.12, 4.2], [1.32, 2.05, 8]], SHAKE = 2.05, TEAR = 0.75;

const cardBox = (n, i) => { const w = 87, gap = n > 4 ? 5 : 12, x0 = (W - n * w - (n - 1) * gap) / 2; return { x: x0 + i * (w + gap), y: 42, w, h: 168 }; };
const mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];

export const pack = {
  ...Windows, shutLabel: 'Back to the pack',
  touch() { return this.mode === 'list' ? [] : [['back', 'Back']]; },
  enter(g) {
    const { pack } = g.run;
    this.it = pack; this.k = PACKS[pack.id];
    this.cards = pack.cards.map((c) => ({ ...c, p: previewPlayer(g.run, c), at: null, cue: 0, done: false }));
    this.best = Math.max(...this.cards.map((c) => c.p.rarity));
    this.kept = new Set(); this.queue = []; this.foc = 0; this.mode = 'list'; this.msg = ''; this.on = null; this.rushed = false; this.held = 0; this.since = performance.now(); this.to('sealed');
  },
  mk() {},
  to(stage) { this.stage = stage; this.t0 = now(); this.beat = 0; },
  get all() { return this.cards.every((c) => c.done); },
  who(i) { return named(this.cards[i].p.name); },
  keys() {
    if (this.stage !== 'cards') return [];
    if (!this.all) return this.cards.every((c, i) => c.at !== null || this.queue.includes(i)) ? [] : [{ id: 'all', label: 'Turn them all over', x: 364, y: 240, w: 104, h: 22 }];
    const n = this.kept.size;
    return [{ id: 'sell', label: 'Sell a player', x: 12, y: 240, w: 84, h: 22 }, { id: 'done', label: n > 1 ? `Sign ${n} players` : n ? `Sign ${this.who([...this.kept][0])}` : 'Take nobody', primary: n > 0, x: 340, y: 240, w: 128, h: 22 }];
  },
  tear() {
    this.to('tear'); audio.play('rip'); audio.play('smash');
    fx.flash(TONE[this.best][0], 0.4); fx.shake(4, 0.35);
    fx.burst(240, 60, { n: 60, colors: [...this.k.tone, TONE[this.best][1], '#ffffff'], speed: 230, life: 1, gravity: 130, size: 2.6 });
  },
  turn(i) { if (this.cards[i].at === null && !this.queue.includes(i)) this.queue.push(i); }, // one after the other
  // the cards in play: one at a time, or all of them once the player held the button
  get live() { return this.rushed ? this.cards.map((_, i) => i).filter((i) => this.cards[i].at !== null && !this.cards[i].done).sort((a, b) => this.cards[a].p.rarity - this.cards[b].p.rarity) : this.queue.slice(0, 1); },
  // Every card that still lies face down gets its ball now, and they all hit together. The rarer, the longer it spins.
  rush() {
    const rest = this.cards.filter((c) => c.at === null), fly = Math.max(...rest.map((c) => flipOf(c).fly)), at = now();
    this.rushed = true; this.queue = []; this.on = null;
    for (const c of rest) { c.flip = { ...flipOf(c), fly }; c.at = at; }
    audio.play('shoot');
  },
  // Mouse, finger or the ok button held down: hurries the pack, then turns all cards at once.
  hold(g) {
    const t = now() - this.t0, waiting = this.stage !== 'cards' || this.cards.some((c) => c.at === null), s = this.mode === 'list' && waiting ? g.input.heldSince(this.since) : 0;
    this.held = Math.min(1, s / HOLD);
    if (this.held < 1) return;
    if (this.stage === 'sealed') { if (reduced()) this.tear(); else this.to('shake'); } else if (this.stage === 'shake' && t > SHORT) this.tear();
    else if (this.stage === 'cards' && t > 0.6) { this.rush(); this.held = 0; g.input.usePress(); } // letting go is no click any more
  },
  toggle(g, i) {
    this.msg = '';
    if (this.kept.delete(i)) { audio.play('cancel'); return; }
    if (this.kept.size === this.k.keep) this.kept.delete([...this.kept][0]); // the first choice makes room
    if (packRoom(g.run) <= this.kept.size) { audio.play('error'); this.msg = 'SQUAD FULL: SELL SOMEONE TO MAKE ROOM'; return; }
    this.kept.add(i); audio.play('ok');
  },
  press(g, id) {
    if (id === 'all') { this.on = null; this.cards.forEach((_, i) => this.turn(i)); return; }
    if (id === 'sell') { audio.play('ok'); this.mkSell(g); this.mode = 'sell'; this.msg = 'SELL FOR HALF THE VALUE'; return; }
    const { won } = this.it, out = takePack(g.run, [...this.kept]);
    if (!out.ok) { audio.play('error'); this.msg = out.msg; return; }
    audio.play(this.kept.size ? 'coin' : 'cancel');
    if (won) { g.route(); g.toast(out.msg); } else g.go('shop_players', { keep: true, msg: out.msg });
  },
  event(g, ev) {
    if (this.mode !== 'list') { this.modalEvent(g, ev); return; }
    const n = this.cards.length, press = ev.type === 'click' || (ev.type === 'key' && ev.action === 'ok');
    if (this.stage === 'sealed') { if (press) { if (reduced()) this.tear(); else this.to('shake'); } return; }
    if (this.stage === 'shake') { if (press && now() - this.t0 > 0.25) this.tear(); return; } // who cannot wait clicks again
    if (this.stage !== 'cards') return;
    const keys = this.keys(), use = (i) => { if (this.all) this.toggle(g, i); else this.turn(i); };
    if (ev.type === 'key') {
      if (ev.action === 'left' || ev.action === 'right') { this.on = null; this.foc = (this.foc + (ev.action === 'left' ? -1 : 1) + n) % n; audio.play('move'); } else if (ev.action === 'down') this.on = keys.at(-1)?.id ?? null;
      else if (ev.action === 'up') this.on = null;
      else if (ev.action === 'ok') { if (this.on && keys.some((k) => k.id === this.on)) this.press(g, this.on); else use(this.foc); }
      return;
    }
    if (ev.type !== 'move' && ev.type !== 'click') return;
    this.on = keys.find((b) => inside(ev, b))?.id ?? null;
    if (this.on) { if (ev.type === 'click') this.press(g, this.on); return; }
    const i = this.cards.findIndex((_, k) => inside(ev, cardBox(n, k)));
    if (i < 0) return;
    this.foc = i;
    if (ev.type === 'click') use(i);
  },
  update(g) {
    this.hold(g);
    const t = now() - this.t0;
    if (this.stage === 'shake') {
      if (this.beat < RATTLE.length && t >= RATTLE[this.beat][0]) {
        const k = this.beat++;
        audio.play('heart'); audio.play(k === 2 ? 'clash' : 'tackle'); if (k) fx.shake(k * 1.4, 0.3);
        fx.burst(240, 52, { n: 6 + k * 9, colors: [TONE[this.best][0], this.k.tone[0], '#ffffff'], speed: 70 + k * 50, life: 0.6, gravity: 90, size: 1.8, angle: -Math.PI / 2, spread: 2.4 });
      }
      if (t > SHAKE) this.tear();
    } else if (this.stage === 'tear' && t > TEAR) this.to('cards');
    else if (this.stage === 'cards' && t > 0.6) { this.heard = new Set(); for (const i of this.live) this.play(i); }
  },
  // the sounds and sparks of the card whose turn it is
  play(i) {
    const say = (s) => { if (!this.heard.has(s)) { this.heard.add(s); audio.play(s); } }; // cards that land together make one sound
    const c = this.cards[i], f = flipOf(c), b = cardBox(this.cards.length, i), [cx, cy] = mid(b), tone = TONE[c.p.rarity], big = c.p.rarity >= 3;
    if (c.at === null) { c.at = now(); say('shoot'); }
    const t = now() - c.at;
    if (c.cue === 0 && t >= f.fly) {
      c.cue = 1; say(big ? 'smash' : 'block'); if (!reduced()) fx.shake(1 + c.p.rarity * 0.8, 0.2);
      fx.burst(this.edge(i)[0], cy, { n: 8 + c.p.rarity * 5, colors: [tone[0], tone[1], '#ffffff'], speed: 90 + c.p.rarity * 25, life: 0.45, gravity: 60, size: 1.8 });
    }
    if (c.cue === 1 && t >= f.fly + f.spin) {
      c.cue = 2;
      if (!big) say(c.edition === 'base' ? 'ok' : 'shine');
      else {
        say('perk'); if (c.p.rarity === 4) say('crowd');
        fx.flash(tone[0], c.p.rarity === 4 ? 0.6 : 0.35); if (!reduced()) fx.shake(c.p.rarity === 4 ? 6 : 3, 0.35);
        fx.burst(cx, cy, { n: c.p.rarity === 4 ? 90 : 46, colors: [...tone.slice(0, 2), '#ffffff'], speed: c.p.rarity === 4 ? 260 : 190, life: 1.1, gravity: 70, size: 2.4 });
        if (c.p.rarity === 4) fx.confetti(cx, cy - 20);
      }
    }
    if (t >= f.fly + f.spin + f.pop) { c.done = true; this.queue = this.queue.filter((k) => k !== i); if (!this.rushed) this.foc = i; }
  },
  // where the ball meets the card, and the side it comes from
  edge(i) { const n = this.cards.length, b = cardBox(n, i), right = i > (n - 1) / 2; return [right ? b.x + b.w : b.x, b.y + b.h * 0.46, right ? 1 : -1]; },
  drawBall(r, i) {
    const c = this.cards[i], f = flipOf(c), t = now() - c.at, [ex, ey, d] = this.edge(i), { ctx } = r, tone = TONE[c.p.rarity];
    if (!f.fly || t > f.fly + 0.7) return;
    if (t < f.fly) {
      const at = (k) => { const e = k * (0.55 + 0.45 * k); return [ex + d * 300 * (1 - e) + d * 7, 292 + (ey - 292) * e - Math.sin(k * Math.PI) * 26, 25 - 17 * e]; }, k = t / f.fly;
      for (let j = 14; j > 0; j--) { const q = k - j * 0.028; if (q < 0) continue; const [x, y, s] = at(q); ctx.globalAlpha = 0.34 * (1 - j / 15); r.circle(x, y, s * (1 - j / 18), j % 3 ? tone[1] : tone[0]); ctx.globalAlpha = 1; }
      const [x, y, s] = at(k);
      if (c.p.rarity >= 3) glow(ctx, x, y, s * 3, tone[1], 0.9);
      football(r, x, y, s, t * 16 * d);
      return;
    }
    const u = t - f.fly;
    ctx.save(); ctx.globalAlpha = 1 - part(u, 0.4, 0.7);
    if (u < 0.12) { const k = u / 0.12; for (let j = 0; j < 8; j++) { const a = (j / 8) * Math.PI * 2 + 0.3; poly(ctx, [[ex + Math.cos(a - 0.1) * 6, ey + Math.sin(a - 0.1) * 6], [ex + Math.cos(a) * (14 + 20 * k), ey + Math.sin(a) * (14 + 20 * k)], [ex + Math.cos(a + 0.1) * 6, ey + Math.sin(a + 0.1) * 6]], WHITE); } }
    football(r, ex + d * (8 + 150 * u), ey - 170 * u + 420 * u * u, 8, -u * 20 * d);
    ctx.restore();
  },
  // what flashes by while a rare card is still spinning
  blank(r, b, rarity) {
    const { ctx } = r, tone = TONE[rarity];
    cutPath(ctx, b.x, b.y, b.w, b.h, 6); ctx.fillStyle = shade(ctx, b.y, b.h, [WHITE, tone[0]]); ctx.fill(); ctx.strokeStyle = tone[1]; ctx.lineWidth = 2.4; ctx.stroke();
    for (let i = 0; i < rarity; i++) star(ctx, b.x + b.w / 2 + (i - (rarity - 1) / 2) * 17, b.y + b.h / 2, 7.5, tone[1]);
  },
  front(g, r, c, b, kept) {
    const { ctx } = r, { p } = c, x = b.x + 6, w = b.w - 12;
    panel(r, b.x, b.y, b.w, b.h, { edge: RARITY_EDGE[p.rarity][1], shadow: 4, line: 1.3, tone: kept ? UI.sel : UI.panel });
    ctx.save(); cutPath(ctx, b.x + 1.3, b.y + 1.3, b.w - 2.6, b.h - 2.6, CUT.m); ctx.clip();
    portrait(r, p, b.x, b.y, b.w, 56);
    poly(ctx, [[b.x, b.y], [b.x + 24, b.y], [b.x + 18, b.y + 17], [b.x, b.y + 17]], 'rgba(5,9,20,0.78)');
    ctx.restore();
    r.text(ovr(p, p.pos), b.x + 10.5, b.y + 2, { size: 13, bold: true, align: 'center', c: p.rarity === 4 ? C.gold : C.text });
    drawFlag(r, p.nation, b.x + b.w - 19, b.y + 7, 11, 7.4); posTag(r, p.pos, b.x + 1, b.y + 46.5, { w: 19, h: 9.5, size: 8 }); stars(r, p.rarity, b.x + 31, b.y + 51.5, { size: 3, gap: 6.2 });
    r.text(p.name, x, b.y + 59, { bold: true, size: 9.5, max: w });
    const best = Math.max(0, ...g.run.squad.filter((q) => q.pos === p.pos).map((q) => ovr(q, q.pos))), d = ovr(p, p.pos) - best;
    r.text(best ? `${d > 0 ? '+' : ''}${d} on your best ${p.pos}` : `Your first ${p.pos}`, x, b.y + 71, { c: d > 0 ? C.green : C.dim, bold: d > 0, size: 7.4, max: w });
    statGrid(r, p, x, b.y + 84, w + 3, { rowH: 17, size: 9 });
    const sy = b.y + (p.stats.cat > 0 ? 120 : 137), fit = Math.floor((b.h - 3 - (sy - b.y)) / 9);
    if (!p.skills.length) r.text('No skills yet', x, sy, { c: FAINT, size: 7.5 });
    p.skills.slice(0, fit).forEach((id, i) => { const s = skillOf(p, id), yy = sy + i * 9; kindBadge(r, kindOf(s), x, yy, 8, { rim: RANKS[s.rank].color }); r.text(s.name, x + 11, yy - 0.5, { size: 7.4, bold: !!s.signature, max: w - 12 }); });
    editionFrame(r, b.x, b.y, b.w, b.h, c.edition);
    if (p.rarity >= 3) { cutPath(ctx, b.x + 0.6, b.y + 0.6, b.w - 1.2, b.h - 1.2, CUT.m); ctx.strokeStyle = shade(ctx, b.y, b.h, TONE[p.rarity]); ctx.lineWidth = 2; ctx.stroke(); }
    if (kept) chosen(r, b.x, b.y, b.w, b.h);
  },
  drawCard(g, r, i, t, age) {
    const c = this.cards[i], n = this.cards.length, b = cardBox(n, i), [cx, cy] = mid(b), { ctx } = r, q = c.p.rarity, f = flipOf(c), big = q >= 3, tone = TONE[q];
    const live = c.at !== null && !c.done, many = this.rushed, hot = i === this.foc && !this.on && !live, kept = this.kept.has(i), up = spring(`deal ${i}`, hot ? 3 : 0), go = opened(age - i * 0.07, 0.35);
    const u = c.at === null ? -1 : t - c.at - f.fly, s = part(u, 0, f.spin), whole = f.turns * 2 * Math.PI, a = u < 0 ? 0 : whole * (1 - (1 - s) ** 2.4), cos = Math.cos(a), d = this.edge(i)[2];
    const land = f.pop && !c.done ? part(u, f.spin, f.spin + f.pop) : 0, jolt = u > 0 && u < 0.5 ? Math.exp(-u * 9) * 9 * -d : 0;
    const grow = 1 + (live && big ? 0.07 * part(u, -f.fly, f.spin * 0.6) : 0) + (land ? 0.17 * Math.sin(Math.min(1, land * 2.2) * Math.PI) - 0.07 * land : 0);
    if (live && big) { // the others step back, light comes out behind it
      if (!many) { ctx.save(); ctx.globalAlpha = 0.72 * part(u, -f.fly, 0.2) * (1 - part(land, 0.75, 1)); r.rect(0, 0, W, H, '#050914'); ctx.restore(); }
      const k = part(u, 0, f.spin) * (1 - part(land, 0.7, 1));
      rays(r, cx, cy, t * 7, tone[0], { n: q === 4 ? 16 : 12, alpha: (q === 4 ? 0.42 : 0.28) * k * (many ? 0.6 : 1), len: 620 }); glow(ctx, cx, cy, (q === 4 ? 170 : 130) * (many ? 0.7 : 1), tone[1], k);
    } else if (c.done && big) glow(ctx, cx, cy, 104, tone[1], 0.5 + 0.12 * Math.sin(t * 3));
    ctx.save();
    ctx.translate(cx + (240 - cx) * (1 - go) + jolt, cy - up + (1 - go) * 150); ctx.scale(grow, grow);
    ctx.transform(Math.max(0.03, Math.abs(cos)), Math.sin(a) * 0.1 * d * (s < 1 ? 1 : 0), 0, 1, 0, 0); ctx.translate(-cx, -cy);
    if (cos > 0) cardBack(r, b, q, t, { glowing: !live }); else if (whole - a > Math.PI / 2) this.blank(r, b, q); else this.front(g, r, c, b, kept);
    if (s > 0 && s < 1) { cutPath(ctx, b.x, b.y, b.w, b.h, 6); ctx.fillStyle = `rgba(255,255,255,${0.3 * Math.abs(Math.sin(a))})`; ctx.fill(); } // light on the turning card
    if (hot && !kept) chosen(r, b.x, b.y, b.w, b.h, { color: WHITE, line: 0.8 });
    if (land && land < 0.35) { cutPath(ctx, b.x, b.y, b.w, b.h, 6); ctx.fillStyle = `rgba(255,255,255,${1 - land / 0.35})`; ctx.fill(); }
    ctx.restore();
    if (c.done && big) glints(ctx, b, t, q === 4 ? 5 : 3, tone[0]);
    if (land) { // the flash: rings, a long cross of light, sparks and the word
      const k = 1 - (1 - land) ** 3, fade = 1 - part(land, 0.45, 1);
      ctx.save(); ctx.globalAlpha = fade; ctx.strokeStyle = tone[0];
      for (const o of q === 4 ? [0, 0.14, 0.28] : [0, 0.16]) if (k > o) { ctx.lineWidth = 5 * (1 - k) + 0.6; ctx.beginPath(); ctx.arc(cx, cy, 36 + (k - o) * (many ? 80 : 210), 0, 7); ctx.stroke(); }
      glint(ctx, cx, cy, (q === 4 ? 250 : 170) * (many ? 0.55 : 1) * Math.sin(Math.min(1, land * 2.4) * Math.PI), 0.85, WHITE);
      for (let j = 0; j < (q === 4 ? 16 : 9); j++) { const w = j * 2.4, R = 50 + ((j * 37) % 60) + k * 26; glint(ctx, cx + Math.cos(w) * R, cy + Math.sin(w) * R, 9 * Math.abs(Math.sin(t * 9 + j)), 1, j % 2 ? tone[0] : WHITE); }
      ctx.restore();
      ctx.save(); ctx.globalAlpha = Math.min(1, land * 8) * (1 - part(land, 0.85, 1));
      display(r, `${rarityName(q)}!`, Math.max(74, Math.min(W - 74, cx)), many ? 213 : 211, many ? 17 : 25, { fill: [tone[0], tone[1]], align: 'center', max: many ? 90 : 150, k: pop(land * f.pop, 0.3) });
      ctx.restore();
    }
    if (!this.all) return;
    const y = b.y + b.h + 6;
    if (kept) chip(r, 'Signs for you', cx, y, { color: C.gold, align: 'center', w: 62, h: 12, size: 8.4 }); else r.text('Goes home', cx, y + 1, { c: C.dim, size: 8.4, align: 'center' });
  },
  drawSealed(r, t, age) {
    const { ctx } = r, tone = this.k.tone, light = TONE[this.best], shaking = this.stage === 'shake', torn = this.stage === 'tear';
    const tear = torn ? Math.min(1, age / 0.45) : 0, away = torn ? part(age, 0.35, TEAR) : 0, heat = shaking ? age / SHAKE : torn ? 1 : 0;
    let amp = 0;
    if (shaking) for (const [a, b, v] of RATTLE) { if (age >= a && age < b) amp = v * Math.sin(part(age, a, b) * Math.PI) ** 0.5; } else if (!torn && !reduced()) amp = 1.1 * part((age + 0.6) % 2.2, 1.85, 1.9) * (1 - part((age + 0.6) % 2.2, 2.1, 2.2)); // it cannot keep still
    const dx = amp * Math.sin(t * 74), dy = amp * 0.55 * Math.sin(t * 91 + 1), rot = (shaking || torn ? 0 : Math.sin(t * 2) * 0.02) + amp * 0.011 * Math.sin(t * 63 + 2), k = (torn ? 1.12 : pop(age, 0.35)) * (shaking ? 1 + 0.12 * heat : 1);
    if (heat) rays(r, 240, 60, t * 5, light[0], { n: 14, alpha: 0.34 * heat ** 2 * (1 - away) });
    glow(ctx, 240, 124, 130 + 40 * heat, heat ? light[1] : tone[0], 0.35 + 0.08 * Math.sin(t * 3) + 0.5 * heat * (1 - away));
    ctx.save(); ctx.translate(240 + dx, 126 + dy + away * away * 230); ctx.rotate(rot); ctx.scale(k, k);
    drawPack(r, this.it, 0, 0, 152, { t, lit: true, tear });
    if (heat && !torn) { // light leaks out of the seam, in the colour of the best card inside
      const y = -152 / 2 + 152 * 0.1, h = 2 + 5 * heat * (0.7 + amp / 14);
      glow(ctx, 0, y, 30 + 58 * heat, light[0], heat ** 1.5);
      poly(ctx, [[-51, y], [0, y - h], [51, y], [0, y + h]], `rgba(255,255,255,${0.25 + 0.75 * heat})`);
      for (let j = 0; j < 7; j++) { const a = -Math.PI / 2 + (j - 3) * 0.36, L = (24 + 92 * heat * heat) * (0.7 + 0.3 * Math.sin(t * 17 + j * 2)); ctx.save(); ctx.globalAlpha *= 0.55 * heat; poly(ctx, [[(j - 3) * 13 - 2, y], [(j - 3) * 13 + Math.cos(a) * L, y + Math.sin(a) * L], [(j - 3) * 13 + 2, y]], light[0]); ctx.restore(); }
    }
    ctx.restore();
    if (this.stage === 'sealed') r.text(`${tap()} the pack to open it, hold to open everything`, 240, 227, { align: 'center', bold: true, size: 11 });
  },
  draw(g, r) {
    const t = now(), age = t - this.t0, { live } = this;
    night(r, this.k.tone[1]);
    rays(r, 240, 122, t, this.k.tone[0], { alpha: 0.07 });
    if (this.stage !== 'cards') this.drawSealed(r, t, age);
    else {
      this.cards.forEach((_, i) => { if (!live.includes(i)) this.drawCard(g, r, i, t, age); });
      for (const i of live) this.drawCard(g, r, i, t, age);
      for (const i of live) if (this.cards[i].at !== null) this.drawBall(r, i);
      for (const k of this.keys()) button(r, k, k.label, { primary: k.primary, focus: this.on === k.id, size: 10 });
      const say = this.msg && this.mode === 'list' ? sent(this.msg) : this.all ? `${tap()} a player to keep him, up to ${this.k.keep}. Squad ${g.run.squad.length + this.kept.size} of ${maxSquad(g.run)}` : live.length ? '' : `${tap()} a card to turn it over, hold to turn them all`;
      r.text(say, 218, 246, { align: 'center', size: 9, bold: true, c: this.msg ? C.gold : C.text, max: 230 });
    }
    if (this.held > 0.25 && this.held < 1) gauge(r, 190, 263, 100, 3, (this.held - 0.25) / 0.75); // a short click shows nothing
    top(g, r, `${this.k.name} pack`);
    if (this.mode !== 'list') this.drawModal(g, r); else this.shut = null;
  },
};

// ---- a beaten boss ----
const OPEN = { x: 178, y: 236, w: 124, h: 25 };
export const prize = {
  enter(g) { this.it = g.run.pack; this.t0 = now(); this.hit = false; this.on = false; audio.play('coin'); },
  go(g) { audio.play('ok'); g.go('pack'); },
  event(g, ev) {
    if (ev.type === 'move' || ev.type === 'click') this.on = inside(ev, OPEN) || inside(ev, { x: 190, y: 66, w: 100, h: 144 });
    if ((ev.type === 'click' && this.on) || (ev.type === 'key' && ev.action === 'ok')) this.go(g);
  },
  update() { if (!this.hit && now() - this.t0 > 0.42) { this.hit = true; audio.play('block'); fx.shake(3, 0.25); fx.burst(240, 208, { n: 26, colors: PACKS[this.it.id].tone, speed: 120, life: 0.6, gravity: 120, angle: -Math.PI / 2, spread: 2.8 }); } },
  draw(g, r) {
    const t = now(), age = t - this.t0, k = PACKS[this.it.id], { ctx } = r, drop = part(age, 0.1, 0.42), y = 138 - 230 * (1 - drop * drop) - (age > 0.42 ? Math.abs(Math.sin((age - 0.42) * 9)) * 14 * Math.exp(-(age - 0.42) * 6) : 0);
    night(r, k.tone[1]); rays(r, 240, 138, t, k.tone[0], { alpha: 0.12, n: 16 });
    glow(ctx, 240, 138, 128, k.tone[1], 0.7 * drop);
    ctx.fillStyle = 'rgba(3,6,16,0.5)'; ctx.beginPath(); ctx.ellipse(240, 214, 46 * drop, 5 * drop, 0, 0, 7); ctx.fill();
    drawPack(r, this.it, 240, y - (this.on ? 3 : 0), 142, { t, lit: true, shadow: false });
    display(r, 'Boss beaten', 240, 31, 30, { align: 'center' });
    // what you get, at both sides of the pack
    panel(r, 34, 104, 122, 56, {}); r.text('Match winnings', 46, 111, { c: C.dim, size: 8.5 }); coin(r, 55, 139, 8); r.text(`+${this.it.won.coins}`, 68, 128, { size: 20, bold: true, c: C.gold });
    panel(r, 324, 104, 122, 56, {}); r.text(`${k.name} pack`, 336, 109, { size: 12.5, bold: true, max: 100 }); r.text(`${k.slots} players inside`, 336, 128, { size: 9, bold: true }); r.text(`Keep up to ${k.keep}`, 336, 141, { size: 9, bold: true, c: C.gold });
    r.text('After the pack you choose a perk', 385, 168, { c: C.dim, size: 8.2, align: 'center', max: 150 });
    button(r, OPEN, 'Open the pack', { primary: true, focus: this.on, size: 11.5 });
    coinsBar(g, r);
  },
};
