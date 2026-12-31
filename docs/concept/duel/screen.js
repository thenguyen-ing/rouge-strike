// DEMO, "generals" version: the match. Asks rules.js what happens next, shows it, and passes your answers (or those of ai.js) back.
import { W, H } from '../../../src/ui/renderer.js';
import { C, COAL, WHITE, UI, LINE, OPP, accent, slab } from '../../../src/ui/theme.js';
import { panel, button, display, page, popup, veil, sideTone } from '../../../src/ui/chrome.js';
import { posTag } from '../../../src/ui/cards.js';
import { football } from '../../../src/ui/common.js';
import { enter, pop, reduced, pointer } from '../../../src/ui/motion.js';
import { audio } from '../../../src/audio.js';
import { fx } from '../../../src/ui/fx.js';
import { newMatch, play, guards, nextMen, fxOf, N, AREA } from './rules.js';
import { decide } from './ai.js';
import { SKILLS, SUITS, TYPES, OWN, cardName, extra } from './cards.js';
import { Stage, BOX } from './stage.js';
import { drawCard, cardBack, turning, heart, mug } from './art.js';
import { drawRules } from './help.js';

const inside = (e, b, m = 0) => e.x >= b.x - m && e.x < b.x + b.w + m && e.y >= b.y - m && e.y < b.y + b.h + m, clamp01 = (v) => Math.max(0, Math.min(1, v));
const HAND = { x: 6, y: 209, w: 44, h: 58, room: 376 }, BTN = [0, 1, 2].map((i) => ({ x: 392, y: 203 + i * 22, w: 82, h: 20 }));
const TOPS = [{ id: 'rules', label: 'Rules', x: 392, y: 2, w: 42, h: 14 }, { id: 'speed', x: 438, y: 2, w: 36, h: 14 }];
const PHASES = [['start', 'Start'], ['judge', 'Judgement'], ['draw', 'Draw'], ['play', 'Play'], ['end', 'Pass on']];
const ORDER = ['shoot', 'dribble', 'onetwo', 'coach', 'fast', 'restrict', 'block', 'tackle', 'intercept'];
const TIME = { kickoff: 0.9, attack: 0.75, turn: 0.3, phase: 0.09, draw: 0.45, bonus: 0.8, use: 0.75, answer: 0.95, judge: 1.45, duel: 1.8, skill: 0.6, forward: 0.65, beaten: 0.65, pass: 0.6, goal: 2.3, lost: 1.05, penalty: 1.1, kick: 1, discard: 0.7, over: 0.4 };
const GOAL = { x: 150, y: 62, w: 180, h: 70 };

