// Builds ../duel-demo.html, or with `run` ../duel-run-demo.html (one self-contained file), from these sources and the modules of the game.
// Run: node build.mjs [run]   (needs the TypeScript compiler `tsc` on the path, only to turn modules into plain functions)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const RUN = process.argv[2] === 'run', MAIN = RUN ? 'run_main.js' : 'main.js';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../../..'), out = mkdtempSync(join(tmpdir(), 'duel-'));
writeFileSync(join(out, 'tsconfig.json'), JSON.stringify({ compilerOptions: { allowJs: true, checkJs: false, noCheck: true, module: 'commonjs', moduleResolution: 'bundler', target: 'es2022', rootDir: root, outDir: join(out, 'js'), types: [] }, files: [join(here, MAIN)] }));
try { execFileSync('tsc', ['-p', out], { stdio: 'pipe' }); } catch (e) { console.log(String(e.stdout)); if (!existsSync(join(out, 'js'))) process.exit(1); }
const js = join(out, 'js'), files = [], walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else files.push(p); });
walk(js);
const id = (p) => relative(js, p).replaceAll('\\', '/');
const code = `(() => { const M = {${files.map((f) => `${JSON.stringify(id(f))}: function (exports, require) {\n${readFileSync(f, 'utf8').replaceAll('import.meta.url', 'document.baseURI')}\n}`).join(',\n')}};
const K = {}, load = (n) => { if (K[n]) return K[n]; const e = K[n] = {}; M[n](e, (q) => { const s = n.split('/').slice(0, -1); for (const p of q.split('/')) { if (p === '..') s.pop(); else if (p !== '.') s.push(p); } return load(s.join('/')); }); return e; };
load('docs/concept/duel/${MAIN}'); })();`;
if (code.includes('import.meta')) throw new Error('import.meta left');
const css = readFileSync(join(root, 'style.css'), 'utf8').match(/@font-face \{[^}]*\}/g).join('\n').replace(/url\("([^"]+)"\)/g, (_, u) => `url(data:font/woff2;base64,${readFileSync(join(root, u)).toString('base64')})`);
writeFileSync(join(here, RUN ? '../duel-run-demo.html' : '../duel-demo.html'), readFileSync(join(here, 'page.html'), 'utf8').replace('/*FONTS*/', () => css).replace('/*CODE*/', () => code.replaceAll('</script', '<\\/script')));
console.log(files.length, 'modules', Math.round(code.length / 1024), 'KB');
