// Settings, the pause menu (an overlay over the running screen) and the collection.
import { List, scrollbar } from './widgets.js';
import { C, header, hints, button, drawCard, portrait, wrapped } from './common.js';
import { UI, WHITE, SLAB, LINE, FAINT, POS_COLOR, title as sent } from './theme.js';
import { plate, panel, tab, gauge, heading, chip, veil, popup, display } from './chrome.js';
import { enter as opened } from './motion.js';
import { GRAPHICS } from './quality.js';
import { drawFlag } from './flags.js';
import { NATION_LIST, NATIONS } from '../data/nations.js';
import { Scroll } from './scroll.js';
import { playerCard, skillCard, itemCard, posTag, stars, veiled } from './cards.js';
import { kindBadge } from './kind_icons.js';
import { SKILL_KINDS, kindOf, kindName } from '../data/skill_kinds.js';
import { ACTIONS, keyOf, bind, canBind, resetBinds, changedBinds, isDefault } from './keys.js';
import { isTouch } from './device.js';
import { iconTile, KIND_STYLE } from './icons.js';
import { riskOf, ownerOf } from './tips.js';
import { audio } from '../audio.js';
import { writeSave } from '../save.js';
import { UNLOCKS } from '../data/meta.js';
import { RARITY_NAME } from '../data/players.js';
import { TAGS } from '../data/tags.js';
import { COLLECTION, groupsOf, isFound, isNew, markSeen, newCount, foundCount } from '../engine/collection.js';
import { paintingLeft, stamp } from './manga.js';
import { kitId } from './parts.js';
import { homeKit, keeperKit } from './kits.js';

const ALL = COLLECTION.flatMap((c) => c.items);

const inBox = (e, b) => e.x >= b.x && e.x < b.x + b.w && e.y >= b.y && e.y < b.y + b.h;

// ---- settings ----------------------------------------------------------------------------------

export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const pct = (v) => `${Math.round(v * 100)}%`;
const SLIDERS = [
  { id: 'speed', name: 'Match speed', note: 'Running and animations. Odds and turns stay the same.', steps: SPEEDS, show: (v) => `x${v}` },
  { id: 'volume', name: 'Volume' }, { id: 'music', name: 'Music' }, { id: 'sfx', name: 'Effects' },
].map((s) => ({ steps: Array.from({ length: 11 }, (_, i) => i / 10), show: pct, ...s }));

