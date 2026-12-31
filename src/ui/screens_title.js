// The title screen: the two modes side by side, equal in size and weight; everything else in two rows of keys under them; a ball that
// rolls over the grass along the foot of the screen (title_field.js). Every part has a strip of its own, so nothing can overlap.
import { List, Board } from './widgets.js';
import { isTouch } from './device.js';
import { button } from './common.js';
import { UI, C, COAL, WHITE, sent, mixed } from './theme.js';
import { page, panel, plate, display, cutPath, rays } from './chrome.js';
import { drawIcon } from './icons.js';
import { lite } from './quality.js';
import { drawField } from './title_field.js';
import { resumeCards, savedCards } from './cardmode/screens.js';
import { audio } from '../audio.js';
import { loadRun } from '../save.js';
import { restoreRun } from '../engine/snapshot.js';
import { COLLECTION, newCount } from '../engine/collection.js';
import { levelOf } from '../data/levels.js';
import { newDailyRun, dateKey } from '../engine/daily.js';
import { lessonFame, calcFame } from '../engine/meta.js';

const X0 = 12, X1 = 468, GAP = 6; // the columns end where the banners of the other screens do
const MODE = { y: 50, w: 225, h: 82 }, ROWS = [140, 171], ROW_H = 27, NOTE_Y = 205.5;
const ASK = { x: 110, y: 54, w: 260, h: 146 };

const modeBox = (i) => ({ x: i ? X1 - MODE.w : X0, y: MODE.y, w: MODE.w, h: MODE.h });
const playBox = (b, saved) => ({ x: b.x + 76, y: b.y + 55, w: saved ? 78 : 140, h: 21 });
const newBox = (b) => ({ x: b.x + 159, y: b.y + 55, w: 57, h: 21 });
// `items` in one row from edge to edge
const spread = (items, y) => { const w = (X1 - X0 - GAP * (items.length - 1)) / items.length; return items.map((it, i) => ({ ...it, box: { x: X0 + i * (w + GAP), y, w, h: ROW_H } })); };

