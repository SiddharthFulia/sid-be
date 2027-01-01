// How much one request may bring (services/limits/bodies.js), on the site's real app: for each
// route in the table exactly as much as it may, and one byte more; and for all others 200 KB.
import { ask, make, root, vault, worker, get } from '../studio/stand.mjs';
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import routes from '../../routes/index.js';
import { AT_ONCE, heldNow, inLine } from '../../services/limits/atOnce.js';
import { LARGE, SMALL, largeBody, smallBodies, workerBody } from '../../services/limits/bodies.js';
import { patchWorkerSession } from '../../controllers/sentinel/index.js';
import { reading } from '../../services/limits/readLarge.js';

const MB = 1024 * 1024;
const TOO_MUCH = 'That is too much for one request. 200 KB is the most.';
let people = 0;
const address = () => { people += 1; return `198.19.${people >> 8}.${people & 255}`; };

const steps = [];
(function walk(router, before) {
  const outer = [...before];
  for (const layer of router.stack) {
    if (layer.route) { for (const method of new Set(layer.route.stack.map((s) => s.method))) steps.push({ method: method.toUpperCase(), path: layer.route.path, steps: [...outer, ...layer.route.stack.filter((s) => s.method === method).map((s) => s.handle)] }); }
    else if (layer.handle?.stack) walk(layer.handle, outer);
    else outer.push(layer.handle);
  }
}(routes, []));

const signed = (id) => { const now = String(Date.now()); return { 'x-timestamp': now, 'x-signature': crypto.createHmac('sha256', 'test-worker').update(`${id}:${now}`).digest('hex') }; };
// The accounts of players take in only what comes from our own page, and their saves from somebody who is logged in.
const page = { origin: 'http://localhost:3170', 'x-player': '1' };
let cookie;
const loggedIn = async () => {
  cookie ??= fetch(`${root()}/player/join`, { method: 'POST', headers: { ...page, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'bodies', name: 'Ada', password: 'quiet otters swim' }) }).then((res) => { assert.equal(res.status, 201); return res.headers.get('set-cookie').split(';')[0]; });
  return { ...page, cookie: await cookie };
};
/** Whoever may send something to that route. */
const allowed = async (at) => (/player/.test(at) ? loggedIn() : /deepfake|agents/.test(at) ? vault : /worker\/sessions/.test(at) ? signed('x') : { 'x-workspace-key': 'w'.repeat(40), 'x-client-key': 'c'.repeat(48) });
/** JSON of exactly so many bytes, with nothing in it that a route knows. */
const filled = (bytes) => `{"nothing":"${'x'.repeat(bytes - 14)}"}`;
const send = async (method, path, headers, body, type = 'application/json') => {
  const res = await fetch(`${root()}${path.replace(/:\w+/g, 'x')}`, { method, headers: { 'x-real-ip': address(), 'content-type': type, ...headers }, body });
  return { http: res.status, ...await res.json().catch(() => ({})) };
};

test('the table and the routes say the same: each reads its body itself, last, and behind something that refuses', () => {
  const own = steps.filter((r) => r.steps.some((s) => s.body));
  assert.deepEqual(own.map((r) => r.steps.find((s) => s.body).body).sort(), Object.keys(LARGE).sort());
  const GUARDS = ['countVisitor', 'limitAssist', 'requireVault', 'requireWorkerHmac', 'countApiCall', 'requirePlayer'];
  for (const { method, path, steps: s } of own) {
    const i = s.findIndex((x) => x.body), at = s[i].body;
    assert.equal(at.replace('/swarm/', '/'), `${method} ${path}`.replace('/swarm/', '/'));
    const after = s.slice(i + 1); assert.equal(after.some((x) => x.name === 'sameOrder'), !LARGE[at].trusted, `${at}: now it is known whether this was ordered before`);
    assert.equal(after.filter((x) => x.name !== 'sameOrder').length, 2, `${at}: the parser, its refusal, the controller`);
    assert.ok(s.slice(0, i).some((x) => GUARDS.includes(x.name)), `${at}: nothing stands in front of it`);
  }
});