export const settings = {
  still: true,
  enter(g, data) {
    this.back = data?.back ?? null; // called instead of going to the title (pause menu)
    this.foc = 0;
    this.waiting = null;
    this.msg = '';
    this.nodes = [
      ...SLIDERS.map((s, i) => ({ s, x: 12, y: 46 + i * 36, w: 214, h: 32.5 })),
      { mute: true, x: 12, y: 191, w: 104, h: 20 }, { gfx: true, x: 122, y: 191, w: 104, h: 20 },
      ...ACTIONS.map((a, i) => ({ a, x: 250, y: 46 + i * 13.6, w: 218, h: 12.8 })),
      { reset: true, x: 250, y: 238, w: 104, h: 18 },
      { leave: true, x: 364, y: 238, w: 104, h: 18 },
    ];
  },
  close(g) {
    audio.play('cancel');
    g.input.capture = null;
    if (this.back) this.back(); else g.go('title');
  },
  store(g) { writeSave(g.save); audio.setLevels(g.save); },
  // index of the step closest to the saved value
  at: (g, s) => s.steps.reduce((b, v, i) => (Math.abs(v - g.save[s.id]) < Math.abs(s.steps[b] - g.save[s.id]) ? i : b), 0),
  set(g, s, i) {
    const k = Math.max(0, Math.min(s.steps.length - 1, i));
    g.save[s.id] = s.steps[k];
    if (s.id !== 'speed' && audio.muted) g.toggleMute();
    this.store(g);
    audio.play('move');
  },
  listen(g, a) {
    this.waiting = a.id;
    this.msg = '';
    audio.play('ok');
    g.input.capture = (id) => {
      if (id !== 'Escape' && !canBind(id)) { this.msg = 'That key cannot be used. Press another one.'; audio.play('error'); return; }
      g.input.capture = null;
      this.waiting = null;
      if (id === 'Escape') { audio.play('cancel'); return; }
      const other = ACTIONS.find((o) => o.id !== a.id && keyOf(o.id) === id);
      bind(a.id, id);
      this.msg = other ? `${other.name.split(',')[0]} now uses ${keyOf(other.id)}.` : '';
      g.save.keys = changedBinds();
      this.store(g);
      audio.play('coin');
    };
  },
  activate(g, n) {
    if (n.a) return this.listen(g, n.a);
    if (n.mute) { g.toggleMute(); return audio.play('ok'); }
    if (n.gfx) { g.graphics(GRAPHICS[(GRAPHICS.indexOf(g.save.graphics ?? 'auto') + 1) % GRAPHICS.length]); return audio.play('ok'); }
    if (n.reset) { resetBinds(); g.save.keys = {}; this.msg = 'Default keys are back.'; this.store(g); return audio.play('ok'); }
    if (n.leave) return this.close(g);
    return null;
  },
  touch: () => [['back', 'Back']],
  event(g, ev) {
    if (this.waiting) { // a click gives up on choosing a key
      if (ev.type === 'click') { this.waiting = null; g.input.capture = null; }
      return;
    }
    const n = this.nodes[this.foc], N = this.nodes.length, right = SLIDERS.length + 2;
    const move = (i) => { this.foc = (i + N) % N; audio.play('move'); };
    if (ev.type === 'key') {
      if (ev.action === 'cancel') this.close(g);
      else if (ev.action === 'up') move(n.leave ? this.foc - 2 : this.foc - 1);
      else if (ev.action === 'down') move(n.reset ? 0 : this.foc + 1);
      else if (ev.action === 'ok') this.activate(g, n);
      else if (n.s) this.set(g, n.s, this.at(g, n.s) + (ev.action === 'left' ? -1 : 1));
      else if (n.leave && ev.action === 'left') move(this.foc - 1);
      else if (n.reset && ev.action === 'right') move(this.foc + 1);
      else if (ev.action === 'left' && n.gfx) move(right - 2);
      else if (ev.action === 'left') move(Math.min(right - 1, Math.floor((n.y - 46) / 36)));
      else if (ev.action === 'right' && n.mute) move(right - 1);
      else if (ev.action === 'right' && n.gfx) move(right + 10);
    } else if (ev.type === 'drag') { // pull a slider
      const s = this.nodes.find((k) => k.s && inBox({ x: ev.x0, y: ev.y0 }, k));
      if (!s) return;
      const to = Math.max(0, Math.min(s.s.steps.length - 1, Math.floor(((ev.x - s.x - 8) / (s.w - 16)) * s.s.steps.length)));
      this.foc = this.nodes.indexOf(s);
      if (to !== this.at(g, s.s)) this.set(g, s.s, to);
    } else if (ev.type === 'move' || ev.type === 'click') {
      const i = this.nodes.findIndex((k) => inBox(ev, k));
      if (i < 0) return;
      if (i !== this.foc) move(i);
      if (ev.type !== 'click') return;
      const { s, x, w } = this.nodes[i];
      if (s) this.set(g, s, Math.floor(((ev.x - x - 8) / (w - 16)) * s.steps.length)); else this.activate(g, this.nodes[i]);
    }
  },
  draw(g, r) {
    header(r, 'Settings', 'Saved in this browser');
    r.text(isTouch() ? 'Keys, for a keyboard' : 'Keys', 250, 33, { c: C.dim, size: 7.5 });
    this.nodes.forEach((n, i) => {
      const on = i === this.foc;
      if (n.s) {
        const { s, x, y, w, h } = n, k = this.at(g, s), sw = (w - 16) / s.steps.length, off = audio.muted && s.id !== 'speed';
        plate(r, { x, y, w, h }, { lit: on, press: false, lift: 0.8 }, () => {
          r.text(s.name, x + 8, y + 4, { size: 10.5, bold: true });
          r.text(off ? 'Muted' : s.show(g.save[s.id]), x + w - 8, y + 1.5, { c: off ? FAINT : C.gold, size: 13, bold: true, align: 'right' });
          s.steps.forEach((_, j) => gauge(r, x + 8 + j * sw, y + 22, sw - 2.4, 4.6, (s.id === 'speed' ? j === k : j <= k && k > 0) && !off ? 1 : 0));
        });
      } else if (n.mute) button(r, n, audio.muted ? 'Sound is off' : 'Sound is on', { focus: on });
      else if (n.gfx) button(r, n, `Graphics: ${g.save.graphics ?? 'auto'}`, { focus: on });
      else if (n.a) {
        const wait = this.waiting === n.a.id;
        const key = wait ? 'Press a key' : keyOf(n.a.id);
        panel(r, n.x, n.y, n.w, n.h - 0.6, { tone: wait ? UI.gold : on ? UI.sel : UI.panel, edge: on || wait ? C.gold : LINE, cut: 2.4, shadow: 0.8, line: 0.6 });
        r.text(n.a.name, n.x + 9, n.y + 1.3, { c: wait ? UI.goldInk : C.text, bold: on, size: 8.5 });
        if (wait) r.text(key, n.x + n.w - 8, n.y + 1.3, { c: UI.goldInk, bold: true, size: 8.5, align: 'right' });
        else chip(r, key, n.x + n.w - 5, n.y + 1.2, { color: '#0a1022', c: C.gold, h: 9.6, size: 7.6, align: 'right', w: Math.max(16, key.length * 4.4 + 8) });
      } else button(r, n, n.reset ? 'Default keys' : 'Done', { focus: on, primary: !!n.leave, disabled: !!n.reset && isDefault() });
    });
    wrapped(r, this.msg || SLIDERS[0].note, 12, 218, 54, this.msg ? C.gold : C.dim);
    hints(r, this.waiting ? 'Press the new key    Esc: keep the old one' : 'Left / Right: change    {ok}: choose a key    {back}: back    Arrows, Enter, Space and Esc always work');
  },
};

