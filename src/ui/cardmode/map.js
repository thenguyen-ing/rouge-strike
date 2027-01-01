// Card mode: the map of a stage. The same sheet as in the main game (screens_map.js), with its own board beside it: who waits there, and your team.
import { map as sheet } from '../screens_map.js';
import { view, W } from '../renderer.js';
import { C, UI, COAL } from '../theme.js';
import { panel, button, gauge, heading, banner, popup, veil } from '../chrome.js';
import { posTag } from '../cards.js';
import { enter as comes, pop } from '../motion.js';
import { coin, KIND_COLOR } from '../common.js';
import { drawIcon, iconTile } from '../icons.js';
import { isTouch } from '../device.js';
import { audio } from '../../audio.js';
import { STAGES, SKILLS } from '../../data/cardmode.js';
import { BOSS_SKILLS } from '../../data/cardbosses.js';
import { rivalAt, bossOf } from '../../engine/cardmode/rivals.js';
import * as R from '../../engine/cardmode/run.js';
import { drawCard, heart, mug } from './art.js';
import { keep, ahead } from './kept.js';
import { general, faces } from './people.js';

const LABEL = { match: 'Match', elite: 'Elite', boss: 'Boss', lab: 'Skill coach', rest: 'Training', event: 'Event' };
const TEXT = { lab: 'Choose 1 of 3 skills and teach it to one of your players.', rest: 'Make a plain card gold, or change the suit of three cards.', event: 'Nobody knows. There is always more than one way to answer.' };
const PRIZE = { match: 'a gold card', elite: 'a gold card, a skill', boss: 'two gold cards, a skill' };
const EXIT = { x: 320, y: 5, w: 34, h: 15 }, BOSS = { x: 234, y: 17, w: 72, h: 15 };

