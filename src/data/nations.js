// Nationalities. Names are generated from these pools, so a player's name always fits his country.
// flag: { h|v: stripes top-to-bottom / left-to-right } plus an optional mark drawn on top (see ui/flags.js).
// All names are invented combinations of common names; keep full names of real footballers out of reach.
const N = (id, name, flag, first, last) => ({ id, name, flag, first: first.split(' '), last: last.split(' '), tier: PLAY[id][0], play: PLAY[id][1] });

// How a country plays: its tier (A strongest; how many stars its squad has, squads.js), a share on every stat (`all`), points on
// single ones, and Guts. Body and style as people know them from real football: tall and heavy in the north of Europe, quick and
// strong in West Africa, small, quick and tireless in East Asia. The looks that go with it are FOLK in ui/look.js.
const PLAY = {
  BRA: ['A', { all: 1.03, dri: 1, tec: 0.8, blk: -0.5 }],
  ARG: ['A', { all: 1.03, dri: 0.6, tec: 0.6, tac: 0.4, pow: -0.3, guts: 1 }],
  FRA: ['A', { all: 1.04, spd: 0.8, pow: 0.6 }],
  GER: ['A', { all: 1.04, pow: 0.9, blk: 0.5, tec: 0.2, guts: 4 }],
  ESP: ['A', { all: 1.03, pas: 1.2, tec: 0.9, pow: -0.8 }],
  ENG: ['A', { all: 1.02, pow: 0.7, sho: 0.4, blk: 0.4, guts: 3 }],
  ITA: ['B', { all: 1.01, blk: 0.9, int: 0.8, tac: 0.4, dri: -0.4 }],
  NED: ['B', { all: 1.01, pas: 0.6, pow: 0.5, tec: 0.3 }],
  POR: ['B', { all: 1.01, dri: 0.6, tec: 0.6, sho: 0.2 }],
  NOR: ['B', { all: 0.99, pow: 1.4, blk: 0.7, spd: -0.3, tec: -0.5, guts: 3 }],
  RUS: ['B', { all: 0.97, pow: 1.2, blk: 0.6, spd: -0.5, guts: 3 }],
  GRE: ['C', { all: 0.95, blk: 1, int: 0.5, tac: 0.4, spd: -0.4, dri: -0.5, guts: 2 }],
  NGA: ['B', { all: 0.98, spd: 1.2, pow: 0.8, tec: -0.5 }],
  SEN: ['B', { all: 0.98, spd: 1, pow: 0.9, pas: -0.4, guts: 2 }],
  EGY: ['C', { all: 0.95, spd: 0.6, dri: 0.4, tec: 0.2, pow: -0.2 }],
  USA: ['B', { all: 0.97, spd: 0.6, pow: 0.5, tec: -0.6, guts: 5 }],
  MEX: ['B', { all: 0.97, dri: 0.6, tec: 0.4, spd: 0.2, pow: -0.6 }],
  JPN: ['B', { all: 0.98, tec: 0.9, spd: 0.7, pas: 0.6, pow: -1.2, guts: 5 }],
  KOR: ['B', { all: 0.97, spd: 0.9, tac: 0.4, pow: -0.4, guts: 7 }],
  VIE: ['C', { all: 0.92, spd: 0.9, tec: 0.5, dri: 0.3, blk: -0.7, pow: -1.6, guts: 1 }],
};

