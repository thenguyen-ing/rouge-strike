// Card mode: who has just done something. He lights up on the
// pitch with the icon of the skill, and so does the skill in the corner if he stands there (user's wish: nobody should have to search the screen). Also his own card acted out on the pitch, and the scene after a goal.
import { fx } from '../fx.js';
import { SKILLS } from '../../data/cardmode.js';
export { ACT } from './own_looks.js';

const LAST = 1.5, clamp01 = (v) => Math.max(0, Math.min(1, v));
export const flare = {
  // somebody has used `skill` (or something has happened to him: only an icon)
  mark(m, skill = null, icon = skill && SKILLS[skill].icon) { this.glow.set(m, { at: this.clock, icon }); },
  // 0..1: he stays lit as long as what he did stays on the screen
  glowOf(m) { const v = this.glow.get(m); if (!v) return 0; if (this.ev?.who === m && ['skill', 'bonus', 'judge'].includes(this.ev.ev)) return 1; return clamp01(1 - (this.clock - v.at - LAST + 0.4) / 0.4); },
  flares() { return [...this.glow].map(([m, v]) => ({ m, k: this.glowOf(m), age: this.clock - v.at, icon: v.icon })).filter((f) => f.k > 0); },
// ---- a goal of yours: the match waits for it (drawCine in moments.js); a tap goes on ----
  goalScene(e) { this.scene = { kind: 'goal', who: e.who, dmg: e.dmg, hp: e.hp, t: 0, d: 2.3 }; },
  runScene(dt) { this.scene.t += dt; if (this.scene.t > this.scene.d) this.scene = null; },
  skipScene() { if (this.scene.t > 0.4) { this.scene = null; fx.parts = []; } },
};
