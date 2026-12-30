// Hosted pictures with a fake Cloudflare and a fake Hugging Face: what is tried,
// what is remembered, and what a visitor reads.
import '../ownFolder.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

const KEY = 'cf-key-for-tests-0001'; const ACCOUNT = 'account-for-tests-0001'; const HF = 'hf-key-for-tests-0001';
Object.assign(process.env, { CF_API_TOKEN: KEY, CF_ACCOUNT_ID: ACCOUNT, HF_TOKEN: HF });

const MINUTE = 60_000;
let now = Date.parse('2027-01-10T12:00:00Z');
test.mock.method(Date, 'now', () => now);
// Nobody waits 25 seconds here.
test.mock.method(AbortSignal, 'timeout', () => {
  const c = new AbortController();
  setTimeout(() => c.abort(new DOMException('The operation was aborted due to timeout', 'TimeoutError')), 40);
  return c.signal;
});
const log = [];
test.mock.method(console, 'warn', (...a) => log.push(a.join(' ')));

// ── The fake providers ─────────────────────────────────────────
const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } });
const cf = (status, code, message) => () => json({ success: false, errors: [{ code, message }], result: {} }, status);
const hang = (init) => new Promise((_, no) => init.signal.addEventListener('abort', () => no(init.signal.reason)));
const PIXEL = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);

const works = {
  flux1: () => json({ success: true, result: { image: PIXEL.toString('base64') } }),
  flux2: () => json({ success: true, result: { image: PIXEL.toString('base64') } }),
  hugging: () => new Response(PIXEL, { headers: { 'content-type': 'image/jpeg' } }),
  schema: () => json({ success: true, result: {} }),
  listing: () => json({ inferenceProviderMapping: { 'hf-inference': { status: 'live' } } }),
};
let fake; let calls; let sent;
const realFetch = globalThis.fetch;
globalThis.fetch = async (address, init = {}) => {
  const url = String(address);
  if (url.startsWith('http://127.0.0.1')) return realFetch(address, init);
  const who = url.includes('/ai/run/') ? (url.includes('flux-1-schnell') ? 'flux1' : url.endsWith('flux-2-klein-4b') ? 'flux2' : null)
    : url.includes('/models/schema') ? 'schema' : url.startsWith('https://router.huggingface.co/') ? 'hugging'
    : url.startsWith('https://huggingface.co/api/') ? 'listing' : null;
  assert.ok(who, `unexpected request to ${url}`);
  if (who === 'listing') assert.equal(init.headers, undefined, 'the public list is read without a key');
  calls.push(who);
  sent = init;
  return fake[who](init, url);
};
const during = async (work) => { calls = []; const got = await work(); return { got, calls: calls.join(' ') }; };

// A module of its own is what a new process has: nothing remembered.
let n = 0;
const start = () => import(`../../services/imageGen/index.js?start=${++n}`);
const PHOTO = { bytes: PIXEL, type: 'image/jpeg', width: 300, height: 200 };
beforeEach(() => { fake = { ...works }; calls = []; log.length = 0; });

const REFUSED = cf(401, 10000, `Authentication error ${KEY}`);
const NO_ACCESS = cf(403, 5018, 'AiError: Ai: This account is not allowed to access @cf/black-forest-labs/flux-2-klein-4b.');
const USED_UP = cf(429, 3036, 'You have used up your daily free allocation of 10,000 neurons');

// ── What happens ───────────────────────────────────────────────

test('it works: one request', async () => {
  const { generateImage, editImage } = await start();
  const made = await during(() => generateImage('a red kite'));
  assert.equal(made.calls, 'flux1');
  assert.deepEqual([made.got.provider, made.got.image.slice(0, 23)], ['cloudflare', 'data:image/jpeg;base64,']);

  const edited = await during(() => editImage(PHOTO, 'add a hat'));
  assert.equal(edited.calls, 'flux2');
  assert.equal(sent.body.get('prompt'), 'add a hat');
  assert.deepEqual([sent.body.get('width'), sent.body.get('height')], ['1024', '688'], 'the shape of the photo');
  assert.deepEqual(Buffer.from(await sent.body.get('input_image_0').arrayBuffer()), PIXEL);
});

test('the chosen provider is asked first', async () => {
  const { generateImage } = await start();
  const { got, calls: asked } = await during(() => generateImage('a kite', { provider: 'huggingface' }));
  assert.deepEqual([got.provider, asked], ['huggingface', 'hugging']);
});

