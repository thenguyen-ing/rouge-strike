// Card mode: how you answer on the table: cards, buttons, places to look at. Mouse, finger, keys and gamepad. Part of table.js.
import { audio } from '../../audio.js';
import { guards, fxOf } from '../../engine/cardmode/rules.js';
import { SKILLS, SUITS, TYPES, cardName, isCurse } from '../../data/cardmode.js';
import { HAND_W, READ_W, TOUCH, pileKey } from './flights.js';
import { view } from '../renderer.js';
import { SHEET } from './moments.js';

const YES = { straight: ['Skip the draw', 'Draw'], pace: ['Skip the draw', 'Draw'], scramble: ['Duel for it', 'Let it go'], standoff: ['Duel for it', 'Let it in'], follow: ['Go with him', 'Stay there'], stare: ['Duel', 'Not now'] };
export const LINE_Y = 190; // above it a card is on the pitch
export const WAITS = ['key', 'all', 'off'];

export const inside = (e, b, m = 0) => e.x >= b.x - m && e.x < b.x + b.w + m && e.y >= b.y - m && e.y < b.y + b.h + m;
// the keys at the right, the way out at the bottom
const BTN = (i, n) => ({ x: view.r - 74 - (i < n - 1 ? 12 : 0), y: 226 - (n - 1 - i) * 39 + (i < n - 1 ? 1 : 0), w: 70 + (i < n - 1 ? 12 : 0), h: i < n - 1 ? 36 : 38 });
const ORDER = ['shoot', 'dribble', 'onetwo', 'coach', 'fast', 'restrict', 'poach', 'foresee', 'exhaust', 'block', 'tackle', 'intercept', 'confuse', 'injure'];
export const MENU = () => ({ x: view.l + 4, y: 32, w: TOUCH, h: TOUCH }), HERO = () => ({ x: view.l + 4, y: 212, w: 60, h: 54 }), GO_ON = () => ({ x: view.r - 74, y: 226, w: 70, h: 38 }), EYE = () => ({ x: view.l + 4, y: 69, w: TOUCH, h: TOUCH }), DONE = { x: 262, y: 158, w: 126, h: 38 };
const THEIRS = () => ({ x: view.r - 92, y: 30, w: 90, h: TOUCH });
export const CLOSE = { x: 438, y: 6, w: 38, h: 36 }, PILE_TAB = (i) => ({ x: 8 + i * 92, y: 6, w: 88, h: 36 });
const CORNER = (i) => ({ x: 105 + i * 92, y: 66, w: 86, h: 88 });

// `n` cards side by side on a page, as large as they can be
export function gridOf(n, { x = 20, y = 48, w = 440, h = 214, most = 74 } = {}) { let c = most; for (; c > 30; c--) if (Math.floor(w / c) * Math.floor(h / (c * 1.4)) >= n) break; const per = Math.min(Math.floor(w / c), Math.max(1, n)), rows = Math.ceil(n / per), q = c * 1.4; return Array.from({ length: n }, (_, i) => ({ x: x + (w - per * c) / 2 + (i % per) * c, y: y + Math.max(0, (h - rows * q) / 4) + Math.floor(i / per) * q, w: c, h: q })); }

