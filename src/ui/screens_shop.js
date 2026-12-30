// The shop: a hall with four windows (`shop`), and a room with a look of its own behind each (`shop_players`, `shop_tactics`,
// `shop_store`, `shop_training`). Pointing lights a thing up, a click chooses it, the button at the right buys it.
import { W } from './renderer.js';
import { C, coinsBar, wrapped, button, seatIcon, portrait, face, playerColor, sprite, football, coin, editionFrame, editionTag, editionColor, avatarIcon, squadLine, bestStat, drawCard, fmt } from './common.js';
import { UI, CUT, RARITY_EDGE, FAINT, LINE, WHITE, inkOf, sent, title as named } from './theme.js';
import { panel, plate, veil, popup, chip, display, cutPath, shade, tab, gauge, chosen, heading } from './chrome.js';
import { spring, enter as opened } from './motion.js';
import { playerCard, posTag, stars } from './cards.js';
import { iconTile, drawIcon, KIND_STYLE, skillSlots, rankChip } from './icons.js';
import { kindBadge } from './kind_icons.js';
import { kindOf, kindName, SKILL_KINDS } from '../data/skill_kinds.js';
import { previewPlayer, forgetList, drawForget, inside } from './screens_run.js';
import { lookOf } from './look.js';
import { drawFlag } from './flags.js';
import { STAT_NAME } from '../data/stats.js';
import { homeKit, keeperKit } from './kits.js';
import { fx } from './fx.js';
import { audio } from '../audio.js';
import { learners, ED_NOTE, clearTips } from './tips.js';
import { SKILLS, SKILL_SLOTS, RANKS } from '../data/skills.js';
import { RELICS } from '../data/relics.js';
import { PERKS } from '../data/perks.js';
import { COACHES } from '../data/coaches.js';
import { TAGS } from '../data/tags.js';
import { RARITY_COLOR, RARITY_NAME } from '../data/players.js';
import { shortName, NATIONS } from '../data/nations.js';
import { FORMATIONS, FORMATION_EDITIONS, slotsOf, sizeOf } from '../data/tactics.js';
import { canField, starterCount, benchSeats, MAX_BENCH } from '../engine/formations.js';
import { maxSquad, leaveShop } from '../engine/run.js';
import { perkCount } from '../engine/squad_perks.js';
import { tagCounts } from '../engine/synergy.js';
import { packOdds, packRoom } from '../engine/packs.js';
import { PACKS, POS_WORD } from '../data/packs.js';
import { List } from './widgets.js';
import { menuKey } from './screens_map.js';
import { waresOf, soldOut, reroll, rerollCost, refreshShelf, buy, skillTargets, slotsFull, sellPlayer, sellValue, canSell } from '../engine/shop.js';
import { ZONES, BOOTH, roomOf, hall, booth, sign as glyph, pack as drawPack, board, chalkShape, chalkPitch, chalkArrow, slotAt, glow, beam, poly } from './shop_art.js';

const now = () => performance.now() / 1000;
const kitOf = (p) => (p.pos === 'GK' ? keeperKit() : homeKit());
const IDS = Object.keys(ZONES);
const TABS = IDS.map((id, i) => ({ id, x: 164 + i * 58, y: 4.5, w: 55.5, h: 15.5 }));
export const rarityName = (n) => RARITY_NAME[n][0] + RARITY_NAME[n].slice(1).toLowerCase();
const DEAL = { x: 326, y: 214, w: 142, h: 23 };
const X = 330, WD = 134; // the text of the panel at the right

export function top(g, r, name, zone = null) {
  const { ctx } = r;
  r.rect(0, 0, W, 26, 'rgba(5,9,20,0.62)'); r.rect(0, 26, W, 0.8, zone ? ZONES[zone].color : LINE);
  ctx.fillStyle = zone ? ZONES[zone].color : C.gold;
  ctx.beginPath(); ctx.moveTo(9, 5); ctx.lineTo(13, 5); ctx.lineTo(9.6, 21); ctx.lineTo(5.6, 21); ctx.fill();
  display(r, name, 17, 4, 19, { fill: ['#ffffff', '#c9d8ff'], max: 142 });
  if (zone) for (const b of TABS) tab(r, b, ZONES[b.id].short, { on: b.id === zone, icon: (q, x, y, s) => glyph(q, b.id, x, y, s, b.id === zone ? UI.goldInk : inkOf(ZONES[b.id].color)) });
  coinsBar(g, r);
}

// The stamp over a place whose goods you bought: empty until the next stage
function stamp(r, cx, cy, w) {
  const c = r.ctx, h = w * 0.27;
  c.save(); c.translate(cx, cy); c.rotate(-0.14);
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(-w / 2 + 1, -h / 2 + 2, w, h);
  c.fillStyle = shade(c, -h / 2, h, ['#d23a44', '#8d1524']); c.fillRect(-w / 2, -h / 2, w, h);
  c.strokeStyle = '#ffd9cf'; c.lineWidth = 0.7; c.strokeRect(-w / 2 + 1.7, -h / 2 + 1.7, w - 3.4, h - 3.4);
  r.text('SOLD OUT', 0, -h * 0.4, { size: h * 0.66, bold: true, align: 'center', c: '#fff4ec' });
  c.restore();
}

function tag(r, run, it, cx, y, { h = 12 } = {}) {
  const { ctx } = r;
  if (soldOut(it)) return; // the stamp says it
  if (it.sold) { chip(r, 'Yours', cx, y, { color: '#2a3557', c: C.dim, align: 'center', w: 34, h: h - 1, size: 7.6 }); return; }
  const ok = run.coins >= it.price, w = String(it.price).length * h * 0.44 + h * 1.35, x = cx - w / 2;
  cutPath(ctx, x, y + 1.4, w, h, 3); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  cutPath(ctx, x, y, w, h, 3); ctx.fillStyle = ok ? shade(ctx, y, h, UI.gold) : '#4a1a26'; ctx.fill();
  coin(r, x + h * 0.55, y + h / 2, h * 0.32);
  r.text(it.price, x + w - 4, y + h / 2 - h * 0.43, { c: ok ? UI.goldInk : C.red, size: h * 0.76, bold: true, align: 'right' });
}

