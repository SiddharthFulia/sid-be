// The models that train on the server are the files of the website, unchanged. This copies them from there:
// every src/ml/models/<slug>/model.js, the engine around them, the sample data, and whatever those import.
//   node scripts/copy-ml.mjs <folder of the website>            copies, and writes the hashes into shared.json
//   node scripts/copy-ml.mjs <folder of the website> --check    only compares. Ends with 1 when something differs
//   node scripts/copy-ml.mjs --check                            is the copy still what shared.json says?
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SHARED = fileURLToPath(new URL('../services/ml/shared/', import.meta.url));
const ROOTS = ['core/run.js', 'core/stream.js', 'core/fit.js', 'data/server.js'];
const text = (file) => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const hash = (what) => crypto.createHash('sha256').update(what).digest('hex').slice(0, 16);
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{1,2}\/[^'"]+)\1/g;

/** The slugs of a folder like src/ml: every folder in models with a model.js. Those with _ in front are shared by models. */
const slugsIn = (dir) => fs.readdirSync(path.join(dir, 'models'), { withFileTypes: true })
  .filter((e) => e.isDirectory() && /^[a-z0-9][a-z0-9-]*$/.test(e.name) && fs.existsSync(path.join(dir, 'models', e.name, 'model.js'))).map((e) => e.name).sort();

/** Name → text of everything that is needed from a folder like src/ml, found by following the imports. */
export function needed(dir) {
  const found = new Map(), open = [...ROOTS.filter((f) => fs.existsSync(path.join(dir, f))), ...slugsIn(dir).map((slug) => `models/${slug}/model.js`)];
  while (open.length) {
    const name = open.pop();
    if (found.has(name)) continue;
    const source = text(path.join(dir, name));
    found.set(name, source);
    for (const [, , to] of source.matchAll(IMPORT)) {
      const next = path.posix.join(path.posix.dirname(name), to);
      if (next.startsWith('..')) throw new Error(`${name} imports ${to}, which lies outside of src/ml`);
      open.push(next);
    }
  }
  return new Map([...found].sort(([a], [b]) => (a < b ? -1 : 1)));
}
const filesIn = (dir, under = '') => (fs.existsSync(path.join(dir, under)) ? fs.readdirSync(path.join(dir, under), { withFileTypes: true }) : [])
  .flatMap((e) => (e.isDirectory() ? filesIn(dir, `${under}${e.name}/`) : e.name.endsWith('.js') ? [`${under}${e.name}`] : [])).sort();
export const listOf = (files) => Object.fromEntries([...files].map(([name, source]) => [name, hash(source)]));
/** What is there now, and what shared.json says should be. */
export const there = () => listOf(filesIn(SHARED).map((name) => [name, text(path.join(SHARED, name))]));
export const said = () => JSON.parse(fs.readFileSync(path.join(SHARED, 'shared.json'), 'utf8')).files;
/** What differs between two lists: [name, 'missing' | 'not needed' | 'different']. */
export const differences = (should, is) => [
  ...Object.keys(should).filter((f) => should[f] !== is[f]).map((f) => [f, f in is ? 'different' : 'missing']),
  ...Object.keys(is).filter((f) => !(f in should)).map((f) => [f, 'not needed']),
];

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const check = process.argv.includes('--check'), site = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!check && !site) throw new Error('Which folder is the website in?');
  const from = site && path.join(site, 'src/ml'), files = site && needed(from);
  if (!check) {
    for (const name of filesIn(SHARED)) if (!files.has(name)) fs.rmSync(path.join(SHARED, name));
    for (const [name, source] of files) { fs.mkdirSync(path.dirname(path.join(SHARED, name)), { recursive: true }); fs.writeFileSync(path.join(SHARED, name), source); }
    fs.writeFileSync(path.join(SHARED, 'shared.json'), `${JSON.stringify({ models: slugsIn(from), files: listOf(files) }, null, 1)}\n`);
  }
  const wrong = differences(files ? listOf(files) : said(), there());
  for (const [name, what] of wrong) console.log(`${what}: ${name}`);
  console.log(wrong.length ? `${wrong.length} files are not as they should be` : `${Object.keys(there()).length} files, all equal`);
  process.exitCode = wrong.length ? 1 : 0;
}
