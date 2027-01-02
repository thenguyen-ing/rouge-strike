// The stage map: one long pitch, printed on paper, you play your way up, from your own box to the goal of the boss. The rounds are its lines, the
// paths are the arrows of a tactics board. The window scrolls (wheel, finger, mouse, up / down); the right side explains the place
// you have chosen. What the map holds comes from engine/map.js, nothing here changes it.
import { confirms, inside as inBox } from './widgets.js';
import { isTouch } from './device.js';
import { view, H } from './renderer.js';
import { C, UI, COAL, WHITE, LINE, FAINT, accent, sent, title as named, mixed } from './theme.js';
import { page, panel, button, chip, gauge, heading, banner, cutPath, shade, sideTone } from './chrome.js';
import { spring, pop, reduced } from './motion.js';
import { Scroll } from './scroll.js';
import { layer } from './layers.js';
import { KIND_COLOR, coinsBar, sprite, face } from './common.js';
import { drawIcon, iconTile, ownedTiles, KIND_STYLE } from './icons.js';
import { KIND_DESC, tip } from './tips.js';
import { synergyDots } from './synergy_ui.js';
import { lookOf } from './look.js';
import { homeKit, levelBadge } from './kits.js';
import { audio } from '../audio.js';
import { ELITE_MODS } from '../data/levels.js';
import { ARENAS } from '../data/arenas.js';
import { STAGES } from '../data/stages.js';
import { oppSize } from '../data/tactics.js';
import { arenaOf } from '../engine/arena.js';
import { KIND_LABEL, FLOORS } from '../engine/map.js';
import { starterCount } from '../engine/formations.js';
import { availableNodes, pickNode, opponentLevel, teamLevel, matchMod, isMasked } from '../engine/run.js';

export const menuKey = (ev) => ev.type === 'char' && ev.key.toLowerCase() === 'v';
export function openShop(g, back) { audio.play('ok'); g.go('shop', { back }); }

const FIGHTS = ['match', 'elite', 'wager', 'boss'];

// ---- where things are, from the top of the sheet ----
export const VIEW = { x: 0, y: 0, w: 312, h: H }, TOP = 36; // the strip with the name of the stage lies over the first TOP units
export const SHEET_TOP = TOP;
const LANE_X = [64, 156, 248], ROW = 75, BOSS_Y = 122, FIRST_Y = BOSS_Y + 94, SHEET = FIRST_Y + (FLOORS - 1) * ROW + 106;
const RAD = 16, BOSS_RAD = 31;
export const KICK = { x: 156, y: SHEET - 28 };
const wobble = (id, k) => { let h = k * 97; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return ((h % 1000) / 1000 - 0.5) * 2; }; // -1..1, always the same for a place

export function placeOf(n) {
  if (n.kind === 'boss') return { x: 156, y: BOSS_Y, r: BOSS_RAD };
  return { x: LANE_X[n.lane] + wobble(n.id, 1) * 13, y: FIRST_Y + (FLOORS - 1 - n.floor) * ROW + wobble(n.id, 2) * 8, r: RAD };
}

// The paths of a map as curves { from, to, x0, y0, x1, y1 }. Paths that share a place leave and arrive side by side.
export function pathsOf(m) {
  const all = m.floors.flat(), out = [];
  for (const n of all) for (const id of n.next) out.push({ from: n.id, to: id, a: placeOf(n), b: placeOf(m.byId[id]) });
  const fan = (list, key, at) => list.sort((p, q) => p[key].x - q[key].x).forEach((e, i) => { e[at] = (i - (list.length - 1) / 2) * 9; });
  for (const n of all) { fan(out.filter((e) => e.from === n.id), 'b', 'd0'); fan(out.filter((e) => e.to === n.id), 'a', 'd1'); }
  return out.map(({ from, to, a, b, d0, d1 }) => ({ from, to, x0: a.x + d0, y0: a.y - a.r - 2, x1: b.x + d1, y1: b.y + b.r + (b.r === BOSS_RAD ? 22 : 13) }));
}

