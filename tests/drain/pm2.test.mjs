// What ecosystem.config.cjs asks of PM2. With the real one: the job "What only Linux shows".

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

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
  const limit = { 'sid-be': 18_000, 'sid-be-consumer': 10_000, 'sid-be-editor': 10_000 };
  for (const app of apps) {
    assert.equal(app.treekill, false, app.name);
    assert.ok(app.kill_timeout > (limit[app.name] ?? 0), app.name);
  }
});
