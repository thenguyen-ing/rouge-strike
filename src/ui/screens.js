// Screen registry. Each screen: { enter(g, data), event(g, ev), update(g, dt), draw(g, r, dt) }.
import { settings, collection } from './screens_system.js';
import { title, help, lessons, level, starter, club, end } from './screens_menu.js';
import { squad } from './screens_squad.js';
import { map } from './screens_map.js';
import { intro, shop, rest, event, reward } from './screens_run.js';
import { match } from './screens_match.js';
import { lab } from './screens_lab.js';
import { wager, market, scores } from './screens_extra.js';

export const SCREENS = { title, help, lessons, level, starter, club, end, map, intro, squad, shop, lab, rest, event, reward, match, wager, market, scores, settings, collection };

// Which screen shows each run phase (used by g.route()).
export const PHASE_SCREEN = {
  map: 'map', intro: 'intro', shop: 'shop', lab: 'lab', rest: 'rest', event: 'event', wager: 'wager', market: 'market',
  perk: 'reward', reward: 'reward', over: 'end', won: 'end',
};

// Screens of a run in progress: the pause menu opens here and the run is saved.
export const IN_RUN = new Set(['map', 'intro', 'squad', 'shop', 'lab', 'rest', 'event', 'reward', 'match', 'wager', 'market']);

// Background music per screen. 'map' stands for the song of the stage (mapTrack).
export const MUSIC = {
  title: 'menu', help: 'menu', lessons: 'menu', club: 'menu', level: 'menu', starter: 'menu', scores: 'menu', settings: 'menu', collection: 'menu',
  map: 'map', squad: 'map', lab: 'map', rest: 'map', event: 'map', reward: 'map', wager: 'map', market: 'shop',
  shop: 'shop', intro: 'map', // the match and the end of a run choose their own (main.js)
};
