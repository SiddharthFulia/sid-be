import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startStack, errorOf, CHUNK } from './stack.mjs';
import { clip, project } from './local.mjs';
import { photo } from './clips.mjs';

let S; let dir; let png;
const GB = 1024 ** 3; const MB = 1024 ** 2;
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-clips-')); png = fs.readFileSync(photo(path.join(dir, 'p.png'), { w: 64, h: 64 }));
  S = await startStack({ EDITOR_MAX_FILE_MB: '3', EDITOR_MAX_WORKSPACE_MB: '5', EDITOR_MAX_TOTAL_MB: '40', EDITOR_MAX_PROJECTS: '3', EDITOR_RENDERS_PER_DAY: '3', EDITOR_UPLOADS_PER_DAY: '8', EDITOR_IP_UPLOAD_MB_PER_DAY: '9', EDITOR_UPLOADS_AT_ONCE: '3', EDITOR_IP_UPLOADS_AT_ONCE: '4', EDITOR_PROJECTS_PER_DAY: '5', EDITOR_IP_CALLS_PER_MINUTE: '120', EDITOR_MAX_OUTPUT_SEC: '20' });
});
after(async () => { await S?.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const start = (who, mb) => who.begin({ length: Math.round(mb * MB) });

test('what /limits says is what counts', async () => {
  const me = S.person(); const { data } = await me.call('GET', '/limits');
  assert.deepEqual([data.chunkBytes, data.maxFileBytes, data.maxWorkspaceBytes, data.usedBytes, data.maxProjects, data.maxOutputSec, data.rendersPerDay, data.rendersLeft, data.workerOnline], [CHUNK, 3 * MB, 5 * MB, 0, 3, 20, 3, 3, true]);
  assert.equal(data.roomBytes, 5 * MB); assert.equal(data.serverFreeGB, 500);
  assert.deepEqual(errorOf(await start(me, 3.1)), [413, 'TOO_LARGE']);
});

test('room per workspace, counted from the moment an upload begins', async () => {
  const me = S.person(); const a = await start(me, 3); assert.equal(a.http, 201); assert.equal((await me.call('GET', '/limits')).data.usedBytes, 3 * MB);
  const no = await start(me, 2.5); assert.deepEqual(errorOf(no), [413, 'WORKSPACE_FULL']); assert.match(no.message, /3 MB of 5 MB/);
  assert.equal((await me.call('GET', '/limits')).data.roomBytes, 2 * MB);
  await me.call('DELETE', `/media/${a.data.media.id}`); assert.equal((await start(me, 2.5)).http, 201);
});

test('uploads at once and per day, by workspace and by address', async () => {
  const ip = '203.0.113.9'; const me = S.person({ ip });
  for (let i = 0; i < 3; i += 1) assert.equal((await start(me, 0.1)).http, 201);
  assert.deepEqual(errorOf(await start(me, 0.1)), [429, 'TOO_MANY_UPLOADS']);
  // A new key from the same address gets one more, not three
  const again = S.person({ ip }); assert.equal((await start(again, 0.1)).http, 201); assert.deepEqual(errorOf(await start(again, 0.1)), [429, 'TOO_MANY_UPLOADS']);
  assert.equal((await start(S.person(), 0.1)).http, 201);

  const day = '203.0.113.10'; let n = 0; let last;
  for (; n < 20; n += 1) { const one = S.person({ ip: day }); last = await start(one, 0.1); if (last.http !== 201) break; await one.call('DELETE', `/media/${last.data.media.id}`); }
  assert.equal(n, 8); assert.deepEqual(errorOf(last), [429, 'RATE_DAY']); assert.ok(Number(last.headers.get('retry-after')) > 0);
  const heavy = '203.0.113.11'; const sizes = []; for (let i = 0; i < 5; i += 1) { const one = S.person({ ip: heavy }); const r = await start(one, 2.8); sizes.push(r.http); if (r.data) await one.call('DELETE', `/media/${r.data.media.id}`); }
  assert.deepEqual(sizes, [201, 201, 201, 429, 429]);
});

test('projects per workspace and per day', async () => {
  const ip = '203.0.113.12'; const me = S.person({ ip }); const ids = [];
  for (let i = 0; i < 3; i += 1) ids.push((await me.save(project([[]]))).id);
  const full = await me.call('POST', '/projects', { title: 'x' }); assert.equal(full.http, 409); assert.match(full.message, /3 projects/);
  assert.equal((await me.call('POST', `/projects/${ids[0]}/duplicate`)).http, 409);
  await me.call('DELETE', `/projects/${ids[0]}`); assert.equal((await me.call('POST', '/projects', {})).http, 201);
  const other = S.person({ ip }); assert.equal((await other.call('POST', '/projects', {})).http, 201); assert.deepEqual(errorOf(await other.call('POST', '/projects', {})), [429, 'RATE_DAY']);
});

test('exports per day, by workspace and by address, at once, and their length', async () => {
  const ip = '203.0.113.13'; const me = S.person({ ip }); const m = (await me.upload(png)).data; const go = (who, id, body = { height: 480, quality: 'small' }) => who.call('POST', `/projects/${id}/renders`, body);
  const p = await me.save(project([[clip(m.id, { out: 0.2 })]])); const long = await me.save(project([[clip(m.id, { out: 40 })]]));
  assert.deepEqual(errorOf(await go(me, long.id)), [413, 'TOO_LONG']); assert.deepEqual(errorOf(await go(me, long.id, { height: 480, quality: 'small', range: { from: 0, to: 19 } })), [202, undefined]);
  assert.deepEqual(errorOf(await go(me, long.id, { format: 'mp3', range: { from: 0, to: 5 } })), [409, 'NO_SOUND']); assert.deepEqual(errorOf(await go(me, (await me.save(project([[]]))).id)), [409, 'EMPTY']);
  assert.equal((await go(me, p.id)).http, 202); assert.deepEqual(errorOf(await go(me, p.id)), [429, 'TOO_MANY_RENDERS']);
  for (const r of (await me.call('GET', '/renders')).data) await me.finished(r.id);
  // The third by somebody else at the same address, and that was it for both
  const other = S.person({ ip }); const n = (await other.upload(png)).data; const q = await other.save(project([[clip(n.id, { out: 0.2 })]]));
  const third = await go(other, q.id); assert.equal(third.http, 202); await other.finished(third.data.id);
  assert.equal((await other.call('GET', '/limits')).data.rendersLeft, 0); assert.equal((await me.call('GET', '/limits')).data.rendersLeft, 0);
  assert.deepEqual(errorOf(await go(other, q.id)), [429, 'RENDERS_USED']); assert.deepEqual(errorOf(await go(me, p.id)), [429, 'RENDERS_USED']);
  assert.deepEqual(errorOf(await go(me, p.id, { height: 999 })), [400, 'VALIDATION']);
});

test('requests per minute and address', async () => {
  const ip = '203.0.113.14'; const got = await Promise.all(Array.from({ length: 130 }, () => S.person({ ip }).call('GET', '/projects')));
  assert.equal(got.filter((r) => r.http === 200).length, 120); assert.ok(got.filter((r) => r.http !== 200).every((r) => r.http === 429 && r.code === 'RATE_MINUTE'));
});

test('all files together, and a disk that fills up', async () => {
  const people = []; let last;
  for (let i = 0; i < 20; i += 1) { const me = S.person(); last = await start(me, 3); if (last.http !== 201) break; people.push([me, last.data.media.id]); }
  assert.deepEqual(errorOf(last), [507, 'DISK_FULL']); assert.ok(people.length >= 8 && people.length <= 13, `${people.length}`);
  for (const [me, id] of people.slice(1)) await me.call('DELETE', `/media/${id}`);

  const [me, id] = people[0]; const chunk = Buffer.alloc(CHUNK, 1);
  S.api.send({ freeBytes: 2 * GB }); await S.until('full', async () => (await start(S.person(), 0.1)).http === 507);
  assert.equal((await S.person().call('GET', '/limits')).data.roomBytes, 0);
  const r = await me.call('PUT', `/media/${id}/chunks/1`, chunk, { 'content-type': 'application/octet-stream' }); assert.deepEqual(errorOf(r), [507, 'DISK_FULL']);
  const q = S.person(); const p = await q.save(project([[]])); assert.deepEqual(errorOf(await q.call('PUT', `/projects/${p.id}/overlays/t`, png, { 'content-type': 'image/png' })), [507, 'DISK_FULL']);
  // Just above the line: an upload may not be started when others were promised the rest
  const promised = S.db.prepare("SELECT SUM(bytes - chunkBytes * (SELECT COUNT(*) FROM editor_chunks c WHERE c.mediaId = m.mediaId)) FROM editor_media m WHERE status = 'uploading'").pluck().get();
  S.api.send({ freeBytes: 3 * GB + promised + MB }); await S.until('some room', async () => (await start(S.person(), 0.5)).http === 201);
  assert.deepEqual(errorOf(await start(S.person(), 2.9)), [507, 'DISK_FULL']);
  S.api.send({ freeBytes: 500 * GB }); await S.until('room', async () => (await me.call('PUT', `/media/${id}/chunks/1`, chunk, { 'content-type': 'application/octet-stream' })).http === 200);
});
