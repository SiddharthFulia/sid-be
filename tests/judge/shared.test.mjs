// The copy of the questions in services/judge/shared, and the script that makes it. What the script may do is tried in a
// small folder of its own, never with the real copy.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { questionOf, stateHere } from '../../services/judge/questions.js';
import { stateOf } from '../../services/judge/shared/code/state.js';
import { testsOf } from '../../services/judge/shared/code/tests.js';
import { TIMES } from '../../services/judge/shared/run/limits.js';
import { differences, reaches, said, there } from '../../scripts/copy-algo.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), SHARED = path.join(ROOT, 'services/judge/shared');
const { slugs } = JSON.parse(fs.readFileSync(path.join(SHARED, 'list.json'), 'utf8'));

test('the copy is what was copied, and nobody changed it here', () => assert.deepEqual(differences(said(), there()), []));

test('the server says the same number for every question and language as the page', async () => {
  const wrong = [], states = new Set(), twice = [];
  for (const slug of Object.keys(slugs)) {
    const { default: problem } = await import(`../../services/judge/shared/problems/${questionOf(slug).section}/${slug}.js`);
    for (const lang of Object.keys(TIMES)) if (stateHere(slug, lang) !== stateOf(problem, lang)) wrong.push(`${slug} ${lang}`);
    states.add(stateHere(slug, 'js').split('.')[0]);
    const names = testsOf(problem).map((t) => t.name);
    if (new Set(names).size !== names.length) twice.push(slug);
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(twice, [], 'the judge keeps right answers under the name of a test, and a press asks for tests by name');
  assert.equal(states.size, Object.keys(slugs).length, 'no two questions have the same');
  for (const slug of ['no-such-question', '__proto__', '', undefined, 5]) assert.equal(stateHere(slug, 'js'), null);
});

// ── The script, with three questions ──

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sid-copy-')), site = path.join(dir, 'site'), from = path.join(site, 'src/algorithms'), mine = path.join(dir, 'server'), copy = path.join(mine, 'services/judge/shared');
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const put = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
const read = (file) => fs.readFileSync(file, 'utf8');
const acorn = path.join(ROOT, 'node_modules');
const run = (...more) => { const { status, stdout, stderr } = spawnSync(process.execPath, [path.join(mine, 'scripts/copy-algo.mjs'), site, ...more], { encoding: 'utf8', timeout: 120_000, env: { ...process.env, NODE_PATH: acorn } }); return { status, said: stdout + stderr }; };
const all = () => fs.readdirSync(copy, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)).sort().map((f) => [f, read(f)]);
const A = 'problems/arrays/missing-number-from-zero-to-n.js';

