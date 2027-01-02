// Arena demo: the course of a match. The rules and the other side are the game's own (engine/cardmode); here is only what is seen, heard and asked.
// Input: input.js. Drawing: draw.js (table, hand, HUD) and sheets.js (judgement, duel, penalty, cut-ins, pages).
import { audio } from '../../../src/audio.js';
import { newMatch, play, guards, nextMen, sureOf, fxOf, limitOf } from '../../../src/engine/cardmode/rules.js';
import { decide } from '../../../src/engine/cardmode/ai.js';
import { packOf } from '../../../src/engine/cardmode/cards.js';
import { SKILLS, TYPES, COUNTER, RARES, cardName } from '../../../src/data/cardmode.js';
import { general } from '../../../src/ui/cardmode/people.js';
import { outcome } from '../../../src/ui/cardmode/moments.js';
import { Scene, areaX } from './scene.js';
import { N, toneOf, clamp, view } from './look.js';
import { input } from './input.js';
import { draw } from './draw.js';
import { sheets } from './sheets.js';

// Two teams of the card mode, a small match: goals with 3 HP. `gold` = places in the deck that are gold cards.
const YOU = { name: 'Rogue Strikers', hp: 3, formation: '1-2-1', skills: ['reflex', 'duel', 'engine', 'lob', 'cannon'], learned: [[], [], ['recycler'], [], []], gold: [1, 10, 19, 26, 33] };
const THEM = { name: 'Velvet City', hp: 3, cap: 3, formation: '1-2-1', skills: ['softhands', 'timing', 'metronome', 'control', 'finisher'], learned: [[], [], [], [], []], gold: [9, 18, 34] };
function side(T, s) {
  const men = T.skills.map((k, i) => ({ ...general(k, s), skills: [k, ...T.learned[i]] }));
  const deck = T.skills.flatMap((k, i) => packOf(k).map((c) => ({ ...c, ...(c.sig ? { man: men[i] } : {}) }))); // `man` = after whom it is named
  return { ...T, men, deck: deck.map((c, i) => (T.gold.includes(i) && !c.sig ? { ...c, rare: Object.keys(RARES).find((q) => RARES[q].type === c.type) } : c)) };
}
const TIME = { kickoff: 1.1, attack: 0.7, turn: 0.3, phase: 0.05, draw: 0.55, bonus: 1.5, use: 0.9, answer: 1.05, judge: 2.1, duel: 2.2, skill: 1.05, forward: 0.75, beaten: 0.7, pass: 0.65, goal: 3.2, lost: 1, penalty: 1, kick: 1.5, discard: 0.7, stun: 0.75, show: 1.3, ready: 1.2, tired: 1, grab: 1, shift: 0.7, over: 0.3 };
const STOPS = new Set(['judge', 'duel', 'show']); // stays until you go on (user's wish in the card mode)
const WORD = { block: 'Blocked', tackle: 'Tackle', intercept: 'Intercepted' };
const HOME = '#ffb0a5', AWAY = '#a8ccff';

export class Game {
  // home = your side as rules.js wants it (shop.js); onEnd(won), onQuit = the way back
  constructor(seed = Math.floor(Math.random() * 1e9), { home = null, onEnd = null, onQuit = null } = {}) { Object.assign(this, { home, onEnd, onQuit }); this.speed = 1; this.mute = false; this.intro = 0; this.hint = true; this.begin(seed); }
  begin(seed) {
    this.M = newMatch(seed, this.home ?? side(YOU, 0), side(THEM, 1)); this.G = play(this.M);
    Object.assign(this, { t: 0, clock: 0, ev: null, ask: null, wait: 0, et: 0, held: false, rush: false, win: null, hp: this.M.teams.map((T) => T.hp), hurt: [-9, -9], ents: new Map(), table: [], gone: [], call: null, cine: null, modal: null, log: [], hover: null, sel: null, many: [], grab: null, page: null, wants: null, spark: null, coached: false, focus: -1 });
    const M = this.M; this.scene = new Scene(); M.car = M.teams[M.side].men[2]; M.z = 2; this.scene.set(M, 0, true); M.teams[0].hand.forEach((c, i) => this.deal(c, 0.5 + i * 0.12));
  }
  start() { audio.unlock(); audio.setMusic('boss'); this.intro = null; this.take(this.G.next()); }
  get mine() { return this.ask?.side === 0 && !this.cine ? this.ask : null; }

