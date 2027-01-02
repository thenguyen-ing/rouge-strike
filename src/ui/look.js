// Who wears which parts (parts.js). The stars and a few others are made by hand; the other archetypes and all
// opponents are put together from the same parts, always the same way for the same id or name.
// Pure data, no drawing here (body.js draws, figure.js and manga_people.js use it).
import { BUILDS, SKIN, HAIR } from './parts.js';
import { FRAME_OF, HAIRCUT, DYED, BEARDED, FOLK, FAMOUS, words } from './folk.js';
import { PLAYERS, signaturesOf } from '../data/players.js';
import { SKILLS } from '../data/skills.js';

export const SKINS = Object.values(SKIN).map((s) => s[0]);
export const HAIRS = Object.fromEntries(Object.entries(HAIR).map(([k, v]) => [k, v[0]]));

const BOOT = { white: ['#f4f2fa', '#b9b6d2'], black: ['#34304a', '#211d33'], gold: ['#ffd24a', '#c98a24'], red: ['#e8472f', '#a02a33'], sky: ['#6ad0ff', '#3a86c4'], green: ['#6fdc8a', '#35925a'] };
const BAND = { green: ['#2fb56a', '#1c7a48'], white: ['#f4f2fa', '#b9b6d2'], gold: ['#ffd24a', '#c98a24'], red: ['#e0402f', '#96242e'], navy: ['#3a5bb8', '#24397c'] };
const FIRE = ['#ff8a3a', '#ff7a45', '#ffb53d'], WATER = ['#58b4ff', '#4f8dff', '#58b4ff'];
// eyes [kind, iris, dark half]; fx [aura and swing, after-image, glint in the eye] for the long versions of the moves
function man(key, o) {
  const [skin, shade, deep] = SKIN[o.skin] ?? o.skin, [boot, bootD] = BOOT[o.boots ?? 'white'];
  return { ...BUILDS[o.build], key, skin, shade, deep, boot, bootD, gloves: key.startsWith('gk') || !!o.gk, gk: key.startsWith('gk') || !!o.gk, captain: !!o.captain, move: o.move ?? {}, fx: o.fx ?? WATER,
    look: { hair: o.hair[0], tone: HAIR[o.hair[1]] ?? o.hair[1], jaw: o.jaw ?? 'lean', eyes: o.eyes[0], iris: o.eyes.slice(1), brows: o.brows, nose: o.nose, mouth: o.mouth, beard: o.beard ?? null, extras: o.extras ?? {} } };
}