// ---- pause ---------------------------------------------------------------------------------------

export const pause = {
  enter(g) {
    this.tut = !!g.run?.tutorial;
    const quit = this.tut ? 'Leave the tutorial' : 'Save and quit';
    const auto = g.screenName === 'match' && g.m && !this.tut ? [{ id: 'auto', text: `Auto Mode: ${g.m.auto ? 'on' : 'off'}` }] : [];
    const items = [{ id: 'on', text: 'Play on' }, ...auto, { id: 'settings', text: 'Settings' }, { id: 'quit', text: quit }], rowH = auto.length ? 18.5 : 21;
    this.t0 = performance.now();
    this.list = new List({ x: 150, y: auto.length ? 104 : 110, w: 180, rows: items.length, rowH, size: 12, items });
    audio.play('ok');
  },
  touch: () => [['back', 'Back']],
  event(g, ev) {
    if (ev.type === 'char' && ev.key === 'p') { g.overlay = null; audio.play('cancel'); return; }
    const res = this.list.handle(ev);
    const id = this.list.items[res?.ok]?.id;
    if (res?.cancel || id === 'on') { g.overlay = null; return; }
    if (id === 'auto') { g.overlay = null; g.screen.toggleAuto(g); g.autosave(); }
    else if (id === 'settings') { audio.play('ok'); settings.enter(g, { back: () => { g.overlay = pause; } }); g.overlay = settings; }
    else if (id === 'quit') { audio.play('ok'); g.autosave(); g.overlay = null; g.go('title'); }
  },
  draw(g, r) {
    const k = opened((performance.now() - this.t0) / 1000);
    veil(r, k);
    popup(r, 136, 62, 208, 144, k, () => {
      display(r, 'Paused', 152, 72, 23, { fill: ['#ffffff', '#c9d8ff'] });
      this.list.draw(r);
      r.text(this.tut ? 'The tutorial starts again from the first lesson.' : 'Your run is saved after every step.', 240, 191, { c: C.dim, size: 7.5, align: 'center' });
    });
  },
};

// ---- collection ----------------------------------------------------------------------------------

