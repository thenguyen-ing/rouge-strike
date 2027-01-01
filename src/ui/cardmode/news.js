// Card mode: what is shown and said when a boss does something, a card changes hands, a man moves or loses his skills, and what the questions of the newer
// skills say. Part of the table (table.js calls `report`, `whom`, `asksCard`).
import { audio } from '../../audio.js';
import { SKILLS, SUITS, TYPES, cardName, suitTag } from '../../data/cardmode.js';
import { BOSS_SKILLS } from '../../data/cardbosses.js';
import { rule, traits } from '../../engine/cardmode/skills.js';
import { out } from '../../engine/cardmode/hand.js';
import { stepOf } from '../../engine/cardmode/field.js';
import { PILES } from './flights.js';
import { why } from './moments.js';
import { drawCard } from './art.js';

const HEX = { x: 211, y: 46, w: 58, h: 76.5 }; // where a curse shows itself
const STEP = { 1: 'First turn: 1 card less to draw.', 2: 'Second turn: no special cards.', 3: 'Third turn: they have a Block ready.' };
const AREA_OF = [['', 'your defence', 'the middle', 'their goal'], ['', 'your goal', 'the middle', 'their defence']]; // where a man of yours, of theirs stands (at 1..3)

export const news = {
  report(e, { who, tell, n, us }) {
    const { M, stage: S } = this;
    if (e.ev === 'rule') {
      const B = BOSS_SKILLS[e.rule]; this.mark(e.who, null, B.icon);
      tell(e.card ? `${B.name}: ${cardName(e.card)} does nothing` : e.broken ? `${B.name}: the wall is broken` : B.name,
        e.suit ? `${n(e.who)} rules out ${SUITS[e.suit].name}: you cannot play it this turn.` : e.copy ? `${n(e.who)} can now do this: ${SKILLS[e.copy].name}. ${SKILLS[e.copy].text}` : e.step ? STEP[e.step] : e.paid ? 'You give him a card.' : B.text);
      audio.play(e.card ? 'cancel' : 'coach');
      if (e.card) for (const q of this.cards) if (q.card === e.card) q.dead = true;
    }
    if (e.ev === 'retry') { // one card takes the place of another
      this.mark(e.who, e.skill, e.rule && BOSS_SKILLS[e.rule].icon); this.throwAway(e.side, [e.card]);
      tell(`${n(e.who)}: ${e.skill ? SKILLS[e.skill].name : BOSS_SKILLS[e.rule].name}`, `${suitTag(e.was)} was turned over. ${suitTag(e.card)} counts instead.`); audio.play('shine');
    }
    if (e.ev === 'grab') {
      if (e.skill) this.mark(e.who, e.skill);
      const pile = e.from === 'pile', home = 1 - e.side;
      if (pile) this.cards = this.cards.filter((q) => q.card !== e.card);
      if (us) { this.born.set(e.card, this.clock); this.comes.set(e.card, pile ? PILES[home].disc : PILES[1].hand); } else this.send(e.card, pile ? PILES[0].disc : this.boxOf.get(e.card) ?? PILES[0].disc, PILES[1].hand, { side: 1, d: 0.6, into: 'hand' });
      for (const T of M.teams) this.used[T.side] = T.disc.length;
      tell(pile ? `${who} get the Shoot` : `${who} take a card`, `${cardName(e.card)}. ${suitTag(e.card)}`); audio.play('pass');
    }
    if (e.ev === 'curse') { // into your deck, for the rest of the run
      this.mark(e.who, null, BOSS_SKILLS[e.rule].icon); this.send(e.card, HEX, PILES[e.side].deck, { side: e.side, wait: 1.1, d: 0.8, into: 'deck' }); this.hex = { card: e.card, until: this.clock + 1.1 };
      tell(`${BOSS_SKILLS[e.rule].name}: ${cardName(e.card)} goes into your deck`, `${TYPES[e.card.type].text} It stays for the run: training and the shop can take it out.`); audio.play('concede');
    }
    if (e.ev === 'shift') { S.setUp(M, 0.55); tell(`${n(e.who)} moves`, `He now stands in ${AREA_OF[e.who.side][e.who.at]}.`); audio.play('move'); }
    if (e.ev === 'mute') { this.mark(e.who, null, 'total_eclipse'); tell(`${n(e.who)} is switched off`, 'None of his skills work until the turn is over.'); audio.play('cancel'); }
    if (e.ev === 'heal') { this.hp[e.side] = e.hp; tell(us ? 'Your goal gets 1 HP back' : 'Their goal gets 1 HP back', `${e.hp} HP`); audio.play('coin'); }
    if (e.ev === 'veto') { for (const q of this.cards) if (q.card === e.card) q.dead = true; tell(`${n(e.who)}: ${cardName(e.card)} does nothing`, SKILLS.nononsense.text); audio.play('block'); }
  },
  // these cards are on their way to a hand: not to be seen there yet
  hide(L) { for (const c of L) this.born.set(c, 1e9); },

  // what the boss has in store for the card you are about to play
  bossNotes() {
    const { M } = this, D = M.teams[1], step = stepOf(M);
    return [M.ban && `${SUITS[M.ban].name} is ruled out`, step > 1 && ['no special cards', 'they have a Block ready'][step - 2], D.bricks && 'A wall: one Block against your Shoot', rule(D, 'bait') && !M.span.has('bait') && 'Your first card will do nothing',
      rule(D, 'learn') && M.types.size && `No second ${[...M.types].map((k) => TYPES[k].name).join(', ')}`, rule(D, 'fee') && M.played >= rule(D, 'fee') - 1 && 'Every further card: he draws 1'].filter(Boolean).map((s) => s[0].toUpperCase() + s.slice(1));
  },

  // what the skills of both teams do to the numbers of a duel; '' = nothing
  duelNotes() {
    const { M } = this, say = (T, m) => traits(m, 'edge').map(([, e]) => `${m.short}: ${e.mine ? `${T.side ? 'theirs' : 'yours'} +${e.mine}` : `${T.side ? 'yours' : 'theirs'} -${e.theirs}`}${e.suit ? ` with ${SUITS[e.suit].name}` : e.same ? ' if the suits match' : e.behind ? ' while behind' : e.few ? ` with ${e.few} cards or fewer` : ''}`);
    const L = M.teams.flatMap((T) => T.men.filter((m) => !out(M, m)).flatMap((m) => say(T, m))), D = M.teams[1]; if (rule(D, 'plus')) L.push(`${D.name}: theirs +${rule(D, 'plus')}`);
    return L.join('. ');
  },
  // a curse, before it goes into the deck
  drawHex(r) { const H = this.hex; if (H && this.clock > H.until) this.hex = null; else if (H) drawCard(r, H.card, HEX); },

  // ---- questions ----
  whom(q) {
    return { exhaust: ['Who is exhausted?', 'It waits on him until he has the ball.'], challenge: ['You have won: who is stunned?', 'He takes no part in the next turn.'],
      mute: ['Who is switched off?', 'None of his skills work until the turn is over.'], push: ['Who moves an area forward?', 'Then you pass the ball on.'], marshal: ['Who moves closer to the ball?', 'He goes one area towards it.'] }[q.why];
  },
  // true = said
  asksCard(q, say) {
    const text = { heal: [q.first ? 'And a second red card' : 'Put 2 red cards down', 'Your goal gets 1 HP back. Once a match.'], poach: ['Poach: put a card down', 'Then you take one of theirs. A curse will do.'],
      veto: [`${q.against && cardName(q.against.card)}: let it work?`, `Put a special card down, and it does nothing.`], tax: ['Income Tax: put a card down', 'You begin this turn with 4 cards or more.'], tribute: ['Give him a card?', 'Or he draws 2.'] }[q.why];
    if (text) { say(...text); return true; }
    if (q.why !== 'retry') return false;
    const J = q.judge, w = why(J), c = q.seen[0];
    this.openReveal({ side: 0, cards: [c], who: q.who, skill: q.skill }); this.show.judge = true; for (const k of this.show.cards) k.from = PILES[c.side].deck;
    say(`${suitTag(c)}: ${(J.ok ? w.yes : w.no).toLowerCase()}`, `${w.ask.replace('{m}', J.who.short)} Put a card of yours in its place, or leave it.`);
    return true;
  },
};
