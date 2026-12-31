// Card mode: the map of a stage. The same sheet as in the main game (screens_map.js), with its own board beside it: who waits there, and your team.
import { map as sheet } from '../screens_map.js';
import { view, W } from '../renderer.js';
import { C, UI, COAL } from '../theme.js';
import { panel, button, gauge, heading, banner } from '../chrome.js';
import { coin, KIND_COLOR } from '../common.js';
import { drawIcon, iconTile } from '../icons.js';
import { isTouch } from '../device.js';
import { audio } from '../../audio.js';
import { STAGES, SKILLS } from '../../data/cardmode.js';
import { BOSS_RULES } from '../../data/cardskills.js';
import { rivalAt } from '../../engine/cardmode/rivals.js';
import * as R from '../../engine/cardmode/run.js';
import { general } from './people.js';
import { heart, mug } from './art.js';

const LABEL = { match: 'Match', elite: 'Elite', boss: 'Boss', lab: 'Skill coach', rest: 'Training', event: 'Event' };
const TEXT = { lab: 'Choose 1 of 3 skills and teach it to one of your players.', rest: 'Make a plain card gold, or change the suit of three cards.', event: 'Nobody knows. There is always more than one way to answer.' };
const PRIZE = { match: 'a gold card', elite: 'a gold card, a skill', boss: 'two gold cards, a skill' };
const PLAY = { x: 326, y: 146, w: 140, h: 21 }, EXIT = { x: 320, y: 5, w: 34, h: 15 };

export const cardMap = Object.assign(Object.create(sheet), {
  open(run, does) { this.run = run; this.does = does; sheet.enter.call(this, null); },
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
    if (ev.type === 'click' && ev.x >= EXIT.x && ev.x < EXIT.x + EXIT.w && ev.y < EXIT.y + EXIT.h + 3) { audio.play('ok'); this.does.exit(); return; }
    sheet.event.call(this, g, ev);
  },
  drawTitle(g, r, stage) {
    const { run } = this, w = 312;
    r.rect(view.x0, 0, w - view.x0, 36, UI.page); r.rect(view.x0, 35, w - view.x0, 1, COAL);
    const end = banner(r, stage.name, 13, 3, 16, { max: 170 }) + 10;
    r.text(`Stage ${run.stageIdx + 1} of ${STAGES.length}`, end, 5, { size: 8, bold: true });
    STAGES.forEach((_, i) => gauge(r, end + i * 13, 19, 10.5, 3, i <= run.stageIdx ? 1 : 0, i < run.stageIdx ? COAL : UI.main));
    r.text(`Card mode, ${run.won} won`, w - 8, 20, { c: C.dim, size: 7.5, align: 'right' });
  },
  draw(g, r) {
    const { run } = this, stage = STAGES[run.stageIdx], { av, shown } = this.drawSheet(g, r, stage), T = (s, x, y, o = {}) => r.text(s, x, y, { size: 7.8, ...o });
    button(r, EXIT, 'Exit', { size: 7.6, name: 'exit' });
    for (let i = 0; i < run.hp; i++) heart(r.ctx, 366 + i * 11, 13, 4.6, UI.main);
    coin(r, 446, 13, 6); T(run.coins, W - 9, 7, { bold: true, size: 12, align: 'right' });
    if (shown) this.drawPlace(r, shown, av);
    heading(r, 'Your team', 320, 178, 154, { size: 8 });
    run.seats.forEach((s, i) => { const x = 320 + i * 31.4; mug(r, general(s.skill, 0), x, 190, 22); [s.skill, ...s.learned].forEach((k, n) => drawIcon(r, SKILLS[k].icon, x + n * 9.6, 214, 9)); });
    const n = run.next ?? {}, sign = (v) => (v > 0 ? `+${v}` : v), next = [n.you && `you ${sign(n.you)} cards`, n.foe && `they ${sign(n.foe)} cards`, n.hp && `their goal ${n.hp} HP`].filter(Boolean).join(', ');
    T(next ? `Next match: ${next}` : `${R.deckOf(run).filter((c) => c.rare).length} gold cards in a deck of 40`, 320, 228.5, { c: next ? C.red : C.dim, bold: !!next, max: 154 });
    button(r, { x: 320, y: 243, w: 154, h: 21 }, 'Deck and shop', { focus: this.over === 'shop' || this.over === 'squad', sub: isTouch() ? '' : '{menu}', size: 9.4, name: 'map shop' });
  },
  drawPlace(r, n, av) {
    const { run } = this, X = 320, x = X + 8, w = 138, can = av.includes(n), done = run.visited.includes(n.id), f = R.FIGHTS.includes(n.kind) ? rivalAt(run, n) : null, color = KIND_COLOR[n.kind], T = (s, a, b, o = {}) => r.text(s, a, b, { size: 7.8, ...o });
    panel(r, X, 28, 154, 143, { cut: 9, shadow: 3, top: color });
    iconTile(r, `node_${n.kind}`, x, 36, 22, color, { tip: false });
    T(f ? f.name : LABEL[n.kind], x + 28, 35, { size: 12, bold: true, max: w - 28 });
    T(done ? 'Already done' : can ? 'Open to you' : 'Not yet', x + 28, 50, { c: can ? C.green : C.dim, bold: can, size: 7.5 });
    if (f) {
      for (let i = 0; i < f.hp; i++) heart(r.ctx, x + 5 + i * 10.6, 69, 4.4, UI.main);
      T(`${f.formation}, keeps ${Math.min(f.cap, f.hp)}`, x + w, 64.6, { c: C.dim, align: 'right' });
      f.skills.forEach((s, i) => { const a = x + i * 27.8; mug(r, general(s, 1), a, 77, 18, true); [s, ...f.learned[i]].forEach((k, q) => drawIcon(r, SKILLS[k].icon, a + q * 8.6, 96, 8.4)); });
      const rule = f.rule && BOSS_RULES[f.rule], gold = Object.keys(f.golds).length;
      if (rule) r.wrap(`${rule.name}: ${rule.text}`, 38).slice(0, 2).forEach((t, i) => T(t, x, 108 + i * 8.6, { c: C.red, size: 7.4, max: w })); else T(gold ? `${gold} gold cards in their deck` : 'A plain deck', x, 110);
      T(`You win ${PRIZE[n.kind]}, ${R.PAY[n.kind]} coins`, x, 128, { c: C.dim, size: 7.4, max: w });
    } else {
      r.wrap(TEXT[n.kind], 36).forEach((t, i) => T(t, x, 68 + i * 9.4, { size: 8.2, max: w }));
      T('Leads to', x, 130.5, { c: C.dim, size: 7.5 }); n.next.forEach((id, i) => { const q = run.map.byId[id].kind; iconTile(r, `node_${q}`, x + 38 + i * 17, 127.5, 14, KIND_COLOR[q]); });
    }
    button(r, PLAY, done ? 'Already done' : can ? (f ? 'Play this match' : 'Go there') : 'Not reachable yet', { primary: true, disabled: !can, focus: this.over === 'play', size: 10, name: 'map play' });
  },
});
