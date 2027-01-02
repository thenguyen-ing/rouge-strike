// Builds ace-demo.html (one self-contained file, pictures included). Called by build.sh in a copy of the project that patch.mjs has changed.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../../..'), out = mkdtempSync(join(tmpdir(), 'ace-')), js = join(out, 'js');
writeFileSync(join(out, 'tsconfig.json'), JSON.stringify({ compilerOptions: { allowJs: true, checkJs: false, noCheck: true, module: 'commonjs', moduleResolution: 'bundler', target: 'es2022', rootDir: root, outDir: js, types: [] }, files: [join(here, 'main.js')] }));
try { execFileSync('tsc', ['-p', out], { stdio: 'pipe' }); } catch (e) { console.log(String(e.stdout)); if (!existsSync(js)) process.exit(1); }
const files = [], walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else files.push(p); }); walk(js);
const id = (p) => relative(js, p).replaceAll('\\', '/'), b64 = (p) => readFileSync(p).toString('base64'), art = join(root, 'assets/cards');
const code = `globalThis.__CARDS = ${JSON.stringify(Object.fromEntries(readdirSync(art).filter((f) => f.endsWith('.webp')).map((f) => [f.slice(0, -5), `data:image/webp;base64,${b64(join(art, f))}`])))};
(() => { const M = {${files.map((f) => `${JSON.stringify(id(f))}: function (exports, require) {\n${readFileSync(f, 'utf8').replaceAll('import.meta.url', 'document.baseURI')}\n}`).join(',\n')}};
const K = {}, load = (n) => { if (K[n]) return K[n]; const e = K[n] = {}; M[n](e, (q) => { const s = n.split('/').slice(0, -1); for (const p of q.split('/')) { if (p === '..') s.pop(); else if (p !== '.') s.push(p); } return load(s.join('/')); }); return e; };
load('docs/concept/ace/main.js'); })();`;
if (code.includes('import.meta')) throw new Error('import.meta left');
const css = readFileSync(join(root, 'style.css'), 'utf8').match(/@font-face \{[^}]*\}/g).join('\n').replace(/url\("([^"]+)"\)/g, (_, u) => `url(data:font/woff2;base64,${b64(join(root, u))})`);
writeFileSync(join(here, '../ace-demo.html'), readFileSync(join(here, '../duel/page.html'), 'utf8').replace('cards and generals demo', 'Ace demo').replaceAll('#f8f7f2', '#0e1426').replace('color:#292929', 'color:#f4f7ff').replace('/*FONTS*/', () => css).replace('/*CODE*/', () => code.replaceAll('</script', '<\\/script')));
console.log(files.length, 'modules', Math.round(code.length / 1024), 'KB');
