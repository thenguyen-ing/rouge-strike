// DEMO of the card mode: the match screen. pick (choose cards) -> show (what the cards do, one duel after the other) -> pick ... -> over.
import { W, H } from '../../../src/ui/renderer.js';
import { C, D, COAL, WHITE, UI, LINE, FAINT, OPP, accent, slab } from '../../../src/ui/theme.js';
import { panel, button, chip, gauge, display, banner, page, popup, veil, sideTone, tab } from '../../../src/ui/chrome.js';
import { face, football } from '../../../src/ui/common.js';
import { lookOf } from '../../../src/ui/look.js';
import { homeKit, keeperKit } from '../../../src/ui/kits.js';
import { posTag } from '../../../src/ui/cards.js';
import { shortName } from '../../../src/data/nations.js';
import { px, py } from '../../../src/ui/pitch.js';
import { enter, pop, reduced, spring } from '../../../src/ui/motion.js';
import { audio } from '../../../src/audio.js';
import { fx } from '../../../src/ui/fx.js';
import { N, newMatch, beginPlay, resolve, clearBall, stuck, whyNot, canWall, outlook, total, keeperOf, parts, chance, powerOf } from './rules.js';
import { aiAttack, aiDefence, habitOf } from './ai.js';
import { cast } from './cast.js';
import { Stage } from './stage.js';
import { FAMILY, drawCard, cardBack, turning, wordOf, NAME } from './card_art.js';

const TONE = { you: () => sideTone(true), them: sideTone(false) };
const ZONE = { 1: 'own third', 2: 'midfield', 3: 'attacking third', 4: 'penalty box' };
const FIT = { S: 'dribble', P: 'shoot', T: 'pass' };
const LIKE = { shoot: 'a shot', pass: 'a pass', dribble: 'a dribble', 'dribble shoot': 'a dribble and a shot', 'dribble pass': 'a dribble and a pass' };
const CARD = { w: 47, h: 60.5, y: 206 }, GO = { x: 376, y: 246, w: 98, h: 21 };
const TOP = [{ id: 'decks', label: 'Decks', x: 338, y: 4, w: 44, h: 15 }, { id: 'rules', label: 'Rules', x: 386, y: 4, w: 44, h: 15 }, { id: 'speed', label: 'x1', x: 434, y: 4, w: 40, h: 15 }];
const MODES = [{ act: 'pass', x: 376, y: 229, w: 47, h: 14 }, { act: 'wall', x: 427, y: 229, w: 47, h: 14 }];
const inside = (e, b, m = 0) => e.x >= b.x - m && e.x < b.x + b.w + m && e.y >= b.y - m && e.y < b.y + b.h + m;
const pct = (v) => `${Math.round(v * 100)}%`, name = (p) => shortName(p.who ?? p);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

