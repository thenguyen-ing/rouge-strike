// Card mode: how you answer on the table: cards, buttons, places to look at. Mouse, finger, keys and gamepad. Part of table.js.
import { audio } from '../../audio.js';
import { guards, fxOf } from '../../engine/cardmode/rules.js';
import { SKILLS, SUITS, TYPES, cardName, isCurse, extra } from '../../data/cardmode.js';
import { HAND } from './flights.js';
import { SHEET } from './moments.js';

const YES = { straight: ['Skip the draw', 'Draw'], pace: ['Skip the draw', 'Draw'], scramble: ['Duel for it', 'Let it go'], standoff: ['Duel for it', 'Let it in'], follow: ['Go with him', 'Stay there'], stare: ['Duel', 'Not now'] };
export const WAITS = ['key', 'all', 'off'];

export const inside = (e, b, m = 0) => e.x >= b.x - m && e.x < b.x + b.w + m && e.y >= b.y - m && e.y < b.y + b.h + m;
const BTN = [0, 1, 2].map((i) => ({ x: 392, y: 203 + i * 22, w: 82, h: 20 }));
const ORDER = ['shoot', 'dribble', 'onetwo', 'coach', 'fast', 'restrict', 'poach', 'foresee', 'exhaust', 'block', 'tackle', 'intercept', 'confuse', 'injure'];
export const TOPS = [{ id: 'rules', x: 370, y: 2, w: 27, h: 14 }, { id: 'wait', x: 399, y: 2, w: 35, h: 14 }, { id: 'speed', x: 436, y: 2, w: 16, h: 14 }, { id: 'exit', x: 454, y: 2, w: 23, h: 14 }];
export const GO_ON = { x: 392, y: 236, w: 82, h: 26 };
const PILE_BOX = { deck: { x: 3, y: 204, w: 36, h: 31 }, disc: { x: 3, y: 236, w: 36, h: 32 }, open: { x: 388, y: 161, w: 30, h: 39 } };
export const GOAL = { x: 150, y: 62, w: 180, h: 70 }, DONE = { x: 176, y: 214, w: 128, h: 24 };

