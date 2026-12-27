// The songs are well formed, the match picks the right one, and the player changes them on the beat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS } from '../src/music/songs.js';
import { parseBar, chordOf, renderSong } from '../src/music/synth.js';
import { MusicPlayer, FAMILY, nextLine } from '../src/music/player.js';
import { matchMusic, mapTrack } from '../src/ui/match_music.js';

test('every bar is full and every chord is known', () => {
  for (const [id, s] of Object.entries(SONGS)) s.bars.forEach((b, i) => {
    if (b.mel) parseBar(b.mel); // throws when the bar is not 16 steps long
    for (const c of b.chord.split(' ')) assert.ok(chordOf(c).iv, `${id} bar ${i + 1}: ${c}`);
    for (const d of b.drums || []) assert.equal(d.length, 16, `${id} bar ${i + 1}`);
    for (const k of ['bass', 'stab']) if (b[k]) assert.equal(b[k].length, 16, `${id} bar ${i + 1}`);
  });
});

test('the match tracks share one tempo, and loops have no jump at the seam', () => {
  for (const id of [...FAMILY, 'pressure', 'goal', 'skill']) assert.equal(SONGS[id].bpm, SONGS.match.bpm);
  const { L } = renderSong(SONGS.pressure, 22050);
  assert.ok(L.every(Number.isFinite));
  assert.ok(Math.abs(L[0] - L[L.length - 1]) < 0.05);
});

const game = (o = {}) => {
  const men = (x) => [{ x, y: 30 }];
  return { phase: 'play', half: 1, turn: 0, tph: 10, score: { home: 0, away: 0 }, poss: 'home', carrier: 0, f: { p: { home: men(o.x ?? 50), away: men(o.x ?? 50) } }, ...o };
};
const field = { mode: 'field' };

test('the music follows the ball, without flicker at the edge', () => {
  assert.equal(matchMusic(game(), field).track, 'match');
  assert.equal(matchMusic(game({ x: 70 }), field).track, 'attack');
  assert.equal(matchMusic(game({ x: 30, poss: 'away' }), field).track, 'defense');
  assert.equal(matchMusic(game({ x: 30 }), field).track, 'match');
  assert.equal(matchMusic(game({ x: 55 }), field, { track: 'attack', pressure: false }).track, 'attack');
  assert.equal(matchMusic(game({ x: 55 }), field, { track: 'match', pressure: false }).track, 'match');
  assert.equal(matchMusic(game({ x: 70 }), { mode: 'field', special: 'boss' }).track, 'boss');
  assert.equal(matchMusic(game({ x: 70, half: 2, turn: 9 }), { mode: 'field', special: 'elite' }).track, 'elite');
  assert.equal(matchMusic(game({ x: 70 }), { mode: 'field', tutorial: true }).track, 'match');
});

test('every stage has its own song, and no kind of match shares one', () => {
  const maps = [0, 1, 2, 3, 4].map((stageIdx) => mapTrack({ stageIdx }));
  assert.equal(new Set(maps).size, 5);
  for (const id of [...maps, 'shop', 'elite', 'boss', 'match']) assert.ok(SONGS[id]?.loop, id);
  assert.equal(mapTrack(null), 'map1');
  assert.equal(mapTrack({ stageIdx: 5 }), 'map5');
  const tune = (id) => SONGS[id].bars.map((b) => b.mel).join();
  assert.equal(new Set(Object.keys(SONGS).map(tune)).size, Object.keys(SONGS).length);
});

test('the player keeps one map song at a time', () => {
  const { p } = rig();
  delete p.load; // the real one, with a stand-in for the renderer
  p.renderHere = (id) => p.store(id, { L: [], R: [], barLen: 2 });
  p.ctx.createBuffer = () => ({ copyToChannel() {} });
  p.set('map1'); p.set('shop'); p.set('map2');
  assert.deepEqual(Object.keys(p.bufs).sort(), ['map2', 'shop']);
  p.set('map1');
  assert.ok(p.bufs.map1);
});

