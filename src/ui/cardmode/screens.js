// Card mode: its screens (the draft of your five, map, match, deck and shop, teaching, event, the end), which one is next (`route`), and the run on disk.
import { W } from '../renderer.js';
import { C, UI } from '../theme.js';
import { page, button, display } from '../chrome.js';
import { drawIcon } from '../icons.js';
import { loadCards, writeCards } from '../../save.js';
import { SKILLS, STAGES } from '../../data/cardmode.js';
import * as R from '../../engine/cardmode/run.js';
import { RULES } from '../../engine/cardmode/replay.js';
import { homeSide, awaySide } from '../../engine/cardmode/rivals.js';
import { general, faces, tapScreen } from './people.js';
import { table } from './table.js';
import { club } from './club.js';
import { learn } from './learn.js';
import { event } from './event.js';
import { cardMap } from './map.js';
import { draft } from './draft.js';
import { drawCard, mug } from './art.js';

// ---- the run: now = { run, match: { seed, log } | null } ----
let now = null;
const save = () => { if (now) writeCards({ run: R.pack(now.run), match: now.match, rules: RULES }); };
function load() { const d = loadCards(), run = R.unpack(d?.run); return run && !['over', 'won'].includes(run.phase) ? { run, match: d.rules === RULES ? d.match ?? null : null } : null; }
export const savedCards = () => load()?.run ?? null; // for the title screen, which can go straight on with it
export function resumeCards(g) { now = load(); if (now) route(g); else g.go('cards'); }
const seed = () => Math.floor(Math.random() * 1e9);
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
    const home = homeSide(run);
    this.begin({ ...home, men: run.seats.map((s) => ({ ...general(s.skill, 0), skills: [s.skill, ...s.learned] })), deck: faces(home.deck, 0) },
      { ...away, men: f.skills.map((s, i) => ({ ...general(s, 1), skills: [s, ...f.learned[i]] })), deck: faces(away.deck, 1) }, now.match);
    this.onSave = save;
    this.onExit = () => { save(); g.go('title'); };
    this.onEnd = (won) => {
      now.match = null;
      if (won) R.win(run, this.M.cursed.map((c) => c.type)); else R.lost(run);
      if (run.phase === 'map') { route(g); return; }
      writeCards({ last: run.bosses }); g.go('cards_over', { won }); // the next run meets others
    };
    if (first && !run.told) { run.told = true; this.pop = { page: 0, t: 0 }; }
    save();
  },
});

// ---- on the way ----
export const cards_map = Object.assign(cardMap, { song, enter(g) { this.open(now.run, { go: () => route(g), shop: () => g.go('cards_club'), exit: ways(g).exit }); if (now.run.shown !== now.run.stageIdx) { now.run.shown = now.run.stageIdx; this.showBoss(); save(); } } });
export const cards_club = Object.assign(club, { touch: () => [['back', 'Back']], enter(g) { this.open(now.run, ways(g)); } });
export const cards_learn = Object.assign(learn, { song, touch: () => [], enter(g) { this.open(now.run, now.run.todo[0]?.from === 'shop' ? { ...ways(g), leave: () => g.go('cards_club') } : ways(g)); } }); // a skill bought in the shop leads back there
export const cards_event = Object.assign(event, { song, touch: () => [], enter(g) { this.open(now.run, ways(g)); } });

// ---- a new run: the draft (draft.js). A run on disk is asked about first. ----
export const cards = Object.assign(draft, {
  enter(g, data) { // `fresh`: the title screen has asked already
    this.open({ saved: data?.fresh ? null : load(), exit: () => g.go('title'), resume: () => { now = this.saved; route(g); }, begin: (d) => { const old = loadCards(); now = { run: R.newRun(d.picks, d.formation, seed(), old?.run?.bosses ?? old?.last ?? []), match: null }; route(g); } }, seed);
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
