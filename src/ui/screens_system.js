// Settings, the pause menu (an overlay over the running screen) and the collection.
import { List } from './widgets.js';
import { W, H } from './renderer.js';
import { C, header, hints, button, drawCard, portrait, sprite, wrapped } from './common.js';
import { INK, PAPER, WHITE, SLAB, LINE, FAINT, accent, onAccent, title as named, sent, slab } from './theme.js';
import { ACTIONS, keyOf, bind, canBind, resetBinds, changedBinds, isDefault } from './keys.js';
import { isTouch } from './device.js';
import { shadowOf } from './look.js';
import { iconTile, KIND_STYLE } from './icons.js';
import { SKILL_KIND, riskOf, ownerOf } from './tips.js';
import { audio } from '../audio.js';
import { writeSave } from '../save.js';
import { UNLOCKS } from '../data/meta.js';
import { RARITY_NAME } from '../data/players.js';
import { TAGS } from '../data/tags.js';
import { COLLECTION, isFound, isNew, markSeen, newCount, foundCount } from '../engine/collection.js';

const inBox = (e, b) => e.x >= b.x && e.x < b.x + b.w && e.y >= b.y && e.y < b.y + b.h;

// ---- settings ----------------------------------------------------------------------------------

export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const pct = (v) => `${Math.round(v * 100)}%`;
const SLIDERS = [
  { id: 'speed', name: 'Match speed', note: 'Running and animations. Odds and turns stay the same.', steps: SPEEDS, show: (v) => `x${v}` },
  { id: 'volume', name: 'Volume' }, { id: 'music', name: 'Music' }, { id: 'sfx', name: 'Effects' },
].map((s) => ({ steps: Array.from({ length: 11 }, (_, i) => i / 10), show: pct, ...s }));

export const settings = {
  enter(g, data) {
    this.back = data?.back ?? null; // called instead of going to the title (pause menu)
    this.foc = 0;
    this.waiting = null;
    this.msg = '';
    this.nodes = [
      ...SLIDERS.map((s, i) => ({ s, x: 12, y: 46 + i * 36, w: 214, h: 32 })),
      { mute: true, x: 12, y: 192, w: 104, h: 18 },
      ...ACTIONS.map((a, i) => ({ a, x: 250, y: 46 + i * 13.6, w: 218, h: 12.8 })),
      { reset: true, x: 250, y: 238, w: 104, h: 16 },
      { leave: true, x: 364, y: 238, w: 104, h: 16 },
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
    const n = this.nodes[this.foc], N = this.nodes.length, right = SLIDERS.length + 1;
    const move = (i) => { this.foc = (i + N) % N; audio.play('move'); };
    if (ev.type === 'key') {
      if (ev.action === 'cancel') this.close(g);
      else if (ev.action === 'up') move(n.leave ? this.foc - 2 : this.foc - 1);
      else if (ev.action === 'down') move(n.reset ? 0 : this.foc + 1);
      else if (ev.action === 'ok') this.activate(g, n);
      else if (n.s) this.set(g, n.s, this.at(g, n.s) + (ev.action === 'left' ? -1 : 1));
      else if (n.leave && ev.action === 'left') move(this.foc - 1);
      else if (n.reset && ev.action === 'right') move(this.foc + 1);
      else if (ev.action === 'left') move(Math.min(right - 1, Math.floor((n.y - 46) / 36)));
      else if (ev.action === 'right' && n.mute) move(right + 10);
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
      const on = i === this.foc, c = on ? WHITE : INK;
      if (n.s) {
        const { s, x, y, w, h } = n, k = this.at(g, s), sw = (w - 16) / s.steps.length, off = audio.muted && s.id !== 'speed';
        r.rect(x, y, w, h, on ? INK : WHITE);
        if (on) r.rect(x, y, 3, h, accent());
        r.text(s.name, x + 8, y + 4, { c, size: 10.5, bold: true });
        r.text(off ? 'Muted' : s.show(g.save[s.id]), x + w - 8, y + 1, { c: off ? FAINT : c, size: 14, bold: true, align: 'right' });
        s.steps.forEach((_, j) => r.rect(x + 8 + j * sw, y + 22, sw - 2, 5, (s.id === 'speed' ? j === k : j <= k && k > 0) && !off ? accent() : on ? '#3a453f' : SLAB));
      } else if (n.mute) button(r, n, audio.muted ? 'Sound is off' : 'Sound is on', { focus: on });
      else if (n.a) {
        const wait = this.waiting === n.a.id;
        r.rect(n.x, n.y, n.w, n.h, wait ? accent() : on ? INK : WHITE);
        if (on && !wait) r.rect(n.x, n.y, 3, n.h, accent());
        r.text(n.a.name, n.x + 9, n.y + 1.6, { c: wait ? onAccent() : c, bold: on, size: 8.5 });
        r.text(wait ? 'Press a key' : keyOf(n.a.id), n.x + n.w - 8, n.y + 1.6, { c: wait ? onAccent() : c, bold: true, size: 8.5, align: 'right' });
      } else button(r, n, n.reset ? 'Default keys' : 'Done', { focus: on, primary: !!n.leave, disabled: !!n.reset && isDefault() });
    });
    wrapped(r, this.msg || SLIDERS[0].note, 12, 218, 54, this.msg ? INK : C.dim);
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
    this.list = new List({ x: 150, y: auto.length ? 106 : 116, w: 180, rows: items.length, rowH, size: 12, items });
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
    r.rect(0, 0, W, H, 'rgba(16,22,19,0.6)');
    slab(r, 140, 70, 200, 130, PAPER);
    r.rect(140, 70, 200, 4, accent());
    r.text('Paused', 150, 80, { size: 20, bold: true });
    this.list.draw(r);
    r.text(this.tut ? 'The tutorial starts again from the first lesson.' : 'Your run is saved after every step.', 150, 186, { c: C.dim, size: 7.5 });
  },
};

