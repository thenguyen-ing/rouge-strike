// What the people of the national squads look like, as far as twenty footballers can show it: body, skin and hair by country, and the
// stars one by one. Pure data in the words of parts.js; look.js puts the players together. Weights by repetition.
export const words = (s) => s.split(' ');

// the frames of a country: [GK, DF, MF, FW]
export const FRAME_OF = {
  big: ['giant tall broad', 'giant tall broad broad', 'athletic broad tall', 'tall broad athletic'],
  mid: ['tall athletic broad', 'tall broad athletic normal', 'normal athletic slim', 'athletic slim normal'],
  fast: ['athletic tall athletic', 'athletic tall broad', 'athletic slim athletic', 'athletic slim tall'],
  short: ['athletic normal compact', 'compact normal broad', 'compact slim normal', 'compact slim athletic'],
  light: ['normal compact normal', 'compact normal small', 'small compact slim', 'small compact slim'],
};
export const HAIRCUT = {
  straight: 'crop crop wild slick quiff undercut curtain veil topknot buzz bolt flame', wavy: 'crop wild slick quiff curls tied undercut curtain buzz bald crop viking',
  coily: 'buzz crop curls afro dreads topknot mohawk bald undercut buzz', north: 'crop wild slick quiff undercut viking curtain buzz bald flame crop',
};
const DARK = 'black black coal', MIXED = 'black coal brown chestnut', BLOND = 'straw gold brown straw chestnut orange';
export const DYED = ['silver', 'blue', 'teal', 'violet', 'wine', 'red', 'gold', 'orange', 'white', 'pink'];
export const BEARDED = { straight: 9, wavy: 3, coily: 4, north: 4 }; // one in so many wears a beard
// frame, skins, haircuts, hair colours
export const FOLK = {
  BRA: ['fast', 'tan brown tan brown dark fair', 'wavy', MIXED], ARG: ['mid', 'fair fair tan', 'wavy', 'coal brown brown chestnut'],
  USA: ['mid', 'pale fair tan brown dark', 'north', 'brown straw coal chestnut'], MEX: ['short', 'tan tan fair', 'straight', DARK],
  ENG: ['big', 'pale pale pale fair brown dark', 'north', 'brown straw chestnut orange'], FRA: ['fast', 'fair pale tan brown dark dark', 'wavy', MIXED],
  GER: ['big', 'pale pale fair pale brown', 'north', BLOND], ITA: ['mid', 'fair fair tan', 'wavy', 'black coal brown brown'],
  ESP: ['short', 'fair fair tan', 'wavy', 'coal brown brown black'], POR: ['mid', 'fair tan fair brown', 'wavy', MIXED],
  NED: ['big', 'pale pale fair brown dark', 'north', BLOND], NOR: ['big', 'pale pale pale fair', 'north', 'straw gold straw brown orange'],
  RUS: ['big', 'pale pale fair', 'north', 'straw brown brown coal'], GRE: ['mid', 'fair tan fair', 'wavy', 'black coal coal brown'],
  NGA: ['fast', 'dark dark brown', 'coily', DARK], SEN: ['fast', 'dark dark dark brown', 'coily', DARK], EGY: ['mid', 'tan tan brown', 'wavy', DARK],
  JPN: ['light', 'fair fair pale', 'straight', 'black black coal brown'], KOR: ['short', 'pale fair pale', 'straight', 'black black coal chestnut'],
  VIE: ['light', 'fair tan fair tan', 'straight', DARK],
};