export const tableInput = {
  // in a duel only the numbers count, so they are sorted by them
  hand() { const num = this.mine?.ask === 'duel'; return this.M.teams[0].hand.slice().sort((a, b) => (num ? 0 : ORDER.indexOf(a.type) - ORDER.indexOf(b.type)) || b.n - a.n); },
// Where they lie: a fan between your corner and the keys. The one that is read (`big`) stands out, the others make room for it.
  boxes(L) {
    const left = view.l + 107, right = view.r - 80, n = L.length, step = Math.min(47, (right - left - HAND_W) / Math.max(1, n - 1)), wide = (n - 1) * step + HAND_W, x0 = Math.max(left, Math.min(right - wide, 240 - wide / 2)), at = L.indexOf(this.big()), h = HAND_W * 1.4;
    const X = L.map((_, i) => x0 + i * step);
    if (at >= 0) {
      const c = Math.max(left, Math.min(right - READ_W, X[at] + HAND_W / 2 - READ_W / 2)), room = (list, a, b, dir) => { const s = Math.min(step, (b - a) / Math.max(1, list.length - 1 || 1)); list.forEach((i, k) => { X[i] = dir > 0 ? a + k * s : b - k * s; }); }, past = L.map((_, i) => i);
      room(past.slice(at + 1), Math.min(right - HAND_W, Math.max(c + READ_W + 2, X[at] + step)), right - HAND_W + 8, 1); room(past.slice(0, at).reverse(), left - 4, Math.max(left - 4, Math.min(c - HAND_W - 2, X[at] - step)), -1); X[at] = c;
    }
    const q = this.mine, low = this.aims() ? 64 : 0; return L.map((c, i) => { if (i === at) return { x: X[i], y: 268 - READ_W * 1.4, w: READ_W, h: READ_W * 1.4, rot: 0 }; const k = i - (n - 1) / 2; return { x: X[i], y: 232 + low - h / 2 + k * k * 0.55 + (q && !this.can(c) ? 9 : 0) - (this.many.includes(c) ? 18 : 0), w: HAND_W, h, rot: k * 0.032 }; });
  },
  // the card that is read: chosen, or under the mouse
  big() { const H = this.M.teams[0].hand, c = this.grab?.on || this.popCards() || this.corners() ? null : this.sel ?? (this.keyed ? (this.top === null && this.mine ? this.hand()[this.focus] : null) : this.hover); return c && H.includes(c) && this.mine?.ask !== 'duel' ? c : null; },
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
      const over = this.over(), sub = over ? `Drop ${over}` : !this.M.used && this.more() && guards(this.M).length ? 'May be stolen' : null;
      add(this.more() ? 'Pass' : 'End', () => this.reply(null), { sub, gold: !q.uses.length });
    } else if (q.ask === 'answer') {
      const u = q.uses.find((k) => k.card === c), d = q.uses.find((k) => k.skill);
      if (u) add(u.as === c.type ? `Play ${TYPES[u.as].name}` : `As ${TYPES[u.as].name}`, () => this.reply(u), { primary: true });
      if (d) add(`${d.who.short}: duel`, () => this.reply(d), { primary: !u });
      add('Let it go', () => this.reply(null));
    } else if (q.ask === 'steal') { if (c) add('Steal it', () => this.reply(c), { primary: true }); add('Let it go', () => this.reply(null)); } else if (q.ask === 'duel') { add(c ? `Show the ${c.n}` : 'Choose a number', () => c && this.reply(c), { primary: !!c, off: !c }); if (q.may) add('Never mind', () => this.reply(null)); } else if (q.ask === 'give') { const no = { bluff: 'Never mind', cycle: 'Never mind', heal: 'Never mind', catch: 'Let it go', veto: 'Let it work', retry: 'Leave it', tribute: 'Let him draw', tax: null, poach: null }; if (c) add(q.why === 'swap' ? 'Give this one' : 'Put it down', () => this.reply(c), { primary: true }); if (no[q.why] !== null) add(no[q.why] ?? 'Keep my cards', () => this.reply(null)); } else if (q.ask === 'may') { const [yes, no] = YES[q.why]; add(yes, () => this.reply(1), { primary: true, skill: q.skill }); add(no, () => this.reply(0)); } else if (q.ask === 'target') { if (!['exhaust', 'challenge'].includes(q.why)) add('Nobody', () => this.reply(null)); } else if (q.ask === 'show' && q.n === 1) { if (c) add('Show it', () => this.reply([c]), { primary: true }); } else if (q.ask === 'discard' || q.ask === 'show') { const ok = this.many.length === q.n; add(`${q.ask === 'show' ? 'Show' : 'Put down'} ${this.many.length} of ${q.n}`, () => ok && this.reply(this.many), { primary: ok, off: !ok }); }
