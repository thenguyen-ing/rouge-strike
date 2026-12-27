// Original compositions. The shared motif ("the Call") is a leap of a fifth that falls back by step:
// A E . D C D. It opens the menu theme, hides in the match, turns major in victory, slows down in defeat.
const sec = (chords, mels, base, over = {}) => chords.split('|').map((c, i) => ({
  ...base, chord: c.trim(), mel: mels?.[i] || null, ...(over[i] || {}),
}));
const FILL = ['s.s.s.ss1.1.2.33', 'k...k...k...k...'];
const CALL_A = [
  'A4:3 E5:5 D5:2 C5:2 D5:4', 'C5:6 A4:2 F4:4 A4:4', 'B4:3 D5:5 C5:2 B4:2 D5:4', 'E5:12 B4:2 D5:2',
  'A4:3 E5:5 D5:2 C5:2 E5:4', 'A5:6 G5:2 F5:4 C5:4', 'G5:3 F5:3 D5:2 B4:4 D5:4', 'E5:8 G#4:4 B4:4'];

// ---------- main menu ----------
const mA = { lead: { duty: 0.25 }, bass: 'r-rrr-o-r-rrr-f-', arp: '0121', drums: ['k.....k.k.......', '....s.......s...', 'h.h.h.h.h.h.h.h.'] };
const mB = { lead: { duty: 0.5, vol: 0.17 }, bass: 'r---r-o-r---f-o-', arp: '0123', drums: ['k.......k.k.....', '....s.......s..s', 'h.hhh.hhh.hhh.o.'] };
const mC = { lead: { duty: 0.25, vol: 0.21 }, harm: 1, bass: 'r.rrr.rro.rrf.oo', stab: '..x...x...x...x.', drums: ['k..k..k.k..k..k.', '....S.......S...', 'hhhhhhhhhhhhhhhh'] };
const menu = { title: 'Tiếng Gọi Sân Cỏ', bpm: 136, loop: true, bars: [
  ...sec('Am|F|G|Em|Am|F|G|E', CALL_A, mA, { 0: { drums: [...mA.drums, 'c...............'] }, 7: { drums: FILL } }),
  ...sec('C|G|Am|F|C|G|F|G', [
    'G5:6 E5:2 C5:4 E5:4', 'D5:6 E5:2 D5:4 B4:4', 'C5:4 D5:2 E5:6 A5:4', 'A5:6 G5:2 F5:8',
    'G5:6 A5:2 G5:4 E5:4', 'D5:4 G5:4 B5:6 A5:2', 'A5:4 C6:6 B5:2 A5:4', 'B5:12 G5:2 B5:2'], mB, { 7: { drums: FILL } }),
  ...sec('F|G|Em|Am|F|G|E|E', [
    'C6:3 C6:3 B5:2 A5:4 F5:4', 'B5:3 B5:3 A5:2 G5:4 D5:4', 'G5:3 G5:3 A5:2 B5:4 G5:4', 'A5:8 E5:4 A5:4',
    'C6:3 C6:3 D6:2 C6:4 A5:4', 'B5:3 C6:3 D6:2 B5:4 G5:4', 'G#5:6 B5:2 E6:8', 'D6:4 C6:2 B5:6 G#5:4'], mC,
  { 0: { drums: [...mC.drums, 'c...............'] }, 4: { drums: [...mC.drums, 'c...............'] }, 7: { drums: FILL } }),
] };

// ---------- the match family: all 150 BPM, A minor, whole numbers of bars ----------
const nA = { lead: { duty: 0.25, vol: 0.14 }, bass: 'r.rro.r.r.rrf.o.', arp: '0.12', arpVol: 0.06, drums: ['k.....k...k.....', '....s.......s...', 'h.h.h.h.h.h.h.h.'] };
const nB = { ...nA, lead: { duty: 0.5, vol: 0.12 }, bass: 'r---r-r-o---f-r-', arp: '0121', drums: ['k.......k.......', '....s.......s...', 'h.hhh.h.h.hhh.o.'] };
const nC = { ...nA, lead: { duty: 0.125, vol: 0.17 }, bass: 'r.r.r.r.r.r.o.f.', arp: '0213', arpVol: 0.075, drums: ['k.......k.......', '............s...', 'h...h...h...h...'] };
const matchA = [
  'A4:3 E5:5 r:4 D5:2 C5:2', 'D5:3 C5:3 A4:6 r:4', 'A4:3 C5:5 r:4 D5:2 C5:2', 'B4:6 D5:4 B4:2 G4:4',
  'A4:3 E5:5 r:4 G5:2 E5:2', 'D5:3 E5:3 C5:6 r:4', 'F5:3 E5:3 D5:2 A4:4 D5:4', 'E5:8 r:4 B4:4'];