const MADE = {
  // goalkeepers
  gk2: { build: 'barrel', skin: 'tan', hair: ['bald', 'coal'], jaw: 'square', beard: 'full', eyes: ['calm', '#7a9a4a', '#3f5a24'], brows: 'bushy', nose: 'wide', mouth: 'grim', fx: ['#ffb24a', '#d88a3a', '#e6ff9a'], move: { amp: 0.86, lean: 0, armOut: 12 } },
  gk3: { build: 'tall', skin: 'pale', boots: 'black', hair: ['curtain', 'silver'], jaw: 'long', eyes: ['cold', '#8fd4ff', '#3a78b8'], brows: 'flat', nose: 'long', mouth: 'cold', extras: { glasses: '#2f3a5c' }, fx: ['#9fe0ff', '#7fb4e8', '#d8f4ff'], move: { amp: 0.95, lean: -3 } }, // Ilya Voss
  gk8: { build: 'athletic', skin: 'dark', boots: 'sky', hair: ['topknot', 'coal'], eyes: ['open', '#ffc04a', '#a8641c'], brows: 'arched', nose: 'wide', mouth: 'grin', extras: { earring: '#ffd24a' }, fx: ['#ffd24a', '#e0a03a', '#fff08a'], move: { amp: 1.08 } }, // Lamine Diarro
  gk9: { build: 'broad', skin: 'tan', boots: 'white', hair: ['wild', 'brown'], beard: 'stubble', eyes: ['calm', '#9a6a3a', '#54361c'], brows: 'heavy', nose: 'strong', mouth: 'smirk', extras: { band: BAND.red }, fx: FIRE }, // Unai Lasarte
  gk10: { build: 'giant', skin: 'pale', boots: 'black', hair: ['slick', 'silver'], jaw: 'square', beard: 'full', eyes: ['fierce', '#6fb8e8', '#2a5a94'], brows: 'bushy', nose: 'strong', mouth: 'grim', extras: { scar: true }, fx: ['#c8e4ff', '#8fb0e0', '#ffffff'], move: { amp: 0.84, armOut: 12 } }, // Haakon Storli
  gk11: { build: 'slim', skin: 'fair', boots: 'red', hair: ['wild', 'violet'], jaw: 'soft', eyes: ['bright', '#ffd83a', '#b8861c'], brows: 'thin', nose: 'small', mouth: 'smirk', extras: { plaster: true }, fx: ['#c3a0ff', '#8568c8', '#ffe27a'], move: { amp: 1.1, lean: 5 } }, // Shun Amagawa
  // defenders
  df4: { build: 'broad', skin: 'dark', boots: 'gold', hair: ['mohawk', 'white'], jaw: 'square', eyes: ['fierce', '#ff6a4a', '#9c2322'], brows: 'heavy', nose: 'wide', mouth: 'grim', extras: { scar: true, earring: '#e8e6f2' }, fx: ['#ff5a4a', '#d8402f', '#ff8a6a'], move: { amp: 0.95, lean: 5, armOut: 8 } }, // Nox Valen
  df12: { build: 'tall', skin: 'tan', boots: 'black', hair: ['slick', 'coal'], jaw: 'long', beard: 'goatee', eyes: ['calm', '#5a8a6a', '#2a4f3a'], brows: 'arched', nose: 'long', mouth: 'smirk', move: { amp: 0.94, lean: -3 } }, // Fabio Serrani
  df13: { build: 'athletic', skin: 'dark', boots: 'green', hair: ['dreads', 'coal'], eyes: ['open', '#d8923a', '#7a441c'], brows: 'sharp', nose: 'wide', mouth: 'smile', extras: { band: BAND.gold }, fx: ['#6fdc8a', '#3fb56a', '#ffe27a'], move: { amp: 1.1, lean: 4 } }, // Emeka Oduwole
  df14: { build: 'giant', skin: 'brown', boots: 'black', hair: ['lion', 'red'], beard: 'spiky', eyes: ['fierce', '#ffb53d', '#a8541c'], brows: 'heavy', nose: 'strong', mouth: 'grim', fx: FIRE, move: { amp: 0.86, lean: 2, armOut: 10, speed: 0.9 } }, // Konrad Eisler
  df15: { build: 'normal', skin: 'fair', boots: 'red', hair: ['veil', 'black'], eyes: ['cold', '#b98aff', '#5a35a0'], brows: 'sharp', nose: 'neat', mouth: 'calm', fx: ['#9a6bff', '#5a4aa8', '#c9a6ff'], move: { amp: 1.04, lean: 6 } }, // Tran Quoc Bao
  // midfielders
  mf1: { build: 'normal', skin: 'pale', hair: ['crop', 'brown'], jaw: 'soft', eyes: ['open', '#8a6a3a', '#4a321c'], brows: 'flat', nose: 'small', mouth: 'calm' },
  mf5: { build: 'petite', skin: 'pale', boots: 'gold', captain: true, hair: ['long', 'pink'], jaw: 'soft', eyes: ['round', '#4fc79a', '#1f7a62'], brows: 'thin', nose: 'small', mouth: 'smile', fx: ['#ff8fb4', '#e0688f', '#9dffd8'], move: { amp: 1, lean: -2, speed: 1.05 } }, // Hana Brooks
  mf13: { build: 'normal', skin: 'pale', boots: 'sky', hair: ['flame', 'orange'], eyes: ['open', '#5ab0e8', '#2a5f9c'], brows: 'flat', nose: 'neat', mouth: 'smile', extras: { plaster: true }, fx: FIRE, move: { amp: 1.08, lean: 4 } }, // Koen Verhaart
  mf14: { build: 'broad', skin: 'fair', boots: 'black', hair: ['undercut', 'black'], jaw: 'square', beard: 'goatee', eyes: ['fierce', '#6fc46a', '#2f6a34'], brows: 'heavy', nose: 'strong', mouth: 'grim', fx: ['#ffb24a', '#e0802f', '#b8ff9a'] }, // Mateus Corvo
  mf15: { build: 'slim', skin: 'fair', boots: 'white', hair: ['quiff', 'wine'], jaw: 'long', eyes: ['calm', '#8a78d8', '#46388a'], brows: 'thin', nose: 'long', mouth: 'smirk', extras: { earring: '#ffd24a' }, fx: ['#e08ab0', '#a04a78', '#d8c8ff'], move: { amp: 0.96, lean: -4 } }, // Lucien Moreaux
  mf16: { build: 'slim', skin: 'tan', boots: 'green', hair: ['afro', 'coal'], eyes: ['open', '#d89a3a', '#8a4a1c'], brows: 'arched', nose: 'wide', mouth: 'grin', extras: { band: BAND.green }, fx: ['#6fdc8a', '#3fb56a', '#ffe27a'], move: { amp: 1.08, lean: -3 } }, // Joao Ventania
  // forwards
  fw5: { build: 'athletic', skin: 'fair', boots: 'sky', captain: true, hair: ['bolt', 'gold'], eyes: ['bright', '#ff9a3a', '#b0431c'], brows: 'sharp', nose: 'neat', mouth: 'smirk', extras: { plaster: true }, fx: ['#ffd83a', '#f0a51c', '#fff08a'], move: { amp: 1.06, lean: 3 } }, // Kai Storm
  fw13: { build: 'slim', skin: 'brown', hair: ['tied', 'blue'], eyes: ['bright', '#58b4ff', '#1f4fa8'], brows: 'sharp', nose: 'neat', mouth: 'smirk', extras: { earring: '#ffd24a' }, move: { amp: 1.04, lean: 0, speed: 1.08 } }, // Nahuel Carranzo
  fw14: { build: 'barrel', skin: 'pale', boots: 'black', hair: ['buzz', 'orange'], jaw: 'square', beard: 'spiky', eyes: ['fierce', '#6aa8d8', '#2f5a88'], brows: 'bushy', nose: 'wide', mouth: 'grim', extras: { plaster: true }, fx: FIRE, move: { amp: 0.88, armOut: 10 } }, // Alfie Thornbury
  fw15: { build: 'athletic', skin: 'brown', boots: 'gold', hair: ['flame', 'flame'], eyes: ['fierce', '#ffcf3a', '#c0601c'], brows: 'sharp', nose: 'strong', mouth: 'smirk', fx: ['#ff6a2a', '#f0402a', '#ffe27a'], move: { amp: 1.06, lean: 5 } }, // Thiago Relampo
  fw16: { build: 'slim', skin: 'tan', boots: 'black', hair: ['veil', 'teal'], jaw: 'long', beard: 'goatee', eyes: ['cold', '#7fe8c8', '#2a8a78'], brows: 'arched', nose: 'long', mouth: 'cold', fx: ['#7fdccb', '#3fa89c', '#d8fff2'], move: { amp: 1.02, lean: -2 } }, // Santiago Ibarrondo
  fw19: { build: 'tall', skin: 'pale', boots: 'red', hair: ['viking', 'straw'], jaw: 'square', beard: 'stubble', eyes: ['bright', '#7ac0e8', '#34689c'], brows: 'heavy', nose: 'strong', mouth: 'smirk', fx: ['#ffe08a', '#d8a83a', '#c8ecff'], move: { amp: 1 } }, // Magnus Storhaug
};
// the other archetypes: only the frame is chosen, it goes with the style of play
const FRAME = {
  gk1: 'normal', gk4: 'athletic', gk5: 'broad', gk6: 'slim', gk7: 'tall', gk12: 'athletic',
  df1: 'tall', df2: 'athletic', df3: 'normal', df5: 'slim', df6: 'normal', df7: 'giant', df8: 'normal', df9: 'athletic', df10: 'broad', df11: 'giant', df16: 'tall',
  mf2: 'athletic', mf3: 'normal', mf4: 'slim', mf6: 'broad', mf7: 'athletic', mf8: 'petite', mf9: 'slim', mf10: 'athletic', mf11: 'broad', mf12: 'petite', mf17: 'slim',
  fw1: 'giant', fw2: 'slim', fw3: 'athletic', fw4: 'petite', fw6: 'slim', fw7: 'normal', fw8: 'athletic', fw9: 'broad', fw10: 'slim', fw11: 'normal', fw12: 'normal', fw17: 'tall', fw18: 'petite',
};

