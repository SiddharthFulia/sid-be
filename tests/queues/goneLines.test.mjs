// More of the rule about programs that are gone: every line, a line in which others wait, the moment between the look and the
// step, a server that starts anew, and films.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, test } from 'node:test';
import { person, sleep, stand, vault } from './stand.mjs';

const SILENT = 9000, LOOK = 500;
let s, people = 0, signs = []; afterEach(async () => { signs.forEach(clearInterval); signs = []; await s?.close(); s = null; });
const begin = async (env = {}) => { s = await stand('gone-lines', { consumer: false, env: { QUEUE_LOOK_MS: String(LOOK), QUEUE_SILENT_MS: String(SILENT), ...env } }); await s.until('the queues', () => s.broker.queues.has('ml_queue')); };
const visitor = () => { people += 1; return { 'x-real-ip': `203.0.113.${people % 250 + 1}`, 'x-client-key': person(people) }; };
const order = async (route, body, id, head = {}) => { const r = await s.call('POST', `/api${route}`, body, { ...visitor(), ...head }); assert.ok(r.code < 300, `${route} ${r.code} ${r.text}`); return String(id(r)); };
const row = (queue, id) => s.db.prepare('SELECT * FROM messages WHERE queue = ? AND key = ?').get(queue, id);
const claim = async (queue, jobId, worker = 'pc.a') => (await s.pc('POST', '/claim', { queue, jobId, worker })).data;
const sign = async (worker, holds, after) => (await s.pc('POST', '/register', { role: 'local', workerId: 'the PC', worker, ...(holds && { holds, after }) })).data;
const lists = async (worker, holds = [], n = 3, after = 0) => { for (let i = 0; i < n; i++) { after = (await sign(worker, holds, after)).now; await sleep(5); } return after; };
const mesh = () => order('/mesh/generate', { prompt: 'a boat', model: 'shap-e' }, (r) => r.data.jobId);
const LINES = {
  image: ['image_enhance_queue', () => order('/image-enhance', { prompt: 'a red chair', type: 't2i', workflow: 'sdxl-t2i', engine: 'atelier' }, (r) => r.data.imageId)],
  mesh: ['mesh_queue', mesh],
  audio: ['audio_queue', () => order('/audio', { kind: 'music', prompt: 'calm piano', duration: 5 }, (r) => r.data.jobId)],
  lipsync: ['lipsync_queue', () => order('/lipsync', { audioUrl: 'https://res.cloudinary.com/clips/shot.mp4', portraitUrl: 'https://res.cloudinary.com/clips/a.png' }, (r) => r.data.jobId)],
  deepfake: ['deepfake_queue', () => order('/deepfake/generate', { kind: 'face-swap', sourceUrl: 'https://res.cloudinary.com/clips/a.png', targetUrl: 'https://res.cloudinary.com/clips/b.png', sourceFaceDataUrl: 'data:image/png;base64,iVBORw0KGgo=', targetImageDataUrl: 'data:image/png;base64,iVBORw0KGgo=' }, (r) => r.data.jobId, vault())],
  download: ['yt_queue', () => order('/yt-dl', { url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', format: 'mp3', quality: '192', worker: 'home' }, (r) => r.data.jobId)],
  room: ['room_queue', async () => { const id = `room_test_${people += 1}`; s.db.prepare("INSERT INTO room_jobs (jobId, status, sourceVideoUrl, sourcePublicId, createdAt) VALUES (?, 'analyzed', 'https://x.test/r.mp4', 'r', ?)").run(id, new Date().toISOString()); return order('/room/render', { jobId: id, pickedItems: [{ id: 'chair' }] }, () => id, vault()); }],
  live: ['live.process', async () => { const head = visitor(), r = await s.call('POST', '/api/sentinel/sessions', { mode: 'upload' }, head), id = r.json.sessionId ?? r.data?.sessionId; assert.ok(id, r.text); const at = path.join(s.home, 'uploads/sentinel', id); fs.mkdirSync(at, { recursive: true }); fs.writeFileSync(path.join(at, 'source.mp4'), 'x'); const go = await s.call('POST', `/api/sentinel/sessions/${id}/start`, { preset: 'fast' }, head); assert.equal(go.code, 200, go.text); return id; }],
};

test('H1 every line: what its program does not have any more goes back, and what is sent is the same as the first time', async () => {
  await begin(); const wrong = [];
  for (const [queue, [at, make]] of Object.entries(LINES)) {
    const was = s.broker.sent(at).length, id = await make(); await s.until(`${queue}: the broker has it`, () => s.broker.depth(at) === 1 && row(queue, id)?.due === null);
    const first = s.broker.sent(at).slice(was), c = await claim(at, queue === 'download' ? Number(id) : id); assert.equal(c.claim, 'taken', queue); s.broker.empty();
    const name = queue === 'live' ? 'pc.a.live' : 'pc.a'; if (queue === 'live') s.db.prepare('UPDATE messages SET worker = ? WHERE key = ?').run(name, id);
    const now = s.broker.sent(at).length; await lists(name);
    await s.until(`${queue}: back and sent`, () => row(queue, id).state === 'queued' && row(queue, id).due === null && s.broker.depth(at) === 1, 12_000).catch((err) => wrong.push(`${queue}: ${JSON.stringify(row(queue, id))} ${err.message.slice(0, 80)}`));
    const again = s.broker.sent(at).slice(now); if (first.length !== 1 || again.length !== 1 || again[0].enqueuedAt === first[0].enqueuedAt || JSON.stringify({ ...again[0], enqueuedAt: 0 }) !== JSON.stringify({ ...first[0], enqueuedAt: 0 })) wrong.push(`${queue}: sent ${again.length} times, ${JSON.stringify(first[0])} and then ${JSON.stringify(again[0])}`);
    const next = await claim(at, queue === 'download' ? Number(id) : id, 'pc.b'); if (next.claim !== 'taken' || next.attempt !== 2) wrong.push(`${queue}: ${JSON.stringify(next)}`);
  }
  assert.deepEqual(wrong, []);
}, { timeout: 180_000 });
test('H2 others wait in the same line, each with its message: the one that is gone goes back all the same', async () => {
  await begin(); const id = await mesh(); await s.until('the message', () => s.broker.depth('mesh_queue') === 1); await claim('mesh_queue', id); s.broker.empty();
  for (let i = 0; i < 3; i++) await mesh(); await s.until('three wait', () => s.broker.depth('mesh_queue') === 3); await lists('pc.a'); await s.until('it is the fourth', () => s.broker.depth('mesh_queue') === 4 && row('mesh', id).state === 'queued', 8000);
}, { timeout: 90_000 });
/** The broker takes two seconds to say how many messages are there, and leaves a mark when it is asked. */
/** A video that next-job has given to pc.a, and then lists without it until it is back in the line. */
const film = () => { const id = `vid_${Date.now()}_${people += 1}`; s.db.prepare("INSERT INTO jobs (videoId, provider, originalProvider, status, prompt, model, attemptCount, createdAt) VALUES (?, 'local', 'local', 'queued', 'p', 'wan-2.2', 0, ?)").run(id, new Date().toISOString()); return id; };
const nextFilm = async () => (await s.pc('GET', '/next-job?role=local&worker=pc.a&has=')).data, isBack = (id) => s.until('it is back', () => row('video', id).state !== 'processing', 8000);
test('a video that its program never heard of, because the answer was lost and it does something else since then: ten times cost nothing', async () => {
  await begin({ QUEUE_LOOK_MS: '150' }); const id = film(), tries = () => s.db.prepare('SELECT attemptCount FROM jobs WHERE videoId = ?').pluck().get(id); let after = (await sign('pc.a', [], 0)).now;
  for (let i = 1; i <= 10; i++) { const got = await nextFilm(); assert.deepEqual([got.jobId, got.attempt], [id, i]); await sleep(5); after = await lists('pc.a', [], 3, after); await isBack(id); assert.equal(row('video', id).state, 'queued', `${i}`); }
  const got = await nextFilm(); assert.equal(tries(), 1, 'its own count as well'); await sign('pc.a', [{ queue: 'video', jobId: id }], after); assert.equal((await s.pc('POST', '/job-complete', { jobId: id, attempt: got.attempt, videoUrl: 'https://x.test/a.mp4', caption: 'a boat' })).data.taken, true); assert.equal(row('video', id).state, 'finished');
}, { timeout: 90_000 });
for (const [what, times, before] of [['it had it, and it does not have it any more: three attempts, as before', 3, (id, after) => sign('pc.a', [{ queue: 'video', jobId: id }], after)], ['its program began anew each time: three attempts, as before', 3, () => sign('pc.a', [], 0)], ['it leaves out what it has for ever: twenty times cost nothing, then its three attempts', 23, null]]) test(`a video that is not in the lists: ${what}`, async () => {
  await begin({ QUEUE_LOOK_MS: '150' }); const id = film(); let after = (await sign('pc.a', [], 0)).now, n = 0;
  for (; n < 30 && row('video', id)?.state !== 'failed'; n++) { const got = await nextFilm(); assert.equal(got?.jobId, id); await sleep(5); if (before) after = (await before(id, after)).now; after = await lists('pc.a', [], 3, after); await isBack(id); }
  assert.equal(n, times); assert.ok(row('video', id).error);
}, { timeout: 90_000 });
const SLOW = { file: 'services/queues/send.js', from: 'there = lane.again ? await countAt(lane.at[0]) : 0;', to: "there = lane.again ? (console.log(`asks for ${queue}`), await new Promise((r) => { setTimeout(r, 2000); }), await countAt(lane.at[0])) : 0;" };
const slow = async (fn) => { const was = process.env.CHECK_BREAK; process.env.CHECK_BREAK = JSON.stringify([SLOW, ...JSON.parse(was ?? '[]')]); try { await fn(); } finally { if (was === undefined) delete process.env.CHECK_BREAK; else process.env.CHECK_BREAK = was; } };
for (const [what, meanwhile, then] of [
  ['its program claims it again', (id) => claim('mesh_queue', id), ['processing', 1]],
  ['its program names it again', (id, after) => sign('pc.a', [{ queue: 'mesh', jobId: id }], after), ['processing', 1]],
  ['its result comes', (id) => s.pc('POST', '/mesh-complete', { jobId: id, attempt: 1, glbUrl: 'https://x.test/1.glb' }), ['finished', 1]],
  ['its program gives it back and another one takes it', async (id) => { await s.pc('POST', '/give-back', { queue: 'mesh', jobId: id, worker: 'pc.a', attempt: 1 }); assert.equal((await claim('mesh_queue', id, 'pc.b')).claim, 'taken'); }, ['processing', 2]],
]) test(`H3 while the broker is asked, ${what}: that counts`, () => slow(async () => {
  await begin(); const id = await mesh(); await s.until('the message', () => s.broker.depth('mesh_queue') === 1); await claim('mesh_queue', id); s.broker.empty();
  const after = await lists('pc.a'); await s.until('the broker is asked', () => s.api.log.includes('asks for mesh'), 8000); await sleep(200); await meanwhile(id, after);
  const stop = setInterval(() => sign('pc.b', [{ queue: 'mesh', jobId: id }], 0).catch(() => {}), 500); signs.push(stop);
  await sleep(3500); assert.deepEqual([row('mesh', id).state, row('mesh', id).attempt], then); if (then[0] === 'processing') assert.equal(s.broker.depth('mesh_queue'), 0, 'and nothing is sent');
}), { timeout: 90_000 });
test('H4 the server starts anew, its programs end meanwhile and come back: their lists are enough', async () => {
  await begin(); const id = await mesh(); await s.until('the message', () => s.broker.depth('mesh_queue') === 1); await claim('mesh_queue', id); const before = (await sign('pc.a', [{ queue: 'mesh', jobId: id }], 0)).now;
  await s.kill(s.api); s.broker.empty(); await s.startApi(); await sign('pc.a', [], before); await sleep(LOOK * 4); assert.equal(row('mesh', id).state, 'processing', 'one list is not two');
  await lists('pc.a', [], 2, (await sign('pc.a', [], 0)).now); await s.until('back in the line', () => row('mesh', id).state === 'queued', 8000);
}, { timeout: 120_000 });
const ask = (worker, has = []) => s.pc('GET', `/next-job?role=local&workerId=${worker}&worker=${worker}&has=${has.join(',')}`).then((r) => r.data ?? null);
test('H5 a film whose program is gone: the next one that asks gets it once, and its job counts the attempt', async () => {
  await begin(); const id = `vid_${Date.now()}`; s.db.prepare("INSERT INTO jobs (videoId, provider, originalProvider, status, prompt, model, attemptCount, createdAt) VALUES (?, 'local', 'local', 'queued', 'p', 'wan-2.2', 0, ?)").run(id, new Date().toISOString());
  assert.equal((await ask('pc.a')).attempt, 1); await lists('pc.a'); await s.until('back in the line', () => row('video', id).state === 'queued', 8000);
  const got = (await Promise.all(['pc.a', 'pc.b', 'pc.c', 'pc.d'].map((w) => ask(w)))).filter(Boolean); assert.equal(got.length, 1); assert.equal(got[0].jobId, id); assert.equal(got[0].attempt, 2);
  const done = (attempt) => s.pc('POST', '/job-complete', { jobId: id, attempt, videoUrl: `https://x.test/${attempt}.mp4`, caption: 'a boat' }); assert.equal((await done(1)).data.taken, false); assert.equal((await done(2)).data.taken, true); assert.equal(s.db.prepare('SELECT videoUrl FROM videos WHERE videoId = ?').pluck().get(id), 'https://x.test/2.mp4');
}, { timeout: 90_000 });
test('H6 given once more by next-job after a lost answer: the lists from before that count no more', async () => {
  await begin(); const id = `vid_${Date.now()}`; s.db.prepare("INSERT INTO jobs (videoId, provider, originalProvider, status, prompt, model, attemptCount, createdAt) VALUES (?, 'local', 'local', 'queued', 'p', 'wan-2.2', 0, ?)").run(id, new Date().toISOString());
  await ask('pc.a'); await sleep(5); const one = await sign('pc.a', [], (await sign('pc.a', [], 0)).now), again = await ask('pc.a'); assert.deepEqual([again.jobId, again.attempt], [id, 1]);
  await sign('pc.a', [], one.now); await sleep(LOOK * 5); assert.equal(row('video', id).state, 'processing'); assert.equal(row('video', id).attempt, 1);
}, { timeout: 90_000 });
