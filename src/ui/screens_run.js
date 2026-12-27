// In-run screens: map, match intro, squad, shop, training, event, reward/perk.
import { List, Cards, confirms } from './widgets.js';
import { isTouch } from './device.js';
import { W, H } from './renderer.js';
import {
  C, D, KIND_COLOR, bestStat, header, coinsBar, wrapped, drawCard, squadLine, playerColor, sprite, hints, button, football,
  portrait, editionColor, editionFrame, editionTag, editionName, shapeIcon, seatIcon, avatarIcon, fmt, rarityInk,
} from './common.js';
import { INK, PAPER, WHITE, SLAB, LINE, FAINT, OPP, accent, onAccent, onColor, inkOf, sent, title as named, slab } from './theme.js';
import { lookOf, shadowOf } from './look.js';
import { homeKit, keeperKit, levelBadge } from './kits.js';
import { ELITE_MODS } from '../data/levels.js';
import { FORMATIONS, FORMATION_EDITIONS, slotsOf, sizeOf, oppSize, TENDENCIES } from '../data/tactics.js';
import { benchSeats, starterCount, startersOf, MAX_BENCH } from '../engine/formations.js';
import { shortName } from '../data/nations.js';
import { tendencyIcon } from './screens_squad.js';
import { iconTile, drawIcon, KIND_STYLE, ownedTiles, skillSlots } from './icons.js';
import { KIND_DESC, ED_NOTE, riskOf, learners, SKILL_USE, SKILL_KIND, clearTips, tip } from './tips.js';
import { synergyRows } from './synergy_ui.js';
import { CURSES } from '../data/curses.js';
import { TAGS } from '../data/tags.js';
import { WAGERS } from '../engine/wager.js';
import { liftCurse } from '../engine/market.js';
import { tagCounts } from '../engine/synergy.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { PLAYER_BY_ID, RARITY_NAME, withSignature } from '../data/players.js';
import { NATIONS } from '../data/nations.js';
import { perkCount } from '../engine/squad_perks.js';
import { drawFlag } from './flags.js';
import { SKILLS, SKILL_SLOTS, skillOf } from '../data/skills.js';
import { RELICS } from '../data/relics.js';
import { PERKS } from '../data/perks.js';
import { COACHES } from '../data/coaches.js';
import { STAGES } from '../data/stages.js';
import { STAT_NAME, STAT_HELP } from '../data/stats.js';
import { EDITIONS, applyEdition } from '../data/editions.js';
import { KIND_LABEL } from '../engine/map.js';
import { ARENAS } from '../data/arenas.js';
import { arenaOf } from '../engine/arena.js';
import { TRIES, QUICK, trainCap, drillKind, drillTry, drillGain, markAt, startDrill, tryDrill } from '../engine/drill.js';
import {
  availableNodes, pickNode, currentMatch, leaveShop, choosePerk, chooseReward,
  trainOptions, train, TRAIN, completeNode, opponentLevel, teamLevel, makeOpponent, cancelNode, matchMod, isMasked,
} from '../engine/run.js';
import { rerollCost, reroll, buy, skillTargets, sellPlayer, canSell, sellValue, slotsFull, skillLocked, refreshShelf } from '../engine/shop.js';
import { applyEvent, eventOptionOk, eventView } from '../engine/events.js';

// ---- map -------------------------------------------------------------------------------------

// The stage as a fixture list: one column per round, read from left to right, the boss at the end.
const COL_X = 12, COL_W = 67, CARD_W = 57, CARD_H = 35;
const LANE_Y = [48, 88, 128];
const BOSS = { x: 350, y: 44, w: 130, h: 122 };
const FIGHTS = ['match', 'elite', 'wager', 'boss'];

// The shop is open all the time: its door hangs under the coins.
const DOOR = { x: W - 74, y: 24, w: 74, h: 18 };
const inside = (ev, b) => ev.x >= b.x && ev.x < b.x + b.w && ev.y >= b.y && ev.y < b.y + b.h;
const menuKey = (ev) => ev.type === 'char' && ev.key.toLowerCase() === 'v';
function openShop(g, back) { audio.play('ok'); g.go('shop', { back }); }

function shopDoor(r, run, on) {
  const { x, y, w, h } = DOOR;
  slab(r, x, y, w, h, on ? INK : accent(), { l: 5 });
  const c = on ? WHITE : onAccent();
  drawIcon(r, 'node_shop', x + 8, y + 2, 14);
  r.text('Shop', x + 25, y + 3.5, { c, size: 10, bold: true });
  if (run.shopNew) r.text('new', x + w - 6, y + 5.5, { c, size: 7.5, bold: true, align: 'right' });
  else if (!isTouch()) r.text('{menu}', x + w - 6, y + 5.5, { c, size: 7.5, align: 'right' });
}

