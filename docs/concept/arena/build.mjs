// Builds ../arena-demo.html, one self-contained file, out of the game's own modules. src/ is only read.
//   node docs/concept/arena/build.mjs [entry.js] [out.html]      needs esbuild (ESBUILD=path to its binary)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../../..'), [entry = 'main.js', out = join(here, '../arena-demo.html')] = process.argv.slice(2);
const code = execFileSync(process.env.ESBUILD ?? 'esbuild', [join(here, entry), '--bundle', '--format=iife', '--minify', '--charset=utf8', '--define:import.meta.url=document.baseURI'], { maxBuffer: 5e7 }).toString();
const css = readFileSync(join(root, 'style.css'), 'utf8').match(/@font-face \{[^}]*\}/g).join('\n').replace(/url\("([^"]+)"\)/g, (_, u) => `url(data:font/woff2;base64,${readFileSync(join(root, u)).toString('base64')})`);
const art = Object.fromEntries(readdirSync(join(here, 'art')).filter((f) => f.endsWith('.webp')).map((f) => [f.slice(0, -5), `data:image/webp;base64,${readFileSync(join(here, 'art', f)).toString('base64')}`]));
writeFileSync(out, readFileSync(join(here, 'page.html'), 'utf8').replace('/*FONTS*/', () => css).replace('/*CODE*/', () => `globalThis.ARENA_ART=${JSON.stringify(art)};\n` + code.replaceAll('</script', '<\\/script')));
console.log(out, Math.round(code.length / 1024), 'KB');
