// Title, help, starter pick, the Club (meta shop) and the end-of-run screen.
import { List, confirms } from './widgets.js';
import { isTouch } from './device.js';
import { W, H } from './renderer.js';
import { button, editionFrame, editionSheen, header, wrapped, drawCard, sprite, football, hints } from './common.js';
import { startersOf } from '../engine/formations.js';
import { UI, C, D, WHITE, LINE, FAINT, accent, accentOf, mixed, RARITY_EDGE, sent, title as named, slab } from './theme.js';
import { night, panel, plate, gauge, heading, display, rays, shade } from './chrome.js';
import { lookOf, shadowOf } from './look.js';
import { fx } from './fx.js';
import { enter as opened, pop, reduced } from './motion.js';
import { audio } from '../audio.js';
import { writeSave, loadRun, writeRun } from '../save.js';
import { restoreRun } from '../engine/snapshot.js';
import { COLLECTION, newCount } from '../engine/collection.js';
import { COACHES } from '../data/coaches.js';
import { RELICS } from '../data/relics.js';
import { UNLOCKS, UPGRADES } from '../data/meta.js';
import { STAGES } from '../data/stages.js';
import { LEVELS, levelOf } from '../data/levels.js';
import { homeKit, keeperKit, levelBadge } from './kits.js';
import { newRun, chooseStarter } from '../engine/run.js';
import { newDailyRun, recordScore, dateKey } from '../engine/daily.js';
import { iconTile, ownedTiles, star } from './icons.js';
import { CURSES } from '../data/curses.js';
import { TAG_LIST } from '../data/tags.js';
import { LESSONS, ALL_LESSONS } from '../data/lessons.js';
import { lessonDone, lessonsLeft, lessonFame, metaFor, buyUnlock, buyUpgrade, upgradeLevel, settleRun, calcFame } from '../engine/meta.js';

// ---- title -----------------------------------------------------------------------------------

const OFFER = { x: 394, y: 150, w: 76, h: 76 }; // the poster for the tutorial, as long as it pays

