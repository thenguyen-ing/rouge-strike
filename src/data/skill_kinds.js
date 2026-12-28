// What a skill is for. The one list of skill types: names, colours, order; the icon of each is in ui/kind_icons.js.
// It follows `type` in skills.js, except that one-twos (pass skills played with the command `wall`) are a kind of their own.
export const SKILL_KINDS = {
  shoot:     { name: 'Shot',      group: 'Shots',      color: '#ff6a4d' },
  high:      { name: 'High ball', group: 'High balls', color: '#ff9a3d' },
  low:       { name: 'Low ball',  group: 'Low balls',  color: '#e0b020' },
  pass:      { name: 'Pass',      group: 'Passes',     color: '#36a9f0' },
  wall:      { name: 'One-two',   group: 'One-twos',   color: '#24bfc4' },
  dribble:   { name: 'Dribble',   group: 'Dribbles',   color: '#ec5fae' },
  tackle:    { name: 'Tackle',    group: 'Tackles',    color: '#3fb950' },
  block:     { name: 'Block',     group: 'Blocks',     color: '#5b7fd8' },
  intercept: { name: 'Intercept', group: 'Intercepts', color: '#1fa67a' },
  air:       { name: 'Air duel',  group: 'Air duels',  color: '#7ba23a' },
  save:      { name: 'Save',      group: 'Saves',      color: '#a066f0' },
  rush:      { name: 'Rush out',  group: 'Rushing out', color: '#c04fd8' },
};
export const KIND_ORDER = Object.keys(SKILL_KINDS);
export const kindOf = (s) => (s.type === 'pass' && s.cmd === 'wall' ? 'wall' : s.type);
export const kindName = (s) => SKILL_KINDS[kindOf(s)].name;
