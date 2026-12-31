// DEMO, "generals" version: the page docs/concept/duel-run-demo.html. Pick five, three matches, a better deck after each.
import { W } from '../../../src/ui/renderer.js';
import { fx } from '../../../src/ui/fx.js';
import { C, COAL, UI, WHITE } from '../../../src/ui/theme.js';
import { page, banner, button, panel, tab, heading, display } from '../../../src/ui/chrome.js';
import { posTag } from '../../../src/ui/cards.js';
import { coarse, canFull, goFull } from '../../../src/ui/device.js';
import { audio } from '../../../src/audio.js';
import { g, general, faces, start, tapScreen } from './boot.js';
import { table } from './screen.js';
import { club } from './club.js';
import { decide } from './ai.js';
import { drawCard, heart, mug, suitIcon } from './art.js';
import { cardName, extra, FORMATIONS, GENERALS, RUN_RIVALS, SKILLS, SUIT_IDS, TYPES, YOU } from './cards.js';
import * as R from './run.js';

const go = (s) => { fx.fade(0.3); g.screen = s; };
const posOf = (f) => ['GK', ...FORMATIONS[f].flatMap((n, i) => Array(n).fill(['DF', 'MF', 'FW'][i]))];
const others = (skills, i) => GENERALS.filter((q) => q.pos === SKILLS[skills[i]].pos && !skills.includes(q.skill)).map((q) => q.skill);

function match(run) {
  const f = RUN_RIVALS[R.PATH[run.stage]];
  table.leave = () => {
    if (table.win === 0) { R.win(run); audio.setMusic('menu'); if (run.stage < R.PATH.length) { club.open(run, () => match(run)); go(club); return; } }
    over.run = run; over.won = table.win === 0; over.focus = null; go(over);
  };
  table.overLabel = 'Go on'; table.pages = 3;
  table.start({ name: 'You', hp: run.hp, formation: run.formation, men: run.seats.map((s) => general(s.skill, 0)), deck: faces(R.deckOf(run), 0) }, { ...f, men: f.skills.map((s) => general(s, 1)), deck: faces(R.rivalDeck(R.PATH[run.stage]), 1) });
  go(table);
}