function dice(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return (arr) => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9 | 0; h ^= h >>> 13; return arr[(h >>> 0) % arr.length]; };
}
const PLAIN = ['crop', 'crop', 'wild', 'wild', 'slick', 'quiff', 'undercut', 'curls', 'buzz', 'dreads', 'topknot', 'afro', 'veil', 'flame', 'tied', 'curtain', 'mohawk', 'bald', 'viking', 'bolt', 'lion'];
const TONES = ['black', 'black', 'black', 'coal', 'coal', 'brown', 'brown', 'chestnut', 'chestnut', 'straw', 'gold', 'orange', 'red', 'silver', 'blue', 'teal', 'violet', 'wine'];
const IRISES = [['#8a6a3a', '#4a321c'], ['#5ab0e8', '#2a5f9c'], ['#6fc46a', '#2f6a34'], ['#d8923a', '#7a441c'], ['#8a78d8', '#46388a'], ['#9aa4b8', '#4f586c'], ['#c05a4a', '#6a2422']];
const WEAR = [{}, {}, {}, {}, { band: BAND.white }, { band: BAND.navy }, { band: BAND.red }, { bandana: BAND.navy }, { bandana: BAND.red }, { glasses: '#2f3a5c' }, { glasses: '#8c2f3a' }, { scar: true }, { plaster: true }, { earring: '#ffd24a' }];
const NO_CLOTH = ['afro', 'curls', 'topknot', 'mohawk', 'bolt', 'flame', 'lion']; // a bandana would swallow these

