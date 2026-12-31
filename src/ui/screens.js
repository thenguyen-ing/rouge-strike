// Screen registry. Each screen: { enter(g, data), event(g, ev), update(g, dt), draw(g, r, dt) }.
import { settings, collection } from './screens_system.js';
import { title } from './screens_title.js';
import { help, lessons, level, starter, club, end } from './screens_menu.js';
import { squad } from './screens_squad.js';
import { map } from './screens_map.js';
import { intro, rest, event, reward } from './screens_run.js';
import { hub, players, tactics, store, training } from './screens_shop.js';
import { prize, pack } from './screens_pack.js';
import { match } from './screens_match.js';
import { lab } from './screens_lab.js';
import { cards, cards_map, cards_match, cards_club, cards_learn, cards_event, cards_over } from './cardmode/screens.js';
import { wager, market, scores } from './screens_extra.js';

export const SCREENS = { title, help, lessons, level, starter, club, end, map, intro, squad, shop: hub, shop_players: players, shop_tactics: tactics, shop_store: store, shop_training: training, prize, pack, lab, rest, event, reward, match, wager, market, scores, settings, collection, cards, cards_map, cards_match, cards_club, cards_learn, cards_event, cards_over };

// Which screen shows each run phase (used by g.route()).
export const PHASE_SCREEN = {
  map: 'map', intro: 'intro', shop: 'shop', lab: 'lab', rest: 'rest', event: 'event', wager: 'wager', market: 'market',
  perk: 'reward', reward: 'reward', over: 'end', won: 'end',
};

// The screen a run in progress goes on with: a pack that lies open comes first.
export const screenOf = (run) => (run.pack ? (run.pack.won ? 'prize' : 'pack') : PHASE_SCREEN[run.phase] || 'map');

// Screens of a run in progress: the pause menu opens here and the run is saved.
export const IN_RUN = new Set(['map', 'intro', 'squad', 'shop', 'shop_players', 'shop_tactics', 'shop_store', 'shop_training', 'prize', 'pack', 'lab', 'rest', 'event', 'reward', 'match', 'wager', 'market']);

// Background music per screen. 'map' stands for the song of the stage (mapTrack).
export const MUSIC = {
  title: 'menu', help: 'menu', lessons: 'menu', club: 'menu', level: 'menu', starter: 'menu', scores: 'menu', settings: 'menu', collection: 'menu', cards: 'menu', cards_club: 'shop', cards_over: 'menu', // (the other screens of the card mode have a `song`)
  map: 'map', squad: 'map', lab: 'map', rest: 'map', event: 'map', reward: 'map', wager: 'map', market: 'shop',
  shop: 'shop', shop_players: 'shop', shop_tactics: 'shop', shop_store: 'shop', shop_training: 'shop', prize: 'shop', pack: 'shop', intro: 'map', // the match and the end of a run choose their own (main.js, `song` in cardmode/screens.js)
};
