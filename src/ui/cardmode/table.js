// Card mode: the match. Asks engine/cardmode/rules.js what happens next, shows it, and passes your answers (or those of ai.js) back.
// Here: the course of events and what is heard and said. Input: table_input.js, drawing: table_draw.js, cards on the move: flights.js,
// judgement, duel and cut-in: moments.js, pulling a card onto the table: drag.js, who has done something and the goal: flare.js.
import { audio } from '../../audio.js';
import { fx } from '../fx.js';
import { newMatch, play, guards, nextMen, limitOf, out } from '../../engine/cardmode/rules.js';
import { decide } from '../../engine/cardmode/ai.js';
import { encode, catchUp } from '../../engine/cardmode/replay.js';
import { SKILLS, SUITS, TYPES, OWN, cardName, cardTag, isCurse, extra } from '../../data/cardmode.js';
import { BOSS_SKILLS } from '../../data/cardbosses.js';
import { N, toneOf } from './ink.js';
import { Stage } from './stage.js';
import { flights, PILES, HAND } from './flights.js';
import { pages } from './pages.js';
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
    Object.assign(this, { t: 0, clock: 0, ev: null, ask: null, wait: 0, et: 0, cards: [], air: [], show: null, cut: null, view: null, pop: null, phase: null, say: '', sub: '', sel: null, many: [], focus: 0, top: null, info: null, born: new Map(), boxOf: new Map(), hurt: [-9, -9], win: null, glow: new Map(), rush: false, later: null, kick: null, held: false, keyed: false, grab: null, eat: false, scene: null, sceneAt: null, hex: null, comes: new Map(), ents: new Map(), call: null, notes: [], menu: null, hover: null, wants: null, peek: false });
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
    if (v.side !== 0) return;
    this.stage.rest(); this.hover = null;
    if (v.ask === 'next' && v.men.includes(this.wants)) { const m = this.wants; this.wants = null; this.reply(m); return; } // he has pulled the ball to him (drag.js)
    if (v.ask !== 'discard') this.wants = null;
    this.prompt(v);
  },
  reply(a) {
    audio.play('ok'); if (this.ask.ask === 'play' && a) this.learner = false; this.log.push(encode(this.M, this.ask, a));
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
    if (this.pop || this.view || this.menu || this.info || this.peek) return;
    if (this.scene) { this.runScene(dt); return; }
    const d = dt * this.speed * (this.rush && !this.mine ? 5 : 1);
    this.clock += d; this.stage.update(d); this.et += d; this.fly(); this.glide(d);
    if (this.sceneAt !== null && this.clock > this.sceneAt) { this.sceneAt = null; this.goalScene(this.ev); return; }
    if (this.later && this.et > (this.ev?.ev === 'judge' ? this.wait * 0.52 : this.ev?.ev === 'duel' ? 0.75 : 0.4)) { const f = this.later; this.later = null; f(); }
    if (this.et < this.wait || this.win !== null || this.held) return;
    if (this.stops()) { this.held = true; this.focus = 0; this.top = null; return; }
    if (this.ev?.ev === 'over') { this.finish(this.ev.winner); return; }
    if (this.ask) { const a = decide(this.M, this.ask); if (this.ask.ask === 'duel' && a) this.showNumber(1, a); this.take(this.G.next(a)); } else { if (this.ev.ev !== 'phase') this.rush = false; this.take(this.G.next()); }
  },
  // What is said. While you are asked it stays as a line (prompt); else it is one big word for what happens (`call`), written down for the page "Match so far".
  tell(a, b = '', { big = false, c = null } = {}) {
    this.say = a; this.sub = b; if (this.mine) return;
    const e = this.ev, who = e?.side ?? e?.who?.side ?? 0, tone = c ?? (e?.ev === 'skill' || e?.ev === 'rule' ? '#e9c8ff' : who ? '#a8ccff' : '#ffb0a5');
    if (a) this.call = { text: a, sub: b, big, c: tone, at: this.clock };
    if (a && e && !['kickoff', 'attack', 'turn', 'draw', 'phase'].includes(e.ev)) { this.notes.push({ s: who, icon: e.use?.as ?? SKILLS[e.skill]?.icon ?? null, text: a, more: b }); if (this.notes.length > 80) this.notes.shift(); }
  },

  // what is seen and heard of an event
  happen(e) {
    const { M, stage: S } = this, n = (m) => m.short, us = e.side === 0, who = us ? 'You' : 'They', tell = (a, b) => this.tell(a, b);
    for (const [m, skill] of e.skills ?? []) this.mark(m, skill);
    if (e.ev !== 'bonus') S.endAct();
    if (e.ev === 'kickoff') { audio.play('whistle'); tell(us ? 'You kick off' : 'They kick off'); }
    if (e.ev === 'attack') { this.clear(); S.setUp(M, 0.65); tell(us ? 'Your attack' : 'They attack', n(e.car)); audio.play('node'); }
    if (e.ev === 'turn') { this.clear(); S.setUp(M, 0.3); }
    if (e.ev === 'phase') this.phase = e.phase;
    if (e.ev === 'draw') { this.deal(e.side, e.cards); audio.play('move'); }
    if (e.ev === 'skill') { this.mark(e.who, e.skill); S.look(S.spot(e.who).x, S.spot(e.who).d, 1.12); tell(`${n(e.who)}: ${SKILLS[e.skill].name}`, e.copy ? `This turn he can also do this: ${SKILLS[e.copy].name}. ${SKILLS[e.copy].text}` : SKILLS[e.skill].text); audio.play('shine'); }
    this.report(e, { who, tell, n, us });
    if (e.ev === 'bonus') { this.mark(e.who, e.card.sig); this.cutIn(e.who, e.card); S.at(0.95, () => { S.act(e.who, ACT[e.card.sig]); audio.play('shine'); }); tell(`${n(e.who)}: ${OWN[e.card.sig].name}`, `His own card: ${OWN[e.card.sig].text}`); }
    if (e.ev === 'use') this.playCard(e);
    if (e.ev === 'answer') {
      this.put(e.use.card, e.side, { as: e.use.as === e.use.card.type ? null : e.use.as });
      const as = e.use.as, word = e.steal ? 'Stolen' : !e.stops ? `${e.need} more` : { block: 'Blocked', tackle: 'Tackle', intercept: 'Intercepted' }[as];
      S.at(0.42, () => {
        for (const q of this.cards) if (e.stops && q.side !== e.side && !q.keep) q.dead = this.clock;
        tell(word, n(e.who), { big: true }); audio.play(as); S.jolt = 1;
        if (as === 'block') { S.pose(M.car, 'kick'); S.pose(e.who, e.who.pos === 'GK' ? 'dive' : 'jump'); S.hot = true; S.fly({ ...S.spot(e.who), h: 9 }, 0, 0.22, 2, () => { S.hot = false; S.sparks(e.who); }); } else S.dash(e.who, M.car);
      });
    }
    if (e.ev === 'judge') {
      const info = SKILLS[e.reason] ?? BOSS_SKILLS[e.reason]; this.mark(e.who, SKILLS[e.reason] ? e.reason : null, info?.icon ?? ({ tired: 'short_breath', keeper: 'golden_gloves' }[e.reason] ?? null)); this.openJudge(e); tell(`Judgement: ${n(e.who)}`, info?.text ?? { tired: 'He is exhausted: without yellow no cards are drawn this turn.', keeper: 'Same suit as the Shoot: it counts as a Block.' }[e.reason] ?? 'A Tackle can be a foul. Red: free kick. Near goal red or yellow: penalty.'); audio.play('move');
      this.later = () => { this.show.open = this.clock; this.sub = outcome(e); audio.play(e.ok ? 'coin' : 'cancel'); if (e.reason === 'foul' && e.ok) audio.play('tweet'); };
    }
    if (e.ev === 'duel') {
      tell('Duel of numbers', 'Both cards are turned over'); audio.play('move'); if (e.stakes) { this.show.stakes = true; this.hide([e.mine, e.theirs]); }
      this.later = () => { const level = e.theirs.n + e.plus[1] === e.mine.n + e.plus[0]; Object.assign(this.show, { open: this.clock, plus: e.side === 0 ? e.plus : [e.plus[1], e.plus[0]], won: e.won || (level && SKILLS[e.skill].fight) ? 1 - e.side : e.side, level }); S.pose(e.by, 'slide'); S.at(HIT, () => this.crash(e)); };
    }
    if (e.ev === 'forward') { S.setUp(M, 0.6); S.look(S.spot(M.car).x, 0.5, 1.07); tell({ freekick: 'Free kick', dribble: 'Through', onetwo: 'Through' }[e.why], n(M.car)); }
    if (e.ev === 'beaten') { S.pose(e.who, 'hit'); S.at(0.25, () => S.pose(e.who, 'down')); tell('Beaten', n(e.who)); S.burst(e.who, 4, ['#8fe07a', '#ffffff'], 22); if (e.as === 'onetwo') S.fly(M.car, 0, 0.3, 12); audio.play('dribble'); S.at(0.3, () => S.setUp(M, 0.3)); }
    if (e.ev === 'pass') { if (M.passer) S.pose(M.passer, 'kick'); S.fly(e.to, 0, 0.55, 14); audio.play('pass'); tell('Pass', n(e.to)); }
    if (e.ev === 'discard') { this.throwAway(e.side, e.cards); tell(e.why ? `${who} lose ${e.cards.length === 1 ? 'a card' : `${e.cards.length} cards`}` : `${who} put ${e.cards.length} down`, e.why ? e.cards.map(cardName).join(', ') : this.keeps(e.side)); audio.play('cancel'); }
    if (e.ev === 'show') { this.openReveal(e); tell(us ? `You show ${e.cards.length === 1 ? 'a card' : `${e.cards.length} cards`}` : `${e.skill ? SKILLS[e.skill].name : 'Foreseer'}: ${e.cards.length === 1 ? 'a card' : `${e.cards.length} cards`} of theirs`, e.cards.map(cardTag).join(', ')); audio.play('shine'); }
    if (e.ev === 'ready') { this.mark(e.who, e.skill); tell(...{ clear: ['No card can block the next Shoot', 'Only a skill or the keeper can still stop it.'], power: ['The next Shoot this turn costs 1 HP more', SKILLS[e.skill].text], coach: [`${us ? 'They have' : 'You have'} no Fist`, 'It counts as a Coach: the next Shoot costs 1 HP more.'], block: [`${us ? 'They have' : 'You have'} no other card of this suit`, 'It counts as a Block.'], wall: [`${n(e.who)} counts as a Block`, SKILLS[e.skill].text] }[e.what]); audio.play('coach'); }
    if (e.ev === 'tired') { this.mark(e.who, null, 'short_breath'); tell(`${n(e.who)} is exhausted`, 'When he next has the ball: judgement, and without yellow no cards are drawn.'); audio.play('cancel'); }
    if (e.ev === 'swap') { const A = us ? e.got : e.gave, B = us ? e.gave : e.got; this.send(A, PILES[1].hand, HAND, { d: 0.6 }); this.send(B, this.boxOf.get(B) ?? HAND, PILES[1].hand, { side: 1, d: 0.6, into: 'hand' }); tell(`${who} take ${cardName(e.got)}`, `${us ? 'They' : 'You'} get ${cardName(e.gave)} for it`); audio.play('pass'); }
    if (e.ev === 'stun') { for (const m of e.men) { this.mark(m, null, 'heavy_legs'); S.pose(m, 'down'); } if (!e.men.length) tell(`${e.skills.map(([m]) => n(m)).join(' and ')} stays on his feet`, SKILLS[e.skills[0][1]].text); else tell('Stunned', e.men.map(n).join(', ')); audio.play('cancel'); }
    if (e.ev === 'lost') {
      const by = e.by; if (['time', 'duel', 'save'].includes(e.why)) tell({ time: us ? 'The ball is theirs' : 'Your ball', duel: 'Ball won', save: 'Saved' }[e.why], e.why === 'time' ? (M.turn >= M.turns ? `${M.turns} turns are over` : 'Nobody is free for a pass') : by ? n(by) : '', { big: e.why === 'save', c: us ? '#a8ccff' : '#ffb0a5' });
      if (e.why === 'block' || e.why === 'save') { S.pose(M.car, 'kick'); S.hot = true; audio.play('shoot'); if (e.why === 'save') { S.at(0.15, () => S.pose(by, 'dive')); } S.fly(by, 0.05, 0.32, 0); S.at(0.36, () => { audio.play(e.why === 'save' ? 'save' : 'block'); S.hot = false; }); } else if (by) S.fly(by, 0, 0.35);
    }
    if (e.ev === 'penalty') { tell('Penalty', `${n(e.who)} against ${n(e.keeper)}`, { big: true, c: N.danger }); audio.play('whistle'); }
    if (e.ev === 'kick') { this.kick = e; tell(e.saved ? 'Saved' : 'The keeper goes the wrong way'); audio.play('shoot'); this.later = () => audio.play(e.saved ? 'save' : 'smash'); }
    if (e.ev === 'goal') {
      const side = e.side, D0 = 1 - side; S.pose(e.who, 'kick'); S.hot = true; audio.play('shoot'); S.pose(M.teams[D0].men[0], 'dive');
      if (e.how !== 'penalty') S.look(side ? 12 : 88, 0.45, 1.3); S.fly(S.goal, 0.05, 0.4, 5, () => { S.hot = false; S.jolt = 1.6; this.hp[D0] = e.hp; this.hurt[D0] = this.t; S.cheer(side); if (side === 0) this.sceneAt = this.clock + 0.55; else this.concede(e); audio.play(side === 0 ? 'goal' : 'concede'); audio.play('crowd'); if (side === 0) audio.goalMusic(); });
      tell(us ? 'Goal' : 'Goal against you', `${e.dmg} HP`);
    }
  },
  // a card of the side with the ball
  playCard(e) {
    const { M, stage: S } = this, { card, as } = e.use;
    this.clear((q) => q.keep); this.put(card, e.side, { as: as === card.type ? null : as, keep: as === 'coach' });
this.call = null; this.notes.push({ s: e.side, icon: as, text: `${e.who.short}: ${cardName(card)}`, more: as !== card.type ? `as ${TYPES[as].name}` : '' });
    audio.play({ shoot: 'heart', dribble: 'dribble', onetwo: 'pass', coach: 'coach' }[as] ?? 'ok');
    S.at(0.3, () => { S.jolt = 0.6; S.burst(e.who, 6, [toneOf(as)[1], toneOf(as)[0]], 20); });
    if (as === 'shoot') { S.pose(e.who, 'wind'); S.look(S.spot(e.who).x, 0.5, 1.16); this.wait = 1.6; S.at(0.45, () => { this.cut = { kind: 'shoot', who: e.who, card, at: this.clock, d: 1.1 }; }); }
  },

  // ---- what you are asked ----