const match = { title: 'Trung Tuyến', bpm: 150, loop: true, level: 0.125, bars: [
  ...sec('Am|Am|F|G|Am|Am|Dm|E', matchA, nA, { 7: { drums: ['k.....k.k.......', '....s.......s.ss', 'h.h.h.h.h.h.h...'] } }),
  ...sec('F|G|Em|Am|F|G|Dm|E', [
    'C5:6 D5:2 C5:4 A4:4', 'B4:6 C5:2 D5:8', 'G5:6 E5:2 D5:4 B4:4', 'C5:4 B4:2 A4:6 r:4',
    'C5:6 D5:2 F5:4 A5:4', 'G5:6 F5:2 D5:8', 'F5:4 E5:4 D5:4 F5:4', 'E5:4 G#5:4 B5:6 r:2'], nB, { 7: { drums: ['k.......k.......', '....s.......1.23', 'h.hhh.h.h.h.....'] } }),
  ...sec('Am|Am|Dm|Dm|F|G|Am|E', [
    null, 'r:8 A5:2 r:2 G5:2 E5:2', null, 'r:8 F5:2 r:2 E5:2 D5:2', null, 'r:8 G5:2 r:2 D5:2 B4:2', 'C5:8 E5:8', 'D5:6 C5:2 B4:8'], nC, { 7: { drums: ['k...k...k.k.k.k.', '........s...s.ss', 'h...h...h...h...'] } }),
  ...sec('F|G|Am|C|F|G|Am|E', [
    'A4:3 F5:5 E5:2 D5:2 C5:4', 'B4:3 G5:5 F5:2 E5:2 D5:4', 'C5:3 E5:5 D5:2 C5:2 A4:4', 'G4:4 C5:4 E5:6 r:2',
    'A4:3 F5:5 E5:2 F5:2 A5:4', 'G5:3 D5:5 E5:2 D5:2 B4:4', 'C5:6 B4:2 A4:8', 'r:4 G#4:4 B4:4 E5:4'], { ...nA, echo: 1 }, { 7: { drums: FILL } }),
] };

const aA = { lead: { duty: 0.25, vol: 0.19 }, harm: 1, bass: 'rrorrrorrrorrfoo', stab: '..x..x....x..x..', drums: ['k..kk..kk..kk.k.', '....S.......S...', 'hhhhhhhhhhhhhhoh'] };
const attack = { title: 'Đường Chuyền Xé Gió', bpm: 150, loop: true, bars: [
  ...sec('F|G|Am|Am|F|G|C|E', [
    'A5:3 C6:5 B5:2 A5:2 C6:4', 'B5:3 D6:5 C6:2 B5:2 G5:4', 'C6:3 A5:3 E5:2 A5:4 C6:4', 'B5:2 A5:6 E5:4 A5:4',
    'A5:3 C6:5 B5:2 A5:2 C6:4', 'B5:3 D6:5 E6:2 D6:2 B5:4', 'E6:6 D6:2 C6:4 G5:4', 'B5:8 G#5:4 B5:4'], aA,
  { 0: { drums: [...aA.drums, 'c...............'] }, 7: { drums: FILL } }),
  ...sec('Dm|Em|F|G|Am|F|E|E', [
    'D6:3 D6:3 C6:2 A5:4 F5:4', 'B5:3 B5:3 C6:2 B5:4 G5:4', 'C6:3 C6:3 D6:2 C6:4 A5:4', 'D6:3 D6:3 E6:2 D6:4 B5:4',
    'E6:6 D6:2 C6:4 A5:4', 'C6:6 B5:2 A5:8', 'G#5:2 B5:2 E6:4 D6:2 B5:2 G#5:4', 'B5:2 C6:2 D6:2 B5:2 E6:8'], aA,
  { 0: { drums: [...aA.drums, 'c...............'] }, 7: { drums: FILL, roll: 1 } }),
] };

const dA = { lead: { duty: 0.125, vol: 0.21 }, echo: 0, bass: 'rrrrrrrrrrrrrrrr', arp: '0.0.1.0.', arpVol: 0.07, drums: ['k...k...k...k...', '..........s...s.', 'h.h.h.h.h.h.h.h.'] };
const dB = { ...dA, lead: { duty: 0.25, vol: 0.17 }, echo: 1, arp: '0101', drums: ['k..k..k.k..k..k.', '....s.......s...', 'h.h.h.h.h.h.h.h.'] };
const defense = { title: 'Chốt Chặn Cuối Cùng', bpm: 150, loop: true, level: 0.14, bars: [
  ...sec('Am|Bb|Am|E|Am|Bb|Dm|E', [
    'A4:2 r:2 A4:2 C5:2 r:4 B4:2 A4:2', 'Bb4:2 r:2 Bb4:2 D5:2 r:4 C5:2 Bb4:2', 'A4:2 r:2 E5:2 D5:2 r:2 C5:2 B4:2 A4:2', 'G#4:4 B4:4 E5:8',
    'A4:2 r:2 A4:2 C5:2 r:4 E5:2 C5:2', 'D5:2 r:2 D5:2 F5:2 r:4 D5:2 Bb4:2', 'A4:2 r:2 D5:2 F5:2 r:2 E5:2 D5:2 F5:2', 'E5:4 D5:4 B4:4 G#4:4'], dA, { 7: { drums: ['k...k...k.k.k.k.', '....s...s...s.ss', 'h.h.h.h.h.h.....'] } }),
  ...sec('F|E|Dm|E|F|E|Bb|E', [
    'C5:6 B4:2 A4:8', 'B4:6 A4:2 G#4:8', 'F5:6 E5:2 D5:4 A4:4', 'E5:8 r:4 B4:4',
    'C5:6 D5:2 F5:8', 'E5:6 D5:2 B4:8', 'D5:4 F5:4 Bb5:6 A5:2', 'G#5:8 E5:4 B4:4'], dB, { 7: { drums: FILL } }),
] };

