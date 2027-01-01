// Card mode: its screens (pick your five, map, match, deck and shop, teaching, event, the end), which one is next (`route`), and the run on disk.
import { W } from '../renderer.js';
import { C, COAL, UI, WHITE } from '../theme.js';
import { page, banner, button, panel, popup, tab, heading, display, veil } from '../chrome.js';
import { posTag } from '../cards.js';
import { enter } from '../motion.js';
import { drawIcon } from '../icons.js';
import { loadCards, writeCards } from '../../save.js';
import { makeRng } from '../../rng.js';
import { cardName, extra, FORMATIONS, GENERALS, SKILLS, STAGES, SUIT_IDS, TYPES, YOU } from '../../data/cardmode.js';
import * as R from '../../engine/cardmode/run.js';
import { RULES } from '../../engine/cardmode/replay.js';
import { homeSide, awaySide, posOf } from '../../engine/cardmode/rivals.js';
import { general, faces, tapScreen } from './people.js';
import { table } from './table.js';
import { club } from './club.js';
import { learn } from './learn.js';
import { event } from './event.js';
import { cardMap } from './map.js';
import { drawCard, heart, mug, suitIcon } from './art.js';

// ---- the run: now = { run, match: { seed, log } | null } ----
let now = null;
const save = () => { if (now) writeCards({ run: R.pack(now.run), match: now.match, rules: RULES }); };
function load() { const d = loadCards(), run = R.unpack(d?.run); return run && !['over', 'won'].includes(run.phase) ? { run, match: d.rules === RULES ? d.match ?? null : null } : null; }
export const savedCards = () => load()?.run ?? null; // for the title screen, which can go straight on with it
export function resumeCards(g) { now = load(); if (now) route(g); else g.go('cards'); }
const seed = () => Math.floor(Math.random() * 1e9);
const EXIT = { id: 'exit', x: 434, y: 5, w: 38, h: 15, label: 'Exit', back: true };
const SCREEN = { card: 'cards_club', free: 'cards_club', skill: 'cards_learn', event: 'cards_event' };
// The run says where you are: what still waits for you first, then the match or the map.
function route(g) { const { run } = now, t = run.todo[0]; save(); g.go(t ? SCREEN[t.kind] : run.phase === 'match' ? 'cards_match' : 'cards_map'); }
const song = () => `map${now.run.stageIdx + 1}`;
const ways = (g) => ({ leave: () => route(g), exit: () => { save(); g.go('title'); }, save });

// ---- the match ----
export const cards_match = Object.assign(table, {
  song: () => now.run.map.byId[now.run.cur].kind,
  touch: () => [],
  enter(g) {
    const { run } = now, f = R.rival(run), first = !now.match, away = awaySide(run, f);
    now.match ??= { seed: seed(), log: [] };
    this.wait4 = run.wait4 ?? 'key'; this.onWait = (v) => { run.wait4 = v; save(); };
    this.begin({ ...homeSide(run), men: run.seats.map((s) => ({ ...general(s.skill, 0), skills: [s.skill, ...s.learned] })), deck: faces(R.deckOf(run), 0) },
      { ...away, men: f.skills.map((s, i) => ({ ...general(s, 1), skills: [s, ...f.learned[i]] })), deck: faces(away.deck, 1) }, now.match);
    this.onSave = save;
    this.onExit = () => { save(); g.go('title'); };
    this.onEnd = (won) => {
      now.match = null;
      if (won) R.win(run); else R.lost(run);
      if (run.phase === 'map') { route(g); return; }
      writeCards(null); g.go('cards_over', { won });
    };
    if (first && !run.told) { run.told = true; this.pop = { page: 0, t: 0 }; }
    save();
  },
});

// ---- on the way ----
export const cards_map = Object.assign(cardMap, { song, enter(g) { this.open(now.run, { go: () => route(g), shop: () => g.go('cards_club'), exit: ways(g).exit }); } });
export const cards_club = Object.assign(club, { touch: () => [['back', 'Back']], enter(g) { this.open(now.run, ways(g)); } });
export const cards_learn = Object.assign(learn, { song, touch: () => [], enter(g) { this.open(now.run, now.run.todo[0]?.from === 'shop' ? { ...ways(g), leave: () => g.go('cards_club') } : ways(g)); } }); // a skill bought in the shop leads back there
export const cards_event = Object.assign(event, { song, touch: () => [], enter(g) { this.open(now.run, ways(g)); } });