  // ---- step by step ----
  take(step) {
    if (step.done) return;
    const v = step.value, K = this.modal?.kind; this.ask = this.ev = null; this.et = 0; this.held = false; this.many = [];
    const stays = { duel: v.ask === 'duel' || v.ev === 'duel', penalty: v.ask === 'corner' || v.ev === 'kick' || v.ev === 'skill', show: v.ask === 'give' }[K]; if (!stays) this.modal = null;
    if (v.ev) { this.ev = v; this.wait = TIME[v.ev] ?? 0.5; this.happen(v); return; }
    this.ask = v; this.sel = null; this.rush = false; this.focus = -1;
    if (v.ask === 'duel' && this.modal?.kind !== 'duel') this.modal = { kind: 'duel', at: this.clock, cards: [null, null] };
    if (v.ask === 'corner') this.modal = { kind: 'penalty', at: this.clock, role: v.side ? null : v.role, side: this.M.side };
    this.wait = v.side ? { play: 0.7, answer: 0.75, duel: 0.7, next: 0.35 }[v.ask] ?? 0.5 : Infinity;
    if (v.side) return;
    this.scene.rest(); // the whole pitch, while you think
    if (v.ask === 'next' && v.men.includes(this.wants)) { this.reply(this.wants); return; } // he pulled the ball to him
    if (v.ask !== 'discard') this.wants = null;
    audio.play('move');
  }
  reply(a) {
    if (this.ask.ask === 'duel' && a) this.modal.cards[0] = a;
    if (this.ask.ask === 'play' && a) this.hint = false;
    audio.play('ok'); this.sel = this.grab = this.hover = null; this.take(this.G.next(a));
  }
  goOn() { this.held = false; audio.play('ok'); this.take(this.G.next()); }
  update(dt) {
    this.t += dt; if (this.intro !== null) { this.intro += dt; this.scene.t += dt; return; }
    if (this.page) return;
    const d = dt * this.speed * (this.rush && !this.mine ? 4 : 1);
    this.clock += d; this.et += d; this.scene.update(d); this.move(d);
    if (this.cine && this.clock > this.cine.at + this.cine.d) this.cine = null;
    if (this.call && this.clock > this.call.at + this.call.d) this.call = null;
    if (this.win !== null || this.held || this.et < this.wait) return;
    const e = this.ev;
    if (e && STOPS.has(e.ev) && !(e.ev === 'show' && (e.then || e.side === 0))) { this.held = true; return; }
    if (e?.ev === 'over') { this.win = e.winner; this.t0 = this.t; audio.play(this.win ? 'lose' : 'win'); audio.setMusic(this.win ? 'defeat' : 'victory'); return; }
    if (this.ask) { const a = decide(this.M, this.ask); if (this.ask.ask === 'duel' && a) this.modal.cards[1] = a; this.take(this.G.next(a)); return; }
    if (e.ev !== 'phase') this.rush = false;
    this.take(this.G.next());
  }

