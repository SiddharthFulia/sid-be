// Uploads against the real server: what doesn't fit is refused before it is
// written, the answer arrives, and nothing stays on the disk.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { FLOOR, GB, MB, WORKER, film, form, sleep, startStand } from './stand.mjs';
import { run, video } from '../editor/clips.mjs';

let S; let dir;
before(async () => { S = await startStand(); dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uploads-clips-')); });
after(async () => { await S?.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const NO = 'The server has no room for new videos right now. Your file was not saved.';
// The working files go right after the answer.
const tidy = () => S.until('no working files', () => !fs.readdirSync(path.join(S.cwd, 'tmp')).length);
const said = (r) => [r.http, r.code, r.message];

// Every upload that is open to visitors: [address, field, words of the refusal]
const DOORS = [
  ['/edit/upload', 'video', NO],
  ['/edit/process', 'clips', 'The server has no room for new videos right now. Your video was not made.'],
  ['/combine/upload', 'file', NO],
  ['/room/analyze', 'video', NO],
];

test('below the floor every upload is refused with a sentence, and nothing is written', async () => {
  await S.free(2 * GB); const before = S.disk();
  for (const [url, field, words] of DOORS) for (const announce of [true, false]) assert.deepEqual(said(await S.send(url, form([[field, 'a.mp4', film(9)]]), { announce })), [507, 'DISK_FULL', words], `${url} ${announce}`);
  for (const [url, body, words] of [
    ['/sentinel/sessions', { mode: 'upload' }, NO],
    ['/yt-dl', { url: 'https://youtu.be/abc', format: 'mp3', quality: '192', worker: 'cobalt' }, 'The server has no room for new downloads right now. Try again later.'],
    ['/mesh/generate', { prompt: 'a chair' }, 'The server has no room for new 3D models right now. Try again later.'],
    ['/realism/save-from-url', { url: 'http://files.test/a.mp4' }, NO],
  ]) { const r = await S.post(url, body); assert.deepEqual([r.http, r.message], [507, words], url); }
  assert.deepEqual(S.disk(), before);
  assert.equal(S.db.prepare('SELECT COUNT(*) FROM yt_jobs').pluck().get() + S.db.prepare('SELECT COUNT(*) FROM mesh_jobs').pluck().get(), 0);
});

test('an upload that would go below the floor is refused, one that just fits is taken', async () => {
  const small = form([['video', 'a.mp4', film(2)]], { title: 'Two' });
  await S.free(FLOOR + small.length - 1); assert.deepEqual(said(await S.send('/edit/upload', small)), [507, 'DISK_FULL', NO]);
  await S.free(FLOOR + small.length); const r = await S.send('/edit/upload', small); assert.equal(r.http, 200);
  assert.deepEqual([r.data.title, r.data.bytes, S.disk()[`data/edit-library/${r.data.id}.mp4`]], ['Two', 2 * MB, 2 * MB]);
  // The clips and the video made of them: twice the room
  assert.equal((await S.send('/edit/process', form([['clips', 'a.mp4', film(2)]]))).http, 507);
});

test('the answer arrives even on a connection that closes after it', async () => {
  await S.free(2 * GB); const body = form([['video', 'a.mp4', film(30)]]);
  for (const version of ['1.0', '1.1']) {
    const text = await new Promise((done, fail) => {
      let got = ''; const socket = net.connect(S.port, '127.0.0.1').on('error', fail).on('data', (d) => { got += d; }).on('end', () => done(got));
      socket.write(`POST /api/edit/upload HTTP/${version}\r\nhost: x\r\norigin: http://a.test\r\nconnection: close\r\ncontent-type: multipart/form-data; boundary=form-of-a-test\r\ncontent-length: ${body.length}\r\n\r\n`); socket.write(body);
    });
    assert.match(text, /^HTTP\/1\.1 507 /); assert.match(text, /access-control-allow-origin: http:\/\/a\.test/i); assert.ok(text.includes(NO));
  }
});

test('an upload that does not say how large it is stops when the disk runs low', async () => {
  await S.free(500 * GB); const before = S.disk(); const body = form([['file', 'a.mp4', film(30)]]);
  const up = S.begin('/combine/upload', body, { announce: false });
  await up.part(0, 10 * MB); await S.until('the first part', () => Object.values(S.disk()).reduce((a, b) => a + b, 0) - Object.values(before).reduce((a, b) => a + b, 0) >= 9 * MB);
  await S.free(2 * GB); assert.deepEqual(said(await up.end(10 * MB)), [507, 'DISK_FULL', NO]);
  assert.deepEqual(S.disk(), before);
});

test('of two uploads that only fit one after the other, the second is refused', async () => {
  const body = form([['file', 'a.mp4', film(20)]]); await S.free(FLOOR + 30 * MB); const before = S.disk();
  const first = S.begin('/combine/upload', body); await first.part(0, 5 * MB); await S.lands(first, before);
  assert.deepEqual(said(await S.send('/combine/upload', body)), [507, 'DISK_FULL', NO]);
  assert.deepEqual(said(await S.send('/edit/upload', form([['video', 'a.mp4', film(20)]]))), [507, 'DISK_FULL', NO]);
  // The editor counts it too
  const me = S.person(); assert.equal((await me.begin({ length: 20 * MB })).http, 507); assert.ok((await me.call('GET', '/limits')).data.roomBytes < 16 * MB);
  assert.equal((await first.end(5 * MB)).http, 200);
  const again = await S.send('/combine/upload', body); assert.equal(again.http, 200); assert.equal(again.data.size, 20 * MB);
});

test('a visitor who leaves in the middle leaves no file and no promise behind', async () => {
  const body = form([['file', 'a.mp4', film(20)]]); await S.free(FLOOR + 25 * MB); const before = S.disk();
  const first = S.begin('/combine/upload', body); await first.part(0, 8 * MB); await S.lands(first, before);
  first.req.destroy(); await S.until('it is gone', () => Object.keys(S.disk()).length === Object.keys(before).length);
  await S.until('the room is back', async () => (await S.send('/combine/upload', body)).http === 200);
});

test('a file over the limit is told so, before it is written', async () => {
  await S.free(500 * GB); const before = S.disk();
  // Only the announcement is that large: the refusal comes with the end of the body.
  const up = S.begin('/combine/upload', form([['file', 'a.mp4', film(1)]]), { headers: { 'content-length': 600 * MB } });
  await up.part(0, MB); await sleep(300); assert.deepEqual(S.disk(), before); up.req.destroy();
  const r = await S.send('/room/analyze', form([['video', 'a.mp4', film(121.5)]])); assert.deepEqual(said(r), [413, 'TOO_LARGE', 'That file is too large. The limit is 120 MB.']); assert.deepEqual(S.disk(), before);
});

test('a file of a kind that is not taken is told so, also on a line that closes after it, and nothing is written', async () => {
  await S.free(500 * GB); const before = S.disk(), text = (field, name = 'a.txt') => form([[field, name, film(12), 'text/plain']]);
  for (const [url, field, words] of [['/combine/upload', 'file', /not a video/], ['/edit/upload', 'video', /MP4, WebM/], ['/room/analyze', 'video', /not a video/], ['/vision/extract-subject', 'image', /Only JPEG/], ['/tattoo/analyze', 'image', /Only JPEG/]]) for (const headers of [{}, { connection: 'close' }]) {
    const r = await S.send(url, text(field), { headers }); assert.equal(r.http, 415, `${url} ${JSON.stringify(r)}`); assert.match(r.message, words, url);
  }
  assert.deepEqual(S.disk(), before);
});

test('files of the worker get in until 1 GB is left; below that the job says why', async () => {
  const add = (id, worker) => S.db.prepare("INSERT INTO yt_jobs (id, url, format, quality, status, worker, createdAt) VALUES (?, 'https://youtu.be/x', 'mp4', '720', 'processing', ?, ?)").run(id, worker, new Date().toISOString());
  const mesh = (id) => S.db.prepare("INSERT INTO mesh_jobs (jobId, status, prompt, model, createdAt) VALUES (?, 'processing', 'a chair', 'shap-e', ?)").run(id, new Date().toISOString());
  add(901, 'cobalt'); add(902, 'home'); for (const id of ['mesh-1', 'mesh-2']) mesh(id);
  const yt = (id, headers = WORKER) => S.send(`/gpu-worker/yt-complete/${id}`, form([['file', 'song.mp4', film(3)]], { title: 'Song' }), { headers });
  const model = (id) => S.send('/gpu-worker/mesh-complete-binary', form([['glb', 'm.glb', film(3), 'model/gltf-binary']], { jobId: id }), { headers: WORKER });

  await S.free(1.5 * GB); assert.equal((await yt(901, {})).http, 401);
  assert.equal((await S.send('/combine/upload', form([['file', 'a.mp4', film(1)]]))).http, 507);
  assert.equal((await yt(901)).http, 200); assert.equal((await model('mesh-1')).http, 200);
  assert.deepEqual(S.db.prepare('SELECT status, fileSize FROM yt_jobs WHERE id = 901').get(), { status: 'completed', fileSize: 3 * MB });
  assert.deepEqual(S.db.prepare("SELECT status, length(glbBlob) AS n FROM mesh_jobs WHERE jobId = 'mesh-1'").get(), { status: 'completed', n: 3 * MB });

  await S.free(GB + 2 * MB); const before = S.disk();
  const words = 'The server has no room for new downloads right now. Your file was not saved.';
  assert.deepEqual(said(await yt(902)), [507, 'DISK_FULL', words]); assert.deepEqual(S.db.prepare('SELECT status, error FROM yt_jobs WHERE id = 902').get(), { status: 'failed', error: words });
  assert.equal((await model('mesh-2')).http, 507); assert.match(S.db.prepare("SELECT error FROM mesh_jobs WHERE jobId = 'mesh-2'").pluck().get(), /no room for new 3D models/);
  // Sent twice: the finished one stays as it is, and nobody has to send it a third time
  const twice = await yt(901); assert.deepEqual([twice.http, twice.data.taken], [200, false]); assert.equal(S.db.prepare('SELECT status FROM yt_jobs WHERE id = 901').pluck().get(), 'completed'); assert.deepEqual(S.disk(), before);
  await S.free(500 * GB); assert.equal((await yt(902)).http, 200);
});

test('films are joined and cut as before, and not at all without room', async () => {
  const clip = fs.readFileSync(video(path.join(dir, 'a.mp4'), { w: 320, h: 180, seconds: 1 })); await S.free(500 * GB);
  const ids = []; for (let i = 0; i < 2; i += 1) ids.push((await S.send('/combine/upload', form([['file', `${i}.mp4`, clip]]))).data.uploadId);
  const sources = ids.map((uploadId) => ({ uploadId }));
  const done = async (id) => S.until('the film', async () => { const { data } = await S.get(`/combine/status/${id}`); return ['completed', 'failed'].includes(data.status) && data; });
  const film1 = await done((await S.post('/combine', { sources })).data.jobId); assert.equal(film1.status, 'completed'); assert.ok(film1.fileSize > clip.length);
  await S.free(FLOOR + clip.length); const before = S.disk();
  assert.deepEqual(said(await S.post('/combine', { sources })), [507, 'DISK_FULL', 'The server has no room for new videos right now. Your film was not joined.']); assert.deepEqual(S.disk(), before);

  await S.free(500 * GB); const cut = await S.send('/edit/process', form([['clips', 'a.mp4', clip], ['clips', 'b.mp4', clip]], { segments: JSON.stringify([{ trimStart: 0, trimEnd: 0.5, duration: 1 }, { trimStart: 0, trimEnd: 1, duration: 1 }]) }));
  assert.equal(cut.http, 200); assert.equal(cut.data.durationSec, 1.5); await tidy();
});

test('a video that is being made is stopped when the disk runs low', async () => {
  const long = path.join(dir, 'long.mp4'); run(['-f', 'lavfi', '-i', 'testsrc2=s=1920x1080:r=30:d=30', '-f', 'lavfi', '-i', 'sine=440:d=30', '-c:v', 'libx264', '-preset', 'ultrafast', '-shortest', long]);
  await S.free(500 * GB); const before = S.disk(); const from = S.api.log.length;
  const answer = S.send('/edit/process', form([['clips', 'a.mp4', fs.readFileSync(long)]], { segments: JSON.stringify([{ trimStart: 0, trimEnd: 30, duration: 30 }]), quality: 'max' }));
  await S.until('ffmpeg', () => S.api.log.slice(from).includes('[edit/process]')); await S.free(2 * GB);
  assert.deepEqual(said(await answer), [507, 'DISK_FULL', 'The server has no room for new videos right now. Your video was not made.']);
  await tidy(); assert.deepEqual(S.disk(), before);
});

test('without the worker token nothing of a file is kept, in memory or on the disk', async () => {
  const large = form([['glb', 'm.glb', Buffer.alloc(300 * MB), 'model/gltf-binary']], { jobId: 'mesh-3' }); const memory = async () => parseFloat((await S.get('/stats')).data.memory.rss);
  S.db.prepare("INSERT INTO mesh_jobs (jobId, status, prompt, model, createdAt) VALUES ('mesh-3', 'processing', 'a chair', 'shap-e', ?)").run(new Date().toISOString());
  for (const headers of [{}, { authorization: 'Bearer wrong' }]) for (const url of ['/gpu-worker/mesh-complete-binary', '/gpu-worker/yt-complete/901']) {
    const before = [S.disk(), await memory()]; const up = S.begin(url, large, { headers });
    for (let at = 0; at < 250; at += 1) await up.part(at * MB, (at + 1) * MB);   // in small steps, so that the server really has it
    const more = await memory() - before[1]; assert.ok(more < 100, `${url} took ${more} MB of memory`); assert.deepEqual(S.disk(), before[0]);
    const r = await up.end(250 * MB); assert.deepEqual([r.http, r.message], [401, 'Invalid worker token']);
  }
  assert.deepEqual(S.db.prepare("SELECT status, error FROM mesh_jobs WHERE jobId = 'mesh-3'").get(), { status: 'processing', error: null });
});

test('of the name of a file only a plain ending is taken over, and a long title of any language fits', async () => {
  await S.free(500 * GB); const byte = Buffer.from('x');
  const made = async (send) => { const before = S.disk(), r = await send(); return { http: r.http, files: Object.keys(S.disk()).filter((f) => !(f in before)) }; };
  for (const [name, ending] of [
    ['clip.MOV', '.mov'], ['clip', '.mp4'], ['clip.', '.mp4'], ['clip.a b', '.mp4'], [`clip.${'m'.repeat(300)}`, '.mp4'], ["clip.mp4'x", '.mp4'],
    ["a.mov\"; filename*=utf-8''clip.m%0Afile%20%27x%27; x=\"", '.mp4'], ["a.mov\"; filename*=utf-8''clip.%00; x=\"", '.mp4'], ["a.mov\"; filename*=utf-8''clip.webm; x=\"", '.webm'], ['clip.व%d', '.mp4'],
  ]) {
    const { http, files } = await made(() => S.send('/combine/upload', form([['file', name, byte]])));
    assert.equal(http, 200, name); assert.equal(files.length, 1, name); assert.match(files[0], new RegExp(`^data/combine-uploads/[0-9a-f-]{36}\\${ending}$`), name);
  }
  const id = S.db.prepare("INSERT INTO yt_jobs (url, format, quality, status, worker, createdAt) VALUES ('https://youtu.be/abc', 'mp4', '720', 'processing', 'home', ?)").run(new Date().toISOString()).lastInsertRowid;
  const { http, files } = await made(() => S.send(`/gpu-worker/yt-complete/${id}`, form([['file', `a"; filename*=utf-8''${encodeURIComponent('हिन्दी '.repeat(40))}.mp4; x="`, byte]]), { headers: WORKER }));
  assert.equal(http, 200); assert.match(files[0], /^data\/yt-downloads\/\d+-हिन्दी .*\.mp4$/); assert.ok(Buffer.byteLength(path.basename(files[0])) < 230);
});
