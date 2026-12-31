// The whole server with its copies: the start and the end don't wait for them, the figures are right, and nobody gets one.
import { MB, contents, newFolder, root, sleep, start, until } from './stand.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

process.env.VAULT_JWT_SECRET = 'test-secret';
const { signVaultToken } = await import('../../services/auth/vault.js');
const vault = { authorization: `Bearer ${signVaultToken()}` };
const days = (n) => new Date(Date.now() - n * 86_400_000).toISOString().replace(/[:.]/g, '-');
const freePort = () => new Promise((done) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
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
  assert.deepEqual(Object.keys(first.database), ['copies', 'lastCopyAt', 'databaseMb']);
  assert.deepEqual([first.database.copies, first.database.lastCopyAt], [0, null]); assert.ok(first.database.databaseMb > 8 && first.database.databaseMb < 30);
  assert.equal((await S.get('/api/admin/db-stats')).http, 401);
  await until('the copy', () => /database copied: [\d.]+ MB, written in \d+ ms, checked in \d+ ms, 1 copies/.test(S.log));
  const { database } = (await S.get('/api/stats')).data;
  assert.equal(database.copies, 1); assert.ok(Date.now() - Date.parse(database.lastCopyAt) < 60_000);
  const { data } = await S.get('/api/admin/db-stats', vault);
  assert.deepEqual(data.copies, { ...database, databaseMb: data.copies.databaseMb, lastCopyWhy: 'start', lastError: null, running: false }); assert.ok(data.sizeBytes > 8 * MB && data.tables.length > 30);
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
  assert.equal(code, 0); assert.ok(ms < 1500, `${ms} ms`);
  assert.equal(F.names().length, 0); assert.ok(F.names(true).includes(part));
  const next = await serve(F, { COPIES_SOON_SECONDS: '0' });
  await until('the copy', () => F.names().length === 1); assert.ok(!F.names(true).some((n) => n.includes('.part')));
  assert.equal(contents(F.file(F.names()[0])).counts.much, 600);
  await next.stop();
});

test('without room there is one clear line, the word for the owner, and the copies from before', async () => {
  const F = newFolder('full', 4), old = [F.old(days(2)), F.old(days(3))], S = await serve(F, { COPIES_SOON_SECONDS: '0', TEST_FREE_BYTES: '3.1e9' });
  await until('the line', () => /database NOT copied/.test(S.log));
  assert.equal(S.log.match(/NOT copied/g).length, 1); assert.match(S.log, /database NOT copied: no room, the copy needs \d+ MB, and 3072 MB have to stay free besides\. The copies before it stay\./);
  const { copies } = (await S.get('/api/admin/db-stats', vault)).data;
  assert.deepEqual([copies.copies, copies.lastError, copies.lastCopyAt], [2, 'no room', new Date(Date.parse(copies.lastCopyAt)).toISOString()]);
  assert.deepEqual(Object.keys((await S.get('/api/stats')).data.database), ['copies', 'lastCopyAt', 'databaseMb'], 'everybody can see that, so no word about it there');
  assert.deepEqual(F.names(), old.sort()); await S.stop();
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
  if (fs.existsSync(path.join(root, '.git'))) for (const n of [name, 'lock', 'last-error']) assert.equal(spawnSync('git', ['check-ignore', '-q', `data/copies/${n}`], { cwd: root }).status, 0);
});