// plays on top of match / attack / defense when time is short or the score is tight
const pressure = { title: 'Lớp Áp Lực', bpm: 150, loop: true, level: 0.07, bars:
  sec('Am|Am|Am|Am', null, { drums: ['1..1..1.1..1..1.', '3.......3.......', 'hhhhhhhhhhhhhhhh'] }, { 3: { drums: ['1.1.1.1.11112233', '3.......3.......', 'hhhhhhhhhhhhhhhh'], roll: 1 } }) };

// ---------- boss ----------
const bA = { lead: { duty: 0.5, vol: 0.18 }, bass: 'r.rrr.rrr.rrn.r.', arp: '0212', arpVol: 0.07, drums: ['k.kkk.kkk.kkk.kk', '....S.......S...', 'h.h.h.h.h.h.h.h.'] };
const bB = { ...bA, lead: { duty: 0.25, vol: 0.2 }, harm: 1, arp: null, stab: 'x.....x.....x...', bass: 'rrorrrorrrorrfoo' };
const boss = { title: 'Kẻ Mang Số 10', bpm: 168, loop: true, bars: [
  ...sec('Em|Em|C|B|Em|Em|Am|B', [
    'B5:6 A#5:2 B5:4 G5:4', 'E5:4 F#5:2 G5:2 F#5:4 D#5:4', 'E5:6 G5:2 C6:4 B5:4', 'A5:4 F#5:4 D#5:8',
    'B5:6 A#5:2 B5:4 E6:4', 'D6:4 B5:2 A5:2 G5:4 E5:4', 'C6:6 B5:2 A5:4 E5:4', 'F#5:4 A5:4 B5:8'], bA,
  { 0: { drums: [...bA.drums, 'c...............'] }, 7: { drums: FILL } }),
  ...sec('C|D|Em|Em|C|D|B|B', [
    'E5:2 G5:2 C6:8 B5:4', 'A5:2 F#5:2 D6:8 C6:4', 'B5:3 B5:3 G5:2 E5:8', 'G5:3 A5:3 B5:2 E6:8',
    'E6:3 D6:3 C6:2 G5:8', 'F#6:3 E6:3 D6:2 A5:8', 'B5:4 D#6:4 F#6:8', 'A5:2 F#5:2 D#5:4 B5:8'], bB,
  { 0: { drums: [...bA.drums, 'c...............'] }, 7: { drums: FILL } }),
  ...sec('Em|F|Em|F|Am|Em|F#dim|B', [
    'E5:2 r:2 E5:2 r:2 E5:2 F5:2 E5:4', 'F5:2 r:2 F5:2 r:2 A5:2 C6:2 A5:4', 'G5:2 r:2 G5:2 r:2 B5:2 E6:2 B5:4', 'C6:4 A5:4 F5:8',
    'E6:6 C6:2 A5:4 C6:4', 'B5:6 G5:2 E5:4 G5:4', 'A5:4 C6:4 F#6:8', 'D#6:4 B5:4 F#5:4 B5:4'], { ...bA, bass: 'r-r-r-rrr-r-r-rr', drums: ['k...k...k...k...', '....S.......S..s', '1..1..1.1..1..1.'] },
  { 7: { drums: FILL, roll: 1 } }),
] };

// ---------- endings and stingers (no loop) ----------
const vA = { lead: { duty: 0.25, vol: 0.21 }, harm: 1, bass: 'r-rrr-o-r-rrf-o-', stab: 'x.....x...x.....', drums: ['k.....k.k.....k.', '....S.......S...', 'h.h.h.h.h.h.h.h.'] };
const END = { bass: 'r---------------', stab: 'x...............', drums: ['k...............', 'C...............'] };
const victory = { title: 'Nâng Cúp', bpm: 150, loop: false, bars: sec('C|G|Am|F|C|G|F G|C', [
  'C5:3 G5:5 F5:2 E5:2 F5:4', 'G5:3 D6:5 C6:2 B5:2 G5:4', 'A5:3 E6:5 D6:2 C6:2 E6:4', 'D6:3 C6:3 A5:2 C6:8',
  'C6:3 G5:3 C6:2 E6:8', 'D6:3 B5:3 D6:2 G6:8', 'F6:3 E6:3 C6:2 D6:3 B5:3 D6:2', 'C6:16'], vA,
{ 0: { drums: [...vA.drums, 'c...............'] }, 6: { drums: FILL }, 7: END }) };
const lA = { lead: { duty: 0.5, vol: 0.17 }, bass: 'r-------f-------', arp: '0.1.2.1.', arpVol: 0.07, drums: [] };
const defeat = { title: 'Ngày Mai Đá Tiếp', bpm: 92, loop: false, level: 0.12, bars: sec('Am|F|C|G|F|G|C', [
  'A4:3 E5:5 D5:2 C5:2 D5:4', 'C5:6 A4:2 F4:8', 'E5:6 D5:2 C5:4 E5:4', 'D5:8 B4:8',
  'A4:3 C5:5 D5:2 C5:2 F5:4', 'E5:3 D5:5 G4:4 B4:4', 'C5:16'], lA, { 6: { arp: '01234543........'.slice(0, 16), bass: 'r---------------' } }) };
