// One skeleton, one set of clips, any body. Pure: no drawing here.
// Angles in degrees, everybody faces right: 0 = hangs down, + = forward. Knees fold back, elbows fold forward.
// Arms turn with the chest, legs are measured against the ground. The body is always set on its lowest point,
// so a clip fits long and short legs alike; `air` lifts it.
const RAD = Math.PI / 180;
// k(time, lean, bend, twist, head, near arm, far arm, near leg, far leg, air, x)   leg = [thigh, knee, foot]; foot + = toes down
const G = null; // foot flat on the ground, as far as the ankle allows
const sole = ([a, b, c]) => [a, b, c ?? Math.max(-38, a - b)];
const k = (t, lean, bend, twist, head, aN, aF, lN, lF, air = 0, x = 0) => ({ t, v: [lean, bend, twist, head, ...aN, ...aF, ...sole(lN), ...sole(lF), air, x] });

// Every clip is drawn for the extremes: the pose before and after the hit go further than a body can.
// The game picks moments out of them (figure.js); in the demo hype.js decides when each of them is on screen (long wind-up, instant strike, freeze, follow-through).
const RUN_LEG = [[46, 10, -8], [32, 44, G], [2, 38, G], [-36, 12, 34], [-50, 60, 44], [-20, 120, 36], [32, 126, 16], [70, 88, 6]];
const RUN = RUN_LEG.map((l, i) => {
  const s = Math.cos((i / 8) * Math.PI * 2);
  return k(i / 8, 27 + (i % 4 === 1 ? 5 : 0), 7, -22 * s, -12, [0 - 70 * s, 92 - 22 * s], [4 + 66 * s, 92 + 22 * s], l, RUN_LEG[(i + 4) % 8], [18, 0, 0, 30][i % 4]);
});
const STAND = [[-6, 22], [10, 24], [-7, 8, G], [11, 8, G]], END = (t, x) => k(t, 5, 0, 0, 0, ...STAND, 0, x);
const DASH = (t, x = 0) => k(t, 30, 7, -22, -14, [-70, 70], [70, 114], [46, 10, -8], [-50, 60, 44], 18, x);
const LOAD = (t, x) => k(t, 46, 18, -6, -30, [-104, 26], [-88, 30], [66, 124, G], [54, 118, G], 0, x); // coiled on his heels, arms thrown back
const LAND = (t, x) => k(t, 44, 22, 0, -24, [-30, 50], [40, 50], [74, 122, G], [44, 116, G], 0, x);
const GK = (t, x = 0) => k(t, 32, 12, 0, -20, [40, 66], [66, 56], [58, 88, G], [14, 70, G], 0, x);
export const CLIPS = {
  idle: { name: 'Đứng', dur: 2.4, loop: true, still: true, keys: [0, 0.5, 1].map((t) => { const u = t === 0.5 ? 1 : 0; return k(t, 3 + u, 2 * u, 0, -1 - u, [-8 - 2 * u, 20 + 4 * u], [12 + 2 * u, 22 + 4 * u], [-7, 7, G], [11, 7, G]); }) },
  bust: { name: 'Chân dung', dur: 1, keys: [0, 1].map((t) => k(t, 2, 0, -26, 0, [-10, 22], [14, 24], [-7, 7, G], [11, 7, G])) },
  whistle: { name: 'Thổi còi', dur: 1, keys: [0, 1].map((t) => k(t, -5, -4, -10, 2, [176, 4], [62, 126], [-9, 5, G], [13, 6, G])) },
  run: { name: 'Chạy', dur: 0.6, loop: true, travel: 1150, keys: [...RUN, { ...RUN[0], t: 1 }] },
  jump: { name: 'Nhảy', dur: 1, keys: [DASH(0), LOAD(0.2, 90),
    k(0.32, -4, -10, 10, -14, [168, 10], [150, 16], [-30, 4, 48], [-16, 10, 48], 60, 130), // one straight line from toe to fist
    k(0.5, -10, -22, 16, -16, [196, 14], [118, 30], [-54, 96, 44], [86, 116, 24], 300, 190),
    k(0.66, 10, 4, 6, -6, [120, 50], [100, 50], [-20, 60, 24], [56, 80, 10], 200, 230),
    LAND(0.78, 260), k(0.88, 38, 18, 0, -20, [-20, 50], [36, 50], [68, 112, G], [40, 106, G], 0, 262), END(1, 264)] },
  fall: { name: 'Bị húc văng', dur: 1, mood: 'pain', keys: [DASH(0),
    k(0.1, 40, 40, 0, 24, [96, 20], [110, 10], [70, 20, 0], [84, 14, 0], 60, 30), // folded around the hit
    k(0.2, -46, -20, 10, -30, [150, 20], [128, 30], [96, 40, 0], [70, 70, 20], 210, -190), // flung
    k(0.28, -96, -12, 4, -26, [150, 30], [140, 24], [128, 30, 20], [104, 60, 20], 130, -330),
    k(0.33, -88, 14, 0, -4, [70, 40], [96, 30], [120, 30, 0], [132, 20, 0], 0, -400),
    k(0.38, -76, 12, 0, 0, [90, 50], [120, 30], [116, 40, 0], [128, 40, 0], 56, -470), // bounces once
    k(0.43, -84, 4, 0, -16, [30, 60], [60, 40], [92, 6, 0], [97, 5, 0], 0, -530),
    k(0.56, -82, 2, 0, -16, [24, 100], [32, 98], [90, 4, 0], [94, 3, 0], 0, -570),
    k(0.66, -72, 12, 2, -4, [40, 110], [112, 74], [90, 8, 0], [128, 92, G], 0, -570),
    k(0.76, -30, 22, -6, 14, [-34, 30], [70, 80], [74, 20, 0], [112, 104, G], 0, -566),
    k(0.88, 50, 26, 0, 6, [10, 20], [50, 70], [66, 140, 24], [96, 104, G], 0, -546), END(1, -540)] },
  kick: { name: 'Sút', dur: 1, hit: 0.5, limb: 'toe', mood: 'shout', ball: { at: 'toe', ground: true, in: [0, 0], out: [5200, -1100] }, keys: [DASH(0),
    k(0.16, 20, 0, 14, -8, [20, 60], [-20, 60], [-44, 30, 44], [70, 90, 10], 40, 120),
    k(0.32, -12, -26, -22, 22, [-122, 20], [122, 16], [-76, 112, 48], [52, 34, 0], 150, 260), // hangs in the air, bent like a bow
    k(0.4, -24, -22, -22, 16, [-126, 16], [116, 20], [-72, 118, 48], [36, 14, 0], 0, 350), // the other foot stamps down
    k(0.5, -14, 22, -8, 18, [-96, 20], [70, 40], [38, 2, 46], [2, 30, G], 0, 372),
    k(0.6, -40, 20, -34, 26, [-128, 6], [104, 20], [138, 2, 44], [-14, 4, 36], 60, 430), // the leg goes on over his head
    k(0.76, -24, 14, -20, 14, [-96, 16], [84, 36], [104, 40, 24], [-8, 14, G], 0, 460),
    k(0.88, 36, 16, 0, -14, [-40, 40], [40, 50], [56, 90, G], [2, 78, 10], 0, 486), END(1, 490)] },
  tackle: { name: 'Xoạc bóng', dur: 1, hit: 0.4, limb: 'toe', mood: 'shout', ball: { at: 'toe', ground: true, in: [0, 0], out: [2600, -500] }, keys: [DASH(0),
    k(0.12, 48, 14, 0, -28, [-90, 30], [-70, 40], [60, 112, G], [-20, 90, 30], 0, 160),
    k(0.24, -40, 8, 10, 14, [-110, 14], [96, 20], [84, 20, -10], [70, 120, 40], 40, 420),
    k(0.4, -62, 20, 10, 32, [-112, 26], [124, 14], [89, 0, -18], [78, 160, 52], 0, 760),
    k(0.6, -56, 24, 10, 30, [-104, 34], [112, 24], [87, 3, -14], [77, 160, 52], 0, 1080),
    k(0.74, -46, 24, 6, 24, [-92, 36], [96, 40], [85, 10, -8], [76, 156, 50], 0, 1150),
    k(0.88, 40, 18, 0, -16, [-20, 44], [40, 60], [78, 108, G], [26, 120, 30], 0, 1190), END(1, 1200)] },
  block: { name: 'Chắn sút', dur: 1, hit: 0.46, limb: 'toe', mood: 'shout', ball: { at: 'toe', in: [-5200, 200], out: [900, -1500] }, keys: [GK(0), LOAD(0.2, -20),
    k(0.36, -22, -20, -20, 12, [-128, 10], [118, 14], [88, 4, -20], [-50, 40, 44], 110, 130), // a wall of arms and legs
    k(0.46, -26, -20, -20, 16, [-134, 6], [124, 8], [92, 2, -20], [-56, 34, 46], 100, 180),
    k(0.6, -50, 6, -6, 24, [-96, 20], [120, 20], [104, 16, -10], [-20, 60, 30], 70, 60), // the shot carries him back
    k(0.72, 34, 20, 0, -20, [-70, 24], [60, 40], [70, 96, G], [-24, 80, 24], 0, -40),
    k(0.86, 38, 20, 0, -22, [-60, 30], [54, 46], [70, 100, G], [-20, 84, 22], 0, -80), END(1, -80)] },
  intercept: { name: 'Cắt bóng', dur: 1, hit: 0.42, limb: 'toe', ball: { at: 'toe', ground: true, in: [-3000, 0], out: [300, 0] }, keys: [GK(0),
    k(0.2, 54, 14, 14, -36, [60, 60], [-110, 20], [78, 128, G], [-30, 60, 24], 0, -30),
    k(0.32, 46, 6, -24, -26, [-120, 10], [112, 10], [80, 40, 0], [-62, 6, 48], 26, 330),
    k(0.42, 34, 10, -26, -14, [-124, 14], [104, 16], [84, 4, 6], [-72, 8, 50], 0, 520), // split to the grass
    k(0.62, 30, 12, -24, -10, [-114, 20], [96, 24], [80, 10, 0], [-68, 12, 50], 0, 590),
    k(0.82, 26, 10, 0, -8, [-20, 50], [30, 60], [48, 66, G], [-20, 60, 14], 0, 610), END(1, 612)] },
  header: { name: 'Đánh đầu', dur: 1, hit: 0.5, limb: 'head', mood: 'shout', ball: { at: 'head', in: [-1500, -300], out: [4600, 1500] }, keys: [DASH(0), LOAD(0.18, 100),
    k(0.28, -2, -10, 6, -12, [190, 10], [140, 14], [-30, 4, 48], [-14, 20, 44], 90, 140),
    k(0.42, -34, -40, 14, -22, [214, 30], [126, 24], [-70, 104, 46], [-40, 112, 46], 320, 210), // bent double, backwards
    k(0.5, 26, 30, -10, 8, [-70, 40], [-50, 50], [26, 40, 36], [44, 34, 30], 330, 250),
    k(0.6, 52, 38, -14, 6, [-124, 20], [-104, 24], [60, 26, 30], [76, 20, 26], 280, 290),
    k(0.7, 26, 10, 0, -6, [-40, 50], [10, 60], [20, 40, 10], [40, 46, 10], 130, 320),
    LAND(0.78, 340), k(0.88, 38, 18, 0, -18, [-20, 50], [36, 50], [68, 112, G], [40, 106, G], 0, 344), END(1, 346)] },
  volley: { name: 'Volley', dur: 1, hit: 0.5, limb: 'toe', mood: 'shout', ball: { at: 'toe', in: [-560, -640], out: [5600, 300] }, keys: [DASH(0), LOAD(0.16, 80),
    k(0.34, -34, -24, -20, 10, [-118, 16], [130, 16], [-50, 124, 46], [30, 60, 20], 190, 170), // lies back on the air
    k(0.42, -44, -20, -20, 10, [-122, 16], [126, 18], [-30, 132, 46], [24, 70, 24], 210, 190),
    k(0.5, -62, 16, -14, 24, [-104, 14], [96, 20], [98, 2, 46], [-6, 74, 34], 200, 210),
    k(0.6, -74, 28, -34, 34, [-134, 8], [130, 14], [146, 4, 44], [10, 84, 30], 170, 230),
    k(0.7, -20, 16, -10, 0, [-60, 30], [70, 40], [76, 60, 10], [20, 70, 10], 80, 246),
    LAND(0.78, 256), k(0.88, 38, 18, 0, -18, [-20, 50], [36, 50], [68, 112, G], [40, 106, G], 0, 258), END(1, 260)] },
  cheer: { name: 'Ăn mừng: đấm tay', dur: 1, mood: 'joy', from: 0.2, keys: [DASH(0), LOAD(0.12, 120),
    k(0.2, 0, -10, 16, -14, [186, 6], [-60, 100], [-30, 4, 48], [80, 100, 26], 60, 170),
    k(0.32, -16, -24, 24, -20, [194, 0], [-70, 110], [-52, 100, 46], [92, 122, 30], 340, 250),
    k(0.42, 14, 8, 10, -6, [214, 20], [-50, 90], [-20, 60, 30], [70, 90, 14], 190, 290),
    k(0.5, 58, 26, 4, -24, [36, 6], [-130, 20], [54, 140, 40], [92, 104, G], 0, 320), // fist into the ground
    k(0.62, 54, 26, 4, -20, [38, 8], [-126, 22], [54, 138, 40], [90, 102, G], 0, 322),
    k(0.72, -24, -30, 0, -26, [226, 18], [140, 18], [30, 30, G], [-22, 26, G], 0, 326), // and up into a roar
    k(0.82, -28, -34, 0, -28, [232, 14], [134, 14], [34, 32, G], [-26, 28, G], 0, 326),
    k(0.92, -22, -28, 0, -24, [226, 18], [138, 18], [30, 30, G], [-22, 26, G], 0, 326), END(1, 328)] },
  knees: { name: 'Ăn mừng: trượt gối', dur: 1, mood: 'joy', from: 0.22, keys: [DASH(0),
    k(0.1, 10, -8, 0, -10, [-110, 14], [120, 14], [-10, 90, 46], [30, 110, 40], 150, 200),
    k(0.2, -10, 10, -6, 4, [-90, 24], [96, 20], [38, 124, 54], [26, 114, 54], 0, 420),
    k(0.34, -36, -18, -6, -14, [-140, 4], [146, 4], [36, 126, 54], [24, 116, 54], 0, 900),
    k(0.5, -40, -30, -6, -24, [-160, 4], [160, 4], [36, 126, 54], [24, 116, 54], 0, 1160),
    k(0.74, -38, -32, -4, -26, [-164, 6], [156, 6], [36, 126, 54], [24, 116, 54], 0, 1200),
    k(0.84, 20, 14, 0, -10, [10, 60], [50, 70], [80, 86, G], [2, 94, 34], 0, 1206),
    k(0.93, 26, 10, 0, -10, [10, 50], [30, 60], [62, 78, G], [14, 60, 20], 0, 1222), END(1, 1230)] },
  gk_ready: { name: 'Thế chờ', dur: 0.8, loop: true, gk: true, still: true, keys: [GK(0),
    k(0.5, 24, 8, 0, -14, [56, 70], [82, 56], [44, 64, G], [6, 50, G], 14), GK(1)] },
  gk_catch: { name: 'Bắt bóng bổng', dur: 1, hit: 0.46, limb: 'hands', gk: true, mood: 'shout', ball: { at: 'hands', in: [-3200, -300], hold: true }, keys: [GK(0), LOAD(0.18, 10),
    k(0.3, -4, -8, 10, -10, [150, 10], [140, 14], [-30, 4, 48], [70, 104, 30], 90, 40),
    k(0.46, -12, -20, 12, -18, [172, 4], [158, 8], [-52, 80, 44], [92, 122, 30], 320, 70),
    k(0.58, 26, 26, 4, 10, [70, 96], [60, 98], [40, 100, 20], [70, 110, 10], 190, 84), // curls around it
    k(0.7, 48, 30, 0, 0, [36, 104], [34, 104], [78, 126, G], [50, 118, G], 0, 90),
    k(0.84, 44, 28, 0, -4, [34, 102], [32, 102], [74, 120, G], [46, 112, G], 0, 92),
    k(1, 6, 0, 0, -6, [30, 98], [28, 100], [14, 14, G], [-12, 12, G], 0, 94)] },
  gk_dive: { name: 'Bay người', dur: 1, hit: 0.44, limb: 'hands', gk: true, mood: 'shout', ball: { at: 'hands', in: [-4200, -200], hold: true }, keys: [GK(0),
    k(0.14, 58, 18, 6, -40, [-70, 30], [-50, 40], [80, 132, G], [20, 100, 10], 0, 10),
    k(0.24, 50, -14, 6, -30, [118, 20], [130, 16], [-34, 2, 50], [66, 96, 20], 50, 170),
    k(0.34, 70, -24, 8, -38, [146, 6], [168, 4], [-62, 8, 50], [10, 80, 40], 220, 420),
    k(0.44, 80, -26, 8, -40, [150, 2], [178, 0], [-84, 2, 50], [-40, 60, 48], 250, 640), // every inch of him
    k(0.54, 100, 0, 4, -42, [136, 14], [160, 8], [-70, 30, 44], [-62, 60, 44], 90, 860),
    k(0.6, 92, -10, 2, -34, [124, 36], [154, 20], [-96, 10, 44], [-86, 30, 44], 0, 960),
    k(0.74, 90, -6, 2, -30, [112, 60], [136, 56], [-88, 4, 44], [-76, 26, 44], 0, 1180),
    k(0.86, 54, 18, 0, -20, [60, 74], [58, 76], [70, 116, G], [16, 110, 30], 0, 1200),
    k(1, 6, 0, 0, -6, [30, 98], [28, 100], [14, 14, G], [-12, 12, G], 0, 1220)] },
  gk_punch: { name: 'Đấm bóng', dur: 1, hit: 0.48, limb: 'fist', gk: true, fist: true, mood: 'shout', ball: { at: 'fist', in: [-2000, -400], out: [4600, -1500] }, keys: [GK(0), LOAD(0.18, 20),
    k(0.36, -20, -24, -34, 0, [-60, 128], [112, 14], [-46, 80, 46], [80, 116, 30], 260, 90), // the fist is loaded behind him
    k(0.42, -22, -26, -36, 0, [-70, 132], [116, 12], [-50, 86, 46], [84, 118, 30], 280, 104),
    k(0.48, 22, 16, 36, -4, [128, 0], [-60, 90], [-40, 30, 46], [60, 100, 24], 280, 150),
    k(0.58, 38, 26, 44, -8, [142, 0], [-90, 96], [-60, 20, 48], [66, 90, 20], 230, 200),
    LAND(0.74, 240), k(0.86, 38, 18, 0, -18, [-20, 50], [36, 50], [68, 112, G], [40, 106, G], 0, 244), GK(1, 246)] },
};