function mixed(key, build, gk) {
  const pick = dice(key), soft = pick([0, 0, 0, 0, 1]) === 1 && !['giant', 'barrel', 'broad'].includes(build);
  const hair = soft ? pick(['long', 'bob', 'tied', 'long', 'bob', 'curls']) : pick(PLAIN), extras = pick(WEAR);
  return {
    build: soft && !['slim', 'small'].includes(build) ? 'petite' : build, gk, hair: [hair, soft ? pick([...TONES, 'pink']) : pick(TONES)], skin: pick(Object.keys(SKIN)), boots: pick(Object.keys(BOOT)),
    jaw: soft ? 'soft' : ['giant', 'barrel', 'broad'].includes(build) ? 'square' : pick(['lean', 'lean', 'soft', 'long', 'square']),
    eyes: [soft ? 'round' : pick(['bright', 'fierce', 'cold', 'calm', 'open', 'open']), ...pick(IRISES)], brows: soft ? 'thin' : pick(['sharp', 'heavy', 'flat', 'arched', 'bushy', 'flat']),
    nose: soft ? 'small' : pick(['neat', 'strong', 'small', 'long', 'wide']), mouth: pick(['smirk', soft ? 'smile' : 'grim', 'smile', 'calm', soft ? 'calm' : 'cold', 'grin']),
    beard: soft ? null : hair === 'bald' ? pick(['full', 'goatee', 'stubble']) : pick([null, null, null, null, 'stubble', 'goatee', 'moustache', 'full']),
    extras: extras.bandana && NO_CLOTH.includes(hair) ? {} : extras,
    move: { amp: pick([0.94, 1, 1.05]), lean: pick([-3, 0, 3, 5]) },
  };
}