  // ---- what can be read off ----
  say(text, c = N.text, sub = '', { d = 1.15, big = 0 } = {}) { this.call = { text, c, sub, at: this.clock, d, big }; }
  note(s, icon, text) { this.log.push({ s, icon, text }); if (this.log.length > 60) this.log.shift(); }
  deal(c, wait = 0) { this.ents.set(c, { x: view.l + 85, y: 216, w: 22, rot: -0.4, turn: 0, born: this.clock + wait }); }
  // the cards of your hand that answer the question
  able() {
    const q = this.mine; if (!q) return [];
    if (q.uses) return [...new Set(q.uses.filter((u) => u.card).map((u) => u.card))];
    if (['steal', 'give', 'show'].includes(q.ask)) return q.cards;
    return ['duel', 'discard'].includes(q.ask) ? this.M.teams[0].hand.filter((c) => c.suit !== 'black') : [];
  }
  waysOf(c) { return this.mine?.uses?.filter((u) => u.card === c) ?? []; }
  // HP a Shoot with this card costs them, as far as everybody can see
  cost(c) { const M = this.M; return 1 + (M.coach ? 1 : 0) + M.power + (fxOf(c, [M.car]).dmg ?? 0); }
  // what the card in your fingers would do: the way of the ball, and who could stop it with what. Only what is open to see, never their hand.
  preview(u) {
    const M = this.M, foes = guards(M), marks = new Map(), sure = sureOf(M, u), tone = toneOf(u.as)[1];
    if (!COUNTER[u.as]) return { marks, path: null };
    for (const m of foes) marks.set(m, { type: COUNTER[u.as], off: u.as === 'shoot' ? M.clear : sure });
    if (u.as === 'shoot') return { marks, hurt: this.cost(u.card), path: { to: { x: 101, d: 0.43, h: 14 }, up: 7, c: tone } };
    const a = this.scene.where(), g = foes[0] && this.scene.men.get(foes[0]), up = u.as === 'onetwo' ? 22 : 0;
    if (M.z < 3) return { marks, path: { to: { x: areaX(M.z + 1) - 6, d: clamp(a.d, 0.25, 0.75) }, up, c: tone } };
    return { marks, path: g ? { to: { x: g.x + 9, d: clamp(g.d + 0.12, 0.2, 0.85) }, up, c: tone } : null };
  }
  // would the man this card is named after play it now?
  acts(c) { if (!c.sig) return false; const M = this.M; return (M.side === 0 ? [M.car] : [...guards(M), M.teams[0].men[0]]).some((m) => m?.skill === c.sig); }
  hero() { const M = this.M; return M.side === 0 ? M.car : guards(M)[0] ?? M.teams[0].men[0]; }
  foe() { const M = this.M; return M.side === 1 ? M.car : guards(M)[0] ?? M.teams[1].men[0]; }
  put(card, s, as) {
    const e = s === 0 && this.ents.get(card) ? this.ents.get(card) : { x: 430, y: 44, w: 14, rot: 0.3, turn: 0 }; e.born = 0;
    this.ents.set(card, e); this.table.push({ card, side: s, as: as === card.type ? null : as, at: this.clock });
  }
  sweep() { for (const q of this.table) this.gone.push({ ...q, at: this.clock }); this.table = []; }
  toss(cards, s) { cards.forEach((c, i) => { if (!this.ents.has(c)) this.ents.set(c, { x: 430 + i * 6, y: 44, w: 14, rot: 0, turn: 0, born: 0 }); this.gone.push({ card: c, side: s, at: this.clock + i * 0.1, show: 1, i: i - (cards.length - 1) / 2 }); }); }

