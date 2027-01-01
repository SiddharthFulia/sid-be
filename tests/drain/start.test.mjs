// A start that fails while the program is still being loaded: PM2 only prints why, so the process has to end by itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clear, ended, sleep } from './small.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), here = (file) => new URL(file, import.meta.url), PORT = 10_000 + randomInt(20_000);
const PROGRAMS = {
  'sid-be': ['server.js', /Server running on port/], 'sid-be-consumer': ['consumers/index.js', /\[consumer\] boot/], 'sid-be-editor': ['workers/videoEditor.js', /\[editor\] worker ready/],
  // The judge never opens the site's database, so something of its own is broken.
  'sid-be-judge': ['workers/judge.js', /\[judge\] at work, process/, '/services/judge/broker.js'],
};

/** One process in an empty folder. */
function begin(t, args, more = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'start-test-'));
  const env = {
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: home, TMPDIR: home, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, NODE_ENV: 'development', DOTENV_CONFIG_PATH: path.join(home, 'none.env'),
    PORT: String(PORT), CRONS: 'off', ROOMS: 'off', COPIES: 'off', EDITOR_WORKER: 'off', JUDGE_NICE: '0', VAULT_JWT_SECRET: 'a secret of the tests', RABBITMQ_URL: 'amqp://127.0.0.1:1', ...more,
  };
  const child = spawn(process.execPath, args, { cwd: home, env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] }), one = { child, said: '' };
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { one.said += d; });
  t.after(async () => {
    child.kill('SIGKILL'); await ended(child);
    await clear(home);
  });
  return one;
}
const asPm2 = (t, file, more, before = []) => begin(t, [...before, fileURLToPath(here('asPm2.cjs'))], { pm_exec_path: path.resolve(root, file), ...more });
const broken = ['--import', here('breakOne.mjs').href];
const inTime = (one, ms = 40_000) => Promise.race([ended(one.child), sleep(ms).then(() => 'it is still there')]);
const until = async (what, fn, ms = 40_000) => { for (const end = Date.now() + ms; !fn();) { if (Date.now() > end) throw new Error(`timed out: ${what}`); await sleep(50); } };

const WAYS = { throws: /database is locked/, missing: /Cannot find module/, name: /does not provide an export named/ };
for (const [name, [file, , BREAK_FILE = '/services/aiVideo/db.js']] of Object.entries(PROGRAMS)) {
  test(`${name}: a module that throws, one that is missing and a wrong name in an import each end the process with 1`, async (t) => {
    for (const [BREAK, words] of Object.entries(WAYS)) {
      const one = asPm2(t, file, { BREAK, BREAK_FILE }, broken);
      assert.equal(await inTime(one), 1, `${BREAK}: ${one.said.slice(-600)}`);
      assert.match(one.said, words, 'and says why');
    }
  });
}

test('once they are up, a rejection that nobody caught is written down and ends nothing', async (t) => {
  for (const [name, [file, ready]] of Object.entries(PROGRAMS)) {
    const one = asPm2(t, file);
    await until(`${name} is up\n${one.said}`, () => ready.test(one.said));
    for (let i = 1; i <= 2; i += 1) {
      one.child.send('reject');
      await until(`${name} says so`, () => one.said.split('nobody caught this one').length > i);
    }
    await sleep(500);
    assert.equal(one.child.exitCode, null, `${name}: ${one.said.slice(-600)}`);
    if (name === 'sid-be') assert.equal((await fetch(`http://127.0.0.1:${PORT}/api/health`)).status, 200);
  }
});

test('what fails later in the program itself ends nothing either, and before it is up any rejection ends it', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'start-own-')), from = JSON.stringify(here('../../helpers/start.js').href);
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const program = (name, words) => { const file = path.join(folder, name); fs.writeFileSync(file, `import { start, up } from ${from};\nsetInterval(() => {}, 1000);\nstart(async () => { ${words} });\n`); return file; };
  const late = asPm2(t, program('late.mjs', "up(); await null; throw new Error('too late to end it');"));
  await until('it says so', () => /too late to end it/.test(late.said));
  await sleep(300);
  assert.equal(late.child.exitCode, null, late.said);
  const early = asPm2(t, program('early.mjs', "Promise.reject(new Error('nobody waits for this')); await new Promise(() => {});"));
  assert.equal(await inTime(early), 1, early.said);
  assert.match(early.said, /nobody waits for this/);
});

// These are started by the API with Node itself, which ends a process that could not be loaded.
test('the rooms, a training and a copy of the database end as well when their start fails', async (t) => {
  for (const [file, BREAK_FILE] of [['workers/rooms.js', '/services/rooms/hall.js'], ['workers/mlRun.js', '/services/ml/frames.js'], ['workers/databaseCopy.js', '/services/dbCopies/files.js']]) {
    for (const [BREAK, words] of Object.entries(WAYS)) {
      const one = begin(t, [...broken, path.join(root, file)], { BREAK, BREAK_FILE });
      assert.equal(await inTime(one), 1, `${file} ${BREAK}: ${one.said.slice(-600)}`);
      assert.match(one.said, words);
    }
  }
});