const SEAT = (i) => ({ x: 12 + i * 92, y: 50, w: 88, h: 88 }), CARD = (i) => ({ x: 12 + i * 43, y: 162, w: 40, h: 53 });
export const pick = tapScreen({
  formation: YOU.formation, skills: YOU.skills.slice(), man: 4, card: 0, focus: 'go',
  shape(f) { // keeps whoever fits, fills the rest
    const left = this.skills.slice(), want = posOf(f), out = want.map((pos) => { const i = left.findIndex((s) => SKILLS[s].pos === pos); return i >= 0 ? left.splice(i, 1)[0] : null; });
    out.forEach((s, i) => { if (!s) out[i] = GENERALS.find((q) => q.pos === want[i] && !out.includes(q.skill)).skill; });
    this.formation = f; this.skills = out; this.card = 0;
  },
  spots() {
    const L = Object.keys(FORMATIONS).map((f, i) => ({ id: f, form: f, x: 262 + i * 70, y: 27, w: 66, h: 17, act: () => this.shape(f) }));
    this.skills.forEach((s, i) => L.push({ id: `s${i}`, ...SEAT(i), act: () => { this.man = i; this.card = 0; } }));
    L.push({ id: 'other', x: 262, y: 143, w: 94, h: 16, act: () => { const pos = SKILLS[this.skills[this.man]].pos, all = GENERALS.filter((q) => q.pos === pos).map((q) => q.skill), free = others(this.skills, this.man); let k = all.indexOf(this.skills[this.man]); do k = (k + 1) % all.length; while (!free.includes(all[k])); this.skills[this.man] = all[k]; this.card = 0; } });
    for (let i = 0; i < 8; i++) L.push({ id: `c${i}`, ...CARD(i), act: () => { this.card = i; } });
    L.push({ id: 'go', x: 366, y: 236, w: 102, h: 26, main: true, act: () => { if (coarse() && canFull()) goFull(); const run = R.newRun(this.skills, this.formation, Math.floor(performance.now() * 991) % 1e9); match(run); if (!this.told) { this.told = true; table.pop = { page: 0, t: 0 }; } } });
    return L;
  },
  draw(q, p) {
    const T = (s, x, y, o = {}) => p.text(s, x, y, { size: 7.8, ...o }), L = this.spots(), lit = (id) => this.focus === id, box = (id) => L.find((s) => s.id === id);
    page(p); banner(p, 'Pick your five', 13, 3, 17); T('Their cards make your deck', 14, 32, { c: C.dim, size: 8.4 }); T('Formation', 256, 31, { size: 8.4, bold: true, align: 'right' });
    for (const s of L.filter((k) => k.form)) tab(p, s, s.form, { on: this.formation === s.form });
    this.skills.forEach((s, i) => {
      const m = general(s, 0), b = SEAT(i), on = this.man === i;
      panel(p, b.x, b.y, b.w, b.h, { tone: on ? UI.lit : WHITE, edge: on || lit(`s${i}`) ? UI.main : COAL, cut: 6, shadow: 2.4, line: on || lit(`s${i}`) ? 1.6 : 0.9 });
      mug(p, m, b.x + 6, b.y + 5, 31); posTag(p, m.pos, b.x + 42, b.y + 7, { w: 17, h: 9 }); T(m.short, b.x + 42, b.y + 19, { bold: true, size: 8.4, max: 42 }); T(m.p.nation ?? '', b.x + 42, b.y + 29.5, { size: 6.8, c: C.dim });
      T(SKILLS[s].name, b.x + 6, b.y + 40, { bold: true, size: 9, c: C.red, max: 76 }); p.wrap(SKILLS[s].text, 23).slice(0, 4).forEach((t, k) => T(t, b.x + 6, b.y + 52 + k * 8, { size: 6.7, c: C.text, max: b.w - 9 }));
    });
    const s = this.skills[this.man], m = general(s, 0), own = R.packOf(s), c = own[this.card];
    heading(p, `${m.short} brings eight cards`, 12, 146, 240); if (others(this.skills, this.man).length) button(p, box('other'), `Another ${m.pos}`, { focus: lit('other'), size: 8 });
    own.forEach((k, i) => drawCard(p, k.sig ? { ...k, man: m } : k, CARD(i), { on: this.card === i, lit: lit(`c${i}`), name: `brings ${i}` }));
    T(cardName(c), 12, 222, { bold: true, size: 9.4 }); T(extra(c, m.short) || TYPES[c.type].text, 12, 234, { c: C.text, max: 344, size: 8 });
    // the path
    let x = 12; R.PATH.forEach((id) => { const f = RUN_RIVALS[id]; T(f.name, x, 252, { bold: true, size: 8 }); x += p.ctx.measureText(f.name).width + 8; for (let i = 0; i < f.hp; i++) heart(p.ctx, x + i * 8.6, 257, 3.5, UI.main); x += f.hp * 8.6 + 12; });
    // the whole deck
    const all = this.skills.flatMap(R.packOf), n = (f) => all.filter(f).length;
    panel(p, 366, 146, 102, 84, { tone: WHITE, edge: COAL, cut: 6, shadow: 2 }); T('Deck of 40', 373, 149, { bold: true, size: 8.6 });
    Object.keys(TYPES).forEach((t, i) => { const X = 373 + (i % 2) * 47, Y = 161 + Math.floor(i / 2) * 10; T(TYPES[t].name, X, Y, { size: 7, c: C.dim }); T(n((k) => k.type === t), X + 42, Y, { size: 7.4, bold: true, align: 'right' }); });
    SUIT_IDS.forEach((k, i) => { suitIcon(p, k, 372 + i * 23.5, 214, 11); T(n((q2) => q2.suit === k), 384 + i * 23.5, 215, { bold: true, size: 7.4 }); });
    button(p, box('go'), 'Start the run', { primary: true, focus: lit('go'), size: 11 }); T('Demo', W - 12, 8, { size: 8, c: C.dim, align: 'right' });
  },
});

const over = tapScreen({
  spots() {
    const L = []; if (!this.won) L.push({ id: 'again', x: 126, y: 226, w: 108, h: 24, main: true, label: 'Play it again', act: () => match(this.run) });
    L.push({ id: 'new', x: this.won ? 186 : 246, y: 226, w: 108, h: 24, main: this.won, label: 'New run', act: () => { audio.setMusic('menu'); go(pick); } }); return L;
  },
  draw(q, p) {
    const f = RUN_RIVALS[R.PATH[Math.min(this.run.stage, 2)]], col = this.won ? UI.main : '#416f9f';
    page(p, col); display(p, this.won ? 'All three beaten' : 'Run over', 240, 14, 32, { align: 'center', fill: col });
    p.text(this.won ? 'The deck that did it' : `${f.name} stopped you. The deck so far:`, 240, 56, { align: 'center', c: C.dim, size: 9 });
    this.run.seats.forEach((s, i) => { const m = general(s.skill, 0), y = 72 + i * 29; mug(p, m, 96, y, 25); s.cards.forEach((c, j) => drawCard(p, c.sig ? { ...c, man: m } : c, { x: 130 + j * 32, y, w: 20, h: 26 }, {})); });
    const F = this.spots().find((s) => s.id === this.focus) ?? this.spots()[0];
    for (const s of this.spots()) button(p, s, s.label, { primary: s.main, focus: F.id === s.id, size: 10 });
  },
});

window.__duel = { g, table, setup: pick, club, pick, over, match, decide, R };
start(pick);
