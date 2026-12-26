// Key bindings. Every action has one key the player can change; arrows, Enter, Space and Esc always work too.
// A key is stored as a readable name: 'X', '1', ';', 'Space', 'Shift'.
export const ACTIONS = [
  { id: 'up', name: 'Up', key: 'W' }, { id: 'down', name: 'Down', key: 'S' },
  { id: 'left', name: 'Left', key: 'A' }, { id: 'right', name: 'Right', key: 'D' },
  { id: 'ok', name: 'Confirm, switch defender', key: 'X' }, { id: 'back', name: 'Back', key: 'Z' },
  { id: 'menu', name: 'Action menu', key: 'V' },
  { id: 'prev', name: 'Previous player, tab', key: 'Q' }, { id: 'next', name: 'Next player, tab', key: 'E' },
  { id: 'stats', name: 'All stats (hold)', key: 'F' }, { id: 'coach', name: 'Coach', key: 'C' },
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
  binds = new Set(Object.values(next)).size === ACTIONS.length ? next : defaults();
}

// '{ok}: buy' -> 'X: buy'. The renderer runs every text through this.
export const keyText = (s) => (s.includes('{') ? s.replace(/\{(\w+)\}/g, (all, a) => binds[a] ?? all) : s);
