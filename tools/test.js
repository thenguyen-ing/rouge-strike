// Runs the tests and prints only the failures and a summary.
//   node tools/test.js                 all files, without the slow tests
//   node tools/test.js packs shop      only tests/packs.test.js and tests/shop.test.js
//   node tools/test.js --all [names]   with the slow tests (simulations, whole matches)
// They run on a copy in the temp folder: every test file loads the modules again, which is
// very slow when the project lies on a shared or mounted folder (72 s against 26 s).
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const all = args.includes('--all');
const names = args.filter((a) => a !== '--all').map((a) => a.replace(/^.*[\\/]/, '').replace(/(\.test)?\.js$/, ''));
const files = readdirSync(new URL('../tests/', import.meta.url)).filter((f) => f.endsWith('.test.js'));

const unknown = names.filter((n) => !files.includes(`${n}.test.js`));
if (unknown.length) {
  console.error(`No such test: ${unknown.join(', ')}\nThere are: ${files.map((f) => f.replace('.test.js', '')).join(' ')}`);
  process.exit(1);
}

const env = { ...process.env };
if (all) delete env.FAST; else env.FAST = '1';
const run = files.filter((f) => !names.length || names.includes(f.replace('.test.js', ''))).map((f) => `tests/${f}`);
const started = Date.now();
const copy = mkdtempSync(join(tmpdir(), 'rogue-tests-'));
let res;
try {
  for (const part of ['src', 'tests', 'tools', 'package.json']) cpSync(join(root, part), join(copy, part), { recursive: true });
  res = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...run], { cwd: copy, env, encoding: 'utf8', maxBuffer: 1 << 28 });
} finally {
  rmSync(copy, { recursive: true, force: true });
}
// failures name the files of the project, not of the copy
const here = (text) => (text ?? '').replaceAll(pathToFileURL(copy).href + '/', '').replaceAll(copy, '.');
const out = here(res.stdout);

if (res.status !== 0) {
  // a failed test in TAP: "not ok ..." and its details down to the line "..."
  let on = false;
  for (const line of out.split(/\r?\n/)) {
    if (/^\s*not ok /.test(line)) on = true;
    if (on) console.log(line);
    if (/^\s*\.\.\.$/.test(line)) on = false;
  }
  if (res.stderr) console.error(here(res.stderr));
  if (res.error) console.error(res.error);
}
const count = (key) => out.match(new RegExp(`^# ${key} (\\d+)`, 'm'))?.[1] ?? '?';
console.log(`pass ${count('pass')}, fail ${count('fail')}, slow ones skipped ${count('skipped')}, ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(res.status ?? 1);
