// Who may see, stop and delete what. The list gives away the ids and addresses of
// videos: the vault sees everybody's, a browser only its own, and so with deleting.

import '../ownFolder.mjs';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

process.env.VAULT_JWT_SECRET = 'a test session secret';
const { default: routes } = await import('../../routes/sentinel/index.js');
const { createSession, getSession, insertRecording, getRecording } = await import('../../services/sentinel/store.js');
const { signVaultToken } = await import('../../services/auth/vault.js');
const { db } = await import('../../services/aiVideo/db.js');

let server, root, people = 0;
const vault = { authorization: `Bearer ${signVaultToken()}` };
/** A browser of its own: 48 signs, as the page makes them. */
const browser = () => ({ 'x-client-key': String(people += 1).padStart(48, 'a') });
const NO_LOGIN = [{}, { 'x-client-key': 'short' }, { 'x-client-key': `${'a'.repeat(47)};` }];
const BAD_LOGIN = [{ authorization: 'Bearer nonsense' }, { authorization: 'Bearer ' }, { authorization: vault.authorization.slice(7) }];
// Each request comes from an address of its own, so that no limit of services/limits/lanes.js is in the way.
let asked = 0;
const ask = async (method, url, headers = {}, body) => {
  asked += 1;
  const res = await fetch(`${root}/api/sentinel${url}`, { method, headers: { 'x-real-ip': `198.18.${asked >> 8}.${asked & 255}`, ...headers, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
  return { http: res.status, ...await res.json() };
};
const open = async (who, mode = 'upload') => (await ask('POST', '/sessions', who, { mode })).sessionId;
const record = (sessionId) => insertRecording({ sessionId, rawUrl: 'https://files.test/a.mp4' }).id;
/** A session with its recording: of a browser, or an old one that nobody is written down for. */
const made = async (who) => { const sid = who ? await open(who) : createSession({ mode: 'upload' }).id; return { sid, id: record(sid) }; };
const ids = (list) => list.items.map((r) => r.id).sort();
const NOTHING = { http: 200, items: [], total: 0, limit: 2, offset: 1, scope: 'mine' };

before(async () => {
  const app = express();
  app.use(express.json()); app.use('/api', routes);
  await new Promise((done) => { server = app.listen(0, '127.0.0.1', done); });
  root = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test('the list: everything to the vault, its own to a browser, nothing without a key, in the same shape', async () => {
  const [ann, bob, eve] = [browser(), browser(), browser()];
  const a = [await made(ann), await made(ann), await made(ann)]; const b = await made(bob); const old = await made();
  const all = await ask('GET', '/recordings?limit=100', vault);
  assert.deepEqual([all.http, all.scope, all.total], [200, 'all', 5]); assert.deepEqual(ids(all), [...a, b, old].map((r) => r.id).sort());

  const anns = await ask('GET', '/recordings', ann);
  assert.deepEqual([anns.http, anns.scope, anns.total, anns.limit, anns.offset], [200, 'mine', 3, 20, 0]); assert.deepEqual(ids(anns), a.map((r) => r.id).sort());
  assert.deepEqual([anns.items[0].mode, anns.items[0].preset, anns.items[0].vault], ['upload', 'auto', 0]);
  assert.deepEqual(Object.keys(anns.items[0]).sort(), Object.keys(all.items[0]).sort());
  const page = await ask('GET', '/recordings?limit=2&offset=2', ann); assert.deepEqual([page.items.length, page.total, page.limit, page.offset], [1, 3, 2, 2]);
  assert.deepEqual(ids(await ask('GET', '/recordings', bob)), [b.id]);
  for (const headers of [eve, ...NO_LOGIN, ...BAD_LOGIN]) assert.deepEqual(await ask('GET', '/recordings?limit=2&offset=1', headers), NOTHING);
});

test('whoever has the link to one recording or session still sees it, and is told if it is theirs', async () => {
  const [ann, bob] = [browser(), browser()]; const { id, sid } = await made(ann); const old = await made();
  for (const [who, mine] of [[ann, true], [bob, false], [{}, false], [{ 'x-client-key': 'short' }, false]]) {
    const rec = await ask('GET', `/recordings/${id}`, who); assert.deepEqual([rec.http, rec.id, rec.raw_url, rec.mine], [200, id, 'https://files.test/a.mp4', mine]);
    assert.equal((await ask('GET', `/sessions/${sid}`, who)).id, sid);
  }
  assert.equal((await ask('GET', `/recordings/${old.id}`, ann)).mine, false);
  assert.match(sid, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/); assert.match(id, /^[\da-f]{8}-[\da-f]{4}-4/);   // 122 random bits
});

test('deleting: by the browser that made it and by the vault, and nothing is gone otherwise', async () => {
  const [ann, bob] = [browser(), browser()]; const a = await made(ann); const old = await made();
  for (const { id, sid } of [a, old]) for (const url of [`/recordings/${id}`, `/sessions/${sid}`]) {
    for (const who of [bob, ...NO_LOGIN]) { const no = await ask('DELETE', url, who); assert.deepEqual([no.http, no.code, no.status], [403, 'NOT_YOURS', false], url); assert.match(no.message, /another browser/); }
    // An expired login: the page asks for the password again.
    for (const who of BAD_LOGIN) { const no = await ask('DELETE', url, who); assert.deepEqual([no.http, no.code], [401, 'VAULT_REQUIRED'], url); }
  }
  assert.equal((await ask('DELETE', `/recordings/${old.id}`, ann)).http, 403);
  for (const { id, sid } of [a, old]) { assert.ok(getRecording(id)); assert.ok(getSession(sid)); }

  assert.deepEqual(await ask('DELETE', `/recordings/${a.id}`, ann), { http: 200, ok: true }); assert.equal(getRecording(a.id), null);
  assert.equal((await ask('DELETE', `/recordings/${a.id}`, ann)).http, 404);
  const second = record(a.sid);
  assert.deepEqual(await ask('DELETE', `/sessions/${a.sid}`, ann), { http: 200, ok: true }); assert.deepEqual([getSession(a.sid), getRecording(second)], [null, null]);
  assert.equal(db.prepare('SELECT COUNT(*) FROM made_by WHERE id = ?').pluck().get(a.sid), 0);
  assert.deepEqual(await ask('DELETE', `/recordings/${old.id}`, vault), { http: 200, ok: true }); assert.deepEqual(await ask('DELETE', `/sessions/${old.sid}`, vault), { http: 200, ok: true });
  for (const who of [vault, ann, {}]) assert.equal((await ask('DELETE', '/sessions/not-there', who)).http, 404);
});

test('a recording whose session is gone belongs to the vault alone', async () => {
  const ann = browser(); const id = record('a-session-that-is-gone');
  assert.equal((await ask('GET', `/recordings/${id}`, ann)).mine, false); assert.equal((await ask('DELETE', `/recordings/${id}`, ann)).code, 'NOT_YOURS');
  assert.equal((await ask('DELETE', `/recordings/${id}`, vault)).http, 200);
});

test('nobody feeds, starts or stops the session of somebody else', async () => {
  const [ann, bob] = [browser(), browser()]; const sid = await open(ann);
  const said = await ask('GET', `/sessions/${sid}`); assert.deepEqual([said.http, said.vault, said.status], [200, false, 'created']);
  for (const what of ['stop', 'start', 'upload-chunk']) for (const who of [bob, {}]) {
    const no = await ask('POST', `/sessions/${sid}/${what}`, who, {}); assert.deepEqual([no.http, no.code], [403, 'NOT_YOURS'], what);
  }
  assert.equal(getSession(sid).status, 'created');
  for (const who of [ann, vault]) {
    assert.deepEqual(await ask('POST', `/sessions/${sid}/stop`, who, {}), { http: 200, ok: true });
    assert.deepEqual([(await ask('POST', `/sessions/${sid}/start`, who, {})).message, (await ask('POST', `/sessions/${sid}/upload-chunk`, who, {})).http], ['Source video not uploaded yet', 400]);
  }
});

test('a session made without a key works by its id as before, is in nobody\'s list, and only the vault deletes it', async () => {
  const ann = browser();
  for (const who of [...NO_LOGIN, ...BAD_LOGIN]) {
    const sid = await open(who); const id = record(sid);
    for (const other of [who, ann]) assert.deepEqual([(await ask('POST', `/sessions/${sid}/stop`, other, {})).http, (await ask('POST', `/sessions/${sid}/start`, other, {})).message], [200, 'Source video not uploaded yet']);
    assert.deepEqual([(await ask('GET', '/recordings', who)).total, (await ask('GET', '/recordings', ann)).total, (await ask('GET', `/recordings/${id}`, ann)).mine], [0, 0, false]);
    assert.equal((await ask('DELETE', `/sessions/${sid}`, ann)).code, 'NOT_YOURS'); assert.equal((await ask('DELETE', `/sessions/${sid}`, vault)).ok, true);
    assert.equal((await ask('POST', '/sessions', who, { mode: 'live' })).code, 'VAULT_REQUIRED');
  }
});

test('a session of the vault that nobody is written down for is the vault\'s alone', async () => {
  const sid = await open(vault, 'live');   // without a key too
  for (const who of [{}, browser()]) assert.equal((await ask('POST', `/sessions/${sid}/stop`, who, {})).code, 'NOT_YOURS');
  assert.equal((await ask('POST', `/sessions/${sid}/stop`, vault, {})).ok, true);
});

test('what was made with the vault open: that browser can stop it later on, but not list or delete it', async () => {
  const ann = browser(); const sid = await open({ ...ann, ...vault }, 'live'); const id = record(sid);
  assert.equal((await ask('POST', `/sessions/${sid}/stop`, ann, {})).http, 200); assert.equal((await ask('POST', `/sessions/${sid}/start`, ann, {})).code, 'VAULT_REQUIRED');
  assert.deepEqual([(await ask('GET', '/recordings', ann)).total, (await ask('GET', `/recordings/${id}`, ann)).mine], [0, false]);
  for (const url of [`/recordings/${id}`, `/sessions/${sid}`]) assert.equal((await ask('DELETE', url, ann)).code, 'NOT_YOURS');
  assert.ok(ids(await ask('GET', '/recordings?limit=100', { ...ann, ...vault })).includes(id));
});

test('no key is kept, only its hash, another one than for the YouTube downloads', async () => {
  const { ownerHash } = await import('../../services/auth/clientKey.js'); const { createHash } = await import('node:crypto');
  const who = browser(); const key = who['x-client-key']; const sid = await open(who);
  const row = db.prepare('SELECT * FROM made_by WHERE id = ?').get(sid);
  assert.deepEqual([row.lane, row.keyHash], ['sentinel', createHash('sha256').update(`sentinel:${key}`).digest('hex')]);
  assert.equal(ownerHash('ytdl', key), createHash('sha256').update(`ytdl:${key}`).digest('hex'));   // as it stands in yt_jobs
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM made_by').all()).includes(key));
  assert.ok(!JSON.stringify(await ask('GET', `/sessions/${sid}`)).includes(row.keyHash));
});

test('the status names no session', async () => {
  await made(browser());
  assert.deepEqual(await ask('GET', '/status'), { http: 200, workerOnline: false });
});