for (const [at, { limit, says }] of Object.entries(LARGE)) test(`${at}: ${(limit / MB).toFixed(1)} MB, and not one byte more`, async () => {
  const [method, path] = at.split(' ');
  const headers = await allowed(at), fits = await send(method, path, headers, filled(limit));
  assert.ok(fits.http !== 413 && !/could not be read/.test(fits.message), `${fits.http} ${fits.message}`);
  const no = await send(method, path, headers, filled(limit + 1));
  assert.deepEqual([no.http, no.status, no.code, no.message], [413, false, 'TOO_LARGE', says]);
  // Another spelling of the address, as Express takes it too, is the same route.
  assert.notEqual((await send(method, `${path.replace(/[^/:]+/, (word) => word.toUpperCase())}/`, headers, filled(SMALL + 1))).http, 413);
});

test('every other route that takes something in: 200 KB', async () => {
  const OWN = /^\/(gpu-worker|editor|toolbox|player|ml|algo)\b|^\/(code\/run|games\/(board|like|played)|admin\/care(\/[\w/:]+)?)$/;                    // limits of their own, all of them tested there
  const EDITOR_AND_TOOLS = /^\/(media|projects|renders|jobs|work|help|overlays)\b/;
  const others = steps.filter((r) => /POST|PUT|PATCH/.test(r.method) && !OWN.test(r.path) && !EDITOR_AND_TOOLS.test(r.path) && !r.steps.some((s) => s.body));
  assert.ok(others.length > 60, String(others.length));
  for (const { method, path } of others) {
    // The judge turns a stranger away before anything is read, so there the site's own page is too large.
    const ours = path.startsWith('/judge/');
    if (ours) assert.equal((await send(method, path, {}, filled(SMALL + 1))).http, 403, `${method} ${path}`);
    const no = await send(method, path, ours ? page : {}, filled(SMALL + 1));
    assert.deepEqual([no.http, no.message, no.code], [413, TOO_MUCH, 'TOO_LARGE'], `${method} ${path}`);
  }
  for (const at of ['/mesh/generate', '/tts', '/chess/matches']) assert.notEqual((await send('POST', at, {}, filled(SMALL))).http, 413, at);
  for (const [bytes, status] of [[SMALL, 400], [SMALL + 1, 413]]) assert.equal((await send('POST', '/tts', {}, `a=${'x'.repeat(bytes - 2)}`, 'application/x-www-form-urlencoded')).http, status);
  assert.equal((await send('POST', '/not-there', {}, filled(SMALL + 1))).http, 413);
});

test('the PC sends 50 MB, by the key in its header; nobody else more than 200 KB', async () => {
  const at = '/gpu-worker/audio-progress', fits = (r) => assert.ok(r.http !== 413 && r.http !== 401, `${r.http} ${r.message}`);
  fits(await send('POST', at, worker, filled(50 * MB)));
  assert.deepEqual([await send('POST', at, worker, filled(50 * MB + 1))].map((r) => [r.http, r.message]), [[413, 'That result is too large. 50 MB is the most.']]);
  for (const headers of [{}, { authorization: 'Bearer nonsense' }, vault]) {
    assert.deepEqual([(await send('POST', at, headers, filled(SMALL + 1))).http, (await send('POST', at, headers, filled(SMALL))).http], [413, 401]);
  }
  fits(await send('POST', at, {}, JSON.stringify({ token: 'test-worker', jobId: 'x' })));
});

test('without the signature of the PC no result is read', async () => {
  const at = '/sentinel/worker/sessions/x';
  assert.equal((await send('PATCH', at, { 'x-timestamp': String(Date.now()), 'x-signature': 'no' }, filled(SMALL + 1))).http, 401);
});

