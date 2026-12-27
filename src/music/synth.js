// NES-flavoured renderer: 3 pulse voices, a triangle bass, noise + sampled-style drums.
// Pure: renderSong(song, rate) -> { L, R, bars, barLen }. Runs in Node and in the browser.
const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteNum(s) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(s);
  if (!m) throw new Error('bad note ' + s);
  return 12 * (+m[3] + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const KINDS = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7, 12], 7: [0, 4, 10], sus4: [0, 5, 7], dim: [0, 3, 6] };
export function chordOf(s) {
  const m = /^([A-G][#b]?)(.*)$/.exec(s);
  return { pc: noteNum(m[1] + '4') % 12, iv: KINDS[m[2]] };
}
// "A4:3 r:1 ..." = note:length in sixteenths, one string per bar
export function parseBar(str) {
  let at = 0;
  const out = [];
  for (const tok of str.trim().split(/\s+/)) {
    const [n, l] = tok.split(':');
    if (n !== 'r') out.push({ at, len: +l, m: noteNum(n) });
    at += +l;
  }
  if (at !== 16) throw new Error(`bar has ${at} steps: ${str}`);
  return out;
}
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const blep = (t, dt) => {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
};

export function renderSong(song, rate = 44100) {
  const step = 60 / song.bpm / 4;
  const barLen = step * 16;
  const bars = song.bars.length;
  const loopN = Math.round(bars * barLen * rate);
  const N = loopN + Math.round((song.loop ? 1 : 1.6) * rate);
  const L = new Float32Array(N), R = new Float32Array(N);
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff) - 1;

  const pulse = (m, t, dur, { duty = 0.5, vol = 0.2, pan = 0, vib = 0, sustain = 0.65, decay = 0.25, slide = 0 }) => {
    const a = Math.round(t * rate), n = Math.min(N - a, Math.round(dur * rate));
    const gl = vol * Math.min(1, 1 - pan), gr = vol * Math.min(1, 1 + pan), f0 = hz(m);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const s = i / rate;
      let f = f0;
      if (slide && s < 0.045) f *= 2 ** ((slide * (1 - s / 0.045)) / 12);
      if (vib && s > 0.18) f *= 2 ** ((vib * Math.min(1, (s - 0.18) * 5) * Math.sin((s - 0.18) * 38)) / 12);
      const dt = f / rate;
      ph += dt; if (ph >= 1) ph -= 1;
      let y = (ph < duty ? 1 : -1) + blep(ph, dt) - blep((ph + 1 - duty) % 1, dt) - (2 * duty - 1);
      let e = s < decay ? 1 - (1 - sustain) * (s / decay) : sustain;
      e = Math.round(e * 15) / 15;                       // 4-bit volume steps, as on the chip
      e *= Math.min(1, i / 60, (n - i) / 160);
      y *= e;
      L[a + i] += y * gl; R[a + i] += y * gr;
    }
  };
  const tri = (m, t, dur, vol, drop = 0) => {
    const a = Math.round(t * rate), n = Math.min(N - a, Math.round(dur * rate));
    let ph = 0.25;
    for (let i = 0; i < n; i++) {
      const s = i / rate;
      ph = (ph + (hz(m) * (drop ? 2 ** (-drop * Math.min(1, s / dur)) : 1)) / rate) % 1;
      let y = 1 - 4 * Math.abs(ph - 0.5);
      y = Math.round(y * 7.5) / 7.5;                     // stepped triangle gives the bass its buzz
      const e = Math.min(1, i / 40, (n - i) / 200) * (drop ? 1 - s / dur : 1);
      L[a + i] += y * e * vol; R[a + i] += y * e * vol;
    }
  };
  const noise = (t, dur, vol, hold, pan = 0, bright = false) => {
    const a = Math.round(t * rate), n = Math.min(N - a, Math.round(dur * rate));
    let v = 0, last = 0;
    for (let i = 0; i < n; i++) {
      if (i % hold === 0) v = rnd();
      const y = bright ? (v - last) * 0.7 : v;
      last = v;
      const e = (1 - i / n) ** 2 * Math.min(1, i / 20) * vol;
      L[a + i] += y * e * (1 - pan); R[a + i] += y * e * (1 + pan);
    }
  };
  const drum = {
    k: (t, v) => { tri(57, t, 0.13, 0.62 * v, 2.6); noise(t, 0.012, 0.2 * v, 4); },
    s: (t, v) => { noise(t, 0.15, 0.36 * v, 3); tri(55, t, 0.09, 0.34 * v, 0.8); },
    h: (t, v) => noise(t, 0.035, 0.15 * v, 1, 0.2, true),
    o: (t, v) => noise(t, 0.16, 0.13 * v, 1, 0.2, true),
    c: (t, v) => noise(t, 0.9, 0.2 * v, 2, -0.15, true),
    1: (t, v) => tri(60, t, 0.15, 0.55 * v, 1.1),        // toms, high to low
    2: (t, v) => tri(55, t, 0.16, 0.55 * v, 1.1),
    3: (t, v) => tri(50, t, 0.18, 0.6 * v, 1.1),
  };

  song.bars.forEach((b, bi) => {
    const t0 = bi * barLen;
    const at = (s) => t0 + s * step;
    const chords = b.chord.split(' ').map(chordOf);
    const chordAt = (s) => chords[Math.min(chords.length - 1, Math.floor((s * chords.length) / 16))];
    const L1 = { duty: 0.25, vol: 0.2, ...b.lead };
    const mel = b.mel ? parseBar(b.mel) : [];
    for (const n of mel) {
      const m = n.m + (L1.oct || 0) * 12;
      const dur = n.len * step * (n.len <= 2 ? 0.86 : 0.95);
      pulse(m, at(n.at), dur, { duty: L1.duty, vol: L1.vol, pan: -0.1, vib: n.len >= 4 ? 0.28 : 0, slide: n.len >= 4 ? -1 : 0 });
      if (b.harm) {                                      // nearest chord tone at least a minor third below
        const { pc, iv } = chordAt(n.at);
        let h = m - 3;
        while (!iv.some((x) => (pc + x) % 12 === h % 12)) h--;
        pulse(h, at(n.at), dur, { duty: 0.5, vol: L1.vol * 0.55, pan: 0.25, vib: n.len >= 4 ? 0.2 : 0 });
      } else if (b.echo !== 0) {
        pulse(m, at(n.at + 3), dur * 0.8, { duty: 0.125, vol: L1.vol * 0.38, pan: 0.4 });
      }
    }
    if (b.arp) for (let s = 0; s < 16; s++) {
      const c = b.arp[s % b.arp.length];
      if (c === '.') continue;
      const { pc, iv } = chordAt(s);
      const base = 60 + ((pc + 3) % 12) - 3;
      const i = +c;
      pulse(base + iv[i % 3] + 12 * Math.floor(i / 3), at(s), step * 0.85, { duty: 0.125, vol: b.arpVol || 0.085, pan: 0.45, sustain: 0.3, decay: 0.09 });
    }
    if (b.stab) for (let s = 0; s < 16; s++) {
      if (b.stab[s] !== 'x') continue;
      const { pc, iv } = chordAt(s);
      const base = 57 + ((pc + 3) % 12);
      for (const x of iv) pulse(base + x, at(s), step * 1.3, { duty: 0.5, vol: 0.055, pan: -0.4, sustain: 0.4, decay: 0.12 });
    }
    if (b.bass) for (let s = 0; s < 16; s++) {
      const c = b.bass[s];
      if (c === '.' || c === '-') continue;
      let len = 1;
      while (b.bass[s + len] === '-') len++;
      const { pc } = chordAt(s);
      const m = 40 + ((pc + 8) % 12) + { r: 0, o: 12, f: 7, s: 10, n: 1 }[c]; // E2 and up: audible on laptop speakers
      const dur = len * step * 0.9;
      tri(m, at(s), dur, 0.34);
      pulse(m, at(s), dur, { duty: 0.25, vol: 0.09, sustain: 0.4, decay: 0.12 }); // lets small speakers hear it
    }
    for (const line of b.drums || []) {
      for (let s = 0; s < 16; s++) {
        const c = line[s];
        if (c === '.') continue;
        const k = c.toLowerCase();
        drum[k](at(s), c === k ? 1 : 1.25);
      }
    }
    if (b.roll) for (let s = 8; s < 16; s += 0.5) noise(at(s), 0.06, 0.08 + (s - 8) * 0.03, 3);
    if (b.riser) for (let i = 0; i < 32; i++) pulse(57 + i, at(i / 2), step * 0.5, { duty: 0.125, vol: 0.04 + i * 0.003, pan: 0 });
  });

  if (song.loop) for (let i = loopN; i < N; i++) { L[i - loopN] += L[i]; R[i - loopN] += R[i]; } // tail wraps round
  const n = song.loop ? loopN : N;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += L[i] * L[i] + R[i] * R[i];
  const gain = (song.level || 0.15) / Math.sqrt(sum / (2 * n));
  const lim = (x) => (Math.abs(x) < 0.7 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh((Math.abs(x) - 0.7) / 0.28)));
  const l = L.slice(0, n), r = R.slice(0, n);
  for (let i = 0; i < n; i++) { l[i] = lim(l[i] * gain); r[i] = lim(r[i] * gain); }
  return { L: l, R: r, bars, barLen, gain };
}
