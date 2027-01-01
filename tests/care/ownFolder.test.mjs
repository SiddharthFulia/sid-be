// A folder of a test that still runs is not removed by the next one, also when that test takes long.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

test('what others left behind goes, what is in use stays', () => {
  const temp = path.resolve('temp'), gone = spawnSync(process.execPath, ['-e', '']).pid;
  const make = (name, minutes) => { fs.mkdirSync(path.join(temp, name), { recursive: true }); const at = Date.now() / 1000 - minutes * 60; fs.utimesSync(path.join(temp, name), at, at); return name; };
  const stay = [make(`sid-be-tests-${process.pid}-runs`, 60), make(`sid-be-tests-${gone}-new`, 5), make('sid-be-test-nobody-knows', 60), make('something-else', 9999)];
  const go = [make(`sid-be-tests-${gone}-old`, 60), make('sid-be-test-abcdef', 9999)];
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(new URL('../ownFolder.mjs', import.meta.url).href)}); console.log(process.cwd());`], { encoding: 'utf8', env: { ...process.env, TEMP: temp, TMP: temp, TMPDIR: temp } });
  assert.match(path.basename(r.stdout.trim()), /^sid-be-tests-\d+-/, r.stderr);
  assert.deepEqual(fs.readdirSync(temp).sort(), stay.sort());
  assert.ok(go.every((n) => !fs.existsSync(path.join(temp, n))));
});
