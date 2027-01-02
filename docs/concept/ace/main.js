// DEMO of the Ace mode (docs/concept/ace-demo.html): one match with one Ace, mystery players and a deck of 20. Built from the modules of the game with
// patch.mjs on top, see build.sh. Rules of the cards are those of the game; teams and decks: team.js.
import { Renderer } from '../../../src/ui/renderer.js';
import { Input } from '../../../src/ui/input.js';
import { setHomeKit } from '../../../src/ui/kits.js';
import { fx } from '../../../src/ui/fx.js';
import { tickMotion, reduced } from '../../../src/ui/motion.js';
import { budget } from '../../../src/ui/manga.js';
import { quality, setGraphics } from '../../../src/ui/quality.js';
import { clearTips } from '../../../src/ui/tips.js';
import { upright, coarse, canFull, goFull } from '../../../src/ui/device.js';
import { drawIcon } from '../../../src/ui/icons.js';
import { audio } from '../../../src/audio.js';
import { makeRng } from '../../../src/rng.js';
import { table } from '../../../src/ui/cardmode/table.js';
import { drawCard, picture } from '../../../src/ui/cardmode/art.js';
import { general, faces, tapScreen } from '../../../src/ui/cardmode/people.js';
import { loadPictures } from '../../../src/ui/cardmode/pictures.js';
import { room, keys, board, title, over } from '../../../src/ui/cardmode/frame.js';
import { shade, cross, framed, PLACE } from '../../../src/ui/cardmode/pages.js';
import { N, fade, txt, lines, plate, hexa, glow, view } from '../../../src/ui/cardmode/ink.js';
import { guards, out } from '../../../src/engine/cardmode/rules.js';
import { decide } from '../../../src/engine/cardmode/ai.js';
import { SKILLS } from '../../../src/data/cardmode.js';
import { WHEN } from '../../../src/data/cardskills.js';
import * as T from './team.js';
import * as C from './camp.js';
import { shop } from './shop.js';

setGraphics('auto');
const canvas = document.getElementById('game'), r = new Renderer(canvas), input = new Input(canvas), dice = makeRng(Math.floor(Math.random() * 1e9));
setHomeKit(1);

// ---- the men: an Ace is a player of the game, everybody else has a place and no name ----
const WORD = { GK: 'Keeper', DF: 'Back', MF: 'Mid', FW: 'Forward' };
function men(t, side) {
  const seen = {}; return t.seats.map((s) => {
    if (s.skill) return { ...general(s.skill, side), skills: s.skills };
    const n = t.seats.filter((q) => !q.skill && q.pos === s.pos).length, k = seen[s.pos] = (seen[s.pos] ?? 0) + 1, name = n > 1 ? `${WORD[s.pos]} ${k}` : WORD[s.pos];
    return { pos: s.pos, skill: null, skills: [], side, name, short: name, p: { bot: true, pos: s.pos } };
  });
}
const sideOf = (t, side) => { const M = men(t, side); return { ...t, name: M[t.captain].short, men: M, deck: faces(t.deck, side) }; };

