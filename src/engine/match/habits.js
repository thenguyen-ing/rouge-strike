// What opponents remember of you: your last commands (T.habit) and the skill shots that keep coming (T.reads).
import { isShotSkill } from '../../data/skills.js';
import { IDEAL, HABIT } from './numbers.js';

// Opponents remember your last commands (`keep`), apart for the shooting zone and the rest of the pitch. When they
// do not see through you (aiSmart) they guess, and each remembered command makes its counter `weight` likelier.
// A shot they expect also finds the keeper ready.
// They learn a skill shot that keeps coming, counted per skill for the whole team (`T.reads`); half time takes one off.
// What is left of its bonus by how often they have seen it: 0 = a surprise ... 3 = worked out. Only the bonus goes, so that being read
// never makes a skill worse than an ordinary shot.
export const READ = [1, 0.75, 0.5, 0.25];
export const readLevel = (T, skill) => (skill && isShotSkill(skill) ? Math.min(3, T.reads?.[skill.id] ?? 0) : 0);
export const skillForce = (A, skill) => { const f = skill.mult * A.mods.mul('skillPower'); return f > 1 ? 1 + (f - 1) * READ[readLevel(A, skill)] : f; };
export const markRead = (T, skill) => { if (skill && isShotSkill(skill)) T.reads = { ...T.reads, [skill.id]: Math.min(3, (T.reads?.[skill.id] ?? 0) + 1) }; };
export const habitKey = (m) => (m.zone >= 2 ? 'near' : 'far');

// What your last commands tell them: { tackle, intercept, block }, adding up to 1.
export function habitOdds(m) {
  const w = { tackle: 1, intercept: 1, block: 1 }, T = m.home;
  if (!T.mods.flag('unread') && !(T.decoy > 0)) for (const k of T.habit?.[habitKey(m)] ?? []) w[k] += HABIT.weight;
  return norm(w);
}
export const norm = (w) => { const sum = Object.values(w).reduce((a, b) => a + b, 0); for (const k of Object.keys(w)) w[k] /= sum; return w; };

// The counter they lean towards because of your habits, or null.
export function expects(m) {
  if (m.recv || m.set) return null;
  const top = Object.entries(habitOdds(m)).sort((a, b) => b[1] - a[1])[0];
  if (m.open && top[0] !== 'block') return null; // nobody is in front of him to guess; only the keeper gets ready
  return top[1] >= 0.5 ? top[0] : null;
}

export function remember(T, key, cmd) {
  T.habit ??= { near: [], far: [] };
  T.habit[key] = [...T.habit[key], IDEAL[cmd]].slice(-HABIT.keep);
}
