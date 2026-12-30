// The national squads: 20 players for each of the 20 nations (3 GK, 6 DF, 6 MF, 5 FW), with a name and a face of their own. Unlike the
// archetypes of players.js they are the same people in every run, commons and rares too.
//
// Nobody's numbers are typed in here. A player is an archetype of his position and rarity (`base`), seen through how his country plays
// (NATIONS[..].play: a share on everything, points on single stats), with a little of his own on top. So a common German defender
// is stronger than a common Vietnamese one, who is quicker: that is on purpose (user's wish), the rarity does not even it out.
// Stars (epic, legendary) are written by hand in STARS; their skills are in national_skills.js, found by the id of the player.
import { makeRng, hashSeed } from '../rng.js';
import { NATION_LIST, fullName } from './nations.js';

export const SQUAD_SIZE = 20;
export const SQUAD_SHAPE = { GK: 3, DF: 6, MF: 6, FW: 5 };
// How many of each rarity a squad has, by the strength of the country.
export const SQUAD_RARITY = { A: [5, 9, 4, 2], B: [7, 9, 3, 1], C: [9, 8, 2, 1] };

// [name, rarity, archetype of players.js whose numbers he starts from, style, { high, low } in the box]. The id counts per nation and
// position in this order: the first German defender is df_ger1. Stars who were in the game before keep their old id and their place.
const STARS = {
  BRA: {
    GK: [['Caua Monteiro', 3, 'gk8', 'Rainforest Keeper']], DF: [['Ubirajara Penha', 3, 'df4', 'River Snake']],
    MF: ['mf16', ['Teo Marambaia', 3, 'mf5', 'Drummer']], FW: ['fw15', ['Wendel Araguaia', 3, 'fw5', 'Jungle Cat', { low: 0.15 }]],
  },
  ARG: {
    GK: [['Horacio Villagra', 3, 'gk3', 'Man of Ice']], DF: [['Ezequiel Maldona', 3, 'df12', 'High Flyer']],
    MF: [['Leandro Quirque', 3, 'mf14', 'Gaucho'], ['Valentino Arriaga', 4, 'mf16', 'The Sun']], FW: ['fw13', ['Maximo Estrella', 4, 'fw16', 'The Star', { low: 0.2 }]],
  },
  FRA: {
    GK: [['Yohan Castelain', 3, 'gk9', 'Cathedral Guard']], DF: [['Moussa Delacroix', 3, 'df13', 'Musketeer']],
    MF: ['mf15', ['Theo Garance', 3, 'mf13', 'Early Bird']], FW: [['Kylan Mercier', 3, 'fw19', 'Tower', { high: 0.25 }], ['Raphael Soleil', 4, 'fw15', 'The King']],
  },
  GER: {
    GK: ['gk3'], DF: ['df14', ['Matthias Kron', 3, 'df12', 'Eagle']],
    MF: [['Jannik Reuter', 3, 'mf5', 'Clockmaker'], ['Maximilian Adler', 4, 'mf15', 'The Express']], FW: [['Lennart Bachwald', 3, 'fw14', 'Wolf', { high: 0.15 }]],
  },
  ESP: {
    GK: ['gk9'], DF: [['Alvaro Montenegro', 3, 'df4', 'Bull']],
    MF: [['Iago Belmonte', 3, 'mf5', 'Dancer'], ['Cristobal Navarro', 4, 'mf15', 'The Admiral']], FW: [['Ruben Zafra', 3, 'fw13', 'Matador', { low: 0.2 }], ['Leon Cazador', 4, 'fw15', 'The Horns', { high: 0.2 }]],
  },
  ENG: {
    GK: [['Barnaby Locke', 3, 'gk3', 'Raven']], DF: [['Duncan Ashworth', 3, 'df4', 'Bulldog', { high: 0.2 }]],
    MF: [['Rhys Calloway', 3, 'mf13', 'Knight'], ['Arthur Penhaligon', 4, 'mf15', 'The Chosen']], FW: ['fw14', ['Percy Fairfax', 4, 'fw15', 'The Lion', { high: 0.2 }]],
  },
  ITA: {
    GK: [['Emanuele Roccaforte', 3, 'gk9', 'Gladiator']], DF: ['df12'],
    MF: [['Sandro Vesperi', 3, 'mf5', 'Masked Man']], FW: [['Marco Vesuviani', 4, 'fw15', 'The Volcano', { high: 0.2 }]],
  },
  NED: {
    GK: [], DF: [['Joost van Rijn', 3, 'df13', 'Miller']],
    MF: ['mf13', ['Sander Leeuwen', 4, 'mf16', 'The Captain']], FW: ['fw5'],
  },
  POR: {
    GK: [['Nuno Albarran', 3, 'gk8', 'Eight Arms']], DF: [['Goncalo Serpa', 3, 'df12', 'Navigator']],
    MF: ['mf14'], FW: [['Vasco Monforte', 4, 'fw15', 'The Wave', { high: 0.25 }]],
  },
  NOR: { GK: ['gk10'], DF: ['df4'], MF: [['Sindre Ulvang', 3, 'mf14', 'Spearman']], FW: ['fw19'] },
  RUS: {
    GK: [['Yegor Zimin', 3, 'gk3', 'Snowman']], DF: [['Potap Medvezhin', 3, 'df4', 'Bear', { high: 0.15 }]],
    MF: [['Kirill Lebedin', 3, 'mf5', 'First Dancer']], FW: [['Ruslan Zvezdin', 4, 'fw15', 'The Flame', { high: 0.25 }]],
  },
  GRE: {
    GK: [['Stavros Kalamaris', 3, 'gk9', 'Stone Eyes']], DF: [['Leonidas Arkas', 3, 'df4', 'Hoplite']],
    MF: [], FW: [['Alexandros Dimaras', 4, 'fw15', 'The God of War', { low: 0.15 }]],
  },
  NGA: {
    GK: [['Obinna Akande', 3, 'gk3', 'Elephant']], DF: ['df13'],
    MF: [['Tobi Falade', 3, 'mf5', 'Messenger']], FW: [['Olu Shangode', 4, 'fw15', 'The Storm', { high: 0.15 }]],
  },
  SEN: {
    GK: ['gk8'], DF: [['Khadim Sarrane', 3, 'df4', 'Old Tree', { high: 0.2 }]],
    MF: [['Moctar Diagne', 3, 'mf13', 'Rally Driver']], FW: [['Assane Terangue', 4, 'fw15', 'The King of Home']],
  },
  EGY: {
    GK: [['Karim Mansouri', 3, 'gk9', 'Sphinx']], DF: [['Sherif Halim', 3, 'df13', 'Judge']],
    MF: [], FW: [['Ramses Fahmy', 4, 'fw16', 'The Eye', { high: 0.15 }]],
  },
  USA: {
    GK: [['Boone Whitaker', 3, 'gk9', 'Bison']], DF: [['Tyrell Knox', 3, 'df4', 'Quarterback Hunter']],
    MF: ['mf5'], FW: [['Chase Holloway', 4, 'fw15', 'The Astronaut', { high: 0.25 }]],
  },
  MEX: {
    GK: [['Teo Barragan', 3, 'gk8', 'Luchador']], DF: [['Temoc Rios', 3, 'df4', 'Temple Guard']],
    MF: [['Adan Quetzal', 3, 'mf5', 'Serpent']], FW: ['fw16'],
  },
  JPN: {
    GK: ['gk11'], DF: [['Raizo Kurogane', 3, 'df13', 'Samurai']],
    MF: [['Hayate Mochizuki', 3, 'mf5', 'Ninja']], FW: [['Ryuji Tatsumine', 3, 'fw13', 'Dragon']],
  },
  KOR: {
    GK: [['Baek Seung-ri', 3, 'gk8', 'Admiral']], DF: [['Ma Tae-gon', 3, 'df13', 'Black Belt']],
    MF: [['Cha Do-yun', 3, 'mf5', 'Idol']], FW: [['Kang Ho-rang', 4, 'fw15', 'The Tiger', { high: 0.15 }]],
  },
  VIE: {
    GK: [], DF: ['df15'],
    MF: [['Ly Gia Huy', 3, 'mf5', 'Lotus']], FW: [['Dinh Thien Phong', 3, 'fw5', 'Village Hero', { low: 0.2 }]],
  },
};

