// Keeps the code easy to find: who may import whom, no circles in the match engine, no file of the match that grows without end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const src = new URL('../src/', import.meta.url);
const read = (path) => readFileSync(new URL(path, src), 'utf8');
const list = (dir) => readdirSync(new URL(`${dir}/`, src)).map((f) => `${dir}/${f}`).filter((f) => f.endsWith('.js'));
// files a file imports or passes on, as paths from src/
const importsOf = (path) => [...read(path).matchAll(/^(?:import|export|\}).*? from '(\.[^']+)'/gm)].map((m) => new URL(m[1], new URL(path, src)).href.slice(src.href.length));

test('engine and data never import the screen, the sound or the save', () => {
  for (const f of [...list('engine'), ...list('engine/match'), ...list('engine/cardmode'), ...list('data')]) {
    for (const i of importsOf(f)) assert.match(i, /^(engine|data)\/|^rng\.js$/, `${f} imports ${i}`);
  }
});

test('match.js only passes on exports, and nothing in match/ goes through it', () => {
  assert.doesNotMatch(read('engine/match.js'), /^(export )?(const|let|function|class|import) /m);
  for (const f of list('engine/match')) assert.ok(!importsOf(f).includes('engine/match.js'), f);
});

test('no circles between the files of the match engine', () => {
  const done = new Set();
  const visit = (f, way) => {
    assert.ok(!way.includes(f), `circle: ${[...way, f].join(' > ')}`);
    if (done.has(f)) return;
    for (const i of importsOf(f)) if (i.startsWith('engine/match/')) visit(i, [...way, f]);
    done.add(f);
  };
  list('engine/match').forEach((f) => visit(f, []));
});

test('every method of the match screen exists once', () => {
  const seen = {};
  for (const f of ['ui/screens_match.js', ...list('ui/match')]) {
    for (const [, name] of read(f).matchAll(/^ {2}(?:get )?(\w+)\(.*\) \{/gm)) {
      assert.equal(seen[name], undefined, `${name} is in ${seen[name]} and in ${f}`);
      seen[name] = f;
    }
  }
  assert.ok(Object.keys(seen).length > 80);
});

test('the files of the match stay short: split by topic instead of raising this number', () => {
  for (const f of ['ui/screens_match.js', ...list('ui/match'), ...list('engine/match')]) assert.ok(read(f).split('\n').length <= 450, f);
});