// A smooth curve through the keys that never swings past them.
function sample(clip, t) {
  const K = clip.keys, n = K.length; t = clip.loop ? ((t % 1) + 1) % 1 : Math.min(1, Math.max(0, t));
  let i = 0; while (i < n - 2 && t > K[i + 1].t) i++;
  const at = (j) => { if (j >= 0 && j < n) return K[j]; if (!clip.loop) return K[Math.max(0, Math.min(n - 1, j))]; return j < 0 ? { v: K[n - 2].v, t: K[n - 2].t - 1 } : { v: K[1].v, t: K[1].t + 1 }; };
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], h = c.t - b.t, u = (t - b.t) / h;
  return b.v.map((p, j) => {
    const q = c.v[j], s = (q - p) / h, sa = b.t > a.t ? (p - a.v[j]) / (b.t - a.t) : 0, sd = d.t > c.t ? (d.v[j] - q) / (d.t - c.t) : 0;
    const tan = (x, y) => (x * y <= 0 ? 0 : (2 * x * y) / (x + y)), m0 = tan(sa, s) * h, m1 = tan(s, sd) * h, w = u * u, z = w * u;
    return (2 * z - 3 * w + 1) * p + (z - 2 * w + u) * m0 + (3 * w - 2 * z) * q + (z - w) * m1;
  });
}
const go = ([x, y], deg, len) => [x + Math.sin(deg * RAD) * len, y + Math.cos(deg * RAD) * len];