test('401: the next provider answers, and Cloudflare is left alone for ten minutes', async () => {
  fake.flux1 = REFUSED;
  const { generateImage, editImage, status } = await start();
  const first = await during(() => generateImage('a kite'));
  assert.deepEqual([first.got.provider, first.calls], ['huggingface', 'flux1 hugging'], 'the other Cloudflare model has the same key');
  assert.equal((await during(() => generateImage('a kite'))).calls, 'hugging');

  const edit = await during(() => assert.rejects(editImage(PHOTO, 'a hat'), { kind: 'key', status: 503 }));
  assert.equal(edit.calls, '', 'the failure is certain, so nobody waits for it');
  const s = await status();
  assert.deepEqual(s.make, { ok: true, providers: ['huggingface'] });
  assert.deepEqual([s.edit.ok, s.edit.kind, s.edit.again], [false, 'key', now + 10 * MINUTE]);

  now += 11 * MINUTE;
  fake.flux1 = works.flux1;
  assert.equal((await during(() => generateImage('a kite'))).calls, 'flux1');
  assert.equal((await editImage(PHOTO, 'a hat')).provider, 'cloudflare');
});

test('403 for a model that was taken away is not a bad key: the other model is asked', async () => {
  fake.flux1 = NO_ACCESS;
  const { generateImage, editImage } = await start();
  const { got, calls: asked } = await during(() => generateImage('a kite'));
  assert.deepEqual([got.provider, got.model, asked], ['cloudflare', '@cf/black-forest-labs/flux-2-klein-4b', 'flux1 flux2']);
  assert.match(log.join('\n'), /model, 403\/5018/);
  assert.equal((await editImage(PHOTO, 'a hat')).provider, 'cloudflare');
});

test('403 without permission, and a wrong account id, are a refused key', async () => {
  for (const no of [cf(403, 10000, 'Authentication error'), cf(404, 7003, 'Could not route to /accounts/x, perhaps your object identifier is invalid?')]) {
    fake.flux2 = no;
    const { editImage } = await start();
    await assert.rejects(editImage(PHOTO, 'a hat'), { kind: 'key' });
  }
});

test('429: a used allowance rests until midnight UTC at the latest, a busy moment does not', async () => {
  now = Date.parse('2027-01-11T23:40:00Z');
  fake.flux2 = USED_UP;
  const used = await start();
  await assert.rejects(used.editImage(PHOTO, 'a hat'), { kind: 'allowance', status: 429 });
  assert.equal((await used.status()).edit.again, Date.parse('2027-01-12T00:00:00Z'));

  fake.flux2 = cf(429, 3040, 'Capacity temporarily exceeded, please try again.');
  const busy = await start();
  await assert.rejects(busy.editImage(PHOTO, 'a hat'), { kind: 'busy', status: 503 });
  assert.equal((await busy.status()).edit.ok, true);
  fake.flux2 = works.flux2;
  assert.equal((await during(() => busy.editImage(PHOTO, 'a hat'))).calls, 'flux2', 'another try is a real try');
});

test('500 and no answer in time: the next one is asked, and the slow one comes last for a moment', async () => {
  for (const no of [() => new Response('<html>', { status: 500 }), hang, () => { throw new TypeError('fetch failed'); }]) {
    fake = { ...works, flux1: no, flux2: no };
    const { generateImage } = await start();
    const first = await during(() => generateImage('a kite'));
    assert.deepEqual([first.got.provider, first.calls], ['huggingface', 'flux1 flux2 hugging']);
    assert.equal((await during(() => generateImage('a kite'))).calls, 'hugging');
    now += MINUTE;
    fake = { ...works };
    assert.equal((await during(() => generateImage('a kite'))).calls, 'flux1');
  }
});

test('a declined picture is not carried to the next provider', async () => {
  fake.flux1 = cf(400, 3030, 'AiError: Input prompt contains NSFW content');
  const { generateImage, status } = await start();
  const { calls: asked } = await during(() => assert.rejects(generateImage('…'), { kind: 'refused', status: 422 }));
  assert.equal(asked, 'flux1');
  assert.equal((await status()).make.ok, true);
});

test('nothing works: the failure that helps most is told', async () => {
  fake = { ...works, flux1: REFUSED, hugging: () => json({ error: 'Model is loading' }, 503) };
  const { generateImage } = await start();
  await assert.rejects(generateImage('a kite'), { kind: 'busy' });
});

