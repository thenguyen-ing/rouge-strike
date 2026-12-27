// node render.js [folder] -> one .wav per track, plus a numeric check of every track
import { writeFileSync, mkdirSync } from 'node:fs';
import { SONGS } from '../src/music/songs.js';
import { renderSong, parseBar, chordOf } from '../src/music/synth.js';
const RATE = 44100;
const OUT = process.argv[2] || 'wav';
mkdirSync(OUT, { recursive: true });
let i = 0;
for (const [id, song] of Object.entries(SONGS)) {
  const { L, R, bars, barLen } = renderSong(song, RATE);
  const n = L.length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28);
  b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  let peak = 0, maxD = 0;
  for (let k = 0; k < n; k++) {
    b.writeInt16LE(Math.round(L[k] * 32767), 44 + k * 4); b.writeInt16LE(Math.round(R[k] * 32767), 46 + k * 4);
    peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k]));
    if (k) maxD = Math.max(maxD, Math.abs(L[k] - L[k - 1]));
  }
  writeFileSync(`${OUT}/${String(++i).padStart(2, '0')}_${id}.wav`, b);
  // share of long or on-the-beat melody notes that are chord tones
  let on = 0, all = 0; const off = [];
  song.bars.forEach((bar, bi) => bar.mel && parseBar(bar.mel).forEach((x) => {
    if (x.len < 4 && x.at % 8) return;
    const cs = bar.chord.split(' '); const c = chordOf(cs[Math.floor(x.at * cs.length / 16)]);
    all++; if (c.iv.some((v) => (c.pc + v) % 12 === x.m % 12)) on++; else off.push(`${bi + 1}.${x.at}`);
  }));
  console.log(id.padEnd(9), `${(n / RATE).toFixed(1)}s`, `${bars} bars`, `peak ${peak.toFixed(2)}`, song.loop ? `seam ${Math.abs(L[0] - L[n - 1]).toFixed(3)} (max step ${maxD.toFixed(2)})` : '', `chord tones ${on}/${all}`, off.join(' '));
}