// Left: a rail with the groups of this page. Middle: their cards, the strongest first, in a window that scrolls. Right: the chosen one.
// The big pages (players, skills) show one group at a time, the rail chooses which; players can also be looked at country by country,
// and then the rail starts with the whole squad. Small pages show everything, the rail jumps.
const VIEW = { x: 54, y: 46, w: 268, h: 210 }, INFO = { x: 330, y: 30, w: 142, h: 226 };
const SIZE = { player: { w: 50, h: 62 }, other: { w: 50, h: 54 } }, COLS = 5, GAP = 4, HEAD = 17;
const ONE_AT_A_TIME = ['player', 'skill'], AHEAD = 140; // so far below the window the next cards are painted while there is time
const LAND = { x: 226, y: 46.5, w: 94, h: 14 }; // the key that opens the list of countries
const POPUP = { x: 58, y: 30, w: 364, h: 212 }, landBox = (i) => (i ? { x: 68 + ((i - 1) % 5) * 70, y: 82 + Math.floor((i - 1) / 5) * 37, w: 66, h: 33 } : { x: 68, y: 56, w: 346, h: 21 });
const LANDS = [null, ...[...NATION_LIST].sort((a, b) => a.name.localeCompare(b.name)).map((n) => n.id)];
const HOW = {
  player: 'Sign him: the shop, a pack, the Black Market or a starting squad.',
  relic: 'Buy it in the shop, or beat an elite team.', perk: 'Beat a boss to choose a perk, or buy one in the shop.',
  skill: 'Teach it to a player, or sign someone who knows it.', signature: 'A signature of an epic or legendary player. He comes with one of his; a Skill Coach can teach him the others.', coach: 'Hire him in the shop, or start with him.',
  curse: 'Take a cursed deal in the Black Market, play a daily run or level 8.',
};
const inView = (e) => e.y >= VIEW.y && e.y < VIEW.y + VIEW.h && e.x >= VIEW.x - 2 && e.x < VIEW.x + VIEW.w + 6;

