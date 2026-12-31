// Card mode: the match. Asks engine/cardmode/rules.js what happens next, shows it, and passes your answers (or those of ai.js) back.
// Here: the course of events and what is heard and said. Input: table_input.js, drawing: table_draw.js, cards on the move: flights.js,
// judgement, duel and cut-in: moments.js.
import { audio } from '../../audio.js';
import { fx } from '../fx.js';
import { newMatch, play, guards, nextMen, limitOf, N, AREA } from '../../engine/cardmode/rules.js';
import { decide } from '../../engine/cardmode/ai.js';
import { encode, catchUp } from '../../engine/cardmode/replay.js';
import { SKILLS, TYPES, OWN, cardName, extra } from '../../data/cardmode.js';
import { Stage } from './stage.js';
import { flights } from './flights.js';
import { moments, outcome } from './moments.js';
import { tableInput } from './table_input.js';
import { tableDraw } from './table_draw.js';

const TIME = { kickoff: 1.1, attack: 0.75, turn: 0.3, phase: 0.09, draw: 0.6, bonus: 1.7, use: 0.8, answer: 0.95, judge: 2.5, duel: 2.4, skill: 1, forward: 0.65, beaten: 0.65, pass: 0.6, goal: 2.3, lost: 1.05, penalty: 1.1, kick: 1, discard: 0.75, stun: 0.75, over: 0.4 };
// Events that stay on the screen until you confirm them (his wish: nobody could read them in time). `wait` in the top bar: which ones.
const STOPS = new Set(['judge', 'duel', 'bonus', 'kick']);
const MORE = new Set([...STOPS, 'skill', 'penalty', 'use', 'answer', 'stun', 'discard', 'lost', 'goal', 'beaten', 'forward']);

