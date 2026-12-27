// Synthesised audio (WebAudio, no asset files): SFX, the written songs (src/music) and a small procedural
// player for the map and the shop.
// Browsers only allow audio after a user gesture, so everything is lazy and wrapped in try/catch.
import { MusicPlayer } from './music/player.js';
import { SONGS } from './music/songs.js';

const TRACKS = {
  // root = MIDI note, prog = chord offsets per bar, arp = indexes into the chord per eighth-note step
  map:   { bpm: 100, root: 55, prog: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], arp: [0, 2, 1, 2, 0, 2, 1, 2], lead: 'square', bassSteps: [0, 4], drums: 0, vol: 0.4 },
  shop:  { bpm: 112, root: 60, prog: [[0, 4, 7], [-3, 0, 4], [-5, -1, 2], [-3, 0, 4]], arp: [0, 1, 2, 1, 0, 1, 2, 1], lead: 'square', bassSteps: [0, 2, 4, 6], drums: 1, vol: 0.38 },
};

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfx = null;
    this.music = null;
    this.muted = false;
    this.volume = 0.6;
    this.musicLevel = 1;
    this.sfxLevel = 1;
    this.track = null;
    this.wanted = null;
    this.opts = {};      // of the song that plays: what follows, the extra drums
    this.songs = null;   // MusicPlayer
    this.timer = null;
    this.step = 0;
    this.nextTime = 0;
    this.noiseBuf = null;
    this.played = {};
    this.errors = 0;
  }

  init(save) {
    if (save) {
      this.muted = !!save.mute;
      this.setLevels(save);
    }
  }

  // the three sliders of the Settings screen, 0..1
  setLevels({ volume, music, sfx }) {
    const ok = (v, d) => (typeof v === 'number' ? Math.max(0, Math.min(1, v)) : d);
    this.volume = ok(volume, 0.6);
    this.musicLevel = ok(music, 1);
    this.sfxLevel = ok(sfx, 1);
    this.applyVolume();
  }

  get state() {
    return this.ctx ? this.ctx.state : 'none';
  }

  // Call from a user gesture. Safe to call many times.
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.sfx = this.ctx.createGain();
        this.music = this.ctx.createGain();
        this.sfx.connect(this.master);
        this.music.connect(this.master);
        this.master.connect(this.ctx.destination);
        this.applyVolume();
        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.songs = new MusicPlayer(this.ctx, this.music);
        this.songs.onDone = () => this.setMusic(this.opts.then);
      }
      if (this.ctx.state === 'suspended') Promise.resolve(this.ctx.resume()).then(() => this.applyMusic(), () => {});
      this.applyMusic();
    } catch {
      this.errors++;
    }
  }

  applyVolume() {
    if (!this.master) return;
    this.master.gain.value = this.muted ? 0 : this.volume * 0.5;
    this.sfx.gain.value = 0.9 * this.sfxLevel;
    this.music.gain.value = 0.5 * this.musicLevel;
  }

  toggleMute() {
    this.muted = !this.muted;
    this.applyVolume();
    return this.muted;
  }

  // ---- low level ----
  tone({ f, f2, dur = 0.1, type = 'square', vol = 0.15, delay = 0, bus = null }) {
    const c = this.ctx;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(bus || this.sfx);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  noise({ dur = 0.1, vol = 0.15, f = 1000, f2 = null, type = 'lowpass', q = 1, delay = 0, bus = null }) {
    const c = this.ctx;
    const t0 = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const fl = c.createBiquadFilter();
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t0);
    if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl);
    fl.connect(g);
    g.connect(bus || this.sfx);
    s.start(t0, Math.random() * 0.5);
    s.stop(t0 + dur + 0.02);
  }

  // ---- sound effects ----
  play(name) {
    this.played[name] = (this.played[name] || 0) + 1;
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    try {
      const fn = this.defs[name];
      if (fn) fn.call(this);
    } catch {
      this.errors++;
    }
  }

  get defs() {
    return DEFS;
  }

  // ---- music ----
  // `then`: what follows a song that ends; `pressure`: the extra drums of the last minutes
  setMusic(name, opts = {}) {
    this.wanted = name ?? null;
    this.opts = opts;
    this.applyMusic();
  }

  applyMusic() {
    if (!this.ctx) return;
    try {
      const name = this.wanted;
      this.songs.set(SONGS[name] ? name : null, this.opts);
      if (SONGS[name]) this.stopMusic();
      else if (this.ctx.state === 'running' && (name !== this.track || !this.timer)) this.startMusic(name);
    } catch {
      this.errors++;
    }
  }

  // short musical events of a match
  goalMusic() { this.songs?.goal(); }
  skillMusic() { this.songs?.skill(); }

  // are the songs to be heard? then sounds with a tune of their own keep to their noise
  get singing() {
    return !!this.songs?.cur && this.musicLevel > 0;
  }

  startMusic(name) {
    this.stopMusic();
    this.track = name;
    if (!name || !TRACKS[name]) return;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    const tick = () => {
      try {
        const T = TRACKS[this.track];
        if (!T || this.ctx.state !== 'running') return;
        const stepLen = 60 / T.bpm / 2;
        while (this.nextTime < this.ctx.currentTime + 0.35) {
          this.scheduleStep(T, this.step, this.nextTime);
          this.step++;
          this.nextTime += stepLen;
        }
      } catch {
        this.errors++;
      }
    };
    tick();
    this.timer = setInterval(tick, 120);
  }

  stopMusic() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.track = null;
  }

  scheduleStep(T, step, t) {
    const c = this.ctx;
    const bar = Math.floor(step / 8);
    const s = step % 8;
    const chord = T.prog[bar % T.prog.length];
    const stepLen = 60 / T.bpm / 2;
    const note = (m, dur, type, vol) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.value = midi(m);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * T.vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(this.music);
      o.start(t);
      o.stop(t + dur + 0.02);
    };
    note(T.root + 12 + chord[T.arp[s]], stepLen * 0.9, T.lead, 0.18);
    if (T.bassSteps.includes(s)) note(T.root - 12 + chord[0], stepLen * 1.8, 'triangle', 0.4);
    if (T.drums >= 1 && s % 2 === 1) this.hat(t, 0.05 * T.vol);
    if (T.drums >= 2 && (s === 0 || s === 4)) this.kick(t, 0.6 * T.vol);
    if (T.drums >= 3 && (s === 2 || s === 6)) this.snare(t, 0.35 * T.vol);
  }

  hat(t, vol) {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    s.connect(f); f.connect(g); g.connect(this.music);
    s.start(t, Math.random() * 0.5);
    s.stop(t + 0.06);
  }

  kick(t, vol) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.1);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g); g.connect(this.music);
    o.start(t);
    o.stop(t + 0.16);
  }

  snare(t, vol) {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    s.connect(f); f.connect(g); g.connect(this.music);
    s.start(t, Math.random() * 0.5);
    s.stop(t + 0.11);
  }
}

