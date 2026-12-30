// Part of the match screen (screens_match.js). What points at places on the pitch: markers, shot lane, pass cursor, partner of a 1-2.
import { D } from '../theme.js';
import { SKILLS } from '../../data/skills.js';
import { lobHeight, passRange, isLob, wallEnd } from '../../engine/match.js';
import { PXL, PYT, PWP, PHP, SX, SY, px, py } from '../pitch.js';
import { inSight } from '../../engine/arena.js';
import { threat, pctColor } from './words.js';

export const drawAims = {
  // choosing a shot: the line it will take and who can throw himself in the way (thicker ring = more likely)
  drawLane(g, r) {
    const e = this.est?.e;
    if (!e?.shot || !e.lane) return;
    const { from, to } = e.lane, { ctx } = r;
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = pctColor(e.goal);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px(from.x), py(from.y));
    ctx.lineTo(px(to.x), py(to.y));
    ctx.stroke();
    ctx.restore();
    for (const b of e.blockBy) {
      const pl = g.m.f.p.away[b.idx];
      if (b.p < 0.01 || !inSight(g.m, pl)) continue;
      threat(r, pl, b.p);
    }
  },

  drawMarkers(g, r, drawn) {
    const m = g.m, F = m.f;
    const ctrl = drawn[`home${F.ctrl}`];
    if (ctrl) {
      const X = px(ctrl.x), Y = py(ctrl.y) - 26;
      const bob = Math.sin(this.t * 8) * 1.2;
      r.rect(X - 3, Y + bob, 7, 2, D.gold);
      r.rect(X - 2, Y + 2 + bob, 5, 2, D.gold);
      r.rect(X - 1, Y + 4 + bob, 3, 2, D.gold);
    }
    // goto marker
    if (F.goto && this.mode === 'field') {
      r.circle(px(F.goto.x), py(F.goto.y), 3 + Math.sin(this.t * 10), D.gold, false);
    }
  },

  drawAim(g, r) {
    const m = g.m, A = this.aim, e = this.est;
    const c = m.f.p.home[m.carrier];
    const sk = A.skillId ? SKILLS[A.skillId] : null;
    const range = passRange(A.cmd, sk);
    const cx = px(c.x), cy = py(c.y);
    r.ctx.save();
    r.ctx.beginPath();
    r.ctx.rect(PXL, PYT, PWP, PHP);
    r.ctx.clip();
    r.ctx.setLineDash([3, 4]);
    r.ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    r.ctx.lineWidth = 1;
    r.ctx.beginPath();
    r.ctx.ellipse(cx, cy, range * SX, range * SY, 0, 0, Math.PI * 2);
    r.ctx.stroke();
    r.ctx.setLineDash([]);
    // line (clamped to range)
    const d = Math.hypot(A.x - c.x, A.y - c.y);
    const k = d > range ? range / d : 1;
    const ex = c.x + (A.x - c.x) * k, ey = c.y + (A.y - c.y) * k;
    const p = e ? e.p : 0.5;
    const col = pctColor(p);
    r.ctx.strokeStyle = col;
    r.ctx.lineWidth = 2;
    r.ctx.beginPath();
    r.ctx.moveTo(cx, cy);
    if (isLob(A.cmd, sk)) { // solid where a jump can reach the ball, faint where it is too high for anybody
      const len = Math.hypot(ex - c.x, ey - c.y), N = 40;
      const pt = (t) => [cx + (px(ex) - cx) * t, cy + (py(ey) - cy) * t - lobHeight(t, len) * 24];
      for (let i = 0; i < N; i++) {
        r.ctx.globalAlpha = lobHeight((i + 0.5) / N, len) < 1 ? 1 : 0.3;
        r.ctx.beginPath();
        r.ctx.moveTo(...pt(i / N));
        r.ctx.lineTo(...pt((i + 1) / N));
        r.ctx.stroke();
      }
      r.ctx.globalAlpha = 1;
    } else { r.ctx.lineTo(px(ex), py(ey)); r.ctx.stroke(); }
    r.ctx.restore();
    // reticle
    const rx = px(ex), ry = py(ey);
    const pulse = 5 + Math.sin(this.t * 10);
    r.circle(rx, ry, pulse, col, false);
    r.rect(rx - 8, ry, 5, 1, col); r.rect(rx + 4, ry, 5, 1, col); r.rect(rx, ry - 8, 1, 5, col); r.rect(rx, ry + 4, 1, 5, col);
    // green rings: who gets to the ball; red rings: who can cut it out. The numbers are in the panel.
    for (const o of e?.recv ?? []) {
      const pl = m.f.p.home[o.idx];
      r.ctx.globalAlpha = 0.35 + o.p * 0.65;
      r.circle(px(pl.x), py(pl.y) - 2, 10, D.green, false);
      r.ctx.globalAlpha = 1;
    }
    for (const cu of e?.cutBy || []) if (cu.p >= 0.03 && inSight(m, m.f.p.away[cu.idx])) threat(r, m.f.p.away[cu.idx], cu.p);
    const on = this.aimedPlayer(g);
    if (on) { // the player whose card is open: corner brackets
      const pl = m.f.p[on.side][on.idx], X = px(pl.x), Y = py(pl.y) - 3, q = 13 + Math.sin(this.t * 6);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        r.rect(X + sx * q - (sx > 0 ? 4 : 0), Y + sy * q, 4, 1, '#ffffff');
        r.rect(X + sx * q, Y + sy * q - (sy > 0 ? 4 : 0), 1, 4, '#ffffff');
      }
    }
  },

  drawWallOverlay(g, r) {
    const m = g.m, W_ = this.wp;
    const c = m.f.p.home[m.carrier];
    W_.cands.forEach((i, k) => {
      const pl = m.f.p.home[i];
      const sel = k === W_.i;
      const col = sel ? D.gold : '#ffffff';
      r.circle(px(pl.x), py(pl.y) - 2, sel ? 9 + Math.sin(this.t * 10) : 7, col, false);
      if (sel) {
        r.ctx.save();
        r.ctx.setLineDash([3, 3]);
        r.ctx.strokeStyle = D.gold;
        r.ctx.beginPath();
        r.ctx.moveTo(px(c.x), py(c.y));
        r.ctx.lineTo(px(pl.x), py(pl.y));
        r.ctx.stroke();
        r.ctx.restore();
      }
    });
    const e = this.est, i = W_.cands[W_.i];
    if (e) { // where he gets it back
      const pl = m.f.p.home[i], to = wallEnd(m, 'home', e.eng), { ctx } = r;
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = D.gold;
      ctx.beginPath(); ctx.moveTo(px(pl.x), py(pl.y)); ctx.lineTo(px(to.x), py(to.y)); ctx.stroke();
      ctx.restore();
      r.circle(px(to.x), py(to.y), 4 + Math.sin(this.t * 8), D.green, false);
      r.circle(px(to.x), py(to.y), 1.5, D.green);
    }
    const eng = e?.eng != null ? m.f.p.away[e.eng] : null;
    if (eng) r.circle(px(eng.x), py(eng.y) - 2, 8, D.red, false);
  },
};
