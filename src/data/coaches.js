// Coach: one slot. Active ability, usable once per half from the match menu.
export const COACHES = {
  pep:        { id: 'pep',        name: 'Coach Pep',      price: 60, effect: 'pep', done: 'Coach: +30 Guts to everyone',       short: '+30 Guts', desc: 'Active: restore 30 Guts to all players.',                line: '"Dig deep, lads!"' },
  tactician:  { id: 'tactician',  name: 'The Tactician',  price: 70, effect: 'tactician', done: 'Coach: +25% power for 3 turns', short: '+25%', desc: 'Active: +25% power (attack and defence) for 3 turns.',    line: '"Switch to plan B!"' },
  mind:       { id: 'mind',       name: 'Mind Reader',    price: 60, effect: 'mind', done: 'Coach: tells are certain for 4 turns',      short: 'Read', desc: 'Active: opponent tells are 100% correct for 4 turns.',   line: '"I know what they will do."' },
  decoy:      { id: 'decoy',      name: 'Trickster',      price: 60, effect: 'decoy', done: 'Coach: they read you less for 3 turns',     short: 'Trick', desc: 'Active: opponent reads your moves 30% less and forgets your habits for 3 turns.', line: '"Confuse them!"' },
};
export const COACH_LIST = Object.values(COACHES);
