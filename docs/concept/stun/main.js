// DEMO of the hand limit and the stun in card mode (docs/concept/stun-demo.html): one match, three sets of rules to compare.
// Built from the modules of the game with changes.patch on top, see build.sh.
import { Renderer, W } from '../../../src/ui/renderer.js';
import { Input } from '../../../src/ui/input.js';
import { setHomeKit } from '../../../src/ui/kits.js';
import { fx } from '../../../src/ui/fx.js';
import { C, COAL, UI, WHITE, LINE } from '../../../src/ui/theme.js';
import { tickMotion } from '../../../src/ui/motion.js';
import { budget } from '../../../src/ui/manga.js';
import { quality, setGraphics } from '../../../src/ui/quality.js';
import { clearTips } from '../../../src/ui/tips.js';
import { page, banner, button, panel, tab, heading } from '../../../src/ui/chrome.js';
import { posTag } from '../../../src/ui/cards.js';
import { upright, coarse, canFull, goFull } from '../../../src/ui/device.js';
import { audio } from '../../../src/audio.js';
import { table } from '../../../src/ui/cardmode/table.js';
import { mug, heart } from '../../../src/ui/cardmode/art.js';
import { general, faces } from '../../../src/ui/cardmode/people.js';
import { decide } from '../../../src/engine/cardmode/ai.js';
import { N } from '../../../src/engine/cardmode/rules.js';
import * as R from '../../../src/engine/cardmode/run.js';
import { GENERALS, SKILLS, FORMATIONS, RIVALS, YOU } from '../../../src/data/cardmode.js';

const RULES = [
  { id: 'now', label: 'Now', text: 'As in the game: keep 8 cards, no stun.', set: { byGoal: false, stun: 0 } },
  { id: 'yours', label: 'Your idea', text: 'Keep as many cards as your goal has HP. Losers are stunned.', set: { byGoal: true, floor: 1, caps: false, stun: 1 } },
  { id: 'mix', label: 'Suggested', text: 'Your idea, but never under 2 cards. Elite keeps 3, boss 4.', set: { byGoal: true, floor: 2, caps: true, stun: 1 } },
];

setGraphics('auto');
const canvas = document.getElementById('game'), r = new Renderer(canvas), input = new Input(canvas);
setHomeKit(1);
const inside = (e, b) => e.x >= b.x && e.x < b.x + b.w && e.y >= b.y && e.y < b.y + b.h;
const SEATS = [0, 1, 2, 3, 4].map((i) => ({ x: 12 + i * 92, y: 58, w: 88, h: 98 })), FORMS = Object.keys(FORMATIONS).map((id, i) => ({ id, x: 262 + i * 70, y: 32, w: 66, h: 17 })), FOES = Object.keys(RIVALS).map((id, i) => ({ id, x: 12 + i * 66, y: 172, w: 62, h: 17 })), GO = { x: 346, y: 230, w: 122, h: 26 }, TABS = RULES.map((q, i) => ({ id: q.id, x: 346, y: 174 + i * 0, w: 40, h: 16 })).map((b, i) => ({ ...b, x: 346 + i * 41.5 }));
const posOf = (f) => ['GK', ...FORMATIONS[f].flatMap((n, i) => Array(n).fill(['DF', 'MF', 'FW'][i]))];