const goal = { title: 'VÀO!!!', bpm: 150, loop: false, level: 0.17, bars: sec('F G|Am|F G|A', [
  'C6:2 C6:2 C6:2 A5:2 D6:2 D6:2 D6:2 B5:2', 'E6:3 E6:3 C6:2 E6:8', 'F6:4 E6:2 C6:2 G6:4 F6:2 D6:2', 'E6:4 C#6:4 A6:8'], vA,
{ 0: { drums: [...vA.drums, 'c...............'] }, 3: END }) };
const skill = { title: 'Tung Tuyệt Kỹ', bpm: 150, loop: false, level: 0.16, bars: [
  { chord: 'E', riser: 1, roll: 1, bass: 'rrrrrrrrrrrrrrrr', drums: ['k...k...k.k.kkkk'] },
  { chord: 'A5', mel: 'A5:2 E6:2 A6:12', lead: { duty: 0.25, vol: 0.2 }, harm: 1, ...END },
] };

// ---------- the map, one song per stage: faster, denser and darker each time; all of them know the Call ----------
const CRASH = 'c...............';
const crash = (b) => ({ drums: [...b.drums, CRASH] });

// stage 1, Park Cup: C major, the first step out of the gate
const s1A = { lead: { duty: 0.25, vol: 0.17 }, bass: 'r---r-r-r---f-r-', arp: '0.1.2.1.', arpVol: 0.07, drums: ['k.......k.......', '....s.......s...', 'h...h...h...h.h.'] };
const s1B = { ...s1A, bass: 'r--rr-r-r--rf-o-', arp: '0121', arpVol: 0.055, drums: ['k.....k.k.......', '....s.......s.ss', 'h.h.h.h.h.h.h.h.'] };
const s1C = { ...s1B, lead: { duty: 0.25, vol: 0.19 }, harm: 1, drums: ['k.....k.k.k.....', '....s..s....s.ss', 'h.h.h.h.h.h.h.o.'] };
const map1 = { title: 'Bước Ra Sân Lớn', bpm: 116, loop: true, level: 0.12, bars: [
  ...sec('C|G|Am|F|C|Am|F|G', [
    'C5:4 G5:6 F5:2 E5:4', 'D5:6 E5:2 D5:4 B4:4', 'C5:4 E5:4 A5:6 G5:2', 'F5:6 E5:2 C5:8',
    'C5:4 G5:6 F5:2 G5:4', 'A5:6 G5:2 E5:4 C5:4', 'F5:4 A5:4 G5:4 F5:4', 'G5:8 B4:4 D5:4'], s1A,
  { 7: { drums: ['k.......k.......', '....s...s.s.s.ss', 'h...h...........'] } }),
  ...sec('F|G|Em|Am|F|G|C|G', [
    'A5:6 G5:2 F5:4 A5:4', 'B5:6 A5:2 G5:8', 'G5:4 B5:4 E5:4 G5:4', 'A5:6 B5:2 C6:8',
    'C6:6 B5:2 A5:4 F5:4', 'B5:4 D6:4 B5:4 G5:4', 'C6:6 G5:2 E5:4 G5:4', 'D5:4 G5:4 B5:6 r:2'], s1B,
  { 7: { drums: ['k.....k.k.......', '....s...1.1.2.33', 'h.h.h...........'] } }),
  ...sec('C|F|Am|G|F|C|Dm|G', [
    'E5:4 C6:6 B5:2 G5:4', 'A5:6 B5:2 C6:8', 'E5:4 C6:6 B5:2 A5:4', 'B5:6 A5:2 G5:4 D5:4',
    'F5:4 C6:6 D6:2 C6:4', 'G5:6 A5:2 G5:4 E5:4', 'F5:4 A5:4 D6:6 C6:2', 'B5:8 G5:4 r:4'], s1C,
  { 0: crash(s1C), 7: { drums: ['k...k...k.......', '....s...s.s.s.ss', 'h.h.h...........'] } }),
] };

