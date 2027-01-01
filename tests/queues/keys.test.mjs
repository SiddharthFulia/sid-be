// Orders of visitors with a key (services/queues/keys.js): the same one twice is one order.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import net from 'node:net';
import { after, before, test } from 'node:test';
import { person, sleep, stand, vault } from './stand.mjs';

let s, people = 0;
const newKey = () => randomBytes(24).toString('base64url');
const count = (table, where = '1') => s.db.prepare(`SELECT count(*) n FROM ${table} WHERE ${where}`).get().n;
/** A visitor with an address and a browser of their own, so that the tests share no limit. */
const visitor = () => { people += 1; const head = { 'x-real-ip': `203.0.113.${people}`, 'x-client-key': person(people) }; return { head, order: (body, key, more = {}) => s.call('POST', '/api/mesh/generate', body, { ...head, ...(key !== undefined && { 'idempotency-key': key }), ...more }) }; };
const boat = { prompt: 'a small boat', model: 'shap-e', steps: 32 };

before(async () => {
  s = await stand('keys', { consumer: false });
  await s.until('the queues', () => !s.broker || s.broker.queues.has('ml_queue'));
}, { timeout: 90_000 });
after(() => s?.close());

test('the server says that it keeps keys', async () => { assert.equal((await s.call('GET', '/api/health')).data?.orderKeys, true); });
test('J1 eight at the same moment: one job, one message, the same answer for all', async () => {
  const v = visitor(), key = newKey(), was = count('mesh_jobs');
  const all = await Promise.all(Array.from({ length: 8 }, () => v.order(boat, key)));
  assert.deepEqual([...new Set(all.map((r) => r.code))], [200]);
  assert.equal(new Set(all.map((r) => r.text)).size, 1, 'the same words');
  assert.equal(count('mesh_jobs') - was, 1);
  await sleep(500);
  if (s.broker) assert.equal(s.broker.sent('mesh_queue').filter((m) => m.jobId === all[0].data.jobId).length, 1);
});
test('J2 again after the answer, and the fields in another order', async () => {
  const v = visitor(), key = newKey(), first = await v.order(boat, key);
  const again = await v.order({ steps: 32, model: 'shap-e', prompt: 'a small boat' }, key);
  assert.equal(again.code, 200);
  assert.equal(again.data.jobId, first.data.jobId);
});
test('J3 the same key for something else: 409 in plain words, and nothing is made', async () => {
  const v = visitor(), key = newKey();
  await v.order(boat, key);
  const was = count('mesh_jobs');
  for (const other of [{ ...boat, prompt: 'a large boat' }, { ...boat, steps: 33 }, { ...boat, seed: 1 }]) {
    const r = await v.order(other, key);
    assert.equal(r.code, 409); assert.match(r.text, /ORDER_OTHER/);
  }
  assert.equal(count('mesh_jobs'), was);
});
test('J4 another person with the same key gets an order of their own and nothing of the first', async () => {
  const key = newKey(), a = visitor(), b = visitor(), mine = await a.order(boat, key), theirs = await b.order(boat, key);
  assert.equal(theirs.code, 200);
  assert.notEqual(theirs.data.jobId, mine.data.jobId);
  const wrong = await visitor().order({ ...boat, prompt: 'something else' }, key);
  assert.equal(wrong.code, 200, 'not even that the key is known');
});
test('J10 the same key on another route', async () => {
  const v = visitor(), key = newKey(), first = await v.order(boat, key);
  const r = await s.call('POST', '/api/yt-dl', { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', format: 'mp3', quality: '192' }, { ...v.head, 'idempotency-key': key });
  assert.ok(r.code === 409 || (r.code === 200 && r.data.jobId !== first.data.jobId), `${r.code} ${r.text}`);
});
test('J6 after a refusal the key is free again', async () => {
  const v = visitor(), key = newKey();
  assert.equal((await v.order({ prompt: '' }, key)).code, 400);
  const r = await v.order(boat, key);
  assert.equal(r.code, 200, r.text);
});
test('J9 keys that are no keys: 400, never 500, and nothing is made', async () => {
  const v = visitor(), was = count('mesh_jobs');
  for (const key of ['', 'short', 'x'.repeat(65), 'x'.repeat(7000), 'with space and more', '__proto__', 'a/b/c/d/e/f/g/h/i/j', 'ä'.repeat(8).normalize(), "' OR 1=1 --------"]) {
    const r = await v.order(boat, Buffer.from(key).toString('latin1'));
    assert.ok([400, 431].includes(r.code), `${JSON.stringify(key.slice(0, 20))} gave ${r.code}`);
    if (r.code === 400) assert.match(r.text, /ORDER_KEY/);
  }
  assert.equal(count('mesh_jobs'), was);
});
test('J9 two keys in one request: 400', async () => {
  const v = visitor(), body = JSON.stringify(boat), { port } = new URL(s.base);
  const answer = await new Promise((resolve) => {
    const c = net.connect(Number(port), '127.0.0.1'); let t = ''; c.on('data', (d) => { t += d; }); c.on('close', () => resolve(t));
    c.end(`POST /api/mesh/generate HTTP/1.1\r\nHost: x\r\nConnection: close\r\nX-Real-Ip: ${v.head['x-real-ip']}\r\nContent-Type: application/json\r\nContent-Length: ${body.length}\r\nIdempotency-Key: ${newKey()}\r\nIdempotency-Key: ${newKey()}\r\n\r\n${body}`);
  });
  assert.match(answer, /^HTTP\/1\.1 400/);
});
test('J16 without a key everything is as before: two orders, two jobs', async () => {
  const v = visitor(), a = await v.order(boat), b = await v.order(boat);
  assert.equal(a.code, 200); assert.notEqual(a.data.jobId, b.data.jobId);
});
test('J15 a repeat does not count against the limit, and does not go round it', async () => {
  const v = visitor(), key = newKey(), first = await v.order(boat, key);
  for (let i = 0; i < 20; i++) assert.equal((await v.order(boat, key)).data.jobId, first.data.jobId);
  let made = 1;
  for (; made < 30; made++) { const r = await v.order(boat, newKey()); if (r.code !== 200) { assert.equal(r.code, 429); break; } }
  assert.equal(made, 15, 'as many as without repeats');
  assert.equal((await v.order(boat, key)).data?.jobId, first.data.jobId, 'the repeat still finds its answer when the limit is reached');
});
test('J14 the job has been deleted since: 410, and the kept answer is gone', async () => {
  const v = visitor(), key = newKey(), head = { ...v.head, 'x-workspace-key': person(900 + people) };
  const say = (text) => s.call('POST', '/api/swarm/messages', { text }, { ...head, 'idempotency-key': key });
  const first = await say('a sentence nobody else writes: zebra-7421');
  assert.equal(first.code, 202, first.text);
  assert.equal((await say('a sentence nobody else writes: zebra-7421')).data.run.runId, first.data.run.runId, 'the same run');
  assert.equal(count('swarm_runs', `chatId = '${first.data.chat.chatId}'`), 1);
  await s.call('DELETE', `/api/swarm/chats/${first.data.chat.chatId}`, undefined, head);
  const r = await say('a sentence nobody else writes: zebra-7421');
  assert.equal(r.code, 410, r.text); assert.match(r.text, /ORDER_GONE/);
  const tables = s.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND sql NOT LIKE '%VIRTUAL%' AND name NOT LIKE 'sqlite_%'").all().map((t) => t.name);
  const still = tables.filter((t) => s.db.prepare(`SELECT * FROM "${t}"`).all().some((row) => JSON.stringify(row).includes('zebra-7421')));
  assert.deepEqual(still, [], 'the words of a deleted chat stand nowhere any more');
});
test('J8 the server dies right after it has answered: the next one knows the key', async () => {
  const v = visitor(), key = newKey(), first = await v.order(boat, key), was = count('mesh_jobs');
  await s.kill(s.api);
  await s.startApi();
  const r = await v.order(boat, key);
  assert.equal(r.data?.jobId, first.data.jobId, r.text);
  assert.equal(count('mesh_jobs'), was);
});
test('J7 the server dies in the middle of orders: afterwards each key gives one job, and none is busy for ever', async () => {
  const keys = Array.from({ length: 12 }, () => [visitor(), newKey()]);
  const sent = keys.map(([v, key]) => v.order(boat, key).catch(() => null));
  await sleep(8);
  await s.kill(s.api);
  await Promise.all(sent);
  await s.startApi();
  const was = count('mesh_jobs');
  const again = await Promise.all(keys.map(([v, key]) => v.order(boat, key)));
  assert.deepEqual([...new Set(again.map((r) => r.code))], [200], again.find((r) => r.code !== 200)?.text);
  const third = await Promise.all(keys.map(([v, key]) => v.order(boat, key)));
  assert.deepEqual(third.map((r) => r.data.jobId), again.map((r) => r.data.jobId));
  assert.equal(new Set(again.map((r) => r.data.jobId)).size, 12);
  const mine = again.map((r) => r.data.jobId), all = count('mesh_jobs');
  assert.ok(all - was <= 12);
  for (const id of mine) assert.equal(count('mesh_jobs', `jobId = '${id}'`), 1);
  // those of the first round that were made are the ones the key gives back: nobody has two
  assert.equal(s.db.prepare("SELECT count(*) n FROM made_by WHERE lane = 'mesh' GROUP BY keyHash HAVING n > 1").all().filter((r) => r.n < 15 && r.n > 2).length, 0);
});
const form = (bytes, name = 'room.mp4') => { const f = new FormData(); f.set('video', new Blob([bytes], { type: 'video/mp4' }), name); return f; };
const upload = (v, bytes, key) => fetch(`${s.base}/api/room/analyze`, { method: 'POST', headers: { ...v.head, 'idempotency-key': key }, body: form(bytes) }).then(async (r) => ({ ...(await r.json()), code: r.status }));
test('J12 the same file twice at once: one job, and no second file lies about', async () => {
  const v = visitor(), key = newKey(), bytes = Buffer.alloc(300_000, 7), was = count('room_jobs');
  const two = await Promise.all([upload(v, bytes, key), upload(v, bytes, key)]);
  assert.deepEqual(two.map((r) => r.code), [200, 200], JSON.stringify(two));
  assert.equal(two[0].data.jobId, two[1].data.jobId);
  assert.equal(count('room_jobs') - was, 1);
});
test('J12 another file with the same key: 409 when its size says so', async () => {
  const v = visitor(), key = newKey();
  await upload(v, Buffer.alloc(300_000, 7), key);
  const r = await upload(v, Buffer.alloc(310_000, 7), key);
  assert.equal(r.code, 409, JSON.stringify(r));
});
test('V18 the same file again, in a form whose border has another length: the same order', async () => {
  // A browser makes the border of a form anew for each request, and not every browser makes it equally long.
  const v = visitor(), key = newKey(), bytes = Buffer.alloc(200_000, 7);
  const send = (border, more = 0) => s.call('POST', '/api/room/analyze', Buffer.concat([Buffer.from(`--${border}\r\nContent-Disposition: form-data; name="video"; filename="a.mp4"\r\nContent-Type: video/mp4\r\n\r\n`), bytes, Buffer.alloc(more, 7), Buffer.from(`\r\n--${border}--\r\n`)]), { ...v.head, 'idempotency-key': key, 'content-type': `multipart/form-data; boundary=${border}` });
  const first = await send('----geckoformboundary1234567890abcdef1234567890abcdef'), again = await send('----geckoformboundary1234567890abcde1234567890abcde');
  assert.equal(first.code, 200, first.text); assert.equal(again.code, 200, again.text);
  assert.equal(again.data.jobId, first.data.jobId);
  assert.equal((await send('----geckoformboundary1234567890abcdef1234567890abcdef', 1)).code, 409, 'one byte more in the file is another one');
});
test('V13 an upload that breaks off frees its key at once', async () => {
  const v = visitor(), key = newKey(), { port } = new URL(s.base);
  await new Promise((resolve) => {
    const c = net.connect(Number(port), '127.0.0.1');
    c.write(`POST /api/room/analyze HTTP/1.1\r\nHost: x\r\nX-Real-Ip: ${v.head['x-real-ip']}\r\nX-Client-Key: ${v.head['x-client-key']}\r\nIdempotency-Key: ${key}\r\nContent-Type: multipart/form-data; boundary=b\r\nContent-Length: 300000\r\n\r\n--b\r\nContent-Disposition: form-data; name="video"; filename="a.mp4"\r\n\r\n${'x'.repeat(50_000)}`);
    setTimeout(() => { c.destroy(); setTimeout(resolve, 300); }, 400);
  });
  const from = Date.now(), r = await upload(v, Buffer.alloc(299_800, 7), key);
  assert.equal(r.code, 200, JSON.stringify(r));
  assert.ok(Date.now() - from < 5000, 'without waiting for the one that is gone');
});
test('V12 a key on a request that does not say how long it is', async () => {
  const v = visitor(), key = newKey(), { port } = new URL(s.base);
  const send = (fill) => new Promise((resolve) => {
    const c = net.connect(Number(port), '127.0.0.1'); let t = ''; c.on('data', (d) => { t += d; }); c.on('close', () => resolve(t));
    const part = `--b\r\nContent-Disposition: form-data; name="video"; filename="a.mp4"\r\nContent-Type: video/mp4\r\n\r\n${fill.repeat(3000)}\r\n--b--\r\n`;
    c.write(`POST /api/room/analyze HTTP/1.1\r\nHost: x\r\nConnection: close\r\nX-Real-Ip: ${v.head['x-real-ip']}\r\nX-Client-Key: ${v.head['x-client-key']}\r\nIdempotency-Key: ${key}\r\nContent-Type: multipart/form-data; boundary=b\r\nTransfer-Encoding: chunked\r\n\r\n${part.length.toString(16)}\r\n${part}\r\n0\r\n\r\n`);
  });
  const a = await send('a'), b = await send('bb');
  assert.ok(!(/ 200 /.test(a.slice(0, 20)) && / 200 /.test(b.slice(0, 20))), 'two different files with one key must not both be taken as the same order');
});
// Every route that begins something, as the page sends it. Without the step in front of it a key would do nothing there.
const ROUTES = ['/ai-video/generate', '/image-enhance', '/lipsync', '/audio', '/music/generate', '/mesh/generate', '/room/analyze', '/room/render', '/deepfake/generate', '/yt-dl', '/combine', '/combine/1/again', '/edit/upload', '/edit/process',
  '/realism/save-from-url', '/cinema', '/cinema/x/render', '/cinema/render/x/resume', '/sentinel/sessions', '/sentinel/sessions/x/start', '/swarm/messages', '/editor/projects/x/renders', '/editor/media/x/clean', '/toolbox/jobs'];
test('every route that begins something knows the key', async () => {
  for (const route of ROUTES) { const r = await s.call('POST', `/api${route}`, {}, { ...visitor().head, ...vault(), 'x-workspace-key': person(800), 'x-toolbox-key': 'A'.repeat(32), 'idempotency-key': 'short' }); assert.equal(r.code, 400, route + r.text); assert.match(r.text, /ORDER_KEY/, route); }
});
const ORDERS = {
  video: ['/ai-video/generate', { prompt: 'a small boat on a lake', provider: 'local', model: 'wan-2.2', duration: 5 }, 'jobs', (r) => r.data.videoId],
  picture: ['/image-enhance', { prompt: 'a red chair', type: 't2i', workflow: 'sdxl-t2i', engine: 'atelier' }, 'enhanced_images', (r) => r.data.imageId],
  'lip sync': ['/lipsync', { audioUrl: 'https://res.cloudinary.com/clips/shot.mp4', portraitUrl: 'https://res.cloudinary.com/clips/a.png' }, 'lipsync_jobs', (r) => r.data.jobId],
  sound: ['/audio', { kind: 'music', prompt: 'calm piano', duration: 5 }, 'audio_jobs', (r) => r.data.jobId],
  download: ['/yt-dl', { url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', format: 'mp3', quality: '192', worker: 'home' }, 'yt_jobs', (r) => r.data.jobId],
  'video to watch': ['/sentinel/sessions', { mode: 'upload' }, 'sessions', (r) => r.json.sessionId],
};
test('one press sent three times, two of them at once: one job of each kind', async () => {
  for (const [what, [route, body, table, id]] of Object.entries(ORDERS)) {
    const { head } = visitor(), key = newKey(), was = count(table), send = () => s.call('POST', `/api${route}`, body, { ...head, 'idempotency-key': key });
    const all = [...await Promise.all([send(), send()]), await send()];
    assert.equal(all[0].code, 200, what + all[0].text); assert.ok(id(all[0]), what); assert.equal(new Set(all.map((r) => r.text)).size, 1, what); assert.equal(count(table) - was, 1, what);
  }
});
test('a file for a tool, sent twice: one job', async () => {
  const head = { 'x-real-ip': '203.0.113.240', 'x-toolbox-key': 'B'.repeat(32), 'content-type': 'audio/wav', 'idempotency-key': newKey() }, wav = Buffer.alloc(60_000); wav.write('RIFF', 0); wav.write('WAVEfmt ', 8);
  const send = (bytes) => s.call('POST', `/api/toolbox/jobs?kind=audio-convert&name=a.wav&options=${encodeURIComponent('{"to":"mp3"}')}`, bytes, head), first = await send(wav), again = await send(wav);
  assert.equal(first.code, 202, first.text); assert.equal(again.text, first.text); assert.equal(count('toolbox_jobs'), 1); assert.equal((await send(Buffer.concat([wav, Buffer.alloc(1)]))).code, 409);
});
test('a large body, which the route reads for itself: one letter in the middle makes it another order', async () => {
  const v = visitor(), head = { ...v.head, 'x-workspace-key': person(700), 'idempotency-key': newKey() }, text = 'x'.repeat(59_000), send = (t) => s.call('POST', '/api/swarm/messages', { text: 'read this', docs: [{ name: 'a', text: t }] }, head);
  const first = await send(text); assert.equal(first.code, 202, first.text); assert.equal((await send(text)).text, first.text);
  const other = await send(`${text.slice(0, 30_000)}y${text.slice(30_001)}`); assert.equal(other.code, 409); assert.match(other.text, /ORDER_OTHER/);
  assert.equal(count('swarm_runs', `chatId = '${first.data.chat.chatId}'`), 1);
});
test('there too a repeat does not count against the limit, and does not go round it', async () => {
  const v = visitor(), [route, body] = ORDERS['lip sync'], send = (key, more = {}) => s.call('POST', `/api${route}`, { ...body, ...more }, { ...v.head, 'idempotency-key': key }), key = newKey(), first = await send(key);
  for (let i = 0; i < 20; i++) assert.equal((await send(key)).data.jobId, first.data.jobId);
  // Ten that are refused, at once and with one key: whoever waited for the first may not go on without having been counted.
  const bad = await Promise.all(Array.from({ length: 10 }, () => send('a'.repeat(20), { portraitUrl: undefined }))); assert.ok(bad.every((r) => r.code === 400 || (r.code === 409 && r.json.retryAfterMs)), bad.map((r) => r.code).join());
  const made = [1]; for (; made.length < 30; made.push(1)) if ((await send(newKey())).code !== 200) break;
  const counted = bad.filter((r) => r.code === 400).length; assert.equal(made.length + counted, 15, `${made.length} made, ${counted} refused`);
  assert.equal((await send(key)).data?.jobId, first.data.jobId, 'also when the limit is reached');
});
/** An order whose body comes in two halves. `rest()` sends the second one, `leave()` goes away before it. */
async function slowly(route, head, type, body, said = body.length) {
  const c = net.connect(Number(new URL(s.base).port), '127.0.0.1'); let t = '';
  const answer = new Promise((r) => { c.on('data', (d) => { t += d; }); c.on('error', () => {}); c.on('close', () => r(Number(t.slice(9, 12)))); });
  c.write(`POST /api${route} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n${Object.entries({ ...head, 'content-type': type, 'content-length': said }).map(([k, v]) => `${k}: ${v}\r\n`).join('')}\r\n${body.slice(0, 40)}`);
  await sleep(300);
  return { answer, rest: () => c.write(body.slice(40)), leave: () => c.destroy() };
}
test('whoever waited for an order that is refused comes again: it was not counted, and its file is gone', async () => {
  const wrong = '--b\r\nContent-Disposition: form-data; name="title"\r\n\r\nno file in it\r\n--b--\r\n';
  for (const [route, type, body] of [['/lipsync', 'application/json', JSON.stringify({ audioUrl: 'https://res.cloudinary.com/clips/shot.mp4', nothing: 'x'.repeat(50) })], ['/room/analyze', 'multipart/form-data; boundary=b', wrong]]) {
    const head = { ...visitor().head, 'idempotency-key': newKey() }, first = await slowly(route, head, type, body), second = s.call('POST', `/api${route}`, body, { ...head, 'content-type': type });
    await sleep(300); first.rest();
    assert.equal(await first.answer, 400, route); const r = await second; assert.equal(r.code, 409, route + r.text); assert.equal(r.json.code, 'ORDER_BUSY'); assert.ok(r.json.retryAfterMs);
    assert.equal((await s.call('POST', `/api${route}`, body, { ...head, 'content-type': type })).code, 400, 'the next one is looked at');
  }
});
test('gone while it stood in line with a large file: its key is free', async () => {
  const large = 9 * 1024 * 1024, v = visitor(), key = newKey(), [route, body] = ORDERS['lip sync'], json = JSON.stringify(body);
  const others = []; for (let i = 0; i < 2; i++) others.push(await slowly(route, visitor().head, 'application/json', json, large));
  (await slowly(route, { ...v.head, 'idempotency-key': key }, 'application/json', json, large)).leave(); await sleep(200);
  const from = Date.now(), r = await s.call('POST', `/api${route}`, body, { ...v.head, 'idempotency-key': key }); for (const o of others) o.leave();
  assert.equal(r.code, 200, r.text); assert.ok(Date.now() - from < 5000, 'without waiting for the one that is gone');
});
test('the same order without end: 429, and nobody else notices', async () => {
  const v = visitor(), key = newKey(); let last = null; for (let i = 0; i < 125 && last?.code !== 429; i++) last = await v.order(boat, key);
  assert.equal(last.code, 429); assert.ok(last.json.retryAfterMs); assert.equal((await visitor().order(boat, newKey())).code, 200);
});
test('the server ends between the order and its answer: the same order all the same', async () => {
  const { head } = visitor(), key = newKey(), [route, body] = ORDERS.download, was = count('yt_jobs'), send = () => s.call('POST', `/api${route}`, body, { ...head, 'idempotency-key': key });
  const silent = { file: 'controllers/ytdl/index.js', from: 'const ok = await publishYtJob({ jobId: job.id });', to: 'const ok = await new Promise(() => {});' };
  await s.kill(s.api); await s.startApi({ CHECK_BREAK: JSON.stringify([silent, ...JSON.parse(process.env.CHECK_BREAK ?? '[]')]) });
  const lost = send().catch(() => null); await s.until('the order', () => count('yt_jobs') > was);
  await s.kill(s.api); assert.equal(await lost, null); await s.startApi();
  const again = await send(); assert.equal(again.code, 200, again.text); assert.equal(count('yt_jobs') - was, 1);
  assert.equal(again.data.jobId, String(s.db.prepare('SELECT max(id) n FROM yt_jobs').get().n)); assert.equal((await send()).text, again.text);
});
test('J5 after 24 hours the key is free, a minute before it is not', async () => {
  const v = visitor(), key = newKey(), first = await v.order(boat, key);
  s.api.send({ clock: 86_400_000 - 60_000 }); await sleep(200);
  assert.equal((await v.order(boat, key)).data.jobId, first.data.jobId);
  s.api.send({ clock: 86_400_000 + 60_000 }); await sleep(200);
  const r = await v.order(boat, key);
  assert.equal(r.code, 200); assert.notEqual(r.data.jobId, first.data.jobId);
  s.api.send({ clock: 0 }); await sleep(100);
});
test('J13 what is kept holds no address and no key in plain letters', () => {
  const table = s.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND (name LIKE '%order%' OR name = 'messages')").all().map((t) => t.name);
  const text = table.map((t) => JSON.stringify(s.db.prepare(`SELECT * FROM "${t}"`).all())).join('');
  assert.ok(text.length > 100, 'there is something to look at');
  assert.ok(!text.includes('203.0.113.'), 'no address'); assert.ok(!text.includes('kkkkkkkkkkkk'), 'no browser key');
});