// ---- pick your five ----
const SEAT = (i) => ({ x: 12 + i * 92, y: 50, w: 88, h: 88 }), CARD = (i) => ({ x: 12 + i * 43, y: 162, w: 40, h: 53 });
const others = (skills, i) => GENERALS.filter((q) => q.pos === SKILLS[skills[i]].pos && !skills.includes(q.skill)).map((q) => q.skill);
export const cards = tapScreen({
  touch: () => [['back', 'Back']],
  formation: YOU.formation, skills: YOU.skills.slice(), man: 4, card: 0,
  enter(g, data) { this.t = 0; this.focus = null; this.saved = data?.fresh ? null : load(); }, // `fresh`: the title screen has asked already
  shape(f) { // keeps whoever fits, fills the rest
    const left = this.skills.slice(), want = posOf(f), out = want.map((pos) => { const i = left.findIndex((s) => SKILLS[s].pos === pos); return i >= 0 ? left.splice(i, 1)[0] : null; });
    out.forEach((s, i) => { if (!s) out[i] = GENERALS.find((q) => q.pos === want[i] && !out.includes(q.skill)).skill; });
    this.formation = f; this.skills = out; this.card = 0;
  },
  another() { const all = GENERALS.filter((q) => q.pos === SKILLS[this.skills[this.man]].pos).map((q) => q.skill), free = others(this.skills, this.man); let k = all.indexOf(this.skills[this.man]); do k = (k + 1) % all.length; while (!free.includes(all[k])); this.skills[this.man] = all[k]; this.card = 0; },
  spots(g) {
    if (this.saved) {
      const b = (id, y, label, act, o = {}) => ({ id, x: 170, y, w: 140, h: 23, label, act, ...o });
      return [
        b('on', 126, 'Continue', () => { now = this.saved; route(g); }, { main: true }),
        b('new', 154, 'New run', () => { this.saved = null; this.focus = null; }),
        b('exit', 182, 'Back', () => g.go('title'), { back: true }),
      ];
    }
    const L = Object.keys(FORMATIONS).map((f, i) => ({ id: f, form: f, x: 262 + i * 70, y: 27, w: 66, h: 17, act: () => this.shape(f) }));
    this.skills.forEach((s, i) => L.push({ id: `s${i}`, ...SEAT(i), act: () => { this.man = i; this.card = 0; } }));
    if (others(this.skills, this.man).length) L.push({ id: 'other', x: 262, y: 143, w: 94, h: 16, act: () => this.another() });
    for (let i = 0; i < 8; i++) L.push({ id: `c${i}`, ...CARD(i), act: () => { this.card = i; } });
    L.push({ id: 'go', x: 366, y: 236, w: 102, h: 26, main: true, act: () => { now = { run: R.newRun(this.skills, this.formation, seed()), match: null }; route(g); } });
    L.push({ ...EXIT, act: () => g.go('title') });
    return L;
  },
  draw(g, p) {
    const T = (s, x, y, o = {}) => p.text(s, x, y, { size: 7.8, ...o }), L = this.spots(g), lit = (id) => this.focus === id, box = (id) => L.find((s) => s.id === id);
    page(p); banner(p, 'Pick your five', 13, 3, 17); T('Their cards make your deck', 14, 32, { c: C.dim, size: 8.4 }); T('Formation', 256, 31, { size: 8.4, bold: true, align: 'right' });
    Object.keys(FORMATIONS).forEach((f, i) => tab(p, { x: 262 + i * 70, y: 27, w: 66, h: 17 }, f, { on: this.formation === f }));
    this.skills.forEach((s, i) => {
      const m = general(s, 0), b = SEAT(i), on = this.man === i;
      panel(p, b.x, b.y, b.w, b.h, { tone: on ? UI.lit : WHITE, edge: on || lit(`s${i}`) ? UI.main : COAL, cut: 6, shadow: 2.4, line: on || lit(`s${i}`) ? 1.6 : 0.9 });
      mug(p, m, b.x + 6, b.y + 5, 31); posTag(p, m.pos, b.x + 42, b.y + 7, { w: 17, h: 9 }); T(m.short, b.x + 42, b.y + 19, { bold: true, size: 8.4, max: 42 }); T(m.p.nation ?? '', b.x + 42, b.y + 29.5, { size: 6.8, c: C.dim });
      T(SKILLS[s].name, b.x + 6, b.y + 40, { bold: true, size: 9, c: C.red, max: 76 }); p.wrap(SKILLS[s].text, 23).slice(0, 4).forEach((t, k) => T(t, b.x + 6, b.y + 52 + k * 8, { size: 6.7, c: C.text, max: b.w - 9 }));
    });
    const s = this.skills[this.man], m = general(s, 0), own = R.packOf(s), c = own[this.card];
    heading(p, `${m.short} brings eight cards`, 12, 146, 240); if (box('other')) button(p, box('other'), `Another ${m.pos}`, { focus: lit('other'), size: 8 });
    own.forEach((k, i) => drawCard(p, k.sig ? { ...k, man: m } : k, CARD(i), { on: this.card === i, lit: lit(`c${i}`), name: `brings ${i}` }));
    T(cardName(c), 12, 222, { bold: true, size: 9.4 }); T(extra(c, m.short) || TYPES[c.type].text, 12, 234, { c: C.text, max: 344, size: 8 });
    T(`Three stages: ${STAGES.map((q) => q.name).join(', ')}. ${SKILLS[s].name} stays with him, he can learn two more skills.`, 12, 252, { c: C.dim, max: 344, size: 7.6 });
    // the whole deck
    const all = this.skills.flatMap(R.packOf), n = (f) => all.filter(f).length;
    panel(p, 366, 146, 102, 84, { tone: WHITE, edge: COAL, cut: 6, shadow: 2 }); T('Deck of 40', 373, 149, { bold: true, size: 8.6 });
    Object.keys(TYPES).forEach((t, i) => { const X = 373 + (i % 2) * 47, Y = 160 + Math.floor(i / 2) * 8.8; T(TYPES[t].name, X, Y, { size: 7, c: C.dim }); T(n((k) => k.type === t), X + 42, Y, { size: 7.4, bold: true, align: 'right' }); });
    SUIT_IDS.forEach((k, i) => { suitIcon(p, k, 372 + i * 23.5, 214, 11); T(n((q) => q.suit === k), 384 + i * 23.5, 215, { bold: true, size: 7.4 }); });
    button(p, { x: 366, y: 236, w: 102, h: 26 }, 'Start the run', { primary: true, focus: lit('go'), size: 11 });
    button(p, EXIT, 'Exit', { focus: lit('exit'), size: 7.8, name: 'exit' });
    if (!this.saved) return;
    veil(p, 1);
    popup(p, 140, 66, 200, 150, enter(this.t, 0.2), () => {
      const r = this.saved.run; p.text('You have a run in progress', 240, 78, { bold: true, size: 12, align: 'center', max: 184 }); T(`${STAGES[r.stageIdx].name}, stage ${r.stageIdx + 1} of ${STAGES.length}, ${r.won} won`, 240, 98, { align: 'center', c: C.dim, max: 184 });
      if (this.saved.match) T('The match goes on where you left it.', 240, 109, { align: 'center', c: C.dim, max: 184 });
      L.forEach((b, i) => button(p, b, b.label, { primary: b.main, focus: lit(b.id) || (!this.focus && !i), size: 10 }));
    });
  },
});