// stage 2, Harbor League: D minor, a rolling 3-3-2 like waves against the quay
const s2A = { lead: { duty: 0.5, vol: 0.15 }, bass: 'r--r--r-r--r--o-', arp: '0.12.12.', arpVol: 0.065, drums: ['k..k....k..k....', '......s.......s.', 'h..h..h.h..h..h.'] };
const s2B = { ...s2A, lead: { duty: 0.25, vol: 0.17 }, harm: 1, drums: ['k..k....k..k..k.', '....s..s....s...', 'h.h.h.h.h.h.h.h.'] };
const s2C = { ...s2B, lead: { duty: 0.25, vol: 0.19 }, bass: 'r.rr.rr.r.rr.ro.', stab: 'x..x..x.........', drums: ['k..k..k.k..k..k.', '....S..s....S..s', 'h.h.h.h.h.h.h.o.'] };
const map2 = { title: 'Sóng Vỗ Bến Cảng', bpm: 120, loop: true, level: 0.127, bars: [
  ...sec('Dm|C|Dm|Am|Bb|C|Dm|A', [
    'D5:3 A5:3 G5:2 F5:4 D5:4', 'E5:3 G5:3 E5:2 C5:8', 'D5:3 A5:3 G5:2 A5:4 D6:4', 'C6:3 A5:3 G5:2 E5:8',
    'D5:3 F5:3 Bb5:2 A5:4 F5:4', 'G5:3 E5:3 C5:2 E5:4 G5:4', 'F5:3 E5:3 D5:2 A4:8', 'C#5:4 E5:4 A5:8'], s2A,
  { 7: { drums: ['k..k....k..k....', '......s.s.s.s.ss', 'h..h..h.........'] } }),
  ...sec('Bb|F|C|Dm|Gm|Dm|A|A', [
    'D6:6 C6:2 Bb5:4 F5:4', 'C6:6 A5:2 F5:8', 'G5:4 C6:4 E6:4 C6:4', 'D6:6 C6:2 A5:8',
    'Bb5:3 Bb5:3 A5:2 G5:4 D5:4', 'A5:3 A5:3 G5:2 F5:4 A5:4', 'E5:4 A5:4 C#6:4 E6:4', 'C#6:8 A5:4 r:4'], s2B,
  { 7: { drums: ['k..k..k.k.k.k.k.', '....s...1.1.2.33', 'h.h.h...........'] } }),
  ...sec('Dm|Bb|F|C|Dm|Bb|A|A', [
    'D5:4 A5:4 D6:6 E6:2', 'F6:6 E6:2 D6:8', 'C6:4 A5:4 C6:6 D6:2', 'E6:6 D6:2 C6:4 G5:4',
    'F6:3 F6:3 E6:2 D6:4 A5:4', 'D6:3 D6:3 C6:2 Bb5:4 D6:4', 'C#6:6 D6:2 E6:8', 'A5:4 C#6:4 E6:4 r:4'], s2C,
  { 0: crash(s2C), 4: crash(s2C), 7: { drums: ['k...k...k...k...', '....s...s.s.ssss', 'h.h.h...........'] } }),
] };

// stage 3, Steel City: E minor, hammers and machines
const s3A = { lead: { duty: 0.25, vol: 0.17 }, bass: 'rrr.rrr.rrr.rro.', stab: 'x.......x.......', drums: ['k...k...k...k...', '....s.......s..s', '1.....1.1.....1.', 'hhhhhhhhhhhhhhhh'] };
const s3B = { ...s3A, lead: { duty: 0.5, vol: 0.15 }, harm: 1, bass: 'r.rrr.rrr.rrf.o.', stab: '..x...x...x...x.', drums: ['k.k...k.k.k...k.', '....S.......S...', '3.......3.......', 'h.h.h.h.h.h.h.h.'] };
const s3C = { ...s3A, lead: { duty: 0.25, vol: 0.2 }, harm: 1, bass: 'rrrorrrorrrorroo', stab: 'x..x....x..x....', drums: ['k..kk...k..kk.k.', '....S..s....S..s', 'hhhhhhhhhhhhhhoh'] };
const map3 = { title: 'Lò Luyện Thép', bpm: 126, loop: true, level: 0.134, bars: [
  ...sec('Em|Em|C|D|Em|G|Am|B', [
    'E5:4 B5:6 A5:2 G5:4', 'A5:3 G5:3 E5:10', 'E5:4 G5:4 C6:6 B5:2', 'A5:6 F#5:2 D5:8',
    'E5:4 B5:6 A5:2 B5:4', 'D6:6 B5:2 G5:8', 'C6:4 B5:4 A5:4 E5:4', 'F#5:8 B5:8'], s3A,
  { 0: crash(s3A), 7: { drums: ['k...k...k...k...', '....s...s.s.s.ss', '1.....1.........'] } }),
  ...sec('C|D|Am|Em|C|D|B|B', [
    'G5:2 r:2 G5:2 E5:2 C6:4 G5:4', 'A5:2 r:2 A5:2 F#5:2 D6:4 A5:4', 'A5:2 r:2 A5:2 C6:2 E6:4 C6:4', 'B5:6 G5:2 E5:8',
    'G5:2 r:2 G5:2 C6:2 E6:4 D6:4', 'D6:2 r:2 D6:2 C6:2 A5:4 F#5:4', 'D#5:4 F#5:4 B5:6 A5:2', 'B5:8 r:4 B5:4'], s3B,
  { 7: { drums: ['k...k...k...k...', '....S...ssssssss', '3.......1.1.2.33'] } }),
  ...sec('Em|C|G|D|Am|Em|F#dim|B', [
    'E6:6 D6:2 B5:4 G5:4', 'C6:6 D6:2 E6:8', 'D6:6 B5:2 G5:4 B5:4', 'A5:6 B5:2 D6:8',
    'C6:3 C6:3 D6:2 E6:4 C6:4', 'B5:3 B5:3 C6:2 B5:4 G5:4', 'A5:4 C6:4 F#6:6 E6:2', 'D#6:8 B5:8'], s3C,
  { 0: crash(s3C), 4: crash(s3C), 7: { drums: ['k...k...k...k...', '....S...s.ssssss', '1...1...2.2.3.33'], roll: 1 } }),
] };