test('stopping is not a failure: nothing else is asked', async () => {
  const { generateImage } = await start();
  const stop = new AbortController();
  // while the first one is being asked, whatever the clock says
  fake.flux1 = (init) => { const answer = hang(init); stop.abort(new Error('stopped')); return answer; };
  const { calls: asked } = await during(() => assert.rejects(generateImage('a kite', { signal: stop.signal }), /stopped/));
  assert.equal(asked, 'flux1');
});

// ── Known before anybody asks ──────────────────────────────────

test('status finds a missing model by itself, and asks once for everybody', async () => {
  fake.schema = (_, url) => (url.includes('klein') ? cf(404, 6002, 'Model schema not found')() : works.schema());
  fake.listing = () => json({ inferenceProviderMapping: { 'fal-ai': { status: 'live' } } });
  const { status } = await start();
  const { got, calls: asked } = await during(() => Promise.all(Array.from({ length: 9 }, status)));
  assert.equal(asked.split(' ').sort().join(' '), 'listing schema schema');
  assert.deepEqual(got[8].make, { ok: true, providers: ['cloudflare'] });
  assert.deepEqual([got[8].edit.ok, got[8].edit.kind], [false, 'model']);
});

test('status finds a refused key, and no answer to it stops nothing', async () => {
  fake.schema = REFUSED;
  const refused = (await (await start()).status());
  assert.deepEqual([refused.edit.kind, refused.make.providers], ['key', ['huggingface']]);
  for (const no of [hang, cf(403, 9109, 'Unauthorized'), () => new Response('', { status: 502 })]) {
    fake.schema = no; fake.listing = no;
    const s = await (await start()).status();
    assert.deepEqual([s.make.ok, s.edit.ok], [true, true]);
  }
});

// ── What a visitor reads ───────────────────────────────────────

test('no answer has a key, a setting or the words of a provider in it; the log has the reason', async () => {
  const { postImageGen, postImageEdit, getImageTools } = await import('../../controllers/hf/index.js');
  const app = express().use(express.json()).post('/make', postImageGen).post('/edit', postImageEdit).get('/tools', getImageTools);
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const at = `http://127.0.0.1:${server.address().port}`;
  const send = async (path, body) => {
    const res = await fetch(at + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
  };
  const png = Buffer.alloc(40); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).copy(png); png.write('IHDR', 12); png.writeUInt32BE(64, 16); png.writeUInt32BE(64, 20); png[24] = 8; png[25] = 2;
  const image = `data:image/png;base64,${png.toString('base64')}`;
  try {
    assert.equal((await send('/edit', { image, prompt: 'a hat', strength: 0.7 })).body.data.provider, 'cloudflare');
    for (const bad of ['data:image/svg+xml;base64,PHN2Zz4=', 'https://x.test/a.png', 5]) assert.equal((await send('/edit', { image: bad, prompt: 'a hat' })).status, 400);
    assert.equal((await send('/make', { prompt: { a: 1 } })).status, 400);
    // A model named by the visitor would become part of the address.
    assert.equal((await send('/make', { prompt: 'a kite', model: '../../../../user/tokens' })).status, 200);

    const cases = { key: REFUSED, model: NO_ACCESS, allowance: USED_UP, busy: () => new Response('', { status: 500 }), refused: cf(400, 3030, 'NSFW content'), unknown: cf(400, 5004, 'Invalid data type') };
    for (const [kind, no] of Object.entries(cases)) {
      now += 61 * MINUTE;
      fake = { ...works, flux1: no, flux2: no, hugging: no };
      for (const [path, body] of [['/edit', { image, prompt: 'a hat' }], ['/make', { prompt: 'a kite' }]]) {
        const { status, body: answer } = await send(path, body);
        assert.equal(answer.data.kind, kind, `${path} ${kind}`);
        assert.notEqual(status, 401, 'the site takes a 401 for a locked vault');
        assert.ok(status >= 400);
        assert.doesNotMatch(JSON.stringify(answer), /_TOKEN|_ID\b|_KEY|\.env|cloudflare|auth|neuron|@cf|for-tests|NSFW/i);
        assert.match(answer.message, /^[A-Z].*\.$/);
      }
    }
    const tools = await (await fetch(`${at}/tools`)).json();
    assert.equal(tools.data.edit.ok, true);
    const said = log.join('\n');
    assert.match(said, /key, 401\/10000 Authentication error \[hidden\]/);
    assert.match(said, /model, 403\/5018/);
    assert.doesNotMatch(said, /for-tests/);
  } finally { server.close(); }
});