export const map = {
  touch: () => [['back', 'Squad']],
  enter() {
    this.armed = null;
    this.sel = 0;
    this.door = false;
    this.t = 0;
    this.hover = null;
  },
  nodes(g) {
    return availableNodes(g.run);
  },
  pos(n) {
    return n.kind === 'boss' ? BOSS : { x: COL_X + n.floor * COL_W, y: LANE_Y[n.lane], w: CARD_W, h: CARD_H };
  },
  event(g, ev) {
    const av = this.nodes(g);
    if (!av.length) return;
    if (this.sel >= av.length) this.sel = 0;
    if (ev.type === 'move' || ev.type === 'click') {
      this.door = inside(ev, DOOR);
      if (this.door) { this.hover = null; if (ev.type === 'click') openShop(g, 'map'); return; }
    }
    if (menuKey(ev)) { openShop(g, 'map'); return; }
    if (ev.type === 'key') {
      this.hover = null;
      if (ev.action === 'left' || ev.action === 'up') { this.sel = (this.sel + av.length - 1) % av.length; audio.play('move'); }
      else if (ev.action === 'right' || ev.action === 'down') { this.sel = (this.sel + 1) % av.length; audio.play('move'); }
      else if (ev.action === 'ok') this.go(g, av[this.sel]);
      else if (ev.action === 'cancel') g.go('squad', { back: 'map' });
    } else if (ev.type === 'move' || ev.type === 'click') {
      const n = g.run.map.floors.flat().find((k) => {
        const p = this.pos(k);
        return ev.x >= p.x && ev.x < p.x + p.w && ev.y >= p.y - 2 && ev.y < p.y + p.h + 2;
      });
      this.hover = n ?? null;
      const hit = av.indexOf(n);
      if (hit >= 0) {
        if (ev.type === 'move' && hit !== this.sel) audio.play('move');
        this.sel = hit;
        if (ev.type === 'click' && confirms(this, n.id, ev)) this.go(g, n);
      } else if (n && ev.type === 'click') audio.play(ev.touch ? 'move' : 'error'); // a tap only looks
    }
  },
  go(g, node) {
    audio.play('node');
    pickNode(g.run, node.id);
    g.route();
  },
  update(g, dt) { this.t += dt; },
  // every node that can still be reached from `n`
  ahead(m, n) {
    const out = new Set([n.id]);
    for (const id of out) m.byId[id].next.forEach((k) => out.add(k));
    return out;
  },
  drawEdges(r, run, m, av, path) {
    const ctx = r.ctx;
    ctx.save();
    for (const pass of [0, 1]) for (const n of m.floors.flat()) for (const id of n.next) {
      const walked = run.visited.includes(n.id) && run.visited.includes(id);
      const lit = path.has(n.id) && path.has(id);
      const live = n.id === run.cur && av.some((k) => k.id === id);
      const hot = walked || lit || live;
      if (hot !== !!pass) continue;
      const a = this.pos(n), b = this.pos(m.byId[id]);
      const x0 = a.x + a.w, y0 = a.y + a.h / 2, x1 = b.x, y1 = m.byId[id].kind === 'boss' ? BOSS.y + 61 : b.y + b.h / 2, mid = (x0 + x1) / 2;
      ctx.strokeStyle = walked || live ? INK : lit ? accent() : LINE;
      ctx.lineWidth = hot ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x0, y0); ctx.lineTo(mid - 4, y0); ctx.lineTo(mid + 4, y1); ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();
  },
  drawFixture(r, run, n, { sel, avail, done, missed }) {
    const p = this.pos(n), y = p.y - (sel ? 2 : 0), h = p.h + (sel ? 4 : 0);
    const bg = sel ? INK : done ? SLAB : missed ? PAPER : WHITE;
    r.rect(p.x, y, p.w, h, bg);
    if (sel) r.rect(p.x, y, 3, h, accent());
    r.ctx.globalAlpha = missed ? 0.3 : 1;
    iconTile(r, `node_${n.kind}`, p.x + 6, p.y + 4, 16, KIND_COLOR[n.kind], { tip: false });
    r.ctx.globalAlpha = 1;
    const c = sel ? WHITE : missed ? FAINT : done ? C.dim : INK;
    r.text(sent(KIND_LABEL[n.kind]), p.x + 6, p.y + 22, { c, size: 8.5, bold: true, max: p.w - 8 });
    r.text(done ? 'Played' : missed ? 'Missed' : avail ? 'Open' : `Round ${n.floor + 1}`, p.x + 25, p.y + 7.5, { c: sel ? D.dim : avail ? C.green : missed ? FAINT : C.dim, size: 7, bold: avail && !sel, max: p.w - 26 });
  },
  drawBoss(r, run, n, stage, { sel, avail, done }) {
    const { x, y, w, h } = BOSS, bg = sel ? accent() : INK, c = sel ? onAccent() : WHITE, q = sel ? onAccent() : D.dim;
    slab(r, x + 14, y, w - 14, h, bg, { l: 14 });
    r.text(done ? 'Beaten' : avail ? 'Now: the boss' : 'The boss', x + 22, y + 8, { c: q, size: 8 });
    r.wrap(named(stage.boss.name), 13).slice(0, 3).forEach((l, i) => r.text(l, x + 21, y + 19 + i * 17, { c, size: 15, bold: true, max: w - 26 }));
    r.ctx.save();
    r.ctx.beginPath(); r.ctx.rect(x, y, w, h); r.ctx.clip();
    r.ctx.translate(x + w - 30, y + h - 12); r.ctx.scale(-5, 5);
    sprite(r, 0, 0, OPP, { pose: 'stand', look: lookOf({ name: stage.boss.name, id: stage.boss.name }), noShadow: true });
    r.ctx.restore();
    r.text(ARENAS[arenaOf(run)].short, x + 19, y + 73, { c: q, size: 8, bold: true });
    iconTile(r, 'node_boss', x + 14, y + h - 32, 24, KIND_COLOR.boss, { tip: false });
  },
  draw(g, r) {
    const run = g.run, m = run.map, stage = STAGES[run.stageIdx];
    header(r, named(stage.name), `Stage ${run.stageIdx + 1} of 5${run.daily ? `, daily run ${run.daily}` : ''}`);
    coinsBar(g, r);
    shopDoor(r, run, this.door);
    levelBadge(r, run.level, 372, 7);
    r.text(`${run.matchesWon} won, ${run.bossesWon} of 5 bosses`, 364, 8, { c: C.dim, align: 'right' });
    STAGES.forEach((_, i) => r.rect(90 + i * 16, 32, 13, 3, i < run.stageIdx ? INK : i === run.stageIdx ? accent() : LINE));
    const av = this.nodes(g);
    const selNode = av[Math.min(this.sel, av.length - 1)];
    const shown = this.hover ?? selNode;
    const path = selNode ? this.ahead(m, selNode) : new Set();
    this.drawEdges(r, run, m, av, path);
    for (const n of m.floors.flat()) {
      const done = run.visited.includes(n.id), avail = av.includes(n);
      const st = { sel: selNode === n, avail, done, missed: !done && !avail && n.floor <= (run.cur ? m.byId[run.cur].floor : -1) };
      if (n.kind === 'boss') this.drawBoss(r, run, n, stage, st);
      else this.drawFixture(r, run, n, st);
      if (run.cur === n.id && n.kind !== 'boss') { const p = this.pos(n); sprite(r, p.x + p.w - 7, p.y + 14 + Math.sin(this.t * 4), homeKit(), { pose: 'stand', look: lookOf(run.squad[4]) }); }
    }
    r.rect(0, 176, W, H - 176, WHITE);
    if (shown) this.drawInfo(r, run, stage, m, shown, av);
    r.text(run.coach ? `Coach ${COACHES[run.coach].name}` : 'No coach', 236, 184, { size: 8, bold: true, max: 104 });
    if (run.coach) tip(r, run.coach, 236, 183, 104, 11);
    ownedTiles(r, run, 236, 198, { size: 14, gap: 2, perRow: 7, max: 20 });
    if (!run.relics.length && !run.perks.length && !run.curses.length) r.text('No relics yet', 236, 198, { c: C.dim });
    r.rect(228, 184, 1, 68, LINE);
    r.rect(350, 184, 1, 68, LINE);
    synergyRows(r, run, 360, 184, { rowH: 13 });
    r.text('{ok}: go    {back}: squad    {menu}: shop    {pause}: settings', 236, 256, { c: C.dim, size: 7 });
  },
  drawInfo(r, run, stage, m, n, av) {
    const can = av.includes(n), done = run.visited.includes(n.id), boss = n.kind === 'boss';
    r.text(boss ? named(stage.boss.name) : sent(KIND_LABEL[n.kind]), 12, 181, { size: 14, bold: true, max: 140 });
    const mod = n.kind === 'elite' && ELITE_MODS[matchMod(run, n)];
    const fight = FIGHTS.includes(n.kind);
    r.wrap(mod ? `${sent(mod.name)}: ${mod.desc}` : boss ? stage.boss.desc : KIND_DESC[n.kind], fight ? 30 : 46).slice(0, boss ? 2 : 4).forEach((l, i) => r.text(l, 12, 199 + i * 9.5, { c: C.dim, max: fight ? 126 : 206 }));
    if (fight) {
      const lvl = opponentLevel(run.stageIdx, n.kind, n.floor, run.level), you = teamLevel(run);
      [['You', you, you >= lvl ? C.green : INK], ['Them', lvl, you >= lvl ? INK : C.red]].forEach(([k, v, c], i) => {
        r.text(v.toFixed(1), 146 + i * 40, 184, { c, size: 18, bold: true });
        r.text(k, 146 + i * 40, 203, { c: C.dim, size: 7.5 });
        const men = i ? oppSize(run.stageIdx, n.floor, boss) : starterCount(run), less = !i && men < oppSize(run.stageIdx, n.floor, boss);
        r.text(`${men} players`, 146 + i * 40, 211, { c: less ? C.red : C.dim, size: 7, bold: less });
      });
    }
    if (boss) {
      const ground = ARENAS[arenaOf(run)];
      r.text(`${ground.name}${isMasked(run) ? ', against a team in masks' : ''}`, 12, 221, { bold: true, size: 8, max: 206 });
      r.wrap(ground.desc, 62).slice(0, 2).forEach((l, i) => r.text(l, 12, 231 + i * 8.5, { c: C.dim, size: 7.2, max: 208 }));
    }
    if (n.next.length) {
      r.text('Leads to', 146, 221, { c: C.dim, size: 7.5 });
      n.next.forEach((id, i) => { const k = m.byId[id].kind; iconTile(r, `node_${k}`, 146 + i * 20, 232, 17, KIND_COLOR[k]); });
    }
    r.text(done ? 'Already played' : can ? '{ok}: play this one' : 'Not reachable yet', 12, 250, { c: can ? INK : C.dim, bold: can, size: 9 });
  },
};

// ---- match intro -----------------------------------------------------------------------------

const UNKNOWN = shadowOf('#0a0d1c');