// ---- windows over a room: selling a player, forgetting a skill ----
const SHUT = { x: 300, y: 212, w: 96, h: 20 }; // the way out for a mouse
export const Windows = {
  shutLabel: 'Back',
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
  drawModal(g, r) {
    clearTips();
    if (this.shut !== this.mode) { this.shut = this.mode; this.openAt = performance.now(); }
    const k = opened((performance.now() - this.openAt) / 1000);
    veil(r, k);
    popup(r, 70, 24, 340, 222, k, () => this.drawWindow(g, r));
  },
  drawWindow(g, r) {
    if (this.mode === 'forget') {
      drawForget(r, this.flist, this.pupil, g.run.shop.items[this.pendingIdx].id, 84, 38);
    } else {
      r.text('Sell a player', 84, 38, { bold: true, size: 16 });
      r.text('You get half of what he is worth. Keep enough players for your formation.', 84, 57, { c: C.dim });
      this.slist.draw(r);
      const p = this.sellItems[this.slist.idx]?.p;
      if (p) r.text(`+${sellValue(p)} coins`, 84, 212, { bold: true, size: 15 });
    }
    r.text(this.msg ? sent(this.msg) : '', 396, 194, { bold: true, align: 'right', max: 312 });
    r.text('{ok}: confirm    {back}: back', 84, 232, { c: C.dim, size: 7.5 });
    button(r, SHUT, this.shutLabel, { focus: this.onShut, name: 'shut window' });
  },
  modalEvent(g, ev) {
    if (ev.type === 'move' || ev.type === 'click') this.onShut = inside(ev, SHUT);
    const sell = this.mode === 'sell', out = ev.type === 'click' && this.onShut, res = out ? { cancel: true } : (sell ? this.slist : this.flist).handle(ev);
    if (out) audio.play('cancel');
    if (res?.cancel) { this.mode = 'list'; this.msg = ''; this.onShut = false; this.mk(g); return; }
    if (res?.ok === undefined) return;
    if (sell) {
      const p = this.sellItems[res.ok].p, chk = canSell(g.run, p.uid);
      if (!chk.ok) { audio.play('error'); this.msg = chk.msg; return; }
      this.msg = sellPlayer(g.run, p.uid).msg; audio.play('sell'); this.mkSell(g);
      return;
    }
    const s = this.flist.items[res.ok];
    if (s.disabled) { audio.play('error'); this.msg = 'HE KEEPS THIS ONE FOR GOOD'; return; }
    this.mode = 'list'; this.teach(g, s.id);
  },
};
// arrows go to the nearest thing on that side
function nearest(nodes, i, dx, dy) {
  const c = nodes[i], cx = c.x + c.w / 2, cy = c.y + c.h / 2;
  let best = i, bs = Infinity;
  nodes.forEach((n, k) => {
    const ox = n.x + n.w / 2 - cx, oy = n.y + n.h / 2 - cy, along = dx ? ox * dx : oy * dy, across = Math.abs(dx ? oy : ox);
    if (k === i || along <= 4) return;
    const sc = along + across * 2.2;
    if (sc < bs) { bs = sc; best = k; }
  });
  return best;
}
const DIR = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

// ---- the hall ----
export const hub = {
  ...Windows,
  touch: () => [['back', 'Back']],
  enter(g, d) { g.run.shopNew = false; refreshShelf(g.run); this.mode = 'list'; this.msg = ''; this.foc = d?.from ? IDS.indexOf(d.from) : this.foc ?? 0; this.mk(g); },
  mk(g) {
    this.nodes = [...BOOTH.map((b) => ({ ...b, booth: b.id })),
      { action: 'sell', label: 'Sell a player', x: 12, y: 244, w: 84, h: 20 }, { action: 'squad', label: 'Squad', x: 101, y: 244, w: 56, h: 20 },
      { action: 'leave', label: g.run.phase === 'intro' ? 'To the match' : 'To the map', x: 376, y: 244, w: 92, h: 20 }];
  },
  go(g, n) {
    audio.play('ok');
    if (n.booth) g.go(`shop_${n.booth}`);
    else if (n.action === 'sell') { this.mkSell(g); this.mode = 'sell'; this.msg = 'SELL FOR HALF THE VALUE'; } else if (n.action === 'squad') g.go('squad', { back: 'shop' });
    else this.leave(g);
  },
  leave(g) { leaveShop(g.run); g.route(); }, // to wherever the run is: the map, or the match it is about to play
  event(g, ev) {
    if (this.mode !== 'list') { this.modalEvent(g, ev); return; }
    if (menuKey(ev) || (ev.type === 'key' && ev.action === 'cancel')) { audio.play('cancel'); this.leave(g); return; }
    if (ev.type === 'key') {
      if (DIR[ev.action]) { this.foc = nearest(this.nodes, this.foc, ...DIR[ev.action]); audio.play('move'); } else if (ev.action === 'ok') this.go(g, this.nodes[this.foc]);
      return;
    }
    if (ev.type !== 'move' && ev.type !== 'click') return;
    const i = this.nodes.findIndex((n) => inside(ev, n));
    if (i < 0) return;
    if (i !== this.foc) { this.foc = i; audio.play('move'); }
    if (ev.type === 'click') this.go(g, this.nodes[i]);
  },
  draw(g, r) {
    const run = g.run, t = now(), modal = this.mode !== 'list';
    hall(r);
    this.nodes.forEach((n, i) => {
      const lit = !modal && i === this.foc;
      if (!n.booth) { button(r, n, n.label, { focus: lit, primary: n.action === 'leave' }); return; }
      const z = ZONES[n.booth], k = spring(`booth ${n.booth}`, lit ? 1 : 0, { settle: 0.22 });
      booth(r, run, n, t, k);
      display(r, z.name, n.x + n.w / 2, n.y + 2.4, 14.5, { fill: ['#ffffff', '#f1f4ff'], align: 'center', max: 102, edge: 'rgba(5,9,20,0.75)' });
      if (lit) chosen(r, n.x - 1.5, n.y, n.w + 3, n.h, { cut: 0.01 });
    });
    top(g, r, 'Shop');
    r.text(`Squad ${run.squad.length} of ${maxSquad(run)}`, 392, 8, { c: C.dim, size: 8.5, align: 'right' });
    if (modal) this.drawModal(g, r); else this.shut = null;
  },
};

