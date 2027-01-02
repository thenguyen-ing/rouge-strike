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
import { SLOTS } from '../../engine/cardmode/skills.js';
import * as R from '../../engine/cardmode/run.js';
import { drawCard, heart, mug } from './art.js';
import { ahead } from './kept.js';
import { general, faces } from './people.js';
import { purse, board, over } from './frame.js';
import { shade, framed, POSE } from './pages.js';
import { mapDraw, KIND } from './map_draw.js';
import { rivalPage, acesOf } from './rival_page.js';
import { isTouch } from '../device.js';
import { N, txt, lines, plate, key, hexa, eye } from './ink.js';

export const LABEL = { match: 'Match', elite: 'Elite', boss: 'Boss', lab: 'Skill coach', rest: 'Training', event: 'Event' };
const TEXT = { lab: 'Choose 1 of 3 skills and teach it to your Ace.', rest: 'Make a plain card special, or change the suit of three cards.', event: 'Nobody knows. There is always more than one way to answer.' };
const PRIZE = { match: 'a special card', elite: 'a special card, a skill', boss: 'two special cards, a skill' };
const EXIT = () => ({ x: 258, y: 1, w: 50, h: 34 }), BOSS = { x: 168, y: 1, w: 86, h: 34 }, KEYS = { play: { x: 322, y: 134, w: 152, h: 38 }, shop: { x: 322, y: 227, w: 152, h: 39 }, squad: { x: -999, y: 0, w: 0, h: 0 } };
const PLACE = { x: 322, y: 42, w: 152, h: 90 }; // the board about a place: a tap opens the team that waits there
const inside = (e, b) => e.x >= b.x && e.x < b.x + b.w && e.y >= b.y && e.y < b.y + b.h;