return L.map((b, i) => ({ ...b, box: q.ask === 'may' ? { x: 132 + i * 112, y: 152, w: 104, h: 38 } : BTN(i, L.length) }));
  },
  tapCard(c) {
    const q = this.mine; this.info = null;
    if (!q || !this.can(c)) { audio.play('error'); if (q) this.sel = this.sel === c ? null : c; this.sub = !q ? this.sub : q.ask === 'play' && c.suit === this.M.ban ? `${this.M.teams[1].captain.short} has ruled out ${SUITS[c.suit].name} for this turn` : isCurse(c) ? `${cardName(c)}: ${TYPES[c.type].text}` : q.ask === 'play' && this.limitNote()?.includes('no more') ? `${this.limitNote()}.` : 'Not now'; return; }
    if (q.ask === 'discard' || (q.ask === 'show' && q.n > 1)) { const i = this.many.indexOf(c); if (i >= 0) this.many.splice(i, 1); else if (this.many.length < q.n) this.many.push(c); audio.play('move'); return; }
    if (this.sel === c) { const b = this.buttons().filter((k) => k.primary); if (this.keyed && b.length === 1) b[0].act(); else if (!this.keyed) { this.sel = null; audio.play('move'); } return; } // only keys play a card this way
    this.sel = c; audio.play('move');
    if (q.ask === 'duel') return; // only its number counts
    const S = q.ask === 'play' ? q.uses.filter((u) => u.card === c).map((u) => this.whySign(u)).filter(Boolean) : [], why = S.find((k) => k.bad) ?? S[0]; this.prompt(q, true); if (why) { this.say = why.short; this.sub = why.text; } // what it would come to just now
  },
popCards() { // cards laid out in the middle: the top three, or the backs of theirs
    const q = this.mine; if (!q || !['take', 'pick', 'look'].includes(q.ask)) return null;
    const take = q.ask === 'take', n = take ? q.cards.length : q.n, w = take ? 74 : 52, h = w * 1.4, step = Math.min(w + 8, 330 / n);
    return Array.from({ length: n }, (_, i) => ({ x: 240 + (i - (n - 1) / 2) * step - w / 2, y: 118 - h / 2, w, h }));
  },
  corners() { return this.mine?.ask === 'corner' ? [0, 1, 2].map(CORNER) : null; },
  // the men on the pitch who are an answer
  choices() { const q = this.mine; return q && ['next', 'target'].includes(q.ask) ? q.men : null; },
  // You have to find somebody on the pitch: nothing may lie over it (user's wish), so the hand goes down and the cards on the table step aside
  aims() { return !!this.choices() || !!(this.grab?.ball && this.grab.on); },
  choose(i) { const q = this.mine; if (q.ask === 'corner') { if (i !== q.out) this.reply(i); else audio.play('error'); } else if (q.ask === 'look' && this.M.teams[1].open.has(this.M.teams[1].hand[i])) audio.play('error'); else this.reply(q.ask === 'take' ? q.cards[i] : i); },

  // everything that can be looked at or pressed besides the cards: up / down leads there
  extras() {
    return [...(this.peek ? [] : [{ id: 'menu', box: MENU(), act: () => this.openMenu() }]), { id: 'eye', box: EYE(), act: () => this.openPeek(!this.peek) }, { id: 'hero', box: HERO(), act: () => this.tapMan(this.hero()) }, { id: 'deck', box: pileKey(0), act: () => this.look('deck') }, { id: 'disc', box: pileKey(1), act: () => this.look('disc') }, { id: 'open', box: THEIRS(), act: () => this.look('open') },
      ...this.M.teams.flatMap((T) => T.men.map((man) => ({ id: man, man, act: () => this.tapMan(man) })))];
  },
  // The eye (user's wish): whatever lies over the pitch goes away and the match stands still, so that everybody can be tapped and read. Then it goes on where it was.
  openPeek(on) { this.peek = on; this.hover = this.sel = null; this.top = null; if (on && this.keyed) this.top = this.extras().findIndex((k) => k.man === this.M.car); },
  peekEvent(ev, key) {
    const X = this.extras(), shut = () => { audio.play('cancel'); this.openPeek(false); };
    if (ev.type === 'click') {
      this.top = null; if (inside(ev, GO_ON(), 5)) { shut(); return; }
      const b = X.find((k) => k.box && inside(ev, k.box)), m = b ? null : this.stage.hit(ev.x, ev.y); if (b) { audio.play('ok'); b.act(); } else if (m) { audio.play('ok'); this.info = m; } return;
    }
    const by = { left: -1, up: -1, right: 1, down: 1 }[key]; if (key === 'cancel') { shut(); return; }
    if (by) { this.top = ((this.top ?? 0) + by + X.length) % X.length; audio.play('move'); } else if (key === 'ok' && this.top !== null) { audio.play('ok'); X[this.top].act(); }
  },
  // the page behind the key in the corner
  openMenu() { this.menu = { at: this.t, focus: 0 }; },
  menuKeys() {
    const said = { key: 'Stops: what matters', all: 'Stops: everything', off: 'Stops: never' }[this.wait4], L = [['Play on', () => { this.menu = null; }], ['Match so far', () => { this.menu = null; this.view = { pile: 'log', cards: [], at: this.t, focus: 0 }; }], ['Rules', () => { this.menu = null; this.pop = { page: 0, t: this.t }; }], [said, () => { this.wait4 = WAITS[(WAITS.indexOf(this.wait4) + 1) % WAITS.length]; if (this.held && !this.stops()) this.goOn(); this.onWait?.(this.wait4); }], [`Speed: ${this.speed}x`, () => { this.speed = this.speed === 1 ? 2 : 1; }], ['To the title', () => { this.onSave?.(); this.onExit(); }]];
    return L.map(([label, act], i) => ({ label, act, x: 84 + (i % 2) * 160, y: 74 + Math.floor(i / 2) * 50, w: 152, h: 42 }));
  },
  menuEvent(ev) {
    const M = this.menu, K = this.menuKeys(), by = { left: -1, right: 1, up: -2, down: 2 }[ev.action];
    if (ev.type === 'click') { const k = K.find((b) => inside(ev, b)); if (k) { audio.play('ok'); k.act(); } else if (inside(ev, CLOSE, 4)) { this.menu = null; audio.play('cancel'); } return; }
    if (by) { M.focus = (M.focus + by + K.length) % K.length; audio.play('move'); } else if (ev.action === 'ok') { audio.play('ok'); K[M.focus].act(); } else if (ev.action === 'cancel') { this.menu = null; audio.play('cancel'); }
  },
  tapMan(m) { if (!this.peek && ['next', 'target'].includes(this.mine?.ask) && this.mine.men.includes(m)) this.reply(m); else this.info = this.info === m ? null : m; },
  // Your deck is shown in an order of its own, made anew each time: it never tells what comes next. The discards lie as they fell, the latest first.
  look(pile) {
    const L = pile === 'deck' ? this.M.teams[0].draw.slice() : pile === 'open' ? this.M.teams[1].hand.filter((c) => this.M.teams[1].open.has(c)) : this.discards(0).reverse();
    if (pile === 'deck') for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    this.view = { pile, cards: L, at: this.t, focus: 0, big: null }; this.sel = this.hover = null;
  },
