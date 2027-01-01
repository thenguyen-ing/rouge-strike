// Card mode: the match. Asks engine/cardmode/rules.js what happens next, shows it, and passes your answers (or those of ai.js) back.
// Here: the course of events and what is heard and said. Input: table_input.js, drawing: table_draw.js, cards on the move: flights.js,
// judgement, duel and cut-in: moments.js, pulling a card onto the table: drag.js, who has done something and the goal: flare.js.
import { audio } from '../../audio.js';
import { fx } from '../fx.js';
import { newMatch, play, guards, nextMen, limitOf, AREA } from '../../engine/cardmode/rules.js';
import { decide } from '../../engine/cardmode/ai.js';
import { encode, catchUp } from '../../engine/cardmode/replay.js';
import { SKILLS, SUITS, TYPES, OWN, cardName, cardTag, isCurse, extra } from '../../data/cardmode.js';
import { BOSS_SKILLS } from '../../data/cardbosses.js';
import { Stage } from './stage.js';
import { flights, PILES, HAND } from './flights.js';
import { moments, outcome, HIT } from './moments.js';
import { tableInput } from './table_input.js';
import { tableDraw } from './table_draw.js';
import { drag } from './drag.js';
import { flare, ACT } from './flare.js';
import { news } from './news.js';
import { trackView } from './track_view.js';

const TIME = { kickoff: 1.1, attack: 0.75, turn: 0.3, phase: 0.09, draw: 0.6, bonus: 2.5, use: 0.8, answer: 0.95, judge: 2.5, duel: 3, skill: 1.1, forward: 0.65, beaten: 0.65, pass: 0.6, goal: 1.9, lost: 1.05, penalty: 1.1, kick: 1, discard: 0.75, stun: 0.75, show: 1.5, ready: 1.5, tired: 1.3, swap: 1.4, rule: 1.5, retry: 1.5, grab: 1.1, shift: 0.7, mute: 1, heal: 1.3, veto: 1.4, curse: 2, over: 0.4 };
// Events that stay on the screen until you confirm them (his wish: nobody could read them in time). `wait` in the top bar: which ones.
const STOPS = new Set(['judge', 'duel', 'bonus', 'kick', 'show', 'retry', 'veto', 'curse']);
const MORE = new Set([...STOPS, 'skill', 'penalty', 'use', 'answer', 'stun', 'discard', 'lost', 'goal', 'beaten', 'forward', 'ready', 'tired', 'swap', 'rule', 'grab', 'shift', 'mute', 'heal']);
// A skill that leads to a question or explains itself by what follows does not stop the match
const GOES_ON = ['duel', 'duelPass', 'fight', 'standoff', 'peek', 'guardPeek', 'stack', 'reveal', 'act', 'swap', 'prove', 'steal', 'push', 'marshal', 'follow', 'mute', 'catch', 'veto', 'keepShot', 'stare'];

