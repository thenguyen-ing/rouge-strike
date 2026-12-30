// Wager node, Black Market node and the leaderboard.
import { List, confirms } from './widgets.js';
import { isTouch } from './device.js';
import { C, D, header, coinsBar, coin, wrapped, portrait, statGrid, boxTag, rarityInk, hints, button } from './common.js';
import { UI, WHITE, SLAB, LINE, FAINT, sent } from './theme.js';
import { panel, plate, tab, heading, chosen, cutPath, shade } from './chrome.js';
import { RARITY_NAME } from '../data/players.js';
import { drawFlag } from './flags.js';
import { iconTile, star } from './icons.js';
import { tagChips } from './synergy_ui.js';
import { pill, previewPlayer } from './screens_run.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { RELICS } from '../data/relics.js';
import { CURSES } from '../data/curses.js';
import { EDITIONS } from '../data/editions.js';
import { TAGS } from '../data/tags.js';
import { levelBadge } from './kits.js';
import { cancelNode, completeNode, currentMatch, opponentLevel } from '../engine/run.js';
import { WAGERS, STAKES, placeWager } from '../engine/wager.js';
import { buyMarket } from '../engine/market.js';
import { dateKey, dailyTwist } from '../engine/daily.js';

const inBox = (ev, b) => ev.x >= b.x && ev.x < b.x + b.w && ev.y >= b.y && ev.y < b.y + b.h;

// ---- wager -----------------------------------------------------------------------------------

export const wager = {
  still: true,
  touch: () => [['back', 'Back']],
  enter(g) {
    this.stake = 0;
    this.msg = '';
    this.list = new List({
      x: 12, y: 58, w: 232, rows: 4, rowH: 25, size: 11.5,
      items: [...g.run.wagerChoices.map((id) => ({ text: WAGERS[id].name, right: `x${WAGERS[id].odds}`, id })), { text: 'No bet, just play', id: null }],
    });
  },
  stakeBox: (i) => ({ x: 12 + i * 77, y: 178, w: 72, h: 32 }),
  setStake(i) { this.stake = (i + STAKES.length) % STAKES.length; this.msg = ''; audio.play('move'); },
  event(g, ev) {
    if (ev.type === 'key' && ev.action === 'left') return this.setStake(this.stake - 1);
    if (ev.type === 'key' && ev.action === 'right') return this.setStake(this.stake + 1);
    if (ev.type === 'click') {
      const i = STAKES.findIndex((_, k) => inBox(ev, this.stakeBox(k)));
      if (i >= 0) return this.setStake(i);
    }
    const res = this.list.handle(ev);
    if (res?.cancel) { cancelNode(g.run); g.route(); return null; }
    if (res?.ok === undefined) return null;
    const id = this.list.items[res.ok].id;
    const out = placeWager(g.run, id, STAKES[this.stake]);
    if (!out.ok) { audio.play('error'); this.msg = out.msg; return null; }
    audio.play(id ? 'coin' : 'ok');
    if (id) g.toast(out.msg);
    g.route();
    return null;
  },
  draw(g, r) {
    header(r, 'Wager match', 'Bet on how you will win. Losing the match still ends the run.');
    coinsBar(g, r);
    const info = currentMatch(g.run), id = this.list.cur.id, st = STAKES[this.stake];
    heading(r, 'Your bet', 12, 44, 232, { size: 8.5 });
    this.list.draw(r);
    heading(r, isTouch() ? 'Stake' : 'Stake, Left / Right', 12, 164, 232, { size: 8.5 });
    STAKES.forEach((s, i) => {
      const b = this.stakeBox(i), on = i === this.stake, can = g.run.coins >= s;
      plate(r, b, { lit: on, off: !can });
      coin(r, b.x + 19, b.y + 16 - (on ? 2.6 : 0), 7);
      r.text(s, b.x + 47, b.y + 7 - (on ? 2.6 : 0), { c: can ? C.gold : C.red, bold: true, size: 15, align: 'center' });
    });
    if (this.msg) r.text(sent(this.msg), 12, 222, { c: C.red, bold: true, size: 9 });
    // the slip
    panel(r, 262, 44, 206, 194, { cut: 10, shadow: 3 });
    panel(r, 262, 44, 206, 48, { cut: 10, shadow: 0, tone: UI.gold, edge: UI.goldEdge });
    r.text(id ? sent(WAGERS[id].name) : 'No bet', 273, 51, { c: UI.goldInk, size: 16, bold: true, max: 186 });
    r.text(`vs ${info.stage.team}, level ${opponentLevel(info.stageIdx, info.kind, info.floor, info.level).toFixed(1)}`, 273, 73, { c: UI.goldInk, max: 186 });
    if (id) {
      const w = WAGERS[id];
      r.wrap(w.desc, 40).forEach((l, i) => r.text(l, 272, 104 + i * 11, { size: 9, max: 186 }));
      r.rect(272, 150, 186, 1, LINE);
      r.text(st, 272, 156, { size: 26, bold: true }); r.text('you pay now', 272, 187, { c: C.dim });
      r.text(Math.round(st * w.odds), 366, 156, { c: C.green, size: 26, bold: true }); r.text('you get if right', 366, 187, { c: C.dim });
      r.text('Penalty shoot-out goals do not count.', 272, 222, { c: C.dim, size: 7.5 });
    } else r.text('A normal match for the normal reward.', 272, 104, { size: 9, max: 186 });
    hints(r, '{ok}: confirm    {back}: back to the map');
  },
};