export const setup = {
  formation: YOU.formation, foe: 'normal', rule: 'mix', skills: YOU.skills.slice(), focus: 5,
  shape(f) { // keeps whoever fits, fills the rest
    const left = this.skills.slice(), out = posOf(f).map((pos) => { const i = left.findIndex((s) => SKILLS[s].pos === pos); return i >= 0 ? left.splice(i, 1)[0] : null; });
    out.forEach((s, i) => { if (!s) out[i] = GENERALS.find((q) => q.pos === posOf(f)[i] && !out.includes(q.skill)).skill; });
    this.formation = f; this.skills = out;
  },
  swap(i) { const pos = SKILLS[this.skills[i]].pos, all = GENERALS.filter((q) => q.pos === pos).map((q) => q.skill); let k = all.indexOf(this.skills[i]); do k = (k + 1) % all.length; while (this.skills.includes(all[k])); this.skills[i] = all[k]; audio.play('ok'); },
  go() {
    const f = RIVALS[this.foe]; if (coarse() && canFull()) goFull();
    fx.fade(0.3); g.screen = table; Object.assign(N, RULES.find((q) => q.id === this.rule).set);
    table.onSave = () => {}; table.onExit = table.onEnd = () => { g.screen = setup; audio.setMusic('menu'); };
    audio.setMusic({ normal: 'match', elite: 'elite', boss: 'boss' }[this.foe]);
    table.begin({ name: 'You', hp: YOU.hp, formation: this.formation, men: this.skills.map((s) => general(s, 0)), deck: faces(this.skills.flatMap(R.packOf), 0) }, { ...f, men: f.skills.map((s) => general(s, 1)), deck: faces(R.rivalDeck(this.foe), 1) }, { seed: Math.floor(Math.random() * 1e9), log: [] });
    if (!this.told) { this.told = true; table.pop = { page: 1, t: 0 }; }
  },
  event(q, ev) {
    if (ev.type === 'click') { SEATS.forEach((b, i) => { if (inside(ev, b)) this.swap(i); }); for (const b of FORMS) if (inside(ev, b)) { this.shape(b.id); audio.play('ok'); } for (const b of FOES) if (inside(ev, b)) { this.foe = b.id; audio.play('ok'); } for (const b of TABS) if (inside(ev, b)) { this.rule = b.id; audio.play('ok'); } if (inside(ev, GO)) this.go(); return; }
    if (ev.type !== 'key' || ev.repeat) return;
    if (ev.action === 'left') this.focus = (this.focus + 5) % 6; if (ev.action === 'right') this.focus = (this.focus + 1) % 6;
    const turn = (L, id, d) => { const k = L.findIndex((b) => b.id === id); return L[(k + d + L.length) % L.length].id; };
    if (ev.action === 'up') this.shape(turn(FORMS, this.formation, 1)); if (ev.action === 'down') this.foe = turn(FOES, this.foe, 1);
    if (ev.action === 'cancel') this.rule = turn(TABS, this.rule, 1);
    if (ev.action === 'ok') { if (this.focus === 5) this.go(); else this.swap(this.focus); } else audio.play('move');
  },
  update() {},
  draw(q, p) {
    page(p); banner(p, 'Pick your five', 13, 3, 17);
    p.text('Tap a player to take another one', 14, 36, { c: C.dim, size: 8.4 }); p.text('Formation', 256, 36, { size: 8.4, bold: true, align: 'right' });
    for (const b of FORMS) tab(p, b, b.id, { on: this.formation === b.id });
    this.skills.forEach((s, i) => {
      const m = general(s, 0), b = SEATS[i], S = SKILLS[s], lit = this.focus === i;
      panel(p, b.x, b.y, b.w, b.h, { tone: WHITE, edge: lit ? UI.main : COAL, cut: 6, shadow: 2.4, line: lit ? 1.6 : 0.9 });
      mug(p, m, b.x + 6, b.y + 6, 34); posTag(p, m.pos, b.x + 45, b.y + 8, { w: 17, h: 9 }); p.text(m.short, b.x + 45, b.y + 21, { bold: true, size: 8.4, max: 40 }); p.text(m.p.nation ?? '', b.x + 45, b.y + 32, { size: 6.8, c: C.dim });
      p.text(S.name, b.x + 6, b.y + 45, { bold: true, size: 9, c: C.red, max: b.w - 10 }); p.wrap(S.text, 23).slice(0, 5).forEach((t, k) => p.text(t, b.x + 6, b.y + 57 + k * 8, { size: 6.7, c: C.text, max: b.w - 9 }));
    });
    const f = RIVALS[this.foe];
    heading(p, 'Against', 12, 160, 320); for (const b of FOES) tab(p, b, RIVALS[b.id].label, { on: this.foe === b.id });
    p.text(f.name, 214, 173, { bold: true, size: 10.4 }); for (let i = 0; i < f.hp; i++) heart(p.ctx, 300 + i * 11, 180, 4.6, UI.main);
    p.text(`${f.formation}. ${f.note}`, 12, 194, { size: 7.8, c: C.dim, max: 320 });
    f.skills.forEach((s, i) => { const m = general(s, 1), x = 12 + i * 66; mug(p, m, x, 206, 20, true); p.text(SKILLS[s].name, x + 23, 207, { size: 6.6, bold: true, c: C.blue, max: 41 }); p.text(m.pos, x + 23, 216, { size: 6.4, c: C.dim }); p.wrap(SKILLS[s].text, 22).slice(0, 4).forEach((t, k) => p.text(t, x, 229 + k * 7.4, { size: 6, c: C.dim, max: 62 })); });
    p.text('Rules', 346, 161, { size: 9.4, bold: true }); for (const b of TABS) tab(p, b, RULES.find((k) => k.id === b.id).label, { on: this.rule === b.id });
    p.wrap(RULES.find((k) => k.id === this.rule).text, 33).forEach((t, i) => p.text(t, 346, 197 + i * 9, { size: 7.8, c: C.dim, max: 124 })); p.rect(340.5, 160, 0.8, 96, LINE);
    button(p, GO, 'Kick off', { primary: true, focus: this.focus === 5, size: 12 });
    p.text('Demo', W - 12, 8, { size: 8, c: C.dim, align: 'right' });
  },
};
const g = { r, input, screen: setup };
window.__duel = { g, table, setup, decide };
audio.init({}); audio.setMusic('menu');
for (const w of [500, 700]) document.fonts?.load(`${w} 12px "Barlow Condensed"`);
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
    fx.begin(r); g.screen.draw(g, r, dt); fx.draw(r); fx.end(r); fx.drawOverlay(r);
  } catch (err) { console.error(err); r.clear('#300'); r.text(`Error: ${err.message}`, 10, 10, { c: '#fff' }); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
