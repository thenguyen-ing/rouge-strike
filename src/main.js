import { Renderer, view } from './ui/renderer.js';
import { Input } from './ui/input.js';
import { SCREENS, screenOf, MUSIC, IN_RUN } from './ui/screens.js';
import { pause } from './ui/screens_system.js';
import { loadBinds } from './ui/keys.js';
import { TouchBar } from './ui/touch_bar.js';
import { isTouch, modeOf, coarse, upright, canFull, goFull } from './ui/device.js';
import { setHomeKit } from './ui/kits.js';
import { fx } from './ui/fx.js';
import { D, UI, C, COAL, sent } from './ui/theme.js';
import { tickMotion, enter, restless } from './ui/motion.js';
import { budget, paintingLeft } from './ui/manga.js';
import { quality, lite, setGraphics, keepUp } from './ui/quality.js';
import { panel } from './ui/chrome.js';
import { clearTips, drawTip } from './ui/tips.js';
import { audio } from './audio.js';
import { mapTrack } from './ui/match_music.js';
import { loadSave, writeSave, writeRun } from './save.js';
import { snapshotRun } from './engine/snapshot.js';
import { discover } from './engine/collection.js';

const canvas = document.getElementById('game'), profile = loadSave();
setGraphics(profile.graphics);
const r = new Renderer(canvas);
const input = new Input(canvas);
const bar = new TouchBar(input);

const SAVE_AFTER = 400, AWAKE = 500; // ms; AWAKE: after an input everything is drawn for so long
let saveAt = null, awake = 0;
function flush() {
  if (saveAt === null) return;
  saveAt = null;
  if (g.run && !g.run.tutorial && IN_RUN.has(g.screenName)) writeRun(snapshotRun(g.run, g.m));
}

const g = {
  r, input, overlay: null, run: null, m: null, screen: null, screenName: '', save: profile, coinsShown: 0, toasts: [],
  go(name, data) {
    flush(); // what belongs to the screen before, while it is still there
    this.screenName = name;
    awake = performance.now() + AWAKE;
    if (input.mouse.tap) input.mouse.t = 0; // the tip of a tap belongs to the screen before
    // menus show the last level picked; the tutorial is always level 1
    setHomeKit(data?.tutorial ? 1 : name === 'title' || !this.run ? this.save.level : this.run.level);
    this.screen = SCREENS[name];
    fx.fade(0.25);
    this.screen.enter?.(this, data);
    if (name === 'match') this.screen.music(this); // follows the play from here on
    else if (this.screen.song) audio.setMusic(this.screen.song());
    else if (name === 'end') audio.setMusic(this.run?.phase === 'won' ? 'victory' : 'defeat', { then: 'menu' });
    else audio.setMusic(MUSIC[name] === 'map' ? mapTrack(this.run) : MUSIC[name]);
    this.autosave();
  },
  // Keeps the run (and the match) on disk, and the collection up to date. Called after every input and by
  // the match after every exchange. Writing a whole run takes a phone a few ms, so taps in quick succession are written once, a moment
  // later (`flush`), and at once when the page goes away: closing the tab never loses more than the current run on the ball.
  autosave() {
    if (!this.run || this.run.tutorial || !IN_RUN.has(this.screenName)) return;
    if (discover(this.save, this.run).length) writeSave(this.save);
    saveAt ??= performance.now() + SAVE_AFTER;
  },
  // the setting on the Settings screen
  graphics(id) { this.save.graphics = id; setGraphics(id); r.fit(); writeSave(this.save); },
  // go to the screen that matches where the run is
  route() {
    this.go(screenOf(this.run));
  },
  pause() { openPause(); },
  bumpCoins() { /* coins count towards run.coins smoothly in the loop */ },
  toast(text, color = D.gold) { this.toasts.push({ text, color, t: 2.4, age: 0 }); },
  toggleMute() {
    this.save.mute = audio.toggleMute();
    writeSave(this.save);
  },
};
window.__game = g; // handy for debugging in the console
audio.init(g.save);
loadBinds(g.save.keys);

for (const w of [500, 700]) document.fonts?.load(`${w} 12px "Barlow Condensed"`)?.then?.(() => { r.fresh = true; }); // canvas text alone does not fetch it
g.go('title');
canvas.focus();

// audio needs a user gesture
const unlock = () => audio.unlock();
window.addEventListener('keydown', unlock);
for (const t of ['pointerdown', 'pointerup']) window.addEventListener(t, unlock); // for a finger only lifting it counts
for (const [who, t] of [[window, 'pagehide'], [document, 'visibilitychange']]) who.addEventListener(t, () => { if (t === 'pagehide' || document.visibilityState === 'hidden') { g.autosave(); flush(); } });

// phones and tablets: one tap for full screen (a browser refuses it without one)
const start = document.getElementById('start');
if (coarse() && canFull()) {
  start.hidden = false;
  start.addEventListener('click', () => { start.hidden = true; goFull(); });
}

