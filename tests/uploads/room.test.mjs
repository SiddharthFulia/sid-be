// How room on the disk is counted (services/diskRoom.js), with an invented disk.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const MB = 1024 ** 2; const GB = 1024 ** 3;
let free = 500 * GB; fs.statfsSync = () => ({ bavail: free, bsize: 1 });
const { FLOOR, WORKER_FLOOR, NoRoom, assertRoom, countComing, diskLeft, holdRoom } = await import('../../services/diskRoom.js');
const refused = (what) => assert.throws(what, (err) => err instanceof NoRoom && err.status === 507 && /no room/.test(err.message));

test('3 GB stay free for visitors, 1 GB for the worker', () => {
  assert.deepEqual([FLOOR, WORKER_FLOOR], [3 * GB, GB]);
  free = 3 * GB + 10 * MB; assertRoom(10 * MB); refused(() => assertRoom(10 * MB + 1));
  free = 3 * GB - 1; refused(() => assertRoom());
  assertRoom(MB, { floor: WORKER_FLOOR }); free = GB - 1; refused(() => assertRoom(0, { floor: WORKER_FLOOR }));
});

test('the editor takes new files until it holds 8 GB, and keeps its 20 GB for all the rest', async () => {
  const { LIMITS } = await import('../../services/editor/config.js'); assert.deepEqual([LIMITS.maxUploadTotalBytes, LIMITS.maxTotalBytes], [8 * GB, 20 * GB]);
});

test('announced bytes are promised until they are written or given back', () => {
  free = 3 * GB + 30 * MB;
  const first = holdRoom(20 * MB); assert.equal(diskLeft(), 3 * GB + 10 * MB); refused(() => holdRoom(20 * MB));
  first.wrote(15 * MB); free -= 15 * MB; assert.equal(diskLeft(), 3 * GB + 10 * MB);
  holdRoom(10 * MB).release();
  first.release(); assert.equal(diskLeft(), 3 * GB + 15 * MB);
  let others = 0; countComing(() => others); others = 6 * MB; refused(() => holdRoom(10 * MB)); others = 0; assertRoom(10 * MB);
});

test('a running upload stops when the disk ran low, and an admitted one is not stopped by the next', () => {
  free = 3 * GB + 20 * MB;
  const announced = holdRoom(15 * MB); const unknown = holdRoom();
  announced.wrote(5 * MB); free -= 5 * MB; unknown.wrote(5 * MB); free -= 5 * MB;
  refused(() => { free -= 1; unknown.wrote(5 * MB); });               // that would take what the other was promised
  free += 1; announced.wrote(5 * MB); free -= 5 * MB; announced.wrote(5 * MB); free -= 5 * MB;
  refused(() => { free -= 1; announced.wrote(5 * MB); });
  for (const room of [announced, unknown]) room.release(); assert.equal(diskLeft(), free);
});

test('a program that writes by itself is stopped when the disk runs low', async () => {
  free = 3 * GB + 20 * MB;
  const run = () => spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)']);
  const room = holdRoom(20 * MB); const child = run(); room.watch(child);
  free -= 15 * MB; await new Promise((r) => { setTimeout(r, 1200); }); assert.equal(room.low, null);   // its own room
  free -= 6 * MB; await once(child, 'close'); assert.ok(room.low instanceof NoRoom); room.release();
});

test('who found no room reads so when what had come of it is gone, and also when removing it fails', async () => {
  const { default: express } = await import('express'), { withRoom } = await import('../../middlewares/uploads.js');
  let gone, works; const app = express();
  app.post('/', withRoom((_req, _res, next) => next(), { refused: async () => { await new Promise((r) => { setTimeout(r, 80); }); gone = true; if (!works) throw new Error('made up'); } }));
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  free = GB;
  for (works of [true, false]) {
    gone = false; const r = await fetch(`http://127.0.0.1:${server.address().port}/`, { method: 'POST', body: 'x' });
    assert.deepEqual([r.status, (await r.json()).code, gone], [507, 'DISK_FULL', true]);
  }
  server.closeAllConnections(); server.close(); free = 500 * GB;
});