// ---- what the table shows differently ----
const drawMan = table.drawMan;
Object.assign(table, {
  ace(side = 0) { return this.M.teams[side].captain; },
  hero() { return this.ace(0); }, // the corner belongs to your Ace, whoever has the ball
  foe() { const L = this.M.side === 1 ? [this.M.car] : guards(this.M); return L.find((m) => m?.skill) ?? this.ace(1); },
  // can this skill do something right now?
  live(m, id) { const k = SKILLS[id].when, { M } = this; return !m.off && !out(M, m) && (k === 'team' || (k === 'ball' ? M.car === m : M.side !== m.side && guards(M).includes(m))); },
  drawHero(r) {
    const { ctx } = r, m = this.hero(), x = view.l + 4, y = 199, w = 60, h = 67, asleep = out(this.M, m), on = this.M.car === m || (this.M.side === 1 && guards(this.M).includes(m)), edge = () => { ctx.beginPath(); for (const [u, v] of [[5, 0], [w, 0], [w - 5, h], [0, h]]) ctx.lineTo(x + u, y + v); ctx.closePath(); };
    if (on && !reduced()) glow(ctx, x + w / 2, y + h / 2, 52, N.gold, 0.35 + Math.sin(this.t * 4) * 0.12);
    ctx.save(); edge(); ctx.fillStyle = N.ink; ctx.fill(); ctx.save(); ctx.clip(); picture(r, m, 'hero', x, y, w, h); const g = ctx.createLinearGradient(0, y + 36, 0, y + h); g.addColorStop(0, fade(N.ink, 0)); g.addColorStop(1, fade(N.ink, 0.95)); ctx.fillStyle = g; ctx.fillRect(x, y + 30, w, h); if (asleep) { ctx.fillStyle = fade(N.ink, 0.6); ctx.fillRect(x, y, w, h); } ctx.restore();
    edge(); ctx.lineJoin = 'round'; ctx.strokeStyle = N.ink; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = on || this.topBox?.id === 'hero' ? N.gold : '#ffffff'; ctx.lineWidth = on ? 1.8 : 1.1; ctx.stroke(); ctx.restore();
    if (asleep) txt(ctx, 'Stunned', x + w / 2, y + 38, 13, { align: 'center', italic: 1, line: 3, c: '#a9c9ff' });
    txt(ctx, m.short, x + 6, y + h - 5, 11, { italic: 1, line: 2.4, max: w - 14 });
    const gap = m.skills.length > 3 ? 16.5 : 18; m.skills.forEach((s, i) => { const X = x + 9 + i * gap, Y = y - 3, v = this.glow.get(m), hot = v?.icon === SKILLS[s].icon && this.glowOf(m) > 0, lit = this.live(m, s); if (hot) glow(ctx, X, Y, 20, '#d58bff', 0.9); hexa(ctx, X, Y, 9); ctx.fillStyle = hot || lit ? '#9a4bea' : N.plate; ctx.fill(); ctx.strokeStyle = lit ? '#ffffff' : '#55607e'; ctx.lineWidth = 1; ctx.stroke(); if (!lit && !hot) ctx.globalAlpha = 0.5; drawIcon(r, SKILLS[s].icon, X - 6, Y - 6, 12); ctx.globalAlpha = 1; });
  },
  drawMan(r, m) {
    if (m.skill) { drawMan.call(this, r, m); return; }
    const { ctx } = r; shade(ctx, 0.86); framed(r, m, 'hero', 60, 24, 140, 222); txt(ctx, m.short, 222, 92, 24, { italic: 1, line: 4 }); txt(ctx, PLACE[m.pos], 222, 110, 13, { c: N.dim }); txt(ctx, 'Mystery player', 222, 138, 15, { c: N.gold, italic: 1 }); txt(ctx, 'No skill. He plays plain cards.', 222, 156, 12, { w: 500 }); cross(ctx);
  },
});