export const intro = {
  enter(g) {
    const info = currentMatch(g.run);
    this.opp = makeOpponent(g.run, info);
    this.list = new List({
      x: 12, y: 197, w: 122, rows: 5, rowH: 14, size: 10,
      items: [{ text: 'Kick off' }, { text: 'Squad and tactics' }, { text: 'Shop', right: `${g.run.coins} coins` }, this.opp.hidden ? { text: 'Line-up unknown', disabled: true } : { text: 'View opponents' }, { text: 'Back to the map' }],
    });
  },
  event(g, ev) {
    if (menuKey(ev)) { openShop(g, 'intro'); return; }
    const res = this.list.handle(ev);
    if (res?.cancel) return;
    if (res?.ok === undefined) return;
    if (this.list.items[res.ok].disabled) { audio.play('error'); g.toast('You only see their line-up on the pitch'); return; }
    audio.play('ok');
    const info = currentMatch(g.run);
    if (res.ok === 0) g.go('match');
    else if (res.ok === 1) g.go('squad', { back: 'intro' });
    else if (res.ok === 2) g.go('shop', { back: 'intro' });
    else if (res.ok === 3) g.go('squad', { back: 'intro', view: { ...this.opp, boss: info.isBoss, rule: info.isBoss ? `${info.stage.boss.desc} Ground: ${ARENAS[info.arena].name}.` : info.isElite && info.mod ? ELITE_MODS[info.mod].desc : null } });
    else { cancelNode(g.run); g.route(); }
  },
  draw(g, r) {
    const run = g.run, info = currentMatch(run), { isBoss: boss, isElite: elite } = info, mod = elite && ELITE_MODS[info.mod];
    const name = boss ? info.stage.boss.name : info.stage.team + (elite ? ' Pros' : ''), lvl = opponentLevel(info.stageIdx, info.kind, info.floor, info.level), you = teamLevel(run);
    r.rect(0, 0, W, H, PAPER);
    // versus poster: both line-ups walking out
    slab(r, 0, 0, 262, 122, accent(), { rt: 44 });
    slab(r, 268, 0, W - 268, 122, boss ? INK : OPP, { l: 44 });
    slab(r, 0, 74, 235, 48, 'rgba(16,22,19,0.22)', { rt: 17 }); // so that a shirt never melts into its own colour
    slab(r, 241, 74, W - 241, 48, 'rgba(16,22,19,0.3)', { l: 17 });
    const secret = this.opp.hidden; // an elite shows nothing but how many they are
    const team = (list, home) => list.forEach((p, i) => {
      const gap = Math.min(37, 176 / (list.length - 1)), k = list.length > 6 ? 3.6 : 4;
      r.ctx.save();
      r.ctx.beginPath(); r.ctx.rect(0, 0, W, 122); r.ctx.clip();
      r.ctx.translate(home ? 26 + i * gap : W - 26 - i * gap, 92 + (i % 2) * 5);
      r.ctx.scale(home ? k : -k, k);
      sprite(r, 0, 0, p.pos === 'GK' ? (home ? keeperKit() : '#9cf07a') : home ? homeKit() : boss ? OPP : INK, { look: !home && secret ? UNKNOWN : lookOf(p), noShadow: true });
      r.ctx.restore();
    });
    const mine = startersOf(run), more = mine.length - this.opp.players.length;
    team(mine, true);
    team(this.opp.players, false);
    r.text('You', 12, 7, { c: onAccent(), size: 24, bold: true });
    r.text(named(name), W - 12, 7, { c: WHITE, size: 24, bold: true, align: 'right', max: 178 });
    r.text(you.toFixed(1), 12, 35, { c: onAccent(), size: 13, bold: true });
    r.text('team level', 38, 39, { c: onAccent(), size: 7.5 });
    r.text(lvl.toFixed(1), W - 12, 35, { c: WHITE, size: 13, bold: true, align: 'right' });
    r.text(boss ? `${named(info.stage.boss.team)}, boss` : elite ? 'elite, line-up unknown' : 'mystery players', W - 40, 39, { c: '#d5e2ff', size: 7.5, align: 'right', max: 130 });
    if (info.arena) { // the ground matters as much as the team
      const { name: ground, desc: rule } = ARENAS[info.arena];
      r.rect(0, 105, W, 17, INK);
      const gw = r.text(ground, 12, 108, { c: D.gold, size: 9.5, bold: true, measure: true });
      r.text(rule, 20 + gw, 109, { c: WHITE, size: 8, max: W - 32 - gw });
    }
    // what is special about them
    const desc = boss ? info.stage.boss.desc : mod ? `${sent(mod.name)}: ${mod.desc} Win for coins and a relic.` : elite ? 'Win to earn coins and choose a relic.' : 'Win to earn coins and move on.';
    r.text(boss || mod ? 'Special rule' : 'At stake', 12, 130, { c: C.dim, size: 7.5 });
    r.wrap(desc, 46).slice(0, 2).forEach((l, i) => r.text(l, 12, 140 + i * 11, { size: 9, bold: true, max: 226 }));
    r.text(secret ? '?' : this.opp.formation, 268, 128, { size: 16, bold: true });
    r.text(`their shape, ${this.opp.players.length} players`, secret ? 282 : 312, 134, { c: C.dim, size: 7.5 });
    if (more) r.text(more > 0 ? `You have ${more} more: +${Math.min(12, more * 4)}% power` : `They have ${-more} more: +${Math.min(12, -more * 4)}% power for them`, 268, 155.5, { c: more > 0 ? C.green : C.red, bold: true, size: 7.5, max: 200 });
    const styles = [...new Set(this.opp.players.slice(1).filter((p) => p.tendency !== 'balanced').map((p) => `${p.pos} ${TENDENCIES[p.tendency].name.toLowerCase()}`))];
    r.text(secret ? 'You find out when the match starts' : styles.length ? styles.join(', ') : 'No special tactics', 268, 146.5, { c: C.dim, max: 200, size: 7.5 });
    r.rect(12, 166, 456, 1, LINE);
    const slots = slotsOf(run.formation);
    r.text(run.formation, 12, 171, { size: 12, bold: true });
    r.text('your shape', 12, 185, { c: C.dim, size: 7 });
    const step = 415 / mine.length;
    mine.forEach((p, i) => {
      const x = 56 + i * step;
      tendencyIcon(r, p.pos === 'GK' ? null : p.tendency || 'balanced', x, 173, 9);
      r.text(mine.length > 5 ? shortName(p) : p.name, x + 12, 172, { bold: true, max: step - 14 });
      r.text(slots[i].role, x + 12, 182, { c: C.dim, size: 7.5 });
    });
    this.list.draw(r);
    const wg = run.wager;
    r.text(run.coach ? `Coach ${COACHES[run.coach].name}` : 'No coach', 144, 204, { bold: true, max: 96 });
    if (run.coach) tip(r, run.coach, 144, 203, 96, 11);
    ownedTiles(r, run, 144, 217, { size: 14, gap: 2, perRow: 6, max: 11 });
    r.text(wg ? `Bet: ${sent(WAGERS[wg.id].name)}, pays ${wg.pays}` : 'No bet on this match', 144, 254, { c: wg ? C.purple : FAINT, bold: !!wg, max: 96 });
    synergyRows(r, run, 250, 200, { wide: true, rowH: 12.5 });
  },
};

// ---- shop ------------------------------------------------------------------------------------
// Card based: players (portrait + edition backdrop), skills / relics / coach / formations / bench seat (small cards). Actions (reroll,
// sell, squad, leave) are separate buttons along the bottom. Keyboard: arrows move focus geometrically.


export function previewPlayer(run, item) {
  const tpl = PLAYER_BY_ID[item.id];
  const p = { ...tpl, ...run.roster[tpl.id], stats: { ...tpl.stats }, skills: withSignature(tpl, item.sig), freeSkills: [], signature: item.sig ?? undefined };
  return applyEdition(p, item.edition, item.free);
}

// small solid tag
export function pill(r, text, x, y, w, color, { h = 10 } = {}) {
  r.rect(x, y, w, h, color);
  r.text(sent(text), x + w / 2, y + h / 2 - 4.2, { c: onColor(color), align: 'center', bold: true, size: 7.5, max: w - 2 });
}