export const collection = {
  still: true, // nothing here moves by itself (main.js)
  enter(g) {
    this.fresh = new Set(COLLECTION.flatMap((c) => c.items).filter((o) => isNew(g.save, o.id)).map((o) => o.id)); // keep their tag until you have looked
    this.scroll = new Scroll({ y: VIEW.y, h: VIEW.h });
    this.nation = null; this.choosing = false;
    this.open(g, Math.max(0, COLLECTION.findIndex((c) => newCount(g.save, c.items))));
  },
  // `only`: the group to look at; null = the one with something new in it, or the first
  open(g, tab, only = null) {
    const turned = tab !== this.tab;
    this.tab = (tab + COLLECTION.length) % COLLECTION.length;
    const page = this.page = COLLECTION[this.tab], one = ONE_AT_A_TIME.includes(page.id), nation = page.id === 'player' ? this.nation : null;
    const groups = groupsOf(page, { nation });
    if (!one) this.rail = groups;
    else {
      this.rail = nation ? [{ id: 'all', name: NATIONS[nation].name, items: groups.flatMap((k) => k.items) }, ...groups] : groups;
      if (only === null) only = Math.max(0, this.rail.findIndex((k) => k.items.some((o) => this.fresh.has(o.id))));
    }
    this.only = one ? Math.min(only, this.rail.length - 1) : null;
    this.counts = new Map(this.rail.map((k) => [k.id, foundCount(g.save, k.items)]));
    if (turned || !this.got) this.got = foundCount(g.save, ALL);
    this.lay(page, !one ? groups : this.rail[this.only].id === 'all' ? groups : [this.rail[this.only]]);
    this.sel = Math.max(0, this.cells.findIndex((c) => this.fresh.has(c.o.id)));
    this.scroll.set(0, true);
    if (this.sel) this.reveal();
    this.look(g);
  },
  // every card gets its place once per page: { o, x, y, w, h, group }, y from the top of the scrolled sheet
  lay(page, groups) {
    const { w, h } = SIZE[page.id] ?? SIZE.other;
    this.groups = [];
    this.cells = [];
    let y = 2;
    for (const gr of groups) {
      const top = y;
      if (gr.name) y += HEAD;
      gr.items.forEach((o, i) => this.cells.push({ o, group: this.groups.length, x: VIEW.x + 2 + (i % COLS) * (w + GAP), y: y + Math.floor(i / COLS) * (h + GAP), w, h }));
      y += Math.ceil(gr.items.length / COLS) * (h + GAP) + 5;
      this.groups.push({ ...gr, y: top });
    }
    this.scroll.max = Math.max(0, y - VIEW.h);
  },
  choose(g, nation) { this.nation = nation; this.choosing = false; audio.play('ok'); this.open(g, this.tab, nation ? 0 : null); },
  look(g) { markSeen(g.save, this.cells[this.sel].o.id); },
  reveal() { const c = this.cells[this.sel]; this.scroll.show(c.y, c.h, HEAD + 4); },
  pick(g, i, follow = true) {
    if (i < 0 || i >= this.cells.length || i === this.sel) return;
    this.fresh.delete(this.cells[this.sel].o.id);
    this.sel = i;
    this.look(g);
    if (follow) this.reveal();
    audio.play('move');
  },
  // the card above or below, also across groups
  step(dy) {
    const c = this.cells[this.sel], rows = this.cells.filter((k) => (k.y - c.y) * dy > 1);
    if (!rows.length) return this.sel;
    const y = rows.reduce((b, k) => (Math.abs(k.y - c.y) < Math.abs(b - c.y) ? k.y : b), Infinity);
    const row = rows.filter((k) => k.y === y);
    return this.cells.indexOf(row.reduce((b, k) => (Math.abs(k.x - c.x) < Math.abs(b.x - c.x) ? k : b)));
  },
  jump(g, i) { // to a group: its cards alone, or its heading at the top and its first card chosen
    audio.play('ok');
    if (this.only !== null) { this.open(g, this.tab, i); return; }
    this.pick(g, this.cells.findIndex((c) => c.group === i), false);
    this.scroll.set(this.groups[i].y - 2);
  },
  // the group whose cards you are looking at
  get here() { if (this.only !== null) return this.only; const y = this.scroll.to + 30, i = this.groups.findLastIndex((k) => k.y <= y); return this.scroll.to >= this.scroll.max - 1 && this.scroll.max ? this.cells[this.sel].group : Math.max(0, i); },
  tabBox: (i) => ({ x: 54 + i * 45, y: 28, w: 43, h: 14 }),
  railBox(i) { const n = this.rail.length, h = Math.min(24, 206 / n); return { x: 8, y: VIEW.y + 2 + i * h, w: 38, h: h - 3 }; },
  touch() { return this.choosing ? [['back', 'Back']] : [['back', 'Back'], ['prev', '<'], ['next', '>']]; },
  update(g, dt) { this.scroll.update(dt); },
  // the list of countries over the page
  chooseEvent(g, ev) {
    const n = LANDS.length;
    if (ev.type === 'key') {
      const by = { left: -1, right: 1, up: this.land ? -5 : 0, down: this.land ? 5 : 1 }[ev.action];
      if (ev.action === 'cancel') { this.choosing = false; audio.play('cancel'); } else if (ev.action === 'ok') this.choose(g, LANDS[this.land]);
      else if (by) { this.land = ev.action === 'up' && this.land <= 5 ? 0 : (this.land + by + n) % n; audio.play('move'); }
    } else if (ev.type === 'move' || ev.type === 'click') {
      const i = LANDS.findIndex((_, k) => inBox(ev, landBox(k)));
      if (i >= 0) { this.land = i; if (ev.type === 'click') this.choose(g, LANDS[i]); } else if (ev.type === 'click' && !inBox(ev, POPUP)) { this.choosing = false; audio.play('cancel'); }
    }
  },
  event(g, ev) {
    if (this.choosing) { this.chooseEvent(g, ev); return; }
    const country = this.page.id === 'player';
    if (country && ((ev.type === 'click' && inBox(ev, LAND)) || (ev.type === 'char' && ev.key === 'v'))) { this.choosing = true; this.choseAt = performance.now(); this.land = Math.max(0, LANDS.indexOf(this.nation)); audio.play('ok'); return; }
    if (country && inBox(ev, LAND)) return;
    if (this.scroll.handle(ev, inView)) return;
    if (ev.type === 'key') {
      if (ev.action === 'cancel') { audio.play('cancel'); writeSave(g.save); g.go('title'); }
      else if (ev.action === 'left') this.pick(g, this.sel - 1);
      else if (ev.action === 'right') this.pick(g, this.sel + 1);
      else if (ev.action === 'up') this.pick(g, this.step(-1));
      else if (ev.action === 'down') this.pick(g, this.step(1));
    } else if (ev.type === 'char' && (ev.key === 'q' || ev.key === 'e')) { audio.play('ok'); this.open(g, this.tab + (ev.key === 'e' ? 1 : -1)); }
    else if (ev.type === 'move' || ev.type === 'click') {
      if (ev.type === 'click') {
        const t = COLLECTION.findIndex((_, i) => inBox(ev, this.tabBox(i)));
        if (t >= 0) { audio.play('ok'); this.open(g, t); return; }
        const k = this.rail.length > 1 ? this.rail.findIndex((_, i) => inBox(ev, this.railBox(i))) : -1;
        if (k >= 0) { this.jump(g, k); return; }
      }
      if (inView(ev)) this.pick(g, this.cells.findIndex((c) => inBox({ x: ev.x, y: ev.y - VIEW.y + this.scroll.at }, c)), false);
    }
  },
  drawCell(g, r, c, i, kind) {
    const found = isFound(g.save, c.o.id), b = { x: c.x, y: c.y, w: c.w, h: c.h }, o = found ? c.o : veiled(c.o), how = { found, lit: i === this.sel, isNew: this.fresh.has(c.o.id) };
    if (kind === 'player') playerCard(r, o, b, how); else if (kind === 'skill') skillCard(r, o, b, how); else itemCard(r, o, kind, b, how);
  },
  drawRail(g, r, kind) {
    if (this.rail.length < 2) return;
    this.rail.forEach((k, i) => {
      const b = this.railBox(i), on = i === this.here, { ctx } = r;
      const color = kind === 'player' ? POS_COLOR[k.id] ?? '#7d90b8' : kind === 'skill' ? SKILL_KINDS[k.id].color : TAGS[k.id]?.color ?? '#7d90b8';
      ctx.save();
      ctx.translate(on ? 4 : 0, 0);
      panel(r, b.x, b.y, b.w, b.h, { tone: [color, color], edge: on ? C.gold : 'rgba(255,255,255,0.25)', cut: Math.min(5, b.h * 0.3), shadow: 1.5 });
      if (!on) { r.rect(b.x, b.y, b.w - 4, b.h - 4, 'rgba(8,13,28,0.34)'); }
      if (kind === 'player') r.text(k.id === 'all' ? 'All' : k.id, b.x + b.w / 2, b.y + b.h / 2 - 6, { c: WHITE, size: 11, bold: true, align: 'center' });
      else if (kind === 'skill') { kindBadge(r, k.id, b.x + 2.5, b.y + (b.h - 11.5) / 2, 11.5); r.text(`${this.counts.get(k.id)}/${k.items.length}`, b.x + b.w - 3.5, b.y + b.h / 2 - 4, { c: WHITE, size: 6.8, bold: true, align: 'right', max: 21 }); }
      else r.text(k.name.replace('Without a tag', 'No tag'), b.x + b.w / 2, b.y + b.h / 2 - 4.3, { c: WHITE, size: 7.2, bold: true, align: 'center', max: b.w - 4 });
      ctx.restore();
      if (k.items.some((o) => this.fresh.has(o.id))) r.circle(b.x + b.w - 2, b.y + 2, 2, C.green);
    });
  },
  draw(g, r) {
    const all = ALL, { id: kind } = this.page, { ctx } = r, country = kind === 'player';
    header(r, 'Collection');
    gauge(r, 330, 14, 100, 4, this.got / all.length);
    r.text(`${this.got} of ${all.length}`, 472, 10.5, { size: 9, bold: true, align: 'right' });
    COLLECTION.forEach((c, i) => tab(r, this.tabBox(i), c.name, { on: i === this.tab, badge: i !== this.tab && c.items.some((o) => this.fresh.has(o.id)) }));
    this.drawRail(g, r, kind);
    // the sheet with the cards
    r.rect(VIEW.x - 4, VIEW.y - 1, VIEW.w + 14, VIEW.h + 2, 'rgba(5,9,20,0.42)');
    ctx.save();
    ctx.beginPath(); ctx.rect(VIEW.x - 4, VIEW.y - 1, VIEW.w + 14, VIEW.h + 2); ctx.clip();
    ctx.translate(0, VIEW.y - this.scroll.at);
    const seen = (y, h) => y + h > this.scroll.at - 6 && y < this.scroll.at + VIEW.h + 6;
    for (const k of this.groups) if (k.name && seen(k.y, HEAD)) heading(r, k.name, VIEW.x + 2, k.y + 3, VIEW.w - (country && !k.y ? 0 : 2) - (country && k.y < 3 ? 102 : 0), { note: `${this.counts.get(k.id)} of ${k.items.length}`, color: kind === 'player' ? POS_COLOR[k.id] : kind === 'skill' ? SKILL_KINDS[k.id].color : TAGS[k.id]?.color ?? C.gold });
    this.cells.forEach((c, i) => { if (i !== this.sel && seen(c.y, c.h)) this.drawCell(g, r, c, i, kind); });
    if (!paintingLeft()) this.cells.forEach((c, i) => { if (c.y >= this.scroll.at + VIEW.h + 6 && c.y < this.scroll.at + VIEW.h + AHEAD) this.drawCell(g, r, c, i, kind); }); // out of sight: ready before they come into view
    this.drawCell(g, r, this.cells[this.sel], this.sel, kind); // the chosen one over its neighbours
    if (country) this.drawLand(r);
    ctx.restore();
    if (this.scroll.max) scrollbar(r, VIEW.x + VIEW.w + 4, VIEW.y + 2, VIEW.h - 4, this.scroll.at / (this.scroll.max + VIEW.h), VIEW.h / (this.scroll.max + VIEW.h));
    const { x, y, w, h } = INFO;
    panel(r, x, y, w, h, { cut: 10, shadow: 3 });
    this.drawDetail(g, r, this.cells[this.sel].o, kind);
    hints(r, `Arrows: look    {prev} {next}: next page    ${country ? '{menu}: country    ' : ''}{back}: back`);
    if (this.choosing) this.drawChoice(g, r);
  },
  // scrolls away with the first heading
  drawLand(r) {
    if (this.scroll.at > LAND.h + 4) { this.landGone = true; return; }
    this.landGone = false;
    const y = LAND.y - VIEW.y;
    panel(r, LAND.x, y, LAND.w, LAND.h, { tone: this.nation ? UI.sel : UI.raised, edge: this.nation ? C.gold : UI.edgeHi, cut: 3, shadow: 1.4 });
    if (this.nation) drawFlag(r, this.nation, LAND.x + 5, y + 3.4, 11, 7.2);
    r.text(this.nation ? NATIONS[this.nation].name : 'All countries', LAND.x + (this.nation ? 20 : 7), y + 2.4, { size: 8.4, bold: true, max: 60 });
    r.text('v', LAND.x + LAND.w - 8, y + 1.6, { size: 8.4, bold: true, align: 'center', c: C.gold });
  },
  drawChoice(g, r) {
    const k = opened((performance.now() - this.choseAt) / 1000);
    veil(r, k);
    popup(r, POPUP.x, POPUP.y, POPUP.w, POPUP.h, k, () => {
      r.text('Choose a country', 70, 37, { bold: true, size: 13 });
      LANDS.forEach((id, i) => {
        const b = landBox(i);
        plate(r, b, { lit: i === this.land, name: `land ${i}`, lift: 1.2, rim: id === this.nation ? C.gold : null }, () => {
          if (!id) { r.text('All countries', b.x + b.w / 2, b.y + 5, { bold: true, size: 9.5, align: 'center' }); return; }
          const squad = groupsOf(this.page, { nation: id }).flatMap((q) => q.items);
          drawFlag(r, id, b.x + 6, b.y + 6, 19, 12.6);
          r.text(`${foundCount(g.save, squad)}/${squad.length}`, b.x + b.w - 6, b.y + 6, { size: 9, bold: true, align: 'right', c: C.gold });
          r.text(NATIONS[id].name, b.x + 6, b.y + 21, { size: 7.8, bold: true, max: b.w - 10 });
          if (squad.some((o) => this.fresh.has(o.id))) r.circle(b.x + b.w - 3, b.y + 3, 2, C.green);
        });
      });
    });
  },
  drawDetail(g, r, o, kind) {
    const { x: X, y: Y, w: WD } = INFO, x = X + 10, w = WD - 20, found = isFound(g.save, o.id), { ctx } = r;
    if (!found) { // type and rarity are no secret, everything else is
      const v = veiled(o), locked = UNLOCKS.some((k) => k.grants.includes(o.id) && !g.save.unlocks.includes(k.id));
      ctx.save(); ctx.globalAlpha = 0.16; r.text('?', X + WD / 2, Y + 2, { size: 64, bold: true, align: 'center' }); ctx.restore();
      display(r, 'Not found yet', X + WD / 2, Y + 70, 16, { align: 'center', fill: ['#ffffff', '#b9c9ee'] });
      let y = Y + 94;
      if (v.pos) { posTag(r, v.pos, x, y, { w: 22, h: 11, size: 8.5 }); stars(r, v.rarity, x + 36, y + 5.5, { size: 3.4, gap: 7 }); r.text(sent(RARITY_NAME[v.rarity]), x + w, y + 1, { c: C.dim, size: 8.5, align: 'right' }); y += 18; }
      if (v.kind) { kindBadge(r, v.kind, x, y - 1, 14); r.text(`${SKILL_KINDS[v.kind].name}, rank ${v.rank}`, x + 20, y + 1.5, { size: 9, bold: true }); y += 20; }
      y = wrapped(r, HOW[o.signature ? 'signature' : kind], x, y + 2, 29, C.dim) + 8;
      if (locked) { panel(r, x - 3, y, w + 6, 27, { tone: UI.raised, edge: C.gold, cut: 4 }); r.text('Locked for now', x + 4, y + 4, { bold: true, c: C.gold }); r.text('Buy its pack in the club first.', x + 4, y + 14, { c: C.text, size: 7.6, max: w - 6 }); }
      return;
    }
    if (kind === 'player') {
      // cut at the corner of the panel; painted once per player, so that looking at a legendary costs nothing
      ctx.save(); ctx.translate(X, Y);
      stamp(ctx, `look at ${o.id} ${kitId(o.pos === 'GK' ? keeperKit() : homeKit())}`, 0, 0, WD, 58, 1, (c) => { c.beginPath(); c.moveTo(0.8, 0.8); c.lineTo(WD - 11, 0.8); c.lineTo(WD - 0.8, 11); c.lineTo(WD - 0.8, 57); c.lineTo(0.8, 57); c.clip(); portrait(r.on(c), o, 0.8, 0.8, WD - 1.6, 56); });
      ctx.restore();
      posTag(r, o.pos, X + 0.8, Y + 46, { w: 22, h: 11, size: 8.5 });
      stars(r, o.rarity, X + 36, Y + 51.5, { size: 3.4, gap: 7 });
      drawCard(r, { ...o, edition: 'base' }, x, Y + 62, w);
      if (!o.nation) wrapped(r, 'A type of player: name and country change every run.', x, Y + 206, 32, C.dim, 8.5);
      else r.text(`${o.style}, ${NATIONS[o.nation].name}`, x, Y + 212, { c: C.dim, size: 7.8, max: w });
      return;
    }
    iconTile(r, o.id, x, Y + 11, 42, KIND_STYLE[kind].color, { tip: false, art: true });
    r.wrap(o.name, 11).slice(0, 2).forEach((l, i) => r.text(l, x + 50, Y + 9 + i * 15, { size: 12.5, bold: true, max: w - 48 }));
    const tag = o.tag && TAGS[o.tag].name;
    r.text(kind === 'skill' ? `${kindName(o)}, rank ${o.rank}` : tag ? `Relic, ${tag.toLowerCase()}` : sent(kind.toUpperCase()), x + 50, Y + 43, { c: kind === 'skill' ? SKILL_KINDS[kindOf(o)].color : C.dim, bold: kind === 'skill', max: w - 48 });
    let y = Y + 64;
    if (kind === 'skill') {
      r.rect(x, y, w, 26, SLAB);
      r.text(`x${o.mult}`, x + 8, y + 1, { size: 15, bold: true, c: C.gold }); r.text('power', x + 8, y + 16.5, { c: C.dim, size: 7 });
      r.text(o.cost, x + 68, y + 1, { size: 15, bold: true }); r.text('Guts', x + 68, y + 16.5, { c: C.dim, size: 7 });
      y += 33;
    }
    y = wrapped(r, o.desc.replace('SIGNATURE. ', ''), x, y, 30, C.text) + 6;
    if (o.signature) y = wrapped(r, `Signature of ${ownerOf(o)}.`, x, y, 30, C.gold) + 6;
    if (kind === 'skill' && riskOf(o)) y = wrapped(r, riskOf(o), x, y, 30, C.dim);
    if (o.line) wrapped(r, o.line, x, y, 30, C.dim);
  },
};
