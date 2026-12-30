// Part of the match screen (screens_match.js). Auto Mode: the switch, and the AI answering the menus instead of you.
import { D } from '../theme.js';
import { audio } from '../../audio.js';
import { giveTalk } from '../../engine/talks.js';
import { autoAttack, autoInitiate, autoDefend, autoSave, autoCoach, pickTalk } from '../../engine/auto.js';
import { startSecondHalf } from '../../engine/match.js';
import { AUTO_WAIT } from './words.js';

export const auto = {
  // Works at any moment. What has been decided plays to its end; only who makes the next decision changes. A menu that is open stays
  // open: the AI answers it a moment later, or it is yours at once.
  toggleAuto(g) {
    const m = g.m;
    if (!m || this.tut || this.mode === 'end') return;
    m.auto = g.run.auto = !m.auto;
    m.f.goto = null;
    this.autoT = 0;
    this.msg = '';
    audio.play(m.auto ? 'coach' : 'ok');
    g.toast(m.auto ? 'Auto Mode on: the AI plays' : 'Auto Mode off: you play', m.auto ? D.green : D.gold);
  },

  // You are a spectator: no cards, no names and numbers, no arrows. Only the play, the score and the switch.
  get watching() { const m = this._g?.m; return !!m?.auto && !this.tut && this.mode !== 'end'; },

  updateAuto(g, dt) {
    const m = g.m, { mode } = this, wait = AUTO_WAIT[mode];
    if (!m.auto || this.tut || !wait) { this.autoT = 0; this.autoOf = null; return; }
    if (this.autoOf !== this.list && mode !== 'ready') { this.autoOf = this.list; this.autoT = 0; } // a new menu: a moment to read it
    if ((this.autoT += dt) < wait) return;
    this.autoT = 0;
    this.autoOf = null;
    const { rng } = g.run;
    if (mode === 'ready') { this.eventReady({ type: 'other' }); return; }
    if (mode === 'talk') { giveTalk(m.home, pickTalk(m, this.list.items.map((it) => it.talk.id))); this.openHalf(g); return; }
    if (mode === 'half') { startSecondHalf(m, rng); this.openReady(g, 'kickoff'); return; }
    if (mode === 'save') { this.submitSave(g, autoSave(m)); return; }
    if (autoCoach(m)) audio.play('coach');
    if (mode === 'def') { this.submit(g, autoDefend(m, rng)); return; }
    if (this.closable) { // the action menu you had opened yourself: he may also just run on
      const choice = autoInitiate(m, rng);
      if (choice) this.submit(g, choice); else this.closeFree(g);
    } else this.submit(g, autoAttack(m, rng));
  },
};