// ---- what the rooms have in common ----
const Room = {
  ...Windows,
  touch: () => [['back', 'Back']],
  enter(g, d) { this.mode = 'list'; this.msg = d?.msg ?? ''; this.hov = -1; this.onDeal = false; this.foc = d?.keep ? this.foc ?? 0 : 0; refreshShelf(g.run); this.mk(g); this.focused?.(g); },
  mk(g) {
    this.nodes = [...this.layout(g),
      { action: 'reroll', label: 'New stock', sub: `${rerollCost(g.run, this.id)}`, x: 12, y: 244, w: 84, h: 20 },
      { action: 'sell', label: 'Sell', x: 101, y: 244, w: 46, h: 20 }, { action: 'squad', label: 'Squad', x: 152, y: 244, w: 46, h: 20 },
      { action: 'hub', label: 'Leave the room', x: 376, y: 244, w: 92, h: 20 }];
    if (this.foc >= this.nodes.length) this.foc = 0;
  },
  say(m, sound) { this.msg = m; if (sound) audio.play(sound); },
  act(g, n) {
    const run = g.run;
    if (n.action === 'hub') { audio.play('cancel'); g.go('shop', { from: this.id }); } else if (n.action === 'squad') { audio.play('ok'); g.go('squad', { back: `shop_${this.id}` }); } else if (n.action === 'sell') { audio.play('ok'); this.mkSell(g); this.mode = 'sell'; this.msg = 'SELL FOR HALF THE VALUE'; } else if (n.action === 'reroll') {
      const was = this.nodes.map((q) => q.it), out = reroll(run, this.id);
      this.mk(g);
      if (out.ok) this.nodes.forEach((q, i) => { if (q.it && q.it !== was[i]) fx.sparks(q.x + q.w / 2, q.y + q.h / 2, '#ffd24a'); });
      this.focused?.(g); this.say(out.msg, out.ok ? 'coin' : 'error');
    } else this.deal(g, n);
  },
  deal(g, n) {
    const run = g.run, it = n.it;
    if (it.sold) { this.say(it.owned ? 'YOU ALREADY HAVE IT' : 'SOLD OUT UNTIL THE NEXT STAGE', 'error'); return; }
    const b = buy(run, run.shop.items.indexOf(it));
    this.say(b.msg, b.ok ? 'coin' : 'error');
    if (b.ok) fx.sparks(n.x + n.w / 2, n.y + n.h / 2, '#ffd24a');
    this.mk(g);
  },
  pick(g, i) { if (i === this.foc) return; this.foc = i; this.msg = ''; audio.play('move'); this.focused?.(g); },
  hop(g, d) { audio.play('move'); g.go(`shop_${IDS[(IDS.indexOf(this.id) + d + 4) % 4]}`); },
  // Pointing lights a thing up, a click chooses it, the button at the right buys it. The keyboard buys with ok.
  event(g, ev) {
    if (this.mode !== 'list') { this.modalEvent(g, ev); return; }
    if (menuKey(ev) || (ev.type === 'key' && ev.action === 'cancel')) { this.act(g, { action: 'hub' }); return; }
    if (ev.type === 'char' && (ev.key === 'q' || ev.key === 'e')) { this.hop(g, ev.key === 'q' ? -1 : 1); return; }
    if (ev.type === 'key') {
      if (DIR[ev.action]) this.pick(g, nearest(this.nodes, this.foc, ...DIR[ev.action]));
      else if (ev.action === 'ok') this.act(g, this.nodes[this.foc]);
      return;
    }
    if (ev.type !== 'move' && ev.type !== 'click') return;
    const click = ev.type === 'click', tb = TABS.find((b) => inside(ev, b));
    if (tb) { if (click && tb.id !== this.id) { audio.play('ok'); g.go(`shop_${tb.id}`); } return; }
    this.onDeal = inside(ev, DEAL) && !this.nodes[this.foc].action;
    this.hov = this.nodes.findIndex((n) => inside(ev, n));
    if (!click) return;
    if (this.onDeal) { this.act(g, this.nodes[this.foc]); return; }
    const n = this.nodes[this.hov];
    if (n?.action) this.act(g, n); else if (n) this.pick(g, this.hov);
  },
  draw(g, r) {
    const modal = this.mode !== 'list', full = waresOf(g.run, this.id).every(soldOut), change = !modal && !full && [this.foc, this.hov].some((i) => this.nodes[i]?.action === 'reroll');
    roomOf(r, this.id);
    this.nodes.forEach((n, i) => {
      const f = !modal && i === this.foc, h = !modal && i === this.hov;
      if (n.action) button(r, n, n.label, { focus: f || h, sub: n.sub, disabled: n.action === 'reroll' && (full || g.run.coins < rerollCost(g.run, this.id)) });
      else {
        this.thing(g, r, n, f, h);
        if (n.it && soldOut(n.it)) stamp(r, ...this.stampAt(n)); else if (n.it && change) chosen(r, n.x, n.y, n.w, n.h, { color: '#7dffb0', line: 1 }); // these would change
      }
    });
    this.over?.(g, r);
    panel(r, 320, 31, 154, 210, { cut: 10, shadow: 3 });
    const n = this.nodes[this.foc];
    if (n.action) this.about(g, r, n); else this.detail(g, r, n);
    top(g, r, ZONES[this.id].name, this.id);
    r.text(sent(this.msg), 206, 249, { bold: true, max: 164, c: C.gold });
    if (modal) this.drawModal(g, r); else this.shut = null;
  },
  stampAt: (n) => [n.x + n.w / 2, n.y + n.h * 0.45, Math.min(66, n.w - 8)],
  about(g, r, n) {
    r.text(n.label, X, 40, { bold: true, size: 15 });
    wrapped(r, { reroll: waresOf(g.run, this.id).every(soldOut) ? 'You bought everything in this room. New goods arrive in the next stage.' : `New goods for everything you have not bought here, for ${rerollCost(g.run, this.id)} coins. ${this.id === 'players' ? 'Other kinds of packs may come: the better the players inside, the rarer the pack. ' : ''}What you bought stays sold out until the next stage. Each further time costs 10 more here, until you choose your next place on the map.`, sell: 'Sell spare players for half of what they are worth.', squad: 'Check and reorder your line-up before you buy.', hub: 'The shop stays open: come back at any time, from the map or before a match. New goods arrive in every stage.' }[n.action], X, 60, 33, C.dim, 9.6);
  },
  buyKey(g, r, it, label) {
    const short = it.price - g.run.coins;
    button(r, DEAL, it.sold ? (it.owned ? 'You have it' : 'Sold out') : short > 0 ? `${short} coins short` : label, { primary: true, disabled: it.sold || short > 0, sub: it.sold ? '' : `${it.price}`, focus: this.onDeal, size: 11, name: `deal ${this.id}` });
  },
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
};

