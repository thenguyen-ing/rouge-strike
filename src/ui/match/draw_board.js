// Part of the match screen (screens_match.js). Scoreboard and what stands around it, the wait for the whistle, the skip gauge.
import { levelBadge } from '../kits.js';
import { isTouch } from '../device.js';
import { view, H } from '../renderer.js';
import { UI, C, D, COAL, WHITE, OPP, accent, onAccent, sent, slab } from '../theme.js';
import { panel, chip, gauge } from '../chrome.js';
import { TALKS } from '../../data/talks.js';
import { WAGERS } from '../../engine/wager.js';
import { expects } from '../../engine/match.js';
import { offCount } from '../../engine/rules.js';
import { TURN_TIME } from '../../engine/field.js';
import { tip } from '../tips.js';
import { lowerThird } from '../manga.js';
import { ARENAS } from '../../data/arenas.js';
import { highTide, tideLeft, tremorIn } from '../../engine/arena.js';
import { PACE, AUTO_BOX, clamp01, SET_TITLE } from './words.js';

export const drawBoard = {
  drawSkip(r) {
    if (!(this.skipK > 0.15)) return; // an ordinary tap shows nothing
    gauge(r, view.r - 72, H - 5, 60, 3, this.skipK);
  },

  drawReady(g, r) {
    const m = g.m, { kind, blow, t } = this.wait, home = m.poss === 'home', who = home ? 'You' : m.away.name;
    const [tag, note] = {
      kickoff: [m.half === 2 && m.turn === 0 ? '2nd half' : 'Kick-off', `${who} kick off`],
      goalkick: ['Goal kick', `${who} kick it out from the back`],
      saved: ['Saved', `${who} kick it out from the back`],
      resume: ['Ready?', home ? 'You have the ball' : `${who} have the ball`],
    }[kind];
    lowerThird(r, 1, { tag, note, color: home ? accent() : OPP, onTag: home ? onAccent() : WHITE, right: `${m.score.home} - ${m.score.away}`, skip: false, name: blow === null ? 'Press any button' : 'Play!' });
    if (blow === null) r.rect(view.l + 146, H - 10, 60 + Math.sin(t * 4) * 20, 2, home ? accent() : OPP); // he is waiting for you
  },

  // team-wide states that change the odds (relics, bet), as small tags in the top right corner
  drawTeamState(g, r) {
    const m0 = g.m, T = m0.home, bits = [], ground = ARENAS[m0.arena];
    if (ground) {
      const shake = tremorIn(m0), tide = m0.arena === 'ocean' ? `${highTide(m0) ? 'High' : 'Low'} tide: ${tideLeft(m0)}` : null;
      bits.push([shake !== null ? 'Stand still!' : tide ?? ground.short, shake !== null || (tide && highTide(m0)) ? D.red : D.blue, `${ground.name}. ${ground.desc}`]);
    }
    if (g.run.wager) bits.push([`Bet: ${sent(WAGERS[g.run.wager.id].name)}`, D.purple, WAGERS[g.run.wager.id].desc]);
    const lean = m0.poss === 'home' && !this.suspense ? expects(m0) : null;
    if (lean) bits.push([`They expect ${{ tackle: 'a dribble', intercept: 'a pass', block: 'a shot' }[lean]}`, D.red, `They have learned your habits here${lean === 'block' ? ', and the keeper is ready too' : ''}. Do something else and they lose the thread; the odds on the cards include it.`]);
    for (const [T1, who] of [[T, 'Plan'], [m0.away, 'Theirs']]) if (T1.talk && m0.half === 2) bits.push([`${who}: ${TALKS[T1.talk].tag}`, who === 'Plan' ? D.green : OPP, `${TALKS[T1.talk].name}. ${TALKS[T1.talk].good}. ${TALKS[T1.talk].bad}.`]);
    // coach effects still running, with the exchanges they have left
    if (T.buff.turns > 0) bits.push([`Coach +25%: ${T.buff.turns}`, D.gold]);
    if (T.mind > 0) bits.push([`Coach reads them: ${T.mind}`, D.gold]);
    if (T.decoy > 0) bits.push([`Coach tricks them: ${T.decoy}`, D.gold]);
    if (T.hot > 0) bits.push([`Hot ${T.hot}`, '#ff9a3a']);
    if (T.edge > 1) bits.push(['12th man', D.green]);
    if (T.chain > 0 && T.mods.add('passChain')) bits.push([`Chain ${Math.min(5, T.chain)}`, D.blue]);
    const wait = this.suspense || this.an?.res.foul; // a red card is shown in its cutscene
    if (offCount(T) && !wait) bits.push([`You: ${T.field.length - offCount(T)} men`, D.red]);
    if (offCount(g.m.away) && !wait) bits.push([`Them: ${g.m.away.field.length - offCount(g.m.away)} men`, D.green]);
    const more = Math.round(((T.men ?? 1) - (g.m.away.men ?? 1)) * 100);
    if (more && !wait) bits.push([more > 0 ? `More men +${more}%` : `Outnumbered: they get +${-more}%`, more > 0 ? D.green : D.red, 'The team with more players on the pitch gets +4% power for each extra man (up to 12%).']);
    let x = view.r - 8, y = 4;
    for (const [t, c, desc] of bits) {
      const w = t.length * 4.1 + 10;
      if (x - w < this.edge) { x = view.r - 8; y += 14; } // next row: the scoreboard starts there
      x -= w;
      if (desc) tip(r, { name: t, desc }, x, y, w, 12);
      panel(r, x, y - 0.5, w, 12.5, { tone: COAL, edge: null, cut: 6, shadow: 0 });
      slab(r, x + 3.6, y - 0.5, 2.4, 12.5, c, { l: 3.6, rt: 3.6 });
      r.text(t, x + 7.5, y + 2, { c: WHITE, size: 7.5, max: w - 8 });
      x -= 3;
    }
  },

  // the scoreboard over the stand, the switch of Auto Mode and what kind of match it is under it
  drawScoreboard(g, r) {
    const m = g.m, score = this.suspense ? this.an.score : m.score, home = (this.suspense ? this.an.res.side : m.poss) === 'home', running = m.phase === 'play' && !this.watching && !this.tut;
    if (isTouch()) { const x = view.l; r.rect(view.x0, 3, x + 7 - view.x0, 15, COAL); r.rect(x + 1.6, 7, 1.5, 6.5, WHITE); r.rect(x + 4.4, 7, 1.5, 6.5, WHITE); } // tap: pause
    const k = clamp01(1 - m.f.idle / TURN_TIME), secs = Math.max(0, Math.ceil((k * TURN_TIME) / PACE - 0.01));
    const set = this.an ? null : m.set ? SET_TITLE[m.set.type] : m.recv ? (m.recv.height === 'high' ? 'HIGH BALL' : 'LOW BALL') : null, away = !this.an && this.broke && this.mode === 'field' && m.f.since < 3;
    const status = !running ? null : set ? { text: `${sent(set)}!`, home, loud: true } : away ? { text: home ? 'Counter attack!' : 'They break!', home, loud: home } : { text: home ? 'Your ball' : 'Their ball', home };
    this.edge = Math.max(view.l + 300, this.board.draw(r, this.t, { score, home, name: m.away.name, half: m.half, turn: m.turn, tph: m.tph, left: k, secs: running ? secs : null, status }, view.l + 9));
    if (this.tut) return;
    const b = AUTO_BOX, on = !!m.auto, special = { boss: ['Boss', UI.main], elite: ['Elite', '#c86f22'] }[g.run.node?.kind];
    panel(r, b.x, b.y, b.w, b.h, { tone: on ? UI.main : UI.panel, edge: COAL, cut: 7, shadow: 1.4 });
    r.text(`Auto ${on ? 'on' : 'off'}${isTouch() ? '' : ' ({auto})'}`, b.x + b.w / 2, b.y + 1.8, { c: on ? UI.onMain : C.dim, size: 7.5, bold: on, align: 'center', max: b.w - 4 });
    tip(r, { name: 'Auto Mode', desc: 'The AI plays for you: it runs, passes, shoots and defends with what you can see. Switch it on or off at any time; what has been decided is played to its end.' }, b.x, b.y, b.w, b.h);
    if (this.watching) return;
    levelBadge(r, g.run.level, b.x + b.w + 5, b.y + 0.7);
    if (special) chip(r, special[0], b.x + b.w + 33, b.y, { color: special[1], c: WHITE, w: 30, h: 12, size: 8 });
    this.drawTeamState(g, r);
  },
};
