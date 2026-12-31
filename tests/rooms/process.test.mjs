// The rooms process by itself: how many it takes, and that it never stays behind alone.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';

const statusOf = (S) => S.player().then((p) => { p.kill(); return 101; }, (err) => err.status);

test('so many connections in all as .env says, and there is a place again when somebody goes', async () => {
  const S = await startServer({ env: { ROOMS_CONNECTIONS: '3' } });
  try {
    const three = await Promise.all([1, 2, 3].map(() => S.player()));
    assert.equal(await statusOf(S), 503);
    three[0].kill();
    await S.until('a free place', async () => (await statusOf(S)) === 101, 8000);
  } finally { await S.stop(); }
});

test('a rooms process whose API is gone while it is still being loaded ends as well', async () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'rooms-test-')), file = fileURLToPath(new URL('../../workers/rooms.js', import.meta.url));
  const { PATH, SystemRoot, TEMP } = process.env;
  // Its own code comes only when the line to the API is closed already.
  const late = `data:text/javascript,${encodeURIComponent('await new Promise((go) => { const t = setInterval(() => { if (!process.connected) { clearInterval(t); go(); } }, 5); });')}`;
  const child = fork(file, [], { cwd, execArgv: ['--import', late], env: { PATH, SystemRoot, TEMP, NODE_ENV: 'development', ROOMS_PORT: '0', DOTENV_CONFIG_PATH: path.join(cwd, 'none.env') }, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
  try {
    // That it ends by itself counts. How long a busy machine takes to load it doesn't.
    const ended = new Promise((done) => {
      const timer = setTimeout(() => done('still there'), 60_000);
      child.once('exit', (code) => { clearTimeout(timer); done(code); });
    });
    child.disconnect();
    assert.equal(await ended, 0);
    assert.ok(!fs.existsSync(path.join(cwd, 'data', 'sid.db')), 'it did not begin with the store any more');
  } finally { child.kill('SIGKILL'); }
});
