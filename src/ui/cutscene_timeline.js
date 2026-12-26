// Which cutscenes follow an exchange, and their timing. Pure: cutscene.js draws them.
export const DUR = { whistle: 1.7, card: 2, second: 2.9, corner: 1.8, half: 2.8, full: 3.4 };
export const SKIP_AFTER = 0.3;
export const TWEETS = [0.15, 0.5, 0.85]; // three blasts end a half
export const CARD_AT = 0.45; // the arm is up
export const RED_AT = 1.35; // second yellow: the red one follows

export function sceneList(m, res) {
  const out = [];
  if (res?.goal && res.side === 'home') out.push({ kind: 'goal' });
  if (res?.foul) {
    const side = res.side === 'home' ? 'away' : 'home';
    const { by, card, penalty } = res.foul;
    out.push({ kind: 'whistle', side, by, penalty });
    if (card) out.push({ kind: 'card', side, by, card });
  }
  if (res?.corner && m.set?.type === 'corner') out.push({ kind: 'corner', side: m.set.side, by: m.carrier });
  if (m.phase === 'half') out.push({ kind: 'half' });
  if (m.phase === 'ended') out.push({ kind: 'full' });
  return out;
}

export const durOf = (s) => DUR[s.card === 'second' ? 'second' : s.kind];

// 0..1 how hard he is blowing (a blast fades out)
export function blowAt(kind, t) {
  if (kind === 'whistle') return t < 0.12 ? 0 : Math.max(0, 1 - Math.max(0, t - 0.6) / 0.7);
  let i = TWEETS.length - 1;
  while (i >= 0 && t < TWEETS[i]) i--;
  return i < 0 ? 0 : Math.max(0, 1 - (t - TWEETS[i]) / (i === TWEETS.length - 1 ? 1.3 : 0.3));
}

// the arm with the card: 0 = at his pocket, 1 = straight up
export const armAt = (t) => { const k = Math.max(0, Math.min(1, (t - 0.15) / (CARD_AT - 0.15))); return k * k; };
export const cardShown = (card, t) => (card === 'yellow' || (card === 'second' && t < RED_AT) ? 'yellow' : 'red');