// stage 4, Glacier Open: A minor march. Low and grim, then a climb, then the Call as a hymn
const pA = { lead: { duty: 0.5, vol: 0.17 }, echo: 0, harm: 1, bass: 'r--rr-r-r--rr-rr', drums: ['k.......k.......', '....s..s....s.ss', '3.......3.....33'] };
const pB = { ...pA, lead: { duty: 0.25, vol: 0.18 }, bass: 'r-rrr-rrr-rro-f-', arp: '0121', arpVol: 0.06, drums: ['k..k....k..k....', '....s..s....s.ss', 'h.h.h.h.h.h.h.h.'] };
const pC = { ...pA, lead: { duty: 0.25, vol: 0.2 }, bass: 'r-rrr-rrr-rro-oo', arp: '0123', arpVol: 0.06, stab: 'x..x....x..x....', drums: ['k..kk...k..kk.k.', '....S..s....S.ss', 'h.h.h.h.h.h.h.o.', '3.......2.......'] };
const LIFT = { drums: ['k...k...k...k...', 's..ss..ss.s.ssss', '1...1...2.2.3.33'] };
const map4 = { title: 'Đường Đến Chung Kết', bpm: 130, loop: true, level: 0.14, bars: [
  ...sec('Am|Am|F|G|Am|C|F|E', [
    'A4:6 E5:2 E5:4 D5:2 C5:2', 'D5:3 C5:1 A4:8 E4:4', 'F4:4 A4:4 C5:6 D5:2', 'B4:6 C5:2 D5:8',
    'A4:6 E5:2 E5:4 G5:4', 'G5:3 F5:1 E5:8 C5:4', 'F5:4 E5:4 D5:4 C5:4', 'B4:8 E5:8'], pA,
  { 0: { drums: [...pA.drums, CRASH] }, 7: LIFT }),
  ...sec('Dm|Am|Bb|F|Dm|Am|E|E', [
    'D5:6 F5:2 A5:6 G5:2', 'E5:6 C5:2 A4:8', 'D5:6 F5:2 Bb5:6 A5:2', 'A5:4 F5:4 C5:8',
    'D5:4 F5:4 A5:4 D6:4', 'C6:6 B5:2 A5:4 E5:4', 'G#5:6 A5:2 B5:8', 'E5:4 G#5:4 B5:4 D6:4'], pB,
  { 0: { drums: [...pB.drums, CRASH] }, 7: { ...LIFT, roll: 1 } }),
  ...sec('Am|F|C|G|F|G|Am|E', [
    'A5:4 E6:8 D6:2 C6:2', 'C6:6 D6:2 A5:8', 'G5:4 E6:8 D6:2 C6:2', 'D6:6 C6:2 B5:8',
    'A5:4 F6:8 E6:2 D6:2', 'D6:3 E6:1 D6:4 B5:4 G5:4', 'C6:6 B5:2 C6:4 E6:4', 'E6:8 D6:4 B5:4'], pC,
  { 0: { drums: [...pC.drums, CRASH] }, 4: { drums: [...pC.drums, CRASH] }, 7: LIFT }),
  ...sec('F|G|Am|Am|Dm|F|E|E', [
    'A5:3 A5:1 C6:4 F6:8', 'B5:3 B5:1 D6:4 G6:8', 'E6:12 C6:2 D6:2', 'E6:6 D6:2 C6:4 A5:4',
    'F6:6 E6:2 D6:4 A5:4', 'C6:6 B5:2 A5:8', 'G#5:4 B5:4 E6:8', 'E5:16'], pC,
  { 0: { drums: [...pC.drums, CRASH] }, 2: { drums: [...pC.drums, CRASH] }, 7: { ...LIFT, roll: 1, stab: null } }),
] };