export const NATIONS = Object.fromEntries([
  N('BRA', 'Brazil', { h: ['#1f9a4a'], mark: 'diamond', c: '#ffd83a', c2: '#2a4aa8' },
    'Caio Davi Enzo Igor Joao Luan Murilo Otavio Raul Tiago Vitor Yago', 'Almada Barreto Cardoso Duarte Farias Lacerda Macedo Nogueira Peixoto Queiroz Teles Vilela Arruda Bragan Falcone Mourao Sampaio Veloso'),
  N('ARG', 'Argentina', { h: ['#7ac0f0', '#ffffff', '#7ac0f0'], mark: 'dot', c: '#ffc83a' },
    'Bruno Ciro Dante Facundo Gaspar Ivan Joaquin Lautaro Nahuel Ramiro Santino Tobias', 'Acosta Bustos Cabral Ferreyra Godoy Ledesma Maidana Ojeda Pereyra Quiroga Sosa Villalba Arce Bordon Funes Lucero Roldan Zapata'),
  N('USA', 'United States', { h: ['#d23a3a', '#ffffff', '#d23a3a', '#ffffff', '#d23a3a'], mark: 'canton', c: '#2a3a8a' },
    'Austin Blake Carter Dylan Hunter Jace Logan Mason Parker Ryder Trevor Wyatt', 'Abbott Bishop Coleman Dawson Ellis Foster Griffin Hayes Mercer Porter Sutton Walsh Barnes Crawford Harlow Nash Randall Tucker'),
  N('MEX', 'Mexico', { v: ['#1a7a4a', '#ffffff', '#d2303a'], mark: 'dot', c: '#a8683a' },
    'Alonso Beto Chuy Emilio Fermin Gael Hector Lalo Memo Paco Rodrigo Ulises', 'Aguirre Barrera Cano Escobedo Fuentes Galindo Ibarra Luna Montoya Olvera Renteria Zavala Beltran Cordova Duran Lozada Pineda Tovar'),
  N('ENG', 'England', { h: ['#ffffff'], mark: 'cross', c: '#d2303a' },
    'Alfie Callum Elliot Freddie George Harvey Jamie Liam Ollie Reece Toby Wes', 'Ashby Barlow Crowther Dunmore Fenwick Garside Hartley Kirkby Lockwood Marsden Pemberton Thorne Bramley Colston Hadley Oakes Radcliffe Wexford'),
  N('FRA', 'France', { v: ['#2a4ab8', '#ffffff', '#e03a4a'] },
    'Adrien Bastien Clement Damien Etienne Florian Gaspard Jules Lucien Mathis Remy Yannick', 'Arnaud Besson Chevalier Delorme Fabre Garnier Lambert Marchal Pelletier Renaud Tessier Vidal Boucher Carpentier Duval Leclair Morel Poirier'),
  N('GER', 'Germany', { h: ['#1a1a1a', '#d2303a', '#ffc83a'] },
    'Anton Bastian Dieter Emil Felix Henrik Jonas Konrad Lars Moritz Oskar Till', 'Albrecht Brandt Dietrich Engel Falk Hartmann Keller Lindner Rademacher Seidel Vogt Winkler Bergmann Eckert Gruber Hoffner Kessel Steiner'),
  N('ITA', 'Italy', { v: ['#1f9a4a', '#ffffff', '#d2303a'] },
    'Aldo Carlo Dario Elio Fabio Gino Luca Matteo Nico Pietro Renzo Tommaso', 'Amato Bellini Caruso Donati Ferrante Galli Lombardi Moretti Pagani Rinaldi Santoro Vitale Basile Colombo Fontana Greco Marchetti Testa'),
  N('ESP', 'Spain', { h: ['#d2303a', '#ffc83a', '#ffc83a', '#d2303a'] },
    'Adrian Borja Cesar Dario Eneko Gonzalo Hugo Iker Javi Marcos Oriol Unai', 'Arrieta Blanco Cuesta Delgado Escudero Gallego Herrero Lozano Mendizabal Pascual Rubio Serrano Aldana Carmona Ferrer Ibarguen Olmedo Vallejo'),
  N('POR', 'Portugal', { v: ['#1a7a3a', '#1a7a3a', '#d2303a', '#d2303a', '#d2303a'], mark: 'dot', c: '#ffd83a' },
    'Afonso Bento Duarte Filipe Goncalo Henrique Lourenco Martim Nelson Rafael Simao Tomas', 'Abrantes Branco Coelho Esteves Figueira Leitao Matos Pacheco Rocha Seabra Tavares Vasco Azevedo Cabrita Falcao Lagos Meireles Salgado'),
  N('NED', 'Netherlands', { h: ['#d2303a', '#ffffff', '#2a4ab8'] },
    'Bas Daan Floris Gijs Jelle Koen Luuk Niels Pim Ruben Sven Thijs', 'Bakker Dekker Hoekstra Jansma Kramer Meijer Postma Smit Terpstra Veenstra Visser Zijlstra Boersma Dijkstra Haan Mulder Schouten Wouters'),
  N('NOR', 'Norway', { h: ['#d2303a'], mark: 'nordic', c: '#ffffff', c2: '#2a3a8a' },
    'Aksel Bjorn Eirik Finn Haakon Jorn Leif Magnus Nils Odd Sindre Trygve', 'Aasen Bakken Dahl Eide Fjeld Haugen Lund Moen Nygard Rask Solberg Vik Berg Foss Holte Lien Sandvik Tveit'),
  N('RUS', 'Russia', { h: ['#ffffff', '#2a4ab8', '#d2303a'] },
    'Arseny Boris Dmitri Fyodor Gleb Ilya Lev Maxim Pavel Roman Timofey Vadim', 'Antipov Belov Drozdov Gromov Kalugin Larin Morozov Orlov Pankov Sorokin Tarasov Vetrov Baranov Chernov Fokin Isakov Rybakov Zhdanov'),
  N('GRE', 'Greece', { h: ['#2a6ac8', '#ffffff', '#2a6ac8', '#ffffff', '#2a6ac8'], mark: 'cross_canton', c: '#2a6ac8', c2: '#ffffff' },
    'Aris Christos Fotis Giorgos Ilias Kostas Manolis Nikos Petros Spyros Thanos Yannis', 'Andreou Bakas Doukas Fotiou Kazan Lekkas Marinos Pappas Raptis Stathis Tsakiris Vlachos Drakos Galanis Kouris Manos Petrou Zervas'),
  N('NGA', 'Nigeria', { v: ['#1a8a4a', '#ffffff', '#1a8a4a'] },
    'Ade Chidi Dayo Emeka Femi Ikenna Kelechi Nnamdi Obi Segun Tunde Uche', 'Abiola Adeyemi Bankole Chukwu Eze Ibekwe Lawal Nwosu Obiora Okafor Onuoha Sanusi Balogun Danjuma Ekong Igwe Olawale Umeh'),
  N('SEN', 'Senegal', { v: ['#1a8a4a', '#ffd83a', '#d2303a'], mark: 'dot', c: '#1a8a4a' },
    'Alioune Babacar Cheikh Demba Elimane Fallou Ibou Lamine Mamadou Ousmane Pape Serigne', 'Badji Camara Dieng Fall Gaye Kasse Lo Mbengue Ndoye Seck Thiam Wade Barry Cisse Diatta Faye Ndao Sow'),
  N('EGY', 'Egypt', { h: ['#d2202a', '#ffffff', '#1a1a1a'], mark: 'dot', c: '#d8a83a' },
    'Adel Amr Bassem Farid Hany Ihab Kamal Magdy Nader Sameh Tamer Walid', 'Abdou Badawi Darwish Ezzat Gamal Helmy Kandil Labib Osman Rashad Shaker Zaki Ashour Fathy Hamdy Mokhtar Nabil Yassin'),
  N('JPN', 'Japan', { h: ['#ffffff'], mark: 'dot', c: '#d2303a' },
    'Akira Daichi Haruto Itsuki Kenji Makoto Naoki Ren Riku Shun Takumi Yuto', 'Aoki Fujita Hamada Inoue Kimura Matsuda Nakano Okada Sakai Takeda Ueno Yamane Arai Hoshino Kudo Mori Shibata Watari'),
  N('KOR', 'South Korea', { h: ['#ffffff'], mark: 'taegeuk', c: '#d2303a', c2: '#2a4ab8' },
    'Dong-hyun Gun-woo Ha-jun Ji-ho Jun-seo Min-jae Seo-jun Si-woo Tae-yang Woo-bin Ye-jun Young-ho', 'Bae Cho Han Jang Jung Kang Kwon Lim Noh Seo Shin Yoon Baek Gu Hong Nam Oh Yang'),
  N('VIE', 'Vietnam', { h: ['#d2202a'], mark: 'star', c: '#ffd83a' },
    'Bao Dat Dung Hieu Hung Khoa Long Minh Phong Quan Son Tuan', 'Bui Dang Dinh Do Ho Huynh Le Ngo Nguyen Pham Tran Vu Cao Duong Luong Mai Phan Trinh'),
].map((n) => [n.id, n]));

