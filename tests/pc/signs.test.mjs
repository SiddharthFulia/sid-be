// Is the owner's PC on? Each of its programs may be the only one there, and each is enough.
process.env.GPU_WORKER_TOKEN = 'the-secret-of-the-pc';
process.env.VAULT_PASSWORD = 'only-for-this-test';
process.env.VAULT_JWT_SECRET = 'only-for-this-test-too';
import '../ownFolder.mjs';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { fakePc, program } from './fakePc.mjs';

// The program for pictures was last there days ago.
const LONG_AGO = '2026-12-30T01:35:00.000Z';
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/gpu-worker-status.json', JSON.stringify({ workers: { local: { workerId: 'local-desk', role: 'local', lastSeenAt: LONG_AGO }, worker: { workerId: 'rented', role: 'worker', lastSeenAt: LONG_AGO } } }));

const { default: app } = await import('../../app.js');
const { createSigns, signs } = await import('../../services/pc/signs.js');
const { signVaultToken } = await import('../../services/auth/vault.js');
const server = http.createServer(app);
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const at = `http://127.0.0.1:${server.address().port}/api`;
after(() => { server.closeAllConnections(); server.close(); });
const owner = { authorization: `Bearer ${signVaultToken()}` }, key = { authorization: `Bearer ${process.env.GPU_WORKER_TOKEN}` };
const say = async (what, body, headers = key) => (await fetch(`${at}/gpu-worker/${what}`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ workerId: 'local-desk', ...body }) })).status;
const rows = async () => (await (await fetch(`${at}/admin/workers`, { headers: owner })).json()).data.workers;
const row = async (id) => (await rows()).find((r) => r.id === id);

test('the PC is on while only its trainings run, and the program for pictures keeps the time it was last seen', async () => {
  assert.deepEqual((await rows()).map((r) => [r.id, r.role, r.status, r.lastSeenAt]), [['Pictures and videos', 'local', 'stale', LONG_AGO], ['rented', 'worker', 'stale', LONG_AGO]]);
  assert.equal(await say('ml-beat', {}, {}), 401);
  assert.equal((await rows()).length, 2, 'without the key nobody is the PC');
  assert.equal(await say('ml-beat', { temperature: 50 }), 200);
  const mine = await row('Machine learning');
  assert.deepEqual([mine.role, mine.on, mine.status], ['local', true, 'online']);
  assert.ok(Date.now() - Date.parse(mine.lastSeenAt) < 5000);
  const pictures = await row('Pictures and videos');
  assert.deepEqual([pictures.on, pictures.status, pictures.lastSeenAt], [false, null, LONG_AGO], 'the page would write "My PC is off" from any other word');
  assert.equal(await say('ml-beat', { off: true }), 200);
  assert.deepEqual([(await row('Machine learning')).status, (await row('Machine learning')).lastSeenAt], ['stale', mine.lastSeenAt]);
});

test('each program says for itself that it is there, and the rented card is not the PC', async () => {
  assert.equal(await say('register', { workerId: 'rented', role: 'worker' }), 200);
  assert.deepEqual([(await row('rented')).status, signs.now().on], ['online', false]);
  for (const [what, name] of [['register', 'pictures'], ['yt-progress', 'downloads'], ['audio-progress', 'sound']]) {
    await say(what, { role: 'local' });
    assert.equal(signs.now().programs.find((p) => p.name === name).on, true, name);
  }
});

test('the window speaks for the programs in it, and a small starter alone is a PC that is on', async () => {
  const me = fakePc(at.slice(0, -4), process.env.GPU_WORKER_TOKEN);
  await me.say();
  const now = () => Object.fromEntries(signs.now().programs.map((p) => [p.name, p.on]));
  assert.equal(now().window, true);
  assert.equal(now().learning, true);
  await me.say({ programs: [program('learning', { state: 'stopped' })], bye: true });
  assert.deepEqual([now().window, now().learning], [false, false]);
  for (const p of signs.now().programs) signs.over(p.name);
  assert.equal(signs.now().on, false);
  const small = fakePc(at.slice(0, -4), process.env.GPU_WORKER_TOKEN, { starter: true });
  await small.say();
  assert.deepEqual([signs.now().on, now().starter, now().window, now().learning], [true, true, false, false]);
});

test('a minute of silence is off, a goodbye is off at once, and both outlive a restart of the server', () => {
  let time = 1e12;
  const file = `data/signs-${process.pid}/pc.json`, make = () => createSigns({ wall: () => time, file });
  const pc = make(), on = (it = pc) => [it.now().on, it.now().lastSeenAt];
  assert.deepEqual(on(), [false, null]);
  pc.heard('somebody'); assert.deepEqual(on(), [false, null]);
  pc.heard('learning'); pc.heard('sentinel');
  const first = new Date(time).toISOString();
  time += 59_000; assert.deepEqual(on(), [true, first]); assert.deepEqual(on(make()), [true, first]);
  time += 1000; assert.deepEqual(on(), [false, first]);
  pc.heard('learning'); assert.equal(on()[0], true);
  pc.over('learning'); assert.deepEqual(on(), [false, new Date(time).toISOString()]); assert.deepEqual(on(make()), on());
  fs.writeFileSync(file, '{"learning":'); assert.deepEqual(on(make()), [false, null], 'half a file is no file');
});
