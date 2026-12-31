// Who may see and delete recordings. The list gives away the ids and addresses of
// everybody's videos, so it is for the vault, and so is deleting.

import '../ownFolder.mjs';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

process.env.VAULT_JWT_SECRET = 'a test session secret';
const { default: routes } = await import('../../routes/sentinel/index.js');
const { createSession, getSession, insertRecording, getRecording } = await import('../../services/sentinel/store.js');
const { signVaultToken } = await import('../../services/auth/vault.js');

let server, root;
const vault = { authorization: `Bearer ${signVaultToken()}` };
const WRONG = [{}, { authorization: 'Bearer nonsense' }, { authorization: 'Bearer ' }, { authorization: vault.authorization.slice(7) }];
const ask = async (method, url, headers = {}, body) => {
  const res = await fetch(`${root}/api/sentinel${url}`, { method, headers: { ...headers, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
  return { http: res.status, ...await res.json() };
};
const made = () => {
  const session = createSession({ mode: 'upload' });
  return { sid: session.id, id: insertRecording({ sessionId: session.id, rawUrl: 'https://files.test/a.mp4' }).id };
};

before(async () => {
  const app = express();
  app.use(express.json()); app.use('/api', routes);
  await new Promise((done) => { server = app.listen(0, '127.0.0.1', done); });
  root = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test('the list: everything with the vault, nothing without it, in the same shape', async () => {
  const recordings = [made(), made(), made()];
  const all = await ask('GET', '/recordings?limit=2&offset=1', vault);
  assert.deepEqual([all.http, all.items.length, all.total, all.limit, all.offset], [200, 2, 3, 2, 1]);
  for (const headers of WRONG) assert.deepEqual(await ask('GET', '/recordings?limit=2&offset=1', headers), { http: 200, items: [], total: 0, limit: 2, offset: 1 });
  // Whoever has the link to one recording still sees it.
  assert.deepEqual([(await ask('GET', `/recordings/${recordings[0].id}`)).http, (await ask('GET', `/recordings/${recordings[0].id}`)).id], [200, recordings[0].id]);
});

test('deleting a recording or a session needs the vault, and nothing is gone without it', async () => {
  const { id, sid } = made();
  for (const headers of WRONG) for (const url of [`/recordings/${id}`, `/sessions/${sid}`, '/recordings/not-there', '/sessions/not-there']) {
    const no = await ask('DELETE', url, headers);
    assert.deepEqual([no.http, no.code], [401, 'VAULT_REQUIRED'], url);
  }
  assert.ok(getRecording(id)); assert.ok(getSession(sid));

  assert.deepEqual(await ask('DELETE', `/recordings/${id}`, vault), { http: 200, ok: true });
  assert.equal(getRecording(id) ?? null, null);
  assert.deepEqual(await ask('DELETE', `/sessions/${sid}`, vault), { http: 200, ok: true });
  assert.equal(getSession(sid) ?? null, null);
  assert.equal((await ask('DELETE', `/recordings/${id}`, vault)).http, 404);
});

test('a visitor still opens, reads and stops a session of their own', async () => {
  const { sessionId } = await ask('POST', '/sessions', {}, { mode: 'upload' });
  const said = await ask('GET', `/sessions/${sessionId}`);
  assert.deepEqual([said.http, said.id, said.vault], [200, sessionId, false]);
  assert.deepEqual(await ask('POST', `/sessions/${sessionId}/stop`, {}, {}), { http: 200, ok: true });
  assert.equal((await ask('POST', `/sessions/${sessionId}/start`, {}, {})).http, 400);   // no video yet, as before
  assert.equal((await ask('POST', '/sessions', {}, { mode: 'live' })).http, 401);
});

test('the status names no session', async () => {
  made();
  assert.deepEqual(await ask('GET', '/status'), { http: 200, workerOnline: false });
});