test('extra drums only at the end of a close match', () => {
  const late = { half: 2, turn: 8 };
  assert.equal(matchMusic(game(late), field).pressure, true);
  assert.equal(matchMusic(game({ ...late, score: { home: 3, away: 0 } }), field).pressure, false);
  assert.equal(matchMusic(game({ ...late, half: 1 }), field).pressure, false);
});

test('the music never tells how an exchange ends', () => {
  const was = { track: 'attack', pressure: false }, m = game({ x: 30, poss: 'away' });
  assert.equal(matchMusic(m, { mode: 'result' }, was), was);
  const over = game({ phase: 'ended', winner: 'home' });
  assert.equal(matchMusic(over, { mode: 'result' }, was), was);
  assert.equal(matchMusic(over, { mode: 'scene', scene: { kind: 'full', t: 0.2 } }, was).track, null);
  assert.equal(matchMusic(over, { mode: 'scene', scene: { kind: 'full', t: 2 } }, was).track, 'victory');
  assert.equal(matchMusic({ ...over, winner: 'away' }, { mode: 'end' }, was).track, 'defeat');
});

function rig() {
  const log = [];
  const param = () => ({ setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} });
  const ctx = {
    state: 'running', currentTime: 0,
    createGain: () => ({ connect() {}, gain: param() }),
    createBufferSource: () => ({ connect() {}, start(t, o) { log.push({ id: this.buffer, t, o }); this.e = log[log.length - 1]; }, stop(t) { this.e.stop = t; } }),
  };
  const p = new MusicPlayer(ctx, {}, { worker: false, timer: false });
  p.load = (id) => { const barLen = 240 / SONGS[id].bpm; p.bufs[id] = { b: id, barLen, len: SONGS[id].bars.length * barLen }; };
  const to = (t) => { while (ctx.currentTime < t) { ctx.currentTime += 0.08; p.tick(); } };
  return { log, p, to };
}
const BAR = 240 / 150;
const onGrid = (t, t0, unit) => Math.abs((t - t0) / unit - Math.round((t - t0) / unit)) < 1e-6;

test('match tracks change on the bar line and the match goes on where it stopped', () => {
  const { log, p, to } = rig();
  p.set('match'); to(5);
  p.set('attack'); to(12);
  p.set('match', { pressure: true }); to(20);
  assert.deepEqual(log.map((e) => e.id), ['match', 'attack', 'match', 'pressure']);
  for (const e of log.slice(1)) assert.ok(onGrid(e.t, log[0].t, BAR), `${e.id} at ${e.t}`);
  assert.ok(Math.abs(log[2].o - (log[1].t - log[0].t)) < 1e-6);
  assert.ok(log[0].stop > log[1].t);
});

test('a goal plays its fanfare once and gives the music back', () => {
  const { log, p, to } = rig();
  p.set('attack', { pressure: true }); to(6);
  p.goal(); to(7); p.set('match', { pressure: true }); to(20);
  assert.deepEqual(log.map((e) => e.id), ['attack', 'pressure', 'goal', 'match', 'pressure']);
  assert.ok(log[2].t - 6 < 0.6);
  assert.ok(Math.abs(log[3].t - log[2].t - 4 * BAR) < 0.05);
  assert.ok(log[1].stop < log[2].t + 1);
});

test('a goal with the last kick: fanfare, silence, jingle', () => {
  const { log, p, to } = rig();
  p.set('attack'); to(6);
  p.goal(); to(7); p.set(null, { ring: true }); to(15); p.set('victory'); to(20);
  assert.deepEqual(log.map((e) => e.id), ['attack', 'goal', 'victory']);
  assert.ok(log[1].stop > log[1].t + 3.9 * BAR);
});

test('a jingle plays once, then its owner chooses; skills do not pile up', () => {
  const { log, p, to } = rig();
  let done = 0;
  p.onDone = () => { done++; p.set('menu'); };
  p.set('match'); to(3); p.skill(); to(4); p.skill(); to(8);
  p.set('victory'); to(30);
  assert.deepEqual(log.map((e) => e.id), ['match', 'skill', 'victory', 'menu']);
  assert.equal(done, 1);
  p.set(null); to(32);
  assert.equal(p.cur, null);
  assert.equal(nextLine(1, 2, 3), 3);
});
