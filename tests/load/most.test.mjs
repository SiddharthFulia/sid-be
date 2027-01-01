// What nobody here decides the size of: answers from elsewhere, and the files in the tables the owner looks at.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { NODE_ENV: 'test', CRONS: 'off', ROOMS: 'off', VAULT_PASSWORD: 'a test password', VAULT_JWT_SECRET: 'a test session secret' });
const { atMost } = await import('../../helpers/atMost.js');
const MB = 1024 * 1024;

test('an answer without an end is given up, and the other side told', async () => {
  let sent = 0, stopped = false;
  const endless = new Response(new ReadableStream({ pull(c) { sent += 1; if (sent > 100) return c.close(); return c.enqueue(new Uint8Array(MB / 4)); }, cancel() { stopped = true; } }));
  await assert.rejects(atMost(endless, 2 * MB), /more than 2 MB/);
  assert.ok(stopped && sent < 12, `${sent} pieces`);
  assert.equal(Buffer.from(await atMost(new Response('ä whole answer'), 15)).toString(), 'ä whole answer');
  await assert.rejects(atMost(new Response('ä whole answer'), 14));
  assert.equal((await atMost(new Response(null), 10)).length, 0);
});

test('a page of large files is read one file at a time', async () => {
  const { runSelect } = await import('../../services/admin/dbExplorer.js');
  const { owning } = await import('../../services/database/threads.js');
  const files = (many, bytes) => runSelect(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${many}) SELECT i, zeroblob(${bytes}) AS file FROM n`);
  const { rows } = await files(60, 20_000_000);         // 1.2 GB together, and the thread may have 512 MB
  assert.equal(rows.length, 60);
  assert.ok(rows.every((r, i) => r.i === i + 1 && r.file.kind === 'blob' && r.file.bytes === 20_000_000));
  assert.equal((await files(300, 10)).rows.length, 200, 'never more than 200');
  owning.end();
});