// ---- transfer market ----
export const players = {
  ...Room, id: 'players',
  layout(g) {
    const list = waresOf(g.run, 'players');
    return [...list.filter((i) => i.kind === 'player').map((it, i) => ({ it, x: 12 + i * 102, y: 46, w: 97, h: 84 })), ...list.filter((i) => i.kind === 'pack').map((it, i, { length: n }) => ({ it, x: 12 + (i * 306) / n, y: 146, w: 306 / n - 5, h: 93 }))];
  },
  deal(g, n) {
    const { it } = n;
    if (it.kind === 'pack' && it.sold) { this.say('SOLD OUT UNTIL THE NEXT STAGE', 'error'); return; }
    Room.deal.call(this, g, n);
    if (g.run.pack) g.go('pack');
  },
  thing(g, r, n, f, h) {
    const { it } = n;
    if (it.kind === 'player') { this.drawPlayerCard(g, r, n, f); if (h && !f) chosen(r, n.x, n.y, n.w, n.h, { color: WHITE, line: 0.8 }); return; }
    const k = spring(`pack ${n.x}`, f ? 1 : h ? 0.5 : 0), cx = n.x + n.w / 2, c = r.ctx;
    if (k > 0.02) glow(c, cx, 184, 52, PACKS[it.id].tone[1], 0.75 * k);
    drawPack(r, it, cx, 182 - k * 4, 72 + k * 3, { t: now(), lit: f, off: it.sold });
    if (f) poly(c, [[cx - 26, 218.5], [cx + 26, 218.5], [cx + 22, 221], [cx - 22, 221]], C.gold);
    tag(r, g.run, it, cx, 225, { h: 13 });
  },
  onShelf(g, r, n, focused, rim, inside) {
    const { it, x, y, w, h } = n;
    plate(r, n, { lit: focused, off: it.sold, rim, name: `shelf ${x} ${y}` }, () => {
      inside(y);
      this.price(g, r, it, x + w - 4, y + h - 3.5, h < 50 ? 11 : 14);
    });
  },
  // gold: yours to buy; dark red: too dear; green: you have it
  price(g, r, it, x, y, h) {
    if (soldOut(it)) return;
    if (it.sold) { chip(r, it.owned ? 'Yours' : 'Sold', x, y - 11, { color: it.owned ? '#1f7a50' : '#2a3557', c: it.owned ? C.text : C.dim, align: 'right', w: 32, h: 11, size: 7.8 }); return; }
    const afford = g.run.coins >= it.price, t = String(it.price), z = h * 0.75, w = t.length * z * 0.58 + h + 7, { ctx } = r;
    cutPath(ctx, x - w, y - h, w, h, 3);
    ctx.fillStyle = afford ? shade(ctx, y - h, h, UI.gold) : '#4a1a26'; ctx.fill();
    coin(r, x - w + h * 0.6, y - h / 2, h * 0.33);
    r.text(t, x - 4.5, y - h / 2 - z * 0.56, { c: afford ? UI.goldInk : C.red, size: z, bold: true, align: 'right' });
  },
  drawPlayerCard(g, r, n, focused) {
    const { it, x, w } = n, p = previewPlayer(g.run, it), { ctx } = r;
    this.onShelf(g, r, n, focused, RARITY_EDGE[p.rarity][1], (y) => {
      ctx.save();
      cutPath(ctx, x + 0.8, y + 0.8, w - 1.6, n.h - 1.6, CUT.m); ctx.clip();
      if (it.sold) ctx.globalAlpha = 0.3;
      portrait(r, p, x, y, w, 43);
      ctx.restore();
      if (!it.sold) { drawFlag(r, p.nation, x + w - 19, y + 6, 11, 7.4); posTag(r, p.pos, x + 0.8, y + 34, { w: 19, h: 9.5, size: 8 }); stars(r, p.rarity, x + 31, y + 39, { size: 3, gap: 6.2 }); }
      r.text(p.name, x + 7, y + 45, { c: it.sold ? FAINT : C.text, bold: true, size: 9.5, max: w - 12 });
      const k = bestStat(p), v = p.stats[k];
      const nw = r.text(fmt(v), x + 7, y + 60, { c: it.sold ? FAINT : C.text, size: 14, bold: true, measure: true });
      r.text(STAT_NAME[k], x + 10 + nw, y + 66, { c: it.sold ? FAINT : C.dim, size: 7 });
    });
    if (!it.sold) editionFrame(r, x, n.y - (focused ? 2.6 : 0), w, n.h, it.edition);
  },
  aboutPlayer(g, r, it) {
    const { run } = g, p = previewPlayer(run, it), same = run.squad.filter((q) => q.pos === p.pos), k = bestStat(p), d = p.stats[k] - Math.max(0, ...same.map((q) => q.stats[k]));
    let y = drawCard(r, p, X, 36, WD) + 2;
    r.text(`${STAT_NAME[k]} ${d > 0 ? '+' : ''}${fmt(d)} on your best ${p.pos}`, X, y, { c: d > 0 ? C.green : C.dim, bold: d > 0 });
    y = this.drawTagGain(g, r, p.tags, X, y + 13);
    r.text(`From ${NATIONS[p.nation].name}`, X, y, { c: C.dim });
    if (it.edition !== 'base') wrapped(r, ED_NOTE[it.edition], X, y + 11, 42, inkOf(editionColor(it.edition)));
    this.buyKey(g, r, it, 'Buy');
  },
  over(g, r) {
    heading(r, 'Sign a player directly', 12, 33, 301, { note: 'You know who you get', size: 9, color: '#b49bff' });
    heading(r, 'Open a pack', 12, 135, 301, { note: 'Cheaper, but you see them after you pay', size: 9, color: '#b49bff' });
  },
  detail(g, r, n) {
    const { it } = n, run = g.run;
    if (it.kind === 'player') { this.aboutPlayer(g, r, it); return; }
    const k = PACKS[it.id], odds = packOdds(run, it.id), sum = odds.reduce((a, b) => a + b, 0), free = packRoom(run);
    drawPack(r, it, X + 20, 68, 60);
    r.text(`${k.name} pack`, X + 48, 38, { bold: true, size: 13, max: WD - 48 });
    r.text(`${k.slots} players inside`, X + 48, 57, { size: 9, bold: true });
    r.text(`Keep up to ${k.keep}`, X + 48, 69, { size: 9, bold: true, c: C.gold });
    if (it.pos) r.text(`Only ${POS_WORD[it.pos].toLowerCase()}s`, X + 48, 81, { size: 8.5, c: inkOf(k.tone[1]) });
    if (it.nation) { drawFlag(r, it.nation, X + 49, 83.5, 12, 8); r.text(NATIONS[it.nation].name, X + 65, 81.5, { size: 8.5, bold: true, max: WD - 66 }); }
    let y = wrapped(r, k.desc, X, 104, 34, C.dim) + 4;
    r.text(k.sure ? 'Chances of the other cards' : 'Chances of each card', X, y, { bold: true, size: 8 }); y += 12;
    odds.forEach((v, i) => {
      r.text(rarityName(i + 1), X, y, { c: v ? inkOf(RARITY_COLOR[i + 1]) : FAINT, size: 8, bold: true });
      gauge(r, X + 44, y + 3, WD - 72, 3.4, v / sum, RARITY_COLOR[i + 1]);
      r.text(`${Math.round((v / sum) * 100)}%`, X + WD, y, { c: v ? C.text : FAINT, size: 8, bold: true, align: 'right' });
      y += 10.5;
    });
    y = wrapped(r, 'You can turn them all down, but you do not get your coins back.', X, y + 2, 34, C.dim) + 1;
    r.text(free > 0 ? `Room for ${free} more in your squad` : 'Your squad is full: sell someone first', X, y, { c: free > 0 ? C.green : C.red, bold: true, size: 8, max: WD });
    this.buyKey(g, r, it, 'Buy and open');
  },
};