// Football regions, used by the region perks (perks.js).
export const REGIONS = {
  americas: { id: 'americas', name: 'Americas',        nations: ['BRA', 'ARG', 'USA', 'MEX'] },
  north:    { id: 'north',    name: 'Northern Europe', nations: ['ENG', 'GER', 'NED', 'NOR', 'RUS'] },
  south:    { id: 'south',    name: 'Southern Europe', nations: ['FRA', 'ITA', 'ESP', 'POR', 'GRE'] },
  africa:   { id: 'africa',   name: 'Africa',          nations: ['NGA', 'SEN', 'EGY'] },
  asia:     { id: 'asia',     name: 'Asia',            nations: ['JPN', 'KOR', 'VIE'] },
};
export const inRegion = (nationId, regionId) => REGIONS[regionId].nations.includes(nationId);
export const NATION_LIST = Object.values(NATIONS);

const FAMILY_FIRST = new Set(['VIE', 'KOR']);
const MIDDLE = { VIE: 'Van Duc Quoc Thanh Xuan Huu Trong Ngoc'.split(' ') }; // Vietnamese names have three parts

export function genName(rng, nationId) {
  const n = NATIONS[nationId];
  return fullName(rng, nationId, rng.pick(n.first), rng.pick(n.last));
}
export function fullName(rng, nationId, first, last) {
  const middle = MIDDLE[nationId] ? `${rng.pick(MIDDLE[nationId])} ` : '';
  return FAMILY_FIRST.has(nationId) ? `${last} ${middle}${first}` : `${first} ${last}`;
}

// Like genName, but never returns a name already in `used` (which it extends).
export function uniqueName(rng, nationId, used) {
  let name;
  do { name = genName(rng, nationId); } while (used.has(name));
  used.add(name);
  return name;
}

// The short name printed on small cards.
export const shortName = (p) => (p.name.startsWith('Mystery ') ? `No ${p.name.slice(8)}` : p.name.split(' ').pop());