// by id: the same archetype always looks the same, and no two share both hair and hair colour
export const LOOKS = Object.fromEntries(Object.entries(MADE).map(([id, o]) => [id, man(id, o)]));
{
  const taken = new Set(Object.values(MADE).map((o) => o.hair.join())), count = {};
  for (const o of Object.values(MADE)) count[o.hair[0]] = (count[o.hair[0]] ?? 0) + 1;
  for (const [id, build] of Object.entries(FRAME)) {
    let o, n = 0;
    do o = mixed(`${id}/${n++}`, build); while (n < 60 && (taken.has(o.hair.join()) || (count[o.hair[0]] ?? 0) >= 5));
    taken.add(o.hair.join()); count[o.hair[0]] = (count[o.hair[0]] ?? 0) + 1;
    LOOKS[id] = man(id, o);
  }
}

// ---- the national squads (data/squads.js, folk.js) ----
const HEAVY = ['giant', 'barrel', 'broad'], EXTRAS = { band: (c) => BAND[c], glasses: (c) => c, scar: () => true, plaster: () => true, earring: (c) => c };
function national(p, taken) {
  const [frame, skins, cut, tones] = FOLK[p.nation], star = FAMOUS[p.id], gk = p.pos === 'GK';
  if (star) { // the glow of his moves is the colour of his skill
    const [hair, tone, build, skin] = words(star[0]), more = star[1], fx = SKILLS[signaturesOf(p.id)[0]].color, o = mixed(p.id, build, gk);
    const extras = Object.fromEntries(Object.keys(EXTRAS).filter((k) => more[k]).map((k) => [k, EXTRAS[k](more[k])]));
    taken.add(hair + tone);
    return man(p.id, { ...o, build, skin, hair: [hair, tone], extras, fx: [fx, fx, '#fff08a'], captain: more.captain, boots: p.rarity === 4 ? 'gold' : o.boots,
      jaw: HEAVY.includes(build) ? 'square' : o.jaw === 'soft' ? 'lean' : o.jaw, brows: more.brows ?? (o.brows === 'thin' ? 'sharp' : o.brows), nose: more.nose ?? o.nose,
      mouth: more.mouth ?? o.mouth, eyes: more.eyes ?? (o.eyes[0] === 'round' ? ['bright', ...o.eyes.slice(1)] : o.eyes), beard: more.beard ?? null });
  }
  for (let n = 0; ; n++) {
    const pick = dice(`${p.id}/${n}`), one = (of) => pick(Array.from({ length: of }, (_, i) => i)) === 0, skin = pick(words(skins)), tone = one(7) ? pick(DYED) : pick(words(tones));
    const hair = pick(words(HAIRCUT[['brown', 'dark'].includes(skin) ? 'coily' : cut === 'coily' ? 'wavy' : cut]));
    if (n < 40 && taken.has(hair + tone)) continue; // no two of a squad share haircut and colour
    taken.add(hair + tone);
    const o = mixed(`${p.id}/${n}`, pick(words(FRAME_OF[frame]['GK DF MF FW'.split(' ').indexOf(p.pos)])), gk), bald = hair === 'bald';
    return man(p.id, { ...o, skin, hair: [hair, bald ? 'coal' : tone], beard: o.jaw !== 'soft' && (bald || one(BEARDED[cut]) && !DYED.slice(0, 6).includes(tone) && tone !== 'pink') ? pick(['stubble', 'goatee', 'full', 'moustache']) : null, extras: o.extras.bandana && (NO_CLOTH.includes(hair) || one(2)) ? {} : o.extras });
  }
}
{
  const taken = {}, rest = PLAYERS.filter((p) => !LOOKS[p.id] && p.nation);
  for (const star of [true, false]) for (const p of rest) if (star === !!FAMOUS[p.id]) LOOKS[p.id] = national(p, taken[p.nation] ??= new Set());
}