export const table = {
  start(home, away, seed = Math.floor(performance.now() * 997) % 1e9) {
    this.M = newMatch(seed, home, away); this.G = play(this.M); this.stage = new Stage(); this.speed ??= 1;
    Object.assign(this, { t: 0, ev: null, ask: null, wait: 0, et: 0, cards: [], phase: null, say: '', sub: '', sel: null, many: [], focus: 0, info: null, born: new Map(), hp: this.M.teams.map((T) => T.hp), hurt: [-9, -9], win: null, glow: new Map() });
    this.M.car = this.M.teams[this.M.side].men.find((m) => m.pos === 'MF'); this.M.z = 2; this.stage.setUp(this.M, 0, true);
    audio.setMusic(away.max > 3 || away.hp > 4 ? 'boss' : away.hp > 3 ? 'elite' : 'match');
    this.take(this.G.next());
  },
  // ---- the match, step by step ----
  take(step) {
    if (step.done) return;
    const v = step.value;
    this.ask = this.ev = this.later = null; this.et = 0;
    if (v.ev) { this.ev = v; this.wait = TIME[v.ev] ?? 0.4; this.happen(v); } else {
      this.ask = v; this.sel = null; this.many = []; this.at = this.t; this.focus = 0;
      this.wait = v.side === 1 ? { play: 0.55, answer: 0.6, next: 0.25 }[v.ask] ?? 0.45 : Infinity;
      if (v.side === 0) this.prompt(v);
    }
  },
  reply(a) { audio.play('ok'); this.take(this.G.next(a)); },
  update(g, dt) {
    this.t += dt;
    if (this.pop) return;
    const d = dt * this.speed * (this.rush && this.ev ? 6 : 1);
    this.stage.update(d); this.et += d;
    if (this.later && this.et > (this.ev?.ev === 'judge' ? 0.62 : 0.4)) { this.later(); this.later = null; }
    if (this.et < this.wait) return;
    if (this.ev?.ev === 'over') { if (this.win === null) { this.win = this.ev.winner; this.t0 = this.t; audio.play(this.win === 0 ? 'win' : 'lose'); audio.setMusic(this.win === 0 ? 'victory' : 'defeat', { then: 'menu' }); } return; }
    if (this.ask) this.take(this.G.next(decide(this.M, this.ask))); else { if (this.ev.ev !== 'phase') this.rush = false; this.take(this.G.next()); }
  },
  put(card, side, more = {}) { this.cards.push({ card, side, at: this.t, ...more }); if (this.cards.length > 7) this.cards.shift(); },
  mark(m) { this.glow.set(m, this.t); },
  // what is seen and heard of an event
  happen(e) {
    const { M, stage: S } = this, n = (m) => m.short, us = e.side === 0, who = us ? 'You' : 'They', tell = (a, b = '') => { this.say = a; this.sub = b; };
    if (e.ev === 'kickoff') { audio.play('whistle'); tell(us ? 'You kick off' : 'They kick off'); }
    if (e.ev === 'attack') { this.cards = []; S.setUp(M, 0.65); tell(us ? 'Your attack' : 'Their attack', `${n(e.car)} has the ball, ${AREA[e.z]}`); audio.play('node'); }
    if (e.ev === 'turn') { this.cards = []; S.setUp(M, 0.3); tell(`${n(e.car)} has the ball`, `Turn ${e.turn} of ${N.turns}`); }
    if (e.ev === 'phase') this.phase = e.phase;
    if (e.ev === 'draw') { e.cards.forEach((c, i) => this.born.set(c.id, this.t + i * 0.09)); audio.play('move'); if (e.why !== 'guard') tell(`${who} draw ${e.cards.length === 1 ? 'a card' : `${e.cards.length} cards`}`); }
    if (e.ev === 'skill') { this.mark(e.who); tell(`${n(e.who)}: ${SKILLS[e.who.skill].name}`, SKILLS[e.who.skill].text); audio.play('shine'); }
    if (e.ev === 'bonus') { this.mark(e.who); tell(`${n(e.who)}: ${OWN[e.card.sig].name}`, `His own card: ${OWN[e.card.sig].text}`); audio.play('shine'); }
    if (e.ev === 'use') {
      this.cards = this.cards.filter((q) => q.keep); this.put(e.use.card, e.side, { as: e.use.as === e.use.card.type ? null : e.use.as });
      tell(`${n(e.who)}: ${e.use.as === e.use.card.type && !e.use.card.sig ? cardName(e.use.card) : TYPES[e.use.as].name}`, e.use.card.rare ? extra(e.use.card) : e.use.as === 'shoot' && M.coach ? 'With Coach: 1 HP more' : e.use.as === 'coach' ? 'The next Shoot is worth 2 HP' : ''); audio.play({ shoot: 'heart', dribble: 'dribble', onetwo: 'pass', coach: 'coach' }[e.use.as] ?? 'ok');
      if (e.use.as === 'shoot') S.pose(e.who, 'wind');
      if (e.use.as === 'coach') this.cards.at(-1).keep = true;
      if (e.use.as === 'onetwo') { const p = nearest(S, M, e.who); if (p) { S.fly(p, 0, 0.35); S.at(0.36, () => S.pose(p, 'kick')); } }
    }
    if (e.ev === 'answer') {
      this.put(e.use.card, e.side, { as: e.use.as === e.use.card.type ? null : e.use.as });
      if (e.stops) for (const q of this.cards) if (q.side !== e.side && !q.keep && !q.judge) q.dead = true;
      tell(`${n(e.who)}: ${TYPES[e.use.as].name}`, e.steal ? 'He read the pass and has the ball' : e.stops ? 'Cancelled' : e.need ? 'It takes one more' : '');
      if (e.use.as === 'block') { S.pose(e.who, 'jump'); audio.play('block'); } else { S.pose(e.who, 'slide'); audio.play(e.use.as === 'tackle' ? 'tackle' : 'intercept'); S.at(0.6, () => S.pose(e.who, 'stand')); }
      S.sparks(e.who);
    }
    if (e.ev === 'judge') { this.mark(e.who); this.put(e.card, e.side, { judge: true, ok: e.ok }); tell(`Judgement: ${n(e.who)}`, ''); audio.play('clash'); this.later = () => { const s = SUITS[e.card.suit].name.toLowerCase(); this.sub = { engine: e.ok ? `${s}: one more card` : `${s}: nothing`, foul: e.ok ? `${s}: foul` : `${s}: clean tackle`, wall: e.ok ? `${s}: counts as a Block` : `${s}: no help`, reflex: e.ok ? `${s}: he holds it` : `${s}: beaten` }[e.reason]; audio.play(e.ok ? 'coin' : 'cancel'); if (e.reason === 'foul' && e.ok) audio.play('tweet'); }; }
    if (e.ev === 'duel') { this.cards = this.cards.filter((q) => !q.judge); this.put(e.theirs, 1 - e.side, { duel: true, dead: !e.won }); this.put(e.mine, e.side, { duel: true, dead: e.won }); tell(`Duel: ${e.theirs.n} against ${e.mine.n}`, `${n(e.won ? e.by : M.car)} wins it`); audio.play('tackle'); S.pose(e.by, 'slide'); S.at(0.5, () => { S.pose(e.won ? M.car : e.by, 'down'); }); }
    if (e.ev === 'forward') { S.setUp(M, 0.6); tell({ freekick: 'Free kick', dribble: `${n(M.car)} is past them`, onetwo: 'The 1-2 works' }[e.why], `Ball: ${AREA[e.z]}`); }
    if (e.ev === 'beaten') { S.pose(e.who, 'hit'); S.at(0.25, () => S.pose(e.who, 'down')); tell(`${n(e.who)} is beaten`, guards(M).length ? `${n(guards(M)[0])} is still there` : 'Only the keeper is left'); if (e.as === 'onetwo') S.fly(M.car, 0, 0.3); audio.play('dribble'); S.at(0.3, () => S.setUp(M, 0.3)); }
    if (e.ev === 'pass') { S.fly(e.to, 0, 0.5, 6); audio.play('pass'); tell(`${n(e.to)} takes over`, `Ball: ${AREA[e.z]}`); }
    if (e.ev === 'discard') { e.cards.forEach((c) => this.put(c, e.side, { gone: true })); tell(e.why ? `${who} lose a card` : `${who} put ${e.cards.length} down`, e.why ? TYPES[e.cards[0].type].name : `Nobody keeps more than ${N.hand}`); audio.play('cancel'); }
    if (e.ev === 'lost') {
      const by = e.by; tell({ time: us ? 'No shot: the ball is theirs' : 'No shot: your ball', steal: `${by && n(by)} steals the ball`, tackle: `${by && n(by)} wins the ball`, cut: `${by && n(by)} cuts it out`, duel: `${by && n(by)} has the ball`, block: 'Blocked', save: `${by && n(by)} holds it` }[e.why], e.why === 'time' ? `${N.turns} turns are over` : '');
      if (e.why === 'block' || e.why === 'save') { S.pose(M.car, 'kick'); S.hot = true; audio.play('shoot'); if (e.why === 'save') { S.at(0.15, () => S.pose(by, 'dive')); } S.fly(by, 0.05, 0.32, 0); S.at(0.36, () => { audio.play(e.why === 'save' ? 'save' : 'block'); S.hot = false; }); } else if (by) S.fly(by, 0, 0.35);
    }
    if (e.ev === 'penalty') { tell('Penalty', `${n(e.who)} against ${n(e.keeper)}`); audio.play('whistle'); }
    if (e.ev === 'kick') { this.kick = e; tell(e.saved ? 'Saved' : 'The keeper goes the wrong way'); audio.play('shoot'); this.later = () => audio.play(e.saved ? 'save' : 'smash'); }
    if (e.ev === 'goal') {
      const side = e.side, D0 = 1 - side; S.pose(e.who, 'kick'); S.hot = true; audio.play('shoot'); S.pose(M.teams[D0].men[0], 'dive');
      S.fly({ x: S.goal.x, y: 13, h: 5 }, 0.05, 0.4, 3, () => { S.hot = false; this.hp[D0] = e.hp; this.hurt[D0] = this.t; S.cheer(side); audio.play(side === 0 ? 'goal' : 'concede'); audio.play('crowd'); if (side === 0) audio.goalMusic(); });
      tell(us ? 'Goal' : 'Goal against you', `${e.dmg} HP`);
    }
  },

  // ---- your answers ----
  prompt(q) {
    const say = (a, b = '') => { this.say = a; this.sub = b; };
    if (q.ask === 'play') say(q.uses.length ? 'Play a card or pass the ball on' : 'Nothing to play', this.M.z === 3 ? (guards(this.M).length ? `In the way: ${guards(this.M).map((m) => m.short).join(', ')}` : 'Nobody in the way') : `Ball: ${AREA[this.M.z]}. Shoot only near goal.`);
    if (q.ask === 'answer') say(`${this.M.car.short}: ${TYPES[q.against.as].name}${q.dmg > 1 ? ' for 2 HP' : ''}`, q.need > 1 ? `It takes ${q.need} Blocks` : 'Answer it or let it go');
    if (q.ask === 'steal') say(`${this.M.car.short} passes to ${q.to.short}`, 'He played no card: an Intercept steals the ball');
    if (q.ask === 'duel') say('Duel: show a card', 'The higher number wins. Level: the ball stays where it is.');
    if (q.ask === 'discard') say(`Put ${q.n} ${q.n === 1 ? 'card' : 'cards'} down`, `Nobody keeps more than ${N.hand}`);
    if (q.ask === 'next') say('Who gets the ball?', !this.M.used && guards(this.M).length ? 'You played no card: they may steal this pass' : 'The ball goes to where he stands');
    if (q.ask === 'take') say(`${q.who.short}: Conductor`, 'Take one, the others stay on top');
    if (q.ask === 'pick') say('Restrict', 'Pick one of their cards');
    if (q.ask === 'corner') say(q.role === 'shoot' ? 'Penalty: where to?' : 'Penalty: which side?', q.out !== null ? 'Mind Reader has ruled one out' : '');
    audio.play('move');
  },
  get mine() { return this.ask?.side === 0 ? this.ask : null; },
  hand() { return this.M.teams[0].hand.slice().sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || b.n - a.n); },
  boxes(L) { const step = Math.min(HAND.w + 3, (HAND.room - HAND.w) / Math.max(1, L.length - 1)); return L.map((c, i) => ({ x: HAND.x + i * step, y: HAND.y, w: HAND.w, h: HAND.h })); },
  // may this card be used for the question at hand?
  can(c) { const q = this.mine; if (!q) return false; if (q.uses) return q.uses.some((u) => u.card === c); if (q.ask === 'steal') return q.cards.includes(c); return q.ask === 'duel' || q.ask === 'discard'; },
  buttons() { // at most three: what can be done with the chosen card, then the way out
    const q = this.mine; if (!q) return [];
    const L = [], add = (label, act, o = {}) => L.push({ label, act, ...o }), c = this.sel;
    if (q.ask === 'play') {
      for (const u of q.uses.filter((k) => k.card === c)) add(u.as === c.type ? `Play ${TYPES[u.as].name}` : `As ${TYPES[u.as].name}`, () => this.reply(u), { primary: true });
      const more = this.M.turn < N.turns && nextMen(this.M).length; add(more ? 'Pass it on' : 'End the attack', () => this.reply(null));
    } else if (q.ask === 'answer') {
      const u = q.uses.find((k) => k.card === c), d = q.uses.find((k) => k.skill);
      if (u) add(u.as === c.type ? `Play ${TYPES[u.as].name}` : `As ${TYPES[u.as].name}`, () => this.reply(u), { primary: true });
      if (d) add(`${d.who.short}: duel`, () => this.reply(d), { primary: !u });
      add('Let it go', () => this.reply(null));
    } else if (q.ask === 'steal') { if (c) add('Steal it', () => this.reply(c), { primary: true }); add('Let it go', () => this.reply(null)); } else if (q.ask === 'duel') add(c ? `Show the ${c.n}` : 'Choose a card', () => c && this.reply(c), { primary: !!c, off: !c }); else if (q.ask === 'discard') { const ok = this.many.length === q.n; add(`Put down ${this.many.length} of ${q.n}`, () => ok && this.reply(this.many), { primary: ok, off: !ok }); } else if (q.ask === 'next') for (const m of q.men) add(`${m.pos} ${m.short}`, () => this.reply(m), { primary: true });
    return L.map((b, i) => ({ ...b, box: BTN[i + 3 - L.length] }));
  },
  tapCard(c) {
    const q = this.mine; this.info = null;
    if (!q || !this.can(c)) { audio.play('error'); this.sub = q ? 'Not now' : this.sub; return; }
    if (q.ask === 'discard') { const i = this.many.indexOf(c); if (i >= 0) this.many.splice(i, 1); else if (this.many.length < q.n) this.many.push(c); audio.play('move'); return; }
    if (this.sel === c) { const b = this.buttons().filter((k) => k.primary); if (b.length === 1) { b[0].act(); return; } }
    this.sel = c; audio.play('move'); { const own = c.sig && this.M.teams[0].men.find((m) => m.skill === c.sig); if (own || c.rare) this.say = cardName(c); else if (q.ask === 'play') this.say = TYPES[c.type].name; this.sub = own || c.rare ? extra(c, own?.short) : TYPES[c.type].text; }
  },
  // his own card, and he is the one who would play it
  star(c) { const q = this.mine; if (!q || !c.sig || !this.can(c)) return false; return !!fxOf(c, q.ask === 'play' ? [this.M.car] : q.ask === 'answer' || q.ask === 'steal' ? [...guards(this.M), this.M.teams[0].men[0]] : []).by; },
  popCards() { // cards laid out in the middle: the top three, or the backs of theirs
    const q = this.mine; if (!q || (q.ask !== 'take' && q.ask !== 'pick')) return null;
    const n = q.ask === 'take' ? q.cards.length : q.n, w = q.ask === 'take' ? 58 : 34, h = w * 1.32, step = Math.min(w + 8, 300 / n);
    return Array.from({ length: n }, (_, i) => ({ x: 240 - ((n - 1) * step) / 2 - w / 2 + i * step, y: 98 - h / 2, w, h }));
  },
  corners() { const q = this.mine; return q?.ask === 'corner' ? [0, 1, 2].map((i) => ({ x: GOAL.x + (i * GOAL.w) / 3, y: GOAL.y, w: GOAL.w / 3, h: GOAL.h })) : null; },
  choose(i) { const q = this.mine; if (q.ask === 'corner') { if (i !== q.out) this.reply(i); else audio.play('error'); } else this.reply(q.ask === 'take' ? q.cards[i] : i); },

  event(g, ev) {
    const tap = ev.type === 'click', key = ev.type === 'key' && !ev.repeat ? ev.action : null;
    if (this.pop) { if (tap || key === 'ok' || key === 'cancel') { this.pop.page++; if (this.pop.page >= (this.pages ?? 2) || key === 'cancel') this.pop = null; audio.play('move'); } return; }
    if (tap) for (const b of TOPS) if (inside(ev, b, 2)) { if (b.id === 'speed') this.speed = this.speed === 1 ? 2 : 1; else this.pop = { page: 0, t: this.t }; audio.play('ok'); return; }
    if (this.win !== null) { if (key === 'ok' || (tap && inside(ev, { x: 176, y: 214, w: 128, h: 24 }, 6))) { fx.fade(0.3); this.leave(); } return; }
    if (tap) { const m = this.seats().find((q) => inside(ev, q)); if (m) { if (this.mine?.ask === 'next' && this.mine.men.includes(m.man)) this.reply(m.man); else { this.info = this.info === m.man ? null : m.man; audio.play('move'); } return; } }
    if (!this.mine) { if (tap || key === 'ok') this.rush = true; return; }
    const P = this.popCards() ?? this.corners(), L = this.hand(), B = this.boxes(L), K = this.buttons();
    if (tap) {
      if (P) { const i = P.findLastIndex((b) => inside(ev, b)); if (i >= 0) this.choose(i); return; }
      const k = K.find((b) => inside(ev, b.box, 1)); if (k) { k.act(); return; }
      const i = B.findLastIndex((b) => inside(ev, { ...b, y: b.y - 6, h: b.h + 10 })); if (i >= 0) { this.tapCard(L[i]); return; }
      if (this.mine.ask === 'next') { const m = this.stage.hit(ev.x, ev.y, this.mine.men); if (m) this.reply(m); }
      return;
    }
    // keys: along the cards (or what is laid out), then down the buttons
    const n = P ? P.length : L.length + K.length;
    if (key === 'left' || key === 'up') { this.focus = (this.focus + n - 1) % n; audio.play('move'); } else if (key === 'right' || key === 'down') { this.focus = (this.focus + 1) % n; audio.play('move'); } else if (key === 'ok') { if (P) this.choose(this.focus); else if (this.focus < L.length) this.tapCard(L[this.focus]); else K[Math.min(K.length - 1, this.focus - L.length)]?.act(); } else if (key === 'cancel') { this.sel = null; this.info = null; }
  },

  // ---- drawing ----
  seats() { return this.M.teams.flatMap((T, s) => T.men.map((man, i) => ({ man, x: s === 0 ? 3 : 417, y: 20 + i * 26, w: 60, h: 25 }))); },
  draw(g, r) {
    r.rect(0, 0, W, H, UI.page);
    const q = this.mine, M = this.M, rings = [];
    if (this.win === null && M.car) { rings.push([M.car, '#ffffff', true]); for (const m of guards(M)) rings.push([m, '#ff6a5a', false]); }
    if (q?.ask === 'next') for (const m of q.men) rings.push([m, '#8dffb4', true]);
    this.stage.draw(r, { rings });
    r.outline(BOX.x, BOX.y, BOX.w, BOX.h, COAL, 1);
    this.drawTop(r); for (const s of this.seats()) this.drawSeat(r, s);
    this.drawTable(r); this.drawHand(r);
    if (this.mine) this.drawLaid(r); this.drawKick(r);
    if (this.win !== null) this.drawOver(r);
    if (this.pop) { veil(r, 1); popup(r, 12, 8, 456, 254, enter(this.t - this.pop.t, 0.18), () => drawRules(r, this.pop.page, this.pages ?? 2)); }
  },
  drawTop(r) {
    const { M } = this;
    M.teams.forEach((T, s) => {
      const x = s === 0 ? 3 : 236, w = 150, hit = clamp01(1 - (this.t - this.hurt[s]) / 0.7);
      panel(r, x, 2, w, 15, { tone: WHITE, edge: COAL, cut: 6, shadow: 1.2 }); slab(r, x + 2.6, 2.5, 4, 14, s === 0 ? accent() : OPP, { l: 3, rt: 3 });
      r.text(s === 0 ? 'Your goal' : T.name, x + 11, 5.6, { bold: true, size: 8.4, max: 62 });
      for (let i = 0; i < T.max; i++) heart(r.ctx, x + 82 + i * 10.6 + (i === this.hp[s] ? Math.sin(hit * 30) * 2 * hit : 0), 9, 4.4 * (i >= this.hp[s] && hit > 0 ? 1 + hit * 0.5 : 1), i < this.hp[s] ? UI.main : '#d8d6ce', i < this.hp[s] ? COAL : '#a9a69c');
    });
    panel(r, 157, 2, 75, 15, { tone: M.side === 0 ? sideTone(true) : sideTone(false), edge: null, cut: 6, shadow: 0 });
    r.text(M.side === 0 ? 'Your ball' : 'Their ball', 164, 5.6, { c: WHITE, bold: true, size: 8 });
    for (let i = 0; i < N.turns; i++) { r.circle(206 + i * 8, 9.6, 2.8, WHITE, false); if (i < M.turn) r.circle(206 + i * 8, 9.6, 2.2, WHITE); }
    for (const b of TOPS) button(r, b, b.id === 'speed' ? `x${this.speed}` : b.label, { size: 7.6, on: b.id === 'speed' && this.speed > 1 });
  },
  drawSeat(r, { man: m, x, y, w, h }) {
    const on = this.M.car === m, glow = clamp01(1 - (this.t - (this.glow.get(m) ?? -9)) / 1.1), down = this.M.beaten.has(m), ask = this.mine?.ask === 'next' && this.mine.men.includes(m), sees = this.info === m;
    r.ctx.save(); if (down) r.ctx.globalAlpha = 0.45;
    panel(r, x, y, w, h - 1.5, { tone: glow > 0 ? UI.sun : on ? UI.lit : WHITE, edge: ask || sees ? UI.main : on ? COAL : LINE, cut: 3, shadow: on || ask ? 1.8 : 0.8, line: ask || on || sees ? 1.3 : 0.8, drop: ask ? UI.main : UI.shadow });
    const right = m.side === 1, fx0 = right ? x + w - 21 : x + 2.5, tx = right ? x + 3.5 : x + 22.5;
    mug(r, m, fx0, y + 2.4, 18.5, right);
    r.text(m.short, tx, y + 3.2, { bold: true, size: 7.2, max: 35 }); r.text(SKILLS[m.skill].name, tx, y + 13, { size: 6, c: right ? C.blue : C.red, max: 35, bold: true });
    posTag(r, m.pos, fx0 - 1, y + 15.6, { w: 12.5, h: 6.4, size: 6 });
    if (m.side === 0 && this.M.teams[0].hand.some((c) => c.sig === m.skill)) { const X = right ? x + 3 : x + w - 8; slab(r, X, y + 12.6, 5, 7, UI.sun, { l: 1, rt: 1 }); r.outline(X, y + 12.6, 5, 7, COAL, 0.7); }
    r.ctx.restore();
  },
  drawTable(r) {
    const { ctx } = r, y0 = 150;
    // the phases of the turn
    PHASES.forEach(([id, label], i) => { const on = this.phase === id, w = 66, x = 68 + i * 69.4; slab(r, x + 3, y0 + 1.6, w, 9, on ? (this.M.side === 0 ? UI.main : '#416f9f') : UI.deep, { l: 3, rt: 3 }); r.text(label, x + w / 2 + 1.5, y0 + 2.9, { c: on ? WHITE : C.dim, size: 6.4, bold: on, align: 'center' }); });
    const m = this.info, y = 163;
    if (m) { r.text(`${m.short}: ${SKILLS[m.skill].name}`, 6, y, { bold: true, size: 9.4, max: 220 }); r.wrap(SKILLS[m.skill].text, 62).forEach((t, i) => r.text(t, 6, y + 14 + i * 9, { size: 7.6, c: C.text, max: 228 })); } else { r.text(this.say, 6, y, { bold: true, size: 11, max: 226 }); r.wrap(this.sub, 62).slice(0, 2).forEach((t, i) => r.text(t, 6, y + 15 + i * 9, { size: 7.8, c: C.dim, max: 228 })); }
    // the cards on the table, the latest at the right
    const w = 29, h = 38, L = this.cards;
    L.forEach((q, i) => {
      const x = 240 + i * (w + 4.5), k = pop(this.t - q.at, 0.22), b = { x, y: 161.5 + (1 - k) * (q.side === 0 ? 24 : -24), w, h }, face = () => drawCard(r, q.card, b, { dead: q.dead && this.t - q.at > (q.duel ? 0.9 : 0.35), as: q.as });
      slab(r, x + 2, 199.6, w - 2, 2, q.side === 0 ? accent() : OPP);
      const flip = clamp01((this.t - q.at - (q.duel ? 0.45 : 0.25)) / 0.3);
      if ((q.judge || q.duel) && !reduced()) turning(r, flip, b, () => cardBack(r, b, q.side === 0), face); else face();
      if (q.judge && flip >= 1) { ctx.strokeStyle = q.ok ? UI.green : '#a9a69c'; ctx.lineWidth = 2.2; ctx.strokeRect(b.x - 1.5, b.y - 1.5, w + 3, h + 3); }
    });
  },
  drawHand(r) {
    const { ctx } = r, q = this.mine, L = this.hand(), B = this.boxes(L), K = this.buttons();
    r.rect(0, 202.6, W, 0.8, LINE);
    L.forEach((c, i) => {
      const age = this.t - (this.born.get(c.id) ?? -9), k = pop(age, 0.28), on = this.sel === c || this.many.includes(c), b = B[i];
      if (age < 0) return;
      ctx.save(); if (k < 1) ctx.translate(0, (1 - k) * 40);
      drawCard(r, c, b, { on, lit: !!q && this.focus === i && !on, off: !!q && !this.can(c), star: this.star(c), name: `hand ${c.id}` });
      ctx.restore();
    });
    if (!L.length) r.text('No cards in hand', 12, 232, { c: C.dim, size: 9 });
    K.forEach((b, i) => button(r, b.box, b.label, { primary: b.primary, disabled: b.off, focus: this.focus === L.length + i || (pointer.x >= b.box.x && pointer.y >= b.box.y && pointer.y < b.box.y + b.box.h), size: 8.4, name: `act ${b.label}` }));
    if (!q) { const T = this.M.teams[1]; r.text('They hold', 392, 210, { size: 7.4, c: C.dim }); r.text(`${T.hand.length} cards`, 474, 208.6, { size: 10, bold: true, align: 'right', c: C.blue }); r.text('Tap to hurry', 474, 256, { size: 7, c: C.dim, align: 'right' }); for (let i = 0; i < Math.min(9, T.hand.length); i++) cardBack(r, { x: 392 + i * 8, y: 224, w: 15, h: 20 }, false); }
  },
  drawLaid(r) {
    const q = this.mine, P = this.popCards(), Z = this.corners();
    if (P) {
      panel(r, 84, 44, 312, 104, { tone: WHITE, edge: COAL, cut: 8, shadow: 3, drop: UI.main });
      r.text(q.ask === 'take' ? 'The top of your deck' : 'Their hand', 240, 48, { bold: true, size: 9, align: 'center' });
      P.forEach((b, i) => { const f = this.focus === i; if (q.ask === 'take') drawCard(r, q.cards[i], b, { lit: f, name: `laid ${i}` }); else cardBack(r, { ...b, y: b.y - (f ? 4 : 0) }, false); });
    }
    if (Z) {
      this.drawGoal(r);
      Z.forEach((b, i) => { if (i === q.out) { r.rect(b.x + 3, b.y + 3, b.w - 6, b.h - 4, 'rgba(41,41,41,0.6)'); r.text('Not here', b.x + b.w / 2, b.y + 30, { c: WHITE, bold: true, align: 'center', size: 9 }); return; } const f = this.focus === i; r.ctx.globalAlpha = f ? 0.9 : 0.55; r.circle(b.x + b.w / 2, b.y + b.h / 2, 15, UI.main); r.ctx.globalAlpha = 1; r.circle(b.x + b.w / 2, b.y + b.h / 2, 15, WHITE, false); r.text(['Left', 'Middle', 'Right'][i], b.x + b.w / 2, b.y + b.h / 2 - 5, { c: WHITE, bold: true, size: 9, align: 'center' }); });
    }
  },
  drawGoal(r) {
    panel(r, GOAL.x - 26, GOAL.y - 20, GOAL.w + 52, GOAL.h + 34, { tone: '#2a7d48', edge: COAL, cut: 6, shadow: 3 });
    const { ctx } = r; ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 1; i < 24; i++) { ctx.moveTo(GOAL.x + (i * GOAL.w) / 24, GOAL.y); ctx.lineTo(GOAL.x + (i * GOAL.w) / 24, GOAL.y + GOAL.h); } for (let i = 1; i < 9; i++) { ctx.moveTo(GOAL.x, GOAL.y + (i * GOAL.h) / 9); ctx.lineTo(GOAL.x + GOAL.w, GOAL.y + (i * GOAL.h) / 9); } ctx.stroke();
    ctx.strokeStyle = WHITE; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(GOAL.x, GOAL.y + GOAL.h); ctx.lineTo(GOAL.x, GOAL.y); ctx.lineTo(GOAL.x + GOAL.w, GOAL.y); ctx.lineTo(GOAL.x + GOAL.w, GOAL.y + GOAL.h); ctx.stroke();
  },
  drawKick(r) {
    const e = this.ev; if (e?.ev !== 'kick') return;
    const k = clamp01(this.et / 0.42), mid = (i) => GOAL.x + ((i + 0.5) * GOAL.w) / 3, K = this.M.teams[1 - e.side].men[0], dx = mid(1) + (mid(e.dive) - mid(1)) * k;
    this.drawGoal(r);
    r.ctx.save(); r.ctx.translate(dx, GOAL.y + 40); r.ctx.rotate((e.dive - 1) * 0.5 * k); mug(r, K, -14, -14, 28); r.ctx.restore();
    football(r, mid(1) + (mid(e.at) - mid(1)) * k, GOAL.y + GOAL.h + 8 - (e.saved ? 38 : 48) * k, 7 - 2 * k, k * 8);
    if (k >= 1) display(r, e.saved ? 'Saved' : 'Goal', 240, GOAL.y - 16, 20, { align: 'center', fill: WHITE, drop: COAL });
  },
  drawOver(r) {
    const k = enter(this.t - this.t0, 0.4), won = this.win === 0;
    r.ctx.save(); r.ctx.globalAlpha = k; page(r, won ? UI.main : '#416f9f');
    display(r, won ? 'You win' : 'You lose', 240, 44, 46, { align: 'center', fill: won ? UI.main : '#416f9f' });
    this.M.teams.forEach((T, s) => { const x = s === 0 ? 130 : 270; r.text(s === 0 ? 'Your goal' : T.name, x + 40, 112, { bold: true, size: 10, align: 'center' }); for (let i = 0; i < T.max; i++) heart(r.ctx, x + 40 + (i - (T.max - 1) / 2) * 16, 138, 6.6, i < T.hp ? UI.main : '#d8d6ce'); });
    r.text(`${this.M.count} turns, ${this.M.goals} goals`, 240, 168, { size: 9, c: C.dim, align: 'center' });
    button(r, { x: 176, y: 214, w: 128, h: 24 }, this.overLabel ?? 'Back to the teams', { primary: true, focus: true, size: 10 });
    r.ctx.restore();
  },
};
function nearest(S, M, m) { const q = S.spot(m); return M.teams[m.side].men.filter((p) => p !== m && p.pos !== 'GK').sort((a, b) => Math.hypot(S.spot(a).x - q.x, S.spot(a).y - q.y) - Math.hypot(S.spot(b).x - q.x, S.spot(b).y - q.y))[0]; }

