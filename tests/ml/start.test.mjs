// A new version with more indexes: server.js makes them while the port is still closed, so nobody waits for an answer
// meanwhile, and only once. The servers here are children of this test, and it ends them through their own handle.
import { newFolder, start, until } from '../dbCopies/stand.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import net from 'node:net';

process.env.VAULT_JWT_SECRET = 'test-secret';
const { signVaultToken } = await import('../../services/auth/vault.js'), { OWNERS } = await import('../../services/ml/schema.js');
const NAMES = OWNERS.map((sql) => /(TABLE|INDEX) IF NOT EXISTS (\w+)/.exec(sql).slice(1)), MADE = /tables and indexes for the owner's page/;
const freePort = () => new Promise((done) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });

/** Starts server.js and knocks at its port all the time. atOpen: what look() said in the moment somebody was let in for the first time. */
async function serve(F, look) {
  const port = await freePort(), S = start(F, 'server.js', [], { PORT: String(port), NODE_ENV: 'production', COPIES: 'off', CRONS: 'off', ROOMS: 'off', VAULT_JWT_SECRET: 'test-secret', TEST_SERVER: '1' });
  process.once('exit', () => S.child.kill('SIGKILL'));
  let open = false, knocks = 0;
  const knock = setInterval(() => {
    knocks += 1;
    const s = net.connect(port, '127.0.0.1');
    s.once('connect', () => { if (!open) { open = true; S.atOpen = look(); } s.destroy(); }); s.on('error', () => {}); s.setTimeout(400, () => s.destroy());
  }, 10);
  try { await until('the port opens', () => { if (S.child.exitCode !== null) throw new Error(S.log); return open; }); } finally { clearInterval(knock); }
  assert.ok(knocks > 3, 'it was closed when the knocking began');
  S.runs = async () => (await fetch(`http://127.0.0.1:${port}/api/admin/ml/runs`, { headers: { authorization: `Bearer ${signVaultToken()}` } })).status;
  S.stop = async () => { S.child.send('shutdown'); assert.equal((await S.ended).code, 0, S.log); };
  return S;
}

test('what is missing is made before the port opens, and a second start makes nothing', async () => {
  const F = newFolder('indexes', 0), db = F.open(), all = NAMES.map(([, name]) => name).sort();
  const there = () => db.prepare("SELECT name FROM sqlite_master WHERE name IN (SELECT value FROM json_each(?)) ORDER BY name").pluck().all(JSON.stringify(all));
  const shape = () => [db.pragma('schema_version', { simple: true }), db.prepare('SELECT type, name, rootpage, sql FROM sqlite_master ORDER BY type, name').all()];
  const first = await serve(F, there);
  assert.deepEqual(first.atOpen, all, 'somebody was let in before everything was there');
  await first.stop();
  // The version before: the same tables with people's runs in them, and nothing for the owner's page.
  for (const [type, name] of NAMES) db.exec(`DROP ${type} ${name}`);
  const add = db.prepare("INSERT INTO ml_runs (id, owner, name, model, params, seed, lane, kind, rows, columns, status, queuedAt, bytes, createdAt, endsAt) VALUES (?, ?, ?, 'k-means', '{}', 1, 'server', 'set', 9, 2, 'done', ?, ?, ?, 9e15)");
  db.transaction(() => { for (let i = 0; i < 20_000; i++) add.run(crypto.randomBytes(16).toString('base64url'), `k:${i % 900}`, `Run ${i}`, i, i % 7000, i); })();
  assert.deepEqual(there(), []);

  const next = await serve(F, there);
  assert.deepEqual(next.atOpen, all, 'somebody was let in before everything was there');
  assert.match(next.log, MADE);
  await until('it says that it runs', () => /Server running/.test(next.log));
  assert.ok(next.log.search(MADE) < next.log.indexOf('Server running'), next.log);
  assert.equal(await next.runs(), 200);
  await next.stop();

  const before = shape(), again = await serve(F, there);
  assert.deepEqual(again.atOpen, all);
  assert.equal(await again.runs(), 200);
  await again.stop();
  assert.ok(!MADE.test(again.log), again.log);
  assert.deepEqual(shape(), before, 'the second start has changed the database');
  db.close();
});
