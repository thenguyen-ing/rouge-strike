// Plays the written songs and changes between them in time with the music.
//  * set(id, { pressure, ring }) - what should play now, with or without the extra drums; `ring`: nothing,
//    but a goal fanfare may finish
//  * goal()  - the goal fanfare takes over on the next beat, then the music asked for comes back
//  * skill() - a short stinger over the music, which steps back meanwhile
// Everything is scheduled on the audio clock from tick(), which runs every 80 ms.
import { SONGS } from './songs.js';
import { renderSong } from './synth.js';

const RATE = 44100;
const AHEAD = 0.3;        // seconds before a change that it is handed to WebAudio
const HOLD = 2;           // bars a match track plays at least before it gives way to another one
const SKILL_REST = 20;    // seconds between two skill stingers
export const FAMILY = ['match', 'attack', 'defense']; // same tempo and key: they change on the bar line
const WITH = { match: ['match', 'attack', 'defense', 'pressure', 'goal', 'skill', 'victory', 'defeat'], elite: ['elite', 'goal', 'skill', 'victory', 'defeat'], boss: ['boss', 'goal', 'skill', 'victory', 'defeat'] };
// long songs of which a run needs one at a time: loading one lets go of the others (about 20 MB each)
const ONE_OF = [['map1', 'map2', 'map3', 'map4', 'map5'], ['elite', 'boss']];
const inMatch = (id) => FAMILY.includes(id) || id === 'elite' || id === 'boss';
const inFamily = (v) => !!v && FAMILY.includes(v.id);

// the first line of the grid that starts at t0 and is not before t
export const nextLine = (t0, unit, t) => t0 + Math.max(0, Math.ceil((t - t0) / unit - 1e-6)) * unit;

export class MusicPlayer {
  constructor(ctx, out, { worker = true, timer = true } = {}) {
    this.ctx = ctx;
    this.out = out;
    this.bus = ctx.createGain(); // the skill stinger turns this one down
    this.bus.connect(out);
    this.bufs = {};
    this.asked = new Set();
    this.want = null;
    this.pressure = false;
    this.over = null;     // 'goal' while the fanfare is due or playing
    this.cur = null;
    this.press = null;
    this.stinger = null;
    this.skillAt = -Infinity;
    this.resume = 0;      // where the match theme goes on, seconds into it
    this.worker = null;
    if (worker) this.startWorker();
    if (timer) this.timer = setInterval(() => this.tick(), 80);
  }

