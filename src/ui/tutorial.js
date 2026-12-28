// Playable tutorial: a rigged practice match in the real match screen, split into small drills.
// Each step freezes the field with a short text ('read'), then waits for the player to do it ('do').
import { W } from './renderer.js';
import { D, UI, WHITE } from './theme.js';
import { panel } from './chrome.js';
import { keyText } from './keys.js';
import { modeOf } from './device.js';
import { audio } from '../audio.js';
import { writeSave } from '../save.js';
import { LESSONS } from '../data/lessons.js';
import { finishLesson } from '../engine/meta.js';
import { newRun, chooseStarter, makeOpponent } from '../engine/run.js';
import { makeTeam, createMatch, prepareTurn } from '../engine/match.js';
import { buildMods } from '../engine/effects.js';
import { STAGES } from '../data/stages.js';
import { placeKickoff, snapFormation, syncZone } from '../engine/field.js';

const kick = (side) => (m) => placeKickoff(m, side);
const nearGoal = (m) => {
  placeKickoff(m, 'home');
  m.carrier = 4;
  Object.assign(m.f.p.home[4], { x: 80, y: 16 });
  syncZone(m);
  snapFormation(m);
};

const STEPS = [
  {
    id: 'run',
    text: 'Welcome! You wear RED and attack to the RIGHT. The gold arrow marks who you control. Run with the arrow keys, {up} {left} {down} {right}, or by clicking the pitch.',
    touch: 'Welcome! You wear RED and attack to the RIGHT. The gold arrow marks who you control. Tap the pitch to run there, or keep your finger down and he follows it.',
    pad: 'Welcome! You wear RED and attack to the RIGHT. The gold arrow marks who you control. Run with the left stick.',
    goal: 'Run forward with the ball', setup: kick('home'), side: 'home', move: true,
  },
  {
    id: 'faceoff',
    text: 'A defender who stays close to you starts a FACE-OFF. Defenders reach further than strikers. Run away from him in time and he has to start again; touching him does nothing by itself.',
    goal: 'Let a blue defender catch you', setup: kick('home'), side: 'home', battle: true,
  },
  {
    id: 'dribble',
    text: 'Pick a command. The percentages are the real odds. The defender guesses too: TACKLE stops dribbles, INTERCEPT stops passes, BLOCK stops shots.',
    goal: 'Face a defender and choose DRIBBLE', setup: kick('home'), side: 'home', keepBattle: true, done: (res) => res.cmd === 'dribble',
  },
  {
    id: 'pass',
    text: 'You can also act without a face-off. Press {menu} to open the menu ({menu} again closes it), choose SHORT PASS with {ok}, move the cursor ({prev} / {next} jumps to a teammate, hovering a player shows his stats) and press {ok} again.',
    touch: 'You can also act without a face-off. Tap with two fingers to open the menu (and again to close it), then tap SHORT PASS twice: the first tap shows the odds, the second one decides, everywhere in the game. Then tap where the ball should go, and tap there again to kick.',
    goal: 'Open the menu ({menu}) and make a SHORT PASS', setup: kick('home'), side: 'home', done: (res) => res.cmd === 'pass',
  },
  {
    id: 'skill',
    text: 'Your striker is in the box. Every action costs GUTS, and tired players are weaker. SKILLS cost a lot of Guts but hit much harder.',
    goal: 'Open the menu ({menu}), then SKILL and use Drive Shot', setup: nearGoal, side: 'home', done: (res) => res.skillId === 'drive_shot',
  },
  {
    id: 'defend',
    text: 'Now defend. Stay close to the ball carrier until the face-off starts. The gold line is his TELL: what he seems to be planning. It is only right some of the time. Pick the counter you believe in.',
    goal: 'Meet the carrier and choose a counter', setup: kick('away'), side: 'away', done: (res) => !res.open,
  },
  {
    text: 'That is a match. In a run you pick a path on the MAP: shops, training, wagers, black markets and a BOSS. Players and relics carry TAGS: 2 or 4 of the same tag give the team a SYNERGY bonus. Lose one match and the run is over.',
    last: true,
  },
];