const e = (kind, iris, dark) => [kind, iris, dark];
// The stars: 'hair tone build skin', then what else he has.
export const FAMOUS = {
  gk_bra1: ['flame teal athletic brown', { brows: 'arched' }], df_bra1: ['dreads coal broad dark', { beard: 'goatee' }],
  mf_bra1: ['curls orange slim tan', { mouth: 'grin', band: 'gold' }], fw_bra1: ['mohawk gold athletic brown', { eyes: e('fierce', '#ffcf3a', '#a8641c') }],
  gk_arg1: ['curtain white tall pale', { eyes: e('cold', '#8fd4ff', '#3a78b8') }], df_arg1: ['slick coal tall fair', { nose: 'long' }],
  mf_arg1: ['tied brown broad tan', { beard: 'stubble' }], mf_arg2: ['wild gold normal fair', { band: 'white' }], fw_arg1: ['bolt silver slim fair', { eyes: e('bright', '#6ad0ff', '#2a5f9c') }],
  gk_fra1: ['undercut silver broad pale', { scar: true }], df_fra1: ['topknot coal athletic dark', { beard: 'moustache' }], mf_fra1: ['mohawk red athletic fair', { mouth: 'grin' }],
  fw_fra1: ['afro coal tall dark', { band: 'gold' }], fw_fra2: ['lion gold athletic tan', { eyes: e('bright', '#ffd83a', '#b8861c') }],
  df_ger1: ['slick white tall pale', { eyes: e('cold', '#9aa4b8', '#4f586c') }], mf_ger1: ['crop chestnut slim pale', { glasses: '#8c6a2f' }],
  mf_ger2: ['quiff straw athletic pale', { captain: true }], fw_ger1: ['wild silver barrel pale', { eyes: e('fierce', '#ffcf3a', '#8a5a1c'), beard: 'spiky' }],
  df_esp1: ['tied black barrel tan', { beard: 'full' }], mf_esp1: ['veil wine slim fair', { earring: '#ffd24a' }], mf_esp2: ['curls black normal tan', { captain: true, beard: 'goatee' }],
  fw_esp1: ['slick black slim fair', { mouth: 'smirk' }], fw_esp2: ['flame chestnut athletic tan', { scar: true }],
  gk_eng1: ['curtain black tall pale', { eyes: e('cold', '#8a78d8', '#46388a') }], df_eng1: ['bald coal barrel pale', { beard: 'full', plaster: true }],
  mf_eng1: ['crop orange broad pale', { beard: 'stubble' }], mf_eng2: ['quiff gold tall pale', { captain: true }], fw_eng1: ['lion orange athletic brown', { eyes: e('fierce', '#ffb53d', '#a8541c') }],
  gk_ita1: ['curls coal giant fair', { beard: 'full' }], mf_ita1: ['veil violet slim fair', { glasses: '#5a2f6a' }],
  fw_ita1: ['flame red athletic tan', { beard: 'stubble', eyes: e('fierce', '#ff9a3a', '#b0431c') }],
  df_ned1: ['dreads coal tall dark', { band: 'white' }], mf_ned1: ['tied straw athletic pale', { captain: true, beard: 'goatee' }],
  gk_por1: ['veil teal tall fair', { eyes: e('cold', '#c07ae8', '#5a35a0') }], df_por1: ['bald coal normal tan', { beard: 'goatee', earring: '#ffd24a' }],
  fw_por1: ['quiff blue athletic tan', { mouth: 'smirk' }], mf_nor1: ['viking silver giant pale', { beard: 'spiky', scar: true }],
  gk_rus1: ['curtain white giant pale', { beard: 'full' }], df_rus1: ['wild chestnut barrel pale', { beard: 'full' }],
  mf_rus1: ['slick straw slim pale', { brows: 'thin' }], fw_rus1: ['flame orange tall pale', { eyes: e('bright', '#ff9a3a', '#b0431c') }],
  gk_gre1: ['dreads teal broad tan', { eyes: e('cold', '#7ad080', '#2a6a34') }], df_gre1: ['mohawk red barrel tan', { beard: 'full' }],
  fw_gre1: ['lion red athletic tan', { beard: 'stubble', eyes: e('fierce', '#ff6a4a', '#9c2322') }],
  gk_nga1: ['buzz coal giant dark', { earring: '#e8e6f2' }], mf_nga1: ['topknot coal slim dark', { band: 'green' }],
  fw_nga1: ['dreads red athletic dark', { eyes: e('fierce', '#ff7a5a', '#9c2322') }],
  df_sen1: ['bald coal giant dark', { beard: 'full' }], mf_sen1: ['curls coal athletic dark', { glasses: '#8c5a2f' }],
  fw_sen1: ['lion coal athletic dark', { eyes: e('bright', '#ffd83a', '#a8641c'), band: 'green' }],
  gk_egy1: ['slick coal broad tan', { beard: 'goatee' }], df_egy1: ['undercut black tall brown', { eyes: e('cold', '#b98aff', '#5a35a0') }],
  fw_egy1: ['curtain black slim tan', { eyes: e('bright', '#ffc04a', '#a8641c'), earring: '#ffd24a' }],
  gk_usa1: ['wild chestnut barrel fair', { beard: 'full' }], df_usa1: ['dreads black broad dark', { plaster: true }], fw_usa1: ['crop white tall brown', { band: 'navy' }],
  gk_mex1: ['mohawk blue compact tan', { beard: 'moustache' }], df_mex1: ['topknot black broad tan', { scar: true }], mf_mex1: ['tied teal compact tan', { earring: '#6fdc8a' }],
  df_jpn1: ['topknot black compact fair', { scar: true, eyes: e('calm', '#c05a4a', '#6a2422') }], mf_jpn1: ['veil blue small fair', { eyes: e('cold', '#8a90ff', '#3a3f94') }],
  fw_jpn1: ['bolt teal slim fair', { eyes: e('fierce', '#4ad0c0', '#1f6a62') }],
  gk_kor1: ['undercut brown athletic pale', { eyes: e('calm', '#8a6a3a', '#4a321c') }], df_kor1: ['crop white normal fair', { band: 'red' }],
  mf_kor1: ['curtain pink slim pale', { earring: '#e8e6f2', mouth: 'smile' }], fw_kor1: ['flame flame athletic fair', { eyes: e('fierce', '#ffcf3a', '#c0601c'), plaster: true }],
  mf_vie1: ['wild black small fair', { eyes: e('bright', '#4fc79a', '#1f7a62'), mouth: 'smile' }], fw_vie1: ['bolt black compact tan', { band: 'red', eyes: e('fierce', '#ff9a3a', '#b0431c') }],
};
