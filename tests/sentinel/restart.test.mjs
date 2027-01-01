// On a restart the server has to let go of its live video sockets: an open one
// keeps server.close() waiting until PM2 kills the process.
//
//   npx -y node@22 --test tests/sentinel/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

test('open sockets are told about a restart, and the server closes at once', async () => {
  const back = process.cwd(); const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'sentinel-test-'));
  process.chdir(cwd); process.env.DOTENV_CONFIG_PATH = path.join(cwd, 'none.env'); process.env.SENTINEL_WS_TOKEN = 'test-token';
  const { initSentinelRelay, closeRelay, isWorkerOnline } = await import('../../services/sentinel/relay.js');
  const { signs } = await import('../../services/pc/signs.js');
  const { WebSocket } = await import('ws');

  const server = http.createServer(); initSentinelRelay(server);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const ws = new WebSocket(`ws://127.0.0.1:${server.address().port}/ws/live-worker?token=test-token`);
  await new Promise((done, fail) => { ws.once('open', done); ws.once('error', fail); });
  assert.equal(isWorkerOnline(), true);
  assert.equal(signs.now().on, true, 'its open link alone is a sign of life of the PC');

  const told = new Promise((done) => ws.once('close', (code, why) => done([code, String(why)])));
  const started = Date.now(); const closed = new Promise((done) => server.close(done));
  closeRelay();
  assert.deepEqual(await told, [1012, 'service restart']);
  await closed; assert.ok(Date.now() - started < 2000, `${Date.now() - started} ms`);
  // The server is closed when the last connection is gone. That the link itself has ended, its own side may hear a moment later.
  for (const until = Date.now() + 1000; signs.now().on && Date.now() < until;) await new Promise((r) => setTimeout(r, 5));
  assert.equal(signs.now().on, false, 'a link that is gone is no sign of life');
  process.chdir(back);
});