test('a large result of the PC: the controller gets what it reads, the rest stays behind', async (t) => {
  const app = express(), at = 'PATCH /sentinel/worker/sessions/:id'; app.patch('/api/sentinel/worker/sessions/:id', largeBody(at), (req, res) => res.json(req.body));
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); }); t.after(() => server.close());
  const patch = async (body) => { const res = await fetch(`http://127.0.0.1:${server.address().port}/api/sentinel/worker/sessions/x`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return [res.status, await res.json()]; };
  const read = { status: 'done', error: null, attempt: 2, recording: { rawUrl: 'a', stats: { faces: [1, 2, { name: 'ü' }] } } }, much = { summary: { tracks: Array.from({ length: 20_000 }, (_, i) => ({ t: i, box: [0.1, 0.2, 0.3, 0.4] })) } };
  assert.ok(JSON.stringify(much).length > 512 * 1024);
  // The names first: to print how 20,000 rows differ from none took 50 GB once, and ended the machine and not the test.
  const [code200, kept] = await patch({ ...much, ...read });
  assert.deepEqual([code200, Object.keys(kept)], [200, Object.keys(read)]); assert.deepEqual(kept, read);
  assert.deepEqual(await patch({ ...read, more: 1 }), [200, { ...read, more: 1 }], 'a small one is left as it is');
  // What the table says is what the controller takes out of it.
  const code = patchWorkerSession.toString(), taken = /const \{([^}]+)\} = req\.body/.exec(code)[1].split(',').map((name) => name.split(':')[0].trim()).sort();
  assert.deepEqual([taken, code.match(/req\.body/g).length], [[...LARGE[at].keeps].sort(), 1]);
});

// What the pages let somebody choose (portfolio src/pages and src/components), as the file itself.
const file = (mb, type = 'image/png') => `data:${type};base64,${Buffer.alloc(mb * MB, 7).toString('base64')}`;
const jpeg = (mb) => { const b = Buffer.alloc(mb * MB, 7); b.set([0xff, 0xd8, 0xff, 0xe0]); return `data:image/jpeg;base64,${b.toString('base64')}`; };
const REAL = {
  'a picture of 25 MB for a video': ['/ai-video/upload-image', () => ({ dataUrl: file(25) })],
  'a photo of 8 MB to make better': ['/image-enhance', () => ({ dataUrl: file(8), prompt: 'a cat walks', engine: 'atelier', workflow: 'sdxl-polish' })],
  'a portrait and a recording of 18 MB each': ['/lipsync', () => ({ portraitDataUrl: file(18), audioDataUrl: file(18, 'audio/mpeg') })],
  'a recording of 25 MB to write down': ['/audio', () => ({ kind: 'stt', model: 'whisper-large-v3', audioDataUrl: file(25, 'audio/mpeg') })],
  'a voice of 8 MB and a song of 16 MB': ['/audio', () => ({ kind: 'voice-sing', model: 'gpt-sovits', prompt: 'la la', referenceAudioDataUrl: file(8, 'audio/mpeg'), melodyAudioDataUrl: file(16, 'audio/mpeg') })],
  'a song of 37 MB to take apart': ['/audio', () => ({ kind: 'separate', model: 'htdemucs', audioDataUrl: file(37, 'audio/mpeg') })],
};
for (const [what, [at, body]] of Object.entries(REAL)) test(`${what} still arrives`, async () => { assert.ok(await make(at, body())); });

test('two pictures of 16 MB arrive for the owner, and a message with a photo of 8 MB and three long documents', async () => {
  const swap = await ask('POST', '/deepfake/generate', vault, { kind: 'face-swap', sourceFaceDataUrl: file(16), targetImageDataUrl: file(16) });
  assert.ok(![400, 413].includes(swap.http), `${swap.http} ${swap.message}`);
  const said = await ask('POST', '/swarm/messages', { 'x-workspace-key': 'm'.repeat(40) }, { message: 'What is this?', imageDataUrl: jpeg(7.99), documents: ['a', 'b', 'c'].map((name) => ({ name, content: '\n"äß'.repeat(15_000) })) });
  assert.ok(said.http !== 413 && !/could not be read/.test(said.message), `${said.http} ${said.message}`);
});

test('whoever is over the limit of an address is told that, and what they send is not read', async () => {
  const ip = { 'x-real-ip': '198.19.99.1' };
  for (let i = 0; i < 15; i += 1) await send('POST', '/lipsync', ip, '{}');
  assert.equal((await send('POST', '/lipsync', ip, filled(51 * MB))).http, 429);
});