test('the script: questions come over by themselves, code only when somebody says so', async (t) => {
  for (const part of ['code', 'run', 'scene']) if (fs.existsSync(path.join(SHARED, part))) fs.cpSync(path.join(SHARED, part), path.join(from, part), { recursive: true });
  for (const slug of Object.keys(slugs).filter((s) => slugs[s].section === 'arrays').slice(0, 2)) put(path.join(from, `problems/arrays/${slug}.js`), read(path.join(SHARED, `problems/arrays/${slug}.js`)));
  put(path.join(from, A), read(path.join(SHARED, A)));
  put(path.join(mine, 'scripts/copy-algo.mjs'), read(path.join(ROOT, 'scripts/copy-algo.mjs')));
  put(path.join(mine, 'package.json'), '{ "type": "module" }');
  put(path.join(site, 'package.json'), '{ "type": "module" }');
  put(path.join(copy, 'list.json'), '{ "slugs": {} }');

  await t.test('the first time there is code, so it copies nothing', () => {
    const r = run();
    assert.equal(r.status, 2, r.said);
    assert.match(r.said, /This is code and no question/);
    assert.equal(all().length, 1);
    assert.equal(run('--code').status, 0);
    assert.equal(run('--check').status, 0);
  });
  await t.test('another test, a new question and one that is gone', () => {
    const before = JSON.parse(read(path.join(copy, 'list.json'))).slugs, source = read(path.join(from, A));
    put(path.join(from, A), source.replace(/examples: \[/, 'examples: [{ in: { nums: [0] }, out: 1 }, '));
    put(path.join(from, 'problems/arrays/a-new-one.js'), source);
    const gone = Object.keys(before).find((s) => !A.includes(s));
    fs.rmSync(path.join(from, `problems/arrays/${gone}.js`));
    assert.equal(run('--check').status, 1, 'the check sees it');
    const r = run();
    assert.equal(r.status, 0, r.said);
    const now = JSON.parse(read(path.join(copy, 'list.json'))).slugs, slug = path.basename(A, '.js');
    assert.ok(!now[gone] && now['a-new-one'] && now[slug].core !== before[slug].core);
    assert.equal(run('--check').status, 0);
  });
  await t.test('a list that is not of these questions is seen', () => {
    const file = path.join(copy, 'list.json'), was = read(file);
    fs.writeFileSync(file, was.replace(/"core":"\w+"/, '"core":"abc"'));
    const r = run('--check');
    fs.writeFileSync(file, was);
    assert.deepEqual([r.status, /different: list\.json/.test(r.said)], [1, true], r.said);
  });
  await t.test('code has changed: nothing is copied, the questions neither', () => {
    const file = path.join(from, 'run/limits.js'), was = read(file), before = all();
    fs.writeFileSync(file, was.replace('TIME = 1000', 'TIME = 1500'));
    fs.appendFileSync(path.join(from, A), '// another one\n');
    const r = run();
    assert.equal(r.status, 2);
    assert.match(r.said, /different: run\/limits\.js/);
    assert.deepEqual(all(), before);
    fs.writeFileSync(file, was);
  });
  await t.test('a table that a loop at the top of the file fills comes along, with everything the loop needs', () => {
    const file = path.join(from, A), was = read(file);
    fs.writeFileSync(file, `const TWICE = [1], next = (i) => TWICE[i] * 2;\nfor (let i = 0; i < 9; i++) TWICE[i + 1] = next(i);\n${was}`);
    const r = run();
    assert.equal(r.status, 0, r.said.slice(-600));
    assert.match(read(path.join(copy, A)), /const TWICE = .*\nfor \(let i/);
    fs.writeFileSync(file, was);
    assert.equal(run().status, 0);
  });
  await t.test('a solution that a function puts together comes along, and without JavaScript it is refused', async () => {
    const file = path.join(from, A), was = read(file), solution = async (f) => (await import(`${pathToFileURL(f).href}?${Math.random()}`)).default.approaches.at(-1).code;
    const { js } = await solution(file), begin = was.indexOf('  approaches: ');
    const joined = (by) => fs.writeFileSync(file, `const joined = (a, b) => Object.fromEntries(Object.keys(a).map((lang) => [lang, a[lang] + b[lang]]));\n${was.slice(0, begin)}  approaches: [{ code: joined(${JSON.stringify(by)}, { js: '// end', python: '# end' }) }],\n}\n`);
    joined({ js, python: 'pass ' });
    const r = run();
    assert.equal(r.status, 0, r.said.slice(-600));
    assert.deepEqual(await solution(path.join(copy, A)), { js: `${js}// end` });
    joined({ python: 'pass ' });
    const none = run();
    assert.ok(none.status === 1 && /has no JavaScript in its last approach/.test(none.said), none.said.slice(-400));
    fs.writeFileSync(file, was);
    assert.equal(run().status, 0);
  });
  await t.test('a question that wants more than a question needs is refused', () => {
    const file = path.join(from, A), was = read(file), before = all();
    for (const bad of ['const x = process.env;', 'const x = () => import("node:fs");', 'const x = globalThis.a;', 'const x = new Function("1");']) {
      fs.writeFileSync(file, `${bad}\n${was}`.replace('export default {', 'void x;\nexport default {'));
      const r = run();
      assert.ok(r.status === 1 && /reaches for/.test(r.said), `${bad} ${r.said.slice(-400)}`);
      assert.deepEqual(all(), before);
    }
    fs.writeFileSync(file, was.replace(/js: `/, 'js: `require("fs");\n'));
    assert.match(run().said, /reaches for require/, 'its solution too');
    fs.writeFileSync(file, was);
  });
  await t.test('a verb of ours may have the name of something in Node, but nobody may use that', () => {
    const acorn = createRequire(new URL('../../package.json', import.meta.url))('acorn'), says = (text) => reaches(text, acorn);
    for (const fine of ['export default { does: { bring: 1, fetch: { gives: "bool" } } }', 'export default { js: `class A {\n  fetch(size) {\n    return this.fetch(size)\n  }\n}` }', 'export default { js: `class A { global() { return 1 } }` }', 'export default { in: [["fetch", 1]], why: "There is nothing to fetch. Nobody was here." }']) assert.equal(says(fine), null, fine);
    for (const bad of ['export default { a: fetch }', 'export default { fetch }', 'export default { fetch: fetch }', 'export default { a: x ? fetch : 1 }', 'export default { fetch: (x) => fetch(x) }', 'export default { js: `fetch(a)` }', 'export default { js: `fetch(a)\n{ }` }', 'export default { js: `class A { fetch(size) { return fetch(size) } }` }', 'export default { js: `class A { fetch(a = eval("1")) { } }` }', 'export default { js: `x = [fetch(1)]` }', 'export default { js: `process.exit(1)` }', 'export default { js: `globalThis["a"]` }',
      'export default { js: `process.\n  exit()` }', 'export default { js: `process. exit()` }', 'export default { js: `globalThis./**/process` }', 'export default { js: `a = globalThis. Buffer || 1` }', 'export default { js: `a = globalThis.\n Buffer ` }', 'export default { js: "process. exit()" }', 'export default { js: "a = process.env" }']) assert.ok(says(bad), bad);
  });
});
