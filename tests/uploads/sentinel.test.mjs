// The live video page sends a video in parts: 2 GB at most, counted on the disk,
// and nothing after the end. Small numbers here: 3 MB.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GB, MB, film, form, startStand } from './stand.mjs';

let S;
before(async () => { S = await startStand({ SENTINEL_MAX_SESSION_MB: '3', worker: false }); });
after(async () => { await S?.close(); });
const NO = 'The server has no room for new videos right now. Your file was not saved.';
const start = async () => (await S.post('/sentinel/sessions', { mode: 'upload' })).sessionId;
const chunk = (sid, bytes, i, total, options = {}) => S.begin(`/sentinel/sessions/${sid}/upload-chunk`, form([['chunk', 'blob', bytes]]), { ...options, headers: { 'x-chunk-index': i, 'x-total-chunks': total, 'x-filename': 'walk.mov' } });
const put = (...given) => chunk(...given).end();
const files = (sid) => Object.keys(S.disk()).filter((name) => name.includes(sid)).map((name) => path.basename(name)).sort();

test('a video arrives as before, in any order, and is joined byte for byte', async () => {
  const sid = await start(); const parts = [film(1), film(1), film(0.5)];
  assert.deepEqual([(await put(sid, parts[2], 2, 3)).received, (await put(sid, film(1), 0, 3)).received, (await put(sid, parts[0], 0, 3)).received], [2, 0, 0]);
  assert.deepEqual(files(sid), ['0.part', '2.part']);
  const last = await put(sid, parts[1], 1, 3); assert.equal(last.assembled, true); assert.match(last.videoUrl, new RegExp(`/api/sentinel/sessions/${sid}/video$`));
  assert.deepEqual(files(sid), ['source.mov']);
  assert.ok(Buffer.concat(parts).equals(fs.readFileSync(path.join(S.cwd, 'uploads', 'sentinel', sid, 'source.mov'))));

  // Finished: no further parts, and the video stays as it is
  const more = await put(sid, film(0.1), 0, 1); assert.deepEqual([more.http, more.message], [409, 'This upload has ended and takes no more parts. Start again with your video.']);
  assert.deepEqual(files(sid), ['source.mov']); assert.equal((await S.get(`/sentinel/sessions/${sid}`)).status, 'uploading');
});

test('no more than the limit per video, whatever the headers say', async () => {
  for (const announce of [true, false]) {
    const sid = await start();
    for (let i = 0; i < 3; i += 1) assert.equal((await put(sid, film(0.9), i, 9, { announce })).received, i);
    const r = await put(sid, film(0.9), 3, 9, { announce }); assert.deepEqual([r.http, r.code, r.message], [413, 'TOO_LARGE', 'That video is too large. One video can be up to 3 MB.']);
    assert.deepEqual(files(sid), []); assert.equal((await put(sid, film(0.1), 4, 9)).http, 409);
  }
  // Exactly the limit is fine, and a part that is sent again counts once
  const sid = await start(); for (const i of [0, 0, 1]) assert.equal((await put(sid, film(1), i, 3)).http, 200);
  assert.equal((await put(sid, film(1), 2, 3)).assembled, true);
  // Several at once: never more than the limit stays
  const many = await start(); const said = await Promise.all(Array.from({ length: 8 }, (_, i) => put(many, film(0.9), i, 20)));
  assert.ok(said.some((r) => r.http === 413)); assert.ok(said.filter((r) => r.http === 200).length <= 3); assert.deepEqual(files(many), []);
});

test('without room the upload ends, its parts go, and the visitor reads why', async () => {
  const sid = await start(); await put(sid, film(1), 0, 3); const other = await start(); await put(other, film(1), 0, 2);
  await S.free(2 * GB); const r = await put(sid, film(1), 1, 3); assert.deepEqual([r.http, r.code, r.message], [507, 'DISK_FULL', NO]);
  assert.deepEqual(files(sid), []); assert.deepEqual(files(other), ['0.part']);
  assert.deepEqual([(await S.post('/sentinel/sessions', { mode: 'upload' })).message, (await S.get(`/sentinel/sessions/${sid}`)).status], [NO, 'error']);
  await S.free(500 * GB); assert.equal((await put(other, film(1), 1, 2)).assembled, true);
});

test('a part that breaks off is not taken for a whole one', async () => {
  const sid = await start(); await put(sid, film(1), 0, 2);
  const cut = chunk(sid, film(1), 1, 2); await cut.part(0, MB / 2); await S.until('half a part', () => files(sid).length === 2);
  // A repeat of the first one meanwhile must not finish the video
  assert.equal((await put(sid, film(1), 0, 2)).received, 0);
  cut.req.destroy(); await S.until('it is gone', () => files(sid).join() === '0.part');
  assert.equal((await put(sid, film(1), 1, 2)).assembled, true);
});

test('while a video is joined others are answered, and a part that comes late changes nothing', async () => {
  const sid = await start(), parts = Array.from({ length: 30 }, () => film(0.09));
  for (let i = 0; i < 29; i += 1) await put(sid, parts[i], i, 30);
  const [last, late, other] = await Promise.all([put(sid, parts[29], 29, 30), put(sid, film(0.01), 3, 30), S.get('/health')]);
  // Either of the two can be the first that finds all 30 there: one joins, the other is told that it's over.
  const said = [last, late]; assert.equal(said.filter((r) => r.assembled).length, 1, JSON.stringify(said)); assert.equal(other.http, 200);
  assert.deepEqual(files(sid), ['source.mov']);
  const made = fs.readFileSync(path.join(S.cwd, 'uploads', 'sentinel', sid, 'source.mov'));
  assert.ok(made.subarray(-parts[29].length).equals(parts[29]));
});