// stage 5, Crown Final: E minor, the key of the boss, who can already be heard (B A# B G). It ends on the
// chord that leads into his song.
const s5A = { lead: { duty: 0.5, vol: 0.17 }, echo: 0, bass: 'r.r...r.r.r...n.', arp: '0...2...0...2...', arpVol: 0.06, drums: ['k.k.....k.k.....', '3.3.....3.3.....', 'h.......h.....h.'] };
const s5B = { lead: { duty: 0.25, vol: 0.18 }, harm: 1, bass: 'r.rrr.rrr.rrr.rn', arp: '0121', arpVol: 0.055, drums: ['k...k...k...k...', '..s.s.ss..s.s.ss', '3.......3.....33', 'h.h.h.h.h.h.h.h.'] };
const s5C = { lead: { duty: 0.25, vol: 0.2 }, harm: 1, bass: 'rrorrrorrrorrfoo', stab: 'x..x..x.x..x..x.', drums: ['k.kkk.k.k.kkk.k.', '....S..s....S.ss', 'hhhhhhhhhhhhhhoh', '3.......2.......'] };
const s5D = { ...s5A, lead: { duty: 0.125, vol: 0.2 }, echo: 1, bass: 'r.r.r.r.r.r.r.r.', drums: ['k.k.....k.k.....', '3.3.....3.3.....', 'h.h.h.h.h.h.h.h.'] };
const map5 = { title: 'Trước Ngai Vàng', bpm: 140, loop: true, level: 0.145, bars: [
  ...sec('Em|Em|F|F|Em|Em|C|B', [
    'B4:6 A#4:2 B4:4 G4:4', 'E4:12 r:4', 'C5:6 B4:2 C5:4 A4:4', 'F4:12 r:4',
    'B4:6 A#4:2 B4:4 E5:4', 'G5:6 F#5:2 E5:8', 'E5:4 C5:4 G4:8', 'F#4:4 A4:4 D#5:8'], s5A,
  { 0: crash(s5A), 4: crash(s5A), 7: { drums: ['k.k.....k.k.k.k.', '3.3.....1.1.2.33', '........s.s.ssss'] } }),
  ...sec('Em|C|Am|B|Em|C|F#dim|B', [
    'E5:4 B5:6 A5:2 G5:4', 'E5:6 G5:2 C6:8', 'C6:6 B5:2 A5:4 E5:4', 'D#5:4 F#5:4 B5:8',
    'E5:4 B5:6 A5:2 B5:4', 'C6:6 D6:2 E6:8', 'C6:4 A5:4 F#5:4 A5:4', 'B5:8 D#6:8'], s5B,
  { 0: crash(s5B), 7: { drums: ['k...k...k.k.k.k.', 's.s.s.s.ssssssss', '1...1...2.2.3.33'], roll: 1 } }),
  ...sec('Em|D|C|B|Em|D|C|B', [
    'E6:6 F#6:2 G6:4 E6:4', 'F#6:6 E6:2 D6:4 A5:4', 'E6:6 D6:2 C6:4 G5:4', 'D#6:6 C6:2 B5:8',
    'B5:3 E6:3 G6:2 F#6:4 E6:4', 'A5:3 D6:3 F#6:2 E6:4 D6:4', 'G5:3 C6:3 E6:2 D6:4 C6:4', 'B5:4 D#6:4 F#6:8'], s5C,
  { 0: crash(s5C), 4: crash(s5C), 7: { drums: ['k...k...k...k...', 's..ss..ss.s.ssss', '1...1...2.2.3.33'] } }),
  ...sec('Em|Em|F|F|G|Am|B|B', [
    'r:8 E5:2 r:2 E5:2 r:2', 'r:8 G5:2 r:2 F#5:2 E5:2', 'r:8 F5:2 r:2 F5:2 r:2', 'r:8 A5:2 r:2 G5:2 F5:2',
    'G5:4 B5:4 D6:8', 'A5:4 C6:4 E6:8', 'B5:4 D#6:4 F#6:4 A6:4', 'B5:16'], s5D,
  { 0: crash(s5D), 4: s5B, 5: s5B, 6: s5C, 7: { roll: 1, riser: 1, arp: null, bass: 'rrrrrrrrrrrrrrrr', drums: ['k...k...k.k.kkkk', '1...1...2.2.3333'] } }),
] };

// ---------- shop: bright and bouncy, off-beat chords ----------
const hA = { lead: { duty: 0.25, vol: 0.15 }, echo: 0, bass: 'r...f...r...f.o.', stab: '..x...x...x...x.', drums: ['k.......k.......', '....s.......s...', 'h.hhh.hhh.hhh.hh'] };
const hB = { ...hA, lead: { duty: 0.5, vol: 0.13 }, harm: 1, bass: 'r.r.o.r.r.r.o.f.', drums: ['k.....k.k.....k.', '....s.......s...', 'h.h.h.o.h.h.h.o.'] };
const hC = { ...hA, lead: { duty: 0.125, vol: 0.19 }, echo: 1, bass: 'r...r.o.r...f...', stab: null, arp: '0.2.1.2.', arpVol: 0.07, drums: ['k.......k.......', '..............s.', 'h..hh..hh..hh..h'] };
const shop = { title: 'Phiên Chợ Cầu Thủ', bpm: 124, loop: true, level: 0.12, bars: [
  ...sec('C|Am|Dm|G|C|Am|Dm G|C', [
    'G5:2 r:2 E5:2 G5:2 C6:4 G5:4', 'A5:2 r:2 E5:2 A5:2 C6:4 A5:4', 'F5:2 r:2 D5:2 F5:2 A5:4 F5:4', 'G5:2 F5:2 E5:2 D5:2 B4:4 r:4',
    'E5:2 r:2 C5:2 E5:2 G5:4 E5:4', 'C5:2 D5:2 E5:4 A5:6 r:2', 'D5:2 E5:2 F5:4 B4:2 D5:2 G5:4', 'E5:4 C5:4 C5:4 r:4'], hA,
  { 7: { drums: ['k.......k.......', '....s.......s.ss', 'h.hhh.hhh.h.....'] } }),
  ...sec('F|G|Em|Am|F|D|G|G', [
    'A5:6 F5:2 C5:4 F5:4', 'B5:6 G5:2 D5:4 G5:4', 'G5:4 B5:4 E5:6 r:2', 'A5:3 B5:3 C6:2 A5:8',
    'A5:6 F5:2 C5:4 A4:4', 'F#5:4 A5:4 D5:6 r:2', 'G5:2 r:2 G5:2 r:2 B5:2 A5:2 G5:2 F5:2', 'D5:4 F5:4 B5:6 r:2'], hB,
  { 7: { drums: ['k.....k.k.......', '....s...1.1.2.3.', 'h.h.h.o.........'] } }),
  ...sec('Am|Em|F|C|Am|Em|Dm|G', [
    'A4:2 r:2 C5:2 E5:2 r:4 D5:2 C5:2', 'B4:2 r:2 E5:2 G5:2 r:4 E5:2 D5:2', 'C5:2 r:2 F5:2 A5:2 r:4 G5:2 F5:2', 'E5:6 D5:2 C5:6 r:2',
    'A4:2 r:2 C5:2 E5:2 r:4 A5:2 G5:2', 'G5:2 r:2 E5:2 B4:2 r:4 D5:2 E5:2', 'F5:4 D5:4 A5:4 F5:4', 'G5:2 A5:2 B5:4 D6:4 B5:4'], hC,
  { 7: { drums: ['k...k...k.k.k.k.', '....s...s...s.ss', 'h...h...h.......'] } }),
] };