export const table = Object.assign({
  speed: 1, wait4: 'key',
  // match = { seed, log }: a match that goes on is played again up to your last answer
  begin(home, away, match) {
    this.M = newMatch(match.seed, home, away); this.G = play(this.M); this.stage = new Stage(); this.log = match.log;
    Object.assign(this, { t: 0, clock: 0, ev: null, ask: null, wait: 0, et: 0, cards: [], air: [], show: null, cut: null, view: null, pop: null, phase: null, say: '', sub: '', sel: null, many: [], focus: 0, top: null, info: null, born: new Map(), boxOf: new Map(), hurt: [-9, -9], win: null, glow: new Map(), rush: false, later: null, kick: null, held: false, keyed: false, grab: null, eat: false, scene: null, sceneAt: null, hex: null, comes: new Map() });
    const back = match.log.length > 0, step = back ? catchUp(this.M, this.G, match.log) : null;
    if (!back) { this.M.car = this.M.teams[this.M.side].men.find((m) => m.pos === 'MF') ?? this.M.teams[this.M.side].men[1]; this.M.z = 2; }
    this.hp = this.M.teams.map((T) => T.hp); this.used = this.M.teams.map((T) => T.disc.length);
    this.stage.setUp(this.M, 0, true); this.soon = null;
    if (!back) { for (const T of this.M.teams) this.deal(T.side, T.hand, 0.3); this.take(this.G.next()); } else if (step.done) this.finish(this.M.winner); else { this.phase = 'play'; this.take(step); }
  },
  // ---- step by step ----
  take(step) {
    if (step.done) return;
    const v = step.value;
    if (this.show && !(v.ask === 'duel') && v.ev !== 'duel' && !v.duel && !(v.ask === 'give' && this.show.kind === 'reveal')) this.endShow();
    this.ask = this.ev = this.later = null; this.et = 0; this.held = false;
    if (v.ev) { this.ev = v; this.wait = TIME[v.ev] ?? 0.4; this.happen(v); return; }
    this.ask = v; this.sel = null; this.grab = null; this.many = []; this.focus = 0; this.rush = false;
    if (v.ask === 'duel') this.openDuel(v);
    this.wait = v.side === 1 ? { play: 0.55, answer: 0.6, next: 0.25, duel: 0.8 }[v.ask] ?? 0.45 : Infinity;
    if (v.side === 0) this.prompt(v);
  },
  reply(a) {
    audio.play('ok'); this.log.push(encode(this.M, this.ask, a));
    if (this.ask.ask === 'duel') { if (a) this.showNumber(0, a); else this.show = null; }
    this.top = null; this.take(this.G.next(a)); this.onSave?.();
  },
  // does what is on the screen wait for you? What you have just done yourself does not.
  stops() { const e = this.ev; if (!e || this.wait4 === 'off') return false;
    if (e.ev === 'show' && (e.then || (e.side === 0 && this.wait4 !== 'all'))) return false; // a question about it follows, or you have chosen it yourself
    if (e.ev === 'skill') { const k = SKILLS[e.skill]; return !GOES_ON.some((q) => k[q] !== undefined) && (this.wait4 === 'all' || e.who.side === 1 || !!k.hold); } // a duel explains itself, after a look at the deck you choose anyway
    if (e.ev === 'rule' && this.wait4 === 'key') return !!(e.card || e.broken || e.copy); // what a boss has done to you once, not what he does every turn
    return this.wait4 === 'all' ? MORE.has(e.ev) && !(e.ev === 'use' && e.side === 0) : STOPS.has(e.ev); },
  goOn() { audio.play('ok'); this.cut = null; this.held = false; this.rush = false; this.take(this.G.next()); },
  finish(winner) { this.win = winner; this.t0 = this.t; audio.play(winner === 0 ? 'win' : 'lose'); audio.setMusic(winner === 0 ? 'victory' : 'defeat', { then: 'menu' }); if (winner === 0) { fx.confetti(240, 40); fx.confetti(120, 60); fx.confetti(360, 60); } },
  update(g, dt) {
    this.t += dt;
    if (this.pop || this.view) return;
    if (this.scene) { this.runScene(dt); return; }
    const d = dt * this.speed * (this.rush && !this.mine ? 5 : 1);
    this.clock += d; this.stage.update(d); this.et += d; this.fly();
    if (this.sceneAt !== null && this.clock > this.sceneAt) { this.sceneAt = null; this.goalScene(this.ev); return; }
    if (this.later && this.et > (this.ev?.ev === 'judge' ? this.wait * 0.52 : this.ev?.ev === 'duel' ? 0.75 : 0.4)) { const f = this.later; this.later = null; f(); }
    if (this.et < this.wait || this.win !== null || this.held) return;
    if (this.stops()) { this.held = true; this.focus = 0; this.top = null; return; }
    if (this.ev?.ev === 'over') { this.finish(this.ev.winner); return; }
    if (this.ask) { const a = decide(this.M, this.ask); if (this.ask.ask === 'duel' && a) this.showNumber(1, a); this.take(this.G.next(a)); } else { if (this.ev.ev !== 'phase') this.rush = false; this.take(this.G.next()); }
  },
  tell(a, b = '') { this.say = a; this.sub = b; },

  // what is seen and heard of an event
  happen(e) {
    const { M, stage: S } = this, n = (m) => m.short, us = e.side === 0, who = us ? 'You' : 'They', tell = (a, b) => this.tell(a, b);
    for (const [m, skill] of e.skills ?? []) this.mark(m, skill);
    if (e.ev !== 'bonus') S.endAct();
    if (e.ev === 'kickoff') { audio.play('whistle'); tell(us ? 'You kick off' : 'They kick off'); }
    if (e.ev === 'attack') { this.clear(); S.setUp(M, 0.65); tell(us ? 'Your attack' : 'Their attack', `${n(e.car)} has the ball, ${AREA[e.z]}`); audio.play('node'); }
    if (e.ev === 'turn') { this.clear(); S.setUp(M, 0.3); tell(`${n(e.car)} has the ball`, `Turn ${e.turn} of ${M.turns}`); }
    if (e.ev === 'phase') this.phase = e.phase;
    if (e.ev === 'draw') { this.deal(e.side, e.cards); audio.play('move'); if (e.why !== 'guard' && e.why !== 'skill') tell(`${who} draw ${e.cards.length === 1 ? 'a card' : `${e.cards.length} cards`}`); }
    if (e.ev === 'skill') { this.mark(e.who, e.skill); tell(`${n(e.who)}: ${SKILLS[e.skill].name}`, e.copy ? `This turn he can also do this: ${SKILLS[e.copy].name}. ${SKILLS[e.copy].text}` : SKILLS[e.skill].text); audio.play('shine'); }
    this.report(e, { who, tell, n, us });
    if (e.ev === 'bonus') { this.mark(e.who, e.card.sig); this.cutIn(e.who, e.card); S.at(0.95, () => { S.act(e.who, ACT[e.card.sig]); audio.play('shine'); }); tell(`${n(e.who)}: ${OWN[e.card.sig].name}`, `His own card: ${OWN[e.card.sig].text}`); }
    if (e.ev === 'use') this.playCard(e);
    if (e.ev === 'answer') {
      this.put(e.use.card, e.side, { as: e.use.as === e.use.card.type ? null : e.use.as });
      if (e.stops) for (const q of this.cards) if (q.side !== e.side && !q.keep) q.dead = true;
      tell(`${n(e.who)}: ${TYPES[e.use.as].name}`, e.steal ? 'He read the pass and has the ball' : e.stops ? 'Cancelled' : e.need ? 'It takes one more' : '');
      if (e.use.as === 'block') { S.pose(e.who, 'jump'); audio.play('block'); } else { S.pose(e.who, 'slide'); audio.play(e.use.as === 'tackle' ? 'tackle' : 'intercept'); S.at(0.6, () => S.pose(e.who, 'stand')); }
      S.sparks(e.who);
    }
    if (e.ev === 'judge') {
      const info = SKILLS[e.reason] ?? BOSS_SKILLS[e.reason]; this.mark(e.who, SKILLS[e.reason] ? e.reason : null, info?.icon ?? (e.reason === 'tired' ? 'short_breath' : null)); this.openJudge(e); tell(`Judgement: ${n(e.who)}`, info?.text ?? (e.reason === 'tired' ? 'He is exhausted: without yellow no cards are drawn this turn.' : null) ?? 'A Tackle can be a foul. Red: free kick. Near goal red or yellow: penalty.'); audio.play('move');
      this.later = () => { this.show.open = this.clock; this.sub = outcome(e); audio.play(e.ok ? 'coin' : 'cancel'); if (e.reason === 'foul' && e.ok) audio.play('tweet'); };
    }
    if (e.ev === 'duel') {
      tell('Duel of numbers', 'Both cards are turned over'); audio.play('move'); if (e.stakes) { this.show.stakes = true; this.hide([e.mine, e.theirs]); }
      this.later = () => { const level = e.theirs.n + e.plus[1] === e.mine.n + e.plus[0]; Object.assign(this.show, { open: this.clock, plus: e.side === 0 ? e.plus : [e.plus[1], e.plus[0]], won: e.won || (level && SKILLS[e.skill].fight) ? 1 - e.side : e.side, level }); S.pose(e.by, 'slide'); S.at(HIT, () => this.crash(e)); };
    }
    if (e.ev === 'forward') { S.setUp(M, 0.6); tell({ freekick: 'Free kick', dribble: `${n(M.car)} is past them`, onetwo: 'The 1-2 works' }[e.why], `Ball: ${AREA[e.z]}`); }
    if (e.ev === 'beaten') { S.pose(e.who, 'hit'); S.at(0.25, () => S.pose(e.who, 'down')); tell(`${n(e.who)} is beaten`, guards(M).length ? `${n(guards(M)[0])} is still there` : 'Only the keeper is left'); if (e.as === 'onetwo') S.fly(M.car, 0, 0.3); audio.play('dribble'); S.at(0.3, () => S.setUp(M, 0.3)); }
    if (e.ev === 'pass') { S.fly(e.to, 0, 0.5, 6); audio.play('pass'); tell(`${n(e.to)} takes over`, `Ball: ${AREA[e.z]}`); }
    if (e.ev === 'discard') { this.throwAway(e.side, e.cards); tell(e.why ? `${who} lose ${e.cards.length === 1 ? 'a card' : `${e.cards.length} cards`}` : `${who} put ${e.cards.length} down`, e.why ? e.cards.map(cardName).join(', ') : this.keeps(e.side)); audio.play('cancel'); }
    if (e.ev === 'show') { this.openReveal(e); tell(us ? `You show ${e.cards.length === 1 ? 'a card' : `${e.cards.length} cards`}` : `${e.skill ? SKILLS[e.skill].name : 'Foreseer'}: ${e.cards.length === 1 ? 'a card' : `${e.cards.length} cards`} of theirs`, e.cards.map(cardTag).join(', ')); audio.play('shine'); }
    if (e.ev === 'ready') { this.mark(e.who, e.skill); tell(...{ clear: ['No card can block the next Shoot', 'Only skills can still stop it.'], power: ['The next Shoot this turn costs 1 HP more', SKILLS[e.skill].text], coach: [`${us ? 'They have' : 'You have'} no Fist`, 'It counts as a Coach: the next Shoot costs 1 HP more.'], block: [`${us ? 'They have' : 'You have'} no other card of this suit`, 'It counts as a Block.'], wall: [`${n(e.who)} counts as a Block`, SKILLS[e.skill].text] }[e.what]); audio.play('coach'); }
    if (e.ev === 'tired') { this.mark(e.who, null, 'short_breath'); tell(`${n(e.who)} is exhausted`, 'When he next has the ball: judgement, and without yellow no cards are drawn.'); audio.play('cancel'); }
    if (e.ev === 'swap') { const A = us ? e.got : e.gave, B = us ? e.gave : e.got; this.send(A, PILES[1].hand, HAND, { d: 0.6 }); this.send(B, this.boxOf.get(B) ?? HAND, PILES[1].hand, { side: 1, d: 0.6, into: 'hand' }); tell(`${who} take ${cardName(e.got)}`, `${us ? 'They' : 'You'} get ${cardName(e.gave)} for it`); audio.play('pass'); }
    if (e.ev === 'stun') { for (const m of e.men) { this.mark(m, null, 'heavy_legs'); S.pose(m, 'down'); } if (!e.men.length) tell(`${e.skills.map(([m]) => n(m)).join(' and ')} stays on his feet`, SKILLS[e.skills[0][1]].text); else tell(`${e.men.map(n).join(' and ')} ${e.men.length > 1 ? 'are' : 'is'} stunned`, 'Lost the challenge: no part in the next turn'); audio.play('cancel'); }
    if (e.ev === 'lost') {
      const by = e.by; tell({ time: us ? 'The ball is theirs' : 'Your ball', steal: `${by && n(by)} steals the ball`, tackle: `${by && n(by)} wins the ball`, cut: `${by && n(by)} cuts it out`, duel: `${by && n(by)} has the ball`, block: 'Blocked', save: `${by && n(by)} holds it` }[e.why], e.why === 'time' ? (M.turn >= M.turns ? `${M.turns} turns are over` : 'Nobody is free for a pass') : '');
      if (e.why === 'block' || e.why === 'save') { S.pose(M.car, 'kick'); S.hot = true; audio.play('shoot'); if (e.why === 'save') { S.at(0.15, () => S.pose(by, 'dive')); } S.fly(by, 0.05, 0.32, 0); S.at(0.36, () => { audio.play(e.why === 'save' ? 'save' : 'block'); S.hot = false; }); } else if (by) S.fly(by, 0, 0.35);
    }
    if (e.ev === 'penalty') { tell('Penalty', `${n(e.who)} against ${n(e.keeper)}`); audio.play('whistle'); }
    if (e.ev === 'kick') { this.kick = e; tell(e.saved ? 'Saved' : 'The keeper goes the wrong way'); audio.play('shoot'); this.later = () => audio.play(e.saved ? 'save' : 'smash'); }
    if (e.ev === 'goal') {
      const side = e.side, D0 = 1 - side; S.pose(e.who, 'kick'); S.hot = true; audio.play('shoot'); S.pose(M.teams[D0].men[0], 'dive');
      S.fly({ x: S.goal.x, y: 13, h: 5 }, 0.05, 0.4, 3, () => { S.hot = false; this.hp[D0] = e.hp; this.hurt[D0] = this.t; S.cheer(side); if (side === 0) this.sceneAt = this.clock + 0.55; else this.concede(e); audio.play(side === 0 ? 'goal' : 'concede'); audio.play('crowd'); if (side === 0) audio.goalMusic(); });
      tell(us ? 'Goal' : 'Goal against you', `${e.dmg} HP`);
    }
  },
  // a card of the side with the ball
  playCard(e) {
    const { M, stage: S } = this, { card, as } = e.use;
    this.clear((q) => q.keep); this.put(card, e.side, { as: as === card.type ? null : as, keep: as === 'coach' });
    this.tell(`${e.who.short}: ${as === card.type && !card.sig ? cardName(card) : TYPES[as].name}`, card.rare ? extra(card) : as === 'shoot' && M.coach ? 'With Coach: 1 HP more' : as === 'coach' ? 'The next Shoot is worth 1 HP more' : '');
    audio.play({ shoot: 'heart', dribble: 'dribble', onetwo: 'pass', coach: 'coach' }[as] ?? 'ok');
    if (as === 'shoot') { const A = card.sig && e.who.skill === card.sig ? ACT[card.sig] : null; S.pose(e.who, 'wind'); S.tail = A?.trail ? [A.trail, A.color] : card.rare ? ['ribbon', '#ffd24a'] : ['fire', '#ffd24a']; }
    if (as === 'onetwo') { const q = S.spot(e.who), far = (m) => Math.hypot(S.spot(m).x - q.x, S.spot(m).y - q.y), p = M.teams[e.side].men.filter((m) => m !== e.who && m.pos !== 'GK').sort((a, b) => far(a) - far(b))[0]; if (p) { S.fly(p, 0, 0.35); S.at(0.36, () => S.pose(p, 'kick')); } }
  },

  // ---- what you are asked ----
  prompt(q) {
    const { M } = this, say = (a, b) => this.tell(a, b);
    if (q.ask === 'play') say(q.uses.length ? 'Your turn: play a card or pass the ball on' : 'Nothing to play: pass the ball on', M.z === 3 ? (guards(M).length ? `In the way: ${guards(M).map((m) => m.short).join(', ')}` : 'Nobody in the way') : `Ball: ${AREA[M.z]}. Shoot only near goal.`);
    if (q.ask === 'play') { const S = [M.clear && 'no card can block it', M.coach && '1 HP more', M.power && `${M.power} HP more this turn`].filter(Boolean), B = [this.limitNote(), ...this.bossNotes()].filter(Boolean); if (S.length) this.sub = `Next Shoot: ${S.join(', ')}`; if (B.length) this.sub = `${B.join('. ')}.${S.length ? ` ${this.sub}` : ''}`; }
    if (q.ask === 'answer') say(`${M.car.short}: ${TYPES[q.against.as].name}${q.dmg > 1 ? ` for ${q.dmg} HP` : ''}`, q.need > 1 ? `It takes ${q.need} Blocks` : 'Answer it or let it go');
    if (q.ask === 'steal') say(`${M.car.short} passes to ${q.to.short}`, 'He played no card: an Intercept steals the ball');
    if (q.ask === 'duel') say('Show a number', this.duelNotes() || 'Only the number counts: nothing on the card happens, and the card is gone afterwards.');
    if (q.ask === 'discard') say(`Put ${q.n} ${q.n === 1 ? 'card' : 'cards'} down`, this.keeps(0));
    if (q.ask === 'next') say('Who gets the ball?', !M.used && guards(M).length ? 'You played no card: they may steal this pass' : 'The ball goes to where he stands');
    if (q.ask === 'take') say(`${q.who.short}: ${SKILLS[q.skill].name}`, q.why === 'stack' ? 'Which one lies on top? It is the next one drawn or turned over.' : 'Take one, the others stay on top');
    if (q.ask === 'target') say(...this.whom(q)); if (q.ask === 'may') say(`${q.who.short}: ${SKILLS[q.skill].name}`, SKILLS[q.skill].text);
    if (q.ask === 'look') say('Foreseer', 'Which of their cards do you want to see?');
    if (q.ask === 'show') say(`Show ${q.n === 1 ? 'a card' : `${q.n} cards`}`, `${q.who.short}: ${SKILLS[q.skill].text}`);
    if (q.ask === 'give' && !this.asksCard(q, say)) { const S = [...new Set((q.seen ?? []).filter((c) => !isCurse(c)).map((c) => SUITS[c.suit].name))].join(' or '); say(...{ cycle: ['Put a card down?', 'You draw 1 card for it, or 2 if it is yellow.'], catch: [`${q.who.short} can still reach it`, `A higher ${SUITS[q.cards[0].suit].name} card, and he holds the Shoot.`], tell: [`Put down a ${S} card?`, 'Then no card can block the next Shoot this turn.'], scout: [`Put down a ${S} card?`, 'Then you draw 2 cards.'], bluff: ['Put a card down', 'They must show a Fist. If they have none, it counts as a Coach.'], swap: [`Take ${q.seen && cardName(q.seen[0])} for one of yours?`, 'The card you drop goes to them.'] }[q.why]); }
    if (q.ask === 'pick') say(...(q.why === 'poach' ? ['Poach', 'Pick one of their cards: it is yours'] : ['Restrict', 'Pick one of their cards']));
    if (q.ask === 'corner') say(q.role === 'shoot' ? 'Penalty: where to?' : 'Penalty: which side?', q.out !== null ? 'A skill of the keeper has ruled one out' : '');
    audio.play('move');
  },
  limit(side) { return limitOf(this.M, this.M.teams[side]); },
  keeps(side) { return `${side ? 'They keep' : 'You keep'} ${this.limit(side)} after this turn${side ? '' : `: your goal has ${this.M.teams[0].hp} HP`}`; },
  over() { return Math.max(0, this.M.teams[0].hand.length - this.limit(0)); },
  more() { return this.M.turn < this.M.turns && nextMen(this.M).length > 0; },
}, flights, moments, tableInput, tableDraw, drag, flare, news, trackView);
// the question that waits for you
Object.defineProperty(table, 'mine', { get() { return this.ask?.side === 0 ? this.ask : null; } });