export const title = {
  enter(g) {
    this.offer = false;
    g.run = null; // a run in progress is on disk (g.autosave)
    g.m = null;
    this.seedText = '';
    this.t = 0;
    this.list = null;
    this.ask = null; // what to start once the saved run is dealt with
    this.saved = restoreRun(loadRun());
    this.build(g);
  },
  build(g) {
    const today = dateKey(new Date());
    const day = g.save.scores.daily[today], old = this.saved?.run;
    const fresh = COLLECTION.reduce((n, c) => n + newCount(g.save, c.items), 0);
    const left = lessonFame(g.save);
    const items = this.ask ? [
      { id: 'resume', text: 'Keep it and play on' },
      { id: 'drop', text: 'End it now', right: `+${calcFame(old).total} Fame` },
      { id: 'cancel', text: 'Back' },
    ] : [
      ...(old ? [{ id: 'resume', text: 'Continue', right: this.saved.m ? `Match ${this.saved.m.score.home} - ${this.saved.m.score.away}` : `${old.daily ? 'Daily, stage' : 'Stage'} ${old.stageIdx + 1}`, rightColor: D.green }] : []),
      ...(left ? [{ id: 'lessons', text: 'Tutorial', right: `+${left} Fame`, rightColor: D.gold }] : []), // first in line while it still pays
      { id: 'run', text: 'New run' },
      { id: 'daily', text: 'Daily run', right: day ? `Best ${day.top[0].score}` : 'New', rightColor: day ? undefined : D.green },
      { id: 'collection', text: 'Collection', right: fresh ? `${fresh} new` : '', rightColor: D.green },
      { id: 'club', text: 'The club', right: `${g.save.fame} Fame` },
      { id: 'scores', text: 'Leaderboard' },
      ...(left ? [] : [{ id: 'lessons', text: 'Tutorial', right: 'Done' }]),
      { id: 'help', text: 'How to play' },
      { id: 'settings', text: 'Settings' },
    ];
    this.list = new List(this.ask ? { x: 12, y: 150, w: 180, rows: 3, rowH: 21, size: 11, items } : { x: 12, y: 106, w: 180, rows: 9, rowH: 14.2, size: 9.6, items });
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
    if (!this.ask && lessonFame(g.save) && (ev.type === 'move' || ev.type === 'click')) {
      this.offer = ev.x >= OFFER.x && ev.x < OFFER.x + OFFER.w && ev.y >= OFFER.y && ev.y < OFFER.y + OFFER.h;
      if (this.offer && ev.type === 'click') { audio.play('ok'); g.go('lessons'); return; }
    }
    const res = this.list.handle(ev);
    if (res?.cancel && this.ask) { this.ask = null; this.build(g); return; }
    if (res?.ok === undefined) return;
    audio.play('ok');
    const { id } = this.list.items[res.ok];
    if (id === 'resume') this.resume(g);
    else if (id === 'run' || id === 'daily') {
      if (this.saved) { this.ask = id; this.build(g); } else this.start(g, id);
    } else if (id === 'drop') { // ends like any other run: score, Fame, newspaper
      g.run = this.saved.run;
      g.run.phase = 'over';
      g.go('end');
    } else if (id === 'cancel') { this.ask = null; this.build(g); }
    else g.go(id);
  },
  update(g, dt) { this.t += dt; },
  // a poster over the striker that breathes a little: what the tutorial still pays
  drawOffer(g, r) {
    const fame = lessonFame(g.save);
    if (!fame) return;
    const { x, y, w, h } = OFFER, k = reduced() ? 0 : Math.sin(this.t * 3.5) * 0.5, done = LESSONS.length - lessonsLeft(g.save).length;
    plate(r, OFFER, { lit: this.offer, rim: C.gold, name: 'offer', tone: ['#3a2c0c', '#171003'] }, () => {
      r.text(done ? 'Not finished' : 'New here?', x + w / 2, y + 7, { size: 9.5, bold: true, align: 'center', max: w - 14 });
      display(r, `+${fame}`, x + w / 2, y + 17, 23 + k, { align: 'center' });
      r.text('Fame', x + w / 2, y + 42, { c: C.gold, size: 9, bold: true, align: 'center' });
      LESSONS.forEach((l, i) => gauge(r, x + 10 + i * 9.6, y + 56, 7, 2.6, lessonDone(g.save, l.id) ? 1 : 0, C.green));
      r.text('Play the tutorial', x + w / 2, y + 63, { c: C.dim, size: 7, align: 'center', max: w - 12 });
    });
  },
  draw(g, r) {
    const t = this.t, a = accent(), on = WHITE, { ctx } = r;
    night(r);
    // the poster half: a wall of light in your colour, and the striker about to hit it
    ctx.save();
    ctx.beginPath(); ctx.moveTo(270, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(206, H); ctx.clip();
    ctx.fillStyle = shade(ctx, 0, H, [a, mixed(a, '#0a1022', 0.6)]); ctx.fillRect(200, 0, 280, H);
    rays(r, 372, 120, t, WHITE, { alpha: 0.09, n: 14 });
    ctx.globalAlpha = 0.16;
    slab(r, 372, 0, 200, H, '#050914', { l: 62 });
    ctx.globalAlpha = 0.5; ctx.fillStyle = shade(ctx, 200, 70, ['rgba(5,9,20,0)', '#050914']); ctx.fillRect(200, 200, 280, 70); // he stands on something
    ctx.restore();
    ctx.fillStyle = shade(ctx, 0, H, UI.gold); ctx.beginPath(); ctx.moveTo(268, 0); ctx.lineTo(272, 0); ctx.lineTo(208, H); ctx.lineTo(204, H); ctx.fill();
    const swing = (t % 2.6) / 2.6, run = swing < 0.62, back = swing < 0.72; // runs up, swings back, strikes
    const sx = 346 + (run ? Math.sin(swing * 5) * 6 : 0), kitS = 14.5;
    ctx.save();
    ctx.translate(sx, 178);
    ctx.scale(kitS, kitS);
    sprite(r, 0, 0, homeKit(), { pose: run ? 'run' : back ? 'wind' : 'kick', age: (swing - (back ? 0.62 : 0.72)) * 2.6, frame: Math.floor(t * 12), dir: 1, noShadow: true });
    ctx.restore();
    const fly = back ? 0 : (swing - 0.72) / 0.28;
    const bx = 418 + fly * 130, by = 246 - fly * 150, bs = 20 + fly * 14;
    football(r, bx, by, bs / 2, t * (back ? 5 : 14));
    display(r, 'Rogue', 14, 3, 49, { fill: ['#ffffff', '#b9ccff'], slant: -0.2 });
    display(r, 'Strikers', 10, 48, 53, { slant: -0.2 });
    if (this.ask) {
      const o = this.saved.run;
      r.text('You have a run in progress', 12, 113, { size: 11, bold: true });
      r.text(`Level ${o.level}, stage ${o.stageIdx + 1}, ${o.matchesWon} won. Only one run can be saved.`, 12, 129, { c: C.dim, size: 7.5, max: 190 });
    }
    this.list.draw(r);
    if (!this.ask) this.drawOffer(g, r);
    const l = levelOf(g.save.level || 1), s = g.save;
    r.text(`Level ${l.id}`, W - 10, 8, { c: on, size: 16, bold: true, align: 'right' });
    r.text(sent(l.name), W - 10, 27, { c: on, size: 9, align: 'right' });
    r.text(`Seed ${this.seedText || 'random'}`, 12, 238, { size: 8.5, bold: true });
    if (!isTouch()) r.text('type digits to choose one', 86, 238.5, { c: C.dim, size: 7.5 });
    r.text(s.runs ? `Best run ${s.best} wins, ${s.clears} cups from ${s.runs} runs` : 'Turn-based football roguelike', 12, 252, { c: C.dim, size: 8 });
  },
};

// ---- tutorial: the lessons and what they pay ---------------------------------------------------

export const lessons = {
  still: true,
  enter(g) {
    g.run = null; // coming back from a lesson
    g.m = null;
    this.t = 0;
    const items = LESSONS.map((l, i) => ({ id: l.id, text: `${i + 1}. ${l.name}`, right: lessonDone(g.save, l.id) ? 'Done' : `+${l.fame} Fame`, rightColor: lessonDone(g.save, l.id) ? D.green : D.gold, rightW: 60 }));
    this.list = new List({ x: 12, y: 46, w: 230, rows: items.length, rowH: 24, size: 12, items });
    this.list.idx = Math.max(0, LESSONS.findIndex((l) => !lessonDone(g.save, l.id)));
  },
  touch: () => [['back', 'Back']],
  event(g, ev) {
    const res = this.list.handle(ev);
    if (res?.cancel) { g.go('title'); return; }
    if (res?.ok === undefined) return;
    audio.play('ok');
    g.go('match', { tutorial: true, lesson: this.list.items[res.ok].id });
  },
  update(g, dt) { this.t += dt; },
  draw(g, r) {
    const left = lessonsLeft(g.save).length, done = LESSONS.length - left, l = LESSONS[this.list.idx], paid = lessonDone(g.save, l.id);
    header(r, 'Tutorial', left ? 'Every lesson pays Fame the first time you finish it.' : 'All lessons done. You can play them again whenever you like.');
    this.list.draw(r);
    panel(r, 266, 46, 202, 142, { cut: 10, shadow: 3, top: C.gold });
    r.text(l.name, 284, 58, { c: WHITE, size: 15, bold: true, max: 184 });
    r.wrap(l.desc, 40).forEach((t, i) => r.text(t, 284, 80 + i * 11, { c: D.dim, size: 9, max: 184 }));
    display(r, paid ? 'Done' : `+${l.fame}`, 286, 108, 36, { fill: paid ? UI.green : UI.gold });
    if (!paid) r.text('Fame', 286 + (l.fame > 9 ? 58 : 42), 126, { c: D.gold, size: 12, bold: true });
    r.text('{ok}: start this lesson', 284, 166, { c: WHITE, size: 9, bold: true });
    // the way to the bonus
    r.text(left ? `${done} of ${LESSONS.length} lessons` : 'Bonus earned', 12, 199, { size: 11, bold: true });
    LESSONS.forEach((o, i) => gauge(r, 12 + i * 39, 215, 36, 5, lessonDone(g.save, o.id) ? 1 : 0));
    r.text(`All ${LESSONS.length}: +${ALL_LESSONS} Fame on top`, 268, 199, { size: 11, bold: true, c: left ? C.gold : C.green });
    r.text('Spend Fame in the club: new players, relics and upgrades.', 268, 214, { c: C.dim, size: 8, max: 204 });
    r.text(`You have ${g.save.fame} Fame`, 12, 236, { size: 9, bold: true });
    r.text('{back}: back', W - 12, 256, { c: C.dim, size: 7, align: 'right' });
  },
};

export const help = {
  still: true,
  event(g, ev) {
    if (ev.type === 'click' || (ev.type === 'key' && (ev.action === 'ok' || ev.action === 'cancel'))) g.go('title');
  },
  draw(g, r) {
    header(r, 'How to play', 'Beat the boss of all five stages. Lose one match and the run is over.');
    const blocks = [
      ['On the map', 'Pick a path. A win pays coins, an elite also a relic, a boss a pack of players and a perk. Training lifts a stat or a curse. A wager is a bet on how you win. The Black Market is half price, but cursed.'],
      ['On the pitch', 'Run with the ball. A defender who stays close to you starts a face-off: dribble, pass, one-two, shoot or a skill. The menu opens with {menu} at any time.'],
      ['Without the ball', 'Tackle beats a dribble, intercept beats a pass, block beats a shot. For a ball in your box the keeper comes out or waits.'],
      ['In the box', 'A pass or one-two arrives high (header, volley) or low (first time, dummy), and can be passed on at once. Some skills and players are made for one of them.'],
      ['Stats and Guts', 'Speed multiplies Dribble and Tackle, Power Shot and Block, Technique Pass and Intercept. Actions cost Guts, skills a lot. Tired players are weak.'],
      ['Your squad', 'Pick a formation and a tendency for each player. Out of position means weaker stats. Two or four of a tag give a team bonus. The shop sells bigger formations and bench seats.'],
      ['Skills', 'Four slots per player. Epics have 2 signature skills and legendaries 4: they bring one, a Skill Coach teaches the rest. Ranks go from C to UR: commons learn up to A, rares S, epics SS, legendaries UR. Repeat a shot skill and they learn to stop it.'],
      ['Shop', 'Always open, on the map and before a match: players and packs, formations, relics and perks, skills. New stock replaces what you have not bought; what you bought is sold out until you beat the boss. Choosing a path makes new stock cheap again.'],
      ['Between runs', 'The run is saved after every step: close the game and Continue later. Runs earn Fame to spend in the Club. Clearing a level opens the next one and its kit.'],
      ['Daily run', 'One seed a day for everyone, with one relic and one curse. Every try is ranked.'],
    ];
    const at = [42, 42];
    for (const x of [6, 238]) panel(r, x, 38, 228, 208, { shadow: 0, tone: 'rgba(16,25,50,0.72)', edge: LINE });
    blocks.forEach(([h, txt], i) => {
      const x = 12 + (i % 2) * 232, y = at[i % 2], lines = r.wrap(txt, 71);
      at[i % 2] += 16 + lines.length * 8.4;
      r.text(h, x, y, { size: 10.5, bold: true, c: C.gold });
      lines.forEach((l, k) => r.text(l, x, y + 12.5 + k * 8.4, { size: 7.8, max: 216 }));
    });
    TAG_LIST.forEach((t, i) => { iconTile(r, t.id, 12 + i * 72, 251, 13, t.color); r.text(t.name, 29 + i * 72, 253, { size: 8, bold: true }); });
    r.text('{tap}: back', W - 12, 258, { c: C.dim, size: 7, align: 'right' });
  },
};

// ---- difficulty level ------------------------------------------------------------------------
// One card per level with its kit. Locked levels show a dark silhouette and how to open them.

const LOCKED_KIT = { main: '#2a3659', alt: '#2a3659', pattern: 'plain', shorts: '#222d4c', socks: '#2a3659' };
const LOCKED_LOOK = shadowOf('#222d4c');

function padlock(r, x, y) {
  r.circle(x, y - 3, 4, '#c2cce4', false);
  r.rect(x - 6, y - 1, 12, 9, '#0a1022'); r.rect(x - 5, y, 10, 7, '#c2cce4'); r.rect(x - 0.8, y + 2, 1.6, 3, '#0a1022');
}

function bigKit(r, x, y, kit, t, { locked = false, run = false, k = 4 } = {}) {
  r.ctx.save();
  r.ctx.translate(x, y);
  r.ctx.scale(k, k);
  sprite(r, 0, 0, locked ? LOCKED_KIT : kit, { pose: run ? 'run' : 'stand', frame: Math.floor(t * 8), noShadow: true, ...(locked ? { look: LOCKED_LOOK } : {}) });
  r.ctx.restore();
}

const inPlay = (ev) => ev.x >= PLAY.x && ev.x < PLAY.x + PLAY.w && ev.y >= PLAY.y && ev.y < PLAY.y + PLAY.h;
const PLAY = { x: 350, y: 243, w: 118, h: 21 };
export const level = {
  touch: () => [['back', 'Back']],
  enter(g, data) {
    this.seed = data.seed;
    this.t = 0;
    this.open = g.save.maxLevel || 1;
    this.armed = null;
    this.sel = Math.min(g.save.level || 1, this.open) - 1;
  },
  box: (i) => { const step = 465 / LEVELS.length; return { x: 12 + i * (457 / LEVELS.length), y: 36, w: step - 5, h: 88 }; },
  update(g, dt) { this.t += dt; },
  start(g) {
    const n = this.sel + 1;
    if (n > this.open) { audio.play('error'); return; }
    audio.play('ok');
    g.save.level = n;
    writeSave(g.save);
    g.run = newRun(this.seed, metaFor(g.save), n);
    g.go('starter');
  },
  event(g, ev) {
    const N = LEVELS.length;
    if (ev.type === 'key') {
      if (ev.action === 'left' || ev.action === 'right') { this.sel = (this.sel + (ev.action === 'left' ? N - 1 : 1)) % N; audio.play('move'); }
      else if (ev.action === 'ok') this.start(g);
      else if (ev.action === 'cancel') { audio.play('cancel'); g.go('title'); }
    } else if (ev.type === 'click') {
      const i = LEVELS.findIndex((_, k) => { const b = this.box(k); return ev.x >= b.x && ev.x < b.x + b.w && ev.y >= b.y && ev.y < b.y + b.h; });
      if (inPlay(ev)) { this.start(g); return; }
      if (i < 0) return;
      const same = i === this.sel;
      if (!same) { this.sel = i; audio.play('move'); }
      if (confirms(this, i, ev) && (same || ev.touch)) this.start(g);
    }
  },
  draw(g, r) {
    header(r, 'Choose your level');
    r.text(`Seed ${this.seed}`, W - 12, 14, { c: C.dim, align: 'right' });
    LEVELS.forEach((l, i) => {
      const b = this.box(i), on = i === this.sel, locked = l.id > this.open, cx = b.x + b.w / 2, y = b.y - (on ? 4 : 0), h = b.h + (on ? 4 : 0);
      const col = accentOf(l.kit), box = { x: b.x, y, w: b.w, h };
      plate(r, box, { lit: on, off: locked, name: `level ${i}`, lift: 0, tone: locked ? null : [mixed(col, '#ffffff', 0.08), mixed(col, '#0a1022', on ? 0.35 : 0.62)] }, () => {
        r.text(l.id, b.x + 6, y + 3, { c: locked ? FAINT : WHITE, size: 20, bold: true });
        bigKit(r, cx + 5, b.y + 56, l.kit, this.t, { locked, run: on && !locked });
        if (locked) { padlock(r, cx, b.y + 52); r.text('Locked', cx, b.y + 75, { c: C.dim, size: 7, align: 'center' }); }
      });
    });
    const cur = LEVELS[this.sel], locked = cur.id > this.open;
    display(r, sent(cur.name), 14, 131, 17, { fill: locked ? '#8b9ac0' : ['#ffffff', '#c9d8ff'] });
    r.text(cur.id > 1 ? `Fame and score +${(cur.id - 1) * 15}%` : 'The place to start', W - 12, 137, { c: C.green, bold: true, size: 9, align: 'right' });
    LEVELS.slice(0, cur.id).forEach((l, i) => {
      const y = 152 + i * 11.8, last = l === cur;
      if (last) r.rect(12, y - 0.5, 456, 11, UI.panel[0]);
      r.rect(12, y - 0.5, 3, 11, accentOf(l.kit));
      r.text(l.id, 25, y + 0.5, { bold: true, align: 'center' });
      r.text(l.desc, 34, y + 0.5, { c: last ? C.text : C.dim, bold: last, max: 430 });
    });
    button(r, PLAY, locked ? `Clear level ${cur.id - 1} first` : 'Play this level', { primary: true, disabled: locked, size: 10.5, name: 'play' });
    r.text('Left / Right: choose    {back}: back', 12, 256, { c: C.dim, size: 7.5 });
  },
};

// ---- starter pick ----------------------------------------------------------------------------

export const starter = {
  touch: () => [['back', 'Back']],
  enter(g) {
    this.list = new List({
      x: 12, y: 54, w: 146, rows: 3, rowH: 21, size: 11,
      items: g.run.starters.map((p) => ({ text: p.name })),
    });
  },
  event(g, ev) {
    const res = this.list.handle(ev);
    if (res?.cancel) { if (g.run.daily) g.go('title'); else g.go('level', { seed: g.run.seed }); }
    else if (res?.ok !== undefined) {
      audio.play('ok');
      chooseStarter(g.run, res.ok);
      g.route();
    }
  },
  draw(g, r) {
    header(r, 'Pick a squad', g.run.daily ? `Daily run ${g.run.daily}` : `Seed ${g.run.seed}`);
    levelBadge(r, g.run.level, 134, 31);
    this.list.draw(r);
    const pack = g.run.starters[this.list.idx];
    const co = COACHES[pack.coach];
    iconTile(r, co.id, 12, 124, 26, '#7aff8a', { tip: false });
    r.text('Coach', 44, 122, { c: C.dim, size: 7 });
    r.text(co.name, 44, 131, { bold: true, size: 11, max: 112 });
    wrapped(r, co.desc, 12, 155, 36, C.dim);
    const cu = CURSES[g.run.curses[0]], rl = RELICS[g.run.relics[0]];
    let y = 190;
    const twist = (o, kind, col) => {
      iconTile(r, o.id, 12, y, 22, col, { tip: false });
      r.text(`${kind}: ${o.name}`, 40, y, { bold: true, size: 8.5, c: kind === 'Curse' ? C.red : C.text, max: 118 });
      r.wrap(o.desc, 30).slice(0, 2).forEach((l, i) => r.text(l, 40, y + 10 + i * 8, { c: C.dim, size: 7.5, max: 118 }));
      y += 29;
    };
    if (g.run.daily && rl) twist(rl, 'Relic', '#ff9a3a');
    if (cu) twist(cu, 'Curse', '#ff5a5a');
    hints(r, '{ok}: take this squad    {back}: back');
    pack.players.forEach((p, i) => {
      const x = 170 + (i % 3) * 102, y0 = 8 + Math.floor(i / 3) * 129;
      panel(r, x, y0, 98, 125, { edge: RARITY_EDGE[p.rarity][1], shadow: 3 });
      if (p.edition !== 'base') { r.ctx.save(); r.ctx.globalAlpha = 0.45; editionSheen(r, x + 1, y0 + 1, 96, 123, p.edition, { k: 0.35 }); r.ctx.restore(); }
      drawCard(r, p, x + 7, y0 + 9, 85, { note: true });
      editionFrame(r, x, y0, 98, 125, p.edition);
    });
    const x = 374, y0 = 137;
    panel(r, x, y0, 98, 125, { tone: [mixed(accent(), '#ffffff', 0.1), mixed(accent(), '#0a1022', 0.6)], edge: C.gold, shadow: 3 });
    r.ctx.save(); r.ctx.beginPath(); r.ctx.rect(x + 1, y0, 96, 124); r.ctx.clip();
    pack.players.slice(1).forEach((p, i) => { r.ctx.save(); r.ctx.translate(x + 16 + i * 22, y0 + 98 + (i % 2) * 8); r.ctx.scale(4, 4); sprite(r, 0, 0, homeKit(), { look: lookOf(p), edition: 'base', noShadow: true }); r.ctx.restore(); });
    r.ctx.restore();
    const guts = Math.round(pack.players.reduce((n, p) => n + p.guts, 0) / 5);
    r.text(guts, x + 8, y0 + 5, { size: 22, bold: true });
    r.text('average Guts', x + 8, y0 + 30, { size: 7.5 });
  },
};

// ---- the club (meta progression) --------------------------------------------------------------

const BUY = { x: 266, y: 138, w: 190, h: 24 };
export const club = {
  still: true,
  touch: () => [['back', 'Back']],
  enter(g) {
    this.msg = '';
    this.list = null;
    this.build(g);
  },
  build(g) {
    const save = g.save;
    const items = [{ text: 'Unlock content', disabled: true, header: true }];
    for (const u of UNLOCKS) {
      const owned = save.unlocks.includes(u.id);
      items.push({
        text: named(u.name), right: owned ? 'Owned' : `${u.cost}`, rightColor: owned ? D.green : save.fame < u.cost ? D.red : undefined,
        color: owned ? C.dim : undefined, unlock: u,
      });
    }
    items.push({ text: 'Upgrades', disabled: true, header: true });
    for (const up of UPGRADES) {
      const lvl = upgradeLevel(save, up.id);
      const maxed = lvl >= up.max;
      items.push({
        text: `${named(up.name)} ${lvl}/${up.max}`, right: maxed ? 'Max' : `${up.costs[lvl]}`,
        rightColor: maxed ? D.green : save.fame < up.costs[lvl] ? D.red : undefined, color: maxed ? C.dim : undefined, up,
      });
    }
    if (!this.list) {
      this.list = new List({ x: 12, y: 32, w: 230, rows: 17, rowH: 13.1, size: 8.4, items });
      this.list.idx = 1;
    } else this.list.setItems(items);
  },
  event(g, ev) {
    const press = ev.type === 'click' && ev.x >= BUY.x && ev.x < BUY.x + BUY.w && ev.y >= BUY.y && ev.y < BUY.y + BUY.h;
    const res = press ? { ok: this.list.idx } : this.list.handle(ev);
    if (res?.cancel) { g.go('title'); return; }
    // skip header rows when navigating
    if (this.list.cur?.header) this.list.move(1);
    if (res?.ok === undefined) return;
    const it = this.list.items[res.ok];
    if (it.header) return;
    const r2 = it.unlock ? buyUnlock(g.save, it.unlock.id) : buyUpgrade(g.save, it.up.id);
    this.msg = r2.msg;
    if (r2.ok) { audio.play('coin'); writeSave(g.save); fx.flash('#ffffff', 0.2); } else audio.play('error');
    this.build(g);
  },
  draw(g, r) {
    header(r, 'The club');
    panel(r, W - 88, 3, 82, 19, { shadow: 0, edge: C.gold, cut: 4 });
    star(r.ctx, W - 76, 12.5, 5);
    r.text('Fame', W - 67, 8.5, { c: C.dim, size: 7 });
    r.text(g.save.fame, W - 12, 4.5, { c: C.gold, align: 'right', size: 14, bold: true });
    this.list.draw(r);
    const it = this.list.cur, o = it?.unlock ?? it?.up;
    panel(r, 256, 34, 212, 134, { cut: 10, shadow: 3, top: C.gold });
    if (o) {
      const lvl = it.up ? upgradeLevel(g.save, o.id) : 0, cost = it.up ? o.costs[lvl] : o.cost;
      const done = it.up ? lvl >= o.max : g.save.unlocks.includes(o.id);
      r.text(named(o.name), 266, 48, { size: 16, bold: true, max: 192 });
      wrapped(r, o.desc, 266, 72, 46, C.text);
      if (it.up) for (let i = 0; i < o.max; i++) gauge(r, 266 + i * 18, 112, 15, 4.4, i < lvl ? 1 : 0);
      if (done) r.text(it.up ? 'Fully upgraded' : 'Already yours', 266, 146, { size: 12, bold: true, c: C.green });
      else button(r, BUY, cost > g.save.fame ? `${cost - g.save.fame} Fame short` : 'Buy', { primary: true, disabled: cost > g.save.fame, sub: `${cost} Fame`, size: 11 });
    }
    if (this.msg) r.text(sent(this.msg), 256, 178, { bold: true, size: 9, max: 212, c: C.gold });
    r.text('Every run pays Fame', 256, 194, { bold: true });
    wrapped(r, '5 a win, 15 a boss, 1 for every 2 goals, 60 for winning the cup. Each level above the first adds 15%.', 256, 205, 48, C.dim);
    hints(r, '{ok}: buy    {back}: back');
  },
};

// ---- end of run ------------------------------------------------------------------------------

export const end = {
  enter(g) {
    this.won = g.run.phase === 'won';
    this.fame = settleRun(g.save, g.run);
    this.score = recordScore(g.save, g.run, dateKey(new Date()));
    writeSave(g.save);
    writeRun(null); // paid out: nothing left to continue
    this.t = 0;
    audio.play(this.won ? 'win' : 'lose');
    if (this.won) { fx.confetti(W / 2, 40); fx.confetti(100, 60); fx.confetti(380, 60); }
  },
  update(g, dt) {
    this.t += dt;
    if (this.won && Math.random() < dt * 1.5) fx.confetti(40 + Math.random() * 400, 30);
  },
  event(g, ev) {
    if (ev.type === 'click' || (ev.type === 'key' && ev.action === 'ok')) g.go('title');
  },
  draw(g, r) {
    const run = g.run, won = this.won, stage = STAGES[Math.min(run.stageIdx, STAGES.length - 1)], a = accent(), { ctx } = r, k = pop(this.t, 0.4);
    night(r, won ? '#d99a1c' : '#7a2030');
    if (won) rays(r, 118, 96, this.t, C.gold, { alpha: 0.12, n: 16 });
    display(r, won ? 'Champions!' : 'Run over', 14, 6, 40, { fill: won ? UI.gold : ['#ffffff', '#ff9c8c'], k: 0.8 + 0.2 * k });
    r.text(won ? 'Every boss beaten. The Crown Cup is yours.' : `Out in ${named(stage.name)}, stage ${run.stageIdx + 1} of 5.`, 15, 51, { c: C.dim, size: 9.5 });
    r.text(`${run.daily ? `Daily ${run.daily}, try ${this.score.attempt}` : `Seed ${run.seed}`}`, W - 42, 10, { c: C.dim, align: 'right' });
    levelBadge(r, run.level, W - 36, 9);
    // the photo
    panel(r, 12, 68, 212, 126, { tone: won ? [mixed(a, '#ffffff', 0.15), mixed(a, '#0a1022', 0.45)] : ['#2a3352', '#0f1730'], edge: won ? C.gold : UI.edge, cut: 10, shadow: 3 });
    ctx.save();
    ctx.beginPath(); ctx.rect(13, 69, 210, 124); ctx.clip();
    if (won) rays(r, 118, 120, this.t, WHITE, { alpha: 0.14, len: 200 });
    r.rect(13, 172, 210, 22, 'rgba(5,9,20,0.35)');
    const team = startersOf(run), gap = 168 / (team.length - 1);
    team.forEach((p, i) => {
      ctx.save();
      ctx.translate(34 + i * gap, 156 + (i % 2) * 5 - (won ? Math.abs(Math.sin(this.t * 5 + i)) * 10 : 0));
      ctx.scale(5, 5);
      sprite(r, 0, 0, p.pos === 'GK' ? keeperKit() : homeKit(), { pose: won ? 'cheer' : 'stand', look: lookOf(p), noShadow: true });
      ctx.restore();
    });
    ctx.restore();
    [[run.matchesWon, 'wins'], [`${run.bossesWon}/5`, 'bosses'], [run.goals, 'goals']].forEach(([v, word], i) => {
      const x = 12 + i * 71.5;
      panel(r, x, 201, 69, 31, { cut: 4, shadow: 1.5 });
      const w = r.text(v, x + 8, 206, { size: 17, bold: true, measure: true });
      r.text(word, x + w + 12, 214, { c: C.dim });
    });
    // the numbers
    panel(r, 236, 26, 118, 206, { cut: 10, shadow: 3, top: C.gold });
    display(r, Math.round(this.score.score * opened(this.t - 0.2, 0.9)), 295, 36, 32, { align: 'center' });
    r.text('points', 295, 70, { c: C.dim, align: 'center' });
    r.text(this.score.rank ? `Number ${this.score.rank} on ${run.daily ? "today's" : 'your'} board` : 'Outside the top 10', 295, 80, { c: this.score.rank ? C.green : C.dim, align: 'center', bold: !!this.score.rank, max: 104 });
    const f = this.fame;
    const rows = [['Wins', f.matches], ['Bosses', f.bosses], ['Goals', f.goals], ['Cup won', f.clear], [`Level ${run.level}`, f.level]].filter(([, v]) => v);
    r.rect(246, 98, 98, 0.8, LINE);
    rows.forEach(([word, v], i) => { r.text(word, 246, 104 + i * 12, { c: C.dim }); r.text(`+${v}`, 344, 104 + i * 12, { align: 'right', bold: true }); });
    r.rect(246, 170, 98, 0.8, LINE);
    star(ctx, 252, 187, 5.5);
    r.text('Fame', 262, 182, { bold: true, size: 10 });
    r.text(`+${f.total}`, 344, 177, { c: C.gold, size: 18, bold: true, align: 'right' });
    r.text(`${g.save.fame} to spend in the club`, 295, 210, { c: C.green, size: 8, align: 'center', max: 104 });
    if (this.fame.newLevel) {
      const l = levelOf(this.fame.newLevel), col = accentOf(l.kit);
      panel(r, 364, 26, 104, 206, { tone: [mixed(col, '#ffffff', 0.15), mixed(col, '#0a1022', 0.6)], edge: C.gold, cut: 10, shadow: 3 });
      display(r, `Level ${l.id}`, 416, 36, 20, { align: 'center' });
      r.text(`${sent(l.name)} is open`, 416, 62, { align: 'center', max: 92, bold: true });
      bigKit(r, 416, 180, l.kit, this.t, { run: true, k: 8 });
    } else {
      panel(r, 364, 26, 104, 206, { cut: 10, shadow: 3 });
      heading(r, 'You carried', 372, 34, 88, { size: 9 });
      ownedTiles(r, run, 373, 50, { size: 18, gap: 3.5, perRow: 4, max: 27 });
    }
    button(r, { x: 364, y: 240, w: 104, h: 22 }, 'Back to the title', { primary: true, focus: true, size: 10 });
    hints(r, '{tap}: continue');
  },
};