  startWorker() {
    try {
      this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }) => this.store(data.id, data);
      this.worker.onerror = () => { // no module workers here: render on the main thread instead
        this.worker = null;
        for (const id of this.asked) if (!this.bufs[id]) this.renderHere(id);
      };
    } catch {
      this.worker = null;
    }
  }

  load(id) {
    if (this.asked.has(id)) return;
    this.asked.add(id);
    for (const x of ONE_OF.find((l) => l.includes(id)) ?? []) if (x !== id) { this.asked.delete(x); delete this.bufs[x]; }
    if (this.worker) this.worker.postMessage({ id, rate: RATE });
    else this.renderHere(id);
  }

  renderHere(id) {
    setTimeout(() => { if (!this.bufs[id]) this.store(id, renderSong(SONGS[id], RATE)); }, 0);
  }

  store(id, { L, R, barLen }) {
    if (!this.asked.has(id)) return; // no longer needed
    const b = this.ctx.createBuffer(2, L.length, RATE);
    b.copyToChannel(L, 0);
    b.copyToChannel(R, 1);
    this.bufs[id] = { b, barLen, len: SONGS[id].bars.length * barLen };
  }

  set(id, { pressure = false, ring = false } = {}) {
    this.pressure = pressure;
    if (!inMatch(id) && !ring) { this.over = null; this.resume = 0; }
    if (id === this.want) return this.tick();
    this.want = id;
    if (id) for (const x of WITH[FAMILY.includes(id) ? 'match' : id] ?? [id]) this.load(x);
    this.tick();
  }

  goal() {
    if (this.bufs.goal && this.cur) { this.over = 'goal'; this.tick(); }
  }

  skill() {
    const now = this.ctx.currentTime;
    if (!this.bufs.skill || !this.cur || this.over || now - this.skillAt < SKILL_REST) return;
    this.skillAt = now;
    const at = nextLine(this.cur.t0, this.cur.barLen / 4, now + 0.03), g = this.bus.gain, back = at + this.bufs.skill.len;
    this.stinger = this.start('skill', at, 0, this.out);
    g.cancelScheduledValues(now);
    g.setValueAtTime(1, at);
    g.linearRampToValueAtTime(0.12, at + 0.05);
    g.setValueAtTime(0.12, back - 0.2);
    g.linearRampToValueAtTime(1, back);
  }

  start(id, when, offset = 0, to = this.bus) {
    const { b, barLen, len } = this.bufs[id], src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = b;
    src.loop = SONGS[id].loop;
    src.connect(g);
    g.connect(to);
    src.start(when, offset);
    return { id, src, g, t0: when - offset, when, barLen, len };
  }

  stop(v, when, fade) {
    if (!v) return;
    v.g.gain.setValueAtTime(1, when);
    v.g.gain.linearRampToValueAtTime(0, when + fade);
    v.src.stop(when + fade + 0.05);
  }

  tick() {
    const { ctx, cur } = this;
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime, soon = now + 0.03;
    if (cur && cur.when > soon) return; // the last change has not sounded yet

    // a song without a loop is over: the fanfare gives the match back, after a jingle the owner decides
    if (cur && !SONGS[cur.id].loop) {
      const end = cur.t0 + cur.len;
      if (cur.id === 'goal') {
        if (end - now >= AHEAD) { if (this.over) return; }
        else {
          this.over = null;
          this.resume = 0;
          if (this.want && this.bufs[this.want]) this.change(this.want, Math.max(end, soon), 1);
          return;
        }
      } else if (cur.id === this.want && end <= soon) {
        this.want = null;
        this.onDone?.(cur.id); // may ask for the next song
        if (this.want === null) this.cur = null; // the last note rings out by itself
        return;
      }
    }

    const id = this.over ?? this.want;
    if (id !== (cur?.id ?? null)) {
      if (id === null) { this.leave(soon, 0.3); this.cur = null; return; }
      if (!this.bufs[id]) return; // still rendering
      let at = soon, fade = 0.35;
      if (cur && inFamily(cur) && FAMILY.includes(id)) {
        at = nextLine(cur.t0, cur.barLen, Math.max(soon, cur.when + HOLD * cur.barLen));
        fade = 0.06;
      } else if (cur && !SONGS[id].loop) {
        at = nextLine(cur.t0, cur.barLen / 4, soon);
        fade = 0.06;
      }
      if (at - now < AHEAD) this.change(id, at, fade);
      return;
    }

    // the drums of the last minutes lie on the same bars as the match tracks
    const drums = this.pressure && inFamily(cur);
    if (drums && !this.press && this.bufs.pressure) this.press = this.start('pressure', nextLine(cur.t0, cur.barLen, soon));
    if (!drums && this.press) { this.stop(this.press, Math.max(soon, this.press.when), 0.3); this.press = null; }
  }

  change(id, at, fade) {
    const old = this.cur;
    if (old?.id === 'match' && FAMILY.includes(id)) this.resume = (Math.round((at - old.t0) / old.barLen) * old.barLen) % old.len;
    const offset = id === 'match' ? this.resume : 0;
    if (inFamily(old) && FAMILY.includes(id)) this.stop(old, at, fade);
    else this.leave(at, fade);
    this.cur = this.start(id, at, offset);
  }

  // everything that sounds makes room for something of another kind
  leave(at, fade) {
    this.stop(this.cur, at, fade);
    this.stop(this.press, Math.max(at, this.press?.when ?? 0), fade);
    this.press = null;
    if (this.stinger) {
      if (this.stinger.when + this.stinger.len > at) { this.stop(this.stinger, Math.max(at, this.stinger.when), 0.1); this.bus.gain.cancelScheduledValues(at); this.bus.gain.setValueAtTime(1, at); }
      this.stinger = null;
    }
  }
}