// ---- tactics room ----
export const tactics = {
  still: true,
  ...Room, id: 'tactics',
  layout(g) {
    const list = waresOf(g.run, 'tactics');
    return [...list.filter((i) => i.kind === 'formation').map((it, i) => ({ it, x: 12 + (i % 2) * 88, y: 33 + Math.floor(i / 2) * 86, w: 84, h: 82 })), ...list.filter((i) => i.kind === 'bench').map((it) => ({ it, x: 12, y: 206, w: 172, h: 32 }))];
  },
  thing(g, r, n, f, h) {
    const { it, x, w } = n, c = r.ctx, up = spring(`board ${x} ${n.y}`, f ? 2 : h ? 1 : 0), y = n.y - up, bench = it.kind === 'bench';
    c.save(); if (it.sold) c.globalAlpha = 0.45;
    if (bench) {
      panel(r, x, y, w, n.h, { tone: ['#6d4526', '#4a2c16'], edge: '#a8703c', cut: 4 });
      seatIcon(r, x + 5, y + 4.5, 23); r.text('One more bench seat', x + 34, y + 5, { bold: true, size: 9.5 }); r.text('Room for one more player', x + 34, y + 17, { size: 7.6, c: '#e8cba8' });
    } else {
      board(r, x, y, w, n.h);
      chalkShape(r, it.id, x + 7, y + 7, 40, 54, { dot: 2.5 });
      r.text(sizeOf(it.id), x + 64, y + 9, { size: 24, bold: true, align: 'center', c: '#f4fbf4' }); r.text('players', x + 64, y + 34, { size: 7.4, align: 'center', c: '#bfe0cb' });
      r.text(FORMATIONS[it.id].name, x + 7, y + 64.5, { bold: true, size: 9, max: 41, c: '#f4fbf4' });
      if (it.edition !== 'base') { editionTag(r, x + 53, y + 47, it.edition, { w: 23, h: 9 }); editionFrame(r, x, y, w, n.h, it.edition, { size: 1.6 }); }
    }
    c.restore();
    tag(r, g.run, it, x + w - 20, y + n.h - (bench ? 21 : 18), { h: 12 });
    if (f || h) chosen(r, x, y, w, n.h, { cut: bench ? 4 : 0.01, color: f ? C.gold : WHITE, line: f ? 1.4 : 0.8 });
  },
  // the big board: your own men in the formation you are looking at
  over(g, r) {
    const cur = this.nodes[this.foc].it, id = cur?.kind === 'formation' ? cur.id : g.run.formation, c = r.ctx, x = 192, y = 33, w = 122, h = 205;
    board(r, x, y, w, h, 4);
    r.text(FORMATIONS[id].name, x + w / 2, y + 6, { bold: true, size: 11, align: 'center', c: '#f4fbf4' });
    const px = x + 11, py = y + 21, pw = w - 22, ph = h - 43, slots = slotsOf(id), pool = [...g.run.squad];
    chalkPitch(c, px, py, pw, ph, 0.55);
    const take = (f) => { const i = pool.findIndex(f); return i < 0 ? null : pool.splice(i, 1)[0]; };
    const men = slots.map((s) => take((p) => p.pos === s.role)).map((p, i) => p ?? (slots[i].role === 'GK' ? null : take((q) => q.pos !== 'GK')));
    for (const s of slots) { const [a, b] = slotAt(s, px, py, pw, ph); if (s.role === 'MF' || s.role === 'FW') chalkArrow(c, a, b - 9, (s.y > 16 ? -1 : s.y < 16 ? 1 : 0) * 8, -17); }
    slots.forEach((s, i) => {
      const [a, b] = slotAt(s, px, py, pw, ph), p = men[i], z = 8.5;
      if (!p) { r.circle(a, b, z, '#17402f'); c.strokeStyle = C.red; c.lineWidth = 1.1; c.setLineDash([2.4, 2]); c.beginPath(); c.arc(a, b, z, 0, 7); c.stroke(); c.setLineDash([]); r.text(s.role, a, b - 5, { c: C.red, bold: true, size: 9, align: 'center' }); return; }
      r.circle(a, b, z + 1.2, p.pos === s.role ? '#f4fbf4' : C.gold); r.circle(a, b, z, playerColor(p));
      c.save(); c.beginPath(); c.arc(a, b, z, 0, 7); c.clip(); face(r, lookOf(p), kitOf(p), a - z, b - z, z * 2, z * 2, { s: 0.145, cy: 0.62 }); c.restore();
    });
    const miss = men.filter((p) => !p).length, off = men.filter((p, i) => p && p.pos !== slots[i].role).length;
    r.text(miss ? `${miss} ${miss === 1 ? 'player' : 'players'} short` : off ? `${off} out of position` : 'Everybody fits', x + w / 2, y + h - 17, { bold: true, size: 9, align: 'center', c: miss ? '#ffb0a5' : off ? C.gold : '#a8f0c4' });
  },
  detail(g, r, n) {
    const { it } = n, run = g.run;
    if (it.kind === 'bench') {
      const seats = benchSeats(run);
      seatIcon(r, X, 37, 38);
      r.text('Bench seat', X + 46, 36, { bold: true, size: 13, max: WD - 46 }); r.text('For the rest of the run', X + 46, 66, { c: C.dim, size: 7.5 });
      r.text(it.sold ? `${seats} seats` : `${seats} to ${seats + 1} seats`, X, 87, { bold: true, size: 14 });
      wrapped(r, `Room for one more player on the bench. You can have up to ${MAX_BENCH} seats.`, X, 110, 32);
      this.buyKey(g, r, it, 'Buy');
      return;
    }
    const f = FORMATIONS[it.id], size = sizeOf(it.id), own = run.formations[it.id], gk = run.squad.some((p) => p.pos === 'GK'), short = Math.max(0, size - 1 - run.squad.filter((p) => p.pos !== 'GK').length);
    r.text(f.name, X, 37, { bold: true, size: 15, max: WD });
    r.text(`${it.id}, ${size} players`, X, 56, { c: C.dim, size: 8.5 });
    editionTag(r, X + 84, 56, it.edition, { w: 28, h: 11 });
    let y = wrapped(r, f.desc, X, 74, 32) + 5;
    if (it.edition !== 'base') y = wrapped(r, FORMATION_EDITIONS[it.edition].desc, X, y, 32, C.gold) + 5;
    if (own && !it.sold) y = wrapped(r, 'You own the plain one. This one is better.', X, y, 32, C.dim) + 5;
    else if (size > starterCount(run)) y = wrapped(r, 'More men than the other side: +4% power for each.', X, y, 32, C.dim) + 5;
    const ok = canField(run.squad, it.id);
    wrapped(r, ok ? 'You have the players for it.' : !gk ? 'You need a goalkeeper for it.' : `Sign ${short} more outfield ${short === 1 ? 'player' : 'players'} to use it.`, X, y, 32, ok ? C.green : C.red);
    this.buyKey(g, r, it, 'Buy');
  },
};

