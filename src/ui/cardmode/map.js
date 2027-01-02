// Card mode: the map of a stage. Scrolling, places, paths and what a tap does are those of the main game (screens_map.js); how it looks is done here with brush
// and ink, and the board beside it says who waits there. map_draw.js: the sheet itself.
import { map as sheet } from '../screens_map.js';
import { view } from '../renderer.js';
import { enter as comes, pop, reduced } from '../motion.js';
import { drawIcon } from '../icons.js';
import { audio } from '../../audio.js';
import { STAGES, SKILLS } from '../../data/cardmode.js';
import { BOSS_SKILLS } from '../../data/cardbosses.js';
import { rivalAt, bossOf } from '../../engine/cardmode/rivals.js';
import * as R from '../../engine/cardmode/run.js';
import { drawCard, heart, mug } from './art.js';
import { ahead } from './kept.js';
import { general, faces } from './people.js';
import { purse, board, over } from './frame.js';
import { shade, framed, POSE } from './pages.js';
import { mapDraw, KIND } from './map_draw.js';
import { N, txt, lines, plate, key, hexa } from './ink.js';

export const LABEL = { match: 'Match', elite: 'Elite', boss: 'Boss', lab: 'Skill coach', rest: 'Training', event: 'Event' };
const TEXT = { lab: 'Choose 1 of 3 skills and teach it to one of your players.', rest: 'Make a plain card special, or change the suit of three cards.', event: 'Nobody knows. There is always more than one way to answer.' };
const PRIZE = { match: 'a special card', elite: 'a special card, a skill', boss: 'two special cards, a skill' };
const EXIT = () => ({ x: 258, y: 1, w: 50, h: 34 }), BOSS = { x: 168, y: 1, w: 86, h: 34 }, KEYS = { play: { x: 322, y: 134, w: 152, h: 38 }, shop: { x: 322, y: 227, w: 152, h: 39 }, squad: { x: -999, y: 0, w: 0, h: 0 } };
const inside = (e, b) => e.x >= b.x && e.x < b.x + b.w && e.y >= b.y && e.y < b.y + b.h;