export const tableInput = {
  // in a duel only the numbers count, so they are sorted by them
  hand() { const num = this.mine?.ask === 'duel'; return this.M.teams[0].hand.slice().sort((a, b) => (num ? 0 : ORDER.indexOf(a.type) - ORDER.indexOf(b.type)) || b.n - a.n); },
  boxes(L) { const step = Math.min(HAND.w + 3, (HAND.room - HAND.w) / Math.max(1, L.length - 1)); return L.map((c, i) => ({ x: HAND.x + i * step, y: HAND.y, w: HAND.w, h: HAND.h })); },
  // may this card be used for the question at hand?
  can(c) { const q = this.mine; if (!q) return false; if (q.uses) return q.uses.some((u) => u.card === c); if (q.ask === 'steal') return q.cards.includes(c); if (q.ask === 'show' || q.ask === 'give') return q.cards.includes(c); return q.ask === 'discard' || (q.ask === 'duel' && !isCurse(c)); },
  // his own card, and he is the one who would play it
  star(c) { const q = this.mine; if (!q || !c.sig || !this.can(c)) return false; return !!fxOf(c, q.ask === 'play' ? [this.M.car] : q.ask === 'answer' || q.ask === 'steal' ? [...guards(this.M), this.M.teams[0].men[0]] : []).by; },
  // At most three: the skills he can use himself and the way out. What a chosen card does stands here only for keys and the gamepad; else it is pulled (drag.js).
  buttons() {
    const q = this.mine; if (!q) return [];
    const L = [], add = (label, act, o = {}) => L.push({ label, act, ...o }), c = this.keyed ? this.sel : null;
    if (q.ask === 'play') {
      for (const u of q.uses.filter((k) => k.card === c)) add(u.as === c.type ? `Play ${TYPES[u.as].name}` : `As ${TYPES[u.as].name}`, () => this.reply(u), { primary: true });
      if (!c) for (const u of q.uses.filter((k) => k.act)) add(SKILLS[u.skill].name, () => this.reply(u), { skill: u.skill });
      const over = this.over();
      add(over ? `${this.more() ? 'Pass' : 'End'}, drop ${over}` : this.more() ? 'Pass it on' : 'End the attack', () => this.reply(null));
    } else if (q.ask === 'answer') {
      const u = q.uses.find((k) => k.card === c), d = q.uses.find((k) => k.skill);
      if (u) add(u.as === c.type ? `Play ${TYPES[u.as].name}` : `As ${TYPES[u.as].name}`, () => this.reply(u), { primary: true });
      if (d) add(`${d.who.short}: duel`, () => this.reply(d), { primary: !u });
      add('Let it go', () => this.reply(null));
    } else if (q.ask === 'steal') { if (c) add('Steal it', () => this.reply(c), { primary: true }); add('Let it go', () => this.reply(null)); } else if (q.ask === 'duel') { add(c ? `Show the ${c.n}` : 'Choose a number', () => c && this.reply(c), { primary: !!c, off: !c }); if (q.may) add('Never mind', () => this.reply(null)); } else if (q.ask === 'give') { const no = { bluff: 'Never mind', cycle: 'Never mind', heal: 'Never mind', catch: 'Let it go', veto: 'Let it work', retry: 'Leave it', tribute: 'Let him draw', tax: null, poach: null }; if (c) add(q.why === 'swap' ? 'Give this one' : 'Put it down', () => this.reply(c), { primary: true }); if (no[q.why] !== null) add(no[q.why] ?? 'Keep my cards', () => this.reply(null)); } else if (q.ask === 'may') { const [yes, no] = YES[q.why]; add(yes, () => this.reply(1), { primary: true, skill: q.skill }); add(no, () => this.reply(0)); } else if (q.ask === 'target') { if (!['exhaust', 'challenge'].includes(q.why)) add('Nobody', () => this.reply(null)); } else if (q.ask === 'show' && q.n === 1) { if (c) add('Show it', () => this.reply([c]), { primary: true }); } else if (q.ask === 'discard' || q.ask === 'show') { const ok = this.many.length === q.n; add(`${q.ask === 'show' ? 'Show' : 'Put down'} ${this.many.length} of ${q.n}`, () => ok && this.reply(this.many), { primary: ok, off: !ok }); } else if (q.ask === 'next') for (const m of q.men) add(`${m.pos} ${m.short}`, () => this.reply(m), { primary: true });
    return L.map((b, i) => ({ ...b, box: BTN[i + 3 - L.length] }));
  },
  tapCard(c) {
    const q = this.mine; this.info = null;
    if (!q || !this.can(c)) { audio.play('error'); this.sub = !q ? this.sub : q.ask === 'play' && c.suit === this.M.ban ? `${this.M.teams[1].captain.short} has ruled out ${SUITS[c.suit].name} for this turn` : isCurse(c) ? `${cardName(c)}: ${TYPES[c.type].text}` : q.ask === 'play' && this.limitNote()?.includes('no more') ? `${this.limitNote()}.` : 'Not now'; return; }
    if (q.ask === 'discard' || (q.ask === 'show' && q.n > 1)) { const i = this.many.indexOf(c); if (i >= 0) this.many.splice(i, 1); else if (this.many.length < q.n) this.many.push(c); audio.play('move'); return; }
    if (this.sel === c) { const b = this.buttons().filter((k) => k.primary); if (this.keyed && b.length === 1) b[0].act(); else if (!this.keyed) { this.sel = null; audio.play('move'); } return; } // only keys play a card this way
    this.sel = c; audio.play('move');
    if (q.ask === 'duel') return; // only its number counts
    const own = c.sig && this.M.teams[0].men.find((m) => m.skill === c.sig);
    if (own || c.rare) { this.say = cardName(c); this.sub = extra(c, own?.short); } else { if (q.ask === 'play') this.say = TYPES[c.type].name; this.sub = TYPES[c.type].text; }
    const S = q.ask === 'play' ? q.uses.filter((u) => u.card === c).map((u) => this.whySign(u)).filter(Boolean) : [], why = S.find((k) => k.bad) ?? S[0]; if (why) this.sub = why.text; // what it would come to just now
  },
  popCards() { // cards laid out in the middle: the top three, or the backs of theirs
    const q = this.mine; if (!q || !['take', 'pick', 'look', 'target'].includes(q.ask)) return null;
    const man = q.ask === 'target', n = man ? q.men.length : q.ask === 'take' ? q.cards.length : q.n, w = man || q.ask === 'take' ? 58 : 34, h = w * 1.32, step = Math.min(w + 8, 300 / n);
    return Array.from({ length: n }, (_, i) => ({ x: 240 - ((n - 1) * step) / 2 - w / 2 + i * step, y: 98 - h / 2, w, h }));
  },
  corners() { const q = this.mine; return q?.ask === 'corner' ? [0, 1, 2].map((i) => ({ x: GOAL.x + (i * GOAL.w) / 3, y: GOAL.y, w: GOAL.w / 3, h: GOAL.h })) : null; },
  choose(i) { const q = this.mine; if (q.ask === 'corner') { if (i !== q.out) this.reply(i); else audio.play('error'); } else if (q.ask === 'look' && this.M.teams[1].open.has(this.M.teams[1].hand[i])) audio.play('error'); else this.reply(q.ask === 'take' ? q.cards[i] : q.ask === 'target' ? q.men[i] : i); },
  seats() { return this.M.teams.flatMap((T, s) => T.men.map((man, i) => ({ man, x: s === 0 ? 3 : 417, y: 20 + i * 26, w: 60, h: 25 }))); },

  // everything that can be looked at or pressed besides the cards: up / down leads there
  extras() {
    const press = { wait: () => { this.wait4 = WAITS[(WAITS.indexOf(this.wait4) + 1) % WAITS.length]; this.tell(...{ key: ['Stops: key', 'Judgements, duels, skills, own cards and penalties wait for you.'], all: ['Stops: all', 'Everything that happens waits for you.'], off: ['Stops: off', 'Nothing waits, the match runs on by itself.'] }[this.wait4]); if (this.held && !this.stops()) this.goOn(); this.onWait?.(this.wait4); }, rules: () => { this.pop = { page: 0, t: this.t }; }, speed: () => { this.speed = this.speed === 1 ? 2 : 1; }, exit: () => { this.onSave?.(); this.onExit(); } };
    return [...['deck', 'disc', ...(this.M.teams[1].open.size ? ['open'] : [])].map((id) => ({ id, box: PILE_BOX[id], act: () => this.look(id) })), ...this.seats().map((s) => ({ id: s.man, box: s, act: () => this.tapSeat(s.man) })), ...TOPS.map((b) => ({ id: b.id, box: b, act: press[b.id] }))];
  },
  tapSeat(m) { if (['next', 'target'].includes(this.mine?.ask) && this.mine.men.includes(m)) this.reply(m); else this.info = this.info === m ? null : m; },
  // Your deck is shown in an order of its own, made anew each time: it never tells what comes next. The discards lie as they fell, the latest first.
  look(pile) {
    const L = pile === 'deck' ? this.M.teams[0].draw.slice() : pile === 'open' ? this.M.teams[1].hand.filter((c) => this.M.teams[1].open.has(c)) : this.discards(0).reverse();
    if (pile === 'deck') for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    this.view = { pile, cards: L, at: this.t, focus: 0 };
  },
  viewBox: (i) => ({ x: 28 + (i % 12) * 35.6, y: 40 + Math.floor(i / 12) * 45, w: 31, h: 41 }),
  viewEvent(ev) {
    const V = this.view, n = V.cards.length, by = { left: -1, right: 1, up: -12, down: 12 }[ev.action];
    if (ev.type === 'click') { const i = V.cards.findIndex((_, k) => inside(ev, this.viewBox(k), 1)); if (i >= 0) V.focus = i; else this.view = null; audio.play(i >= 0 ? 'move' : 'cancel'); return; }
    if (by && n) { const i = V.focus + by; if (i >= 0 && i < n) V.focus = i; audio.play('move'); } else if (ev.action === 'ok' || ev.action === 'cancel') { this.view = null; audio.play('cancel'); }
  },

  cardAt(e, L) { return this.boxes(L).findLastIndex((b) => inside(e, { ...b, y: b.y - 6, h: b.h + 10 })); },
  event(g, ev) {
    if (['down', 'move', 'drag', 'up'].includes(ev.type)) { this.pull(ev); return; }
    const tap = ev.type === 'click', key = ev.type === 'key' && !ev.repeat ? ev.action : null;
    if (!tap && !key) return;
    if (tap && this.eat) { this.eat = false; return; }
    if (this.scene) { this.skipScene(); return; }
    if (this.pop) { if (tap || key === 'ok' || key === 'cancel') { this.pop.page++; if (this.pop.page > 2 || key === 'cancel') this.pop = null; audio.play('move'); } return; }
    if (this.view) { this.viewEvent(ev); return; }
    if (this.win !== null) { if (key === 'ok' || (tap && inside(ev, DONE, 6))) this.onEnd(this.win === 0); return; }
    // `keyed`: keys or a gamepad lead, only then something is marked before you choose (focus). The first arrow or ok only shows the mark.
    const shown = this.keyed; this.keyed = !!key;
    const X = this.extras();
    if (tap) { this.top = null; const b = X.findLast((k) => inside(ev, k.box)); if (b) { audio.play('ok'); b.act(); return; } this.info = null; }
    if (key && this.top !== null) { // up there
      if (key === 'left' || key === 'right') { this.top = (this.top + (key === 'left' ? X.length - 1 : 1)) % X.length; audio.play('move'); } else if (key === 'ok') { audio.play('ok'); X[this.top].act(); } else { this.top = null; this.info = null; audio.play('move'); }
      return;
    }
    if (key === 'up' || key === 'down') { this.top = 0; audio.play('move'); return; }
    if (this.held) { if (key === 'ok' || (tap && (inside(ev, GO_ON, 5) || (this.show && inside(ev, SHEET))))) this.goOn(); return; } // only a button or the sheet itself: no tap by accident
    if (!this.mine) { if (tap || key === 'ok') this.rush = true; return; }
    const P = this.popCards() ?? this.corners(), L = this.hand(), K = this.buttons();
    if (tap) {
      const k = K.find((b) => inside(ev, b.box, 1)); if (k) { k.act(); return; }
      if (P) { const i = P.findLastIndex((b) => inside(ev, b)); if (i >= 0) this.choose(i); return; }
      const i = this.cardAt(ev, L); if (i >= 0) { this.tapCard(L[i]); return; }
      if (this.mine.ask === 'next') { const m = this.stage.hit(ev.x, ev.y, this.mine.men); if (m) this.reply(m); }
      return;
    }
    // keys: along the cards (or what is laid out), then the buttons
    if (this.mine.ask === 'may' && this.focus < L.length) this.focus = L.length; // only the buttons answer
    if (!shown && ['left', 'right', 'ok'].includes(key)) { audio.play('move'); return; }
    const first = P ? P.length : L.length, n = first + K.length;
    if (key === 'left' || key === 'right') { this.focus = (this.focus + (key === 'left' ? n - 1 : 1)) % n; audio.play('move'); } else if (key === 'ok') { if (this.focus >= first) K[Math.min(K.length - 1, this.focus - first)]?.act(); else if (P) this.choose(this.focus); else this.tapCard(L[this.focus]); } else if (key === 'cancel') { this.sel = null; this.info = null; }
  },
};