// ---- club store ----
const dataOf = (it) => ({ relic: RELICS, perk: PERKS })[it.kind][it.id];
export const store = {
  still: true,
  ...Room, id: 'store',
  layout(g) {
    const list = waresOf(g.run, 'store');
    return [...list.filter((i) => i.kind === 'relic').map((it, i) => ({ it, x: 10 + i * 75, y: 34, w: 74, h: 98 })), ...list.filter((i) => i.kind === 'perk').map((it, i) => ({ it, x: 10 + i * 100, y: 138, w: 99, h: 100 }))];
  },
  thing(g, r, n, f, h) {
    const { it, x, w } = n, c = r.ctx, perk = it.kind === 'perk', o = dataOf(it), Y = perk ? 210 : 106, cx = x + w / 2, k = spring(`ware ${x} ${n.y}`, f ? 1 : h ? 0.5 : 0), z = perk ? 40 : 46;
    if (k > 0.02) { beam(c, cx, Y - 72, Y, 10, 34, '#fff0c8', 0.6 * k); glow(c, cx, Y - 26, 40, perk ? '#b98aff' : '#ffc46a', 0.5 * k); }
    poly(c, [[cx - 25, Y - 5], [cx + 25, Y - 5], [cx + 28, Y], [cx - 28, Y]], perk ? '#3b2a5e' : '#2b1a0e'); poly(c, [[cx - 25, Y - 5], [cx + 25, Y - 5], [cx + 25, Y - 4.2], [cx - 25, Y - 4.2]], perk ? '#b393f0' : '#c58a50'); // its stand
    if (!it.sold || soldOut(it)) {
     c.save(); if (it.sold) c.globalAlpha = 0.28;
      c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(cx, Y - 4.6, z * 0.36, 1.8, 0, 0, 7); c.fill(); drawIcon(r, it.id, cx - z / 2, Y - 6 - z - k * 4, z); c.restore(); }
    if (perk) { // under glass
      const a = cx - 28, b = Y - 56;
      r.rect(a, b, 56, 51, 'rgba(190,170,255,0.09)'); c.strokeStyle = f ? '#e4d6ff' : 'rgba(205,185,255,0.6)'; c.lineWidth = 0.8; c.strokeRect(a, b, 56, 51);
      poly(c, [[a + 34, b], [a + 44, b], [a + 22, b + 51], [a + 12, b + 51]], 'rgba(255,255,255,0.14)'); poly(c, [[a + 48, b], [a + 51, b], [a + 29, b + 51], [a + 26, b + 51]], 'rgba(255,255,255,0.14)');
      r.rect(a - 1.5, b - 2, 59, 2.4, '#d9c6ff');
    } else if (o.tag && !it.sold) iconTile(r, o.tag, x + w - 15, Y - 68, 11, TAGS[o.tag].color);
    r.text(o.name, cx, Y + 1.6, { c: it.sold ? '#c9a27c' : f ? '#fff3c4' : WHITE, bold: true, size: 8.4, align: 'center', max: w - 4 });
    r.rect(cx - 0.3, Y + 11.5, 0.6, 3.5, '#e8cfa8');
    tag(r, g.run, it, cx, Y + 14, { h: 12 });
    if (f || h) chosen(r, x + 2, Y - 72, w - 4, 85, { cut: 4, color: f ? C.gold : WHITE, line: f ? 1.1 : 0.6 });
  },
  over(g, r) {
    chip(r, 'Items', 11, 31, { color: '#ffb868', h: 11, size: 8.4, w: 30 }); chip(r, 'Perks', 11, 135, { color: '#c9a6ff', h: 11, size: 8.4, w: 30 });
  },
  detail(g, r, n) {
    const { it } = n;
    const o = dataOf(it), perk = it.kind === 'perk';
    iconTile(r, it.id, X, 37, 38, KIND_STYLE[it.kind].color, { tip: false });
    r.wrap(o.name, 13).slice(0, 2).forEach((l, i) => r.text(l, X + 46, 36 + i * 14, { bold: true, size: 13, max: WD - 46 }));
    r.text(perk ? 'Perk, for the whole run' : 'Relic, always on', X + 46, 66, { c: C.dim, size: 7.5 });
    let y = wrapped(r, o.desc, X, 85, 31, C.text) + 6;
    if (perk) {
      const n = perkCount(g.run, o);
      if (n !== null) y = wrapped(r, o.count ? `${n} ${n === 1 ? o.unit.replace(/ies$/, 'y').replace(/s$/, '') : o.unit} in your starting line-up now.` : `${n} of your ${g.run.squad.length} players get it now.`, X, y, 32, n ? C.green : C.red) + 6;
      wrapped(r, 'You also choose one for free each time you beat a boss.', X, y, 32, C.dim);
    } else {
      y = wrapped(r, 'Works for the whole team for the rest of the run.', X, y, 32, C.dim) + 6;
      if (o.tag) this.drawTagGain(g, r, [o.tag], X, y);
    }
    this.buyKey(g, r, it, 'Buy');
  },
};

