// What ecosystem.config.cjs asks of PM2. With the real one: the job "What only Linux shows".

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const of = (file) => new URL(`../../${file}`, import.meta.url);
const { apps } = createRequire(import.meta.url)('../../ecosystem.config.cjs');

test('no process is given up because it fell a few times in a row, each waits a little longer before it starts again', () => {
  assert.ok(apps.length >= 3);
  for (const app of apps) {
    // PM2 6, lib/God.js, handleExit(): a fall counts when it comes in the first min_uptime x max_restarts after the start
    // by hand and less than min_uptime after its own. max_restarts of those and the process is "errored" for good.
    const up = app.min_uptime ?? 1000, most = app.max_restarts ?? 16;
    let wait = 0, at = 0, counted = 0, falls = 0;
    for (const day = 86_400_000; at < day; falls += 1) {
      at += 500;
      if (at < up * most) counted += 1;
      assert.ok(counted < most, `${app.name} stays down after ${falls} falls`);
      wait = wait ? Math.min(15_000, wait * 1.5) : app.exp_backoff_restart_delay;
      at += wait;
    }
    assert.ok(app.autorestart && falls > 5000 && falls < 6000, `${app.name}: ${falls} starts a day`);
  }
});

test('PM2 waits longer than a process takes to end in order, and the signal is for the process alone', () => {
  const limit = { 'sid-be': 18_000, 'sid-be-consumer': 10_000, 'sid-be-editor': 10_000, 'sid-be-judge': 11_500 };
  for (const app of apps) {
    assert.equal(app.treekill, false, app.name);
    assert.ok(app.kill_timeout > (limit[app.name] ?? 0), app.name);
  }
});

test('the settings of glibc are for the API alone: no other program has them, and nothing that the API starts inherits them', () => {
  const names = (env) => Object.keys(env).filter((n) => n.startsWith('MALLOC_')).sort(), mine = ['MALLOC_ARENA_MAX', 'MALLOC_MMAP_THRESHOLD_', 'MALLOC_TRIM_THRESHOLD_'];
  for (const app of apps) assert.deepEqual(names(app.env), app.name === 'sid-be' ? mine : [], app.name);
  const { env } = apps.find((a) => a.name === 'sid-be'), child = 'console.log(JSON.stringify(Object.keys(process.env)))';
  const started = (first) => JSON.parse(execFileSync(process.execPath, [...first, '-e', `process.stdout.write(require('node:child_process').execFileSync(process.execPath, ['-e', ${JSON.stringify(child)}]))`], { env: { ...process.env, ...env }, encoding: 'utf8' }));
  const only = (all) => all.filter((n) => n.startsWith('MALLOC_')).sort();
  assert.deepEqual(only(started([])), mine, 'without it they would');
  assert.deepEqual(only(started(['--import', of('helpers/mallocHere.js').href])), []);
  assert.match(fs.readFileSync(of('server.js'), 'utf8'), /^import '\.\/helpers\/mallocHere\.js';/, 'before anything else in server.js can start a program');
});