const FRAMES = { GK: ['tall', 'athletic', 'broad', 'normal'], DF: ['broad', 'tall', 'normal', 'giant', 'athletic'], MF: ['normal', 'athletic', 'slim', 'petite', 'normal'], FW: ['slim', 'athletic', 'normal', 'tall', 'broad'] };
const cache = new Map();
export function lookOf(p) {
  if (!p) return LOOKS.fw5;
  if (p.hidden) return HIDDEN[p.pos === 'GK' ? 1 : 0]; // a mystery player of the card mode
  if (p.masked) return MYSTERY; // a mystery player of a boss
  if (LOOKS[p.id]) return LOOKS[p.id];
  const key = `${p.name}|${p.pos}${p.mystery ? `|${p.style}` : ''}`;
  let l = cache.get(key);
  if (!l) {
    const o = mixed(key, dice(key)(FRAMES[p.pos] ?? FRAMES.MF), p.pos === 'GK');
    cache.set(key, l = man(key, p.mystery ? { ...o, ...SHADE, hair: [o.hair[0], SHADE.tone] } : o));
  }
  return l;
}

// Somebody unknown: the outline of a player in one colour.
// The mystery player of the card mode: a man like everybody, but dark from head to foot, and his face is lost in the shadow of his hair
const HIDDEN = [false, true].map((gk) => { const l = man(`hidden${gk}`, { build: 'normal', gk, skin: ['#2b2a40', '#1e1d30', '#14131f'], boots: 'black', hair: ['messy', ['#262530', '#17161f', '#3b3a48']], jaw: 'lean', eyes: ['cold', '#8a6a3a', '#4a321c'], brows: 'flat', nose: 'small', mouth: 'calm' }); return { ...l, look: { ...l.look, faceless: true } }; });
export const shadowOf = (color) => ({ ...LOOKS.mf1, key: `flat${color}`, flat: color });

const MYSTERY = shadowOf('#2c2140');

// A mystery player of an ordinary or elite match: he wears his kit, but skin and hair are shadow and only the eyes glow.
const SHADE = { skin: ['#3a3155', '#2a2342', '#1f1a33'], tone: ['#1d1830', '#120f20', '#5a4d86'], eyes: ['cold', '#ffe27a', '#ff9a3a'], beard: null, extras: {}, boots: 'black', fx: ['#b9a4ff', '#8a7dff', '#ffe27a'] };

// A known player as the outline of one colour (the frames of a hard impact).
const flats = new Map();
export function flatOf(look, color) {
  const key = `${look.key}|${color}`;
  if (!flats.has(key)) flats.set(key, { ...look, key: `flat${key}`, flat: color });
  return flats.get(key);
}

export const REFEREES = [ // the opponent decides who has the match
  man('ref0', { build: 'normal', skin: 'fair', boots: 'black', hair: ['crop', 'black'], beard: 'stubble', eyes: ['calm', '#8a6a3a', '#4a321c'], brows: 'heavy', nose: 'strong', mouth: 'grim' }),
  man('ref1', { build: 'broad', skin: 'brown', boots: 'black', hair: ['bald', 'coal'], jaw: 'square', beard: 'goatee', eyes: ['calm', '#8a5a34', '#4a2c1c'], brows: 'bushy', nose: 'wide', mouth: 'grim' }),
  man('ref2', { build: 'tall', skin: 'pale', boots: 'black', hair: ['slick', 'silver'], jaw: 'long', beard: 'moustache', eyes: ['cold', '#7a94a8', '#3f5264'], brows: 'flat', nose: 'long', mouth: 'cold', extras: { glasses: '#2a2f3a' } }),
];