export const cardMap = Object.assign(Object.create(sheet), {
  open(run, does) { this.run = run; this.does = does; this.bossPage = null; this.met = new Map(); this.soon = null; sheet.enter.call(this, null); },
  // who waits at a place: thrown with dice of his own, so once for a place is enough (the board asks in every frame)
  rivalOf(n) { const key = `${this.run.stageIdx} ${n.id}`; if (!this.met.has(key)) this.met.set(key, rivalAt(this.run, n)); return this.met.get(key); },
  // the page about the boss of this stage: by itself when the stage begins (user's design: you know from the start what you grow for), then with the button
  showBoss() { this.bossPage = this.rivalOf(this.run.map.floors.flat().find((n) => n.kind === 'boss') ?? Object.values(this.run.map.byId).find((n) => n.kind === 'boss')); this.pageAt = this.t; },
  touch: () => [['back', 'Deck']],
  runOf() { return this.run; },
  nodes() { return R.openNodes(this.run); },
  label: (kind) => LABEL[kind],
  ground: () => 'Boss',
  toShop() { audio.play('ok'); this.does.shop(); },
  toSquad() { this.toShop(); },
  manOf: (run) => general(run.seats[4].skill, 0).p,
  go(g, node) { audio.play('node'); R.goTo(this.run, node.id); this.does.go(); },
  event(g, ev) {
    if (this.bossPage) { if (ev.type === 'click' || (ev.type === 'key' && !ev.repeat && ['ok', 'cancel'].includes(ev.action))) { audio.play('ok'); this.bossPage = null; } return; }
    if ((ev.type === 'click' && ev.x >= BOSS.x && ev.x < BOSS.x + BOSS.w && ev.y >= BOSS.y - 3 && ev.y < BOSS.y + BOSS.h + 2) || (ev.type === 'char' && ev.key.toLowerCase() === 'b')) { audio.play('ok'); this.showBoss(); return; }
    if (ev.type === 'click' && ev.x >= EXIT.x && ev.x < EXIT.x + EXIT.w && ev.y < EXIT.y + EXIT.h + 3) { audio.play('ok'); this.does.exit(); return; }
    sheet.event.call(this, g, ev);
  },
  drawTitle(g, r, stage) {
    const { run } = this, w = 312;
    r.rect(view.x0, 0, w - view.x0, 36, UI.page); r.rect(view.x0, 35, w - view.x0, 1, COAL);
    const end = banner(r, stage.name, 13, 3, 16, { max: 170 }) + 10;
    r.text(`Stage ${run.stageIdx + 1} of ${STAGES.length}`, end, 5, { size: 8, bold: true });
    STAGES.forEach((_, i) => gauge(r, end + i * 13, 19, 10.5, 3, i <= run.stageIdx ? 1 : 0, i < run.stageIdx ? COAL : UI.main));
    r.text(`${run.won} won`, w - 8, 5, { c: C.dim, size: 7.5, align: 'right' });
    button(r, BOSS, bossOf(run).name, { size: 7.4, icon: (p, x, y, z) => drawIcon(p, 'node_boss', x, y, z), name: 'the boss' });
  },
  draw(g, r) {
    const { run } = this, boss = bossOf(run), stage = { ...STAGES[run.stageIdx], boss: { name: boss.name, face: general(boss.skills[boss.captain], 1).p } }, { av, shown } = this.drawSheet(g, r, stage), T = (s, x, y, o = {}) => r.text(s, x, y, { size: 7.8, ...o });
    button(r, EXIT, 'Exit', { size: 7.6, name: 'exit' });
    for (let i = 0; i < run.hp; i++) heart(r.ctx, 366 + i * 11, 13, 4.6, UI.main);
    coin(r, 446, 13, 6); T(run.coins, W - 9, 7, { bold: true, size: 12, align: 'right' });
    if (shown) this.drawPlace(r, shown, av);
    const n = run.next ?? {}, sign = (v) => (v > 0 ? `+${v}` : v), next = [n.you && `you ${sign(n.you)} cards`, n.foe && `they ${sign(n.foe)} cards`, n.hp && `their goal ${n.hp} HP`].filter(Boolean).join(', '), gold = R.deckOf(run).filter((c) => c.rare).length;
    keep(r, `team ${run.seats.map((s) => [s.skill, ...s.learned])} ${next} ${gold} ${run.curses.length}`, { x: 320, y: 176, w: 156, h: 64 }, 1, (q, b) => {
      const p = q.ctx; p.save(); p.translate(b.x - 320, b.y - 176); heading(q, 'Your team', 320, 178, 154, { size: 8 });
      run.seats.forEach((s, i) => [s.skill, ...s.learned].forEach((k, j) => drawIcon(q, SKILLS[k].icon, 320 + i * 31.4 + j * 9.6, 214, 9)));
      q.text(next ? `Next match: ${next}` : `${gold} gold cards in a deck of ${40 + run.curses.length}${run.curses.length ? `, ${run.curses.length} ${run.curses.length === 1 ? 'curse' : 'curses'}` : ''}`, 320, 228.5, { size: 7.8, c: next ? C.red : C.dim, bold: !!next, max: 154 }); p.restore();
    });
    run.seats.forEach((s, i) => mug(r, general(s.skill, 0), 320 + i * 31.4, 190, 22));
    button(r, { x: 320, y: 243, w: 154, h: 21 }, 'Deck and shop', { focus: this.over === 'shop' || this.over === 'squad', sub: isTouch() ? '' : '{menu}', size: 9.4, name: 'map shop' });
    if (this.bossPage) this.drawBossPage(r);
    this.soon ??= faces(R.deckOf(run), 0).map((c) => () => drawCard(r, c, { x: 0, y: 0, w: 31, h: 41 })); if (Math.abs(this.scroll.at - this.scroll.to) < 0.5) ahead(r, this.soon); // the deck, before you open it
  },
  drawBossPage(r) {
    const f = this.bossPage, x = 26, step = f.rules.length > 3 ? 27 : 31, T = (s, a, b, o = {}) => r.text(s, a, b, { size: 7.8, ...o });
    veil(r, 1);
    popup(r, 12, 8, 456, 254, comes(this.t - this.pageAt, 0.2), () => {
      mug(r, general(f.skills[f.captain], 1), x, 18, 46, true); T(`The boss of the ${STAGES[this.run.stageIdx].name}`, x + 56, 19, { c: C.red, bold: true }); T(f.name, x + 56, 29, { bold: true, size: 17, max: 220 });
      for (let i = 0; i < f.hp; i++) heart(r.ctx, x + 61 + i * 11.5, 56, 4.8, UI.main); T(`${f.formation}, keeps ${Math.min(f.cap, f.hp)} cards`, x + 66 + f.hp * 11.5, 52, { c: C.dim });
      f.rules.forEach((id, i) => {
        const b = BOSS_SKILLS[id], y = 72 + i * step; panel(r, x, y, 428, step - 3, { tone: '#fdf1e2', edge: COAL, cut: 5, shadow: 1.4 }); drawIcon(r, b.icon, x + 6, y + 4, 20);
        T(b.name, x + 33, y + 4, { bold: true, size: 9.4, c: C.red }); T(b.text, x + 33, y + step - 14.5, { max: 388, size: 8 });
      });
      const y = 76 + f.rules.length * step, n = f.skills.length, w = 428 / n;
      f.skills.forEach((s, i) => {
        const m = general(s, 1), X = x + i * w; mug(r, m, X, y, 20, true); posTag(r, m.pos, X + 23, y + 1, { w: 14, h: 7.4 }); T(m.short, X + 23, y + 10, { bold: true, size: 7.6, max: w - 27 });
        [s, ...f.learned[i]].slice(0, 2).forEach((k, q) => { drawIcon(r, SKILLS[k].icon, X, y + 24 + q * 11, 10); T(SKILLS[k].name, X + 12, y + 25.4 + q * 11, { size: 6.8, max: w - 15 }); });
      });
      T('Nobody can learn what stands in red. What you pick on the way is your answer to it.', x, 241, { c: C.dim, max: 330 }); T('{ok}: go on', 454, 241, { c: UI.main, bold: true, align: 'right', size: 8.4 });
    });
  },
  drawPlace(r, n, av) {
    const X = 320, x = X + 8, can = av.includes(n), done = this.run.visited.includes(n.id), f = R.FIGHTS.includes(n.kind) ? this.rivalOf(n) : null;
    if (this.about !== n.id) { this.about = n.id; this.since = this.t; }
    const k = pop(this.t - this.since, 0.24);
    keep(r, `place ${this.run.seed} ${this.run.stageIdx} ${n.id} ${can} ${done}`, { x: X, y: 28, w: 154, h: 143 }, 5, (q, b) => { q.ctx.save(); q.ctx.translate(b.x - X, b.y - 28); this.paintPlace(q, n, f, { can, done }); q.ctx.restore(); });
    iconTile(r, `node_${n.kind}`, x + 11 - 11 * k, 36 + 11 - 11 * k, 22 * k, KIND_COLOR[n.kind], { tip: false });
    f?.skills.forEach((s, i) => mug(r, general(s, 1), x + i * 27.8, 77, 18, true));
    this.playKey(r, { can, done, fight: !!f });
  },
  // the board without what moves (the icon, the button) and without the faces, which come one by one: kept as a picture
  paintPlace(r, n, f, { can, done }) {
    const X = 320, x = X + 8, w = 138, color = KIND_COLOR[n.kind], T = (s, a, b, o = {}) => r.text(s, a, b, { size: 7.8, ...o });
    panel(r, X, 28, 154, 143, { cut: 9, shadow: 3, top: color });
    T(f ? f.name : LABEL[n.kind], x + 28, 35, { size: 12, bold: true, max: w - 28 });
    T(done ? 'Already done' : can ? 'Open to you' : 'Not yet', x + 28, 50, { c: can ? C.green : C.dim, bold: can, size: 7.5 });
    if (f) {
      for (let i = 0; i < f.hp; i++) heart(r.ctx, x + 5 + i * 10.6, 69, 4.4, UI.main);
      T(`${f.formation}, keeps ${Math.min(f.cap, f.hp)}`, x + w, 64.6, { c: C.dim, align: 'right' });
      f.skills.forEach((s, i) => { const a = x + i * 27.8; [s, ...f.learned[i]].forEach((k, q) => drawIcon(r, SKILLS[k].icon, a + q * 8.6, 96, 8.4)); });
      const gold = Object.keys(f.golds).length;
      if (f.rules.length) f.rules.forEach((id, i) => { const X = x + (i % 2) * 70, Y = 107 + Math.floor(i / 2) * 9.6; drawIcon(r, BOSS_SKILLS[id].icon, X, Y, 9); T(BOSS_SKILLS[id].name, X + 11, Y + 1, { c: C.red, bold: true, size: 6.8, max: 58 }); }); else T(gold ? `${gold} gold cards in their deck` : 'A plain deck', x, 110);
      T(`You win ${PRIZE[n.kind]}, ${R.PAY[n.kind]} coins`, x, 128, { c: C.dim, size: 7.4, max: w });
    } else {
      r.wrap(TEXT[n.kind], 36).forEach((t, i) => T(t, x, 68 + i * 9.4, { size: 8.2, max: w }));
      T('Leads to', x, 130.5, { c: C.dim, size: 7.5 }); n.next.forEach((id, i) => { const q = this.run.map.byId[id].kind; iconTile(r, `node_${q}`, x + 38 + i * 17, 127.5, 14, KIND_COLOR[q]); });
    }
  },
});
