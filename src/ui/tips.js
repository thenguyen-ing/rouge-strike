// Hover help. Whatever draws an icon (or the name of a skill, relic...) calls `tip` with its place on the
// screen; main.js shows the one under the mouse on top of the finished frame. So a new icon explains itself.
import { W, H } from './renderer.js';
import { INK, WHITE, D, sent } from './theme.js';
import { SKILLS, skillOf, classOf, canLearn } from '../data/skills.js';
import { PLAYERS, signaturesOf } from '../data/players.js';
import { RELICS } from '../data/relics.js';
import { PERKS } from '../data/perks.js';
import { CURSES } from '../data/curses.js';
import { COACHES } from '../data/coaches.js';
import { TAGS } from '../data/tags.js';
import { TENDENCIES } from '../data/tactics.js';
import { KIND_LABEL } from '../engine/map.js';
import { tagCounts } from '../engine/synergy.js';

export const KIND_DESC = {
  match: 'A regular match against mystery players. Win to earn 50+ coins.',
  elite: 'A far cleverer team. You only see their line-up on the pitch. Win 75+ coins and a relic.',
  lab: 'A free lesson for one player: make a skill stronger, or learn a new one. Read the coach in a short duel to earn it.',
  rest: 'Training camp: a drill in timing raises one stat of a player by up to +3. Or lift a curse.',
  wager: 'A regular match. Bet coins on how you will win it.',
  market: 'Star players and relics at half price. Each one is cursed.',
  event: 'A chance on the road: how far do you dare to go?',
  boss: 'The stage boss. Beat it for a perk and a shop full of new goods.',
};
// what the edition of a player gives
export const ED_NOTE = {
  foil: 'Foil: every stat +8%.',
  holo: 'Holo: +8% stats and 1 free skill.',
  poly: 'Poly: +8% stats and 2 free skills.',
};
// id of a skill as this player has it: the Skill Coach may have made it stronger
export const skillTip = (p, id) => (p.plus?.includes(id) ? `${id}+` : id);
export const ED_SHORT = { foil: '+8% stats', holo: '+8% stats, 1 free skill', poly: '+8% stats, 2 free skills' };
export const SKILL_USE = {
  shoot: 'Shot skill. Choose it under Skill when you shoot.',
  pass: 'Pass skill. Choose it under Skill when you pass.',
  dribble: 'Dribble skill. Choose it under Skill in a face-off.',
  tackle: 'Works by itself when he tackles.',
  block: 'Works by itself when he blocks.',
  intercept: 'Works by itself when he intercepts.',
  save: 'Works by itself when he faces a shot.',
  air: 'Works by itself when he calls an air duel.',
  rush: 'Works by itself when he comes out for a ball in the box.',
  high: 'Only for a HIGH ball in the box. Its card comes up when the ball arrives.',
  low: 'Only for a LOW ball in the box. Its card comes up when the ball arrives.',
};
// what a skill is called where only its type fits
export const SKILL_KIND = { shoot: 'Shot', pass: 'Pass', dribble: 'Dribble', tackle: 'Tackle', block: 'Block', intercept: 'Intercept', air: 'Air duel', save: 'Save', rush: 'Keeper', high: 'High ball', low: 'Low ball' };
// what the class of a shot means: how often it goes wide and what a failure costs
export function riskOf(s) {
  const c = classOf(s);
  return c && `${c.name} shot: ${Math.round(c.miss * 100)}% go wide.${c.counter ? ' If the keeper holds it, they counter while he is on the ground.' : c.stun ? ' Blocked, he stays down longer.' : ''}`;
}
const RARITIES = ['common', 'rare', 'epic', 'legendary'];
export const ownerOf = (s) => PLAYERS.find((p) => signaturesOf(p.id).includes(s.id))?.name;
export const learners = (s) => { const n = RARITIES.findIndex((_, i) => canLearn({ rarity: i + 1 }, s)); return n ? `${RARITIES[n][0].toUpperCase()}${RARITIES[n].slice(1)}${n < 3 ? ' players or better' : ' players only'}` : 'Anybody'; };
const LESS_IS_BETTER = ['skillCost', 'priceMul', 'actionCost'];

// Does a relic, perk or curse help its owner? 'good', 'bad' or 'mixed' (a bonus with a price), from its numbers.
export function effectOf(o) {
  let good = !!(o.boost || o.teamMods || o.instantCoins), bad = false;
  for (const [k, m] of Object.entries(o.mods ?? {})) {
    let up = m.flag || (m.mul ?? 1) > 1 || (m.add ?? 0) > 0;
    if (LESS_IS_BETTER.includes(k)) up = !up;
    if (up) good = true; else bad = true;
  }
  return good && bad ? 'mixed' : bad ? 'bad' : 'good';
}
const EFFECT = { good: ['Helps you', D.green], bad: ['Hurts you', D.red], mixed: ['Bonus with a price', D.gold] };