test('a body of nothing but brackets is refused, whatever its size', async () => {
  for (const at of ['/tts', '/lipsync', '/summarize']) { const no = await send('POST', at, {}, '['.repeat(SMALL)); assert.deepEqual([no.http, no.message], [400, 'That request could not be read.'], at); }
  assert.equal((await send('POST', '/tts', {}, Buffer.from('{"text":""}', 'utf16le'), 'application/json; charset=utf-16')).http, 400);
});

test('a request that stops in the middle keeps nothing waiting', async () => {
  const { port } = new URL(root());
  await new Promise((done) => { const req = http.request({ port, path: '/api/tts', method: 'POST', headers: { 'content-type': 'application/json', 'content-length': 1000 } }); req.on('error', done); req.on('close', done); req.write('{"te'); setTimeout(() => req.destroy(), 50); });
  assert.equal((await ask('GET', '/health')).http, 200);
  assert.ok(smallBodies.length === 3 && workerBody.length === 2 && await get('/image-tools'));
});

/** Starts a request and leaves its last byte out, so that the server keeps waiting for it. */
const begin = (at, bytes, headers) => {
  const { port } = new URL(root()), body = Buffer.from(filled(bytes));
  const req = http.request({ port, path: `/api${at}`, method: 'POST', headers: { 'content-type': 'application/json', 'content-length': bytes, ...headers } });
  const answer = new Promise((done, fail) => { req.on('error', fail); req.on('response', (res) => { res.resume(); res.on('end', () => done(res.statusCode)); }); });
  req.write(body.subarray(0, -1));
  return { end: () => { req.end(body.subarray(-1)); return answer; }, stop: () => { answer.catch(() => {}); req.destroy(); } };
};
const until = async (is) => { for (let i = 0; i < 200 && !is(); i += 1) await new Promise((r) => { setTimeout(r, 20); }); assert.ok(is(), `${heldNow() / MB} MB are held`); };

// Somebody who leaves the line unread is only noticed when the turn comes, so here the wait is short.
before(() => { AT_ONCE.waitMs = 300; });

test('one visitor has 100 MB on the way at most, everybody together 200 MB, and small things never wait', async () => {
  const [ada, ben, cy, dee] = Array.from({ length: 4 }, () => ({ 'x-real-ip': address() })), big = 45 * MB;
  const first = [ada, ada, ben, ben].map((who) => begin('/audio', big, who));
  await until(() => heldNow() === 4 * big);
  const again = await send('POST', '/audio', ada, filled(big)), other = await send('POST', '/audio', cy, filled(big));
  assert.deepEqual([again.http, again.code, again.message], [429, 'BUSY', 'Too many large files at the same time. Try again in a minute.']);
  assert.deepEqual([other.http, other.code, other.message], [429, 'BUSY', 'Many large files are arriving right now. Try again in a minute.']);
  assert.notEqual((await send('POST', '/audio', dee, filled(AT_ONCE.uncounted))).http, 429, 'a short recording');
  assert.notEqual((await send('POST', '/gpu-worker/audio-progress', worker, filled(big))).http, 429, 'the PC');
  first[3].stop();
  await until(() => heldNow() === 3 * big);
  assert.notEqual((await send('POST', '/audio', cy, filled(big))).http, 429, 'there is room again');
  for (const one of first.slice(0, 3)) assert.equal(await one.end(), 400);
  await until(() => heldNow() === 0);
});

test('two really large ones at a time, one of each visitor, and the others wait for a moment and not longer', async (t) => {
  const { waitMs } = AT_ONCE; t.after(() => { AT_ONCE.waitMs = waitMs; }); AT_ONCE.waitMs = 60_000;
  const people = Array.from({ length: 4 }, () => ({ 'x-real-ip': address() })), big = 20 * MB;
  const [a, a2, b, c, d] = [people[0], people[0], people[1], people[2], people[3]].map((who) => begin('/audio', big, who));
  await until(() => heldNow() === 5 * big && inLine() === 3);
  assert.notEqual((await send('POST', '/audio', { 'x-real-ip': address() }, filled(AT_ONCE.large))).http, 429, 'a picture goes past the line');
  assert.equal(inLine(), 3);
  assert.equal(await a.end(), 400, 'read, and told what is wrong'); await until(() => inLine() === 2);
  c.stop(); b.stop();                    // one leaves the line and one its place: that of the first is only seen when its turn comes
  await until(() => inLine() === 0 && heldNow() === 2 * big);
  assert.equal(await a2.end(), 400); assert.equal(await d.end(), 400);
  await until(() => heldNow() === 0);
  // Two whose last byte doesn't come: the third waits no longer than it is told.
  AT_ONCE.waitMs = 400;
  const slow = people.slice(0, 2).map((who) => begin('/audio', big, who)); await until(() => heldNow() === 2 * big);
  const from = Date.now(); assert.equal((await send('POST', '/audio', people[2], filled(big))).http, 400); assert.ok(Date.now() - from >= 380, 'it did wait');
  for (const one of slow) one.stop();
  await until(() => heldNow() === 0); assert.equal(inLine(), 0);
});

