// Videos that the server fetches itself for a visitor: saving a render from its
// address, joining films from a link, and YouTube downloads.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { FLOOR, GB, MB, film, startStand } from './stand.mjs';

let S; let files; let going = null;
const whole = film(4); const part = film(8);
before(async () => {
  // /whole.mp4 says how large it is. /stream doesn't, and its second half waits for the test.
  files = http.createServer((req, res) => {
    if (req.url === '/whole.mp4') return res.writeHead(200, { 'content-type': 'video/mp4', 'content-length': whole.length }).end(whole);
    res.writeHead(200, { 'content-type': 'video/mp4' }); res.write(part); going = () => res.end(part);
  });
  await new Promise((done) => { files.listen(0, '127.0.0.1', done); });
  S = await startStand({ preload: [pathToFileURL(path.join(import.meta.dirname, 'fake-files.mjs')).href], FILES_PORT: String(files.address().port), worker: false });
});
after(async () => { await S?.close(); files.closeAllConnections(); files.close(); });
const NO = 'The server has no room for new videos right now. Your file was not saved.';
const save = (name) => S.post('/realism/save-from-url', { url: `http://files.test/${name}`, title: 'Walk' });
const sum = () => Object.values(S.disk()).reduce((a, b) => a + b, 0);
/** Lets the first half of /stream arrive, takes the room away, then sends the rest. */
async function runLow(job) {
  await S.free(500 * GB); const before = sum(); going = null; const answer = job();
  await S.until('the first half', () => going && sum() - before >= 7 * MB); await S.free(2 * GB); going(); return answer;
}

test('a render is saved from its address when it fits', async () => {
  await S.free(FLOOR + whole.length); const r = await save('whole.mp4'); assert.equal(r.http, 200); assert.equal(S.disk()[`data/realism-library/${r.data.id}.mp4`], whole.length);
  await S.free(FLOOR + whole.length - 1); const before = S.disk(); const no = await save('whole.mp4');
  assert.deepEqual([no.http, no.code, no.message], [507, 'DISK_FULL', NO]); assert.deepEqual(S.disk(), before);
});

test('one that does not say how large it is stops when the disk runs low', async () => {
  const before = S.disk(); const r = await runLow(() => save('stream.mp4')); assert.deepEqual([r.http, r.message], [507, NO]); assert.deepEqual(S.disk(), before);
});

const ended = (url, id) => S.until('the job', async () => { const { data } = await S.get(`${url}/${id}`); return ['completed', 'failed'].includes(data?.status) && data; });

test('a film from a link that finds no room fails with a sentence', async () => {
  const before = S.disk();
  const job = await runLow(async () => ended('/combine/status', (await S.post('/combine', { sources: [{ url: 'http://files.test/stream.mp4' }, { url: 'http://files.test/whole.mp4' }] })).data.jobId));
  assert.deepEqual([job.status, job.error], ['failed', 'The server has no room for new videos right now. Your film was not joined.']); assert.deepEqual(S.disk(), before);
});

test('a YouTube download is saved, and one that finds no room fails with a sentence', async () => {
  const key = { 'x-client-key': 'k'.repeat(30) }; const row = (id) => S.db.prepare('SELECT status, error, fileSize FROM yt_jobs WHERE id = ?').get(id);
  const go = async () => { const { data } = await S.post('/yt-dl', { url: 'https://youtu.be/abc', format: 'mp4', quality: '720', worker: 'cobalt' }, key); return data.jobId; };
  const over = (id) => S.until('the download', () => ['completed', 'failed'].includes(row(id).status) && row(id));
  const before = S.disk();
  assert.deepEqual(await runLow(async () => over(await go())), { status: 'failed', error: 'The server has no room for new downloads right now. Your file was not saved.', fileSize: null });
  assert.deepEqual(S.disk(), before);
  await S.free(500 * GB); going = null; const id = await go(); await S.until('it runs', () => going); going();
  assert.deepEqual(await over(id), { status: 'completed', error: null, fileSize: 16 * MB }); assert.equal(sum() - Object.values(before).reduce((a, b) => a + b, 0), 16 * MB);
});