// ---- black market ------------------------------------------------------------------------------

export const market = {
  still: true,
  enter(g, data) {
    if (!data?.keep) { this.foc = 0; this.msg = 'Half price. Every deal has a catch.'; }
    this.armed = null;
    const items = g.run.market.items;
    this.nodes = [
      ...items.map((it, i) => ({ it, i, x: 12 + i * 154, y: 44, w: 148, h: 186 })),
      { action: 'squad', label: 'Squad', x: 12, y: 244, w: 70, h: 18 },
      { action: 'leave', label: 'Leave', x: 376, y: 244, w: 92, h: 18 },
    ];
  },
  activate(g, n) {
    if (n.action === 'squad') { audio.play('ok'); g.go('squad', { back: 'market' }); return; }
    if (n.action === 'leave') { audio.play('ok'); completeNode(g.run); g.route(); return; }
    const b = buyMarket(g.run, n.i);
    this.msg = b.msg;
    audio.play(b.ok ? 'coin' : 'error');
    if (b.ok) { fx.flash('#a02040', 0.25); fx.sparks(n.x + n.w / 2, 90, D.red); }
  },
  event(g, ev) {
    const items = this.nodes.length - 2;
    if (ev.type === 'key') {
      const step = (d) => { this.foc = (this.foc + d + this.nodes.length) % this.nodes.length; audio.play('move'); };
      if (ev.action === 'left') step(-1);
      else if (ev.action === 'right') step(1);
      else if (ev.action === 'down' && this.foc < items) { this.foc = this.foc < items - 1 ? items : items + 1; audio.play('move'); }
      else if (ev.action === 'up' && this.foc >= items) { this.foc = this.foc === items ? 0 : items - 1; audio.play('move'); }
      else if (ev.action === 'ok') this.activate(g, this.nodes[this.foc]);
    } else if (ev.type === 'move' || ev.type === 'click') {
      const i = this.nodes.findIndex((n) => inBox(ev, n));
      if (i < 0) return;
      if (i !== this.foc) { this.foc = i; audio.play('move'); }
      const n = this.nodes[i];
      if (ev.type === 'click' && (n.action || confirms(this, i, ev))) this.activate(g, n);
    }
  },
  drawOffer(g, r, n, focused) {
    const { it, x, w, h } = n, y = n.y - (focused ? 5 : 0);
    panel(r, x, y, w, h + (focused ? 5 : 0), { tone: focused ? ['#4a2c78', '#1d1236'] : ['#2c1e4c', '#140d28'], edge: focused ? C.gold : '#6a4a9c', cut: 8, shadow: 3 });
    r.ctx.save(); cutPath(r.ctx, x + 0.8, y + 0.8, w - 1.6, h + (focused ? 5 : 0) - 1.6, 8); r.ctx.clip();
    if (it.kind === 'player') {
      const p = previewPlayer(g.run, it);
      portrait(r, p, x, y, w, 46);
      pill(r, EDITIONS[it.edition].name, x + 6, y + 6, 26, '#0a1022');
      drawFlag(r, p.nation, x + w - 17, y + 6);
      r.text(p.name, x + 7, y + 50, { bold: true, size: 11, max: w - 14 });
      r.text(`${p.pos}, ${RARITY_NAME[p.rarity].toLowerCase()}`, x + 7, y + 63, { c: rarityInk(p), size: 7.5 });
      tagChips(r, p.tags, x + w - 5, y + 63, { icons: true });
      statGrid(r, p, x + 7, y + 75, w - 10, { compact: true, rowH: 8.6 });
      if (p.box) boxTag(r, p, x + 7 + p.skills.length * 17, y + 104, { max: w - 12 - p.skills.length * 17 });
      p.skills.slice(0, 7).forEach((id, i) => iconTile(r, id, x + 7 + i * 17, y + 101, 14, '#d28aff'));
    } else {
      const o = RELICS[it.id];
      iconTile(r, it.id, x + 8, y + 10, 40, '#ff9a3a', { tip: false });
      r.wrap(o.name, 13).slice(0, 2).forEach((l, i) => r.text(l, x + 56, y + 10 + i * 13, { bold: true, size: 12, max: w - 60 }));
      r.text(o.tag ? `Relic, ${TAGS[o.tag].name.toLowerCase()}` : 'Relic', x + 56, y + 39, { c: C.dim, size: 7.5 });
      wrapped(r, o.desc, x + 8, y + 60, 34);
    }
    // the catch
    const cu = it.curse ? CURSES[it.curse] : null;
    r.rect(x, y + 119, w, 38, cu ? '#8a1c2c' : SLAB); r.rect(x, y + 119, w, 0.8, cu ? '#ff8a78' : LINE);
    if (cu) {
      iconTile(r, cu.id, x + 7, y + 126, 24, '#ff5a5a', { tip: false });
      r.text(cu.name, x + 37, y + 122, { c: WHITE, bold: true, size: 9, max: w - 42 });
      r.wrap(cu.desc, 27).slice(0, 2).forEach((l, i) => r.text(l, x + 37, y + 134 + i * 9, { c: '#ffe1dd', max: w - 42 }));
    } else r.text('No strings attached', x + 8, y + 133, { bold: true });
    const can = g.run.coins >= it.price, on = focused && !it.sold;
    if (on && can) { r.ctx.fillStyle = shade(r.ctx, y + 157, h - 152, UI.gold); r.ctx.fillRect(x, y + 157, w, h - 152); }
    r.text(it.sold ? 'Sold' : it.price, x + w - 8, y + 160, { c: it.sold ? FAINT : !can ? C.red : on ? UI.goldInk : C.gold, bold: true, size: 20, align: 'right' });
    if (on) r.text(can ? '{ok}: take the deal' : `${it.price - g.run.coins} coins short`, x + 10, y + 167, { c: can ? UI.goldInk : C.dim, bold: true, size: 9 });
    if (it.sold) r.rect(x, y, w, h + (focused ? 5 : 0), 'rgba(5,9,20,0.6)');
    r.ctx.restore();
    if (focused) chosen(r, x, y, w, h + 5, { cut: 8 });
  },
  draw(g, r) {
    header(r, 'Black Market', 'Curses last all run. A Training node can lift one.', { tint: '#7a2ad0' }); // another light: this deal is off the books
    coinsBar(g, r);
    this.nodes.forEach((n, i) => (n.it ? this.drawOffer(g, r, n, i === this.foc) : button(r, n, n.label, { focus: i === this.foc, primary: n.action === 'leave' })));
    r.text(sent(this.msg), 92, 248, { c: WHITE, bold: true, max: 276 });
  },
};

