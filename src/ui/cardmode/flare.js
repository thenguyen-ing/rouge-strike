// Card mode: who has just done something. His place at the side jumps out with the icon of the skill, and at the same moment he lights up on the
// pitch (user's wish: nobody should have to search the screen). Also his own card acted out on the pitch, and the scene after a goal.
import { COAL, WHITE, UI } from '../theme.js';
import { panel } from '../chrome.js';
import { pop, reduced } from '../motion.js';
import { drawIcon } from '../icons.js';
import { fx } from '../fx.js';
import { startCelebration, updateCelebration, drawCelebration, canSkip } from '../celebration.js';
import { SKILLS } from '../../data/cardmode.js';
export { ACT } from './own_looks.js';

const LAST = 1.5, clamp01 = (v) => Math.max(0, Math.min(1, v));
export const flare = {
  // somebody has used `skill` (or something has happened to him: only an icon)
  mark(m, skill = null, icon = skill && SKILLS[skill].icon) { this.glow.set(m, { at: this.clock, icon }); },
  // 0..1: he stays lit as long as what he did stays on the screen
  glowOf(m) { const v = this.glow.get(m); if (!v) return 0; if (this.ev?.who === m && ['skill', 'bonus', 'judge'].includes(this.ev.ev)) return 1; return clamp01(1 - (this.clock - v.at - LAST + 0.4) / 0.4); },
  flares() { return [...this.glow].map(([m, v]) => ({ m, k: this.glowOf(m), age: this.clock - v.at, icon: v.icon })).filter((f) => f.k > 0); },
  // around his place at the side: `inside` draws the place itself, a little bigger and towards the pitch
  liftSeat(r, { man: m, x, y, w, h }, inside) {
    const k = this.glowOf(m); if (!k) { inside(); return; }
    const { at, icon } = this.glow.get(m), { ctx } = r, right = m.side === 1, p = reduced() ? 1 : pop(this.clock - at, 0.3), s = 1 + 0.2 * p * k, ax = right ? x + w : x, ay = y + h / 2, beat = reduced() ? 0 : Math.sin(this.t * 9) * 0.8;
    ctx.save(); ctx.translate(ax, ay); ctx.scale(s, s); ctx.translate(-ax, -ay);
    ctx.save(); ctx.globalAlpha = k * 0.8; panel(r, x - 2.5 - beat, y - 2.5 - beat, w + 5 + beat * 2, h + 3.5 + beat * 2, { tone: UI.sun, edge: UI.main, cut: 5, shadow: 0, line: 1.6 }); ctx.restore();
    inside();
    if (icon) { const z = 25 * p, cx = right ? x - 11 : x + w + 11; ctx.globalAlpha = k; r.circle(cx + 0.8, ay + 1.4, z * 0.62, COAL); r.circle(cx, ay, z * 0.6, WHITE); r.circle(cx, ay, z * 0.6, UI.main, false); drawIcon(r, icon, cx - z * 0.43, ay - z * 0.43, z * 0.86); }
    ctx.restore();
  },

  // ---- a goal of yours: the page of the main game ----
  goalScene(e) {
    const { M } = this, field = M.teams[0].men.map((m) => ({ ...m.p, pos: m.pos })), score = { home: M.goals, away: 0 };
    this.scene = Object.assign(startCelebration({ home: { field }, score }, { carrierIdx: M.teams[0].men.indexOf(e.who) }, score), { note: e.hp ? `Their goal has ${e.hp} HP left` : 'Their goal is broken', right: `-${e.dmg} HP`, skip: '{tap}: skip' });
  },
  runScene(dt) { if (updateCelebration(this.scene, dt)) this.scene = null; },
  skipScene() { if (canSkip(this.scene)) { this.scene = null; fx.parts = []; } },
  drawScene(r) { drawCelebration(r, this.scene); },
};
