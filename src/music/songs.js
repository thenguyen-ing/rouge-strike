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

export const SONGS = { menu, match, attack, defense, pressure, boss, victory, defeat, goal, skill };