// ---- the end ----
export const cards_over = tapScreen({
  touch: () => [['back', 'Back']],
  enter(g, d) { this.t = 0; this.won = d.won; this.run = now.run; this.focus = null; },
  spots(g) {
    const b = (id, x, label, act, o = {}) => ({ id, x, y: 226, w: 100, h: 24, label, act, ...o });
    return [b('new', 134, 'New run', () => g.go('cards'), { main: true }), b('exit', 246, 'To the title', () => g.go('title'), { back: true })];
  },
  draw(g, p) {
    const col = this.won ? UI.main : '#416f9f', L = this.spots(g), F = L.find((s) => s.id === this.focus) ?? L[0];
    page(p, col); display(p, this.won ? 'All three cups' : 'Run over', 240, 14, 32, { align: 'center', fill: col });
    p.text(this.won ? 'The deck that did it' : `${R.rival(this.run).name} stopped you in the ${STAGES[this.run.stageIdx].name}, after ${this.run.won} wins. The deck so far:`, 240, 56, { align: 'center', c: C.dim, size: 9 });
    this.run.seats.forEach((s, i) => { const m = general(s.skill, 0), y = 72 + i * 29; mug(p, m, 60, y, 25); [s.skill, ...s.learned].forEach((k, n) => drawIcon(p, SKILLS[k].icon, 89 + n * 13, y + 7, 12)); s.cards.forEach((c, j) => drawCard(p, c.sig ? { ...c, man: m } : c, { x: 130 + j * 32, y, w: 20, h: 26 }, {})); });
    for (const s of L) button(p, s, s.label, { primary: s.main, focus: F === s, size: 10 });
    p.text('Card mode', W - 12, 8, { size: 8, c: C.dim, align: 'right' });
  },
});