const PLAY = { x: 326, y: 146, w: 140, h: 21 };
const SQUAD = { x: 320, y: 243, w: 74, h: 21 }, SHOP = { x: 399, y: 243, w: 75, h: 21 };

export const map = {
  keys: { play: PLAY, squad: SQUAD, shop: SHOP }, // where its three keys lie
  touch: () => [['back', 'Squad']],
  enter(g) {
    const run = this.runOf(g), stage = `${run.seed} ${run.stageIdx}`, place = `${stage} ${run.cur}`;
    this.armed = null;
    this.t = 0;
    this.hover = null;
    this.over = null;
    this.scroll ??= new Scroll({ y: 0, h: VIEW.h });
    this.scroll.max = SHEET - VIEW.h;
    if (this.place === place) { this.scroll.at = this.scroll.to; this.sel = Math.min(this.sel, Math.max(0, this.nodes(g).length - 1)); return; } // back from the shop or the squad: as you left it
    this.sel = 0;
    if (this.stage !== stage) this.scroll.set(run.cur ? this.home(run) : SHEET, true); // another stage or run: no long ride
    this.stage = stage;
    this.place = place;
    this.scroll.set(this.home(run));
  },
  // the window with you a little below its middle, so that the choices ahead are in it
  home(run) { return (run.cur ? placeOf(run.map.byId[run.cur]).y : KICK.y) - VIEW.h * 0.7; },
  nodes: (g) => availableNodes(g.run),
  // what the card mode does its own way (cardmode/map.js)
  runOf: (g) => g.run,
  label: (kind) => KIND_LABEL[kind],
  ground: (run) => ARENAS[arenaOf(run)].short,
  toShop(g) { openShop(g, 'map'); },
  toSquad(g) { g.go('squad', { back: 'map' }); },
  event(g, ev) {
    const av = this.nodes(g), onMap = (e) => e.x < VIEW.w && e.y > TOP;
    if (!av.length) return;
    if (this.sel >= av.length) this.sel = 0;
    if (this.scroll.handle(ev, onMap)) { this.hover = null; return; }
    if (menuKey(ev)) { this.toShop(g); return; }
    const choose = (i) => { this.sel = i; const p = placeOf(av[i]); this.scroll.show(p.y - p.r - TOP, p.r * 2 + TOP + 14); };
    if (ev.type === 'key') {
      this.hover = null;
      this.over = null;
      if (ev.action === 'left' || ev.action === 'right') { choose((this.sel + (ev.action === 'left' ? av.length - 1 : 1)) % av.length); audio.play('move'); }
      else if (ev.action === 'up' || ev.action === 'down') this.scroll.by(ev.action === 'up' ? -ROW : ROW);
      else if (ev.action === 'ok') this.go(g, av[this.sel]);
      else if (ev.action === 'cancel') this.toSquad(g);
    } else if (ev.type === 'move' || ev.type === 'click') {
      const press = ev.type === 'click', was = this.over, looking = ev.touch && this.hover && !av.includes(this.hover);
      this.over = inBox(ev, this.keys.play) ? 'play' : inBox(ev, this.keys.shop) ? 'shop' : inBox(ev, this.keys.squad) ? 'squad' : null;
      if (this.over) {
        this.hover = null;
        if (this.over !== was) audio.play('move');
        if (!press) return;
        if (this.over === 'play' && looking) { this.over = null; choose(this.sel); return; } // the board showed another place
        if (this.over === 'play') this.go(g, av[this.sel]); else if (this.over === 'shop') this.toShop(g); else { audio.play('ok'); this.toSquad(g); }
        return;
      }
      const at = { x: ev.x, y: ev.y + this.scroll.at };
      const n = onMap(ev) ? this.runOf(g).map.floors.flat().find((k) => { const p = placeOf(k); return Math.hypot(at.x - p.x, at.y - p.y) < p.r + 5; }) : null;
      if (press && ev.touch && n && n.id === this.runOf(g).cur) { this.hover = null; choose(this.sel); audio.play('move'); return; } // where you stand: what can be done from here
      this.hover = n ?? null;
      const hit = av.indexOf(n);
      if (hit >= 0) {
        if (!press && hit !== this.sel) audio.play('move');
        this.sel = hit;
        if (press && confirms(this, n.id, ev)) this.go(g, n);
      } else if (n && press) audio.play(ev.touch ? 'move' : 'error'); // a tap only looks
    }
  },
  // The main button of the board. A finger has no hover to take away, so a look at a closed place must not leave a dead button: it leads back to the open one.
  playKey(r, { can, done, fight }) {
    const back = !can && isTouch();
    this.paintKey(r, back ? 'Back to what is open' : done ? 'Already played' : can ? (fight ? 'Play this match' : 'Go there') : 'Not reachable yet', { primary: !back, off: !can && !back, focus: this.over === 'play' });
  },
  paintKey(r, label, { primary, off, focus }) { button(r, this.keys.play, label, { primary, disabled: off, focus, size: 10, name: 'map play' }); },
  go(g, node) {
    audio.play('node');
    pickNode(g.run, node.id);
    g.route();
  },
  update(g, dt) { this.t += dt; this.scroll.update(dt); },
  // every node that can still be reached from `n`
  ahead(m, n) {
    const out = new Set([n.id]);
    for (const id of out) m.byId[id].next.forEach((k) => out.add(k));
    return out;
  },

  // ---- the pitch under the map ----
  // the whole sheet is one picture, scrolling only moves it
  drawPitch(r) { if (!layer(r, 'map sheet', '', view.x0, 0, VIEW.w - view.x0, SHEET, (c) => this.paintPitch(r.on(c)))) this.paintPitch(r); },
  paintPitch(r) {
    const { ctx } = r, mid = SHEET / 2, step = 35;
    for (let y = 0, i = 0; y < SHEET; y += step, i++) { ctx.fillStyle = i % 2 ? '#e9f1e2' : '#f1f5ea'; ctx.fillRect(view.x0, y, VIEW.w - view.x0, step + 0.5); }
    ctx.strokeStyle = '#c3d3bd'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.rect(18, 68, 276, SHEET - 80);
    ctx.moveTo(18, mid); ctx.lineTo(294, mid);
    ctx.moveTo(204, mid); ctx.arc(156, mid, 48, 0, Math.PI * 2);
    ctx.rect(76, 68, 160, 88); ctx.rect(114, 68, 84, 34); // his box and yours
    ctx.rect(76, SHEET - 74, 160, 62);
    ctx.stroke();
    // his goal
    ctx.strokeStyle = '#8fa58a'; ctx.lineWidth = 1.8; ctx.strokeRect(126, 56, 60, 12);
    ctx.lineWidth = 0.5; ctx.beginPath();
    for (let i = 1; i < 10; i++) { ctx.moveTo(126 + i * 6, 56); ctx.lineTo(126 + i * 6, 68); }
    ctx.moveTo(126, 60); ctx.lineTo(186, 60); ctx.moveTo(126, 64); ctx.lineTo(186, 64); ctx.stroke();
  },

  drawPaths(r, run, m, av, path, sel) {
    const { ctx } = r, now = run.cur ? m.byId[run.cur].floor : -1, open = new Set(av.map((n) => n.id));
    const starts = run.cur ? [] : m.floors[0].map((n) => { const p = placeOf(n); return { from: null, to: n.id, x0: KICK.x + (p.x - KICK.x) * 0.12, y0: KICK.y - 12, x1: p.x, y1: p.y + RAD + 13 }; });
    const list = [...pathsOf(m), ...starts].map((e) => {
      const walked = run.visited.includes(e.to) && (!e.from || run.visited.includes(e.from)), live = open.has(e.to) && e.from === (run.cur ?? null);
      return { ...e, walked, live, hot: live && e.to === sel?.id, lit: path.has(e.to) && path.has(e.from), gone: !walked && !live && e.from && m.byId[e.from].floor <= now };
    });
    const rank = (e) => (e.hot ? 4 : e.live ? 3 : e.walked ? 2 : e.lit ? 1 : 0);
    ctx.save();
    ctx.lineCap = 'round';
    for (const e of list.sort((a, b) => rank(a) - rank(b))) {
      const h = (e.y0 - e.y1) * 0.5, color = e.walked ? COAL : e.live ? UI.main : e.lit ? '#77756e' : '#a3a89c';
      const curve = () => { ctx.beginPath(); ctx.moveTo(e.x0, e.y0); ctx.bezierCurveTo(e.x0, e.y0 - h, e.x1, e.y1 + h, e.x1, e.y1); };
      ctx.globalAlpha = e.gone ? 0.25 : e.live ? (e.hot ? 1 : 0.7) : e.walked ? 0.85 : e.lit ? 0.9 : 0.55;
      ctx.setLineDash([]);
      if (e.live || e.walked) { curve(); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5.4; ctx.stroke(); }
      if (!e.walked) { ctx.setLineDash(e.live ? [6, 5] : [3.5, 4]); ctx.lineDashOffset = e.live && !reduced() ? -this.t * 16 : 0; }
      curve(); ctx.strokeStyle = color; ctx.lineWidth = e.hot ? 2.8 : e.live || e.walked ? 2.2 : 1.4; ctx.stroke();
      ctx.setLineDash([]);
      if (!e.walked) { const q = e.live ? 4 : 2.8; ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(e.x1, e.y1 - q * 0.9); ctx.lineTo(e.x1 + q, e.y1 + q); ctx.lineTo(e.x1 - q, e.y1 + q); ctx.fill(); }
    }
    ctx.restore();
  },

  // the shape of a place says how dangerous it is: a disc for a match, spikes for an elite, a case for everything you grow with
  shape(ctx, kind, x, y, rad) {
    if (kind === 'elite') {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? rad * 0.86 : rad * 1.16; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      ctx.closePath();
    } else if (FIGHTS.includes(kind)) { ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); } else cutPath(ctx, x - rad * 0.94, y - rad * 0.94, rad * 1.88, rad * 1.88, rad * 0.55);
  },

  drawNode(r, n, { sel, avail, done, missed }) {
    const { ctx } = r, p = placeOf(n), color = KIND_COLOR[n.kind], up = spring(`node ${n.id}`, sel ? 1 : 0, { settle: 0.18, bounce: 0.35 }), rad = p.r * (1 + 0.13 * up);
    const beat = avail && !reduced() ? 0.5 + 0.5 * Math.sin(this.t * 4 + n.lane) : 0.5;
    ctx.save();
    if (missed) ctx.globalAlpha = 0.45;
    if (avail) { // open: a ring that breathes
      ctx.save(); ctx.globalAlpha = (sel ? 0.5 : 0.28) * (0.6 + 0.4 * beat); this.shape(ctx, n.kind, p.x, p.y, rad + 4 + beat * 2.5); ctx.strokeStyle = UI.main; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    }
    this.shape(ctx, n.kind, p.x + 1.8, p.y + 2.6, rad); ctx.fillStyle = sel ? UI.main : avail ? COAL : UI.shadow; ctx.fill();
    this.shape(ctx, n.kind, p.x, p.y, rad);
    ctx.fillStyle = done || missed ? UI.deep : avail ? WHITE : mixed(color, '#ffffff', 0.8); ctx.fill();
    ctx.strokeStyle = sel ? UI.main : done ? COAL : missed ? FAINT : avail ? COAL : mixed(color, '#ffffff', 0.15); ctx.lineWidth = sel ? 2.4 : 1.7; ctx.stroke();
    if (done) ctx.globalAlpha = 0.45; else if (!avail && !missed) ctx.globalAlpha = 0.75;
    const z = rad * 1.25;
    drawIcon(r, `node_${n.kind}`, p.x - z / 2, p.y - z / 2, z);
    ctx.globalAlpha = missed ? 0.45 : 1;
    const text = sent(this.label(n.kind)), w = text.length * 3.9 + 10, ly = p.y + rad + 3;
    cutPath(ctx, p.x - w / 2, ly, w, 9.6, 5); ctx.fillStyle = sel ? UI.main : avail ? COAL : 'rgba(255,255,255,0.88)'; ctx.fill();
    r.text(text, p.x, ly + 0.8, { c: sel || avail ? WHITE : C.dim, size: 7.2, bold: true, align: 'center', max: w - 4 });
    if (done) { // a tick
      r.circle(p.x + rad * 0.74, p.y - rad * 0.7, 5.4, WHITE); r.circle(p.x + rad * 0.74, p.y - rad * 0.7, 4.6, UI.green);
      ctx.strokeStyle = WHITE; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x + rad * 0.74 - 2.2, p.y - rad * 0.7); ctx.lineTo(p.x + rad * 0.74 - 0.6, p.y - rad * 0.7 + 1.8); ctx.lineTo(p.x + rad * 0.74 + 2.4, p.y - rad * 0.7 - 1.8); ctx.stroke();
    }
    ctx.restore();
    if (sel && avail) { const y = p.y - rad - 9 - (reduced() ? 0 : Math.abs(Math.sin(this.t * 5)) * 3); ctx.fillStyle = UI.main; ctx.strokeStyle = WHITE; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(p.x - 5, y); ctx.lineTo(p.x + 5, y); ctx.lineTo(p.x, y + 6); ctx.closePath(); ctx.stroke(); ctx.fill(); }
  },

  drawBoss(r, run, n, stage, { sel, avail, done }) {
    const { ctx } = r, p = placeOf(n), rad = p.r * (1 + 0.06 * spring('node boss', sel ? 1 : 0, { settle: 0.18, bounce: 0.35 })), look = lookOf(stage.boss.face ?? { name: stage.boss.name, id: stage.boss.name });
    if (!done) { // a jagged burst that breathes
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1 + (reduced() ? 0 : 0.025 * Math.sin(this.t * 2.4)), 1); ctx.fillStyle = UI.blush; ctx.beginPath();
      for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2, q = rad * (i % 2 ? 1.3 : 1.62 + (i % 3) * 0.12); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
      ctx.fill(); ctx.restore();
    }
    ctx.save();
    ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fillStyle = done ? '#c9c6bc' : UI.main; ctx.fill(); ctx.clip();
    face(r, look, sideTone(false), p.x - rad, p.y - rad, rad * 2, rad * 2, { s: rad / 62, cy: 0.6, mood: 'stern' });
    ctx.restore();
    ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.strokeStyle = COAL; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = sel ? UI.main : WHITE; ctx.lineWidth = 2.4; ctx.stroke();
    drawIcon(r, 'node_boss', p.x - 11, p.y - rad - 15, 22);
    const name = named(stage.boss.name), w = Math.max(86, name.length * 6 + 18), y = p.y + rad - 6;
    panel(r, p.x - w / 2, y, w, 17, { tone: avail ? UI.main : COAL, edge: null, cut: 9, drop: avail ? COAL : UI.main });
    r.text(name, p.x, y + 2.6, { c: WHITE, size: 10, bold: true, align: 'center', max: w - 10 });
    chip(r, done ? 'Beaten' : this.ground(run), p.x, y + 18.5, { color: WHITE, c: C.dim, align: 'center', h: 9 });
  },

  // the sheet itself; returns what the board beside it needs
  drawSheet(g, r, stage) {
    const run = this.runOf(g), m = run.map, { ctx } = r;
    const av = this.nodes(g), sel = av[Math.min(this.sel, av.length - 1)], shown = this.hover ?? sel, path = sel ? this.ahead(m, sel) : new Set(), now = run.cur ? m.byId[run.cur].floor : -1;
    ctx.save();
    ctx.beginPath(); ctx.rect(view.x0, 0, VIEW.w - view.x0, VIEW.h); ctx.clip();
    ctx.translate(0, -this.scroll.at);
    this.drawPitch(r);
    this.drawPaths(r, run, m, av, path, sel);
    for (const n of m.floors.flat()) {
      const p = placeOf(n);
      if (p.y + 60 < this.scroll.at || p.y - 60 > this.scroll.at + VIEW.h) continue;
      const done = run.visited.includes(n.id), avail = av.includes(n), st = { sel: sel === n, avail, done, missed: !done && !avail && n.floor <= now };
      if (n.kind === 'boss') this.drawBoss(r, run, n, stage, st); else this.drawNode(r, n, st);
      if (this.hover === n && sel !== n) { this.shape(ctx, n.kind, p.x, p.y, p.r + 3); ctx.strokeStyle = COAL; ctx.lineWidth = 1; ctx.stroke(); }
    }
    this.drawYou(r, run, m);
    ctx.restore();
    // more above, more below
    const fade = (y, h, a, b) => { ctx.fillStyle = shade(ctx, y, h, [a, b]); ctx.fillRect(view.x0, y, VIEW.w - view.x0, h); };
    fade(TOP, 18, 'rgba(248,247,242,0.95)', 'rgba(248,247,242,0)');
    if (this.scroll.at < this.scroll.max - 4) fade(H - 26, 26, 'rgba(248,247,242,0)', 'rgba(248,247,242,0.95)');
    this.drawTitle(g, r, stage);
    ctx.save(); ctx.beginPath(); ctx.rect(VIEW.w, 0, view.x1 - VIEW.w, H); ctx.clip(); page(r); ctx.restore();
    r.rect(VIEW.w, 0, 1.4, H, COAL);
    return { av, shown };
  },
  draw(g, r) {
    const { run } = g, m = run.map, stage = STAGES[run.stageIdx], { av, shown } = this.drawSheet(g, r, stage);
    coinsBar(g, r);
    if (shown) this.drawInfo(r, run, stage, m, shown, av);
    this.drawRun(g, r, run);
  },

  manOf: (run) => run.squad[4] ?? run.squad.at(-1),
  // you, beside the place you have reached
  drawYou(r, run, m) {
    const p = run.cur ? placeOf(m.byId[run.cur]) : null, x = p ? p.x - p.r - 11 : KICK.x, y = p ? p.y : KICK.y, { ctx } = r, man = this.manOf(run);
    ctx.fillStyle = 'rgba(41,41,41,0.25)'; ctx.beginPath(); ctx.ellipse(x, y + 12, 9, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.scale(1.9, 1.9); sprite(r, 0, 0, homeKit(), { pose: 'stand', look: lookOf(man), noShadow: true }); ctx.restore();
    if (!p) { r.circle(x + 12, y + 9, 3.6, COAL); r.circle(x + 12, y + 9, 2.8, WHITE); }
  },

  drawTitle(g, r, stage) {
    const { run } = g;
    r.rect(view.x0, 0, VIEW.w - view.x0, TOP, UI.page);
    r.rect(view.x0, TOP - 1, VIEW.w - view.x0, 1, COAL);
    const end = banner(r, named(stage.name), 13, 3, 16, { max: 170 }) + 10;
    r.text(`Stage ${run.stageIdx + 1} of 5${run.daily ? `, daily run ${run.daily}` : ''}`, end, 5, { size: 8, bold: true, max: VIEW.w - end - 40 });
    STAGES.forEach((_, i) => gauge(r, end + i * 13, 19, 10.5, 3, i <= run.stageIdx ? 1 : 0, i < run.stageIdx ? COAL : UI.main));
    levelBadge(r, run.level, VIEW.w - 32, 6);
    r.text(`${run.matchesWon} won, ${run.bossesWon} of 5 bosses`, VIEW.w - 8, 22, { c: C.dim, size: 7.5, align: 'right' });
  },

  drawInfo(r, run, stage, m, n, av) {
    const X = 320, x = X + 8, WD = 154, w = WD - 16, can = av.includes(n), done = run.visited.includes(n.id), boss = n.kind === 'boss', fight = FIGHTS.includes(n.kind), color = KIND_COLOR[n.kind];
    if (this.about !== n.id) { this.about = n.id; this.since = this.t; }
    const k = pop(this.t - this.since, 0.24);
    panel(r, X, 28, WD, 143, { cut: 9, shadow: 3, top: color });
    iconTile(r, `node_${n.kind}`, x + 11 - 11 * k, 36 + 11 - 11 * k, 22 * k, color, { tip: false });
    r.text(boss ? named(stage.boss.name) : sent(KIND_LABEL[n.kind]), x + 28, 35, { size: 12.5, bold: true, max: w - 28 });
    r.text(done ? 'Already played' : can ? 'Open to you' : n.floor <= (run.cur ? m.byId[run.cur].floor : -1) ? 'Passed by' : boss ? 'At the end of the stage' : `Round ${n.floor + 1} of ${FLOORS}`, x + 28, 50, { c: can ? C.green : C.dim, size: 7.5, bold: can });
    const mod = n.kind === 'elite' && ELITE_MODS[matchMod(run, n)], ground = boss && ARENAS[arenaOf(run)];
    let y = 64;
    const say = (text, max, c = C.dim) => r.wrap(text, 36).slice(0, max).forEach((l) => { r.text(l, x, y, { c, size: 7.8, max: w }); y += 9; });
    say(mod ? `${sent(mod.name)}: ${mod.desc}` : boss ? stage.boss.desc : KIND_DESC[n.kind], fight ? (boss ? 2 : 4) : 6, C.text);
    if (boss) { say(`${ground.name}${isMasked(run) ? ', a team in masks' : ''}: ${ground.desc}`, 2); tip(r, { name: ground.name, kind: 'Ground', desc: ground.desc }, x, 82, w, 18); }
    if (fight) {
      const lvl = opponentLevel(run.stageIdx, n.kind, n.floor, run.level), you = teamLevel(run), top = Math.max(you, lvl) * 1.12, theirs = oppSize(run.stageIdx, n.floor, boss), mine = starterCount(run);
      [['You', you, mine, accent(), mine < theirs], ['Them', lvl, theirs, sideTone(false), false]].forEach(([who, v, men, c, less], i) => {
        const yy = 103 + i * 12;
        r.text(who, x, yy, { c: C.dim, size: 7.8 });
        gauge(r, x + 26, yy + 3.4, 48, 4, v / top, c);
        r.text(v.toFixed(1), x + 94, yy - 1.4, { c: (i ? lvl > you : you >= lvl) ? (i ? C.red : C.green) : C.text, size: 10, bold: true, align: 'right' });
        r.text(`${men} men`, x + w, yy, { c: less ? C.red : C.dim, size: 7.5, bold: less, align: 'right' });
      });
    }
    if (n.next.length) {
      r.text('Leads to', x, 130.5, { c: C.dim, size: 7.5 });
      n.next.forEach((id, i) => { const q = m.byId[id].kind; iconTile(r, `node_${q}`, x + 38 + i * 17, 127.5, 14, KIND_COLOR[q]); });
    }
    this.playKey(r, { can, done, fight });
  },

  // what you bring along
  drawRun(g, r, run) {
    const X = 320, none = !run.relics.length && !run.perks.length && !run.curses.length;
    heading(r, run.coach ? 'Relics and coach' : 'Relics', X, 178, 154, { size: 8 });
    if (run.coach) iconTile(r, run.coach, X, 189, 15, KIND_STYLE.coach.color);
    if (none) r.text('No relics yet', X + (run.coach ? 20 : 0), 192, { c: C.dim, size: 7.8 });
    ownedTiles(r, run, X + (run.coach ? 17.5 : 0), 189, { size: 15, gap: 2.4, perRow: run.coach ? 7 : 8, max: run.coach ? 7 : 8 });
    r.rect(X, 209, 154, 0.7, LINE);
    synergyDots(r, run, X, 214, 154);
    button(r, SQUAD, 'Squad', { focus: this.over === 'squad', sub: isTouch() ? '' : '{back}', name: 'map squad' });
    button(r, SHOP, 'Shop', { focus: this.over === 'shop', sub: run.shopNew ? 'new' : isTouch() ? '' : '{menu}', name: 'map shop', icon: (q, x, y, z) => drawIcon(q, 'node_shop', x, y, z) });
  },
};
