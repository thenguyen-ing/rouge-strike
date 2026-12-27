// node build_page.js -> nghe_thu.html (page.html with synth.js and songs.js inlined)
import { readFileSync, writeFileSync } from 'node:fs';
const src = ['synth.js', 'songs.js'].map((f) => readFileSync('../src/music/' + f, 'utf8').replace(/^export /gm, '')).join('\n');
writeFileSync('nghe_thu.html', readFileSync('page.html', 'utf8').replace('/*BUNDLE*/', () => src));