export const cardMap = Object.assign(Object.create(sheet), mapDraw, rivalPage, {
  keys: KEYS,
  open(run, does) { this.run = run; this.does = does; this.bossPage = this.teamPage = null; this.met = new Map(); this.soon = null; sheet.enter.call(this, null); },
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
  manOf: (run) => general(run.ace, 0).p,
  go(g, node) { audio.play('node'); R.goTo(this.run, node.id); this.does.go(); },
  // the page about who waits at `n`; a boss has one of his own
  showPlace(n) { if (!n || !R.FIGHTS.includes(n.kind)) return false; audio.play('ok'); if (n.kind === 'boss') this.showBoss(); else this.showTeam(this.rivalOf(n)); return true; },
  event(g, ev) {
    if (this.teamPage) { if (ev.type === 'click' || (ev.type === 'key' && !ev.repeat && ['ok', 'cancel'].includes(ev.action))) { audio.play('cancel'); this.teamPage = null; } return; }
    if (this.bossPage) { if (ev.type === 'click' || (ev.type === 'key' && !ev.repeat && ['ok', 'cancel'].includes(ev.action))) { audio.play('ok'); const f = this.bossPage; this.bossPage = null; if (acesOf(f).length > 1 && ev.action !== 'cancel') this.showTeam(f); } return; } // two Aces or more: what their skills do stands on a second page
    if ((ev.type === 'click' && inside(ev, BOSS)) || (ev.type === 'char' && ev.key.toLowerCase() === 'q')) { audio.play('ok'); this.showBoss(); return; }
    if (ev.type === 'click' && inside(ev, EXIT())) { audio.play('ok'); this.does.exit(); return; }
    const av = this.nodes(), sel = av[Math.min(this.sel, av.length - 1)];
    if (((ev.type === 'click' && inside(ev, PLACE)) || (ev.type === 'char' && ev.key.toLowerCase() === 'e')) && this.showPlace(this.hover ?? sel)) return;
    if (ev.type === 'click' && !ev.touch && this.hover && !av.includes(this.hover) && ev.x < 312 && ev.y > 36 && this.showPlace(this.hover)) return; // the mouse: a place further on has nothing else to do; a finger looks first, then taps the board
    sheet.event.call(this, g, ev);
  },
  paintKey(r, label, { primary, off, focus }) { key(r.ctx, { ...this.keys.play, label, hot: primary && !off, off, tone: 'navy' }, focus, reduced() ? 0 : this.t); },
  drawTitle(r, stage) {
    const { ctx } = r, { run } = this; plate(ctx, view.x0 - 20, -6, 312 - view.x0 + 20, 42, { l: 0, r: 0, fill: ['#1d2a58', N.navy] });
    txt(ctx, stage.name, 10, 20, 18, { italic: 1, line: 3.4, max: 124 }); STAGES.forEach((_, i) => { plate(ctx, 11 + i * 20, 24, 17, 6, { l: 2, r: 2, fill: i < run.stageIdx ? N.good : i === run.stageIdx ? N.gold : '#33457c' }); }); txt(ctx, `${run.won} won`, 74, 30.5, 11, { c: N.dim });
    key(ctx, { ...BOSS, label: bossOf(run).name, size: 11.5 }, over(BOSS)); const E = EXIT(); key(ctx, { ...E, label: 'Exit', tone: 'navy', size: 13 }, over(E));
  },
  draw(g, r) {
    const { ctx } = r, { run } = this, boss = bossOf(run), { av, shown } = this.drawSheet(r, { ...STAGES[run.stageIdx], boss: { name: boss.name, man: general(boss.aces[boss.captain][0], 1) } });
    purse(r, run, 322, 152); if (shown) this.drawPlace(r, shown, av);
    const n = run.next ?? {}, sign = (v) => (v > 0 ? `+${v}` : v), next = [n.you && `you ${sign(n.you)} cards`, n.foe && `they ${sign(n.foe)} cards`, n.hp && `they ${n.hp} HP`].filter(Boolean).join(', '), gold = run.deck.filter((c) => c.rare || c.sig).length, c = run.curses.length;
    board(ctx, 322, 176, 152, 48); const ace = general(run.ace, 0); mug(r, ace, 327, 180, 29); txt(ctx, ace.short, 361, 191, 12.5, { italic: 1, line: 2.4, max: 108 }); for (let i = 0; i < SLOTS; i++) { const s = run.skills[i], X = 370 + i * 20; hexa(ctx, X, 202, 8.4); ctx.fillStyle = s ? '#9a4bea' : N.ink; ctx.fill(); ctx.strokeStyle = s ? '#ffffff' : '#55607e'; ctx.lineWidth = 0.9; ctx.stroke(); if (s) drawIcon(r, SKILLS[s].icon, X - 5.5, 196.5, 11); }
    txt(ctx, next ? `Next: ${next}` : `${gold} special ${gold === 1 ? 'card' : 'cards'}${c ? `, ${c} ${c === 1 ? 'curse' : 'curses'}` : ''}`, 398, 220, 11, { align: 'center', c: next ? N.gold : N.dim, max: 142 });
    key(ctx, { ...KEYS.shop, label: 'Deck and shop', tone: 'navy', size: 16 }, this.over === 'shop');
    if (this.bossPage) this.drawBossPage(r); if (this.teamPage) this.drawTeamPage(r);
    this.soon ??= faces(run.deck, 0).map((k) => () => drawCard(r, k, { x: 0, y: 0, w: 41.5, h: 58.1 })); if (Math.abs(this.scroll.at - this.scroll.to) < 0.5) ahead(r, this.soon); // the deck, before you open it
  },
  drawBossPage(r) {
    const { ctx } = r, f = this.bossPage, x = 130, step = f.rules.length > 3 ? 27 : 32, L = acesOf(f), cap = L[0]; ctx.save(); ctx.globalAlpha = comes(this.t - this.pageAt, 0.2); shade(ctx, 0.9);
    framed(r, cap, POSE[cap.pos], 16, 22, 100, 142); txt(ctx, `The boss of the ${STAGES[this.run.stageIdx].name}`, x, 30, 12.5, { c: '#ffb0a5' }); txt(ctx, f.name, x, 54, 28, { italic: 1, line: 5, max: 210 });
    for (let i = 0; i < f.hp; i++) heart(ctx, 352 + i * 17, 32, 6.6, '#ff4354', '#ffffff'); txt(ctx, `${f.formation}, keeps ${Math.min(f.cap, f.hp)} cards`, 346, 54, 12, { c: N.dim });
    f.rules.forEach((id, i) => { const b = BOSS_SKILLS[id], y = 64 + i * step; plate(ctx, x, y, 336, step - 3, { l: 4, r: 4, fill: ['#7a2238', '#3a0f22'] }); drawIcon(r, b.icon, x + 7, y + (step - 3) / 2 - 10, 20); txt(ctx, b.name, x + 34, y + 11.5, 12.5, { italic: 1, line: 2, c: N.gold }); txt(ctx, b.text, x + 34, y + step - 7.5, 10.4, { w: 500, max: 294 }); });
    // his Aces: one alone has room for what his skills say, two or three only for their names
    const n = L.length, w = 448 / n; L.forEach((m, i) => {
      const X = 16 + i * w, one = n === 1, x0 = X + (one ? 122 : 45); board(ctx, X, 180, w - 5, 60); mug(r, m, X + 5, 185, 34); txt(ctx, m.short, X + 45, one ? 198 : 194, 13.5, { italic: 1, line: 2.4, max: one ? 72 : w - 78 }); txt(ctx, m.pos, one ? X + 45 : X + w - 12, one ? 211 : 193.5, 10.5, { c: N.dim, align: one ? 'left' : 'right' }); txt(ctx, i ? 'Ace' : 'First', X + 22, 232, 10, { align: 'center', c: i ? N.dim : N.gold });
      m.skills.forEach((k, q) => { const Y = (one ? 185 : 197.5) + q * (one ? 18 : 13.6), z = one ? 15 : 12; drawIcon(r, SKILLS[k].icon, x0, Y, z); txt(ctx, SKILLS[k].name, x0 + z + 4, Y + z * 0.8, 11, { c: '#e9c8ff', max: one ? 90 : w - 72 }); if (one) txt(ctx, SKILLS[k].text, x0 + 112, Y + 12, 9.8, { w: 500, max: 200 }); });
    });
    txt(ctx, 'Nobody can learn what stands in the red bars: what you pick on the way is your answer to it.', 16, 255, 11, { c: N.dim, max: 350 }); txt(ctx, L.length > 1 ? '{tap}: their skills' : '{tap}: go on', 464, 255, 13, { align: 'right', c: N.gold }); ctx.restore();
  },
  drawPlace(r, n, av) {
    const { ctx } = r, X = 322, can = av.includes(n), done = this.run.visited.includes(n.id), f = R.FIGHTS.includes(n.kind) ? this.rivalOf(n) : null, c = KIND[n.kind];
    if (this.about !== n.id) { this.about = n.id; this.since = this.t; } const k = pop(this.t - this.since, 0.24), w = 152;
    board(ctx, X, 42, w, 130); ctx.fillStyle = c[1]; ctx.fillRect(X + 1, 43, w - 2, 3); drawIcon(r, `node_${n.kind}`, X + 20 - 14 * k, 62 - 14 * k, 28 * k);
    txt(ctx, f ? f.name : LABEL[n.kind], X + 38, 62, 16, { italic: 1, line: 3, max: w - (f ? 74 : 44) }); txt(ctx, done ? 'Already done' : can ? 'Open to you' : 'Not yet', X + 38, 74, 10.5, { c: can ? N.good : N.dim });
    if (f) {
      plate(ctx, X + w - 33, 48, 28, 23, { l: 4, r: 4, fill: ['#9a4bea', '#5d1fb0'], rim: over(PLACE) ? '#ffffff' : null }); eye(ctx, X + w - 19, 59.5, '#ffffff', 0.85); if (!isTouch()) txt(ctx, '{next}', X + w - 38, 74, 9.5, { align: 'right', c: N.dim });
      for (let i = 0; i < f.hp; i++) heart(ctx, X + 11 + i * 12, 83, 4.8, '#ff4354', '#ffffff'); txt(ctx, `${f.formation}, keeps ${Math.min(f.cap, f.hp)}`, X + w - 8, 86.5, 11, { align: 'right', c: N.dim });
      acesOf(f).forEach((m, i, L) => { const x = X + 7 + i * (L.length > 2 ? 47 : 72), many = L.length > 2; mug(r, m, x, 90, 24); m.skills.slice(0, 3).forEach((q, j) => drawIcon(r, SKILLS[q].icon, many ? x + j * 12 : x + 27 + j * 14, many ? 115 : 102, many ? 10 : 12)); if (!many) txt(ctx, m.short, x + 28, 99, 10.5, { italic: 1, max: 42 }); });
      txt(ctx, `${PRIZE[n.kind]}, ${R.PAY[n.kind]} coins`, X + 76, 129, 10, { align: 'center', c: N.gold, max: w - 8 });
    } else { lines(ctx, TEXT[n.kind], 11.5, w - 18).slice(0, 4).forEach((t, i) => txt(ctx, t, X + 9, 92 + i * 12, 11.5, { w: 500 })); }
    this.playKey(r, { can, done, fight: !!f });
  },
});
