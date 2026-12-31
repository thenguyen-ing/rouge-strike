// Part of the match screen (screens_match.js). The lower third in every mode (drawBottom picks one), made of draw_plates.js.
import { shortName } from '../../data/nations.js';
import { isTouch, modeOf } from '../device.js';
import { keyText } from '../keys.js';
import { view } from '../renderer.js';
import { statGrid, boxTag, fmt } from '../common.js';
import { passing } from '../../data/stats.js';
import { UI, C, D, COAL, WHITE, LINE, FAINT, inkOf, sent, slab } from '../theme.js';
import { chip, sideTone } from '../chrome.js';
import { drawOutcome, drawHalfTime } from '../match_hud.js';
import { SKILLS, skillOf } from '../../data/skills.js';
import { TALKS } from '../../data/talks.js';
import { getTell, INTENT_TEXT, idealFor, inBox, isLob, saveStat, wallEnd, wallHeight } from '../../engine/match.js';
import { aggOf } from '../../engine/rules.js';
import { dist } from '../../engine/field.js';
import { estimateAttack, estimateDefense, statsUsed, STAT_NAME } from '../../engine/preview.js';
import { TENDENCIES } from '../../data/tactics.js';
import { drawCloseUp } from '../shot_anim.js';
import { iconTile } from '../icons.js';
import { tip, skillTip } from '../tips.js';
import { inSight } from '../../engine/arena.js';
import { coachText, pct, pctColor, SET_HELP, SHORT, RECV_HELP, HOLD_HELP, SAVE_HELP, viewNote, PLATE_Y, INFO_Y, DUEL_Y } from './words.js';

