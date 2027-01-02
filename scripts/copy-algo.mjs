// What the judge needs of the problems at /algorithms comes from the website. This copies it from there:
//
//   services/judge/shared/code, run, scene    the wrappers, the tests and the limits, unchanged: what ROOTS import
//   services/judge/shared/problems            every problem, cut down to what judging needs (KEEP). The drawings and the
//                                             explanations are nine tenths of a file and stay where they are
//   services/judge/shared/list.json           { slugs: { slug: { section, level, core, time?, memory?, sections? } } }.
//                                             core: the first part of its state (shared/code/state.js), so that page and
//                                             server know whether they mean the same. questions.js reads it.
//                                             sections: the other topics it belongs to, besides its home
//   services/judge/shared/shared.json         the hashes of all of it
//
// The problems are data and new at every release. The rest is code, and somebody reads it before it goes live.
//
//   node scripts/copy-algo.mjs <folder of the website>            copies the problems, and proves that each has the same tests.
//                                                                 Copies nothing and ends with 2 when the code is another one
//   node scripts/copy-algo.mjs <folder of the website> --code     copies both
//   node scripts/copy-algo.mjs <folder of the website> --check    only compares. Ends with 1 when something differs
//   node scripts/copy-algo.mjs --check                            is the copy still what shared.json says?
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SHARED = fileURLToPath(new URL('../services/judge/shared/', import.meta.url));
const ROOTS = ['code/state.js', 'code/judged.js', 'code/mistakes.js', 'code/tests.js', 'code/languages.js', 'code/programs.js', 'run/limits.js'];
/** Of a problem. Of its approaches only the last one stays, with its JavaScript: that gives the right answers. */
/** A number and not 'latest': older versions of acorn never come to an end with that word. */
const SYNTAX = { ecmaVersion: 2022, sourceType: 'module' };
/** Nothing else of the website comes in here. */
const PLACES = /^(code|run|scene|problems)\/[\w./-]+\.js$/;
const isData = (name) => name.startsWith('problems/');
const KEEP = new Set(['call', 'examples', 'cases', 'large', 'random', 'worst', 'hidden', 'same', 'time', 'memory', 'level', 'sections']);
const text = (file) => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const hash = (what) => crypto.createHash('sha256').update(what).digest('hex').slice(0, 16);
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{1,2}\/[^'"]+)\1/g;
const FIRST = '// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.\n';

/** Name → text of the code that ROOTS need, found by following the imports. */
export function codeOf(dir) {
  const found = new Map(), open = ROOTS.filter((f) => fs.existsSync(path.join(dir, f)));
  while (open.length) {
    const name = open.pop();
    if (found.has(name)) continue;
    const source = text(path.join(dir, name));
    found.set(name, source);
    for (const [, , to] of source.matchAll(IMPORT)) {
      const next = path.posix.join(path.posix.dirname(name), to);
      if (next.startsWith('..')) throw new Error(`${name} imports ${to}, which lies outside of src/algorithms`);
      open.push(next);
    }
  }
  return found;
}

// ── Cutting a problem ───────────────────────────────────────────

const nameOf = (p) => p.key?.name ?? p.key?.value;
/** Every name that stands somewhere in a piece of the tree. More than are really used, never fewer. */
function namesIn(node, into = new Set()) {
  if (Array.isArray(node)) { for (const n of node) namesIn(n, into); return into; }
  if (!node || typeof node !== 'object') return into;
  if (node.type === 'Identifier') into.add(node.name);
  for (const [key, value] of Object.entries(node)) if (key !== 'type') namesIn(value, into);
  return into;
}
/** The names that a statement at the top of a file makes, or null when it does something else. */
function makes(node) {
  if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') return [node.id.name];
  return node.type === 'VariableDeclaration' ? [...namesIn(node.declarations.map((d) => d.id))] : null;
}

/** The same problem without what only a reader needs. The pieces that stay are the text of the website, letter by letter. */
export function cut(source, acorn) {
  const { body } = acorn.parse(source, SYNTAX), of = (n) => source.slice(n.start, n.end);
  const main = body.find((n) => n.type === 'ExportDefaultDeclaration')?.declaration;
  if (main?.type !== 'ObjectExpression') throw new Error('has no plain object as its default export');
  if (body.some((n) => n.type === 'ImportDeclaration')) throw new Error('imports something');
  const used = [], lines = [];
  for (const p of main.properties) {
    if (p.type === 'SpreadElement') throw new Error('spreads something into the problem');
    if (KEEP.has(nameOf(p))) { used.push(p); lines.push(`  ${of(p)},`); }
    if (nameOf(p) !== 'approaches') continue;
    const last = p.value.elements?.at(-1), code = last?.properties?.find((q) => nameOf(q) === 'code')?.value;
    // Mostly a list of languages. Some put the code of all of them together with a function: then that piece stays whole.
    const js = code?.type === 'ObjectExpression' ? code.properties.find((q) => nameOf(q) === 'js') : code;
    if (!js) throw new Error('has no JavaScript in its last approach');
    used.push(js);
    lines.push(`  approaches: [{ code: { ${js === code ? `js: (${of(code)}).js` : of(js)} } }],`);
  }
  // What the kept pieces need from the top of the file, and what that needs.
  const wanted = namesIn(used), tops = body.filter((n) => n.type !== 'ExportDefaultDeclaration').map((node) => ({ node, names: makes(node) }));
  const kept = new Set(tops.filter((t) => t.names === null));
  for (const t of kept) namesIn(t.node, wanted);                     // a loop that fills a table: the table stays too
  for (let more = true; more;) {
    more = false;
    for (const t of tops) if (!kept.has(t) && t.names.some((n) => wanted.has(n))) { kept.add(t); namesIn(t.node, wanted); more = true; }
  }
  const top = tops.filter((t) => kept.has(t)).map((t) => of(t.node)).join('\n');
  return `${FIRST}${top}${top ? '\n' : ''}export default {\n${lines.join('\n')}\n}\n`;
}

/** What Node has and a problem doesn't need. It runs in the judge itself, so it is looked at again here. Ours are all fine, this is for the day one isn't. */
const NODE = 'process|require|globalThis|global|eval|Function|fetch|Buffer|WebSocket|Worker|setTimeout|setInterval|importScripts', CALLED = new RegExp(`(?<![.\\w$])(?:${NODE})(?=[.([])`), NAME = new RegExp(`^(?:${NODE})$`);
/** A method of a class that only has the same name: what follows its brackets in the same line is a body. After a call that would be no JavaScript. */
const METHOD = new RegExp(`(?<![.\\w$])(?:${NODE})\\([^()\\n]*\\) *\\{`, 'g');
/** A sentence of ours in quotes that ends with such a word: a full stop, and then a new sentence or nothing. Solutions stand in backticks, so none is one. */
const SENTENCE = new RegExp(`\\b(?:${NODE})\\.(?= +[A-Z][a-z]* |$)`, 'g');
/** The first thing a cut problem reaches for that is none of its business, or null. The code of its solution is a text in it. */
export function reaches(source, acorn) {
  const all = [...acorn.tokenizer(source, SYNTAX)];
  let before = '';
  for (const [i, { type: { label }, value }] of all.entries()) {
    const inText = label === 'template' || label === 'string', text = inText ? (label === 'string' ? String(value ?? '').replace(SENTENCE, '') : String(value ?? '')).replace(METHOD, '{') : String(value ?? label);
    if (label === 'import') return 'import';
    const key = (before === '{' || before === ',') && all[i + 1]?.type.label === ':';        // { fetch: … }: the name of a verb of ours
    if (label === 'name' && NAME.test(text) && !/^(\.|\?\.)$/.test(before) && !key) return text;
    const wants = inText && (CALLED.exec(text)?.[0] ?? (/\bimport\s*[(.]/.test(text) ? 'import' : null));
    if (wants) return wants;
    before = label;
  }
  return null;
}

/** [{ slug, section, file }] of a folder like src/algorithms. */
const problemsIn = (dir) => fs.readdirSync(path.join(dir, 'problems'), { withFileTypes: true }).filter((d) => d.isDirectory())
  .flatMap((d) => fs.readdirSync(path.join(dir, 'problems', d.name)).filter((f) => /^[a-z0-9][a-z0-9-]*\.js$/.test(f)).map((f) => ({ slug: f.slice(0, -3), section: d.name, file: `problems/${d.name}/${f}` })))
  .sort((a, b) => (a.slug < b.slug ? -1 : 1));

/** Everything that is needed from a folder like src/algorithms: name → text. */
export function needed(dir) {
  const acorn = createRequire(path.join(path.resolve(dir), '../../package.json'))('acorn'), files = codeOf(dir);
  for (const { file } of problemsIn(dir)) try { {
    const piece = cut(text(path.join(dir, file)), acorn), what = reaches(piece, acorn);
    if (what) throw new Error(`reaches for ${what}, and a question has no business with that`);
    files.set(file, piece);
  } } catch (err) { throw new Error(`${file} ${err.message}`); }
  for (const name of files.keys()) if (!PLACES.test(name)) throw new Error(`${name} is in no folder this copy knows`);
  return new Map([...files].sort(([a], [b]) => (a < b ? -1 : 1)));
}

// ── What is there ───────────────────────────────────────────────

const filesIn = (dir, under = '') => (fs.existsSync(path.join(dir, under)) ? fs.readdirSync(path.join(dir, under), { withFileTypes: true }) : [])
  .flatMap((e) => (e.isDirectory() ? filesIn(dir, `${under}${e.name}/`) : e.name.endsWith('.js') ? [`${under}${e.name}`] : [])).sort();
export const listOf = (files) => Object.fromEntries([...files].map(([name, source]) => [name, hash(source)]));
export const there = () => listOf(filesIn(SHARED).map((name) => [name, text(path.join(SHARED, name))]));
export const said = () => JSON.parse(fs.readFileSync(path.join(SHARED, 'shared.json'), 'utf8')).files;
/** What differs between two lists: [name, 'missing' | 'not needed' | 'different']. */
export const differences = (should, is) => [
  ...Object.keys(should).filter((f) => should[f] !== is[f]).map((f) => [f, f in is ? 'different' : 'missing']),
  ...Object.keys(is).filter((f) => !(f in should)).map((f) => [f, 'not needed']),
];

/** A function as it is written. Windows may have ended its lines in its own way. */
const plain = (fn) => String(fn).replaceAll('\r\n', '\n');
const load = async (dir, file) => import(`${pathToFileURL(path.join(dir, file)).href}?${Date.now()}`);
/** The tests, what is called and where the answers come from, of one problem in both places. Gives the slugs that are not the same. */
async function notTheSame(from) {
  const both = async (dir) => ({ ...await load(dir, 'code/tests.js'), ...await load(dir, 'code/state.js') }), here = await both(SHARED), site = await both(from), wrong = [];
  const shown = ({ testsOf, coreOf }, p) => {
    if (typeof p.approaches.at(-1).code.js !== 'string') throw new Error('has no JavaScript in its last approach');
    const all = testsOf(p).map((t) => ({ name: t.name, group: t.group, want: t.want, input: t.input ?? t.make() }));
    return hash(JSON.stringify([all, coreOf(p), p.call, p.level, p.sections, p.time, p.memory, plain(p.same), plain(p.call.valid), p.approaches.at(-1).code.js]));
  };
  for (const { slug, file } of problemsIn(from)) {
    const [a, b] = await Promise.all([load(SHARED, file), load(from, file)]);
    let same = false;
    try { same = shown(here, a.default) === shown(site, b.default); } catch (err) { console.log(`${slug}: ${err.message}`); }
    if (!same) wrong.push(slug);
  }
  return wrong;
}
async function slugs(from) {
  const all = {}, { coreOf } = await load(SHARED, 'code/state.js');
  for (const { slug, section, file } of problemsIn(from)) {
    const { default: p } = await load(SHARED, file);
    if (all[slug]) throw new Error(`${slug} is there twice`);
    all[slug] = { section, level: p.level, core: coreOf(p), ...(p.time && { time: p.time }), ...(p.memory && { memory: p.memory }), ...(p.sections?.length && { sections: p.sections }) };
  }
  return all;
}
// One line for each problem, so that a change shows which one it was.
const written = (all) => `{ "slugs": {\n${Object.entries(all).map(([slug, v]) => `  ${JSON.stringify(slug)}: ${JSON.stringify(v)}`).join(',\n')}\n} }\n`;

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const check = process.argv.includes('--check'), site = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!check && !site) throw new Error('Which folder is the website in?');
  const from = site && path.join(path.resolve(site), 'src/algorithms'), files = site && needed(from);
  const code = files && !check && !process.argv.includes('--code') ? differences(listOf(files), there()).filter(([name]) => !isData(name)) : [];
  if (code.length) {
    for (const [name, what] of code) console.log(`${what}: ${name}`);
    console.log('Nothing was copied. This is code and no question: somebody has to read it. After that: once more with --code');
    process.exit(2);
  }
  if (!check) {
    for (const name of filesIn(SHARED)) if (!files.has(name)) fs.rmSync(path.join(SHARED, name));
    for (const [name, source] of files) { fs.mkdirSync(path.dirname(path.join(SHARED, name)), { recursive: true }); fs.writeFileSync(path.join(SHARED, name), source); }
    fs.writeFileSync(path.join(SHARED, 'list.json'), written(await slugs(from)));
    fs.writeFileSync(path.join(SHARED, 'shared.json'), `${JSON.stringify({ files: listOf(files) }, null, 1)}\n`);
  }
  const wrong = differences(files ? listOf(files) : said(), there());
  if (site && !wrong.length && written(await slugs(from)) !== text(path.join(SHARED, 'list.json'))) wrong.push(['list.json', 'different']);
  for (const [name, what] of wrong) console.log(`${what}: ${name}`);
  const other = site && !wrong.length ? await notTheSame(from) : [];
  for (const slug of other) console.log(`${slug} has other tests than on the website`);
  console.log(wrong.length + other.length ? `${wrong.length + other.length} files are not as they should be` : `${Object.keys(there()).length} files, all equal`);
  process.exitCode = wrong.length + other.length ? 1 : 0;
}
