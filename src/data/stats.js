// The numbers of a player. Outfield players have nine, keepers five (nobody carries a stat he cannot use).
// The physical ones do nothing alone in a duel: they are the coefficient of the stats in the same column.
//
//   Dribble   Shot    Pass          Catch   Punch
//   Tackle    Block   Intercept
//   Speed     Power   Technique     Speed   Power   Technique (counts for both)
//
// Speed is also how fast somebody runs.
export const FIELD_STATS = ['dri', 'sho', 'pas', 'tac', 'blk', 'int', 'spd', 'pow', 'tec'];
export const KEEPER_STATS = ['cat', 'pun', 'spd', 'pow', 'tec'];
export const ALL_STATS = ['dri', 'sho', 'pas', 'tac', 'blk', 'int', 'cat', 'pun', 'spd', 'pow', 'tec'];
export const PHYSICAL = ['spd', 'pow', 'tec'];
export const COEF_OF = { dri: 'spd', tac: 'spd', cat: 'spd', sho: 'pow', blk: 'pow', pun: 'pow', pas: 'tec', int: 'tec' };

export const STAT_NAME = {
  dri: 'Dribble', sho: 'Shot', pas: 'Pass', tac: 'Tackle', blk: 'Block', int: 'Intercept', cat: 'Catch', pun: 'Punch',
  spd: 'Speed', pow: 'Power', tec: 'Technique',
};
export const STAT_HELP = {
  dri: 'Running past defenders, and controlling the ball in the box. Multiplied by Speed.',
  sho: 'Every kind of shot. Multiplied by Power.',
  pas: 'Power and accuracy of passes and one-twos. Multiplied by Technique.',
  tac: 'Winning the ball in a face-off. Multiplied by Speed.',
  blk: 'Getting in the way of shots, and duels in the air. Multiplied by Power.',
  int: 'Cutting out passes and one-twos. Multiplied by Technique.',
  cat: 'Holding shots, so that nothing comes back. Multiplied by Speed and Technique.',
  pun: 'Coming out to clear a ball in the box, and beating shots away. Multiplied by Power and Technique.',
  spd: 'Running speed, and the coefficient of Dribble, Tackle and Catch.',
  pow: 'The coefficient of Shot, Block and Punch.',
  tec: 'The coefficient of Pass and Intercept. For a keeper: of Catch and Punch, and his passing.',
};

// 10 is neutral; every point is worth 2.5%.
export const COEF = { mid: 10, each: 0.025, min: 0.7, max: 1.5 };
export const coef = (v) => Math.max(COEF.min, Math.min(COEF.max, 1 + COEF.each * ((v ?? 0) - COEF.mid)));

// Points of a stat above `from` count for `each` in a duel, for both teams: 18 is worth 16, 20 is worth 17. The coefficients
// are not touched. Without it a legendary striker is out of reach of every keeper.
export const SOFT = { from: 14, each: 0.5 };
export const worthOf = (v) => (v > SOFT.from ? SOFT.from + (v - SOFT.from) * SOFT.each : v);

export const isKeeper = (p) => p.pos === 'GK';
export const statKeys = (p) => (p.stats.cat > 0 ? KEEPER_STATS : FIELD_STATS);

// What a stat is worth in a duel, coefficient included. Keepers pass with their Technique.
export function eff(p, k) {
  const s = p.stats;
  if (s.cat > 0) {
    if (k === 'cat' || k === 'pun') return worthOf(s[k]) * coef(s[COEF_OF[k]]) * coef(s.tec);
    if (k === 'pas') return worthOf(s.tec) * coef(s.tec);
    return 0.7 * Math.max(eff(p, 'cat'), eff(p, 'pun')); // anything an outfield player would do
  }
  return worthOf(s[k] ?? 0) * coef(s[COEF_OF[k]]);
}
export const passing = (p) => p.stats.pas ?? p.stats.tec;

// A few players are special in the box: `box: { high, low }`, a share added to all they do for a high / low ball
// there, attacking or defending.
export const boxF = (p, height) => 1 + (p?.box?.[height] ?? 0);
export const boxText = (p) => ['high', 'low'].filter((h) => p.box?.[h]).map((h) => `${h === 'high' ? 'High' : 'Low'} balls +${Math.round(p.box[h] * 100)}%`);