  // ---- an event is seen and heard ----
  happen(e) {
    const { M, scene: S } = this, us = e.side === 0, col = us ? HOME : AWAY, n = (m) => m.short, spot = (m) => S.men.get(m);
    if (!['answer', 'skill', 'judge', 'ready', 'bonus', 'draw', 'discard', 'duel', 'show'].includes(e.ev)) this.sweep();
    switch (e.ev) {
      case 'kickoff': audio.play('whistle'); this.say('Kick-off', N.text, us ? 'You start' : 'They start'); break;
      case 'attack': S.rest(); S.set(M, 0.6); this.say(us ? 'Your attack' : 'They attack', col); audio.play('node'); break;
      case 'turn': S.rest(); S.set(M, 0.35); break;
      case 'draw': if (us) e.cards.forEach((c, i) => this.deal(c, i * 0.14)); audio.play('move'); this.wait = us ? 0.55 : 0.35; break;
      case 'skill': {
        const q = spot(e.who); S.look(q.x, q.d, 1.12); S.burst(q.x, q.d, 20, ['#e2b6ff', '#ffffff'], 16, 46);
        this.say(SKILLS[e.skill].name, '#e9c8ff', n(e.who), { d: 1.3 }); this.spark = { m: e.who, skill: e.skill, at: this.clock };
        this.note(e.who.side, SKILLS[e.skill].icon, `${n(e.who)}: ${SKILLS[e.skill].name}`); audio.play('shine'); break;
      }
      case 'bonus': this.cine = { kind: 'own', m: e.who, card: e.card, at: this.clock, d: 1.45 }; audio.play('coach'); break;
      case 'use': this.played(e); break;
      case 'answer': this.answered(e); break;
      case 'judge': {
        const result = outcome(e); this.modal = { kind: 'judge', e, at: this.clock, result }; this.note(e.side, 'mind', `Judgement: ${result}`);
        audio.play('move'); S.at(1, () => audio.play(e.ok === (e.reason !== 'foul') ? 'coin' : 'cancel')); break;
      }
      case 'duel': {
        const turn = (L) => (us ? L : [L[1], L[0]]), cards = turn([e.mine, e.theirs]), plus = turn(e.plus), level = cards[0].n + plus[0] === cards[1].n + plus[1];
        this.ents.delete(cards[0]); this.modal = { kind: 'duel', at: this.modal?.at ?? this.clock, cards, open: this.clock, plus, won: e.won ? 1 - e.side : e.side, level };
        this.note(this.modal.won, 'shoulder_charge', `Duel: ${cards[0].n + plus[0]} against ${cards[1].n + plus[1]}`); S.at(0.95, () => { audio.play('clash'); S.jolt = 1; }); break;
      }
      case 'forward': S.set(M, 0.7); this.say(e.why === 'freekick' ? 'Free kick' : 'Through', col); S.look(areaX(M.car.at), 0.5, 1.07); audio.play(e.why === 'onetwo' ? 'pass' : 'dribble'); break;
      case 'beaten': {
        const q = spot(e.who), c = spot(M.car), x = clamp(q.x + (us ? 4 : -4), 6, 94);
        S.pose(e.who, 'hit'); S.at(0.25, () => S.pose(e.who, 'down')); S.burst(q.x, q.d, 4, '#8fe07a', 22);
        if (e.as === 'onetwo') S.pass({ x, d: q.d }, 0.3, 14, { end: () => { S.ball.by = M.car; } });
        S.run(M.car, { x, d: clamp(c.d + 0.14, 0.2, 0.85) }, 0.5); this.say('Beaten', col, n(e.who)); audio.play('dribble'); break;
      }
      case 'pass': S.pose(M.passer, 'kick'); S.pass(e.to, 0.55, 14); S.look(spot(e.to).x, 0.5, 1.05); this.say('Pass', col, n(e.to)); this.note(e.side, 'through_pass', `Pass to ${n(e.to)}`); audio.play('pass'); break;
      case 'stun': for (const m of e.men) { S.pose(m, 'down'); S.burst(spot(m).x, spot(m).d, 16, N.gold, 10, 34); } this.wait = e.men.length ? 0.6 : 0.2; break;
      case 'discard': this.toss(e.cards, e.side); this.note(e.side, 'heavy_legs', `${us ? 'You' : 'They'} ${!e.why || e.why === 'pay' ? 'put down' : 'lose'} ${e.cards.map(cardName).join(', ')}`); audio.play('cancel'); break;
      case 'show': this.modal = { kind: 'show', cards: e.cards, side: e.side, at: this.clock }; audio.play('shine'); break;
      case 'ready': this.say({ clear: 'No Block works', power: '+1 HP', coach: '+1 HP', block: 'Counts as a Block', wall: 'Counts as a Block' }[e.what], N.gold, n(e.who)); audio.play('coach'); break;
      case 'tired': this.say('Exhausted', '#7fe8cf', n(e.who)); audio.play('cancel'); break;
      case 'shift': S.set(M, 0.5); break;
      case 'grab': if (us) this.deal(e.card); else this.ents.delete(e.card); this.say(us ? 'Card taken' : 'They take a card', col); audio.play('coin'); break;
      case 'penalty': this.say('Penalty', N.danger, '', { big: 1 }); audio.play('whistle'); break;
      case 'kick': this.modal = { kind: 'penalty', at: this.clock, kick: e, side: e.side }; audio.play('shoot'); S.at(0.45, () => audio.play(e.saved ? 'save' : 'smash')); this.note(e.side, 'golden_gloves', e.saved ? 'Penalty saved' : 'Penalty scored'); break;
      case 'goal': this.goal(e); break;
      case 'lost': this.lost(e); break;
      default: break;
    }
  }
  played(e) {
    const { scene: S } = this, { card, as } = e.use, T = toneOf(as);
    this.put(card, e.side, as); this.note(e.side, as, `${e.who.short}: ${cardName(card)}`);
    S.at(0.3, () => { S.jolt = 0.6; audio.play({ shoot: 'heart', dribble: 'dribble', onetwo: 'pass', coach: 'coach', fast: 'shine' }[as] ?? 'ok'); const q = S.men.get(e.who); S.burst(q.x, q.d, 6, [T[1], T[0]], 20); });
    if (as !== 'shoot') return;
    S.pose(e.who, 'wind'); S.look(S.men.get(e.who).x, 0.5, 1.16); this.wait = 1.55;
    S.at(0.45, () => { this.cine = { kind: 'shoot', m: e.who, card, at: this.clock, d: 1.1 }; audio.play('shoot'); });
  }
  answered(e) {
    const { scene: S, M } = this, as = e.use.as, q = S.men.get(e.who), c = S.men.get(M.car), us = e.side === 0;
    this.put(e.use.card, e.side, as); this.note(e.side, as, `${e.who.short}: ${cardName(e.use.card)}`);
    S.at(0.42, () => {
      const k = this.table.find((v) => v.side !== e.side); if (e.stops && k) k.dead = this.clock;
      S.jolt = 1; audio.play(as); this.say(e.stops === false ? `${e.need} more` : WORD[as], us ? HOME : AWAY, e.who.short, { big: 1 });
      if (as === 'block') { S.pose(M.car, 'kick'); S.pose(e.who, e.who.pos === 'GK' ? 'dive' : 'jump'); S.pass({ x: q.x, d: q.d, h: 9 }, 0.22, 2, { hot: '#ff8a2a', end: () => S.burst(q.x, q.d, 12, ['#ffffff', '#8fd8ff'], 26, 90) }); return; }
      const a = { x: q.x, d: q.d }; S.pose(e.who, 'slide'); S.job(0.25, (v) => { q.x = a.x + (c.x - a.x) * 0.62 * v; q.d = a.d + (c.d - a.d) * 0.62 * v; }, () => S.burst(q.x, q.d, 4, ['#8fe07a', '#ffffff'], 24, 80));
    });
  }
  lost(e) {
    const { scene: S, M } = this, us = e.side === 0, c = us ? AWAY : HOME, by = e.by;
    if (!by) { this.say(us ? 'Ball over' : 'Your ball', us ? N.dim : HOME); return; }
    if (e.why !== 'save') { S.pass(by, 0.35, 5); if (e.why === 'steal') this.say('Stolen', c, by.short, { big: 1 }); if (e.why === 'duel') this.say('Ball won', c, by.short); return; }
    const q = S.men.get(by); S.pose(M.car, 'kick'); S.pose(by, 'dive'); this.say('Saved', c, by.short, { big: 1 }); audio.play('save');
    S.pass({ x: q.x, d: q.d, h: 10 }, 0.3, 3, { hot: '#ff8a2a', end: () => { S.burst(q.x, q.d, 12, ['#ffffff', N.gold], 24, 80); S.ball.by = by; } });
  }
  goal(e) {
    const { scene: S } = this, D = 1 - e.side, X = e.side === 0 ? 103.5 : -3.5;
    this.note(e.side, 'shoot', `Goal: ${e.who.short}, ${e.dmg} HP`);
    const hit = () => {
      this.hp[D] = e.hp; this.hurt[D] = this.clock; S.net[D] = 1; S.jolt = 1.6; S.burst(X, 0.5, 14, e.side ? ['#8fbcff', '#ffffff'] : ['#ffb02e', '#ff5a4a', '#ffffff'], 60, 130);
      audio.play('smash'); audio.play(e.side ? 'concede' : 'goal'); audio.play('crowd'); if (!e.side) audio.goalMusic();
      this.cine = { kind: 'goal', m: e.who, side: e.side, dmg: e.dmg, at: this.clock + 0.45, d: 2.1 };
    };
    if (e.how === 'penalty') { hit(); return; }
    S.look(e.side ? 12 : 88, 0.45, 1.3); S.pose(e.who, 'kick'); S.pose(this.M.teams[D].men[0], 'dive'); audio.play('shoot');
    S.pass({ x: X, d: 0.44, h: 15 }, 0.45, 5, { hot: '#ff7a2a', end: hit });
  }
  more() { return this.M.turn < this.M.turns && nextMen(this.M).length > 0; }
  limit() { return limitOf(this.M, this.M.teams[0]); }
}
Object.assign(Game.prototype, input, draw, sheets);