// { name, kind, note: [text, colour], lines } for an id; null when there is nothing to say about it.
export function tipOf(id, run = null) {
  if (typeof id === 'object') return { kind: '', lines: [id.desc], ...id };
  const owned = (o, kind) => {
    const lines = [o.desc];
    if (o.tag) lines.push(`Counts as 1 ${TAGS[o.tag].name}.`);
    return { name: o.name, kind, note: EFFECT[effectOf(o)], lines };
  };
  const sk = id.endsWith('+') ? skillOf({ plus: [id.slice(0, -1)] }, id.slice(0, -1)) : SKILLS[id];
  if (sk) {
    const s = sk;
    return { name: s.name, kind: `${s.signature ? 'Signature skill' : 'Skill'}, rank ${s.rank}`, note: [`x${s.mult} power for ${s.cost} Guts`, D.gold], lines: [s.desc.replace('SIGNATURE. ', ''), SKILL_USE[s.type], riskOf(s), s.signature ? `Only ${ownerOf(s)} can learn it.` : null].filter(Boolean) };
  }
  if (RELICS[id]) return owned(RELICS[id], 'Relic');
  if (PERKS[id]) return owned(PERKS[id], 'Perk');
  if (CURSES[id]) return { ...owned(CURSES[id], 'Curse'), lines: [CURSES[id].desc, 'A Training node can lift it.'] };
  if (COACHES[id]) return { name: COACHES[id].name, kind: 'Coach', note: ['Helps you, once per half', D.green], lines: [COACHES[id].desc.replace('Active: ', 'When you call him: ')] };
  if (TAGS[id]) {
    const n = run?.squad?.length ? tagCounts(run)[id] : null;
    return {
      name: TAGS[id].name, kind: 'Tag', note: n === null ? ['Helps you from 2 on', D.green] : [`You have ${n}`, n >= 2 ? D.green : D.dim],
      lines: [...TAGS[id].tiers.map((t) => `${t.need}: ${t.desc}.`), 'Starters and relics with this tag count.'],
    };
  }
  const [, group, key] = /^(node|ten)_(.+)$/.exec(id) ?? [];
  if (group === 'node') return { name: sent(KIND_LABEL[key]), kind: 'Map', lines: [KIND_DESC[key]] };
  if (group === 'ten') return { name: TENDENCIES[key].name, kind: 'Tendency', lines: [TENDENCIES[key].desc, 'Changes where he runs, not his stats.'] };
  return null;
}

let spots = [];
export const clearTips = () => { spots = []; };

// `id` is a content id, `node_<kind>`, `ten_<tendency>` or { name, desc }. Position in the current drawing space.
export function tip(r, id, x, y, w, h) {
  const t = r.ctx.getTransform(), k = r.scale;
  const x0 = (t.a * x + t.e) / k, x1 = (t.a * (x + w) + t.e) / k, y0 = (t.d * y + t.f) / k, y1 = (t.d * (y + h) + t.f) / k;
  spots.push({ id, x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0, y1 });
}

// the last one drawn lies on top
export const tipAt = (p) => spots.findLast((s) => p.x >= s.x0 && p.x < s.x1 && p.y >= s.y0 && p.y < s.y1) ?? null;

export function drawTip(r, mouse, run) {
  const s = mouse.t ? tipAt(mouse) : null, e = s && tipOf(s.id, run);
  if (!e) return;
  const lines = e.lines.flatMap((l, i) => r.wrap(l, 38).map((text) => ({ text, first: i === 0 })));
  const w = 184, h = (e.note ? 29 : 18) + lines.length * 9.5 + 3;
  // below the icon, or above it when there is no room, so that it never hides what it explains
  const x = Math.max(4, Math.min(W - 4 - w, s.x0 - 4)), y = s.y1 + 4 + h <= H - 2 ? s.y1 + 4 : Math.max(2, s.y0 - 4 - h);
  r.rect(x - 1, y - 1, w + 2, h + 2, WHITE);
  r.rect(x, y, w, h, INK);
  r.text(e.name, x + 8, y + 4, { c: WHITE, bold: true, size: 9.5, max: 118 });
  r.text(e.kind, x + w - 7, y + 5, { c: D.dim, align: 'right', size: 7.5 });
  if (e.note) r.text(e.note[0], x + 8, y + 16, { c: e.note[1], bold: true, size: 8.5, max: w - 16 });
  lines.forEach((l, i) => r.text(l.text, x + 8, y + (e.note ? 28 : 17) + i * 9.5, { c: l.first ? WHITE : D.dim, max: w - 14 }));
}