export const title = {
  enter(g) {
    g.run = null; // a run in progress is on disk (g.autosave)
    g.m = null;
    this.seedText = '';
    this.t = 0;
    this.ask = null; // what to start once the saved run is dealt with
    this.saved = restoreRun(loadRun());
    this.savedCards = savedCards();
    this.build(g);
  },
  build(g) {
    if (this.ask) {
      this.list = new List({ x: ASK.x + 20, y: ASK.y + 55, w: ASK.w - 44, rows: 3, rowH: 26, size: 11, items: [
        { id: 'resume', text: 'Keep it and play on' },
        { id: 'drop', text: 'End it now', right: `+${calcFame(this.saved.run).total} Fame` },
        { id: 'cancel', text: 'Back' },
      ] });
      return;
    }
    const day = g.save.scores.daily[dateKey(new Date())], fame = lessonFame(g.save), old = this.saved?.run, m = this.saved?.m, cardRun = this.savedCards;
    const fresh = COLLECTION.reduce((n, c) => n + newCount(g.save, c.items), 0);
    const modes = [
      { id: 'run', name: 'Cup run', icon: 'menu_cup', tone: UI.sun, text: 'Five stages on the pitch, a boss in each',
        saved: old && `${old.daily ? 'Daily run, stage' : 'Stage'} ${old.stageIdx + 1}${m ? `, match ${m.score.home} - ${m.score.away}` : ''}` },
      { id: 'cards', name: 'Card mode', icon: 'menu_cards', tone: UI.sky, text: 'Five players, one deck, three stages',
        saved: cardRun && `Stage ${(cardRun.stageIdx ?? 0) + 1} of 3` },
    ].map((it, i) => ({ ...it, box: modeBox(i) }));
    const lessons = { id: 'lessons', text: 'Tutorial', icon: 'menu_tutorial', sub: fame ? `Earn ${fame} Fame` : 'Done', pays: fame > 0 };
    const rest = [
      { id: 'daily', text: 'Daily run', icon: 'menu_daily', sub: day ? `Best today: ${day.top[0].score}` : 'New today', news: !day },
      { id: 'collection', text: 'Collection', icon: 'menu_collection', sub: fresh ? `${fresh} new` : 'All you have met', news: fresh > 0 },
      { id: 'club', text: 'The club', icon: 'menu_club', sub: `${g.save.fame} Fame to spend` },
      { id: 'scores', text: 'Leaderboard', icon: 'menu_scores', sub: 'Your best runs' },
      { id: 'help', text: 'How to play', icon: 'menu_help', sub: 'The rules in short' },
      { id: 'settings', text: 'Settings', icon: 'menu_settings', sub: 'Sound, speed, controls' },
    ];
    rest.splice(fame ? 0 : 4, 0, lessons); // first in line while it still pays
    this.list = new Board({ rows: [
      modes,
      modes.filter((it) => it.saved).map((it) => ({ id: `${it.id}_new`, box: newBox(it.box) })),
      spread(rest.slice(0, 4), ROWS[0]), spread(rest.slice(4), ROWS[1]),
    ] });
  },
  touch() { return this.ask ? [['back', 'Back']] : []; },
  start(g, id) {
    if (id === 'daily') { g.run = newDailyRun(dateKey(new Date())); g.go('starter'); return; }
    g.go('level', { seed: this.seedText ? Number(this.seedText) : Math.floor(Math.random() * 1e9) });
  },
  resume(g) {
    const { run, m } = this.saved;
    g.run = run;
    g.m = m;
    g.coinsShown = run.coins;
    if (m) g.go('match', { restored: true }); else g.route();
  },
  event(g, ev) {
    if (ev.type === 'char') {
      if (/^\d$/.test(ev.key) && this.seedText.length < 9) this.seedText += ev.key;
      else if (ev.key === 'Backspace') this.seedText = this.seedText.slice(0, -1);
      return;
    }
    const res = this.list.handle(ev);
    if (res?.cancel && this.ask) { this.ask = null; this.build(g); return; }
    if (res?.ok === undefined) return;
    audio.play('ok');
    this.pick(g, this.list.items[res.ok].id);
  },
  pick(g, id) {
    if (id === 'resume' || (id === 'run' && this.saved)) this.resume(g);
    else if (id === 'run' || id === 'run_new' || id === 'daily') {
      if (this.saved) { this.ask = id; this.build(g); } else this.start(g, id);
    } else if (id === 'drop') { // ends like any other run: score, Fame, newspaper
      g.run = this.saved.run;
      g.run.phase = 'over';
      g.go('end');
    } else if (id === 'cancel') { this.ask = null; this.build(g); }
    else if (id === 'cards' && this.savedCards) resumeCards(g);
    else if (id === 'cards_new') g.go('cards', { fresh: true });
    else g.go(id);
  },
  update(g, dt) { this.t += dt; },

  // one of the two modes: its picture, what it is, and the key that starts or continues it
  drawMode(r, it) {
    const { box: b, saved } = it, cur = this.list.cur, on = cur === it, fresh = this.list.items.find((o) => o.id === `${it.id}_new`), { ctx } = r;
    plate(r, b, { lit: on, name: `mode ${it.id}`, tone: WHITE, lift: 1.4, press: false }, () => {
      ctx.save();
      cutPath(ctx, b.x + 0.8, b.y + 0.8, b.w - 1.6, b.h - 1.6); ctx.clip();
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + 73, b.y); ctx.lineTo(b.x + 65, b.y + b.h); ctx.lineTo(b.x, b.y + b.h); ctx.clip();
      ctx.fillStyle = it.tone; ctx.fillRect(b.x, b.y, 74, b.h);
      rays(r, b.x + 35, b.y + 41, lite() ? 0 : this.t, WHITE, { alpha: 0.42, n: 10, len: 70 });
      ctx.restore();
      drawIcon(r, it.icon, b.x + 7, b.y + 13, 56);
      display(r, it.name, b.x + 79, b.y + 5, 22, { max: 138 });
      r.text(it.text, b.x + 77, b.y + 30, { c: C.dim, size: 7.6, max: 142 });
      if (saved) r.text(saved, b.x + 77, b.y + 41, { c: C.green, size: 8, bold: true, max: 142 });
      button(r, playBox(b, saved), saved ? 'Continue' : 'Play', { primary: on, focus: on, size: 10.5, name: `play ${it.id}` });
      if (fresh) button(r, fresh.box, 'New run', { primary: cur === fresh, focus: cur === fresh, size: 9, name: `new ${it.id}` });
    });
  },
  // the rest: icon, name, and one quiet line under it
  drawKey(r, it) {
    const { box: b } = it, on = this.list.cur === it, x = b.x + 29, max = b.w - 36;
    plate(r, b, { lit: on, name: `menu ${it.id}`, tone: it.pays ? mixed(UI.sun, WHITE, 0.35) : null, lift: 1 }, () => {
      drawIcon(r, it.icon, b.x + 6, b.y + 3.5, 20);
      r.text(it.text, x, b.y + 3.6, { size: 9.4, bold: true, max });
      r.text(it.sub, x, b.y + 16, { c: it.pays ? C.gold : it.news ? C.green : C.dim, size: 7, bold: it.pays || !!it.news, max });
    });
  },
  drawAsk(r) {
    const o = this.saved.run, { x, y, w, h } = ASK;
    panel(r, x, y, w, h, { edge: COAL, cut: 10, shadow: 4, drop: UI.main, line: 1.2 });
    r.text('You have a run in progress', x + 20, y + 13, { size: 13, bold: true, max: w - 40 });
    r.text(`Level ${o.level}, stage ${o.stageIdx + 1}, ${o.matchesWon} won. Only one run can be saved.`, x + 20, y + 34, { c: C.dim, size: 8, max: w - 40 });
    this.list.draw(r);
  },
  draw(g, r) {
    const s = g.save, l = levelOf(s.level || 1);
    page(r);
    drawField(r, this.t);
    const w = display(r, 'Rogue', 20, 4, 38, { slant: -0.2 });
    display(r, 'Strikers', 20 + w + 10, 4, 38, { slant: -0.2, fill: UI.main, edge: UI.page, drop: COAL });
    r.text(`Level ${l.id}`, X1, 10, { size: 13, bold: true, align: 'right' });
    r.text(sent(l.name), X1, 27, { c: C.dim, size: 8.5, align: 'right', max: 120 });
    if (this.ask) { this.drawAsk(r); return; }
    for (const it of this.list.items) if (it.name) this.drawMode(r, it); else if (it.text) this.drawKey(r, it);
    r.text(s.runs ? `Best run ${s.best} wins, ${s.clears} cups from ${s.runs} runs` : 'Turn-based football roguelike', X0, NOTE_Y, { c: C.dim, size: 7.6, max: 220 });
    r.text(`Seed: ${this.seedText || 'random'}${isTouch() ? '' : '  (type digits to choose one)'}`, X1, NOTE_Y, { c: C.dim, size: 7.6, align: 'right', max: 220 });
  },
};