export const cardMap = Object.assign(Object.create(sheet), mapDraw, {
  keys: KEYS,
  open(run, does) { this.run = run; this.does = does; this.bossPage = null; this.met = new Map(); this.soon = null; sheet.enter.call(this, null); },
  // who waits at a place: thrown with dice of his own, so once for a place is enough (the board asks in every frame)
  rivalOf(n) { const id = `${this.run.stageIdx} ${n.id}`; if (!this.met.has(id)) this.met.set(id, rivalAt(this.run, n)); return this.met.get(id); },
  // the page about the boss of this stage: by itself when the stage begins (user's design: you know from the start what you grow for), then with the button
  showBoss() { this.bossPage = this.rivalOf(this.run.map.floors.flat().find((n) => n.kind === 'boss') ?? Object.values(this.run.map.byId).find((n) => n.kind === 'boss')); this.pageAt = this.t; },
  touch: () => [],
  runOf() { return this.run; },
  nodes() { return R.openNodes(this.run); },
  label: (kind) => LABEL[kind],
  toShop() { audio.play('ok'); this.does.shop(); },
  toSquad() { this.toShop(); },
  manOf: (run) => general(run.seats[4].skill, 0).p,
  go(g, node) { audio.play('node'); R.goTo(this.run, node.id); this.does.go(); },
  event(g, ev) {
    if (this.bossPage) { if (ev.type === 'click' || (ev.type === 'key' && !ev.repeat && ['ok', 'cancel'].includes(ev.action))) { audio.play('ok'); this.bossPage = null; } return; }
    if ((ev.type === 'click' && inside(ev, BOSS)) || (ev.type === 'char' && ev.key.toLowerCase() === 'b')) { audio.play('ok'); this.showBoss(); return; }
    if (ev.type === 'click' && inside(ev, EXIT())) { audio.play('ok'); this.does.exit(); return; }
    sheet.event.call(this, g, ev);
  },
  paintKey(r, label, { primary, off, focus }) { key(r.ctx, { ...this.keys.play, label, hot: primary && !off, off, tone: 'navy' }, focus, reduced() ? 0 : this.t); },
  drawTitle(r, stage) {
    const { ctx } = r, { run } = this; plate(ctx, view.x0 - 20, -6, 312 - view.x0 + 20, 42, { l: 0, r: 0, fill: ['#1d2a58', N.navy] });
    txt(ctx, stage.name, 10, 20, 18, { italic: 1, line: 3.4, max: 124 }); STAGES.forEach((_, i) => { plate(ctx, 11 + i * 20, 24, 17, 6, { l: 2, r: 2, fill: i < run.stageIdx ? N.good : i === run.stageIdx ? N.gold : '#33457c' }); }); txt(ctx, `${run.won} won`, 74, 30.5, 11, { c: N.dim });
    key(ctx, { ...BOSS, label: bossOf(run).name, size: 11.5 }, over(BOSS)); const E = EXIT(); key(ctx, { ...E, label: 'Exit', tone: 'navy', size: 13 }, over(E));
  },
  draw(g, r) {
    const { ctx } = r, { run } = this, boss = bossOf(run), { av, shown } = this.drawSheet(r, { ...STAGES[run.stageIdx], boss: { name: boss.name, man: general(boss.skills[boss.captain], 1) } });
    purse(r, run, 322, 152); if (shown) this.drawPlace(r, shown, av);
    const n = run.next ?? {}, sign = (v) => (v > 0 ? `+${v}` : v), next = [n.you && `you ${sign(n.you)} cards`, n.foe && `they ${sign(n.foe)} cards`, n.hp && `their goal ${n.hp} HP`].filter(Boolean).join(', '), gold = R.deckOf(run).filter((c) => c.rare || c.sig).length, c = run.curses.length;
    board(ctx, 322, 176, 152, 48); run.seats.forEach((s, i) => { mug(r, general(s.skill, 0), 327 + i * 29, 180, 27); const k = s.learned.length; for (let j = 0; j < k; j++) { hexa(ctx, 332 + i * 29 + j * 8, 207, 3.6); ctx.fillStyle = '#b46bff'; ctx.fill(); ctx.strokeStyle = N.ink; ctx.lineWidth = 1; ctx.stroke(); } });
    txt(ctx, next ? `Next: ${next}` : `${gold} special cards${c ? `, ${c} ${c === 1 ? 'curse' : 'curses'}` : ''}`, 398, 220, 11, { align: 'center', c: next ? N.gold : N.dim, max: 142 });
    key(ctx, { ...KEYS.shop, label: 'Deck and shop', tone: 'navy', size: 16 }, this.over === 'shop');
    if (this.bossPage) this.drawBossPage(r);
    this.soon ??= faces(R.deckOf(run), 0).map((k) => () => drawCard(r, k, { x: 0, y: 0, w: 31, h: 43.4 })); if (Math.abs(this.scroll.at - this.scroll.to) < 0.5) ahead(r, this.soon); // the deck, before you open it
  },
  drawBossPage(r) {
    const { ctx } = r, f = this.bossPage, x = 130, step = f.rules.length > 3 ? 27 : 32, cap = general(f.skills[f.captain], 1); ctx.save(); ctx.globalAlpha = comes(this.t - this.pageAt, 0.2); shade(ctx, 0.9);
    framed(r, cap, POSE[cap.pos], 16, 22, 100, 142); txt(ctx, `The boss of the ${STAGES[this.run.stageIdx].name}`, x, 30, 12.5, { c: '#ffb0a5' }); txt(ctx, f.name, x, 54, 28, { italic: 1, line: 5, max: 210 });
    for (let i = 0; i < f.hp; i++) heart(ctx, 352 + i * 17, 32, 6.6, '#ff4354', '#ffffff'); txt(ctx, `${f.formation}, keeps ${Math.min(f.cap, f.hp)} cards`, 346, 54, 12, { c: N.dim });
    f.rules.forEach((id, i) => { const b = BOSS_SKILLS[id], y = 64 + i * step; plate(ctx, x, y, 336, step - 3, { l: 4, r: 4, fill: ['#7a2238', '#3a0f22'] }); drawIcon(r, b.icon, x + 7, y + (step - 3) / 2 - 10, 20); txt(ctx, b.name, x + 34, y + 11.5, 12.5, { italic: 1, line: 2, c: N.gold }); txt(ctx, b.text, x + 34, y + step - 7.5, 10.4, { w: 500, max: 294 }); });
    const n = f.skills.length, w = 448 / n; f.skills.forEach((s, i) => { const m = general(s, 1), X = 16 + i * w; board(ctx, X, 180, w - 5, 56); mug(r, m, X + 5, 185, 26); txt(ctx, m.short, X + 35, 196, 12, { italic: 1, max: w - 44 }); txt(ctx, m.pos, X + 35, 208, 10, { c: N.dim }); [s, ...f.learned[i]].slice(0, 2).forEach((k, q) => { const Y = 216 + q * 10; drawIcon(r, SKILLS[k].icon, X + 5, Y - 1, 9.5); txt(ctx, SKILLS[k].name, X + 17, Y + 7, 9.6, { max: w - 26 }); }); });
    txt(ctx, 'Nobody can learn what stands in the red bars: what you pick on the way is your answer to it.', 16, 255, 11, { c: N.dim, max: 380 }); txt(ctx, '{tap}: go on', 464, 255, 13, { align: 'right', c: N.gold }); ctx.restore();
  },
  drawPlace(r, n, av) {
    const { ctx } = r, X = 322, can = av.includes(n), done = this.run.visited.includes(n.id), f = R.FIGHTS.includes(n.kind) ? this.rivalOf(n) : null, c = KIND[n.kind];
    if (this.about !== n.id) { this.about = n.id; this.since = this.t; } const k = pop(this.t - this.since, 0.24), w = 152;
    board(ctx, X, 42, w, 130); ctx.fillStyle = c[1]; ctx.fillRect(X + 1, 43, w - 2, 3); drawIcon(r, `node_${n.kind}`, X + 20 - 14 * k, 62 - 14 * k, 28 * k);
    txt(ctx, f ? f.name : LABEL[n.kind], X + 38, 62, 16, { italic: 1, line: 3, max: w - 44 }); txt(ctx, done ? 'Already done' : can ? 'Open to you' : 'Not yet', X + 38, 74, 10.5, { c: can ? N.good : N.dim });
    if (f) {
      for (let i = 0; i < f.hp; i++) heart(ctx, X + 11 + i * 12, 83, 4.8, '#ff4354', '#ffffff'); txt(ctx, `${f.formation}, keeps ${Math.min(f.cap, f.hp)}`, X + w - 8, 86.5, 11, { align: 'right', c: N.dim });
      f.skills.forEach((s, i) => { mug(r, general(s, 1), X + 6 + i * 28.6, 90, 20); [s, ...f.learned[i]].slice(0, 2).forEach((q, j) => drawIcon(r, SKILLS[q].icon, X + 5 + i * 28.6 + j * 11.5, 110.5, 10)); });
      txt(ctx, `${PRIZE[n.kind]}, ${R.PAY[n.kind]} coins`, X + 76, 129, 10, { align: 'center', c: N.gold, max: w - 8 });
    } else { lines(ctx, TEXT[n.kind], 11.5, w - 18).slice(0, 4).forEach((t, i) => txt(ctx, t, X + 9, 92 + i * 12, 11.5, { w: 500 })); }
    this.playKey(r, { can, done, fight: !!f });
  },
});
