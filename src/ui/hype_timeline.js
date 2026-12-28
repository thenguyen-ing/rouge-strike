// The drama: moments at which the world stops. The choreography (shot_anim.js, match_anim.js) runs on its own
// clock; a hold stops that clock for a moment while the real one goes on. Pure, so it can be tested in Node.
//   coil    he is bent like a bow, heat rises off him      strike  boot and ball touch
//   meet    the ball reaches a man (nobody knows yet who wins)
//   save    after a big save, smash = after a keeper was blown away: the only two that may follow the result
// Shots, skills and big saves have holds. Everything else has none and stays as short as it was.
import { CHARGE } from './duel_timeline.js';
import { SHOT_LOOKS } from './looks.js';

const EPS = 0.001; // just before it happens, so that nothing of what follows is on the screen yet
const AIR = ['volley', 'bicycle', 'meteor', 'diving', 'sliding'];

export function holdsFor(an) {
  const { res } = an, H = [];
  const a = res.side, d = a === 'home' ? 'away' : 'home', car = `${a}${res.carrierIdx}`, eng = res.defIdx == null ? [] : [`${d}${res.defIdx}`];
  const add = (kind, at, dur, more) => H.push({ kind, at, dur, who: [car], frame: false, power: 1, ...more });
  if (res.outcome === 'tackled') return H; // the tackle has its own slow motion (an.pre)
  if (res.shot) {
    const { tl } = an, big = !!an.sk, power = big ? 1 : 0.5;
    const header = res.cmd === 'header', up = AIR.includes(an.look) || header || !!SHOT_LOOKS[an.look]?.air || !!SHOT_LOOKS[an.look]?.flat;
    add('coil', tl.wind - (up ? 0.2 : 0.1), big ? 0.42 : tl.pk ? 0.3 : 0.14, { power });
    add('strike', tl.wind - EPS, big ? 0.2 : 0.09, { power, frame: big, swing: !up });
    for (const g of tl.segs) {
      if (g.mode !== 'clash' || !g.stop.full) continue;
      const skill = big || !!g.stop.skillId;
      add('meet', tl.wind + g.t0 + EPS, 0.18, { who: [`${d}${g.stop.idx}`], power: skill || g.stop.kind === 'gk' ? 1 : 0.6, frame: skill || g.stop.kind === 'gk', skillId: g.stop.skillId });
    }
    const last = tl.stops[tl.stops.length - 1];
    if (last?.kind === 'gk' && last.full && !last.won) add('save', tl.wind + tl.end + 0.06, 0.32, { who: [`${d}0`], skillId: last.skillId });
    else if (last?.kind === 'gk' && res.goal && last.tier >= 2) add('smash', tl.wind + tl.end + 0.05, 0.14, { who: [`${d}0`] });
  } else if (an.sk || an.dsk || res.gkSkillId) {
    const both = { who: [car, ...eng], frame: true, skillId: an.sk ? null : res.dSkillId ?? res.gkSkillId };
    if (res.outcome === 'gk_clear') add('meet', an.hit - EPS, 0.2, { ...both, who: [car, `${d}0`] });
    else if (res.cmd === 'dribble') add('meet', CHARGE.back + CHARGE.slow + EPS, 0.24, both);
    else if (res.foul) return H; // the whistle has its own scene
    else if (res.cmd === 'wall') add('meet', an.hit - EPS, 0.2, both);
    else if (an.pl) {
      if (an.sk) add('strike', an.pl.wind - EPS, 0.14, { power: 0.7 });
      const g = an.pl.segs.filter((q) => q.mode === 'clash' && q.stop.full).pop();
      if (g) add('meet', an.pl.wind + g.t0 + EPS, 0.16, { who: [`${d}${g.stop.idx}`], power: 0.7, skillId: both.skillId });
    } else if (an.sk) add('strike', 0.5 - EPS, 0.16, { power: 0.7 }); // a trap or a dummy
  }
  return H;
}

export const held = (holds) => holds.reduce((s, h) => s + h.dur, 0);

// Real seconds since the start (without the cut-in) -> the clock of the choreography, and the hold it is in.
export function warp(holds, t) {
  let lag = 0;
  for (const h of holds) {
    if (t < h.at + lag) break;
    if (t < h.at + lag + h.dur) return { te: h.at, hold: h, s: t - h.at - lag };
    lag += h.dur;
  }
  return { te: t - lag, hold: null, s: 0 };
}

// The other way round: when does the choreography reach `te`? A hold that starts right there counts as over.
export const wallTime = (holds, te) => holds.reduce((s, h) => (h.at < te ? s + h.dur : s), te);