// ---- collection ----------------------------------------------------------------------------------

const GRID = { player: { cols: 10, w: 27, h: 25.5, gap: 2 }, other: { cols: 8, w: 34, h: 34, gap: 3.4 }, many: { cols: 10, w: 27, h: 27, gap: 2 }, most: { cols: 15, w: 17.8, h: 17.8, gap: 2.2 } };
const HOW = {
  player: 'Sign him: the shop, mystery packs, the Black Market or a starting squad.',
  relic: 'Buy it in the shop, or beat an elite team.', perk: 'Beat a boss to choose a perk.',
  skill: 'Teach it to a player, or sign someone who knows it.', signature: 'One of the signatures of an epic or legendary player. He comes with one of his; a Skill Coach can teach him the others.', coach: 'Hire him in the shop, or start with him.',
  curse: 'Take a cursed deal in the Black Market, play a daily run or level 8.',
};
const GHOST_KIT = { main: '#aab4a8', alt: '#aab4a8', pattern: 'plain', shorts: '#9ca79b', socks: '#aab4a8' };
const GHOST = shadowOf('#aab4a8');

export const collection = {
  enter(g) {
    this.tab = Math.max(0, COLLECTION.findIndex((c) => newCount(g.save, c.items)));
    this.fresh = new Set(COLLECTION.flatMap((c) => c.items).filter((o) => isNew(g.save, o.id)).map((o) => o.id)); // keep their tag until you have looked
    this.open(g, this.tab);
  },
  open(g, tab) {
    this.tab = (tab + COLLECTION.length) % COLLECTION.length;
    const { items } = COLLECTION[this.tab];
    this.sel = Math.max(0, items.findIndex((o) => this.fresh.has(o.id)));
    this.look(g);
  },
  look(g) { markSeen(g.save, COLLECTION[this.tab].items[this.sel].id); },
  pick(g, i) {
    const { items } = COLLECTION[this.tab];
    if (i < 0 || i >= items.length || i === this.sel) return;
    this.fresh.delete(items[this.sel].id);
    this.sel = i;
    this.look(g);
    audio.play('move');
  },
  get grid() { const c = COLLECTION[this.tab]; return c.id === 'player' ? GRID.player : c.items.length > 70 ? GRID.most : c.items.length > 40 ? GRID.many : GRID.other; },
  box(i) { const { cols, w, h, gap } = this.grid; return { x: 12 + (i % cols) * (w + gap), y: 62 + Math.floor(i / cols) * (h + gap), w, h }; },
  tabBox: (i) => ({ x: 12 + i * 49, y: 38, w: 46, h: 17 }),
  touch: () => [['back', 'Back'], ['prev', '<'], ['next', '>']],
  event(g, ev) {
    const { items } = COLLECTION[this.tab], { cols } = this.grid;
    if (ev.type === 'key') {
      if (ev.action === 'cancel') { audio.play('cancel'); writeSave(g.save); g.go('title'); }
      else if (ev.action === 'left') this.pick(g, this.sel - 1);
      else if (ev.action === 'right') this.pick(g, this.sel + 1);
      else if (ev.action === 'up') this.pick(g, this.sel - cols);
      else if (ev.action === 'down') this.pick(g, Math.min(this.sel + cols, items.length - 1));
    } else if (ev.type === 'char' && (ev.key === 'q' || ev.key === 'e')) { audio.play('ok'); this.open(g, this.tab + (ev.key === 'e' ? 1 : -1)); }
    else if (ev.type === 'move' || ev.type === 'click') {
      const t = COLLECTION.findIndex((_, i) => inBox(ev, this.tabBox(i)));
      if (t >= 0 && ev.type === 'click') { audio.play('ok'); this.open(g, t); return; }
      this.pick(g, items.findIndex((_, i) => inBox(ev, this.box(i))));
    }
  },
  drawTile(g, r, o, i, kind) {
    const b = this.box(i), found = isFound(g.save, o.id), on = i === this.sel, { x, y, w, h } = b;
    if (on) r.rect(x - 2, y - 2, w + 4, h + 4, INK);
    if (kind === 'player') {
      if (found) portrait(r, o, x, y, w, h);
      else {
        r.rect(x, y, w, h, SLAB);
        const { ctx } = r;
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x + w / 2, y + h * 0.66); ctx.scale(1.4, 1.4);
        sprite(r, 0, 0, GHOST_KIT, { look: GHOST, noShadow: true });
        ctx.restore();
      }
    } else if (found) iconTile(r, o.id, x, y, w, KIND_STYLE[kind].color, { tip: false });
    else { r.rect(x, y, w, h, SLAB); r.text('?', x + w / 2, y + h / 2 - 9, { c: FAINT, size: 18, bold: true, align: 'center' }); }
    if (on) r.rect(x - 2, y + h, w + 4, 2.5, accent());
    if (this.fresh.has(o.id)) { r.rect(x, y, 17, 8, accent()); r.text('New', x + 8.5, y - 0.3, { c: onAccent(), size: 6.5, bold: true, align: 'center' }); }
  },
  draw(g, r) {
    const all = COLLECTION.flatMap((c) => c.items), { id: kind, items } = COLLECTION[this.tab];
    header(r, 'Collection', `Found ${foundCount(g.save, all)} of ${all.length}. Anything you have had in a run counts.`);
    COLLECTION.forEach((c, i) => {
      const b = this.tabBox(i), on = i === this.tab, fresh = c.items.some((o) => this.fresh.has(o.id));
      r.rect(b.x, b.y, b.w, b.h, on ? INK : SLAB);
      if (on) r.rect(b.x, b.y, b.w, 2.5, accent());
      r.text(c.name, b.x + b.w / 2, b.y + 4.5, { c: on ? WHITE : INK, bold: true, align: 'center', max: b.w - 6 });
      if (fresh && !on) r.rect(b.x + b.w - 5, b.y, 5, 5, accent());
    });
    items.forEach((o, i) => this.drawTile(g, r, o, i, kind));
    r.rect(318, 0, W - 318, H, WHITE);
    r.text(`${foundCount(g.save, items)}`, 330, 6, { size: 26, bold: true });
    r.text(`of ${items.length} ${COLLECTION[this.tab].name.toLowerCase()}`, 330 + String(foundCount(g.save, items)).length * 14, 20, { c: C.dim });
    r.rect(330, 42, 138, 3, LINE);
    r.rect(330, 42, (138 * foundCount(g.save, items)) / items.length, 3, accent());
    this.drawDetail(g, r, items[this.sel], kind);
    hints(r, 'Arrows: look    {prev} {next}: next page    {back}: back');
  },
  drawDetail(g, r, o, kind) {
    const x = 330, w = 138, found = isFound(g.save, o.id);
    if (!found) {
      const u = UNLOCKS.find((k) => k.grants.includes(o.id)), locked = u && !g.save.unlocks.includes(u.id);
      r.text('Not found yet', x, 56, { size: 15, bold: true });
      if (kind === 'player') r.text(`${o.pos}, ${RARITY_NAME[o.rarity].toLowerCase()}`, x, 76, { c: C.dim, size: 9 });
      const y = wrapped(r, HOW[o.signature ? 'signature' : kind], x, 94, 32, C.text) + 6;
      if (locked) { r.rect(x, y, 3, 30, accent()); r.text('Locked for now', x + 9, y, { bold: true }); wrapped(r, `Buy ${named(u.name)} in the Club first.`, x + 9, y + 10, 30, C.dim); }
      return;
    }
    if (kind === 'player') {
      portrait(r, o, 318, 54, W - 318, 62);
      drawCard(r, { ...o, edition: 'base' }, x, 124, w);
      if (!o.nation) wrapped(r, 'A type of player: name and country change every run.', x, 236, 34, C.dim);
      return;
    }
    iconTile(r, o.id, x, 56, 46, KIND_STYLE[kind].color, { tip: false });
    r.wrap(o.name, 12).slice(0, 2).forEach((l, i) => r.text(l, x + 54, 55 + i * 15, { size: 13, bold: true, max: w - 52 }));
    const tag = o.tag && TAGS[o.tag].name;
    r.text(kind === 'skill' ? `${SKILL_KIND[o.type]} skill, rank ${o.rank}` : tag ? `Relic, ${tag.toLowerCase()}` : sent(kind.toUpperCase()), x + 54, 91, { c: C.dim });
    let y = 114;
    if (kind === 'skill') {
      r.text(`x${o.mult}`, x, y, { size: 16, bold: true }); r.text('power', x, y + 18, { c: C.dim, size: 7 });
      r.text(o.cost, x + 56, y, { size: 16, bold: true }); r.text('Guts', x + 56, y + 18, { c: C.dim, size: 7 });
      y += 34;
    }
    y = wrapped(r, o.desc.replace('SIGNATURE. ', ''), x, y, 33, C.text) + 6;
    if (o.signature) y = wrapped(r, `Signature of ${ownerOf(o)}.`, x, y, 33, C.gold) + 6;
    if (kind === 'skill' && riskOf(o)) y = wrapped(r, riskOf(o), x, y, 33, C.dim);
    if (o.line) wrapped(r, o.line, x, y, 33, C.dim);
  },
};
