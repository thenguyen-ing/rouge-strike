// Card mode: its screens (the choice of your Ace, map, match, deck and shop, teaching, event, the end), which one is next (`route`), and the run on disk.
import { loadCards, writeCards } from '../../save.js';
import { STAGES, SKILLS } from '../../data/cardmode.js';
import * as R from '../../engine/cardmode/run.js';
import { RULES } from '../../engine/cardmode/replay.js';
import { homeSide, awaySide } from '../../engine/cardmode/rivals.js';
import { general, faced, tapScreen } from './people.js';
import { table } from './table.js';
import { club } from './club.js';
import { learn } from './learn.js';
import { event } from './event.js';
import { cardMap } from './map.js';
import { draft } from './draft.js';
import { drawCard, heart, mug } from './art.js';
import { sorted } from './deck.js';
import { drawIcon } from '../icons.js';
import { loadPictures } from './pictures.js';
import { room, keys } from './frame.js';
import { framed, GOLD, shade } from './pages.js';
import { N, TONE, txt, hexa } from './ink.js';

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

// the painted pictures come when the mode is opened; the screen is drawn again when they are there
const pictures = (g) => loadPictures(() => { g.r.fresh = true; });

// ---- the match ----
export const cards_match = Object.assign(table, {
  song: () => now.run.map.byId[now.run.cur].kind,
  touch: () => [],
  enter(g) {
    pictures(g); const { run } = now, f = R.rival(run), first = !now.match;
    now.match ??= { seed: seed(), log: [] };
    this.wait4 = run.wait4 ?? 'key'; this.onWait = (v) => { run.wait4 = v; save(); };
    this.begin(faced(homeSide(run), 0), faced(awaySide(run, f), 1), now.match);
    this.onSave = save;
    this.onExit = () => { save(); g.go('title'); };
    this.onEnd = (won) => {
      now.match = null;
      if (won) R.win(run, this.M.cursed.map((c) => c.type)); else R.lost(run);
      if (run.phase === 'map') { route(g); return; }
      writeCards({ last: run.bosses }); g.go('cards_over', { won }); // the next run meets others
    };
    this.learner = first && !run.won; if (first && !run.told) { run.told = true; this.pop = { page: 0, t: 0 }; }
    save();
  },
});

// ---- on the way ----
export const cards_map = Object.assign(cardMap, { song, touch: () => [], enter(g) { pictures(g); this.open(now.run, { go: () => route(g), shop: () => g.go('cards_club'), exit: ways(g).exit }); if (now.run.shown !== now.run.stageIdx) { now.run.shown = now.run.stageIdx; this.showBoss(); save(); } } });
export const cards_club = Object.assign(club, { touch: () => [], enter(g) { pictures(g); this.open(now.run, ways(g)); } });
export const cards_learn = Object.assign(learn, { song, touch: () => [], enter(g) { pictures(g); this.open(now.run, ways(g)); } });
export const cards_event = Object.assign(event, { song, touch: () => [], enter(g) { pictures(g); this.open(now.run, ways(g)); } });

// ---- a new run: the draft (draft.js). A run on disk is asked about first. ----
export const cards = Object.assign(draft, {
  enter(g, data) { // `fresh`: the title screen has asked already
    pictures(g);
    this.open({ saved: data?.fresh ? null : load(), exit: () => g.go('title'), resume: () => { now = this.saved; route(g); }, begin: (d) => { const old = loadCards(); now = { run: R.newRun(d.ace, d.formation, seed(), old?.run?.bosses ?? old?.last ?? []), match: null }; route(g); } }, seed);
  },
});

// ---- the end ----
export const cards_over = tapScreen({
  touch: () => [],
  enter(g, d) { pictures(g); this.t = 0; this.won = d.won; this.run = now.run; this.focus = null; },
  spots(g) {
    const b = (id, y, label, act, o = {}) => ({ id, x: 14, y, w: 142, h: 38, label, act, ...o });
    return [b('new', 186, 'New run', () => g.go('cards'), { main: true, hot: true }), b('exit', 228, 'To the title', () => g.go('title'), { back: true, tone: 'navy' })];
  },
  draw(g, r) {
    const { ctx } = r, { run, won } = this, ace = general(run.ace, 0), f = won ? null : R.rival(run); room(r); shade(ctx, 0.55); framed(r, won ? ace : general(f.seats[f.captain].skills[0], 1), 'joy', 22, 20, 126, 156, won ? GOLD : TONE.defence);
    txt(ctx, won ? 'ALL THREE CUPS' : 'RUN OVER', 168, 52, won ? 34 : 40, { italic: 1, line: 7, c: won ? N.gold : '#a9c9ff', max: 300 }); txt(ctx, won ? 'The Ace and the deck that did it' : `${f.name} stopped you in the ${STAGES[run.stageIdx].name}, after ${run.won} wins`, 170, 70, 13, { line: 3, max: 300 });
    mug(r, ace, 168, 79, 30); txt(ctx, ace.short, 206, 91, 15, { italic: 1, line: 3, max: 110 }); for (let i = 0; i < run.hp; i++) heart(ctx, 212 + i * 14, 102, 5.2, '#ff4354', '#ffffff'); run.skills.forEach((s, i) => { const X = 334 + i * 27; hexa(ctx, X, 94, 12); ctx.fillStyle = '#9a4bea'; ctx.fill(); drawIcon(r, SKILLS[s].icon, X - 8, 86, 16); });
    sorted(run.deck, 'type').forEach((c, j) => drawCard(r, c.sig ? { ...c, man: ace } : c, { x: 168 + (j % 7) * 43.5, y: 115 + Math.floor(j / 7) * 51, w: 35, h: 49 }, {}));
    keys(r, this.spots(g), this.focus, this.t);
  },
});