export const table = {
  start(seed = Math.floor(performance.now() * 1000) % 1e9) {
    const { home, away } = cast(17);
    this.seed = seed; this.M = newMatch(seed, home, away); this.stage = new Stage(); this.speed ??= 1; this.over = null; this.t = 0;
    this.board = { score: [0, 0], half: 1, n: 0 };
    this.next(true);
    audio.setMusic('match');
  },
  enter() { this.start(); },

  // ---- choosing ----
  next(jump = false) {
    const { M } = this, P = beginPlay(M);
    this.stage.setUp(M, jump);
    Object.assign(this, { mode: 'pick', t0: this.t, sel: [], act: null, focus: 0, note: '', wantWall: false, to: P.mates.filter((m) => !m.back).sort((a, b) => b.z - a.z || !!a.marker - !!b.marker)[0] ?? P.mates[0] });
    this.attack = P.side === 0; this.me = this.attack ? P.car : P.ch; this.it = this.attack ? P.ch : P.car;
    const order = 'SPT', side = this.attack ? 'a' : 'd';
    this.hand = this.me.hand.slice().sort((a, b) => order.indexOf(a.fam) - order.indexOf(b.fam) || powerOf(this.me, b, side) - powerOf(this.me, a, side));
    this.stuck = this.attack && stuck(M);
    this.board = { score: M.score.slice(), half: M.half, n: M.n };
    audio.play('move');
  },
  boxes() { const n = this.hand.length, x0 = 111 + ((5 - n) * (CARD.w + 4)) / 2; return this.hand.map((c, i) => ({ x: x0 + i * (CARD.w + 4), y: CARD.y, w: CARD.w, h: CARD.h })); },
  get limit() { return this.attack ? N.play : this.M.play.limit; },
  get plan() { return { cards: this.sel, act: this.act, to: this.act === 'pass' || this.act === 'wall' ? this.to : null }; },
  toggle(c) {
    if (!c) return;
    const at = this.sel.indexOf(c);
    if (at >= 0) this.sel.splice(at, 1);
    else {
      if (this.attack && c.fam !== 'S') this.sel = this.sel.filter((q) => q.fam === 'S' || q.fam === c.fam); // shoot or pass: the new one counts
      if (this.sel.length >= this.limit) { if (this.limit === 1) this.sel = []; else { audio.play('error'); this.note = `Only ${this.limit} cards here`; this.noteAt = this.t; return; } }
      this.sel.push(c);
    }
    this.settle(); audio.play(at >= 0 ? 'cancel' : 'ok');
  },
  settle() { // what these cards add up to
    if (!this.attack) return;
    const { ends } = parts({ cards: this.sel });
    this.act = !ends.length ? null : ends[0].fam === 'P' ? 'shoot' : this.wantWall && this.wallOk() ? 'wall' : 'pass';
  },
  wallOk() { return this.sel.some((c) => c.wall) && canWall(this.M, this.to); },
  aim(m) { if (!m) return; this.to = m; if (!this.sel.some((c) => c.fam === 'T')) { const c = this.hand.find((q) => q.fam === 'T'); if (c) { this.toggle(c); return; } } this.settle(); audio.play('move'); },
  why() { if (this.stuck) return null; if (this.attack) return whyNot(this.M, this.plan); return this.sel.length ? null : `Choose ${this.limit === 1 ? 'a card' : `up to ${this.limit} cards`}`; },

  go() {
    const why = this.why(), { M } = this, P = M.play;
    if (why) { audio.play('error'); this.note = why; this.noteAt = this.t; return; }
    let plan, dcards;
    if (this.stuck) { plan = null; dcards = []; } else if (this.attack) { plan = this.plan; dcards = aiDefence(M); } else { plan = aiAttack(M); dcards = plan ? this.sel : []; }
    // the cards as they are now: playing them changes Guts and how well they are known
    const copy = (p, list) => ({ p: { ...p, b: p.b }, cards: list.map((c) => ({ ...c })) });
    const a = copy(P.car, plan?.cards ?? []), d = copy(P.ch, dcards);
    this.pair = P.side === 0 ? [a, d] : [d, a];
    this.gone = new Set(); this.lit = new Set();
    this.ev = plan ? resolve(M, plan, dcards) : clearBall(M);
    Object.assign(this, { mode: 'show', i: -1, et: 0, wait: 0, len: plan ? 0.95 : 0.1, shown: true, side: P.side, said: '' });
    audio.play('node');
  },

  // ---- the duels, one after the other ----
  get e() { return this.ev[this.i]; },
  step() {
    this.i++;
    const e = this.e, next = this.ev[this.i + 1];
    if (!e) { if (this.M.phase === 'over') this.finish(); else this.next(); return; }
    this.et = 0; this.shown = false; this.lit = new Set();
    const sure = e.p === 0 || e.p === 1, duel = sure && (e.t === 'flip' || (e.t === 'clash' && e.defs.length)) ? 0.6 : e.t === 'keeper' ? 1.75 : (e.t === 'clash' && e.defs.length) || e.t === 'flip' ? 1.15 : 0;
    const after = { clash: duel ? 0.85 : 0.65, dodge: 0.75, partner: 1.1, away: e.act === 'shoot' ? 0.6 : 0.35, flip: 0.75, keeper: e.win ? 1 : 0.95 }[e.t] ?? 0;
    this.wait = duel; this.len = duel + after;
    if (e.t === 'clash') { this.lit.add(e.card.uid); e.defs.forEach((c) => this.lit.add(c.uid)); }
    if (e.t === 'end') { this.wait = 0; this.len = e.out === 'goal' ? 2.7 : ['pass', 'wall'].includes(e.out) ? 1 : 1.05; if (e.stop || e.over) this.len += 0.7; this.stage.close(e); this.board.score = e.score; if (e.counter) audio.play('coach'); if (e.stop || e.over) audio.play('whistle'); }
    if (e.skill?.name || (e.t === 'clash' && e.skill)) fx.flash('#ffffff', 0.12);
    if (duel) { // where the ball on the bar comes to rest: anywhere in the part that has won
      const mine = this.side === 0 ? e.p : 1 - e.p, won = this.side === 0 ? e.win : !e.win, a = won ? 0 : mine, b = won ? mine : 1;
      this.rest = a + (b - a) * (0.16 + 0.68 * (((this.seed * 7 + this.M.n * 31 + this.i * 17) % 100) / 100));
      audio.play(e.t === 'keeper' ? 'heart' : 'move');
    }
    this.stage.begin(e, duel, next);
    if (!duel) this.reveal();
  },
  reveal() {
    const e = this.e; this.shown = true; this.stage.show(e);
    if (e.t === 'clash') { if (!e.win) this.gone.add(e.card.uid); e.defs.forEach((c) => this.gone.add(c.uid)); }
    if (e.t === 'dodge') this.gone.add(e.card.uid);
  },
  finish() { this.mode = 'over'; this.t0 = this.t; const [a, b] = this.M.score; audio.play(a > b ? 'win' : 'lose'); audio.setMusic(a > b ? 'victory' : a < b ? 'defeat' : 'menu', { then: 'menu' }); },

  update(g, dt) {
    this.t += dt;
    if (this.pop) return; // the match waits behind a window
    const d = dt * (this.mode === 'show' ? this.speed * (this.rush ? 5 : 1) : 1);
    this.stage.update(d);
    if (this.mode !== 'show') return;
    this.et += d;
    if (!this.shown && this.et >= this.wait) { this.reveal(); if (this.rush === 'duel') this.rush = null; }
    if (this.et >= this.len) { if (this.rush && this.e?.t !== 'clash') this.rush = null; this.step(); }
  },

  // ---- input ----
  event(g, ev) {
    if (ev.type === 'move') { this.hover(ev); return; }
    if (this.pop) { this.popEvent(ev); return; }
    const tap = ev.type === 'click', key = ev.type === 'key' ? ev.action : null;
    if (tap) for (const b of TOP) if (inside(ev, b, 3)) { this.topKey(b.id); return; }
    if (ev.type === 'char' && ev.key === 'q') { this.topKey('rules'); return; }
    if (ev.type === 'char' && ev.key === 'e') { this.topKey('decks'); return; }
    if (this.mode === 'over') { if (key === 'ok' || (tap && inside(ev, { x: 176, y: 236, w: 128, h: 24 }, 6))) { fx.fade(0.3); this.start(); } return; }
    if (this.mode === 'show') { if (tap || (key === 'ok' && !ev.repeat)) this.rush = 'on'; return; }
    const B = this.boxes(), n = this.hand.length;
    if (tap) {
      const i = B.findIndex((b) => inside(ev, { ...b, y: b.y - 4, h: b.h + 8 }));
      if (i >= 0) { this.focus = i; this.toggle(this.hand[i]); return; }
      if (inside(ev, GO, 4)) { this.go(); return; }
      if (this.showModes) for (const m of MODES) if (inside(ev, m, 2)) { this.pickMode(m.act); return; }
      if (this.attack && ev.y < 184) { const m = this.stage.hit(ev.x, ev.y, this.M.play.mates.map((q) => q.p)); if (m) this.aim(this.M.play.mates.find((q) => q.p === m)); }
      return;
    }
    if (key === 'left') this.focus = (this.focus + n) % (n + 1);
    else if (key === 'right') this.focus = (this.focus + 1) % (n + 1);
    else if (this.attack && (key === 'up' || key === 'down')) { const L = this.M.play.mates; this.aim(L[(L.indexOf(this.to) + (key === 'up' ? L.length - 1 : 1)) % L.length]); return; } else if (key === 'ok' && !ev.repeat) { if (this.focus >= n) this.go(); else this.toggle(this.hand[this.focus]); return; } else if (key === 'cancel') { this.sel = []; this.settle(); audio.play('cancel'); return; } else if (ev.type === 'char' && ev.key === 'v') { this.go(); return; } else if (ev.type === 'char' && ev.key === 'c' && this.showModes) { this.pickMode(this.act === 'wall' ? 'pass' : 'wall'); return; }
    if (key === 'left' || key === 'right') audio.play('move');
  },
  get showModes() { return this.mode === 'pick' && this.attack && this.sel.some((c) => c.wall); },
  pickMode(act) { this.wantWall = act === 'wall'; if (this.wantWall && !canWall(this.M, this.to)) { const m = this.M.play.mates.find((q) => canWall(this.M, q)); if (m) this.to = m; } this.settle(); audio.play('ok'); },
  hover(ev) {
    if (this.pop || this.mode !== 'pick') return;
    const i = this.boxes().findIndex((b) => inside(ev, b)); if (i >= 0) this.focus = i; else if (inside(ev, GO)) this.focus = this.hand.length;
  },
  topKey(id) {
    if (id === 'speed') { this.speed = this.speed === 1 ? 2 : 1; audio.play('ok'); return; }
    this.pop = { id, t: this.t, a: Math.max(0, this.M.teams[0].men.indexOf(this.me)), b: Math.max(0, this.M.teams[1].men.indexOf(this.it)), page: 0 }; audio.play('ok');
  },
  popEvent(ev) {
    const p = this.pop, close = () => { this.pop = null; audio.play('cancel'); }, turn = (k, d) => { p[k] = (p[k] + d + 5) % 5; audio.play('move'); };
    if (ev.type === 'key' && (ev.action === 'cancel' || ev.action === 'ok')) { if (p.id === 'rules' && ev.action === 'ok' && p.page < 2) { p.page++; audio.play('move'); } else close(); return; }
    if (ev.type === 'char' && (ev.key === 'e' || ev.key === 'q')) { close(); return; }
    if (ev.type === 'key') { const d = ev.action === 'left' ? -1 : ev.action === 'right' ? 1 : 0; if (p.id === 'rules' && d) p.page = Math.max(0, Math.min(2, p.page + d)); else if (d) turn('a', d); else if (ev.action === 'up' || ev.action === 'down') turn('b', ev.action === 'up' ? -1 : 1); return; }
    if (ev.type !== 'click') return;
    if (inside(ev, CLOSE, 5)) { close(); return; }
    if (p.id === 'decks') { ROWS.forEach(([k, y]) => { for (let i = 0; i < 5; i++) if (inside(ev, { x: 24 + i * 87, y, w: 84, h: 14 }, 1)) { p[k] = i; audio.play('move'); } }); if (!inside(ev, WIN)) close(); } else if (p.page < 2) { p.page++; audio.play('move'); } else close();
  },

  // ---- drawing ----
  draw(g, r, dt) {
    if (this.mode === 'over') { this.drawOver(r); if (this.pop) this.drawPop(r); return; }
    this.stage.draw(r, this.pop ? 0 : dt, this.mode === 'pick' ? (q) => this.drawAids(q) : null);
    this.drawBoard(r);
    slab(r, 0, 184.5, W, H, UI.page); r.rect(0, 184.5, W, 1.2, COAL);
    if (this.mode === 'pick') this.drawPick(r); else this.drawShow(r);
    if (this.pop) this.drawPop(r);
  },
  drawBoard(r) {
    const { score, half, n } = this.board, th = this.M.teams[1].name, last = half === 3 ? N.golden : this.M.perHalf, k = Math.min(last, n + 1);
    panel(r, 6, 4, 154, 16, { tone: WHITE, edge: COAL, cut: 6 });
    slab(r, 8.5, 4.5, 4, 15, accent(), { l: 3, rt: 3 }); r.text('You', 17, 8, { bold: true, size: 8.6 });
    r.rect(46, 4.4, 40, 15.2, COAL); r.text(`${score[0]} - ${score[1]}`, 66, 6.6, { c: WHITE, bold: true, size: 10.4, align: 'center' });
    r.text(th, 91, 8, { bold: true, size: 8.2, max: 60 }); slab(r, 154.5, 4.5, 4, 15, OPP, { l: 3, rt: 3 });
    panel(r, 164, 4, 82, 16, { tone: COAL, edge: null, cut: 6 });
    r.text(half === 3 ? 'Golden goal' : half === 1 ? '1st half' : '2nd half', 171, 7.8, { c: WHITE, size: 7.8, bold: true, max: 44 }); r.text(`${k} / ${last}`, 239, 7.8, { c: k >= last - 1 ? D.gold : D.dim, size: 7.8, bold: true, align: 'right' });
    for (const b of TOP) button(r, b, b.id === 'speed' ? `x${this.speed}` : b.label, { size: 7.8, on: b.id === 'speed' && this.speed > 1 });
  },
  // rings around the men who can get the ball, the way it takes, and the men between ball and goal
  drawAids(r) {
    const { ctx } = r, P = this.M.play, st = this.stage, at = (p) => { const q = st.spot(p); return [px(q.x), py(q.y) + 8]; }, k = enter(this.t - this.t0 - 0.55, 0.3);
    if (k <= 0) return;
    const ring = (p, color, on, wide = 9) => { const [x, y] = at(p); ctx.beginPath(); ctx.ellipse(x, y, wide, wide * 0.42, 0, 0, 7); ctx.strokeStyle = color; ctx.lineWidth = on ? 2.4 : 1.2; ctx.stroke(); if (on) { ctx.globalAlpha *= 0.28; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = k; } };
    ctx.save(); ctx.globalAlpha = k;
    const passing = this.attack ? this.act !== 'shoot' : true, [cx, cy] = at(P.car);
    for (const m of P.mates) {
      const on = this.attack && this.to === m && (this.act === 'pass' || this.act === 'wall'), c = m.marker ? '#ffd24a' : '#8dffb4';
      if (on) { const [x, y] = at(m.p); ctx.setLineDash([5, 3.4]); ctx.lineDashOffset = reduced() ? 0 : -this.t * 16; ctx.strokeStyle = c; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); if (m.marker) ring(m.marker, '#ff6a5a', false); }
      if (passing) ring(m.p, c, on);
    }
    if (this.attack && this.act === 'shoot') { ctx.setLineDash([5, 3.4]); ctx.lineDashOffset = reduced() ? 0 : -this.t * 22; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px(100), py(16)); ctx.stroke(); ctx.setLineDash([]); }
    if (!this.attack || this.act === 'shoot') for (const p of P.guards) ring(p, this.attack ? '#ff6a5a' : '#ffffff', false);
    ring(P.car, '#ffffff', true, 10); ring(P.ch, this.attack ? '#ff6a5a' : '#ffffff', !this.attack, 9);
    ctx.restore();
  },

  man(r, p, x, y, home, right = false) { // face, name and what his numbers add to a card
    const { ctx } = r, w = 100, side = home === this.attack ? 'a' : 'd';
    ctx.save();
    panel(r, x, y, w, 66, { tone: WHITE, edge: LINE, cut: 5, shadow: 1.4 });
    r.rect(x + 4, y + 4, 27, 27, home ? UI.blush : '#d5e2f1'); face(r, lookOf(p.who), home ? (p.pos === 'GK' ? keeperKit() : homeKit()) : OPP, x + 4, y + 4, 27, 27, { s: 0.225, flip: right });
    r.text(name(p), x + 35, y + 3.6, { bold: true, size: 8.4, max: w - 40 });
    posTag(r, p.pos, x + 35, y + 14.4, { w: 15, h: 8, size: 6.8 }); r.text(p.style, x + 55, y + 15, { c: C.dim, size: 6.8, max: w - 56 });
    gauge(r, x + 35, y + 26.2, 36, 3, p.guts / p.maxGuts, UI.green); r.text(`${p.guts} Guts`, x + w - 4, y + 23.8, { c: C.dim, size: 6.4, align: 'right' });
    'SPT'.split('').forEach((f, i) => { const X = x + 5 + i * 31, v = p.b[(side === 'a' ? { S: 'dri', P: 'sho', T: 'pas' } : { S: 'tac', P: 'blk', T: 'int' })[f]]; r.rect(X, y + 36, 29, 18, FAMILY[f].color); r.text(`+${v}`, X + 14.5, y + 36.6, { c: WHITE, bold: true, size: 9.4, align: 'center' }); r.text(NAME[side][f], X + 14.5, y + 47, { c: WHITE, size: 5.8, align: 'center', max: 27 }); });
    r.text(`Draw ${p.draw.length}   Discard ${p.disc.length}`, x + 5, y + 56.4, { c: C.dim, size: 6.2 });
    ctx.restore();
  },
  story() { // one line on what is going on, and one on what can be done about it
    const P = this.M.play, z = P.z, mate = this.to, zone = ZONE[z];
    if (!this.attack) return [`${name(P.car)} has the ball in ${z === 4 ? 'your penalty box' : z === 3 ? 'your third' : z === 2 ? 'midfield' : 'their own third'}`, z <= 1 ? 'He cannot shoot from there' : z === 2 ? 'He has to dribble before he can shoot' : `He can shoot${P.guards.length ? `, ${name(P.guards[0])} covers the goal` : ', nobody covers the goal'}`];
    const free = P.mates.filter((m) => !m.marker && !m.back).length;
    if (this.stuck) return [`You are in your ${zone}`, 'Nothing but shots, too far out: hit it away'];
    if (!this.sel.length) return [`Your ball in ${z === 4 ? 'their penalty box' : z === 3 ? 'their third' : z === 1 ? 'your own third' : 'midfield'}`, `${free ? `${free} open ahead or level` : 'Nobody open ahead'}${z >= 3 ? `, ${P.guards.length || 'no'} blocker${P.guards.length === 1 ? '' : 's'}` : ''}`];
    const { runs } = parts(this.plan), first = runs.length ? `Dribble${runs.length > 1 ? ` x${runs.length}` : ''}` : '', end = this.act === 'shoot' ? 'shoot' : this.act === 'wall' ? `1-2 with ${name(mate.p)}` : this.act === 'pass' ? `pass to ${name(mate.p)}` : 'keep the ball';
    const text = first ? `${first}, then ${end}` : end[0].toUpperCase() + end.slice(1);
    return [text, this.act === 'pass' || this.act === 'wall' ? (mate.marker ? `${name(mate.p)} is marked by ${name(mate.marker)}` : `${name(mate.p)} is open${mate.back ? ', behind you' : ''}`) : this.act === 'shoot' ? (P.guards.length && z >= 3 ? `${name(P.guards[0])} stands in the way` : 'Only the keeper behind him') : ''];
  },
  // the odds shown are those of the match: against a man with no answer, and against the one card of his that you see
  chances() {
    const { M } = this, P = M.play;
    if (this.attack) {
      if (this.why() || this.stuck) return [];
      const K = keeperOf(M.teams[1]), good = this.act === 'shoot' ? ['goal'] : this.act === 'wall' ? ['wall'] : this.act ? ['pass'] : ['keep'], word = { shoot: 'Goal', pass: 'Arrives', wall: 'Works' }[this.act] ?? 'Past him';
      const at = (d) => total(outlook(P, this.plan, d, K), ...good), seen = P.seen.ch;
      return [[`${word}, unopposed`, at([])], ...(seen ? [[`If he plays his ${powerOf(P.ch, seen, 'd')}`, at([seen])]] : [])];
    }
    const s = P.seen.car, mine = s && this.sel.filter((c) => c.fam === s.fam).sort((a, b) => powerOf(P.ch, b, 'd') - powerOf(P.ch, a, 'd'));
    if (!s || !this.sel.length) return [];
    if (!mine.length) return [[`No answer to his ${wordOf(s, 'a')}`, null]];
    const a = powerOf(P.car, s, 'a') + (s.fam === 'P' ? P.car.setup : 0), d0 = powerOf(P.ch, mine[0], 'd'), d = d0 + (mine.length > 1 && chance(a - d0) > 0.5 ? N.support : 0);
    return [[`You stop his ${wordOf(s, 'a')}`, 1 - chance(a - d)]];
  },
  drawPick(r) {
    const { ctx } = r, P = this.M.play, age = this.t - this.t0, [one, two] = this.story(), home = this.attack, seen = home ? P.seen.ch : P.seen.car, why = this.why(), side = home ? 'a' : 'd';
    // the line above the cards
    const tw = 66; slab(r, 0, 185.7, tw, 14.6, home ? TONE.you() : TONE.them, { rt: 5 });
    r.text(home ? 'Your ball' : 'Defend', 8, 188.4, { c: WHITE, bold: true, size: 9 });
    const w1 = r.text(one, tw + 6, 188.7, { bold: true, size: 8.4, measure: true, max: 200 }), odd = this.note && this.t - this.noteAt < 2;
    r.text(odd ? this.note : two, tw + 14 + w1, 189, { c: odd ? C.red : C.dim, size: 7.8, bold: !!odd, max: 300 - w1 });
    this.man(r, this.me, 5, 202, true);
    // hand
    const B = this.boxes();
    this.hand.forEach((c, i) => {
      const k = pop(age - 0.12 - i * 0.07, 0.3), b = B[i], on = this.sel.includes(c), fresh = k < 1;
      if (age < 0.12 + i * 0.07) return;
      const far = home && c.fam === 'P' && !c.long && (P.z === 1 || (P.z === 2 && !this.sel.some((q) => q.fam === 'S'))), plus = home && c.fam !== 'S' && this.sel.some((q) => q.fam === 'S') ? (this.sel.some((q) => q.fam === 'S' && q.guts && this.me.guts >= q.guts) ? N.runSkill : N.run) : 0;
      ctx.save(); if (fresh) { ctx.translate(0, (1 - k) * 40); }
      drawCard(r, c, this.me, side, b, { lit: this.focus === i, on, off: far, plus: plus + (home && c.fam === 'P' ? this.me.setup : 0), name: `hand ${c.uid}` });
      ctx.restore();
    });
    // the man on the other side and the one card he shows
    const X = 376;
    r.text(name(this.it), X, 187.6, { bold: true, size: 8, max: 62, c: C.blue }); r.text(`${this.it.pos}, holds ${this.it.hand.length}`, W - 6, 188.4, { c: C.dim, size: 6.8, align: 'right' });
    if (seen) { const k = clamp01((age - 0.35) / 0.35), b = { x: X, y: 200, w: 20, h: 27 }; turning(r, k, b, () => cardBack(r, b.x, b.y, b.w, b.h, false), () => { panel(r, b.x, b.y, b.w, b.h, { tone: FAMILY[seen.fam].color, edge: COAL, cut: 3, shadow: 1.6 }); r.text(powerOf(this.it, seen, home ? 'd' : 'a'), b.x + 10, b.y + 7, { c: WHITE, bold: true, size: 12, align: 'center' }); }); }
    const L = this.chances();
    if (this.stuck) r.text('Only shots in hand', X + 25, 208, { size: 7.4, c: C.dim });
    else if (L.length) L.forEach(([t, v], i) => { const y = 200.5 + i * 13.5; r.text(t, X + 25, y, { size: 6.8, c: C.dim, max: 53 }); if (v !== null) r.text(pct(v), W - 5, y - 1.5, { size: 10, bold: true, align: 'right', c: v >= 0.5 ? C.green : v >= 0.25 ? C.gold : C.red }); });
    else { r.text('He shows you', X + 25, 201, { size: 6.8, c: C.dim }); if (seen) r.text(seen.guts && seen.side === (home ? 'd' : 'a') ? seen.name : wordOf(seen, home ? 'd' : 'a'), X + 25, 210.5, { size: 8.4, bold: true, max: 72 }); }
    if (this.showModes) for (const m of MODES) tab(r, m, m.act === 'wall' ? '1-2' : 'Pass', { on: this.act === m.act });
    else { const h = habitOf(this.M, home ? 0 : 1), t = home ? (h ? `They expect ${LIKE[h.kind]}` : `Up to ${this.limit} cards`) : h ? `He likes ${LIKE[h.kind]}` : `${this.limit} ${this.limit === 1 ? 'card' : 'cards'} here${P.late ? ', you come late' : ''}`; r.text(t, X, 233, { size: 7.4, c: home && h ? C.red : C.text, bold: !!h, max: 98 }); }
    button(r, GO, this.stuck ? 'Hit it away' : why && this.sel.length ? why : home ? (this.sel.length ? 'Play it' : 'Choose cards') : this.sel.length ? `Defend (${this.sel.length} of ${this.limit})` : 'Choose cards', { primary: !why, disabled: !!why, focus: this.focus >= this.hand.length, size: 9, name: 'go' });
  },

  // ---- the duel on the table ----
  words() {
    const e = this.e, us = this.side === 0, car = name(this.M.play.car), ch = name(this.M.play.ch);
    if (!e) return ['Cards on the table', ''];
    if (e.t === 'clash') {
      const a = wordOf(e.card, 'a'), what = e.skill ? e.card.name : e.kind === 'wall' ? '1-2' : e.kind === 'pass' ? 'Pass' : a;
      if (!e.defs.length) return [what, { dribble: 'Nobody tackles', shoot: 'Nobody blocks', pass: 'Nobody goes for the pass', wall: 'Nobody goes for the pass' }[e.kind]];
      const head = `${what} against ${e.dskill?.name ?? (e.pair ? 'two Intercepts' : wordOf(e.defs[0], 'd'))}`;
      if (!this.shown) return [head, e.defs.length > 1 && !e.pair ? 'A second card helps: +2' : ''];
      const more = this.ev[this.i + 1]?.t === 'clash';
      return [head, e.win ? { dribble: `${car} is past him`, shoot: 'Through the Block', pass: 'Past the Intercept', wall: 'Past the Intercept' }[e.kind] : e.kind === 'dribble' ? `${ch} takes the ball` : more ? 'Stopped, but he tries again' : e.kind === 'shoot' ? 'Blocked' : 'Cut out'];
    }
    if (e.t === 'dodge') return ['Round the Block', `${car} leaves a Block standing`];
    if (e.t === 'partner') return [`${name(e.who)} plays it back`, e.hit ? 'A Technique card: +2' : 'No Technique card: no help'];
    if (e.t === 'away') return [e.act === 'shoot' ? `Shot with Power ${e.w}` : `Pass with Power ${e.w}`, [e.spare ? `spare card +${e.spare}` : '', e.touched ? 'touched -2' : '', e.range ? `distance ${e.range}` : ''].filter(Boolean).join(', ')];
    if (e.t === 'flip') return [e.role === 'guard' ? `${name(e.who)} throws himself in` : `${name(e.who)} marks him`, !this.shown ? (e.hit ? 'The right card' : 'Not his card: counts 2') : e.role === 'guard' ? (e.win ? (e.close ? 'Touched: Power -2' : 'Clean through') : 'Blocked') : e.win ? 'The pass gets there' : 'Cut out'];
    if (e.t === 'keeper') return [`${name(e.who)} ${e.skill ? `uses ${e.skill.name}` : e.hand === 'cat' ? 'goes to catch it' : 'goes to punch it'}`, !this.shown ? '' : e.win ? 'Goal' : e.hand === 'cat' ? 'Held' : 'Punched away'];
    const say = { goal: us ? `${name(e.car)} scores` : `${name(e.car)} scores for them`, pass: `${name(e.to ?? e.car)} has the ball${e.open ? ', and time' : ''}`, wall: `${name(e.car)} is through, and has time`, keep: `${name(e.car)} keeps the ball`, block: `${name(e.by ?? e.car)} has the ball`, save: 'The keeper has the ball', wide: 'Wide', rebound: `The rebound falls to ${name(e.to ?? e.car)}`, lost: e.how === 'clear' ? 'Hit away' : `${name(e.by ?? e.car)} wins the ball${e.counter ? ': counter attack' : ''}` }[e.out];
    return [say, e.stop === 'half' ? 'Half time: 40% Guts back' : e.stop === 'golden' ? 'Level after 20 plays: golden goal, 4 plays' : e.stop === 'mercy' ? 'Four goals ahead: the referee ends it' : e.over ? 'Full time' : ''];
  },
  drawShow(r) {
    const { ctx } = r, e = this.e, flipK = this.i < 0 ? clamp01((this.et - 0.25) / 0.45) : 1, [head, sub] = this.words();
    // the chosen cards of both, yours at the left
    this.pair.forEach(({ p, cards }, s) => {
      const side = s === this.side ? 'a' : 'd', w = 39, h = 52.3;
      cards.map((c, i) => [c, i]).sort(([a], [b]) => this.lit.has(a.uid) - this.lit.has(b.uid)).forEach(([c, i]) => {
        const x = s === 0 ? 6 + i * (w + 4.5) : W - 6 - w - i * (w + 4.5), on = this.lit.has(c.uid), lift = spring(`show ${s} ${c.uid}`, on ? 1 : 0, { settle: 0.2 }), b = { x, y: 206 - 5 * lift, w, h };
        turning(r, reduced() ? 1 : flipK, b, () => cardBack(r, b.x, b.y, w, h, s === 0), () => drawCard(r, c, p, side, b, { spent: this.gone.has(c.uid) && !on, on: on && !this.shown }));
      });
      if (!cards.length) r.text('No card', s === 0 ? 10 : W - 10, 226, { c: FAINT, size: 7.4, align: s === 0 ? 'left' : 'right' });
    });
    [['You', 0], [this.M.teams[1].name, 1]].forEach(([t, s]) => r.text(`${t}: ${this.side === s ? 'attack' : 'defence'}`, s === 0 ? 7 : W - 7, 190, { c: s === 0 ? inkYou() : C.blue, bold: true, size: 7.6, align: s === 0 ? 'left' : 'right', max: 120 }));
    if (e?.t === 'end') { this.drawEnd(r, e, head, sub); return; }
    const mid = 240;
    r.text(head, mid, 189, { bold: true, size: 9.4, align: 'center', max: 210 });
    if (!e) return;
    const flips = e.t === 'flip' || e.t === 'partner' ? [{ c: e.card, best: true }] : e.t === 'keeper' ? e.two : null;
    if (e.p !== undefined && (e.t === 'keeper' || e.t === 'flip' || e.defs.length)) {
      const mine = this.side === 0 ? e.p : 1 - e.p, L = this.side === 0 ? e.a : e.d, R = this.side === 0 ? e.d : e.a, k = clamp01(this.et / this.wait), off = flips ? (this.side === 0 ? -1 : 1) * (flips.length > 1 ? 24 : 12) : 0, wide = flips ? 104 : 124, bar = { x: mid + off - wide / 2, y: 234, w: wide, h: 7 };
      r.text(L, mid - 46 + off, 200, { c: inkYou(), bold: true, size: 21, align: 'center' }); r.text(R, mid + 46 + off, 200, { c: C.blue, bold: true, size: 21, align: 'center' });
      r.text(pct(mine), mid + off, 203, { bold: true, size: 13.5, align: 'center' }); r.text('your chance', mid + off, 219.5, { c: C.dim, size: 6.6, align: 'center' });
      // the ball rolls along the bar and comes to rest on the side that wins
      r.rect(bar.x - 1, bar.y - 1, bar.w + 2, bar.h + 2, COAL); r.rect(bar.x, bar.y, bar.w * mine, bar.h, UI.main); r.rect(bar.x + bar.w * mine, bar.y, bar.w * (1 - mine), bar.h, '#416f9f');
      const swing = reduced() || mine === 0 || mine === 1 ? 0 : (1 - k) ** 1.6 * Math.sin(k * 15 + this.i) * 0.62, pos = this.shown ? this.rest : clamp01(Math.abs(((this.rest + swing + 2) % 2) - 0) > 1 ? 2 - ((this.rest + swing + 2) % 2) : (this.rest + swing + 2) % 2);
      football(r, bar.x + 4 + (bar.w - 8) * pos, bar.y + bar.h / 2, 5.4, pos * 9);
      if (this.shown) { const won = this.side === 0 ? e.win : !e.win; r.text(sub, mid + off, 247, { c: won ? C.green : C.red, bold: true, size: 11, align: 'center', max: 200 }); } else if (sub) r.text(sub, mid + off, 248, { c: C.dim, size: 7.6, align: 'center' });
    } else { const k = pop(this.et, 0.25); display(r, sub, mid, 214, 14 * k, { align: 'center', max: 200 }); }
    if (flips) flips.forEach((q, i) => {
      const own = e.t === 'partner' ? this.side : 1 - this.side, w = 32, h = 43, n = flips.length, x = own === 0 ? 137 + i * 34 : 343 - w - (n - 1 - i) * 34, b = { x, y: 198, w, h }, k = reduced() ? 1 : clamp01((this.et - 0.05 - i * 0.14) / 0.3), p = e.who;
      if (e.t === 'partner') b.y = 238 - h + 24;
      const miss = !q.c.hand && !e.hit;
      turning(r, k, b, () => cardBack(r, b.x, b.y, w, h, own === 0), () => drawCard(r, q.c, p, e.t === 'partner' ? 'a' : 'd', b, { spent: n > 1 && !q.best && this.et > 0.6, off: miss, counts: miss && e.d !== undefined ? e.d : null }));
    });
  },
  drawEnd(r, e, head, sub) {
    const goal = e.out === 'goal', us = this.side === 0, k = pop(this.et, 0.3), good = us ? ['goal', 'pass', 'wall', 'keep', 'rebound'].includes(e.out) : ['save', 'block', 'lost', 'wide'].includes(e.out);
    if (goal) { r.ctx.save(); r.ctx.translate(240, 0); r.ctx.scale(k, 1); r.ctx.translate(-240, 0); banner(r, us ? 'Goal!' : 'Goal against you', us ? 200 : 158, 192, 30, { color: us ? UI.main : '#416f9f', max: 180 }); r.ctx.restore(); r.text(head, 240, 236, { bold: true, size: 9.4, align: 'center', max: 220 }); } else r.text(head, 240, 210, { bold: true, size: 13, align: 'center', max: 210, c: good ? C.green : C.red });
    if (sub) chip(r, sub, 240, goal ? 250 : 236, { color: UI.sun, align: 'center', h: 13, size: 8.4 });
  },

  drawOver(r) {
    const { M } = this, [a, b] = M.score, won = a > b, k = enter(this.t - this.t0, 0.5), [S, T] = M.stats;
    page(r, won ? UI.main : '#416f9f');
    display(r, won ? 'You win' : a < b ? 'You lose' : 'Draw', 240, 14, 34 * (0.8 + 0.2 * k), { align: 'center', fill: won ? UI.main : a < b ? '#416f9f' : COAL });
    display(r, `${a} - ${b}`, 240, 52, 40, { align: 'center' }); r.text(`You against ${M.teams[1].name}`, 240, 98, { c: C.dim, size: 8.4, align: 'center' });
    if (a === b) r.text('In the real mode this goes to a penalty shoot-out', 240, 110, { c: C.text, size: 8, align: 'center' });
    [['Shots', S.shots, T.shots], ['Passes', S.passes, T.passes], ['Dribbles', S.dribbles, T.dribbles], ['Balls won', S.won, T.won]].forEach(([t, x, y], i) => { const Y = 126 + i * 14; r.text(x, 178, Y, { bold: true, size: 10, align: 'right', c: inkYou() }); r.text(t, 240, Y + 0.6, { size: 8.4, align: 'center', c: C.dim }); r.text(y, 302, Y, { bold: true, size: 10, c: C.blue }); });
    M.goals.forEach((q, i) => { if (i < 7) r.text(`${q.half === 3 ? 'Golden goal' : `${q.half === 1 ? '1st' : '2nd'} half, play ${q.n}`}: ${q.who}`, q.side === 0 ? 14 : W - 14, 126 + i * 12, { size: 7.8, align: q.side === 0 ? 'left' : 'right', c: q.side === 0 ? inkYou() : C.blue, max: 140 }); });
    button(r, { x: 176, y: 236, w: 128, h: 24 }, 'Play again', { primary: true, focus: true, size: 11 });
  },

  drawPop(r) {
    const p = this.pop, k = enter(this.t - p.t, 0.18);
    veil(r, k);
    popup(r, WIN.x, WIN.y, WIN.w, WIN.h, k, () => {
      button(r, CLOSE, 'Close', { size: 8 });
      if (p.id === 'decks') this.drawDecks(r, p); else this.drawRules(r, p);
    });
  },
  drawDecks(r, p) {
    r.text('Decks', 26, 17, { bold: true, size: 13 }); r.text('Grey cards lie on the discard pile. Tap a name to see another player.', 72, 21, { c: C.dim, size: 7.8, max: 300 });
    ROWS.forEach(([k, y], s) => {
      const T = this.M.teams[s], q = T.men[p[k]], gk = q.pos === 'GK';
      T.men.forEach((m, i) => tab(r, { x: 24 + i * 87, y, w: 84, h: 14 }, `${m.pos} ${name(m)}`, { on: i === p[k] }));
      r.text(gk ? `Flips two cards at every shot, the better one counts. Catch +${q.b.cat}, Punch +${q.b.pun}. ${q.guts} of ${q.maxGuts} Guts` : `${q.style}. Attack: Dribble +${q.b.dri}, Shoot +${q.b.sho}, Pass +${q.b.pas}. Defence: Tackle +${q.b.tac}, Block +${q.b.blk}, Intercept +${q.b.int}. ${q.guts} of ${q.maxGuts} Guts`, 26, y + 17.5, { size: 7.4, c: C.dim, max: 420 });
      const side = this.attack === (s === 0) ? 'a' : 'd', list = q.deck.slice().sort((a, b) => 'SPT'.indexOf(a.fam) - 'SPT'.indexOf(b.fam) || (b[side] ?? b.v) - (a[side] ?? a.v));
      list.forEach((c, i) => { const w = 44; drawCard(r, c, q, !gk && c.guts ? c.side : side, { x: 24 + i * (w + 4), y: y + 28, w, h: 59 }, { spent: q.disc.includes(c), bare: true }); });
    });
  },
  drawRules(r, p) {
    const { title, lines } = RULES[p.page];
    r.text(title, 26, 17, { bold: true, size: 13 }); r.text(`${p.page + 1} of 3`, 376, 20, { c: C.dim, size: 7.8, align: 'right' });
    lines.forEach(([a, b], i) => { const y = 44 + i * 32; r.rect(26, y, 2.4, 24, UI.main); r.text(a, 34, y - 0.5, { bold: true, size: 9.4 }); r.wrap(b, 116).forEach((t, j) => r.text(t, 34, y + 11 + j * 9, { size: 7.8, c: C.dim, max: 414 })); });
    r.text(p.page < 2 ? 'Tap for more' : 'Tap to close', 240, 243, { c: UI.main, bold: true, size: 8.4, align: 'center' });
  },
};
const inkYou = () => TONE.you();
const WIN = { x: 12, y: 8, w: 456, h: 254 }, CLOSE = { x: 402, y: 15, w: 52, h: 16 }, ROWS = [['a', 38], ['b', 146]];
const RULES = [
  { title: 'One play', lines: [
    ['Both sides choose, then turn over together', 'With the ball you may play up to 3 cards. Without it 1 in their own third, 2 in midfield, 3 near your goal.'],
    ['Every card has two sides', 'Speed is Dribble or Tackle, Power is Shoot or Block, Technique is Pass or Intercept. The same colour stops the same colour.'],
    ['Power decides the odds', 'Equal Power gives the attack 45%. Every point more or less is worth 15%.'],
    ['One card of his is always shown', 'He really holds it, but he may not play it. He sees one of yours as well.'],
    ['After every play', 'Used cards go to the discard pile. Lose the ball and both sides drop their hands.'],
  ] },
  { title: 'With the ball', lines: [
    ['Dribble', 'Takes you one third up the pitch and gives the next card +2. Every dribble has to succeed. If nobody tackles, you also get round one Block.'],
    ['Pass', 'Choose a man on the pitch: green rings are open, yellow ones are marked. He starts with 5 new cards. An open man meets a defender who plays 1 card less.'],
    ['1-2', 'Needs a 1-2 card. You keep the ball and move up. Your partner turns over a card: Technique gives +2.'],
    ['Shoot', 'From their third, or after a dribble from midfield. Two Shoot cards are one shot with a second try, not two shots.'],
    ['Keep the ball too long', 'and you draw only 2 cards a play instead of 5.'],
  ] },
  { title: 'Without the ball', lines: [
    ['Two cards of one kind', 'The second one helps with +2 if the first is not enough. Two Intercepts also stop a dribble, at -2.'],
    ['The others help by themselves', 'A marker or a blocker turns over the top card of his own deck. The wrong kind counts 2.'],
    ['Your keeper turns over two', 'and uses the better one. A shot that has beaten a Block has lost 2 Power.'],
    ['Skills cost Guts', 'and lose 1 Power every time they are used again. Win the ball with a defensive skill and you start a counter attack.'],
    ['They learn', 'Do the same thing again and again and they will expect it.'],
  ] },
];
