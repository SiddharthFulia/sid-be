// The whole server with its copies: the start and the end don't wait for them, the figures are right, and nobody gets one.
import { askToEnd } from '../endItself.mjs';
import { MB, contents, newFolder, root, sleep, start, until } from './stand.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

process.env.VAULT_JWT_SECRET = 'test-secret';
const { signVaultToken } = await import('../../services/auth/vault.js');
const vault = { authorization: `Bearer ${signVaultToken()}` };
const days = (n) => new Date(Date.now() - n * 86_400_000).toISOString().replace(/[:.]/g, '-');
const PUBLIC = ['copies', 'lastCopyAt', 'lastCopyMb', 'lastCopyChecked', 'lastCopyWhy', 'databaseMb'];
const freePort = () => new Promise((done) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
// How long PM2 waits for the server to end before it kills it. Often it takes a few milliseconds, on a busy computer seconds.
const PATIENCE = createRequire(import.meta.url)('../../ecosystem.config.cjs').apps.find((a) => a.script.endsWith('server.js')).kill_timeout;
/** As it is on the live server: only PM2's NODE_ENV=production says that copies are made. */
async function serve(F, env = {}) {
  const port = await freePort(), began = Date.now();
  const S = start(F, 'server.js', [], { PORT: String(port), NODE_ENV: 'production', CRONS: 'off', ROOMS: 'off', VAULT_JWT_SECRET: 'test-secret', TEST_SERVER: '1', ...env });
  S.get = async (url, headers) => { const res = await fetch(`http://127.0.0.1:${port}${url}`, { headers }); return { http: res.status, ...(await res.json()) }; };
  // Without the tidying that fetch does to addresses.
  S.raw = (url, headers = {}) => new Promise((done, fail) => { http.get({ host: '127.0.0.1', port, path: url, headers }, (res) => { const parts = []; res.on('data', (d) => parts.push(d)); res.on('end', () => done({ status: res.statusCode, body: Buffer.concat(parts) })); }).on('error', fail); });
  await until('the server', async () => { if (S.child.exitCode !== null) throw new Error(S.log); try { return (await S.get('/api/health')).http === 200; } catch { return false; } });
  S.up = Date.now() - began;
  S.stop = async () => { const from = Date.now(); if (S.child.connected) S.child.send('shutdown'); const { code } = await S.ended; return { code, ms: Date.now() - from }; };
  return S;
}

test('a server without a copy makes one soon after its start, and the figures say so', async () => {
  const F = newFolder('live', 8), S = await serve(F, { COPIES_SOON_SECONDS: '2' });
  assert.match(S.log, /database: [\d.]+ MB, 0 good copies, the last from never/);
  const first = (await S.get('/api/stats')).data;
  assert.deepEqual({ ...first.database, databaseMb: 0 }, { copies: 0, lastCopyAt: null, lastCopyMb: null, lastCopyChecked: false, lastCopyWhy: null, databaseMb: 0 });
  assert.deepEqual(Object.keys(first.database), PUBLIC); assert.ok(first.database.databaseMb > 8 && first.database.databaseMb < 30);
  assert.equal((await S.get('/api/admin/db-stats')).http, 401);
  await until('the copy', () => /database copied: [\d.]+ MB, written in \d+ ms, checked in \d+ ms, 1 copies/.test(S.log));
  const { database } = (await S.get('/api/stats')).data;
  assert.deepEqual(Object.keys(database), PUBLIC); assert.ok(Date.now() - Date.parse(database.lastCopyAt) < 60_000);
  assert.deepEqual([database.copies, database.lastCopyChecked, database.lastCopyWhy], [1, true, 'start']); assert.ok(Math.abs(database.lastCopyMb - database.databaseMb) < 1, JSON.stringify(database));
  const { data } = await S.get('/api/admin/db-stats', vault), [{ writeMs, checkMs }] = data.copies.list;
  assert.deepEqual(data.copies, {
    ...database, databaseMb: data.copies.databaseMb, lastError: null, lastErrorAt: null, lastErrorWhy: null, running: false,
    list: [{ at: database.lastCopyAt, mb: database.lastCopyMb, why: 'start', checked: true, writeMs, checkMs }],
  });
  assert.ok(writeMs > 0 && checkMs > 0); assert.ok(data.sizeBytes > 8 * MB && data.tables.length > 30);
  const bucket = (await S.get('/api/admin/disk-stats', vault)).data.buckets.find((b) => b.id === 'copies'); assert.ok(bucket.sizeBytes > 8 * MB);
  assert.equal((await S.stop()).code, 0);

  // The next start finds it and makes no other.
  const again = await serve(F, { COPIES_SOON_SECONDS: '0' }); assert.match(again.log, /1 good copies, the last from 20/);
  await sleep(500); assert.equal(F.names().length, 1); assert.ok(!/copied/.test(again.log)); await again.stop();
});

test('ended in the middle of a copy: at once, nothing half stays for good, and the next one is whole', async () => {
  const F = newFolder('middle', 150), S = await serve(F, { COPIES_SOON_SECONDS: '0' });
  const part = await until('it writes', () => F.names(true).find((n) => n.endsWith('.part') && fs.statSync(F.file(n)).size > 10 * MB));
  assert.equal((await S.get('/api/admin/db-stats', vault)).data.copies.running, true);
  const { code, ms } = await S.stop();
  assert.equal(code, 0); assert.ok(ms < PATIENCE, `${ms} ms`);      // and not when the copy is done:
  assert.equal(F.names().length, 0); assert.ok(F.names(true).includes(part));
  const next = await serve(F, { COPIES_SOON_SECONDS: '0' });
  await until('the copy', () => F.names().length === 1); assert.ok(!F.names(true).some((n) => n.includes('.part')));
  // That the first one came to nothing is still to be seen, also now that there is a good one.
  await until('its end', () => /database copied/.test(next.log));
  const { copies } = (await next.get('/api/admin/db-stats', vault)).data;
  assert.deepEqual([copies.lastError, copies.lastErrorWhy, copies.lastCopyChecked, copies.running], ['interrupted', 'start', true, false]); assert.ok(copies.lastErrorAt < copies.lastCopyAt);
  assert.equal(contents(F.file(F.names()[0])).counts.much, 600);
  await next.stop();
});

test('without room there is one clear line, the word for the owner, and the copies from before', async () => {
  const F = newFolder('full', 4), old = [F.old(days(2)), F.old(days(3))], S = await serve(F, { COPIES_SOON_SECONDS: '0', TEST_FREE_BYTES: '3.1e9' });
  await until('the line', () => /database NOT copied/.test(S.log));
  assert.equal(S.log.match(/NOT copied/g).length, 1); assert.match(S.log, /database NOT copied: no room, the copy needs \d+ MB, and 3072 MB have to stay free besides\. The copies before it stay\./);
  const { copies } = (await S.get('/api/admin/db-stats', vault)).data;
  assert.deepEqual([copies.copies, copies.lastError, copies.lastErrorWhy, copies.lastCopyWhy], [2, 'no room', 'start', 'night']); assert.ok(Date.now() - Date.parse(copies.lastErrorAt) < 60_000);
  assert.deepEqual(Object.keys((await S.get('/api/stats')).data.database), PUBLIC, 'everybody can see that, so no word about the error there');
  assert.deepEqual(F.names(), old.sort()); await S.stop();
});

test('there was no room, and then there is: the copy comes by itself, and with it what waited for it', async () => {
  const F = newFolder('room', 4), free = path.join(F.cwd, 'free');
  fs.writeFileSync(free, '3.1e9');
  const S = await serve(F, { COPIES_SOON_SECONDS: '0', COPIES_AGAIN_SECONDS: '1', TEST_FREE_FILE: free });
  const learning = async () => { await S.get('/api/ml/runs', { 'x-client-key': 'a'.repeat(32), origin: 'https://www.siddharthfulia.com' }); return contents(F.db).objects.some((o) => o.name === 'ml_runs'); };
  await until('the line', () => /database NOT copied: no room/.test(S.log));
  await sleep(3500);
  assert.equal(S.log.match(/NOT copied/g).length, 1, 'without room it is not tried again');
  assert.equal(await learning(), false);
  fs.writeFileSync(free, '9e9');
  await until('the copy', () => /database copied/.test(S.log));
  assert.equal(await learning(), true);
  await sleep(2500); assert.equal(F.names().length, 1, 'and no second one');
  await S.stop();
});

test('new tables wait for a good copy from the last day, and only where copies are made', async () => {
  const F = newFolder('wait', 1), says = (env) => {
    const file = path.join(root, 'services/dbCopies/index.js').replace(/\\/g, '/');
    const { stdout, stderr, status } = spawnSync(process.execPath, ['--input-type=module', '-e', `const { mayAddTables } = await import('file:///${file.replace(/^\//, '')}'); console.log('MAY ' + mayAddTables()); process.exit(0)`], { cwd: F.cwd, encoding: 'utf8', env: { ...process.env, COPIES: undefined, ...env } });
    assert.equal(status, 0, stderr); return /MAY (\w+)/.exec(stdout)[1];
  };
  const live = { NODE_ENV: 'production' };
  assert.equal(says(live), 'false'); assert.equal(says({ NODE_ENV: 'development' }), 'true'); assert.equal(says({ ...live, COPIES: 'off' }), 'true'); assert.equal(says({ NODE_ENV: 'test', COPIES: 'on' }), 'false');
  F.old(days(1.01)); assert.equal(says(live), 'false', 'too old');
  F.old(days(-0.5)); assert.equal(says(live), 'false', 'from the future: the clock was wrong');
  F.old(days(0.99)); fs.renameSync(F.file(F.names().at(-1)), F.file('kept.db')); assert.equal(says(live), 'true');

  // The deploy after it failed: no, although the one from the night is good and there. Until the next good one.
  F.note(`sid-${days(0.01)}-deploy`, { error: 'no room' }); assert.equal(says(live), 'false');
  F.old(days(0.005), 'start'); assert.equal(says(live), 'true');
  // Ended from outside, so that it couldn't say anything, or still at work.
  F.note(`sid-${days(0.004)}-deploy`, { pid: 2 ** 30 }); assert.equal(says(live), 'false');
  F.old(days(0.003)); F.note(`sid-${days(0.002)}-deploy`, { pid: process.pid }); assert.equal(says(live), 'false');
  // One under a good name that nobody noted, and one that is not as large any more.
  F.old(days(0.001), 'night', false); assert.equal(says(live), 'false');
  const last = F.old(days(0)); assert.equal(says(live), 'true'); fs.appendFileSync(F.file(last), 'x'); assert.equal(says(live), 'false');
  // Half a line from a crash spoils nothing after it.
  fs.appendFileSync(F.file('notes'), '\n{"name":"sid-20'); F.old(days(-0.0001)); assert.equal(says(live), 'true');
});

test('a deploy whose copy failed is to be seen behind the vault, with its time, and every copy that is there', async () => {
  const F = newFolder('seen', 120), night = F.old(days(0.4)), hook = start(F, 'scripts/copy-before-deploy.mjs', [], { COPIES: 'on', TEST_FREE_BYTES: '1000' });
  assert.equal((await hook.ended).code, 0); assert.match(hook.log, /NOT made: no room/);
  const S = await serve(F, { COPIES_SOON_SECONDS: '3600' });
  const { copies } = (await S.get('/api/admin/db-stats', vault)).data, open = (await S.get('/api/stats')).data.database;
  assert.deepEqual([copies.lastError, copies.lastErrorWhy], ['no room', 'deploy']); assert.ok(copies.lastErrorAt > copies.lastCopyAt);
  assert.deepEqual([open.copies, open.lastCopyWhy, open.lastCopyChecked], [1, 'night', true]);
  assert.deepEqual(copies.list, [{ at: copies.lastCopyAt, mb: 0, why: 'night', checked: true, writeMs: 40, checkMs: 20 }]);

  // Killed together with its child, it can say nothing itself.
  const again = start(F, 'scripts/copy-before-deploy.mjs', [], { COPIES: 'on' });
  await until('it writes', () => F.names(true).some((n) => n.endsWith('.part')));
  const { pid } = F.notes().at(-1);
  await until('it shows', async () => (await S.get('/api/admin/db-stats', vault)).data.copies.running);
  askToEnd(F.cwd, pid); assert.equal((await again.ended).code, 0); assert.match(again.log, /NOT made: interrupted/);
  const after = await until('it shows', async () => { const c = (await S.get('/api/admin/db-stats', vault)).data.copies; return c.lastError === 'interrupted' && c; });
  assert.deepEqual([after.lastErrorWhy, after.running, after.copies], ['deploy', false, 1]);
  const text = JSON.stringify([copies, after, open]); assert.ok(!text.includes(night) && !/[\\/]|sid-|pid/.test(text), text);
  await S.stop();
});

test('no address of the server leads to a copy, and git does not take it', async () => {
  const F = newFolder('closed', 1), name = F.old(days(0.5)), S = await serve(F);
  assert.equal(fs.readFileSync(F.file(name), 'latin1').slice(0, 15), 'SQLite format 3');
  const wild = [`../copies/${name}`, `..%2Fcopies%2F${name}`, `..%5Ccopies%5C${name}`, `%2e%2e/copies/${name}`, `../../data/copies/${name}`, `..%2F..%2Fdata%2Fcopies%2F${name}`, name, name.replace('.db', '')];
  const doors = ['/', '/data/copies/', '/copies/', '/generated-videos/', '/api/', '/api/launch-pictures/', '/api/edit/file/', '/api/edit/poster/', '/api/realism/file/', '/api/realism/poster/', '/api/combine/file/', '/api/yt-dl/file/', '/api/mesh/file/', '/api/splat-sample/', '/api/sentinel/faces/photo/', '/api/sentinel/sessions/', '/api/editor/files/', '/api/toolbox/files/', '/api/admin/db/tables/'];
  let asked = 0;
  for (const door of doors) for (const w of wild) {
    const { status, body } = await S.raw(door + w, vault); asked += 1;
    assert.ok(status >= 400, `${door + w} answers ${status}`); assert.ok(!body.includes('SQLite format 3') && !body.includes('CREATE TABLE old'));
  }
  assert.equal(asked, doors.length * wild.length);
  const listed = await Promise.all(['/api/edit/list', '/api/realism/list', '/api/combine/list', '/api/yt-dl/list', '/api/stats', '/api/admin/db-stats', '/api/admin/disk-stats', '/api/admin/db/tables'].map((u) => S.raw(u, vault)));
  for (const { status, body } of listed) { assert.equal(status, 200); assert.ok(!body.includes(name)); }
  await S.stop();
  if (fs.existsSync(path.join(root, '.git'))) for (const n of [name, 'lock', 'notes']) assert.equal(spawnSync('git', ['check-ignore', '-q', `data/copies/${n}`], { cwd: root }).status, 0);
});
