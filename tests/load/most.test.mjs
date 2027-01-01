// What nobody here decides the size of: the files in the tables the owner looks at.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { NODE_ENV: 'test', CRONS: 'off', ROOMS: 'off', VAULT_PASSWORD: 'a test password', VAULT_JWT_SECRET: 'a test session secret' });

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