export const drawPanels = {
  drawTalks(r) {
    this.back(r, '{back}: no plan');
    this.list.draw(r, ({ talk }, b, sel) => {
      r.text(talk.name, b.x + 6, b.y + 4, { c: sel ? WHITE : C.text, size: 10, bold: true, max: b.w - 12 });
      const good = r.wrap(talk.good, 38).slice(0, 2);
      good.forEach((l, i) => r.text(l, b.x + 6, b.y + 17 + i * 8, { c: sel ? D.green : C.green, size: 7, bold: true, max: b.w - 12 }));
      r.text(talk.bad, b.x + 6, b.y + 18 + good.length * 8, { c: sel ? D.red : C.red, size: 7, bold: true, max: b.w - 12 });
    });
  },

  drawBottom(g, r) {
    const m = g.m, { mode } = this;
    this.pair = null;
    if (mode === 'field') return this.drawFieldPanels(g, r);
    if (mode === 'ready') return this.drawReady(g, r);
    if (mode === 'kick') return this.drawKick(g, r);
    if (mode === 'atk' || mode === 'skill') return this.drawAtkPanels(g, r);
    if (mode === 'def') return this.drawDefPanels(g, r);
    if (mode === 'save') return this.drawSavePanels(g, r);
    if (mode === 'aim') return this.drawAimPanels(g, r);
    if (mode === 'wallpick') return this.drawWallPanels(g, r);
    if (mode === 'result') {
      if (this.suspense) { drawCloseUp(r, this.an, this.over, this.t); return null; }
      const n = this.news?.res === this.an?.res ? this.news : null;
      if (!n) { this.floor(r, PLATE_Y); return null; }
      const goal = n.res.goal ? `${m.score.home} - ${m.score.away}` : null;
      drawOutcome(r, n, this.t - n.at, { lines: n.res.foul ? [] : m.last?.lines, score: goal, y: PLATE_Y }); // (a card is shown in its cutscene)
      return null;
    }
    // half time: the score takes over
    const talk = mode === 'talk', theirs = TALKS[m.away.talk];
    drawHalfTime(r, m, this.t - (this.halfAt ?? this.t));
    if (this.watching) return null; // a spectator sees the score, and the AI goes on by itself
    this.floor(r, PLATE_Y);
    r.text(talk ? 'Choose a plan' : 'Second half to come', view.l + 12, 191, { size: 16, bold: true });
    const note = talk ? (theirs ? `They play: ${theirs.name}. ${theirs.good}. ${theirs.bad}.` : 'For the second half only.') : 'Everyone recovers Guts. Your coach is ready again. They kick off.';
    r.text(note, view.r - 12, 197, { c: C.dim, align: 'right', max: view.r - view.l - (talk ? 160 : 210) });
    if (talk) this.drawTalks(r); else this.drawCards(r);
    return null;
  },

  inspected(g) {
    const m = g.m, F = m.f;
    if (this.inspect) return { ...this.inspect, locked: true };
    if (this.onPitch(this.mouse)) {
      const at = this.sceneAt(this.mouse), best = this.playerAt(g, at.x, at.y);
      if (best) return best;
    }
    if (m.poss === 'home') {
      const car = F.p.home[m.carrier];
      let b = null;
      F.p.away.forEach((pl, i) => { const d = dist(pl, car); if (!b || d < b.d) b = { side: 'away', idx: i, d }; });
      return b;
    }
    return { side: 'away', idx: m.carrier };
  },

  drawFieldPanels(g, r) {
    const m = g.m, home = m.poss === 'home', ctrl = m.home.field[m.f.ctrl];
    const ins = this.inspected(g), p = m[ins.side].field[ins.idx], mate = ins.side === 'home';
    // the stat that counts when these two meet: dribbling for the man on the ball, tackling (a keeper: his better hand) for the other
    const key = (q, ball) => (q.stats.cat > 0 ? saveStat(q) : ball ? 'dri' : 'tac'), num = (q, ball) => { const k = key(q, ball); return [STAT_NAME[k], q.masked ? '?' : fmt(q.stats[k])]; };
    const L = { p: ctrl, tag: ctrl.role, stat: num(ctrl, home) }, R = { p, tag: `${p.role}${mate ? ', yours' : ''}`, stat: num(p, !home && ins.idx === m.carrier) };
    this.pair = { L, R };
    this.plates(r, L, R);
    const side = (q, x) => {
      statGrid(r, q, x, 213, 148, { compact: true });
      const t = TENDENCIES[q.tendency] || TENDENCIES.balanced;
      r.text(`${q.guts}/${q.maxGuts} guts`, x, 241, { size: 8, bold: true, c: q.guts < q.maxGuts * 0.3 ? C.red : C.text });
      r.text(q.pos === 'GK' ? 'Keeper' : t.name, x + 60, 241, { c: C.dim, size: 8 });
      const agg = aggOf(q);
      if (q.pos !== 'GK' && (agg >= 1.2 || agg <= 0.7)) r.text(agg >= 1.2 ? 'Rough' : 'Clean', x + 104, 241, { c: agg >= 1.2 ? C.red : C.green, size: 8 });
      if (q.pos !== 'GK') tip(r, `ten_${t.id}`, x + 60, 240, 40, 11);
      if (q.masked) { r.text('Skills unknown', x, 253, { c: C.dim, size: 8 }); return; }
      if (!q.skills.length) r.text('No skills', x, 253, { c: FAINT, size: 8 });
      let sx = x; // icon and name; only the icons when he knows many
      for (const id of q.skills) {
        const s = skillOf(q, id);
        iconTile(r, id, sx, 252, 12, s.color, { tip: false });
        const w = q.skills.length > 2 || q.box ? 0 : r.text(s.name, sx + 15, 253.5, { size: 8, measure: true, max: 56 });
        tip(r, skillTip(q, id), sx, 252, w ? w + 15 : 12, 12);
        sx += w ? w + 21 : 15;
      }
      if (q.box) boxTag(r, q, q.skills.length ? sx + 2 : x + 40, 253, { max: x + 146 - sx });
    };
    side(ctrl, view.l + 10);
    side(p, view.r - 152);
    r.rect(166, 215, 1, 48, LINE);
    r.rect(318, 215, 1, 48, LINE);
    const tips = isTouch() ? [['2 fingers', home ? 'Pass, shoot, skill' : 'Next defender'], ['Tap', home ? 'Run there' : 'Run, or take a man'], ['Drag', 'He follows'], ['Score', 'Tap it to pause'], ['Names', 'Hold for all stats']] : home ? [['{menu}', 'Pass, shoot, skill'], ['Arrows', 'Run with the ball'], ['{prev} {next}', 'Look at players'], ['{stats}', 'Hold for all stats'], ['{pause}', 'Pause']]
      : [['{ok}', 'Switch defender'], ['Arrows', 'Close him down'], ['{prev} {next}', 'Look at players'], ['{stats}', 'Hold for all stats'], ['{pause}', 'Pause']];
    tips.forEach(([key, t], i) => {
      const k = key === 'Arrows' && modeOf() === 'pad' ? 'Stick' : keyText(key), y = 212 + i * 11, w = k.length * 4.3 + 7;
      chip(r, '', 174, y, { color: i ? UI.deep : UI.main, w, h: 10 });
      r.text(k, 174 + w / 2, y + 0.8, { c: i ? C.text : UI.onMain, size: 7.5, bold: true, align: 'center' });
      const x = isTouch() ? 224 : 212;
      r.text(t, x, y + 0.8, { size: 8, bold: !i, max: 314 - x });
    });
  },

  drawAtkPanels(g, r) {
    const m = g.m, it = this.list.cur, c = m.home.field[m.carrier];
    let e = null;
    if (it && !it.disabled) {
      const key = `${this.mode}${it.id}`;
      if (!this.est || this.est.key !== key) {
        let choice = null;
        if ((m.recv || m.set) && this.mode === 'atk' && it.cmd) choice = { cmd: it.cmd, skillId: it.skillId };
        else if (this.mode === 'atk' && ['dribble', 'pass', 'long', 'wall', 'shoot'].includes(it.id)) choice = { cmd: it.id };
        else if (this.mode === 'skill') choice = { cmd: it.cmd, skillId: it.id };
        this.est = { key, e: choice ? estimateAttack(m, choice) : null };
      }
      e = this.est.e;
    }
    // a shot is against the keeper as much as against the man in front
    const keeper = e?.shot || (m.recv && m.recv.marker == null) || m.set?.type === 'penalty';
    const them = m.away.field[keeper ? 0 : e?.eng ?? m.recv?.marker ?? m.eng ?? 1];
    this.setPair(r, { p: c, tag: c.role, stats: e?.atkStats, cost: e?.guts.cost }, this.free && !keeper && !e?.eng ? null : { p: them, tag: them.role, stats: keeper && e?.gk ? e.gk.stats : e?.defStats }, true);
    if (this.msg) this.info(r, sent(this.msg));
    else if (e?.shot) {
      const segs = [['Goal', e.goal, UI.green], ...(e.tackled ? [['Tackled', e.tackled, '#d0559c']] : []), ['Blocked', e.blocked, '#5b8fc4'], ['Saved', e.saved + e.rebound, '#8f63d6'], ...(e.cleared ? [['Keeper first', e.cleared, '#d0559c']] : []), ['Wide', e.miss, '#a9a69c']];
      let x = view.l + 10;
      for (const [n, v, col] of segs) { r.rect(x, INFO_Y + 3, 150 * v, 5, col); x += 150 * v; }
      x = view.l + 170;
      const gap = e.tackled ? 6 : 10;
      for (const [n, v, col] of segs) { r.rect(x, INFO_Y + 3, 5, 5, col); x += 8 + r.text(`${n} ${pct(v)}`, x + 8, INFO_Y, { size: 8, bold: n === 'Goal', measure: true }) + gap; }
      const why = viewNote(e.view);
      if (why && x < view.r - 80) r.text(why, view.r - 10, INFO_Y, { c: C.red, size: 8, bold: true, align: 'right', max: view.r - 16 - x });
    } else if (e) this.info(r, it.skill && this.mode === 'skill' ? it.skill.desc : this.helpText(it, m), e.rush ? `Keeper comes out: ${pct(e.rush)}` : e.engName ? '' : 'Nobody marks him', e.rush ? C.gold : C.green);
    else this.info(r, it?.disabled ? sent(it.why || 'NOT AVAILABLE') : this.helpText(it, m));
    this.drawCards(r);
    if (this.mode === 'skill' || this.closable) this.back(r, this.mode === 'skill' ? '{back}: back' : '{menu}: close', DUEL_Y);
  },

  helpText(it, m) {
    if (!it) return '';
    if (m.recv && RECV_HELP[it.id]) return RECV_HELP[it.id];
    if (m.set && SET_HELP[it.id]) return SET_HELP[it.id];
    const o = {
      dribble: 'Run at the defender. Beats TACKLE least often; he may guess your move.',
      pass: 'Pass along the ground. Only opponents in its path can cut it out.',
      long: 'Lob over defenders. Longer range, less accurate, can be cut while the ball is low.',
      wall: this.free ? '1-2: play it off a teammate and run on. In the box the return is a high or a low ball.' : '1-2: give-and-go past the defender. Great against a tackle, weak against an intercept.',
      shoot: 'The closer and the straighter, the harder the shot.',
      skill: 'Special moves cost extra Guts but add big power.',
      coach: m.home.coach ? `${coachText(m.home.coach)} Once per half, takes no turn.` : '',
    };
    return o[it.id] || it.skill?.desc || '';
  },

  drawSavePanels(g, r) {
    const m = g.m, it = this.list.cur, e = it?.e, gk = m.home.field[0], A = m.away.field[m.carrier], S = m.save;
    const hand = it?.choice?.cmd ?? (saveStat(gk) === 'pun' ? 'punch' : 'catch');
    this.setPair(r, { p: gk, tag: 'GK', stats: statsUsed(hand, 'def', { p: gk }), cost: it?.cost }, { p: A, tag: A.role, stats: statsUsed(S.cmd, 'atk', { p: A }) }, true);
    const t = S.skillId ? SKILLS[S.skillId].name : 'Shot on goal', w = t.length * 6 + 20;
    slab(r, view.r - w, DUEL_Y - 20, view.x1 - view.r + w, 20, sideTone(false), { l: 8 });
    r.rect(view.r - w, DUEL_Y - 20, view.x1 - view.r + w, 1, COAL);
    r.text(t, view.r - w + 8, DUEL_Y - 17.5, { c: WHITE, size: 12, bold: true });
    if (this.msg) this.info(r, sent(this.msg));
    else if (it?.disabled) this.info(r, sent(it.why));
    else this.info(r, it?.skill ? it.skill.desc : SAVE_HELP[it?.id] ?? '', e ? `Loose ball ${pct(e.loose)}, goal ${pct(e.goal)}` : '', C.dim);
    this.drawCards(r);
    if (this.saveSkills) this.back(r, '{back}: back', DUEL_Y - 20);
  },

  drawDefPanels(g, r) {
    const m = g.m, it = this.list.cur, tell = getTell(m);
    const key = `def${it?.id}`;
    if (it && it.id !== 'coach' && (!this.est || this.est.key !== key)) this.est = { key, e: it.e ?? estimateDefense(m, it.id, { gk: this.gkPick ?? 'stay' }) };
    const e = it && it.id !== 'coach' ? this.est.e : null;
    const keeper = m.recv && !this.gkPick;
    const A = m.away.field[m.carrier], mine = m.home.field[keeper ? 0 : e?.eng ?? m.eng ?? 1];
    this.setPair(r, { p: mine, tag: mine.role, stats: keeper && it?.gk ? statsUsed(it.id, 'def', { p: mine }) : e?.defStats, cost: keeper ? it?.cost : e?.cost }, { p: A, tag: A.role, stats: tell ? e?.atkStats : null }, true);
    if (tell) { // what he seems to be up to
      const t = sent(INTENT_TEXT[tell.cmd]) + (tell.sure ? '' : '?'), w = t.length * 6 + 78;
      slab(r, view.r - w, DUEL_Y - 20, view.x1 - view.r + w, 20, sideTone(false), { l: 8 });
    r.rect(view.r - w, DUEL_Y - 20, view.x1 - view.r + w, 1, COAL);
      r.text(t, view.r - w + 8, DUEL_Y - 17.5, { c: WHITE, size: 12, bold: true });
      r.text(tell.sure ? 'certain' : `true ${pct(tell.acc)} of the time`, view.r - 6, DUEL_Y - 13, { c: WHITE, size: 7, align: 'right' });
    }
    if (this.msg) this.info(r, sent(this.msg));
    else if (it?.id === 'hold') this.info(r, HOLD_HELP);
    else if (it?.gk) this.info(r, RECV_HELP[it.id], m.recv.marker == null ? 'Nobody marks him' : 'Your marker is next', m.recv.marker == null ? C.red : C.dim);
    else if (e) {
      const bits = Object.entries(e.byCmd).map(([c, v]) => `${SHORT[c]} ${pct(v.stop)}`).join(', ');
      this.info(r, `Stops ${bits}`, e.foul ? `Foul risk ${pct(e.foul)}` : '', e.foul >= 0.2 ? C.red : C.gold);
    } else if (it) this.info(r, this.helpText(it, m));
    this.drawCards(r);
    if (this.gkPick) this.back(r, '{back}: back', DUEL_Y - 20);
    if (tell && !m.set) { // the counter that beats the tell gets a mark
      const i = this.list.items.findIndex((k) => k.id === idealFor(m, tell.cmd)), b = i >= 0 && this.list.box(i);
      if (b) r.text('Beats this', b.x + b.w - 5, b.y + (i === this.list.idx ? 29 : 34), { c: i === this.list.idx ? D.gold : C.gold, size: 7, bold: true, align: 'right' });
    }
  },

  drawWallPanels(g, r) {
    const m = g.m, W_ = this.wp, idx = W_.cands[W_.i];
    if (!this.est) this.est = estimateAttack(m, { cmd: 'wall', skillId: W_.skillId ?? undefined, target: idx });
    const e = this.est, c = m.home.field[m.carrier], pm = m.home.field[idx], them = m.away.field[e.eng ?? 1];
    this.setPair(r, { p: c, tag: c.role, stats: e.atkStats, cost: e.guts.cost }, { p: them, tag: them.role, stats: e.defStats });
    this.figures(r, [['Success', pct(e.p), inkOf(pctColor(e.p)), 78], ['Partner', pm.name, C.text, 118], ['His passing', fmt(passing(pm)), C.text, 78], ['Cost', `${e.guts.cost} guts`, C.text, 90]]);
    const box = !m.noRecv && inBox('home', wallEnd(m, 'home', e.eng));
    const note = box ? `You get it back in the box as a ${wallHeight(m, 'home', idx, e.eng, W_.skillId ? SKILLS[W_.skillId] : null)} ball.` : m.eng == null ? 'You run on and get it back further up.' : 'Beats a tackle, loses to an intercept.';
    r.wrap(note, 26).forEach((l, i) => r.text(l, view.r - 100, 226 + i * 10, { c: C.dim }));
    this.keys(r, isTouch() ? 'Tap a partner to see the odds, tap him again to play it    Two fingers: back' : 'Left / Right: partner    {ok}: play it    {back}: back    {stats}: all stats');
  },

  drawAimPanels(g, r) {
    const m = g.m, A = this.aim, e = this.est, c = m.home.field[m.carrier];
    const on = this.aimedPlayer(g);
    const rc = e?.recv[0], cut = e?.cutBy.find((o) => o.p >= 0.03 && inSight(m, m.f.p.away[o.idx]));
    // the man under the cursor, else whoever threatens the pass
    const other = on ? m[on.side].field[on.idx] : cut ? m.away.field[cut.idx] : null;
    this.setPair(r, { p: c, tag: c.role, stats: e?.atkStats, cost: e?.guts.cost },
      other && { p: other, tag: on ? (on.side === 'home' ? `${other.role}, yours` : other.role) : `${other.role}, threat`, stats: on?.side === 'home' ? null : statsUsed('intercept', 'def', { p: other }) });
    if (!e) return;
    const skill = A.skillId ? SKILLS[A.skillId] : null, sk = skill ? skill.name : A.cmd === 'lay' ? 'First-time pass' : A.cmd === 'long' ? 'Long pass' : 'Short pass';
    this.figures(r, [[sk, pct(e.p), inkOf(pctColor(e.p)), 78],
      ['Gets it', rc ? `${shortName(rc)} ${pct(rc.p)}` : 'Nobody', rc ? C.text : C.red, 128],
      ['Can cut it out', cut ? `${shortName(cut)} ${pct(cut.p)}` : m.arena === 'fog' ? 'Nobody you see' : 'Nobody', cut ? C.red : C.text, 128],
      ['Cost', `${e.guts.cost} guts`, C.text, 60]]);
    const box = !m.noRecv && inBox('home', A);
    const note = e.outOfRange ? 'Too far: it will fall short.' : box ? ((skill?.height ?? (isLob(A.cmd, skill) ? 'high' : 'low')) === 'high' ? 'In the box: a high ball.' : 'In the box: a low ball.') : on && other.skills.length && !other.masked ? `Skills: ${other.skills.map((id) => SKILLS[id].name).join(', ')}` : 'Lead a runner into space.';
    r.wrap(note, 16).slice(0, 3).forEach((l, i) => r.text(l, view.r - 72, 214 + i * 10, { c: e.outOfRange ? C.red : C.text, max: 66 }));
    this.keys(r, isTouch() ? 'Tap or drag to aim, then tap the cursor to kick    Two fingers: back' : `Arrows / mouse: aim    {prev} {next}: next teammate    {ok}: kick    ${this.closable ? '{back}: back    {menu}: close' : '{back}: back'}    {stats}: all stats`);
  },
};