// ---- leaderboard ---------------------------------------------------------------------------------

const TABS = ['Today', 'Past dailies', 'Best runs'];

export const scores = {
  still: true,
  touch: () => [['back', 'Back']],
  enter(g, data) { this.tab = data?.tab ?? 0; },
  tabBox: (i) => ({ x: 12 + i * 80, y: 41, w: 76, h: 16 }),
  event(g, ev) {
    if (ev.type === 'key') {
      if (ev.action === 'left' || ev.action === 'right') { this.tab = (this.tab + (ev.action === 'left' ? 2 : 1)) % 3; audio.play('move'); }
      else if (ev.action === 'cancel' || ev.action === 'ok') { audio.play('cancel'); g.go('title'); }
    } else if (ev.type === 'click') {
      const i = TABS.findIndex((_, k) => inBox(ev, this.tabBox(k)));
      if (i >= 0) { this.tab = i; audio.play('move'); }
    }
  },
  draw(g, r) {
    header(r, 'Leaderboard', 'Saved in this browser only');
    TABS.forEach((t, i) => {
      const b = this.tabBox(i), on = i === this.tab;
      tab(r, b, t, { on });
    });
    const S = g.save.scores;
    const today = dateKey(new Date());
    let rows, last;
    if (this.tab === 0) { rows = S.daily[today]?.top ?? []; last = 'Try'; }
    else if (this.tab === 1) {
      rows = Object.keys(S.daily).filter((d) => d !== today).sort().reverse().map((d) => S.daily[d].top[0]).filter(Boolean).slice(0, 12);
      last = 'Date';
    } else { rows = S.runs; last = 'Seed'; }
    panel(r, 12, 60, 456, 170, { cut: 10, shadow: 3 });
    const X = [40, 116, 176, 236, 336];
    ['Score', 'Wins', 'Bosses', 'Goals', 'Level'].forEach((h, i) => r.text(h, i === 4 ? 290 : X[i], 65, { c: C.dim, size: 7 }));
    r.text(last, 458, 65, { c: C.dim, align: 'right', size: 7 });
    if (!rows.length) r.text(this.tab === 0 ? 'No finished daily run today. Start one from the title screen.' : 'Nothing here yet.', 40, 90, { c: C.dim, size: 10 });
    rows.forEach((e, i) => {
      const y = 76 + i * 12.6, first = i === 0;
      if (first) { r.rect(13, y - 1.5, 454, 13, 'rgba(245,190,70,0.16)'); star(r.ctx, 21, y + 5, 3.4); }
      if (this.tab !== 1) r.text(i + 1, 32, y, { c: C.dim, align: 'right' });
      r.text(e.score, X[0], y - 1, { bold: true, size: 9.5, c: first ? C.gold : C.text });
      [e.wins, `${e.bosses}/5`, e.goals].forEach((v, k) => r.text(v, X[k + 1], y, { bold: first }));
      levelBadge(r, e.level, 290, y - 0.5);
      if (e.clear) r.text('Cup won', X[4], y, { c: C.green, bold: true });
      r.text(this.tab === 0 ? `#${e.attempt}` : this.tab === 1 ? e.date : e.seed, 458, y, { c: C.dim, align: 'right' });
    });
    if (this.tab === 0) {
      const t = dailyTwist(today);
      iconTile(r, t.relic, 12, 234, 15, '#ff9a3a'); r.text(`Today starts with ${RELICS[t.relic].name}`, 32, 237, { bold: true });
      iconTile(r, t.curse, 238, 234, 15, '#ff5a5a'); r.text(`and the curse ${CURSES[t.curse].name}`, 258, 237, { c: C.red, bold: true });
    } else r.text('100 a win, 250 a boss, 20 a goal, -10 a goal conceded, 1500 for the cup. 15% more per level.', 12, 236, { c: C.dim, max: 456 });
    hints(r, 'Left / Right: tab    {back}: back');
  },
};