// Which skill makes room for a new one? Shared by the shop and the Skill Coach.
export function forgetList(p, box) {
  const list = new List({ ...box, rows: SKILL_SLOTS, rowH: 20, size: 10, items: p.skills.map((id) => {
    const s = skillOf(p, id), keep = skillLocked(p, id);
    return { id, text: s.name, disabled: keep, icon: (r, x, y) => iconTile(r, id, x - 8, y - 7.5, 15, s.color, { tip: false }),
      right: keep ? 'Signature, stays' : `x${s.mult} for ${s.cost} guts`, rightW: 100 };
  }) });
  list.idx = Math.max(0, list.items.findIndex((it) => !it.disabled));
  return list;
}
export function drawForget(r, list, p, newId, x, y) {
  const sk = SKILLS[newId], old = list.cur;
  iconTile(r, newId, x, y + 2, 32, sk.color, { tip: false });
  r.text(`${p.name} knows ${p.skills.length} skills`, x + 40, y, { bold: true, size: 14, max: 270 });
  r.text(`Which one does he forget for ${sk.name}?`, x + 40, y + 19, { c: C.dim, size: 9, max: 270 });
  list.draw(r);
  r.wrap(old.disabled ? 'He never forgets this one.' : SKILLS[old.id].desc, 64).slice(0, 2).forEach((l, i) => r.text(l, x, list.y + list.rows * list.rowH + 7 + i * 10, { c: C.dim, max: 312 }));
}