// ---------- elite match: D minor, a duel between equals. Syncopated riff, question and answer in the middle ----------
const eA = { lead: { duty: 0.25, vol: 0.18 }, bass: 'r..r..r.r..r..o.', arp: '0.1.2.1.', arpVol: 0.06, stab: 'x..x..x.........', drums: ['k..k..k.k..k....', '....S.......S..s', 'h.h.h.h.h.h.h.h.'] };
const eB = { ...eA, lead: { duty: 0.5, vol: 0.16 }, harm: 1, arp: null, bass: 'r.rro.rrr.rrf.o.', stab: '..x...x...x...x.', drums: ['k.k...k.k.k...k.', '....S.......S...', 'h.hhh.hhh.hhh.o.'] };
const eLow = { ...eA, lead: { duty: 0.5, vol: 0.19 }, echo: 0, arp: null, stab: null, bass: 'r.r.r.r.r.r.r.r.', drums: ['k...k...k...k...', '............s...', '1..1..1.........'] };
const eHigh = { ...eLow, lead: { duty: 0.125, vol: 0.21 }, echo: 1, drums: ['k...k...k...k...', '....s.......s.ss', '........2..2..3.'] };
const eC = { ...eA, lead: { duty: 0.25, vol: 0.2 }, harm: 1, arp: null, bass: 'rrorrrorrrorrfoo', stab: 'x..x..x...x..x..', drums: ['k..kk.k.k..kk.k.', '....S..s....S..s', 'hhhhhhhhhhhhhhoh'] };
const elite = { title: 'Kỳ Phùng Địch Thủ', bpm: 158, loop: true, level: 0.145, bars: [
  ...sec('Dm|Dm|Bb|C|Dm|F|Gm|A', [
    'D5:3 D5:3 F5:2 A5:6 G5:2', 'F5:2 E5:2 D5:4 r:4 A4:2 C5:2', 'D5:3 D5:3 F5:2 Bb5:6 A5:2', 'G5:2 F5:2 E5:4 r:4 C5:2 E5:2',
    'D5:3 D5:3 F5:2 A5:6 C6:2', 'C6:2 Bb5:2 A5:4 F5:8', 'G5:3 Bb5:3 D6:2 C6:4 Bb5:4', 'A5:6 G5:2 E5:4 C#5:4'], eA,
  { 0: crash(eA), 7: { drums: ['k..k..k.k...k...', '....S...s.s.s.ss', 'h.h.h.h.........'] } }),
  ...sec('Gm|C|F|Bb|Gm|A|Dm|A', [
    'Bb5:6 A5:2 G5:4 D5:4', 'C6:6 Bb5:2 G5:4 E5:4', 'A5:4 C6:4 F6:6 E6:2', 'D6:6 C6:2 Bb5:8',
    'Bb5:4 D6:4 G6:6 F6:2', 'E6:6 D6:2 C#6:4 A5:4', 'D6:12 r:4', 'r:4 C#6:2 D6:2 E6:8'], eB,
  { 7: { drums: ['k...k...k...k...', '....S...1.1.2.33', 'h.hhh...........'] } }),
  ...sec('Dm|Dm|C|C|Bb|Bb|A|A', [
    'A4:2 D5:2 F5:4 r:8', 'r:8 D6:2 C6:2 A5:4', 'G4:2 C5:2 E5:4 r:8', 'r:8 C6:2 Bb5:2 G5:4',
    'F4:2 Bb4:2 D5:4 r:8', 'r:8 Bb5:2 A5:2 F5:4', 'E5:4 A5:4 C#6:4 E6:4', 'A5:4 C#6:4 E6:8'], eLow,
  { 0: crash(eLow), 1: eHigh, 3: eHigh, 5: eHigh, 6: { ...eB, harm: 0 }, 7: { drums: ['k...k...k.k.k.k.', 's.s.s.s.ssssssss', '1...1...2.2.3.33'], roll: 1 } }),
  ...sec('Dm|Bb|F|C|Dm|Bb|Gm|A', [
    'F6:6 E6:2 D6:4 A5:4', 'D6:3 D6:3 E6:2 F6:8', 'C6:6 D6:2 C6:4 A5:4', 'E6:6 F6:2 E6:4 C6:4',
    'F6:6 E6:2 D6:4 F6:4', 'D6:3 C6:3 Bb5:2 F5:8', 'G5:4 Bb5:4 D6:4 G6:4', 'E6:8 C#6:4 A5:4'], eC,
  { 0: crash(eC), 4: crash(eC), 7: { drums: ['k...k...k...k...', '....S...s.s.ssss', '1...1...2.2.3.33'] } }),
] };

export const SONGS = { menu, match, attack, defense, pressure, elite, boss, victory, defeat, goal, skill, map1, map2, map3, map4, map5, shop };