// ---- before the match ----
const ROW = (i) => ({ x: 6 + i * 94, y: 42, w: 91, h: 98 }), OPT = (i) => ({ x: 318 + (i % 2) * 79, y: 146 + Math.floor(i / 2) * 38, w: 75, h: 34 }), CARD = (i) => (i < 8 ? { x: 12 + i * 37, y: 183, w: 30, h: 42 } : { x: 12 + (i - 8) * 24.5, y: 229, w: 23, h: 32.2 });
const kinds = { skills: [1, 2, 3, 4], copies: [1, 2, 3], foes: [1, 2, 3] };
export const setup = tapScreen({
  still: false, man: 0, forms: {}, skills: 2, copies: 1, foes: 1, big: null,
  deal() { this.row = dice.shuffle(T.ACES).slice(0, 5); this.man = 0; this.build(); },
  ace() { return this.row[this.man]; },
  form() { const L = T.fitting(this.ace()); return L.includes(this.shape) ? this.shape : L.includes('1-2-1') ? '1-2-1' : L[0]; },
  // what he has learnt stays the same while you try the rest
  build() { const a = this.ace(); this.known ??= {}; this.known[a] ??= T.learnSome(dice, a, 3); this.seed ??= dice.int(1e9); this.team = T.yours(makeRng(this.seed), a, this.form(), this.known[a].slice(0, this.skills - 1), this.copies); this.cards = faces(this.team.deck, 0); this.big = null; this.read = 0; },
  mine() { return this.team.seats.find((s) => s.main).skills; },
  turn(k) { const L = kinds[k]; this[k] = L[(L.indexOf(this[k]) + 1) % L.length]; this.build(); },
  spots() {
    if (this.big) return [{ id: 'shut', x: view.x0, y: 0, w: view.w, h: 270, back: true, main: true, act: () => { this.big = null; } }];
    const L = this.row.map((s, i) => ({ id: `s${i}`, ...ROW(i), act: () => { this.man = i; this.build(); } })), opt = (i, id, label, sub, act) => L.push({ id, ...OPT(i), label, sub, act, tone: 'navy', size: 14 });
    this.cards.forEach((c, i) => L.push({ id: `c${i}`, ...CARD(i), act: () => { this.big = c; } }));
    L.push({ id: 'skill', x: 6, y: 144, w: 306, h: 36, act: () => { this.read = (this.read + 1) % this.mine().length; } });
    L.push({ id: 'new', x: 384, y: 4, w: 90, h: 34, label: 'Five others', tone: 'navy', size: 13, act: () => this.deal() });
    opt(0, 'form', this.form(), 'Formation', () => { const F = T.fitting(this.ace()); this.shape = F[(F.indexOf(this.form()) + 1) % F.length]; this.build(); });
    opt(1, 'skills', `${this.skills} of ${T.MAX_SKILLS}`, 'Ace skills', () => this.turn('skills'));
    opt(2, 'copies', `${this.copies} of ${T.MAX_COPIES}`, 'Skill cards', () => this.turn('copies'));
    opt(3, 'foes', T.RIVAL[this.foes].label, `Rivals, ${T.RIVAL[this.foes].hp} HP`, () => this.turn('foes'));
    L.push({ id: 'shop', x: 318, y: 225, w: 68, h: 40, label: 'Shop', size: 16, act: () => this.shop() }, { id: 'go', x: 390, y: 225, w: 82, h: 40, label: 'Kick off', main: true, hot: true, act: () => this.go() });
    return L;
  },
  // the shop works on the team that stands here; after a match you are back in it
  shop() {
    if (this.camp?.team !== this.team) this.camp = C.newCamp(makeRng(dice.int(1e9)), this.team);
    fx.fade(0.2); g.screen = shop; shop.open(this.camp, { foes: () => this.foes, leave: () => { g.screen = setup; }, go: () => this.go(C.sideFor(this.camp), (won) => {
      const n = this.foes; if (won) { C.won(this.camp, n); this.foes = Math.min(3, n + 1); } g.screen = shop; shop.to('deck'); audio.setMusic('shop'); if (won !== undefined) shop.say(won ? `Won: ${C.PAY[n]} coins` : 'Lost. Try again', !!won);
    }) }); audio.setMusic('shop');
  },
  go(team = this.team, after = () => { g.screen = setup; this.seed = null; this.build(); audio.setMusic('menu'); }) {
    if (coarse() && canFull()) goFull();
    fx.fade(0.3); g.screen = table; table.wait4 = this.wait4 ?? 'key'; table.onWait = (v) => { this.wait4 = v; };
    table.onSave = () => {}; table.onExit = () => after(); table.onEnd = (won) => after(won);
    audio.setMusic({ 1: 'match', 2: 'elite', 3: 'boss' }[this.foes]);
    table.begin(sideOf(team, 0), sideOf(T.theirs(dice, this.foes), 1), { seed: dice.int(1e9), log: [] }); table.learner = !this.told; this.told = true;
  },
  draw(q, r) {
    const { ctx } = r, a = this.ace(), S = this.mine(), K = SKILLS[S[this.read]], L = this.spots(); room(r, 0.25); title(ctx, 'Pick your Ace', 220); txt(ctx, 'Only he has skills. His HP are your HP.', 158, 29, 12, { c: N.dim, line: 3, max: 220 });
    this.row.forEach((s, i) => {
      const p = general(s, 0), b = ROW(i), on = this.man === i, y = b.y - (on ? 2 : 0); plate(ctx, b.x, y, b.w, b.h, { l: 5, r: 5, fill: on ? ['#ff7a5c', '#a3142a'] : ['#26356a', N.navy], rim: on || this.focus === `s${i}` || over(b) ? '#ffffff' : null }); picture(r, p, 'hero', b.x + 5, y + 5, b.w - 10, 56); ctx.strokeStyle = N.ink; ctx.lineWidth = 2; ctx.strokeRect(b.x + 5, y + 5, b.w - 10, 56);
      txt(ctx, p.pos, b.x + 11, y + 17, 11, { line: 2.6, c: N.gold }); txt(ctx, p.short, b.x + b.w / 2, y + 75, 14, { align: 'center', italic: 1, line: 3, max: b.w - 12 }); drawIcon(r, SKILLS[s].icon, b.x + 7, y + 79, 14); txt(ctx, SKILLS[s].name, b.x + 24, y + 90, 11, { c: on ? '#ffe3a0' : '#e9c8ff', max: b.w - 30 });
    });
    board(ctx, 6, 144, 306, 122); drawIcon(r, K.icon, 11, 147, 22); txt(ctx, K.name, 38, 156.5, 13, { italic: 1, line: 2.4, c: '#e9c8ff', max: 90 }); txt(ctx, WHEN[K.when], 305, 156, 10, { align: 'right', c: N.dim });
    lines(ctx, K.text, 10, 268).slice(0, 2).forEach((s, i) => txt(ctx, s, 38, 167 + i * 9.6, 10, { w: 500 }));
    // all he can do: a tap reads the next one
    S.forEach((q, i) => { if (S.length < 2) return; const X = 150 + i * 20, on = i === this.read; hexa(ctx, X, 153, 8); ctx.fillStyle = on ? '#9a4bea' : N.plate; ctx.fill(); ctx.strokeStyle = on ? '#ffffff' : '#55607e'; ctx.lineWidth = 1; ctx.stroke(); drawIcon(r, SKILLS[q].icon, X - 5.5, 147.5, 11); });
    this.cards.forEach((c, i) => drawCard(r, c, CARD(i), { on: this.focus === `c${i}` }));
    keys(r, L, this.focus, this.t); if (this.big) { shade(ctx, 0.9); drawCard(r, this.big, { x: 165, y: 30, w: 150, h: 210 }, { read: true, t: this.t }); }
  },
});
setup.deal();

// ---- the loop ----
const g = { r, input, screen: setup };
window.__ace = { g, table, setup, decide, T, shop, C };
audio.init({}); audio.setMusic('menu'); loadPictures(() => { r.fresh = true; });
canvas.focus();
for (const t of ['keydown', 'pointerdown', 'pointerup']) window.addEventListener(t, () => audio.unlock());
let last = performance.now();
function frame(at) {
  const dt = Math.min(0.05, Math.max(0, (at - last) / 1000)); last = at;
  try {
    input.poll(at);
    const away = upright();
    for (const ev of input.drain()) if (!away) { if (ev.type === 'char' && ev.key === 'm') audio.toggleMute(); else g.screen.event(g, ev); }
    if (!away) g.screen.update(g, dt);
    fx.update(dt); tickMotion(input, at); budget(quality().paint); r.clear(); clearTips();
    fx.begin(r); g.screen.draw(g, r, dt); fx.draw(r); fx.end(r); fx.drawOverlay(r); window.__ace.frames = (window.__ace.frames ?? 0) + 1;
  } catch (err) { console.error(err); window.__ace.error ??= err.stack; r.clear('#300'); r.text(`Error: ${err.message}`, 10, 10, { c: '#fff' }); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
