// A picture on its way to the Python service: the same bytes as ever, and nobody waits while it is made into a text.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test, { after } from 'node:test';

let answer = (res) => res.end('{"ok":true}');
const got = [], service = http.createServer(async (req, res) => { const parts = []; for await (const p of req) parts.push(p); got.push({ path: req.url, headers: req.headers, body: Buffer.concat(parts) }); answer(res); });
await new Promise((done) => { service.listen(0, '127.0.0.1', done); });
after(() => service.close());
process.env.FACE_SERVICE_URL = `http://127.0.0.1:${service.address().port}`;
const { Photo, analyzeFace, clipTags, deepVisionAnalyze, detectObjects, extractSubject } = await import('../../services/face.js');
const same = (text) => { const { headers, body } = got.pop(); assert.ok(body.equals(Buffer.from(text)), 'the same bytes'); assert.deepEqual([headers['content-type'], headers['content-length'], headers['transfer-encoding']], ['application/json', String(body.length), undefined]); };

test('the service gets what JSON.stringify would have made, whatever the size', async () => {
  const piece = 3 * 256 * 1024;
  for (const size of [1, 2, 3, 1000, piece - 1, piece, piece + 1, 2 * piece + 2]) {
    const bytes = crypto.randomBytes(size), image = `data:image/png;base64,${bytes.toString('base64')}`, photo = new Photo(bytes, 'image/png');
    assert.deepEqual(await analyzeFace(photo), { ok: true }); same(JSON.stringify({ image }));
    await detectObjects(photo, undefined); same(JSON.stringify({ image, threshold: 0.5 }));
    await extractSubject(photo, { mode: 'dark' }); same(JSON.stringify({ image, mode: 'dark' }));
    await clipTags(photo, ['a "quoted" one', 'ünder'], { top_k: 3 }); same(JSON.stringify({ image, labels: ['a "quoted" one', 'ünder'], top_k: 3 }));
    await deepVisionAnalyze(photo); same(JSON.stringify({ image, threshold: 0.5, k: 6, top_k: 8, include_embedding: false }));
  }
});

test('a picture that came as a text goes on as it is, also when it is something else', async () => {
  for (const image of ['data:image/png;base64,AAAA', 7, { a: [1] }, 'no picture']) { await analyzeFace(image); same(JSON.stringify({ image })); }
});

test('what goes wrong is said as before', async (t) => {
  const photo = new Photo(Buffer.alloc(3), 'image/png'), was = answer; t.after(() => { answer = was; });
  answer = (res) => { res.statusCode = 503; res.end(); };
  await assert.rejects(analyzeFace(photo), { message: '/analyze error: 503' });
  answer = () => {};
  await assert.rejects(extractSubject(photo, { timeoutMs: 50 }), { name: 'TimeoutError', message: 'The operation was aborted due to timeout' });
  service.closeAllConnections();
});

test('8 MB in four questions at once: made once, and others are answered in between', async () => {
  const photo = new Photo(crypto.randomBytes(8 * 1024 * 1024), 'image/png');
  let turns = 0, on = true; (function turn() { turns += 1; if (on) setImmediate(turn); }());
  const text = photo.asText(); assert.equal(photo.asText(), text);
  await text; assert.ok(turns >= 10, `${turns} turns while the text was made`);
  const before = turns; assert.equal(await photo.hash(), crypto.createHash('sha256').update(photo.buffer).digest('hex')); on = false;
  assert.ok(turns >= before + 10, `${turns - before} turns while it was hashed`);
});
