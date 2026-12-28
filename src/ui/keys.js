// Key bindings. Every action has one key the player can change; arrows, Enter, Space and Esc always work too.
// A key is stored as a readable name: 'X', '1', ';', 'Space', 'Shift'.
import { modeOf } from './device.js';

export const ACTIONS = [
  { id: 'up', name: 'Up', key: 'W' }, { id: 'down', name: 'Down', key: 'S' },
  { id: 'left', name: 'Left', key: 'A' }, { id: 'right', name: 'Right', key: 'D' },
  { id: 'ok', name: 'Confirm, switch defender', key: 'X' }, { id: 'back', name: 'Back', key: 'Z' },
  { id: 'menu', name: 'Action menu', key: 'V' },
  { id: 'prev', name: 'Previous player, tab', key: 'Q' }, { id: 'next', name: 'Next player, tab', key: 'E' },
  { id: 'stats', name: 'All stats (hold)', key: 'F' }, { id: 'coach', name: 'Coach', key: 'C' },
  { id: 'auto', name: 'Auto Mode on / off', key: 'T' },
  { id: 'pause', name: 'Pause menu', key: 'P' }, { id: 'mute', name: 'Mute', key: 'M' },
];
const FIXED = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Space: 'ok', Escape: 'back' };
const TAKEN = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', 'Backspace', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Dead', 'Process', 'Unidentified']);
const defaults = () => Object.fromEntries(ACTIONS.map((a) => [a.id, a.key]));
let binds = defaults();

// By printed letter, so other layouts work; by position when an input method hides the letter.
export function keyId(e) {
  if (e.key === ' ' || e.code === 'Space') return 'Space';
  if (/^Digit\d$/.test(e.code)) return e.code[5];
  if (/^[!-~]$/.test(e.key)) return e.key.toUpperCase();
  if (/^Key[A-Z]$/.test(e.code)) return e.code[3];
  return e.key;
}

export const canBind = (id) => !TAKEN.has(id) && !/^F\d+$/.test(id);
export const keyOf = (action) => binds[action];
export const isDefault = () => ACTIONS.every((a) => binds[a.id] === a.key);

export function actionOf(id) {
  return ACTIONS.find((a) => binds[a.id] === id)?.id ?? FIXED[id] ?? null;
}

// The action that used the key before gets the old key of this one, so no action is ever without a key.
export function bind(action, id) {
  if (!canBind(id)) return false;
  const other = ACTIONS.find((a) => binds[a.id] === id);
  if (other) binds[other.id] = binds[action];
  binds[action] = id;
  return true;
}

export const resetBinds = () => { binds = defaults(); };
export const changedBinds = () => Object.fromEntries(ACTIONS.filter((a) => binds[a.id] !== a.key).map((a) => [a.id, binds[a.id]]));

// Saved keys that clash or are not usable fall back to the defaults as a whole.
export function loadBinds(saved = {}) {
  const next = { ...defaults(), ...Object.fromEntries(Object.entries(saved ?? {}).filter(([a, k]) => defaults()[a] && typeof k === 'string' && canBind(k))) };
  // an action that is newer than the save must not cost him his keys: when he uses its key already, it takes another one
  const used = Object.values(next);
  if (!saved?.auto && used.filter((k) => k === next.auto).length > 1) next.auto = [...'TYUIOGHJKLBN'].find((k) => !used.includes(k));
  binds = new Set(Object.values(next)).size === ACTIONS.length ? next : defaults();
}

// Names for the other ways to play (device.js). `{tap}` is `{ok}` where a single tap is enough, `{hold}` where it
// has to be held.
const PAD = { ok: '✕', tap: '✕', hold: 'Hold ✕', back: '○', menu: '□', stats: '△', prev: 'L1', next: 'R1', pause: 'Options', auto: 'Share', up: 'Up', down: 'Down', left: 'Left', right: 'Right' };
const TOUCH = { ok: 'Tap again', tap: 'Tap', hold: 'Hold', back: 'Back', menu: 'two fingers', stats: 'Stats', prev: '<', next: '>', pause: 'Pause', auto: 'Auto' };
// help that means nothing to a finger: it has buttons for these (touch_bar.js)
const KEYS_ONLY = /^(\{(back|menu|prev|next|stats|pause)\}[^:]*:|Arrows|Left \/ Right:)/;

// '{ok}: buy' -> 'X: buy', '✕: buy' or 'Tap again: buy'. The renderer runs every text through this.
export function keyText(s, mode = modeOf()) {
  if (!s.includes('{')) return s;
  let t = s, names = { ...binds, tap: binds.ok, hold: `Hold ${binds.ok}` };
  if (mode === 'touch') { t = s.split(/ {4,}/).filter((p) => !KEYS_ONLY.test(p)).join('    '); names = TOUCH; }
  if (mode === 'pad') { t = s.split(/ {4,}/).filter((p) => !p.startsWith('Arrows, Enter')).join('    ').replace('Arrows / mouse', 'Stick').replace(/Arrows( or click)?/, 'D-pad'); names = PAD; }
  return t.replace(/\{(\w+)\}/g, (all, a) => names[a] ?? binds[a] ?? all);
}
