// What the demo changes in a COPY of src (argument: the folder of the copy). src of the project is never touched. Every change has to fit exactly once.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = process.argv[2], here = dirname(fileURLToPath(import.meta.url));
const change = (file, ...L) => { const p = join(root, 'src', file); let s = readFileSync(p, 'utf8'); for (const [a, b] of L) { if (s.split(a).length !== 2) throw new Error(`${file}: "${a}" fits ${s.split(a).length - 1} times`); s = s.replace(a, () => b); } writeFileSync(p, s); };
// men without a skill
change('engine/cardmode/turn.js', ["if (by && !was && SKILLS[car.skill].when", "if (by && !was && car.skill && SKILLS[car.skill].when"], ["SKILLS[id].when === 'ball' &&", "SKILLS[id]?.when === 'ball' &&"]);
change('ui/cardmode/stage.js', ['const man = !!to.skill;', 'const man = !!to.pos;'], ['const q = at.skill ? this.men', 'const q = at.pos ? this.men']);
// the mystery player: a man like everybody, in dark clothes, his face lost in the shadow of his hair (the picture of the user). On the pitch he is drawn by the skeleton, portraits are the picture
change('ui/look.js', ['  if (!p) return LOOKS.fw5;', "  if (!p) return LOOKS.fw5;\n  if (p.bot) return HIDDEN[p.pos === 'GK' ? 1 : 0];"],
  ['export const shadowOf', "const HIDDEN = [false, true].map((gk) => { const l = man(`hidden${gk}`, { build: 'normal', gk, skin: ['#2b2a40', '#1e1d30', '#14131f'], boots: 'black', hair: ['messy', ['#262530', '#17161f', '#3b3a48']], jaw: 'lean', eyes: ['cold', '#8a6a3a', '#4a321c'], brows: 'flat', nose: 'small', mouth: 'calm' }); return { ...l, look: { ...l.look, faceless: true } }; });\nexport const shadowOf"]);
// his hair: that of the man on the cards, short and ruffled
change('ui/parts.js', ['export const shadeOf', "STYLES.messy = { ...STYLES.wild, pts: [[-32, 20], [-46, 29], [-48, 8], [-64, 10], [-56, -12], [-76, -16], [-60, -34], [-80, -52], [-54, -57], [-60, -80], [-32, -76], [-28, -97], [0, -83], [18, -99], [28, -79], [50, -82], [46, -62], [62, -46], [52, -34], [55, -8], [43, -22], [34, 2], [27, -22], [14, 4], [6, -24], [-6, 0], [-14, -24], [-20, 2], [-26, -12], [-24, 20]], bulge: [0.07, -0.05] };\nexport const shadeOf"]);
change('ui/body.js', ["...(S.skull ? [H.at(SKULL)] : [])], B.skin, cast, B.shade);", "...(S.skull ? [H.at(SKULL)] : [])], L.faceless ? '#0c0b16' : B.skin, cast, L.faceless ? '#05050b' : B.shade);"], ["  H.loc((c) => {\n    const o = { iris", "  if (!L.faceless) H.loc((c) => {\n    const o = { iris"]);
change('ui/cardmode/figures.js', ['export const kitOf = (m) => (', "const DARK = ['#3a2338', '#1e3156'].map((main, side) => [0, 1].map((gk) => ({ main, alt: gk ? (side ? '#9cf07a' : '#ffd24a') : side ? '#5aa2ff' : '#ff6a52', shorts: main, socks: main })));\nexport const kitOf = (m) => m.p?.bot ? DARK[m.side][m.pos === 'GK' ? 1 : 0] : ("],
  ["import { pictured } from", "import { pictured, img } from"],
  ["  const A = actor(ctx, m, S, w, h, {", "  const M = m.p?.bot && type === 'hero' ? img('mystery') : null;\n  if (M) { ctx.fillStyle = m.side ? '#0c1838' : '#2b0e1e'; ctx.fillRect(0, 0, w, h); glow(ctx, w / 2, h * 0.36, h * 0.62, main, 0.75); glow(ctx, w / 2, h * 0.42, h * 0.4, '#8a5bff', 0.45); const k = w / 300; ctx.imageSmoothingEnabled = true; if (m.side) { ctx.translate(w, 0); ctx.scale(-1, 1); } ctx.drawImage(M, w / 2 - 322 * k, h * 0.5 - 165 * k, 648 * k, 864 * k); return; }\n  const A = actor(ctx, m, S, w, h, {"]);
change('ui/cardmode/pictures.js', ["'arena', 'room',", "'mystery', 'arena', 'room',"]);
// the HP are those of the Ace
change('ui/cardmode/table.js', [': your goal has ${this.M.teams[0].hp} HP', ': your Ace has ${this.M.teams[0].hp} HP']);
change('ui/cardmode/table_draw.js', ["s ? T.name : 'You', s ?", 'T.name, s ?'], ['if (!over && M.car) for (const m of [M.car, ...guards(M)]) tags.set(m, true);', 'if (!over && M.car) for (const m of [M.car, ...guards(M), ...M.teams.flatMap((T) => T.men.filter((q) => q.skill))]) tags.set(m, true);']);
change('ui/cardmode/pages.js', ['T[this.win].men.at(-1)', 'T[this.win].captain']);
// the page is one file: its pictures lie in it
change('ui/cardmode/pictures.js', ['i.src = new URL(', 'i.src = globalThis.__CARDS?.[k] ?? new URL(']);
