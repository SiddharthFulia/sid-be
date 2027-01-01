// The checks on Linux deploy versions that are broken on purpose (linux/deploy.mjs). They only run on a machine of their
// own, so a fault that can no longer be planted, because its file was moved, would be noticed late. This looks at it here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (file) => fs.readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const checks = read('tests/care/linux/deploy.mjs'), START = "\nstart(() => import('./";
const planted = (how) => new Set([...checks.matchAll(new RegExp(`edit\\('([^']+)', ${how}\\(`, 'g'))].map((m) => m[1]));

test('each fault of a program goes into the file that is the program, not into the one that only loads it', () => {
  const files = planted('first');
  assert.deepEqual([...files].sort(), ['api.js', 'consumers/consumer.js']);
  for (const file of files) { assert.equal(read(file).split("import 'dotenv/config';\n").length, 2, file); assert.ok(!read(file).includes(START), file); }
});

test('and one goes into the file that PM2 starts', () => {
  const files = planted('firstOfAll');
  assert.deepEqual([...files], ['server.js']);
  for (const file of files) assert.equal(read(file).split(START).length, 2, file);
});

test('each way to break the script on purpose still finds the place it breaks (linux/breaks.mjs)', () => {
  const { stdout, stderr } = spawnSync(process.execPath, ['tests/care/linux/breaks.mjs', 'texts'], { cwd: fileURLToPath(new URL('../../', import.meta.url)), encoding: 'utf8' });
  const said = JSON.parse(stdout || JSON.stringify({ stderr }));
  assert.deepEqual(said.lost, [], stdout + stderr);
  assert.ok(said.cases > 10);
});