// combinations the hat must not make: there are footballers with these names
const REAL = ['Ousmane Camara', 'Marcos Delgado', 'Hugo Blanco', 'Javi Blanco', 'Mamadou Sow', 'Rafael Lagos'];

const round = (v) => Math.round(v * 2) / 2;

// `archetypes`: the entries of players.js, by id. `skillsOf(id, base)`: what a star starts with.
export function nationalSquads(archetypes, skillsOf) {
  const byKind = (pos, rarity) => Object.values(archetypes).filter((p) => p.pos === pos && p.rarity === rarity), out = [];
  const used = new Set([...REAL, ...Object.values(archetypes).filter((p) => p.nation).map((p) => p.name)]);
  for (const n of NATION_LIST) for (const list of Object.values(STARS[n.id])) for (const s of list) if (typeof s !== 'string') used.add(s[0]);
  for (const n of NATION_LIST) {
    const rng = makeRng(hashSeed('national squad', n.id)), { all, guts = 0, ...plus } = n.play, stars = STARS[n.id];
    const make = (id, name, rarity, base, style, box) => {
      const stats = Object.fromEntries(Object.entries(base.stats).map(([k, v]) => [k, Math.max(2, Math.min(rarity === 4 ? 20 : 19, round(v * all + (plus[k] ?? 0) * (v < 6 ? 0.5 : 1) + rng.range(-0.7, 0.7))))]));
      const p = { ...base, id, name, nation: n.id, style, rarity, stats, guts: Math.round(base.guts * (0.6 + 0.4 * all) + guts + rng.range(-3, 3)), box, agg: base.agg };
      return { ...p, skills: rarity >= 3 ? skillsOf(id, base) : [...base.skills] };
    };
    // names out of a hat, so that hardly any comes twice in a squad
    const hat = { first: [], last: [] }, draw = (k) => { if (!hat[k].length) hat[k] = rng.shuffle(n[k]); return hat[k].pop(); };
    const nameOf = () => { let name; do name = fullName(rng, n.id, draw('first'), draw('last')); while (used.has(name)); used.add(name); return name; };
    const count = {}, id = (pos) => `${pos.toLowerCase()}_${n.id.toLowerCase()}${count[pos] = (count[pos] ?? 0) + 1}`;
    let [, rares] = SQUAD_RARITY[n.tier];
    for (const [pos, list] of Object.entries(stars)) for (const s of list) if (typeof s !== 'string') out.push(make(id(pos), s[0], s[1], archetypes[s[2]], s[3], s[4] ?? null));
    // everybody else, line by line and in turns, so that the rares are spread over the whole team
    const left = Object.entries(SQUAD_SHAPE).map(([pos, k]) => ({ pos, k: k - stars[pos].length, seen: {} }));
    while (left.some((l) => l.k)) for (const l of left) {
      if (!l.k) continue;
      l.k--;
      const rarity = rares-- > 0 ? 2 : 1;
      if (!l.seen[rarity]?.length) l.seen[rarity] = rng.shuffle(byKind(l.pos, rarity)); // no two of a kind while there is a choice
      const base = l.seen[rarity].pop();
      out.push(make(id(l.pos), nameOf(), rarity, base, base.style, base.box));
    }
  }
  return out;
}

// All 20 of a nation, the stars from before included: for the country packs, and one day for a World Cup.
export const squadOf = (players, nationId) => players.filter((p) => p.nation === nationId);
