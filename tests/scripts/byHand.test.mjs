// `node --test` without file names runs every file whose name sounds like a test, in every folder. Outside
// of tests/ those are scripts that ask a running API or public services, so they have to stop by themselves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const NOT = new Set(['node_modules', '.git', 'tests', 'data']);
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (NOT.has(e.name) ? [] : files(path.join(dir, e.name))) : [path.join(dir, e.name)]));
/** The names node takes for tests. */
const soundsLikeOne = (f) => /\.[cm]?js$/.test(f) && (/^test-|^test\.|[._-]test\./.test(path.basename(f)) || f.split(path.sep).slice(0, -1).includes('test'));

test('scripts that are no tests stop when node runs them as one', () => {
  const found = files('.').filter(soundsLikeOne);
  assert.ok(found.length >= 4);
  // Only read, never started in here: one that lacks the line would do what this is there to prevent.
  for (const f of found) assert.equal(fs.readFileSync(f, 'utf8').match(/^import .*$/m)?.[0].trim(), "import './byHand.mjs';", f);

  const run = (more) => spawnSync(process.execPath, ['--input-type=module', '-e', "import './scripts/byHand.mjs'; console.log('goes on');"], { env: { ...process.env, NODE_TEST_CONTEXT: '', ...more }, encoding: 'utf8' });
  assert.deepEqual([run().status, run().stdout.trim()], [0, 'goes on']);
  const asTest = run({ NODE_TEST_CONTEXT: 'child-v8' });
  assert.deepEqual([asTest.status, asTest.stdout.trim()], [0, 'This one is only started by hand.']);
});

test('npm test names the folder', () => {
  const { scripts } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  for (const [name, line] of Object.entries(scripts)) if (line.includes('--test')) assert.match(line, / "?tests\/[^ ]*\.test\.mjs"?$/, name);
});