test('a length that nobody announced counts in full', async () => {
  const { port } = new URL(root()), who = { 'x-real-ip': address(), 'content-type': 'application/json' }, all = [];
  for (let i = 0; i < 2; i += 1) { const req = http.request({ port, path: '/api/audio', method: 'POST', headers: { ...who, 'transfer-encoding': 'chunked' } }); req.on('error', () => {}); req.write('{'); all.push(req); }
  await until(() => heldNow() === 100 * MB);
  assert.equal((await send('POST', '/audio', who, filled(MB))).code, 'BUSY');
  for (const req of all) req.destroy();
  await until(() => heldNow() === 0);
});

test('whatever is wrong with a body, the answer is a sentence', async () => {
  const form = 'application/x-www-form-urlencoded', json = 'application/json';
  const wrong = [['{"a":', json], ['{}', `${json}; charset=klingon`], ['{}', json, { 'content-encoding': 'zip' }], ['no', json, { 'content-encoding': 'gzip' }], [Array.from({ length: 2000 }, (_, i) => `a${i}=1`).join('&'), form], [`a${'[b]'.repeat(500)}=1`, form]];
  for (const at of ['/tts', '/lipsync', '/swarm/messages', '/editor/projects', '/toolbox/help', '/code/run', '/games/like', '/gpu-worker/audio-progress']) for (const [body, type, headers] of wrong) {
    const no = await send('POST', at, { 'x-workspace-key': 'w'.repeat(40), 'x-client-key': 'c'.repeat(48), ...headers }, body, type);
    assert.ok(no.http >= 400 && no.http < 500, `${at} ${body.slice(0, 20)}: ${no.http}`);
    assert.doesNotMatch(no.message, /header check|unsupported|parameter|klingon|zip|JSON at|JSON input|depth/i, `${at} ${body.slice(0, 20)}`);
  }
});

test('a body that fills the memory of its thread is refused, read once, and the next one is fine', async (t) => {
  const run = reading.run.bind(reading);
  let asked = 0;
  t.mock.method(reading, 'run', (...job) => { asked += 1; return asked === 1 ? run('notThere').catch(() => { throw Object.assign(new Error('it took too much memory'), { code: 'TOO_MUCH' }); }) : run(...job); });
  const at = 'POST /summarize', [method, path] = at.split(' '), headers = await allowed(at);
  const no = await send(method, path, headers, filled(MB)), fine = await send(method, path, headers, filled(MB));
  assert.deepEqual([no.http, no.message, asked], [413, LARGE[at].says, 2]);
  assert.ok(fine.http !== 413 && fine.http < 500, `${fine.http}`);
});

test('a request that brings nothing gets a sentence from every route too', async () => {
  const RAW = /destructure|undefined|Cannot read|is not a function|not iterable|fetch failed|ECONN|[A-Z]:\\|\/home\/|SQLITE/i, all = steps.filter((r) => /POST|PUT|PATCH/.test(r.method));
  assert.ok(all.length > 100, String(all.length));
  const raw = [];
  for (const { method, path } of all) {
    const no = await fetch(`${root()}${path.replace(/:\w+/g, 'x')}`, { method, headers: { 'x-real-ip': address(), 'x-workspace-key': 'w'.repeat(40), 'x-client-key': 'c'.repeat(48) } }).then((r) => r.text());
    if (RAW.test(no)) raw.push(`${method} ${path}: ${no.slice(0, 200)}`);
  }
  assert.deepEqual(raw, []);
});
