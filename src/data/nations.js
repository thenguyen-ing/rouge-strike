// Nationalities. Names are generated from these pools, so a player's name always fits his country.
// flag: { h|v: stripes top-to-bottom / left-to-right } plus an optional mark drawn on top (see ui/flags.js).
// All names are invented combinations of common names; keep full names of real footballers out of reach.
const N = (id, name, flag, first, last) => ({ id, name, flag, first: first.split(' '), last: last.split(' ') });

export const NATIONS = Object.fromEntries([
  N('BRA', 'Brazil', { h: ['#1f9a4a'], mark: 'diamond', c: '#ffd83a', c2: '#2a4aa8' },
    'Caio Davi Enzo Igor Joao Luan Murilo Otavio Raul Tiago Vitor Yago', 'Almada Barreto Cardoso Duarte Farias Lacerda Macedo Nogueira Peixoto Queiroz Teles Vilela'),
  N('ARG', 'Argentina', { h: ['#7ac0f0', '#ffffff', '#7ac0f0'], mark: 'dot', c: '#ffc83a' },
    'Bruno Ciro Dante Facundo Gaspar Ivan Joaquin Lautaro Nahuel Ramiro Santino Tobias', 'Acosta Bustos Cabral Ferreyra Godoy Ledesma Maidana Ojeda Pereyra Quiroga Sosa Villalba'),
  N('USA', 'United States', { h: ['#d23a3a', '#ffffff', '#d23a3a', '#ffffff', '#d23a3a'], mark: 'canton', c: '#2a3a8a' },
    'Austin Blake Carter Dylan Hunter Jace Logan Mason Parker Ryder Trevor Wyatt', 'Abbott Bishop Coleman Dawson Ellis Foster Griffin Hayes Mercer Porter Sutton Walsh'),
  N('MEX', 'Mexico', { v: ['#1a7a4a', '#ffffff', '#d2303a'], mark: 'dot', c: '#a8683a' },
    'Alonso Beto Chuy Emilio Fermin Gael Hector Lalo Memo Paco Rodrigo Ulises', 'Aguirre Barrera Cano Escobedo Fuentes Galindo Ibarra Luna Montoya Olvera Renteria Zavala'),
  N('ENG', 'England', { h: ['#ffffff'], mark: 'cross', c: '#d2303a' },
    'Alfie Callum Elliot Freddie George Harvey Jamie Liam Ollie Reece Toby Wes', 'Ashby Barlow Crowther Dunmore Fenwick Garside Hartley Kirkby Lockwood Marsden Pemberton Thorne'),
  N('FRA', 'France', { v: ['#2a4ab8', '#ffffff', '#e03a4a'] },
    'Adrien Bastien Clement Damien Etienne Florian Gaspard Jules Lucien Mathis Remy Yannick', 'Arnaud Besson Chevalier Delorme Fabre Garnier Lambert Marchal Pelletier Renaud Tessier Vidal'),
  N('GER', 'Germany', { h: ['#1a1a1a', '#d2303a', '#ffc83a'] },
    'Anton Bastian Dieter Emil Felix Henrik Jonas Konrad Lars Moritz Oskar Till', 'Albrecht Brandt Dietrich Engel Falk Hartmann Keller Lindner Rademacher Seidel Vogt Winkler'),
  N('ITA', 'Italy', { v: ['#1f9a4a', '#ffffff', '#d2303a'] },
    'Aldo Carlo Dario Elio Fabio Gino Luca Matteo Nico Pietro Renzo Tommaso', 'Amato Bellini Caruso Donati Ferrante Galli Lombardi Moretti Pagani Rinaldi Santoro Vitale'),
  N('ESP', 'Spain', { h: ['#d2303a', '#ffc83a', '#ffc83a', '#d2303a'] },
    'Adrian Borja Cesar Dario Eneko Gonzalo Hugo Iker Javi Marcos Oriol Unai', 'Arrieta Blanco Cuesta Delgado Escudero Gallego Herrero Lozano Mendizabal Pascual Rubio Serrano'),
  N('POR', 'Portugal', { v: ['#1a7a3a', '#1a7a3a', '#d2303a', '#d2303a', '#d2303a'], mark: 'dot', c: '#ffd83a' },
    'Afonso Bento Duarte Filipe Goncalo Henrique Lourenco Martim Nelson Rafael Simao Tomas', 'Abrantes Branco Coelho Esteves Figueira Leitao Matos Pacheco Rocha Seabra Tavares Vasco'),
  N('NED', 'Netherlands', { h: ['#d2303a', '#ffffff', '#2a4ab8'] },
    'Bas Daan Floris Gijs Jelle Koen Luuk Niels Pim Ruben Sven Thijs', 'Bakker Dekker Hoekstra Jansma Kramer Meijer Postma Smit Terpstra Veenstra Visser Zijlstra'),
  N('NOR', 'Norway', { h: ['#d2303a'], mark: 'nordic', c: '#ffffff', c2: '#2a3a8a' },
    'Aksel Bjorn Eirik Finn Haakon Jorn Leif Magnus Nils Odd Sindre Trygve', 'Aasen Bakken Dahl Eide Fjeld Haugen Lund Moen Nygard Rask Solberg Vik'),
  N('NGA', 'Nigeria', { v: ['#1a8a4a', '#ffffff', '#1a8a4a'] },
    'Ade Chidi Dayo Emeka Femi Ikenna Kelechi Nnamdi Obi Segun Tunde Uche', 'Abiola Adeyemi Bankole Chukwu Eze Ibekwe Lawal Nwosu Obiora Okafor Onuoha Sanusi'),
  N('SEN', 'Senegal', { v: ['#1a8a4a', '#ffd83a', '#d2303a'], mark: 'dot', c: '#1a8a4a' },
    'Alioune Babacar Cheikh Demba Elimane Fallou Ibou Lamine Mamadou Ousmane Pape Serigne', 'Badji Camara Dieng Fall Gaye Kasse Lo Mbengue Ndoye Seck Thiam Wade'),
  N('JPN', 'Japan', { h: ['#ffffff'], mark: 'dot', c: '#d2303a' },
    'Akira Daichi Haruto Itsuki Kenji Makoto Naoki Ren Riku Shun Takumi Yuto', 'Aoki Fujita Hamada Inoue Kimura Matsuda Nakano Okada Sakai Takeda Ueno Yamane'),
  N('KOR', 'South Korea', { h: ['#ffffff'], mark: 'taegeuk', c: '#d2303a', c2: '#2a4ab8' },
    'Dong-hyun Gun-woo Ha-jun Ji-ho Jun-seo Min-jae Seo-jun Si-woo Tae-yang Woo-bin Ye-jun Young-ho', 'Bae Cho Han Jang Jung Kang Kwon Lim Noh Seo Shin Yoon'),
  N('VIE', 'Vietnam', { h: ['#d2202a'], mark: 'star', c: '#ffd83a' },
    'Bao Dat Dung Hieu Hung Khoa Long Minh Phong Quan Son Tuan', 'Bui Dang Dinh Do Ho Huynh Le Ngo Nguyen Pham Tran Vu'),
].map((n) => [n.id, n]));

// Football regions, used by the region perks (perks.js).
export const REGIONS = {
  americas: { id: 'americas', name: 'Americas',        nations: ['BRA', 'ARG', 'USA', 'MEX'] },
  north:    { id: 'north',    name: 'Northern Europe', nations: ['ENG', 'GER', 'NED', 'NOR'] },
  south:    { id: 'south',    name: 'Southern Europe', nations: ['FRA', 'ITA', 'ESP', 'POR'] },
  africa:   { id: 'africa',   name: 'Africa',          nations: ['NGA', 'SEN'] },
  asia:     { id: 'asia',     name: 'Asia',            nations: ['JPN', 'KOR', 'VIE'] },
};
export const inRegion = (nationId, regionId) => REGIONS[regionId].nations.includes(nationId);
export const NATION_LIST = Object.values(NATIONS);

const FAMILY_FIRST = new Set(['VIE', 'KOR']);

export function genName(rng, nationId) {
  const n = NATIONS[nationId];
  const first = rng.pick(n.first), last = rng.pick(n.last);
  return FAMILY_FIRST.has(nationId) ? `${last} ${first}` : `${first} ${last}`;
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
