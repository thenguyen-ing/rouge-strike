// Card mode: the sheet of the map done with brush and ink: painted grass, paths, places, the boss. Where everything lies comes from screens_map.js. Part of map.js.
import { placeOf, pathsOf, KICK, VIEW, SHEET_TOP } from '../screens_map.js';
import { spring, reduced } from '../motion.js';
import { drawIcon } from '../icons.js';
import { sprite } from '../common.js';
import { homeKit } from '../kits.js';
import { lookOf } from '../look.js';
import { img } from './pictures.js';
import { picture } from './art.js';
import { N, fade, txt, width, plate, hexa, glow, ball, view } from './ink.js';

// [light, main, deep] of every kind of place: red for what is fought, violet for skills, green for training, gold for what nobody knows
export const KIND = { match: ['#ff9a80', '#d8402f', '#5a0f1c'], elite: ['#ffc46a', '#d9701a', '#4d2203'], boss: ['#ff7a80', '#a3142a', '#3a0710'], lab: ['#d9a8ff', '#7a35c4', '#2a0c55'], rest: ['#8fe8ae', '#1f8a52', '#06371c'], event: ['#ffe28a', '#c98a14', '#452c02'] };
const H = 270;
export const mapDraw = {
  drawSheet(r, stage) {
    const { ctx } = r, { run } = this, m = run.map, av = this.nodes(), sel = av[Math.min(this.sel, av.length - 1)], shown = this.hover ?? sel, path = sel ? this.ahead(m, sel) : new Set(), now = run.cur ? m.byId[run.cur].floor : -1, W = VIEW.w - view.x0;
    ctx.save(); ctx.beginPath(); ctx.rect(view.x0, 0, W, H); ctx.clip(); ctx.translate(0, -this.scroll.at);
    const i = img('sheet'); ctx.fillStyle = '#1f6a43'; ctx.fillRect(view.x0, 0, W, 622); if (i) { ctx.imageSmoothingEnabled = true; ctx.drawImage(i, -92, 0, 404, 622); }
    this.drawPaths(r, m, av, path, sel);
    for (const n of m.floors.flat()) {
      const p = placeOf(n); if (p.y + 60 < this.scroll.at || p.y - 60 > this.scroll.at + H) continue;
      const done = run.visited.includes(n.id), avail = av.includes(n), st = { sel: sel === n, look: this.hover === n && sel !== n, avail, done, missed: !done && !avail && n.floor <= now };
      if (n.kind === 'boss') this.drawBoss(r, n, stage, st); else this.drawNode(r, n, st);
    }
    this.drawYou(r, m); ctx.restore();
    // more above, more below
    const dim = (y, h, a, b) => { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, fade(N.ink, a)); g.addColorStop(1, fade(N.ink, b)); ctx.fillStyle = g; ctx.fillRect(view.x0, y, W, h); }; dim(SHEET_TOP, 20, 0.75, 0); if (this.scroll.at < this.scroll.max - 4) dim(H - 30, 30, 0, 0.8);
    this.drawTitle(r, stage); ctx.fillStyle = '#0c1228'; ctx.fillRect(VIEW.w, 0, view.x1 - VIEW.w, H); const room = img('room'); if (room) { ctx.save(); ctx.globalAlpha = 0.5; ctx.drawImage(room, 460, 0, 336, 540, VIEW.w, 0, 168, H); ctx.restore(); } ctx.fillStyle = N.ink; ctx.fillRect(VIEW.w - 1, 0, 3.4, H);
    return { av, shown };
  },
  drawPaths(r, m, av, path, sel) {
    const { ctx } = r, { run } = this, now = run.cur ? m.byId[run.cur].floor : -1, open = new Set(av.map((n) => n.id));
    const starts = run.cur ? [] : m.floors[0].map((n) => { const p = placeOf(n); return { from: null, to: n.id, x0: KICK.x + (p.x - KICK.x) * 0.12, y0: KICK.y - 12, x1: p.x, y1: p.y + 29 }; });
    const list = [...pathsOf(m), ...starts].map((e) => { const walked = run.visited.includes(e.to) && (!e.from || run.visited.includes(e.from)), live = open.has(e.to) && e.from === (run.cur ?? null); return { ...e, walked, live, hot: live && e.to === sel?.id, lit: path.has(e.to) && path.has(e.from), gone: !walked && !live && e.from && m.byId[e.from].floor <= now }; });
    const rank = (e) => (e.hot ? 4 : e.live ? 3 : e.walked ? 2 : e.lit ? 1 : 0); ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
    for (const e of list.sort((a, b) => rank(a) - rank(b))) {
      const h = (e.y0 - e.y1) * 0.5, c = e.walked ? '#ffffff' : e.live ? N.gold : e.lit ? '#eaf5dc' : '#b9d3ae', w = e.hot ? 4 : e.live || e.walked ? 3.2 : 2, curve = () => { ctx.beginPath(); ctx.moveTo(e.x0, e.y0); ctx.bezierCurveTo(e.x0, e.y0 - h, e.x1, e.y1 + h, e.x1, e.y1); ctx.stroke(); };
      ctx.globalAlpha = e.gone ? 0.25 : e.live || e.walked ? 1 : e.lit ? 0.8 : 0.5; if (!e.walked) { ctx.setLineDash(e.live ? [7, 7] : [4, 6]); ctx.lineDashOffset = e.live && !reduced() ? -this.t * 18 : 0; }
      ctx.strokeStyle = N.ink; ctx.lineWidth = w + 3; curve(); ctx.strokeStyle = c; ctx.lineWidth = w; curve(); ctx.setLineDash([]); if (e.walked) continue;
      const q = e.live ? 6 : 4; ctx.beginPath(); ctx.moveTo(e.x1, e.y1 - q); ctx.lineTo(e.x1 + q, e.y1 + q); ctx.lineTo(e.x1, e.y1 + q * 0.4); ctx.lineTo(e.x1 - q, e.y1 + q); ctx.closePath(); ctx.strokeStyle = N.ink; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = c; ctx.fill();
    } ctx.restore();
  },
  // the shape of a place says how dangerous it is: a disc for a match, spikes for an elite, six corners for everything you grow with
  shape(ctx, kind, x, y, s) { if (kind === 'elite') { ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? s * 0.84 : s * 1.18; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); } else if (kind === 'match') { ctx.beginPath(); ctx.arc(x, y, s, 0, 7); } else hexa(ctx, x, y, s * 1.12); },
  drawNode(r, n, { sel, look, avail, done, missed }) {
    const { ctx } = r, p = placeOf(n), c = KIND[n.kind], up = spring(`node ${n.id}`, sel ? 1 : 0, { settle: 0.18, bounce: 0.35 }), s = p.r * (1.06 + 0.14 * up), beat = avail && !reduced() ? 0.5 + 0.5 * Math.sin(this.t * 4 + n.lane) : 0.5, pale = missed || done;
    ctx.save(); if (missed) ctx.globalAlpha = 0.45; if (avail) glow(ctx, p.x, p.y, s * (1.9 + beat * 0.3), sel ? '#fff2b0' : c[0], sel ? 0.9 : 0.6);
    this.shape(ctx, n.kind, p.x + 1.6, p.y + 3, s); ctx.fillStyle = fade(N.ink, 0.6); ctx.fill(); this.shape(ctx, n.kind, p.x, p.y, s); ctx.lineJoin = 'round'; ctx.strokeStyle = N.ink; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = sel ? N.gold : look ? '#ffffff' : avail ? '#ffffff' : '#9fb0d8'; ctx.lineWidth = 3; ctx.stroke();
    const g = ctx.createLinearGradient(0, p.y - s, 0, p.y + s); g.addColorStop(0, pale ? '#5b678c' : c[1]); g.addColorStop(1, pale ? '#2a3350' : c[2]); ctx.fillStyle = g; ctx.fill();
    const a = ctx.globalAlpha; if (done) ctx.globalAlpha = a * 0.5; else if (!avail) ctx.globalAlpha = a * 0.85; const z = s * 1.34; drawIcon(r, `node_${n.kind}`, p.x - z / 2, p.y - z / 2, z); ctx.globalAlpha = a;
    const t = this.label(n.kind), w = Math.round(width(ctx, t, 11)) + 16; plate(ctx, p.x - w / 2, p.y + s + 3, w, 13.5, { l: 3, r: 3, fill: sel ? ['#ffe28a', '#e39a14'] : avail ? [c[1], c[2]] : [N.plate, N.navy] }); txt(ctx, t, p.x, p.y + s + 13.3, 11, { align: 'center', c: sel ? '#3a1d00' : avail ? '#ffffff' : N.dim, line: sel ? 0 : 1.8 });
    if (done) { const X = p.x + s * 0.8, Y = p.y - s * 0.72; for (const [q, k] of [[7.6, N.ink], [6.2, '#1d8a4c']]) { ctx.beginPath(); ctx.arc(X, Y, q, 0, 7); ctx.fillStyle = k; ctx.fill(); } ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(X - 2.8, Y); ctx.lineTo(X - 0.8, Y + 2.4); ctx.lineTo(X + 3, Y - 2.4); ctx.stroke(); } ctx.restore();
    if (sel && avail) { const y = p.y - s - 12 - (reduced() ? 0 : Math.abs(Math.sin(this.t * 5)) * 3); ctx.beginPath(); ctx.moveTo(p.x - 7, y); ctx.lineTo(p.x, y + 2.4); ctx.lineTo(p.x + 7, y); ctx.lineTo(p.x, y + 9); ctx.closePath(); ctx.strokeStyle = N.ink; ctx.lineWidth = 3.6; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = N.gold; ctx.fill(); }
  },
  drawBoss(r, n, stage, { sel, avail, done }) {
    const { ctx } = r, p = placeOf(n), s = p.r * (1 + 0.06 * spring('node boss', sel ? 1 : 0, { settle: 0.18, bounce: 0.35 }));
    if (!done) { glow(ctx, p.x, p.y, s * 2.3, '#ff3a4a', 0.55); ctx.save(); ctx.translate(p.x, p.y); if (!reduced()) ctx.rotate(this.t * 0.06); ctx.beginPath(); for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, q = s * (i % 2 ? 1.16 : 1.46 + (i % 3) * 0.12); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.strokeStyle = N.ink; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = '#c4182f'; ctx.fill(); ctx.restore(); }
    ctx.save(); ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, 7); ctx.clip(); picture(r, stage.boss.man, 'hero', p.x - s, p.y - s, s * 2, s * 2); if (done) { ctx.fillStyle = fade('#2a3350', 0.7); ctx.fillRect(p.x - s, p.y - s, s * 2, s * 2); } ctx.restore();
    for (const [w, c] of [[7, N.ink], [3, sel ? N.gold : '#ffffff']]) { ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, 7); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); } drawIcon(r, 'node_boss', p.x - 13, p.y - s - 17, 26);
    const w = Math.round(width(ctx, stage.boss.name, 15)) + 30, y = p.y + s - 5; plate(ctx, p.x - w / 2, y, w, 21, { l: 6, r: 6, fill: avail ? ['#ffe28a', '#e39a14'] : ['#ff7a5c', '#a3142a'], brush: true }); txt(ctx, done ? 'Beaten' : stage.boss.name, p.x, y + 15.6, 15, { align: 'center', italic: 1, c: avail ? '#3a1d00' : '#ffffff', line: avail ? 0 : 2.8 });
  },
  // you, beside the place you have reached
  drawYou(r, m) {
    const { run } = this, p = run.cur ? placeOf(m.byId[run.cur]) : null, x = p ? p.x - p.r - 13 : KICK.x, y = p ? p.y : KICK.y, { ctx } = r, ring = img('ui_ring0'); if (ring) ctx.drawImage(ring, x - 14, y + 6, 28, 13);
    ctx.save(); ctx.translate(x, y); ctx.scale(2, 2); sprite(r, 0, 0, homeKit(), { pose: 'stand', look: lookOf(this.manOf(run)), noShadow: true }); ctx.restore(); if (!p) ball(ctx, x + 13, y + 11, 4.4, 0.3);
  },
};