function openPause() {
  input.release();
  g.overlay = pause;
  pause.enter(g);
}
input.onPadLost = () => { if (IN_RUN.has(g.screenName) && !g.overlay) openPause(); };

function barButtons() {
  if (g.screenName === 'match') return null; // played with gestures: the picture has the whole screen
  const top = g.overlay ?? g.screen, list = [];
  if (!g.overlay && IN_RUN.has(g.screenName)) list.push(['pause', 'Pause']);
  if ((g.overlay === pause || g.screenName === 'title') && canFull()) list.push(['full', 'Full screen']);
  list.push(...(top.touch?.(g) ?? []));
  return list.length ? list : null; // no button, no column
}

function handle(ev) {
  if (modeOf() === 'pad' && ev.type === 'key') unlock();
  if (ev.type === 'char' && ev.key === 'm') { g.toggleMute(); return; }
  if (g.overlay) { g.overlay.event(g, ev); return; }
  if (ev.type === 'char' && ev.key === 'p') {
    if (IN_RUN.has(g.screenName)) openPause();
    return;
  }
  g.screen.event?.(g, ev);
  if (!['move', 'drag', 'wheel'].includes(ev.type) && !ev.repeat) g.autosave();
}

// Not every picture has to be drawn. A screen that says `still` only changes when somebody does something or when a part of it is on its
// way (motion.js): then the picture on the canvas stays. On a weak device the other menus are drawn at half speed while nobody touches them.
let last = performance.now(), moved = true, odd = false, drew = 0;
function resting(now) {
  if (r.fresh || now < awake || g.overlay || g.toasts.length || fx.busy || g.input.press || (g.run && Math.round(g.coinsShown) !== g.run.coins)) return false;
  if (g.screen.still) return !moved;
  return lite() && !['match', 'pack', 'prize', 'cards_match'].includes(g.screenName) && (odd = !odd);
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000), gap = now - last;
  last = now;
  try {
    input.poll(now);
    const away = upright() || !start.hidden; // something covers the picture: the match waits
    const evs = input.drain();
    if (evs.length || (input.mouse.tap && now - input.mouse.t > 3900 && now - input.mouse.t < 4100)) awake = now + AWAKE;
    for (const ev of evs) {
      if (!away) handle(ev);
      else if (ev.type === 'key' && ev.action === 'ok') start.hidden = true; // a controller plays on without full screen
    }
    if (!g.overlay && !away) {
      // the speed setting only touches matches; small steps keep fast play as exact as slow play
      const t = dt * (g.screenName === 'match' ? g.save.speed : 1), n = Math.ceil(t / 0.05);
      for (let i = 0; i < n; i++) g.screen.update?.(g, t / n);
      fx.update(t);
    }
    // coin count-up
    if (g.run) {
      const d = g.run.coins - g.coinsShown;
      g.coinsShown += Math.abs(d) < 1 ? d : d * Math.min(1, dt * 10);
    }
    if (saveAt !== null && now > saveAt) flush();
    if (bar.show(isTouch() ? barButtons() : null)) r.fit(); // its buttons lie over the edge of the picture: the stage moves aside
    if (resting(now)) { drew = 0; requestAnimationFrame(frame); return; }
    const lively = fx.busy || g.toasts.length > 0; // the picture after its last one has to be drawn too
    tickMotion(input, now);
    r.fresh = false;
    budget(quality().paint);
    r.clear();
    clearTips();
    fx.begin(r);
    g.screen.draw(g, r, dt);
    fx.draw(r);
    fx.end(r);
    if (input.mouse.tap && now - input.mouse.t > 4000) input.mouse.t = 0; // nobody moves a finger away
    if (!g.overlay) drawTip(r, input.mouse, g.run);
    g.toasts.forEach((t, i) => {
      t.t -= dt;
      t.age += dt;
      const y = 28 + i * 21 - (1 - enter(t.age)) * 10;
      r.ctx.globalAlpha = Math.min(1, t.t * 3) * enter(t.age);
      panel(r, 142, y, 196, 18, { tone: t.color === D.red ? UI.blush : UI.sun, edge: COAL, shadow: 2.4, cut: 9 });
      r.text(sent(t.text), 240, y + 4.4, { align: 'center', bold: true, size: 8.8, max: 180 });
      r.ctx.globalAlpha = 1;
    });
    g.toasts = g.toasts.filter((t) => t.t > 0);
    fx.drawOverlay(r);
    g.overlay?.draw(g, r, dt);
    moved = lively || restless() || paintingLeft();
    // slow because it paints something for the first time is not slow
    if (keepUp(gap, drew++ > 30 && !paintingLeft() && document.visibilityState !== 'hidden')) r.fit();
    if (audio.muted) r.text(isTouch() ? 'Muted' : 'Muted ({mute})', view.r - 6, 259, { c: g.screenName === 'title' ? COAL : C.dim, align: 'right', size: 7 });
  } catch (err) {
    console.error(err);
    r.reset();
    r.clear('#300');
    r.text('Error: ' + err.message, 10, 10, { c: '#fff' });
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