// `lesson`: the id to start with; the ones after it follow.
export function createTutorial(g, lesson = null) {
  const run = newRun(4242);
  chooseStarter(run, 0);
  run.tutorial = true; // never saved
  run.relics = [];
  const fw = run.squad[4];
  if (!fw.skills.includes('drive_shot')) fw.skills = ['drive_shot'];
  const opp = makeOpponent(run, { node: { id: 'tutorial' }, stageIdx: 0, stage: STAGES[0], kind: 'match', floor: 0 });
  for (const p of opp.players) for (const k of Object.keys(p.stats)) p.stats[k] = Math.round(p.stats[k] * 6) / 10;
  const mods = buildMods([]);
  const m = createMatch({
    home: makeTeam({ name: 'YOU', players: run.squad.slice(0, 5), mods, coach: run.coach }),
    away: makeTeam({ name: 'Practice Team', players: opp.players, mods, aiSmart: 0 }),
    rng: run.rng, turnsPerHalf: 9999,
  });
  g.run = run;
  m.noMercy = m.noRecv = m.noSet = m.noFouls = true; // receptions and set pieces would cut across the drills

  return {
    m, i: Math.max(0, STEPS.findIndex((s) => s.id === lesson)), state: 'read', moved: 0, note: '',
    get step() { return STEPS[this.i]; },
    get reading() { return this.state === 'read'; },

    setup(screen) {
      const s = this.step;
      if (!s.setup || (s.keepBattle && screen.mode === 'atk' && !screen.free)) return;
      s.setup(m);
      for (const T of [m.home, m.away]) for (const p of T.field) p.guts = p.maxGuts;
      m.eng = null;
      m.f.goto = null;
      if (m.poss === 'home') m.f.ctrl = m.carrier;
      prepareTurn(m, run.rng);
      screen.mode = 'field';
      screen.free = false;
    },
    next(screen) {
      audio.play('perk');
      const got = finishLesson(g.save, this.step.id); // the first time it pays
      if (got.fame) { g.toast(`LESSON DONE: +${got.fame} FAME`, D.gold); writeSave(g.save); }
      if (got.bonus) g.toast(`ALL LESSONS DONE: +${got.bonus} FAME`, D.green);
      this.i++;
      this.state = 'read';
      this.note = '';
      this.setup(screen);
    },
    quit() {
      g.save.tutorialDone = true;
      writeSave(g.save);
      g.go('lessons');
    },
    // returns true when the event was used up
    event(ev, screen) {
      const ok = ev.type === 'click' || (ev.type === 'key' && ev.action === 'ok');
      const cancel = ev.type === 'key' && ev.action === 'cancel';
      if (cancel && (this.reading || screen.mode === 'field')) { audio.play('cancel'); this.quit(); return true; }
      if (!this.reading) return false;
      if (ok) {
        audio.play('ok');
        if (this.step.last) this.quit(); else this.state = 'do';
      }
      return true;
    },
    onMove(dt, moving, screen) {
      if (this.state !== 'do' || !this.step.move || !moving) return;
      this.moved += dt;
      if (this.moved > 0.8) this.next(screen);
    },
    onBattle(screen) {
      if (this.state === 'do' && this.step.battle && m.poss === 'home') this.next(screen);
    },
    onResult(res, screen) {
      const s = this.step;
      if (this.state !== 'do') return;
      if (s.done && res.side === s.side && s.done(res)) { this.next(screen); return; }
      this.note = 'Not quite. Try again: ';
      this.setup(screen);
    },
    draw(r) {
      const n = `${this.i + 1} of ${LESSONS.length}`;
      if (this.reading) {
        panel(r, 66, 42, 350, 110, { cut: 10, shadow: 4, top: D.gold, edge: UI.edgeHi });
        r.text(this.step.last ? 'That was all' : `Lesson ${n}`, 86, 52, { c: WHITE, size: 14, bold: true });
        r.wrap(this.step[modeOf()] ?? this.step.text, 74).forEach((l, i) => r.text(l, 85, 74 + i * 11, { c: WHITE, max: 318 }));
        const pay = LESSONS.find((l) => l.id === this.step.id);
        if (pay) r.text(g.save.lessons?.[pay.id] ? 'Done before' : `First time: +${pay.fame} Fame`, 402, 55, { c: g.save.lessons?.[pay.id] ? D.dim : D.gold, size: 9, bold: true, align: 'right' });
        r.text(this.step.last ? '{tap}: finish' : '{tap}: try it', 402, 133, { c: D.gold, align: 'right', bold: true });
        r.text('{back}: quit the tutorial', 82, 133, { c: D.dim, size: 7.5 });
      } else {
        const t = keyText(`${this.note}${this.step.goal}`), w = t.length * 4.6 + 20;
        panel(r, W - 8 - w, 3, w, 15, { tone: UI.gold, edge: UI.goldEdge, cut: 3 });
        r.text(t, W - 8 - w / 2, 5.5, { c: UI.goldInk, size: 9, bold: true, align: 'center', max: w - 8 });
      }
    },
  };
}