// Bones -> joints. `B` = body: bone lengths, widths and temperament.
export function pose(clip, t, B) {
  const v = sample(clip, t), m = B.move ?? {}, amp = clip.loop ? m.amp ?? 1 : 1;
  const [lean0, bend, twist, head, a0, a1, b0, b1, c0, c1, c2, d0, d1, d2, air, x] = v, lean = lean0 + (clip.loop ? m.lean ?? 0 : 0);
  const yaw = (tw) => Math.cos((50 + tw) * RAD);
  // spine: angle runs from lean - bend at the hips to lean + bend at the neck
  const spine = [[0, 0]], N = 10; let p = [0, 0];
  const dir = (h) => lean + bend * (2 * h - 1);
  for (let i = 0; i < N; i++) { p = go(p, 180 - dir((i + 0.5) / N), B.torso / N); spine.push(p); }
  const on = (px, h) => { // px forward of the spine, h = 0 hips .. 1 shoulders
    const f = Math.min(N - 1, Math.max(0, Math.floor(h * N))), u = h * N - f, a = spine[f], b = spine[f + 1], d = dir(Math.min(1, Math.max(0, h))) * RAD;
    return [a[0] + (b[0] - a[0]) * u + Math.cos(d) * px, a[1] + (b[1] - a[1]) * u + Math.sin(d) * px];
  };
  const chest = lean + bend, sx = B.shoulder * yaw(twist), hx = B.hip * yaw(-twist * 0.5);
  const arm = (s, sh, el) => { const S = on(s, 0.95), out = m.armOut ?? 0, u = sh * amp + (s < 0 ? -out : out * 0.4) * (Math.abs(sh) < 60 ? 1 : 0) - chest, E = go(S, u, B.upper), w = u + el, W = go(E, w, B.fore); return { S, E, W, a: w }; };
  const leg = (h, th, kn, ft) => {
    const H = [h * Math.cos(lean * RAD), h * Math.sin(lean * RAD) * 0.5], K = go(H, th * amp, B.thigh), sh = th * amp - kn, A = go(K, sh, B.shin), f = sh - ft; // f: 0 = sole flat
    const c = Math.cos(f * RAD), s = Math.sin(f * RAD), q = (X, Y) => [A[0] + X * c + Y * s, A[1] - X * s + Y * c];
    return { H, K, A, sh, f, heel: q(-B.foot * 0.3, B.sole), toe: q(B.foot * 0.8, B.sole) };
  };
  const J = { lean, chest, twist, spine, aN: arm(-sx, a0, a1), aF: arm(sx, b0, b1), lN: leg(-hx, c0, c1, c2), lF: leg(hx, d0, d1, d2), neck: on(4, 1.02), sx, hx, head: lean * 0.5 + chest * 0.12 + head };
  const low = Math.max(...[J.lN, J.lF].flatMap((l) => [l.heel[1], l.toe[1], l.K[1] + B.r.knee]), B.r.hip, on(-B.r.back, 0.8)[1] + 6, on(B.chest * 0.85, 0.7)[1] + 6, ...[J.aN, J.aF].flatMap((a) => [a.E[1] + B.r.elbow, a.W[1] + B.r.elbow * 2.2]));
  const oy = -low - air * (B.torso / 180), ox = x * (B.torso / 180);
  const mv = (q) => { q[0] += ox; q[1] += oy; };
  [J.neck, ...J.spine, ...[J.aN, J.aF].flatMap((a) => [a.S, a.E, a.W]), ...[J.lN, J.lF].flatMap((l) => [l.H, l.K, l.A, l.heel, l.toe])].forEach(mv);
  J.on = (px, h) => { const q = on(px, h); return q; }; // the spine points have moved, so this is in place
  const past = (a, d) => go(a.W, a.a, d), hd = J.head * RAD, hs = B.headS, up = [J.neck[0] + Math.sin(hd) * 74 * hs, J.neck[1] - Math.cos(hd) * 74 * hs];
  // where the ball meets him
  J.ball = {
    toe: [J.lN.toe[0] + 24, J.lN.toe[1] - 14], fist: past(J.aN, 50 + 21 * B.hand),
    head: [up[0] + (Math.cos(hd) * 62 + Math.sin(hd) * 34) * hs + 22, up[1] + (Math.sin(hd) * 62 - Math.cos(hd) * 34) * hs],
    hands: [0, 1].map((i) => (past(J.aN, 38 + 20 * B.hand)[i] + past(J.aF, 38 + 20 * B.hand)[i]) / 2 + (i ? 0 : 8)),
  };
  const E = [8 * hs, -68 * hs];
  J.eye = [J.neck[0] + Math.cos(hd) * E[0] - Math.sin(hd) * E[1], J.neck[1] + Math.sin(hd) * E[0] + Math.cos(hd) * E[1]];
  J.x = ox; J.rise = air;
  return J;
}