export const shop = {
  touch: () => [['back', 'Back']],
  enter(g, data) {
    this.armed = null;
    this.mode = 'list';
    this.msg = data?.keep ? this.msg : '';
    if (!data?.keep) { this.foc = 0; this.from = data?.back ?? 'map'; }
    g.run.shopNew = false;
    refreshShelf(g.run);
    this.mk(g);
  },
  // focusable nodes: item cards (laid out by kind) + action buttons
  mk(g) {
    const run = g.run;
    const nodes = [];
    const by = (k) => run.shop.items.filter((i) => i.kind === k);
    by('player').forEach((it, i) => nodes.push({ it, x: 12 + i * 102, y: 34, w: 97, h: 84 }));
    by('skill').forEach((it, i) => nodes.push({ it, x: 12 + i * 102, y: 123, w: 97, h: 36 }));
    [...by('relic'), ...by('coach')].forEach((it, i) => nodes.push({ it, x: 12 + i * 102, y: 163, w: 97, h: 36 }));
    [...by('formation'), ...by('bench')].forEach((it, i) => nodes.push({ it, x: 12 + i * 102, y: 203, w: 97, h: 36 }));
    const leave = this.from === 'intro' ? 'To the match' : 'To the map';
    nodes.push({ action: 'reroll', label: 'Reroll', sub: `${rerollCost(run)}`, x: 12, y: 245, w: 97, h: 18 });
    nodes.push({ action: 'sell', label: 'Sell', x: 114, y: 245, w: 46, h: 18 });
    nodes.push({ action: 'squad', label: 'Squad', x: 165, y: 245, w: 46, h: 18 });
    nodes.push({ action: 'next', label: leave, x: 376, y: 248, w: 92, h: 17 });
    this.nodes = nodes;
    if (this.foc >= nodes.length) this.foc = nodes.length - 1;
  },
  nav(dx, dy) {
    const cur = this.nodes[this.foc];
    const cx = cur.x + cur.w / 2, cy = cur.y + cur.h / 2;
    let best = -1, bs = Infinity;
    this.nodes.forEach((n, i) => {
      if (i === this.foc) return;
      const ox = n.x + n.w / 2 - cx, oy = n.y + n.h / 2 - cy;
      const along = dx ? ox * dx : oy * dy;
      const across = Math.abs(dx ? oy : ox);
      if (along <= 4) return;
      const sc = along + across * 2.2;
      if (sc < bs) { bs = sc; best = i; }
    });
    if (best >= 0) { this.foc = best; audio.play('move'); }
  },
  leave(g) {
    leaveShop(g.run);
    if (this.from === 'intro') g.go('intro'); else g.route();
  },
  mkTargets(g, it) {
    const ok = new Set(skillTargets(g.run, it.id).map((p) => p.uid));
    this.targets = g.run.squad.map((p, i) => ({
      text: squadLine(p, i, g.run.formation),
      right: p.skills.includes(it.id) ? 'Knows it' : !ok.has(p.uid) ? 'Not for him' : slotsFull(p) ? 'Must forget one' : `${SKILL_SLOTS - p.skills.length} free`, rightW: 90,
      disabled: !ok.has(p.uid),
      color: playerColor(p),
      icon: avatarIcon(p),
      p,
    }));
    this.tlist = new List({ x: 84, y: 84, w: 312, rows: 8, rowH: 14, size: 9, items: this.targets });
  },
  mkSell(g) {
    this.sellItems = g.run.squad.map((p, i) => ({
      text: squadLine(p, i, g.run.formation),
      right: `${sellValue(p)} coins`,
      disabled: !canSell(g.run, p.uid).ok,
      color: playerColor(p),
      icon: avatarIcon(p),
      p,
    }));
    const keep = this.slist?.idx ?? 0;
    this.slist = new List({ x: 84, y: 72, w: 312, rows: 8, rowH: 14, size: 9, items: this.sellItems });
    this.slist.idx = Math.min(keep, this.sellItems.length - 1);
  },
  teach(g, p, forget = null) {
    const b = buy(g.run, this.pendingIdx, p.uid, forget);
    this.msg = b.msg;
    audio.play(b.ok ? 'coin' : 'error');
    if (b.ok) g.bumpCoins();
    this.mode = 'list';
    this.mk(g);
  },
  activate(g, n) {
    const run = g.run;
    if (n.action === 'reroll') {
      const r2 = reroll(run);
      this.msg = r2.msg;
      audio.play(r2.ok ? 'coin' : 'error');
      if (r2.ok) g.bumpCoins();
      this.mk(g);
      return;
    }
    if (n.action === 'sell') { audio.play('ok'); this.mkSell(g); this.mode = 'sell'; this.msg = 'SELL FOR HALF THE VALUE'; return; }
    if (n.action === 'squad') { audio.play('ok'); g.go('squad', { back: 'shop' }); return; }
    if (n.action === 'next') { audio.play('ok'); this.leave(g); return; }
    const it = n.it;
    if (it.sold) { audio.play('error'); this.msg = it.owned ? 'YOU ALREADY HAVE IT' : 'ALREADY SOLD'; return; }
    const idx = run.shop.items.indexOf(it);
    if (it.kind === 'skill') {
      if (run.coins < it.price) { audio.play('error'); this.msg = 'NOT ENOUGH COINS'; return; }
      this.mkTargets(g, it);
      if (!this.targets.some((t) => !t.disabled)) { audio.play('error'); this.msg = 'NOBODY CAN LEARN THIS'; return; }
      audio.play('ok');
      this.pendingIdx = idx;
      this.mode = 'target';
      this.msg = 'TEACH IT TO WHOM?';
      return;
    }
    const b = buy(run, idx);
    this.msg = b.msg;
    audio.play(b.ok ? 'coin' : 'error');
    if (b.ok) {
      g.bumpCoins();
      fx.sparks(n.x + n.w / 2, n.y + n.h / 2, it.kind === 'player' && it.edition !== 'base' ? EDITIONS[it.edition].color : '#ffd24a');
      if (it.kind === 'player' && it.edition !== 'base') audio.play('shine');
    }
    this.mk(g);
  },
  event(g, ev) {
    const run = g.run;
    if (this.mode === 'target') {
      const res = this.tlist.handle(ev);
      if (res?.cancel) { this.mode = 'list'; this.msg = ''; return; }
      if (res?.ok !== undefined) {
        const t = this.targets[res.ok];
        if (t.disabled) { audio.play('error'); this.msg = 'THIS PLAYER CANNOT LEARN IT'; return; }
        if (slotsFull(t.p)) { // four skills: the player says which one goes
          audio.play('ok');
          this.pupil = t.p;
          this.flist = forgetList(t.p, { x: 84, y: 98, w: 312 });
          this.mode = 'forget';
          this.msg = '';
        } else this.teach(g, t.p);
      }
      return;
    }
    if (this.mode === 'forget') {
      const res = this.flist.handle(ev);
      if (res?.cancel) { this.mode = 'target'; this.msg = ''; return; }
      if (res?.ok === undefined) return;
      const s = this.flist.items[res.ok];
      if (s.disabled) { audio.play('error'); this.msg = 'HE KEEPS THIS ONE FOR GOOD'; return; }
      this.teach(g, this.pupil, s.id);
      return;
    }
    if (this.mode === 'sell') {
      const res = this.slist.handle(ev);
      if (res?.cancel) { this.mode = 'list'; this.msg = ''; return; }
      if (res?.ok !== undefined) {
        const it = this.sellItems[res.ok];
        const chk = canSell(run, it.p.uid);
        if (!chk.ok) { audio.play('error'); this.msg = chk.msg; return; }
        const s = sellPlayer(run, it.p.uid);
        this.msg = s.msg;
        audio.play('sell');
        g.bumpCoins();
        this.mkSell(g);
        this.mk(g);
      }
      return;
    }
    if (menuKey(ev)) { audio.play('cancel'); this.leave(g); return; }
    if (ev.type === 'key') {
      if (ev.action === 'cancel') { audio.play('cancel'); this.leave(g); }
      else if (ev.action === 'left') this.nav(-1, 0);
      else if (ev.action === 'right') this.nav(1, 0);
      else if (ev.action === 'up') this.nav(0, -1);
      else if (ev.action === 'down') this.nav(0, 1);
      else if (ev.action === 'ok') this.activate(g, this.nodes[this.foc]);
    } else if (ev.type === 'move' || ev.type === 'click') {
      const i = this.nodes.findIndex((n) => ev.x >= n.x && ev.x < n.x + n.w && ev.y >= n.y && ev.y < n.y + n.h);
      if (i >= 0) {
        if (i !== this.foc) { this.foc = i; audio.play('move'); }
        const n = this.nodes[i], leads = ['sell', 'squad', 'next'].includes(n.action); // only opens something
        if (ev.type === 'click' && (leads || confirms(this, i, ev))) this.activate(g, n);
      }
    }
  },
  update() {},
  // white card; focus lifts it on an ink base with the accent on top
  cardBase(r, n, focused) {
    const { x, w, it } = n, y = focused ? n.y - 2 : n.y, h = focused ? n.h + 2 : n.h;
    r.rect(x, y, w, h, focused ? INK : it.sold ? PAPER : WHITE);
    if (it.sold) r.outline(x, y, w, h, LINE);
    if (focused) r.rect(x, y, w, 3, accent());
    return y;
  },
  price(g, r, it, x, y, focused, size = 15) {
    const afford = g.run.coins >= it.price;
    r.text(it.sold ? (it.owned ? 'Yours' : 'Sold') : it.price, x, y, { c: it.sold ? FAINT : afford ? (focused ? WHITE : INK) : focused ? D.red : C.red, size: it.sold ? 10 : size, bold: true, align: 'right' });
  },
  drawPlayerCard(g, r, n, focused) {
    const { it, x, w, h } = n, p = previewPlayer(g.run, it), y = this.cardBase(r, n, focused), c = focused ? WHITE : it.sold ? FAINT : INK, q = focused ? D.dim : C.dim;
    r.ctx.globalAlpha = it.sold ? 0.35 : 1;
    portrait(r, p, x + (focused ? 3 : 0), y + (focused ? 5 : 0), w - (focused ? 6 : 0), 38);
    drawFlag(r, p.nation, x + w - 17, y + 7);
    r.ctx.globalAlpha = 1;
    r.text(p.name, x + 6, y + 43, { c, bold: true, size: 9.5, max: w - 12 });
    r.text(`${p.pos}, ${RARITY_NAME[p.rarity].toLowerCase()}`, x + 6, y + 53.5, { c: focused ? (p.rarity > 1 ? playerColor(p) : D.dim) : it.sold ? FAINT : rarityInk(p), size: 7.5 });
    const k = bestStat(p), v = p.stats[k];
    r.text(fmt(v), x + 6, y + 65, { c, size: 14, bold: true });
    r.text(STAT_NAME[k], x + 9 + fmt(v).length * 6.6, y + 71, { c: q, size: 7 });
    this.price(g, r, it, x + w - 6, y + 65, focused, 14);
    if (!it.sold) editionFrame(r, x, y, w, h + (focused ? 2 : 0), it.edition);
  },
  drawSmallCard(g, r, n, focused) {
    const { it, x, w } = n, y = this.cardBase(r, n, focused);
    const o = this.dataOf(it);
    const sub = it.kind === 'bench' ? 'One more sub' : it.kind === 'formation' ? `${sizeOf(it.id)} players` : it.kind === 'skill' ? `${SKILL_KIND[o.type]} skill` : it.kind === 'relic' ? (o.tag ? `Relic, ${TAGS[o.tag].name.toLowerCase()}` : 'Relic') : 'Coach';
    r.ctx.globalAlpha = it.sold ? 0.45 : 1;
    if (it.kind === 'formation') { shapeIcon(r, it.id, x + 6, y + 6, 25, it.edition); }
    else if (it.kind === 'bench') seatIcon(r, x + 6, y + 6, 24);
    r.ctx.globalAlpha = 1;
    if (KIND_STYLE[it.kind]) iconTile(r, it.id, x + 6, y + 6, 24, KIND_STYLE[it.kind].color, { dim: it.sold, tip: false });
    r.text(o.name, x + 35, y + 4, { c: focused ? WHITE : it.sold ? FAINT : INK, bold: true, size: 8.5, max: w - 39 });
    r.text(sent(sub[0].toUpperCase() + sub.slice(1)), x + 35, y + 13.5, { c: focused ? D.dim : it.sold ? FAINT : C.dim, size: 7, max: w - 39 });
    this.price(g, r, it, x + w - 6, y + 20, focused, 12);
  },
  dataOf(it) {
    return { skill: SKILLS, relic: RELICS, coach: COACHES, formation: FORMATIONS }[it.kind]?.[it.id] ?? { name: 'Bench seat' };
  },
  draw(g, r) {
    const run = g.run, modal = this.mode !== 'list';
    header(r, 'Transfer window');
    r.text(run.phase === 'shop' ? `New goods for stage ${run.stageIdx + 1}` : 'The goods stay here until you reroll', 156, 14, { c: C.dim, max: 200 });
    this.nodes.forEach((n, i) => {
      const f = !modal && i === this.foc;
      if (n.action) button(r, n, n.label, { focus: f, sub: n.sub, disabled: n.action === 'reroll' && run.coins < rerollCost(run) });
      else if (n.it.kind === 'player') this.drawPlayerCard(g, r, n, f);
      else this.drawSmallCard(g, r, n, f);
    });
    r.rect(322, 24, W - 322, 221, WHITE);
    this.drawDetail(g, r, this.nodes[this.foc]);
    coinsBar(g, r);
    r.text(sent(this.msg), 218, 250, { bold: true, max: 144 });
    if (modal) this.drawModal(g, r);
  },
  drawModal(g, r) {
    clearTips();
    r.rect(0, 0, W, H, 'rgba(16,22,19,0.72)');
    r.rect(70, 26, 340, 218, PAPER);
    r.rect(70, 26, 340, 4, accent());
    if (this.mode === 'target') {
      const it = g.run.shop.items[this.pendingIdx];
      const sk = SKILLS[it.id];
      iconTile(r, it.id, 84, 40, 32, sk.color, { tip: false });
      r.text(`Teach ${sk.name}`, 124, 38, { bold: true, size: 14 });
      r.wrap(sk.desc, 62).slice(0, 2).forEach((l, i) => r.text(l, 124, 56 + i * 9, { c: C.dim, max: 276 }));
      this.tlist.draw(r);
      const t = this.targets[this.tlist.idx];
      if (t) skillSlots(r, t.p, 84, 202, { names: 104, rowH: 15 });
      if (t) r.text(`${it.price} coins`, 396, 201, { bold: true, size: 11, align: 'right' });
    } else if (this.mode === 'forget') {
      drawForget(r, this.flist, this.pupil, g.run.shop.items[this.pendingIdx].id, 84, 38);
    } else {
      r.text('Sell a player', 84, 38, { bold: true, size: 16 });
      r.text('You get half of what he is worth. Keep enough players for your formation.', 84, 57, { c: C.dim });
      this.slist.draw(r);
      const p = this.sellItems[this.slist.idx]?.p;
      if (p) r.text(`+${sellValue(p)} coins`, 84, 212, { bold: true, size: 15 });
    }
    r.text(this.msg ? sent(this.msg) : '', 396, 217, { bold: true, align: 'right', max: 200 });
    r.text('{ok}: confirm    {back}: back', 396, 231, { c: C.dim, align: 'right', size: 7.5 });
  },
  drawShape(r, run, it, x, y, w) {
    const f = FORMATIONS[it.id], n = sizeOf(it.id), own = run.formations[it.id], have = run.squad.length;
    shapeIcon(r, it.id, x, y, 54, it.edition);
    r.wrap(f.name, 11).slice(0, 2).forEach((l, i) => r.text(l, x + 62, y - 1 + i * 14, { bold: true, size: 13, max: w - 62 }));
    r.text(`${it.id}, ${n} players`, x + 62, y + 29, { c: C.dim, size: 7.5 });
    editionTag(r, x + 62, y + 42, it.edition, { w: 28, h: 11 });
    let yy = wrapped(r, f.desc, x, y + 62, 32, C.text) + 5;
    if (it.edition !== 'base') yy = wrapped(r, FORMATION_EDITIONS[it.edition].desc, x, yy, 32, inkOf(editionColor(it.edition))) + 5;
    if (it.sold) return;
    if (own) yy = wrapped(r, `You own it${own === 'base' ? '' : ` in ${editionName(own).toLowerCase()}`}: this one is better.`, x, yy, 32, C.dim) + 5;
    else yy = wrapped(r, n > starterCount(run) ? 'More men than the other side: +4% power for each.' : 'A new shape to choose from.', x, yy, 32, C.dim) + 5;
    r.wrap(have >= n ? 'You have enough players for it.' : `You have ${have} players: sign ${n - have} more to use it. It adds room in the squad.`, 32).forEach((l, i) => r.text(l, x, yy + i * 10, { c: have >= n ? C.green : C.red, bold: true }));
  },
  // how far each tag of the focused item would get you
  drawTagGain(g, r, tags, x, y) {
    const n = tagCounts(g.run);
    for (const id of tags || []) {
      const t = TAGS[id];
      iconTile(r, id, x, y - 1, 10, t.color);
      r.text(`${t.name} ${n[id]} to ${n[id] + 1}`, x + 14, y, { c: C.text });
      const hits = t.tiers.find((k) => k.need === n[id] + 1);
      if (hits) r.text('New bonus', x + 140, y, { c: C.green, bold: true, align: 'right' });
      y += 11;
    }
    return y + 3;
  },
  drawDetail(g, r, n) {
    const x = 331, y = 32, W2 = 140;
    if (!n) return;
    if (n.action) {
      r.text(n.label, x, y, { bold: true, size: 15 });
      wrapped(r, {
        reroll: `A fresh set of items for ${rerollCost(g.run)} coins. Each reroll costs 10 more, until you choose your next place on the map.`,
        sell: 'Sell spare players for half of what they are worth.',
        squad: 'Check and reorder your lineup before you buy.',
        next: 'The shop stays open: come back at any time, from the map or before a match. New goods arrive in every stage.',
      }[n.action], x, y + 20, 32, C.dim);
      return;
    }
    const it = n.it, run = g.run;
    if (it.kind === 'player') {
      const p = previewPlayer(run, it);
      let yy = drawCard(r, p, x, y, W2) + 2;
      const same = run.squad.filter((q) => q.pos === p.pos), k = bestStat(p);
      const best = Math.max(0, ...same.map((q) => q.stats[k])), d = p.stats[k] - best;
      r.text(d > 0 ? `${STAT_NAME[k]} +${fmt(d)} on your best ${p.pos}` : `${STAT_NAME[k]} ${fmt(d)} on your best ${p.pos}`, x, yy, { c: d > 0 ? C.green : C.dim, bold: d > 0 });
      yy = this.drawTagGain(g, r, p.tags, x, yy + 13);
      r.text(`From ${NATIONS[p.nation].name}`, x, yy, { c: C.dim });
      if (it.edition !== 'base') wrapped(r, ED_NOTE[it.edition], x, yy + 11, 42, inkOf(editionColor(it.edition)));
    } else if (it.kind === 'formation') this.drawShape(r, run, it, x, y, W2);
    else if (it.kind === 'bench') {
      const n = benchSeats(run);
      seatIcon(r, x, y, 38);
      r.text('Bench seat', x + 46, y - 1, { bold: true, size: 13, max: W2 - 46 });
      r.text('For the rest of the run', x + 46, y + 29, { c: C.dim, size: 7.5 });
      r.text(it.sold ? `${n} seats` : `${n} to ${n + 1} seats`, x, y + 50, { bold: true, size: 14 });
      wrapped(r, `Room for one more player on the bench. You can have up to ${MAX_BENCH} seats.`, x, y + 74, 32, C.text);
    } else {
      const o = this.dataOf(it);
      iconTile(r, it.id, x, y, 38, KIND_STYLE[it.kind].color, { tip: false });
      r.wrap(o.name, 13).slice(0, 2).forEach((l, i) => r.text(l, x + 46, y - 1 + i * 14, { bold: true, size: 13, max: W2 - 46 }));
      r.text(it.kind === 'skill' ? `${SKILL_KIND[o.type]} skill, rank ${o.rank}` : it.kind === 'relic' ? 'Relic, always on' : 'Coach, once a half', x + 46, y + 29, { c: C.dim, size: 7.5 });
      let yy = y + 48;
      if (it.kind === 'skill') {
        r.text(`x${o.mult}`, x, yy, { size: 16, bold: true }); r.text('power', x, yy + 18, { c: C.dim, size: 7 });
        r.text(o.cost, x + 56, yy, { size: 16, bold: true }); r.text('Guts', x + 56, yy + 18, { c: C.dim, size: 7 });
        yy += 32;
      }
      yy = wrapped(r, o.desc, x, yy, 32, C.text) + 6;
      if (it.kind === 'skill') {
        yy = wrapped(r, riskOf(o) ?? SKILL_USE[o.type], x, yy, 32, C.dim) + 6;
        r.text(`Who can learn it: ${learners(o).toLowerCase()}`, x, yy, { c: C.dim, max: W2 }); yy += 11;
        const can = skillTargets(run, it.id).length;
        r.text(can ? `${can} of your players can learn it` : 'Nobody in your squad can learn it', x, yy, { c: can ? C.green : C.red, bold: true });
      } else if (it.kind === 'relic') {
        yy = wrapped(r, 'Works for the whole team for the rest of the run.', x, yy, 32, C.dim) + 6;
        if (o.tag) this.drawTagGain(g, r, [o.tag], x, yy);
      } else {
        yy = wrapped(r, o.line, x, yy, 32, C.dim) + 6;
        wrapped(r, run.coach ? `Replaces ${COACHES[run.coach].name}.` : 'You have no coach yet.', x, yy, 32, C.dim);
      }
    }
    // the deal
    const short = it.price - run.coins, bad = it.sold || short > 0;
    r.rect(322, 217, W - 322, 28, bad ? SLAB : accent());
    r.text(it.sold ? (it.owned ? 'You have it' : 'Sold') : short > 0 ? `${short} coins short` : it.kind === 'skill' ? '{ok}: teach it' : '{ok}: buy', x, 224.5, { c: bad ? C.dim : onAccent(), bold: true, size: 11 });
    if (!it.sold) r.text(it.price, W - 10, 218, { c: bad ? C.red : onAccent(), bold: true, size: 21, align: 'right' });
  },
};