const arp = (a, notes, step = 0.07, o = {}) => notes.forEach((n, i) => a.tone({ f: midi(n), dur: 0.14, delay: i * step, ...o }));

const DEFS = {
  move()    { this.tone({ f: 660, dur: 0.04, vol: 0.07 }); },
  ok()      { this.tone({ f: 880, dur: 0.05, vol: 0.12 }); this.tone({ f: 1320, dur: 0.07, vol: 0.1, delay: 0.04 }); },
  cancel()  { this.tone({ f: 500, f2: 320, dur: 0.1, vol: 0.12 }); },
  error()   { this.tone({ f: 170, dur: 0.16, type: 'sawtooth', vol: 0.14 }); this.tone({ f: 140, dur: 0.16, type: 'sawtooth', vol: 0.12, delay: 0.1 }); },
  coin()    { this.tone({ f: 1318, dur: 0.06, type: 'triangle', vol: 0.18 }); this.tone({ f: 1760, dur: 0.2, type: 'triangle', vol: 0.16, delay: 0.06 }); },
  sell()    { this.tone({ f: 1760, dur: 0.06, type: 'triangle', vol: 0.16 }); this.tone({ f: 1318, dur: 0.06, type: 'triangle', vol: 0.16, delay: 0.06 }); this.tone({ f: 988, dur: 0.14, type: 'triangle', vol: 0.16, delay: 0.12 }); },
  shine()   { arp(this, [88, 93, 97, 100], 0.05, { type: 'triangle', vol: 0.12 }); },
  node()    { this.tone({ f: 392, dur: 0.07, vol: 0.12 }); this.tone({ f: 587, dur: 0.1, vol: 0.12, delay: 0.06 }); },
  pass()    { this.noise({ dur: 0.07, vol: 0.12, f: 3000, type: 'highpass' }); this.tone({ f: 520, f2: 700, dur: 0.07, vol: 0.1 }); },
  dribble() { this.tone({ f: 300, dur: 0.04, vol: 0.12 }); this.tone({ f: 380, dur: 0.04, vol: 0.12, delay: 0.07 }); this.tone({ f: 460, dur: 0.06, vol: 0.12, delay: 0.14 }); },
  tackle()  { this.noise({ dur: 0.14, vol: 0.25, f: 1500, f2: 200 }); this.tone({ f: 130, f2: 60, dur: 0.12, vol: 0.2 }); },
  intercept() { this.noise({ dur: 0.08, vol: 0.14, f: 2500, type: 'bandpass', q: 4 }); this.tone({ f: 440, f2: 300, dur: 0.1, vol: 0.12 }); },
  shoot()   { this.noise({ dur: 0.2, vol: 0.2, f: 400, f2: 3500, type: 'bandpass', q: 2 }); this.tone({ f: 220, f2: 70, dur: 0.18, vol: 0.2 }); },
  save()    { this.tone({ f: 330, f2: 260, dur: 0.12, vol: 0.18 }); this.noise({ dur: 0.1, vol: 0.12, f: 900 }); },
  block()   { this.tone({ f: 100, f2: 50, dur: 0.14, vol: 0.25 }); this.noise({ dur: 0.1, vol: 0.2, f: 1200 }); },
  heart()   { this.tone({ f: 62, f2: 40, dur: 0.12, type: 'sine', vol: 0.5 }); this.tone({ f: 55, f2: 36, dur: 0.14, type: 'sine', vol: 0.4, delay: 0.16 }); },
  clash()   { this.noise({ dur: 0.35, vol: 0.16, f: 1800, f2: 4200, type: 'bandpass', q: 3 }); this.tone({ f: 90, f2: 160, dur: 0.35, type: 'sawtooth', vol: 0.14 }); },
  smash()   { this.noise({ dur: 0.3, vol: 0.3, f: 2200, f2: 150 }); this.tone({ f: 160, f2: 35, dur: 0.3, vol: 0.3 }); },
  rip()     { this.noise({ dur: 0.5, vol: 0.3, f: 5000, f2: 900, type: 'highpass' }); this.noise({ dur: 0.25, vol: 0.25, f: 2600, type: 'bandpass', q: 5, delay: 0.08 }); },
  post()    { this.tone({ f: 1200, f2: 900, dur: 0.25, type: 'triangle', vol: 0.15 }); },
  goal()    {
    this.noise({ dur: 1.4, vol: 0.16, f: 700, f2: 1600, type: 'bandpass', q: 0.8 });
    if (this.singing) return; // the fanfare has the tune
    arp(this, [72, 76, 79, 84, 88, 91, 96], 0.075, { vol: 0.14 });
    this.tone({ f: midi(60), dur: 0.9, type: 'triangle', vol: 0.2, delay: 0.1 });
  },
  crowd()   { // a roar that swells and dies away, with some clapping
    this.noise({ dur: 2.6, vol: 0.13, f: 600, f2: 1300, type: 'bandpass', q: 0.7 });
    this.noise({ dur: 2.2, vol: 0.07, f: 1500, f2: 900, type: 'bandpass', q: 1.2, delay: 0.25 });
    for (let i = 0; i < 8; i++) this.noise({ dur: 0.05, vol: 0.07, f: 1900, type: 'bandpass', q: 2, delay: 0.5 + i * 0.24 });
  },
  concede() { this.tone({ f: 330, f2: 160, dur: 0.55, type: 'sawtooth', vol: 0.14 }); this.noise({ dur: 0.7, vol: 0.06, f: 500 }); },
  whistle() { this.tone({ f: 2900, dur: 0.32, type: 'sine', vol: 0.12 }); this.tone({ f: 3100, dur: 0.3, type: 'sine', vol: 0.08, delay: 0.03 }); },
  tweet()   { this.tone({ f: 2900, dur: 0.18, type: 'sine', vol: 0.12 }); this.tone({ f: 3100, dur: 0.16, type: 'sine', vol: 0.07, delay: 0.02 }); },
  win()     { if (this.singing) return; arp(this, [67, 72, 76, 79, 84], 0.11, { vol: 0.15 }); this.tone({ f: midi(72), dur: 0.9, type: 'triangle', vol: 0.18, delay: 0.55 }); },
  lose()    { if (this.singing) return; arp(this, [67, 63, 60, 55], 0.2, { type: 'triangle', vol: 0.17 }); },
  perk()    { arp(this, [72, 76, 79, 83, 88, 91], 0.06, { type: 'triangle', vol: 0.14 }); },
  coach()   { this.tone({ f: 523, dur: 0.08, vol: 0.14 }); this.tone({ f: 784, dur: 0.14, vol: 0.14, delay: 0.08 }); this.tone({ f: 1046, dur: 0.2, vol: 0.14, delay: 0.16 }); },
};

export const audio = new Audio();
if (typeof window !== 'undefined') window.__audio = audio;
