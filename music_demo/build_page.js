// node build_page.js -> nghe_thu.html (page.html with synth.js and songs.js inlined)
import { readFileSync, writeFileSync } from 'node:fs';
const src = ['../src/music/synth.js', '../src/music/songs.js'].map((f) => readFileSync(f, 'utf8').replace(/^export /gm, '')).join('\n');
writeFileSync('nghe_thu.html', readFileSync('page.html', 'utf8').replace('/*BUNDLE*/', () => src));