// ---- training centre ----
const SHOW = { shoot: 'kick', low: 'kick', pass: 'kick', wall: 'kick', high: 'jump', air: 'jump', dribble: 'run', intercept: 'run', tackle: 'slide', block: 'ready', save: 'dive', rush: 'dive' };
export const training = {
  ...Room, id: 'training',
  enter(g, d) { this.sel = 0; if (!d?.keep) this.uid = null; Room.enter.call(this, g, d); },
  get item() { return this.nodes[this.sel].it; },
  layout(g) {
    const sq = g.run.squad, n = sq.length, w = Math.min(42, (301 - (n - 1) * 2.5) / n);
    return [...waresOf(g.run, 'training').map((it, i) => ({ it, x: 12 + i * 61, y: 32, w: 58, h: 118 })), ...sq.map((p, i) => ({ p, x: 12 + i * (w + 2.5), y: 169, w, h: 58 }))];
  },
  // choosing a skill puts the first man forward who has a free place for it
  focused(g) {
    const n = this.nodes[this.foc];
    if (n.p) this.uid = n.p.uid;
    if (n.it) this.sel = this.foc;
    if (n.p || this.item.kind !== 'skill') return;
    const ok = skillTargets(g.run, this.item.id);
    if (!ok.some((p) => p.uid === this.uid)) this.uid = (ok.find((p) => !slotsFull(p)) ?? ok[0])?.uid ?? null;
  },
  one(g) { return g.run.squad.find((p) => p.uid === this.uid) ?? null; },
  deal(g, n) {
    const run = g.run, it = this.item, p = this.one(g);
    if (it.kind === 'coach') { Room.deal.call(this, g, this.nodes[this.sel]); return; }
    if (it.sold) { this.say('SOLD OUT UNTIL THE NEXT STAGE', 'error'); return; }
    if (run.coins < it.price) { this.say('NOT ENOUGH COINS', 'error'); return; }
    if (!p) { this.say('CHOOSE WHO TRAINS', 'error'); return; }
    if (!skillTargets(run, it.id).includes(p)) { this.say(p.skills.includes(it.id) ? 'HE KNOWS IT ALREADY' : 'HE CANNOT LEARN THIS', 'error'); return; }
    this.pendingIdx = run.shop.items.indexOf(it);
    if (!slotsFull(p)) { this.teach(g); return; }
    audio.play('ok'); this.flist = forgetList(p, { x: 84, y: 98, w: 312 }); this.pupil = p; this.mode = 'forget'; this.msg = '';
  },
  teach(g, forget = null) {
    const b = buy(g.run, this.pendingIdx, this.uid, forget), n = this.nodes[this.sel];
    this.say(b.msg, b.ok ? 'coin' : 'error');
    if (b.ok) fx.confetti(n.x + n.w / 2, n.y + 60);
  },
  thing(g, r, n, f, h) {
    if (n.p) { this.trainee(g, r, n, f, h); return; }
    const { it, x, y, w } = n, c = r.ctx, cx = x + w / 2, on = this.item === it, t = now(), s = it.kind === 'skill' ? SKILLS[it.id] : null, o = s ?? COACHES[it.id];
    panel(r, x, y, w, n.h, { tone: on ? ['rgba(70,130,190,0.55)', 'rgba(20,48,80,0.8)'] : ['rgba(20,44,72,0.45)', 'rgba(8,18,34,0.62)'], edge: on ? '#9fdcff' : '#3f6c94', cut: 5, shadow: 0 });
    if (on) beam(c, cx, y + 2, y + 84, 8, 28, '#d8f3ff', 0.4);
    c.strokeStyle = on ? '#9fdcff' : '#4a718f'; c.lineWidth = 1; c.beginPath(); c.ellipse(cx, y + 79, 21, 4.6, 0, 0, 7); c.stroke();
    c.save(); if (it.sold) c.globalAlpha = 0.4;
    if (s) {
      const kind = kindOf(s), keeper = kind === 'save' || kind === 'rush', can = skillTargets(g.run, s.id), p = (on && can.find((q) => q.uid === this.uid)) || can[Math.round(x / 61) % can.length] || g.run.squad.find((q) => (q.pos === 'GK') === keeper);
      const k = on ? t % 1.8 : 0, pose = SHOW[kind], loop = pose === 'run' || pose === 'ready', act = on && !loop && k > 0.35 && k < 1.25, high = pose === 'jump' || pose === 'dive', q = act ? Math.max(0, Math.min(1, (k - 0.42) / 0.3)) : 0;
      c.save(); c.beginPath(); c.rect(x + 1, y + 1, w - 2, n.h - 2); c.clip();
      c.save(); c.translate(cx - (loop ? 0 : 4), y + 62); c.scale(2.9, 2.9);
      sprite(r, 0, 0, keeper ? keeperKit() : homeKit(), { look: lookOf(p), pose: (loop && on) || act ? pose : keeper ? 'ready' : 'stand', frame: on ? Math.floor(t * 12) : 0, age: act ? k - 0.35 : null });
      c.restore();
      if (pose === 'dive') { if (on) football(r, cx + 30 - Math.min(1, k / 0.55) * 14, y + 52, 3.6, t * 9); } else if (pose !== 'ready') football(r, cx + (loop ? 10 + (on ? Math.sin(t * 9) * 2 : 0) : 12 + q * 34), y + (high ? 26 : 76) - q * (high ? 6 : 22), 3.6, on ? t * 9 : 0);
      c.restore();
      kindBadge(r, kind, x + 4, y + 4, 16, { rim: RANKS[s.rank].color }); rankChip(r, s.rank, x + w - 4, y + 5, 9);
    } else { drawIcon(r, it.id, cx - 26, y + 24, 52); r.text('Coach', cx, y + 5, { size: 8.4, bold: true, align: 'center', c: '#a8f5b4' }); }
    c.restore();
    const l = r.wrap(o.name, 12).slice(0, 2); l.forEach((v, i) => r.text(v, cx, y + (l.length > 1 ? 85 : 89) + i * 8.4, { bold: true, size: 8, align: 'center', max: w - 4, c: it.sold ? FAINT : on ? WHITE : C.text }));
    tag(r, g.run, it, cx, y + 104, { h: 11.5 });
    if (f || on) chosen(r, x, y, w, n.h, { cut: 5 }); else if (h) chosen(r, x, y, w, n.h, { cut: 5, color: WHITE, line: 0.8 });
  },
  trainee(g, r, n, f, h) {
    const it = this.item, sk = it.kind === 'skill', p = n.p, knows = sk && p.skills.includes(it.id), can = sk && !it.sold && skillTargets(g.run, it.id).includes(p), on = sk && p.uid === this.uid, c = r.ctx, b = { x: n.x, y: n.y, w: n.w, h: n.h };
    playerCard(r, p, b, { lit: on && can, name: `pupil ${p.uid}` });
    if (sk && !can) { cutPath(c, b.x, b.y, b.w, b.h, CUT.m); c.fillStyle = 'rgba(7,12,28,0.7)'; c.fill(); r.text(knows ? 'Knows it' : it.sold ? '' : 'Cannot', b.x + b.w / 2, b.y + 20, { bold: true, size: 7.8, align: 'center', c: knows ? C.green : C.dim, max: b.w - 2 }); }
    if (f) chosen(r, b.x, b.y, b.w, b.h, { color: can ? C.gold : FAINT }); else if (h) chosen(r, b.x, b.y, b.w, b.h, { color: WHITE, line: 0.8 });
    const z = Math.min(6, (b.w - 8) / 4 - 1.5), x0 = b.x + (b.w - 4 * z - 6) / 2, y = b.y + b.h + 4.5; // his four slots
    for (let i = 0; i < SKILL_SLOTS; i++) { const id = p.skills[i], xx = x0 + i * (z + 2); r.rect(xx, y, z, z * 0.8, id ? SKILL_KINDS[kindOf(SKILLS[id])].color : '#16233f'); if (!id) r.outline(xx, y, z, z * 0.8, '#56709c', 0.5); }
  },
  over(g, r) {
    const it = this.item, sk = it.kind === 'skill' && !it.sold;
    heading(r, it.kind === 'coach' ? 'A coach works with everybody' : 'Who trains?', 12, 156.5, 301, { size: 9, color: '#7fd0f5', note: sk ? `${skillTargets(g.run, it.id).length} can learn it` : '' });
  },
  detail(g, r) {
    const it = this.item, run = g.run;
    if (it.kind === 'coach') {
      const o = COACHES[it.id];
      iconTile(r, it.id, X, 37, 38, KIND_STYLE.coach.color, { tip: false });
      r.wrap(o.name, 13).slice(0, 2).forEach((l, i) => r.text(l, X + 46, 36 + i * 14, { bold: true, size: 13, max: WD - 46 })); r.text('Coach, once a half', X + 46, 66, { c: C.dim, size: 7.5 });
      let y = wrapped(r, o.desc, X, 85, 31, C.text) + 6;
      y = wrapped(r, o.line, X, y, 32, C.dim) + 6;
      if (!it.sold) wrapped(r, run.coach ? `Replaces ${COACHES[run.coach].name}.` : 'You have no coach yet.', X, y, 32, C.dim);
      this.buyKey(g, r, it, 'Hire');
      return;
    }
    const s = SKILLS[it.id], p = this.one(g), can = !!p && skillTargets(run, it.id).includes(p), full = !!p && slotsFull(p);
    iconTile(r, it.id, X, 37, 36, s.color, { tip: false, art: true });
    r.wrap(s.name, 13).slice(0, 2).forEach((l, i) => r.text(l, X + 44, 35 + i * 13, { bold: true, size: 12.5, max: WD - 44 }));
    r.text(`${kindName(s)} skill, rank ${s.rank}`, X + 44, 64, { c: inkOf(SKILL_KINDS[kindOf(s)].color), bold: true, size: 7.6 });
    r.text(`x${s.mult}`, X, 79, { size: 15, bold: true }); r.text('power', X + 33, 86, { c: C.dim, size: 7.5 }); r.text(s.cost, X + 72, 79, { size: 15, bold: true }); r.text('guts', X + 90, 86, { c: C.dim, size: 7.5 });
    r.wrap(s.desc, 33).slice(0, 4).forEach((l, i) => r.text(l, X, 101 + i * 9.4, { max: WD }));
    r.text(`Who can learn it: ${learners(s).toLowerCase()}`, X, 140, { c: C.dim, size: 7.5, max: WD });
    r.rect(X, 152, WD, 0.7, LINE);
    if (p) {
      r.rect(X, 157, 15, 14, playerColor(p)); face(r, lookOf(p), kitOf(p), X, 157, 15, 14, { s: 0.13 });
      r.text(p.name, X + 20, 158, { bold: true, size: 9.5, max: WD - 20 });
      skillSlots(r, p, X, 175, { size: 12, names: 67, rowH: 14 });
      r.text(it.sold ? '' : !can ? (p.skills.includes(it.id) ? 'He knows it already' : 'He cannot learn this one') : full ? 'His slots are full: he must forget one' : 'It goes into a free slot', X, 203, { bold: true, size: 7.8, c: can ? (full ? C.gold : C.green) : C.red, max: WD });
    } else r.text('Choose who trains', X, 160, { bold: true, c: C.gold });
    this.buyKey(g, r, it, !can ? 'Teach' : full ? 'Swap a skill' : `Teach ${named(shortName(p).split(' ').at(-1))}`);
  },
};