export const table = Object.assign({
  speed: 1, wait4: 'key',
  // match = { seed, log }: a match that goes on is played again up to your last answer
  begin(home, away, match) {
    this.M = newMatch(match.seed, home, away); this.G = play(this.M); this.stage = new Stage(); this.log = match.log;
    Object.assign(this, { t: 0, clock: 0, ev: null, ask: null, wait: 0, et: 0, cards: [], air: [], show: null, cut: null, view: null, pop: null, phase: null, say: '', sub: '', sel: null, many: [], focus: 0, top: null, info: null, born: new Map(), boxOf: new Map(), hurt: [-9, -9], win: null, glow: new Map(), rush: false, later: null, kick: null, held: false });
    const back = match.log.length > 0, step = back ? catchUp(this.M, this.G, match.log) : null;
    if (!back) { this.M.car = this.M.teams[this.M.side].men.find((m) => m.pos === 'MF'); this.M.z = 2; }
    this.hp = this.M.teams.map((T) => T.hp); this.used = this.M.teams.map((T) => T.disc.length);
    this.stage.setUp(this.M, 0, true);
    if (!back) { for (const T of this.M.teams) this.deal(T.side, T.hand, 0.3); this.take(this.G.next()); } else if (step.done) this.finish(this.M.winner); else { this.phase = 'play'; this.take(step); }
  },
  // ---- step by step ----
  take(step) {
    if (step.done) return;
    const v = step.value;
    if (this.show && !(v.ask === 'duel') && v.ev !== 'duel') this.endShow();
    this.ask = this.ev = this.later = null; this.et = 0; this.held = false;
    if (v.ev) { this.ev = v; this.wait = TIME[v.ev] ?? 0.4; this.happen(v); return; }
    this.ask = v; this.sel = null; this.many = []; this.focus = 0; this.rush = false;
    if (v.ask === 'duel') this.openDuel(v);
    this.wait = v.side === 1 ? { play: 0.55, answer: 0.6, next: 0.25, duel: 0.8 }[v.ask] ?? 0.45 : Infinity;
    if (v.side === 0) this.prompt(v);
  },
  reply(a) {
    audio.play('ok'); this.log.push(encode(this.M, this.ask, a));
    if (this.ask.ask === 'duel') this.showNumber(0, a);
    this.top = null; this.take(this.G.next(a)); this.onSave?.();
  },
  // does what is on the screen wait for you? What you have just done yourself does not.
  stops() { const e = this.ev; if (!e || this.wait4 === 'off') return false;
    if (e.ev === 'skill') { const k = SKILLS[e.skill]; return !k.duel && !k.peek && (this.wait4 === 'all' || e.who.side === 1 || !!k.hold); } // a duel explains itself, after a look at the deck you choose anyway
    return this.wait4 === 'all' ? MORE.has(e.ev) && !(e.ev === 'use' && e.side === 0) : STOPS.has(e.ev); },
  goOn() { audio.play('ok'); if (this.cut) this.cut.at = this.clock - 1.42; this.held = false; this.rush = false; this.take(this.G.next()); },
  finish(winner) { this.win = winner; this.t0 = this.t; audio.play(winner === 0 ? 'win' : 'lose'); audio.setMusic(winner === 0 ? 'victory' : 'defeat', { then: 'menu' }); if (winner === 0) { fx.confetti(240, 40); fx.confetti(120, 60); fx.confetti(360, 60); } },
  update(g, dt) {
    this.t += dt;
    if (this.pop || this.view) return;
    const d = dt * this.speed * (this.rush && !this.mine ? 5 : 1);
    this.clock += d; this.stage.update(d); this.et += d; this.fly();
    if (this.later && this.et > (this.ev?.ev === 'judge' ? this.wait * 0.52 : this.ev?.ev === 'duel' ? 0.75 : 0.4)) { const f = this.later; this.later = null; f(); }
    if (this.et < this.wait || this.win !== null || this.held) return;
    if (this.stops()) { this.held = true; this.focus = 0; this.top = null; return; }
    if (this.ev?.ev === 'over') { this.finish(this.ev.winner); return; }
    if (this.ask) { const a = decide(this.M, this.ask); if (this.ask.ask === 'duel') this.showNumber(1, a); this.take(this.G.next(a)); } else { if (this.ev.ev !== 'phase') this.rush = false; this.take(this.G.next()); }
  },
  mark(m) { this.glow.set(m, this.clock); },
  tell(a, b = '') { this.say = a; this.sub = b; },

  // what is seen and heard of an event
  happen(e) {
    const { M, stage: S } = this, n = (m) => m.short, us = e.side === 0, who = us ? 'You' : 'They', tell = (a, b) => this.tell(a, b);
    if (e.ev === 'kickoff') { audio.play('whistle'); tell(us ? 'You kick off' : 'They kick off'); }
    if (e.ev === 'attack') { this.clear(); S.setUp(M, 0.65); tell(us ? 'Your attack' : 'Their attack', `${n(e.car)} has the ball, ${AREA[e.z]}`); audio.play('node'); }
    if (e.ev === 'turn') { this.clear(); S.setUp(M, 0.3); tell(`${n(e.car)} has the ball`, `Turn ${e.turn} of ${N.turns}`); }
    if (e.ev === 'phase') this.phase = e.phase;
    if (e.ev === 'draw') { this.deal(e.side, e.cards); audio.play('move'); if (e.why !== 'guard' && e.why !== 'skill') tell(`${who} draw ${e.cards.length === 1 ? 'a card' : `${e.cards.length} cards`}`); }
    if (e.ev === 'skill') { this.mark(e.who); tell(`${n(e.who)}: ${SKILLS[e.skill].name}`, SKILLS[e.skill].text); audio.play('shine'); }
    if (e.ev === 'bonus') { this.mark(e.who); this.cutIn(e.who, e.card); tell(`${n(e.who)}: ${OWN[e.card.sig].name}`, `His own card: ${OWN[e.card.sig].text}`); }
    if (e.ev === 'use') this.playCard(e);
    if (e.ev === 'answer') {
      this.put(e.use.card, e.side, { as: e.use.as === e.use.card.type ? null : e.use.as });
      if (e.stops) for (const q of this.cards) if (q.side !== e.side && !q.keep) q.dead = true;
      tell(`${n(e.who)}: ${TYPES[e.use.as].name}`, e.steal ? 'He read the pass and has the ball' : e.stops ? 'Cancelled' : e.need ? 'It takes one more' : '');
      if (e.use.as === 'block') { S.pose(e.who, 'jump'); audio.play('block'); } else { S.pose(e.who, 'slide'); audio.play(e.use.as === 'tackle' ? 'tackle' : 'intercept'); S.at(0.6, () => S.pose(e.who, 'stand')); }
      S.sparks(e.who);
    }
    if (e.ev === 'judge') {
      this.mark(e.who); this.openJudge(e); tell(`Judgement: ${n(e.who)}`, SKILLS[e.reason]?.text ?? 'A Tackle can be a foul. Red: free kick. Near goal red or yellow: penalty.'); audio.play('move');
      this.later = () => { this.show.open = this.clock; this.sub = outcome(e); audio.play(e.ok ? 'coin' : 'cancel'); if (e.reason === 'foul' && e.ok) audio.play('tweet'); };
    }
    if (e.ev === 'duel') {
      tell('Duel of numbers', 'Both cards are turned over'); audio.play('clash');
      this.later = () => { this.show.open = this.clock; this.show.won = e.won ? 1 - e.side : e.side; tell(`${e.theirs.n} against ${e.mine.n}`, `${n(e.won ? e.by : M.car)} wins the duel`); audio.play(this.show.won === 0 ? 'coin' : 'cancel'); S.pose(e.by, 'slide'); S.at(0.5, () => { S.pose(e.won ? M.car : e.by, 'down'); }); };
    }
    if (e.ev === 'forward') { S.setUp(M, 0.6); tell({ freekick: 'Free kick', dribble: `${n(M.car)} is past them`, onetwo: 'The 1-2 works' }[e.why], `Ball: ${AREA[e.z]}`); }
    if (e.ev === 'beaten') { S.pose(e.who, 'hit'); S.at(0.25, () => S.pose(e.who, 'down')); tell(`${n(e.who)} is beaten`, guards(M).length ? `${n(guards(M)[0])} is still there` : 'Only the keeper is left'); if (e.as === 'onetwo') S.fly(M.car, 0, 0.3); audio.play('dribble'); S.at(0.3, () => S.setUp(M, 0.3)); }
    if (e.ev === 'pass') { S.fly(e.to, 0, 0.5, 6); audio.play('pass'); tell(`${n(e.to)} takes over`, `Ball: ${AREA[e.z]}`); }
    if (e.ev === 'discard') { this.throwAway(e.side, e.cards); tell(e.why ? `${who} lose ${e.cards.length === 1 ? 'a card' : `${e.cards.length} cards`}` : `${who} put ${e.cards.length} down`, e.why ? e.cards.map(cardName).join(', ') : this.keeps(e.side)); audio.play('cancel'); }
    if (e.ev === 'stun') { for (const m of e.men) { this.mark(m); S.pose(m, 'down'); } tell(`${e.men.map(n).join(' and ')} ${e.men.length > 1 ? 'are' : 'is'} stunned`, 'Lost the challenge: no part in the next turn'); audio.play('cancel'); }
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
  // a card of the side with the ball
  playCard(e) {
    const { M, stage: S } = this, { card, as } = e.use;
    this.clear((q) => q.keep); this.put(card, e.side, { as: as === card.type ? null : as, keep: as === 'coach' });
    this.tell(`${e.who.short}: ${as === card.type && !card.sig ? cardName(card) : TYPES[as].name}`, card.rare ? extra(card) : as === 'shoot' && M.coach ? 'With Coach: 1 HP more' : as === 'coach' ? 'The next Shoot is worth 1 HP more' : '');
    audio.play({ shoot: 'heart', dribble: 'dribble', onetwo: 'pass', coach: 'coach' }[as] ?? 'ok');
    if (as === 'shoot') S.pose(e.who, 'wind');
    if (as === 'onetwo') { const q = S.spot(e.who), far = (m) => Math.hypot(S.spot(m).x - q.x, S.spot(m).y - q.y), p = M.teams[e.side].men.filter((m) => m !== e.who && m.pos !== 'GK').sort((a, b) => far(a) - far(b))[0]; if (p) { S.fly(p, 0, 0.35); S.at(0.36, () => S.pose(p, 'kick')); } }
  },

  // ---- what you are asked ----
  prompt(q) {
    const { M } = this, say = (a, b) => this.tell(a, b);
    if (q.ask === 'play') say(q.uses.length ? 'Your turn: play a card or pass the ball on' : 'Nothing to play: pass the ball on', M.z === 3 ? (guards(M).length ? `In the way: ${guards(M).map((m) => m.short).join(', ')}` : 'Nobody in the way') : `Ball: ${AREA[M.z]}. Shoot only near goal.`);
    if (q.ask === 'answer') say(`${M.car.short}: ${TYPES[q.against.as].name}${q.dmg > 1 ? ` for ${q.dmg} HP` : ''}`, q.need > 1 ? `It takes ${q.need} Blocks` : 'Answer it or let it go');
    if (q.ask === 'steal') say(`${M.car.short} passes to ${q.to.short}`, 'He played no card: an Intercept steals the ball');
    if (q.ask === 'duel') say('Show a number', 'Only the number counts: nothing on the card happens, and the card is gone afterwards.');
    if (q.ask === 'discard') say(`Put ${q.n} ${q.n === 1 ? 'card' : 'cards'} down`, this.keeps(0));
    if (q.ask === 'next') say('Who gets the ball?', !M.used && guards(M).length ? 'You played no card: they may steal this pass' : 'The ball goes to where he stands');
    if (q.ask === 'take') say(`${q.who.short}: ${SKILLS[q.skill].name}`, 'Take one, the others stay on top');
    if (q.ask === 'pick') say('Restrict', 'Pick one of their cards');
    if (q.ask === 'corner') say(q.role === 'shoot' ? 'Penalty: where to?' : 'Penalty: which side?', q.out !== null ? 'A skill of the keeper has ruled one out' : '');
    audio.play('move');
  },
  limit(side) { return limitOf(this.M, this.M.teams[side]); },
  keeps(side) { return `${side ? 'They keep' : 'You keep'} ${this.limit(side)} after a turn${side ? '' : `: your goal has ${this.M.teams[0].hp} HP`}`; },
  over() { return Math.max(0, this.M.teams[0].hand.length - this.limit(0)); },
  more() { return this.M.turn < N.turns && nextMen(this.M).length > 0; },
}, flights, moments, tableInput, tableDraw);
// the question that waits for you
Object.defineProperty(table, 'mine', { get() { return this.ask?.side === 0 ? this.ask : null; } });