// ---- training camp ---------------------------------------------------------------------------

export const rest = {
  enter(g) {
    this.t = 0;
    this.stage = 'count';
    if (g.run.drill) { this.p = g.run.squad.find((p) => p.uid === g.run.drill.uid); this.mode = 'drill'; return; } // back in the middle of it
    this.mode = 'player';
    this.mkPlayers(g);
  },
  touch() { return this.mode === 'stat' || this.mode === 'how' ? [['back', 'Back']] : []; },
  mkPlayers(g) {
    this.list = new List({
      x: 12, y: 62, w: 226, rows: 10, rowH: 17, size: 10,
      items: g.run.squad.map((p, i) => ({ text: squadLine(p, i, g.run.formation), right: p.edition !== 'base' ? EDITIONS[p.edition].name : '', color: playerColor(p), icon: avatarIcon(p), p })).concat(
        g.run.curses.map((id) => ({ text: `Lift ${CURSES[id].name}`, color: C.red, icon: (r, x, y) => iconTile(r, id, x - 8, y - 7, 14, C.red), curse: id }))),
    });
  },
  mkStats(p) {
    this.p = p;
    this.mode = 'stat';
    this.list = new List({
      x: 12, y: 62, w: 226, rows: 9, rowH: 18, size: 10.5,
      items: trainOptions(p).map((k) => ({ text: STAT_NAME[k], right: `${fmt(p.stats[k])} to ${fmt(Math.min(20, p.stats[k] + trainCap(p.stats[k])))}`, k })),
    });
  },
  done(g) {
    const { drill } = g.run, out = train(g.run, drill.uid, drill.stat);
    audio.play('perk');
    fx.sparks(120, 120, accent());
    g.toast(out.msg, D.green);
    g.route();
  },
  event(g, ev) {
    if (this.mode === 'drill') { // the moment the finger, button or key goes down counts, not when it is let go
      if (this.stage !== 'go' || !(ev.type === 'down' || (ev.type === 'key' && ev.action === 'ok' && !ev.repeat))) return;
      const { hits, stat } = g.run.drill;
      this.pos = markAt(drillKind(stat), drillTry(g.run, hits.length), this.t);
      const hit = tryDrill(g.run, this.pos);
      audio.play(hit ? 'coin' : 'error');
      if (hit) fx.sparks(240, 140, accent());
      this.stage = 'show';
      this.t = 0;
      return;
    }
    const res = this.list.handle(ev);
    if (res?.cancel) {
      if (this.mode === 'how') this.mkStats(this.p);
      else if (this.mode === 'stat') { this.mode = 'player'; this.mkPlayers(g); }
      return;
    }
    if (res?.ok === undefined) return;
    audio.play('ok');
    const it = this.list.items[res.ok];
    if (this.mode === 'player' && it.curse) {
      const out = liftCurse(g.run, it.curse);
      audio.play('perk');
      g.toast(out.msg, D.green);
      g.route();
    } else if (this.mode === 'player') this.mkStats(it.p);
    else if (this.mode === 'stat') {
      this.stat = it.k;
      this.mode = 'how';
      this.list = new Cards({ x: 12, y: 176, w: 238, h: 62, gap: 6, items: [
        { text: 'Do the drill', desc: `${TRIES} tries. Every hit is worth +1, up to +${trainCap(this.p.stats[this.stat])} here.` },
        { text: 'Quick session', desc: `+${QUICK} without the drill.`, quick: true },
      ] });
    } else {
      startDrill(g.run, this.p.uid, this.stat);
      if (it.quick) { this.done(g); return; }
      this.mode = 'drill';
      this.stage = 'count';
      this.t = 0;
    }
  },
  update(g, dt) {
    this.t += dt;
    if (this.mode !== 'drill') return;
    if (g.run.drill.hits.length >= TRIES && this.stage !== 'show') { this.done(g); return; }
    if (this.stage === 'count' && this.t > 0.8) { this.stage = 'go'; this.t = 0; }
    else if (this.stage === 'show' && this.t > 1.1) { this.stage = 'count'; this.t = 0; }
  },
  draw(g, r) {
    header(r, 'Training camp', this.mode === 'drill' ? 'Stop it at the right moment.' : `One player gets up to +${TRAIN} on one stat, less if it is 12 or more.`);
    coinsBar(g, r);
    if (this.mode === 'drill') { this.drawDrill(g, r); return; }
    r.text(this.mode === 'player' ? 'Who trains today?' : this.mode === 'how' ? `${this.p.name}: ${STAT_NAME[this.stat]}` : `What does ${this.p.name} work on?`, 12, 44, { size: 10.5, bold: true });
    if (this.mode === 'how') {
      wrapped(r, { bar: 'A mark sweeps over a bar. Stop it inside the coloured zone.', gap: 'A gap moves along the wall. Play the ball when it is in front of you.', ring: 'A ring closes in on the ball. Go when it lies on the coloured ring.' }[drillKind(this.stat)], 12, 64, 50, C.text);
      wrapped(r, 'The better he already is, the smaller the target.', 12, 92, 50, C.dim);
      this.list.draw(r, (it, b, sel) => {
        r.text(it.text, b.x + 9, b.y + 9, { c: sel ? WHITE : INK, size: 12, bold: true, max: b.w - 14 });
        r.wrap(it.desc, 26).slice(0, 3).forEach((l, i) => r.text(l, b.x + 9, b.y + 26 + i * 9.5, { c: sel ? D.dim : C.dim, max: b.w - 14 }));
      });
    } else this.list.draw(r);
    r.rect(262, 46, 206, 190, WHITE);
    r.rect(262, 46, 206, 3, accent());
    const p = this.mode === 'player' ? this.list.cur?.p : this.p, cu = this.list.cur?.curse;
    if (p) { portrait(r, p, 262, 49, 206, 62); drawCard(r, p, 272, 119, 186); }
    if (cu) {
      iconTile(r, cu, 272, 58, 40, '#ff5a5a', { tip: false });
      r.text(CURSES[cu].name, 320, 60, { c: C.red, bold: true, size: 15, max: 140 });
      wrapped(r, CURSES[cu].desc, 272, 110, 46);
      wrapped(r, 'Lifting it uses up this training.', 272, 140, 46, C.dim);
    }
    if (this.mode === 'stat') r.text(STAT_HELP[this.list.cur.k], 12, 236, { bold: true, max: 456 });
    hints(r, `{ok}: select${this.mode === 'player' ? '' : '    {back}: back'}`);
  },
  drawDrill(g, r) {
    const { hits, stat } = g.run.drill, kind = drillKind(stat), show = this.stage === 'show', n = Math.min(TRIES - 1, show ? hits.length - 1 : hits.length);
    const tr = drillTry(g.run, n), pos = show ? this.pos : this.stage === 'go' ? markAt(kind, tr, this.t) : 0, hit = show && hits[n], { ctx } = r;
    r.rect(12, 44, 456, 194, INK);
    r.rect(12, 44, 456, 3, accent());
    r.text(this.p.name, 24, 54, { c: WHITE, size: 14, bold: true, max: 200 });
    r.text(`${STAT_NAME[stat]} ${fmt(this.p.stats[stat])}`, 24, 72, { c: D.dim, size: 9 });
    for (let i = 0; i < TRIES; i++) r.circle(400 + i * 22, 64, 8, i < hits.length ? (hits[i] ? D.green : D.red) : '#3a453f');
    const mark = show ? (hit ? D.green : D.red) : WHITE;
    const man = (x, y, pose) => { ctx.save(); ctx.translate(x, y); ctx.scale(4, 4); sprite(r, 0, 0, this.p.pos === 'GK' ? keeperKit() : homeKit(), { look: lookOf(this.p), pose, frame: Math.floor(this.t * 8), age: this.t, noShadow: true }); ctx.restore(); };
    if (kind === 'bar') {
      const x = 60, w = 360, y = 168;
      man(240, 128, show ? 'kick' : 'stand');
      r.rect(x, y, w, 22, '#3a453f');
      r.rect(x + (tr.at - tr.width / 2) * w, y, tr.width * w, 22, accent());
      r.rect(x + pos * w - 2, y - 6, 4, 34, mark);
    } else if (kind === 'gap') {
      const y0 = 88, h = 128, x = 330, Y = (v) => y0 + v * h;
      man(90, Y(tr.at) - 12, show ? 'kick' : 'stand');
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = D.dim; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(110, Y(tr.at)); ctx.lineTo(x, Y(tr.at)); ctx.stroke(); ctx.restore();
      const top = Math.max(0, pos - tr.width / 2), low = Math.min(1, pos + tr.width / 2);
      r.rect(x, y0, 12, top * h, accent());
      r.rect(x, Y(low), 12, (1 - low) * h, accent());
      const u = show ? Math.min(1, this.t / 0.35) : 0;
      football(r, 116 + u * ((hit ? 420 : x - 6) - 116), Y(tr.at), 6, this.t * 6);
      if (show) r.rect(x, Y(tr.at) - 1.5, 12, 3, mark);
    } else {
      const x = 240, y = 152, R = (v) => 8 + (1 - v) * 66;
      ctx.save(); ctx.strokeStyle = accent(); ctx.lineWidth = tr.width * 66; ctx.beginPath(); ctx.arc(x, y, R(tr.at), 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = mark; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, R(pos), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      football(r, x, y, 8, this.t);
      man(100, 160, show ? (hit ? 'jump' : 'down') : 'ready');
    }
    if (show) r.text(hit ? 'Hit!' : 'Missed', 456, 78, { c: mark, size: 16, bold: true, align: 'right' });
    else if (this.stage === 'count') r.text(`Try ${n + 1}`, 456, 78, { c: D.gold, size: 16, bold: true, align: 'right' });
    r.text(`+${Math.min(drillGain(hits), trainCap(this.p.stats[stat]))}`, 456, 214, { c: WHITE, size: 18, bold: true, align: 'right' });
    hints(r, '{tap}: now!');
  },
};

// ---- event -----------------------------------------------------------------------------------

export const event = {
  enter(g) {
    this.t = 0;
    this.result = g.run.eventDone; // already chosen, when the run was reloaded here
    this.text = g.run.event.text;
    if (!this.result) this.mk(g);
  },
  update(g, dt) { this.t += dt; },
  // the options of this step: an event can go on after a choice
  mk(g) {
    const { options, text } = eventView(g.run);
    this.text = text;
    this.list = new Cards({ x: 12, y: 142, w: 456, h: 100, gap: 6, items: options.map((o, i) => ({ text: o.label, desc: o.desc, disabled: !eventOptionOk(g.run, i) })) });
    this.list.idx = Math.max(0, this.list.items.findIndex((it) => !it.disabled));
  },
  event(g, ev) {
    if (this.result) {
      if (ev.type === 'click' || (ev.type === 'key' && ev.action === 'ok')) { completeNode(g.run); g.route(); }
      return;
    }
    const res = this.list.handle(ev);
    if (res?.ok === undefined) return;
    const o = applyEvent(g.run, res.ok);
    if (!o.ok) { audio.play('error'); return; }
    g.bumpCoins();
    this.t = 0;
    if (o.more) { audio.play('coin'); this.mk(g); return; }
    audio.play('perk');
    this.result = o.msg;
  },
  draw(g, r) {
    const e = g.run.event;
    r.rect(0, 0, W, H, PAPER);
    slab(r, 0, 0, 400, 128, accent(), { rt: 60 });
    r.text('On the road', 12, 10, { c: onAccent(), size: 8 });
    r.text(sent(e.title), 11, 22, { c: onAccent(), size: 30, bold: true, max: 340 });
    r.wrap(this.text, 58).forEach((l, i) => r.text(l, 12, 66 + i * 12, { c: onAccent(), size: 9.5, max: 320 }));
    if (e.id === 'betting') football(r, 432, 112 - Math.abs(Math.sin(this.t * 3)) * 62, 9, this.t * 4);
    coinsBar(g, r);
    if (this.result) {
      r.rect(12, 152, 456, 60, INK);
      r.rect(12, 152, 3, 60, accent());
      r.text(sent(this.result), 26, 172, { c: WHITE, size: 14, bold: true, max: 430 });
      hints(r, '{tap}: continue');
      return;
    }
    this.list.draw(r, (it, b, sel) => {
      const c = it.disabled ? FAINT : sel ? WHITE : INK;
      r.text(sent(it.text), b.x + 8, b.y + 9, { c, size: 12, bold: true, max: b.w - 14 });
      r.wrap(it.desc, Math.floor(b.w / 4.3)).slice(0, 7).forEach((l, i) => r.text(l, b.x + 8, b.y + 27 + i * 9.5, { c: it.disabled ? FAINT : sel ? D.dim : C.dim, max: b.w - 14 }));
      if (it.disabled) r.text('Not available', b.x + 8, b.y + b.h - 13, { c: sel ? D.red : C.red, bold: true });
    });
    hints(r, 'Left / Right: choose    {ok}: take it');
  },
};

// ---- reward (elite relic) and perk (boss) ---------------------------------------------------

export const reward = {
  enter(g) {
    this.isPerk = g.run.phase === 'perk';
    const ids = this.isPerk ? g.run.perkChoices : g.run.rewardChoices;
    this.ids = ids;
    this.list = new Cards({ x: 12, y: 62, w: 456, h: this.isPerk ? 112 : 150, gap: 8, items: ids.map((id) => ({ id, o: (this.isPerk ? PERKS : RELICS)[id] })) });
    audio.play('perk');
  },
  event(g, ev) {
    const res = this.list.handle(ev);
    if (res?.ok === undefined) return;
    audio.play('coin');
    if (this.isPerk) choosePerk(g.run, this.ids[res.ok]);
    else chooseReward(g.run, this.ids[res.ok]);
    g.route();
  },
  draw(g, r) {
    header(r, this.isPerk ? 'Boss beaten' : 'Elite beaten', this.isPerk ? 'Choose one perk for the rest of the run.' : 'Choose one relic.');
    coinsBar(g, r);
    const kind = this.isPerk ? '#d28aff' : '#ff9a3a';
    this.list.draw(r, ({ id, o }, b, sel) => {
      iconTile(r, id, b.x + 10, b.y + 13, 34, kind, { tip: false });
      r.wrap(o.name, Math.floor((b.w - 56) / 6.6)).slice(0, 2).forEach((l, i) => r.text(l, b.x + 52, b.y + 12 + i * 15, { c: sel ? WHITE : INK, size: 13, bold: true, max: b.w - 58 }));
      r.wrap(o.desc, Math.floor(b.w / 4.5)).forEach((l, i) => r.text(l, b.x + 10, b.y + 57 + i * 10.5, { c: sel ? '#d5ddd8' : C.dim, size: 8.5, max: b.w - 18 }));
      if (o.tag) { iconTile(r, o.tag, b.x + 10, b.y + b.h - 20, 12, TAGS[o.tag].color); r.text(`${TAGS[o.tag].name}, you have ${tagCounts(g.run)[o.tag]}`, b.x + 27, b.y + b.h - 18, { c: sel ? D.dim : C.dim }); }
    });
    const o = this.list.cur.o, n = this.isPerk ? perkCount(g.run, o) : null;
    if (n !== null) {
      r.text(n, 12, 184, { size: 26, bold: true, c: n ? INK : C.red });
      r.text(o.count ? `${o.unit} in your starting line-up` : `of your ${g.run.squad.length} players get it now`, 32, 197, { c: C.dim });
      if (!o.count) g.run.squad.filter((p) => o.matches(p, startersOf(g.run))).forEach((p, i) => {
        const x = 170 + (i % 3) * 102, y = 186 + Math.floor(i / 3) * 14;
        drawFlag(r, p.nation, x, y);
        r.text(p.name, x + 16, y, { bold: true, max: 82 });
      });
    }
    hints(r, 'Left / Right: choose    {ok}: take it');
  },
};