// quiet: only the words again
  prompt(q, quiet = false) {
    const { M } = this, say = (a, b = '') => this.tell(a, b);
    if (q.ask === 'play') {
      const S = [M.clear && 'no card can block it', M.power && `${M.power} HP more`].filter(Boolean), B = [this.limitNote(), ...this.bossNotes()].filter(Boolean);
      say(!q.uses.length ? 'Nothing to play' : this.learner ? 'Drag a card onto the pitch' : '', [...B, S.length && `Next Shoot: ${S.join(', ')}`].filter(Boolean).join('. '));
    }
    if (q.ask === 'answer') say(`${M.car.short}: ${TYPES[q.against.as].name}${q.dmg > 1 ? ` for ${q.dmg} HP` : ''}`, q.need > 1 ? `It takes ${q.need} Blocks` : '');
    if (q.ask === 'steal') say('Steal this pass?', `${M.car.short} passes to ${q.to.short}`);
    if (q.ask === 'duel') say('', this.duelNotes());
    if (q.ask === 'discard') say(`Put ${q.n} ${q.n === 1 ? 'card' : 'cards'} down`, this.keeps(0));
    if (q.ask === 'next') say('Pass to', !M.used && guards(M).length ? 'You played no card: it may be stolen' : '');
    if (q.ask === 'take') say(`${q.who.short}: ${SKILLS[q.skill].name}`, q.why === 'stack' ? 'Which one lies on top? It is the next one drawn or turned over.' : 'Take one, the others stay on top');
    if (q.ask === 'target') say(...this.whom(q)); if (q.ask === 'may') say(`${q.who.short}: ${SKILLS[q.skill].name}`, SKILLS[q.skill].text);
    if (q.ask === 'look') say('Foreseer', 'Which of their cards do you want to see?');
    if (q.ask === 'show') say(`Show ${q.n === 1 ? 'a card' : `${q.n} cards`}`, `${q.who.short}: ${SKILLS[q.skill].text}`);
    if (q.ask === 'give' && !this.asksCard(q, say)) { const S = [...new Set((q.seen ?? []).filter((c) => !isCurse(c)).map((c) => SUITS[c.suit].name))].join(' or '); say(...{ cycle: ['Put a card down?', 'You draw 1 card for it, or 2 if it is yellow.'], catch: [`${q.who.short} can still reach it`, `A higher ${SUITS[q.cards[0]?.suit]?.name} card, and he holds the Shoot.`], tell: [`Put down a ${S} card?`, 'Then no card can block the next Shoot this turn.'], scout: [`Put down a ${S} card?`, 'Then you draw 2 cards.'], bluff: ['Put a card down', 'They must show a Fist. If they have none, it counts as a Coach.'], swap: [`Take ${q.seen && cardName(q.seen[0])} for one of yours?`, 'The card you drop goes to them.'] }[q.why]); }
    if (q.ask === 'pick') say(...(q.why === 'poach' ? ['Poach', 'Pick one of their cards: it is yours'] : ['Restrict', 'Pick one of their cards']));
    if (q.ask === 'corner') say(q.role === 'shoot' ? 'Penalty: where to?' : 'Penalty: which side?', q.out !== null ? 'A skill of the keeper has ruled one out' : '');
    if (!quiet) audio.play('move');
  },
  limit(side) { return limitOf(this.M, this.M.teams[side]); },
  keeps(side) { return `${side ? 'They keep' : 'You keep'} ${this.limit(side)} after this turn${side ? '' : `: your Ace has ${this.M.teams[0].hp} HP`}`; },
  over() { return Math.max(0, this.M.teams[0].hand.length - this.limit(0)); },
  more() { return this.M.turn < this.M.turns && nextMen(this.M).length > 0; },
  // The corners belong to the Aces, whoever has the ball: yours, and of theirs the one who matters now
  hero() { return this.M.teams[0].captain; },
  foe() { const { M } = this, L = M.side === 1 ? [M.car] : guards(M); return L.find((m) => m?.skill) ?? M.teams[1].captain; },
  // has he a part in this turn, and can this skill of his do something right now?
  busy(m) { const { M } = this; return !out(M, m) && (M.car === m || (M.side !== m.side && guards(M).includes(m))); },
  live(m, id) { const k = SKILLS[id].when; return !m.off && !out(this.M, m) && (k === 'team' || (this.busy(m) && (k === 'ball') === (this.M.car === m))); },
  // would the man this card is named after play it now?
  acts(c) { if (!c.sig) return false; const { M } = this; return (M.side === 0 ? [M.car] : [...guards(M), M.teams[0].men[0]]).some((m) => m?.skill === c.sig); },
}, flights, moments, pages, tableInput, tableDraw, drag, flare, news, trackView);
// the question that waits for you
Object.defineProperty(table, 'mine', { get() { return this.ask?.side === 0 ? this.ask : null; } });
