// Card mode: who the players are, and screens made of places to tap.
import { shortName } from '../../data/nations.js';
import { PLAYERS } from '../../data/players.js';
import { GENERALS, TWINS } from '../../data/cardmode.js';
import { makeRoster } from '../../engine/roster.js';
import { audio } from '../../audio.js';

const KNOWN = new Map();
let names = null; // commons and rares get a name of their own
export function general(skill, side) {
  const key = `${skill}${side}`;
  if (!KNOWN.has(key)) { names ??= makeRoster(17); const g = GENERALS.find((q) => q.skill === skill), id = side ? TWINS[skill] : g.who, t = PLAYERS.find((q) => q.id === id), p = { ...t, ...names[id] }; KNOWN.set(key, { ...g, p, name: p.name, short: shortName(p), side }); }
  return KNOWN.get(key);
}
// The men of a side: an Ace is a player of the game, everybody else a mystery player, who is called after his place
const PLACE = { GK: 'Keeper', DF: 'Back', MF: 'Mid', FW: 'Forward' };
export function menOf(seats, side) {
  const met = {}; return seats.map(({ pos, skills }) => {
    if (skills.length) return { ...general(skills[0], side), skills };
    const many = seats.filter((q) => !q.skills.length && q.pos === pos).length > 1, k = met[pos] = (met[pos] ?? 0) + 1, name = many ? `${PLACE[pos]} ${k}` : PLACE[pos];
    return { pos, skill: null, skills, side, name, short: name, p: { hidden: true, pos } };
  });
}
// a side of a match with faces, called after its Ace: the HP are his
export const faced = (T, side) => { const men = menOf(T.seats, side); return { ...T, name: men[T.captain].short, men, deck: faces(T.deck, side) }; };
// a player's own card shows his face
export const faces = (deck, side) => deck.map((c) => (c.sig ? { ...c, man: general(c.sig, side) } : c));

// `still`: nothing on them moves by itself, so main.js draws them only after an input or while something is on its way.
// A screen made of places to tap: spots(g) = [{ id, x, y, w, h, act, off, main, back }]. Keys and the gamepad go to the nearest one in a direction.
export function tapScreen(o) {
  return Object.assign({
    still: true, focus: null, t: 0,
    update(g, dt) { this.t += dt; },
    press(s) { if (s.off) audio.play('error'); else { audio.play('ok'); s.act(); } },
    event(g, ev) {
      const L = this.spots(g);
      if (ev.type === 'click') { const s = L.findLast((b) => ev.x >= b.x && ev.x < b.x + b.w && ev.y >= b.y && ev.y < b.y + b.h); if (s) { this.focus = s.id; this.press(s); } return; }
      if (ev.type !== 'key' || ev.repeat) return;
      const at = L.find((s) => s.id === this.focus) ?? L.find((s) => s.main) ?? L[0], D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[ev.action];
      if (ev.action === 'cancel') { const b = L.find((s) => s.back); if (b) { audio.play('cancel'); b.act(); } return; }
      if (ev.action === 'ok') { if (at) this.press(at); return; }
      if (!D || !at) return;
      const cx = (s) => s.x + s.w / 2, cy = (s) => s.y + s.h / 2;
      let best = null, far = 1e9;
      for (const s of L) { const dx = cx(s) - cx(at), dy = cy(s) - cy(at), a = dx * D[0] + dy * D[1], b = Math.abs(dx * D[1]) + Math.abs(dy * D[0]); if (s !== at && a > 4 && a + b * 2.2 < far) { far = a + b * 2.2; best = s; } }
      this.focus = (best ?? at).id; audio.play('move');
    },
  }, o);
}