// as large as they can be: all of them always fit
  viewBoxes() { return gridOf(this.view.cards.length); },
  viewEvent(ev) {
    const V = this.view, n = V.cards.length, B = this.viewBoxes(), per = B.findIndex((b) => b.y > B[0].y), row = per < 0 ? n : per, by = { left: -1, right: 1, up: -row, down: row }[ev.action], close = () => { if (V.big) V.big = null; else this.view = null; audio.play('cancel'); };
    if (ev.type === 'click') {
      if (['deck', 'disc'].includes(V.pile) && !V.big) { const t = ['deck', 'disc'].find((_, k) => inside(ev, PILE_TAB(k))); if (t) { audio.play('ok'); this.look(t); return; } }
      const i = V.big || inside(ev, CLOSE, 4) ? -1 : B.findIndex((b) => inside(ev, b)); if (i >= 0) { V.focus = i; V.big = V.cards[i]; audio.play('move'); } else close(); return;
    }
    if (by && n && !V.big) { const i = V.focus + by; if (i >= 0 && i < n) V.focus = i; V.keyed = true; audio.play('move'); } else if (ev.action === 'ok' && !V.big && n) { V.big = V.cards[V.focus]; audio.play('ok'); } else if (ev.action === 'ok' || ev.action === 'cancel') close();
  },

  cardAt(e, L) { const B = this.boxes(L), i = L.indexOf(this.big()); return i >= 0 && inside(e, B[i]) ? i : B.findLastIndex((b) => inside(e, { ...b, y: b.y - 6, h: b.h + 30 })); },
  event(g, ev) {
    if (['down', 'move', 'drag', 'up'].includes(ev.type)) { this.pull(ev); if (ev.type === 'move' && !ev.touch && !this.grab) { const c = this.view || this.menu || this.info || this.held || this.peek || this.aims() ? null : this.hand()[this.cardAt(ev, this.hand())] ?? null; if (c !== this.hover) { this.hover = c; if (c) { this.keyed = false; audio.play('move'); } } } if (ev.touch) this.hover = null; return; }
    const tap = ev.type === 'click', key = ev.type === 'key' && !ev.repeat ? ev.action : null;
    if (!tap && !key) return;
    if (tap && this.eat) { this.eat = false; return; }
    if (this.scene) { this.skipScene(); return; }
    if (this.pop) { if (tap || key === 'ok' || key === 'cancel') { this.pop.page++; if (this.pop.page > 2 || key === 'cancel') this.pop = null; audio.play('move'); } return; }
    if (this.menu) { this.menuEvent(ev); return; }
    if (this.view) { this.viewEvent(ev); return; }
    if (this.info) { if (tap || ['ok', 'cancel'].includes(key)) { this.info = null; audio.play('cancel'); } return; }
    if (this.win !== null) { if (key === 'ok' || (tap && inside(ev, DONE, 6))) this.onEnd(this.win === 0); return; }
    this.keyed = this.peek ? !!key : this.keyed; if (this.peek) { this.peekEvent(ev, key); return; }
    // `keyed`: keys or a gamepad lead, only then something is marked before you choose (focus). The first arrow or ok only shows the mark.
    const shown = this.keyed; this.keyed = !!key;
    const X = this.extras();
    if (tap) { this.top = null; const b = X.find((k) => k.box && inside(ev, k.box)); if (b) { audio.play('ok'); b.act(); return; } }
    if (key && this.top !== null) { // up there
      if (key === 'left' || key === 'right') { this.top = (this.top + (key === 'left' ? X.length - 1 : 1)) % X.length; audio.play('move'); } else if (key === 'ok') { audio.play('ok'); X[this.top].act(); } else { this.top = null; this.info = null; audio.play('move'); }
      return;
    }
    if (key === 'up' || key === 'down') { this.top = 0; audio.play('move'); return; }
    if (this.held) { if (key === 'ok' || (tap && (inside(ev, GO_ON(), 5) || (this.show && inside(ev, SHEET))))) this.goOn(); return; } // only a button or the sheet itself: no tap by accident
    if (!this.mine) { if (tap || key === 'ok') this.rush = true; return; }
    const P = this.popCards() ?? this.corners(), L = this.hand(), K = this.buttons();
    if (tap) {
      const k = K.find((b) => inside(ev, b.box, 1)); if (k) { k.act(); return; }
      if (P) { const i = P.findLastIndex((b) => inside(ev, b)); if (i >= 0) this.choose(i); return; }
      const may = this.choices(), i = may ? -1 : this.cardAt(ev, L); if (i >= 0) { this.tapCard(L[i]); return; }
      const m = this.stage.hit(ev.x, ev.y, may ?? undefined, may ? 34 : 24); if (this.sel) { this.sel = null; this.prompt(this.mine, true); } else if (m && (may || ev.y < LINE_Y)) this.tapMan(m);
      return;
    }
    // keys: along the cards (or what is laid out), then the buttons
    if (this.mine.ask === 'may' && this.focus < L.length) this.focus = L.length; // only the buttons answer
    if (!shown && ['left', 'right', 'ok'].includes(key)) { audio.play('move'); return; }
    const men = this.choices(), first = P ? P.length : men ? men.length : L.length, n = first + K.length; if (!n) return;
    if (key === 'left' || key === 'right') { this.focus = (this.focus + (key === 'left' ? n - 1 : 1)) % n; audio.play('move'); } else if (key === 'ok') { if (this.focus >= first) K[Math.min(K.length - 1, this.focus - first)]?.act(); else if (P) this.choose(this.focus); else if (men) this.reply(men[this.focus]); else this.tapCard(L[this.focus]); } else if (key === 'cancel') { this.sel = null; this.info = null; }
  },
};
