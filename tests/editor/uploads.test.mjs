import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { startStack, kill, sha, errorOf, CHUNK, sleep } from './stack.mjs';
import { video, sound, photo, run, recorded } from './clips.mjs';

let S; let dir; let clip; let bytes;
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-clips-'));
  clip = video(path.join(dir, 'clip.mp4'), { w: 320, h: 180, seconds: 3, codec: ['-c:v', 'libx264', '-crf', '1', '-preset', 'ultrafast'] });
  bytes = fs.readFileSync(clip); assert.ok(bytes.length > CHUNK * 4);
  S = await startStack();
});
after(async () => { await S?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const count = () => Math.ceil(bytes.length / CHUNK);
const sourceOf = async (m) => { const r = await fetch(S.root + m.urls.source); return Buffer.from(await r.arrayBuffer()); };

test('chunks out of order, twice, side by side; the file arrives unchanged', async () => {
  const me = S.person(); const { data } = await me.begin(bytes); const { id } = data.media;
  assert.equal(data.media.status, 'uploading'); assert.equal(data.media.chunkBytes, CHUNK);
  const order = Array.from({ length: count() }, (_, i) => i).reverse(); order.push(0, 1, 1, 2);
  const got = await Promise.all(order.map((i) => me.chunk(id, bytes, i)));
  assert.ok(got.every((r) => r.http === 200), JSON.stringify(got.map(errorOf)));
  assert.equal((await me.call('GET', `/media/${id}`)).data.received.length, count());
  // Asking to finish several times makes one file and one job
  const done = await Promise.all([1, 2, 3].map(() => me.call('POST', `/media/${id}/complete`)));
  assert.ok(done.every((r) => r.http === 200 && r.data.status !== 'uploading'));
  const m = (await me.settled(id)).data;
  assert.equal(m.status, 'ready', m.error); assert.deepEqual([m.kind, m.width, m.height, m.hasAudio, Math.round(m.fps)], ['video', 320, 180, true, 30]);
  assert.equal(sha(await sourceOf(m)), sha(bytes));
  for (const key of ['proxy', 'poster', 'strip', 'peaks']) { const r = await fetch(S.root + m.urls[key]); assert.equal(r.status, 200, key); assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); }
});

test('an upload goes on after the server was killed, and after the page was closed', async () => {
  const me = S.person(); const fingerprint = sha(bytes); const { data } = await me.begin(bytes, { fingerprint }); const { id } = data.media;
  await me.chunk(id, bytes, 2); await me.chunk(id, bytes, 0);
  await kill(S.api); await S.startApi();
  const again = await me.begin(bytes, { fingerprint });
  assert.deepEqual([again.http, again.data.resumed, again.data.media.id, again.data.received], [200, true, id, [0, 2]]);
  for (let i = 0; i < count(); i += 1) if (![0, 2].includes(i)) assert.equal((await me.chunk(id, bytes, i)).http, 200);
  await me.call('POST', `/media/${id}/complete`);
  const m = (await me.settled(id)).data; assert.equal(m.status, 'ready'); assert.equal(sha(await sourceOf(m)), sha(bytes));
  // The same file once more is the same media; in another workspace it is not
  assert.equal((await me.begin(bytes, { fingerprint })).data.media.id, id);
  const other = await S.person().begin(bytes, { fingerprint }); assert.equal(other.http, 201); assert.notEqual(other.data.media.id, id);
});

test('cancelled and started again', async () => {
  const me = S.person(); const fingerprint = sha(bytes); const first = (await me.begin(bytes, { fingerprint })).data.media.id;
  await me.chunk(first, bytes, 0);
  assert.equal((await me.call('DELETE', `/media/${first}`)).http, 200); assert.ok(!fs.existsSync(S.folder('media', first)));
  assert.deepEqual(errorOf(await me.chunk(first, bytes, 1)), [404, 'NOT_FOUND']);
  const second = await me.begin(bytes, { fingerprint }); assert.equal(second.http, 201); assert.deepEqual(second.data.received, []);
  // Deleting while a chunk is on its way leaves nothing behind
  const third = (await me.begin(bytes, { name: 'x' })).data.media.id;
  await Promise.all([me.chunk(third, bytes, 0), me.chunk(third, bytes, 1), me.call('DELETE', `/media/${third}`)]);
  assert.equal(S.row('media', third), undefined);
});

test('wrong sizes, wrong hashes, missing chunks, broken connections', async () => {
  const me = S.person(); const { id } = (await me.begin(bytes)).data.media; const put = (i, body, headers) => me.call('PUT', `/media/${id}/chunks/${i}`, body, { 'content-type': 'application/octet-stream', ...headers });
  assert.deepEqual(errorOf(await put(0, bytes.subarray(0, 100))), [400, 'CHUNK_SIZE']);
  assert.deepEqual(errorOf(await put(0, Buffer.alloc(CHUNK + 1))), [400, 'CHUNK_SIZE']);
  assert.deepEqual(errorOf(await put(1, Buffer.from(bytes.subarray(0, CHUNK)), { 'x-chunk-sha256': sha('something else') })), [422, 'CHUNK_HASH']);
  assert.deepEqual(errorOf(await put(1, Buffer.from(bytes.subarray(0, CHUNK)), { 'x-chunk-sha256': 'zz' })), [400, 'VALIDATION']);
  for (const i of ['-1', '1e3', count(), '0x1', '%2e%2e', '..%2f..%2fx', '99999999999']) assert.ok([400, 404].includes((await put(i, Buffer.alloc(CHUNK))).http), `chunk ${i}`);
  assert.deepEqual((await me.call('GET', `/media/${id}`)).data.received, []);
  const early = await me.call('POST', `/media/${id}/complete`); assert.deepEqual([...errorOf(early), early.data.missing.length], [409, 'MISSING_CHUNKS', count()]);

  // Announces a full chunk, sends half and hangs up
  await new Promise((r) => { const req = http.request({ port: S.port, method: 'PUT', path: `/api/editor/media/${id}/chunks/0`, headers: { 'x-workspace-key': me.key, 'x-real-ip': me.ip, 'content-length': CHUNK } }); req.on('error', r); req.on('close', r); req.write(bytes.subarray(0, CHUNK / 2)); setTimeout(() => req.destroy(), 150); });
  await sleep(200); assert.deepEqual((await me.call('GET', `/media/${id}`)).data.received, []);
  assert.equal((await me.chunk(id, bytes, 0)).http, 200);
  for (const size of [0, -5, 1.5, '100', null, 2 ** 60]) assert.equal((await me.call('POST', '/media', { name: 'x', bytes: size })).http, 400);
  assert.deepEqual(errorOf(await me.call('POST', '/media', { name: 'x', bytes: 1024 ** 3 + 1 })), [413, 'TOO_LARGE']);
});

test('every kind of file the page offers', async () => {
  const me = S.person(); const f = (name) => path.join(dir, name);
  video(f('a.webm'), { w: 160, h: 120, seconds: 1, codec: ['-c:v', 'libvpx', '-b:v', '300k'] }); video(f('a.mkv'), { w: 160, h: 120, seconds: 1 }); video(f('a.mov'), { w: 160, h: 120, seconds: 1 });
  video(f('a.avi'), { w: 160, h: 120, seconds: 1, codec: ['-c:v', 'mpeg4', '-q:v', '3'] }); video(f('a.ts'), { w: 160, h: 120, seconds: 1 }); video(f('a.mpg'), { w: 160, h: 120, seconds: 1, codec: ['-c:v', 'mpeg2video', '-q:v', '3', '-c:a', 'mp2'] });
  for (const [name, more] of [['b.mp3', []], ['b.wav', []], ['b.flac', []], ['b.m4a', []], ['b.ogg', ['-c:a', 'libvorbis', '-ac', '2']], ['b.opus', []], ['b.aac', []]]) sound(f(name), 'sine=500:r=48000', 1, more);
  photo(f('c.png'), { w: 100, h: 80 }); photo(f('c.jpg'), { w: 100, h: 80 }); photo(f('alpha.png'), { w: 100, h: 80, alpha: (u) => u }); run(['-i', f('c.png'), f('c.webp')]); run(['-i', f('a.mkv'), '-r', '10', f('c.gif')]);
  for (const name of fs.readdirSync(dir).filter((n) => /^(a\.|b\.|c\.|alpha)/.test(n))) {
    const { data: m, message } = await me.upload(f(name), { name }); assert.ok(m, `${name}: ${message}`);
    assert.equal(m.status, 'ready', `${name}: ${m.error}`);
    assert.equal(m.kind, name[0] === 'b' ? 'audio' : name === 'c.gif' || name.startsWith('a.') ? 'video' : 'image', name);
    if (m.kind !== 'image') assert.ok(Math.abs(m.durationSec - 1) < 0.25, `${name}: ${m.durationSec} s`);
    assert.equal(m.hasAudio, m.kind !== 'image' && name !== 'c.gif', name); assert.equal(m.alpha, name === 'alpha.png', name);
    const r = await fetch(S.root + m.urls.source); assert.match(r.headers.get('content-type'), name[0] === 'b' ? /^audio/ : /^(video|image)/, name);
  }
});

test('a recording made in a browser, which says neither its length nor its frame rate', async () => {
  const m = (await S.person().upload(recorded(path.join(dir, 'recorded.webm')))).data; assert.equal(m.status, 'ready', m.error); assert.equal(m.fps, 30); assert.ok(Math.abs(m.durationSec - 3) < 0.1, `${m.durationSec} s`);
});

test('names are only shown, never used', async () => {
  const me = S.person();
  for (const name of ['../../../etc/passwd', '..\\..\\x.mp4', 'a\u0000b\r\nSet-Cookie: x', '<img src=x onerror=alert(1)>.mp4', "'; rm -rf / #", '💥'.repeat(300), { a: 1 }, null]) {
    const m = (await me.upload(photo(path.join(dir, 'n.png'), { w: 32, h: 32 }), { name })).data; assert.equal(m.status, 'ready');
    // eslint-disable-next-line no-control-regex
    assert.ok(typeof m.name === 'string' && m.name.length >= 1 && m.name.length <= 200 && !/[\u0000-\u001f]/.test(m.name));
    assert.deepEqual(fs.readdirSync(S.folder('media', m.id)).filter((n) => !/^(source|proxy|poster)\.(png|jpg)$/.test(n)), []);
    const r = await fetch(`${S.root}${m.urls.source}&download=1`); assert.equal(r.status, 200, `${m.name}: ${r.status}`); assert.equal(r.headers.get('set-cookie'), null); assert.match(r.headers.get('content-disposition'), /^attachment; filename="[^"\\\r\n]*"; filename\*=UTF-8''[\w.%~!$&+^`|-]*$/);
  }
});

test('parts of a file for the player, and no links that were not signed', async () => {
  const me = S.person(); const m = (await me.upload(clip)).data; const url = S.root + m.urls.source;
  const part = await fetch(url, { headers: { range: 'bytes=100-199' } }); assert.equal(part.status, 206); assert.deepEqual(Buffer.from(await part.arrayBuffer()), bytes.subarray(100, 200));
  assert.equal((await fetch(url, { headers: { range: `bytes=${bytes.length + 5}-` } })).status, 416);
  const u = new URL(url); const t = u.searchParams.get('t');
  for (const bad of [u.origin + u.pathname, `${u.origin}${u.pathname}?t=${t.slice(0, -3)}abc`, url.replace('/source', '/proxy'), url.replace(m.id, 'a'.repeat(24)), url.replace('/files/m/', '/files/r/'), url.replace('/source', '/..%2f..%2fsid.db'), url.replace('/source', '/source%00')]) assert.ok([403, 404].includes((await fetch(bad)).status), bad);
});
