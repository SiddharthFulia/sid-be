// Who works on a job for the PC, and whose result counts (services/queues/README.md).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { TOKEN, person, sleep, stand } from './stand.mjs';

let s, people = 0;
const HOUR = 3_600_000;
before(async () => { s = await stand('claim', { consumer: false }); await s.until('the queues', () => s.broker.queues.has('ml_queue')); }, { timeout: 90_000 });
after(() => s?.close());

const mesh = async () => { people += 1; const r = await s.call('POST', '/api/mesh/generate', { prompt: 'a boat', model: 'shap-e' }, { 'x-real-ip': `203.0.113.${people}`, 'x-client-key': person(people) }); assert.equal(r.code, 200, r.text); return r.data.jobId; };
const claim = (jobId, worker, queue = 'mesh_queue') => s.pc('POST', '/claim', { queue, jobId, worker }).then((r) => ({ ...r.data, code: r.code, text: r.text }));
const job = (id) => s.db.prepare('SELECT status, glbUrl, error FROM mesh_jobs WHERE jobId = ?').get(id);
const line = (id) => s.db.prepare('SELECT * FROM messages WHERE key = ?').get(String(id));
const done = (jobId, attempt, glbUrl = `https://x.test/${attempt}.glb`) => s.pc('POST', '/mesh-complete', { jobId, glbUrl, ...(attempt && { attempt }) });
const failed = (jobId, attempt) => s.pc('POST', '/mesh-failed', { jobId, error: 'it broke', ...(attempt && { attempt }) });
/** Its time is over, and the server has looked. */
async function late(id) {
  s.db.prepare('UPDATE messages SET until = ? WHERE key = ?').run(Date.now() - 1000, String(id));
  await s.until('the look at what is over', () => line(id).state !== 'processing', 40_000);
}
/** Both tables say the same. */
function agree(id, state, status) { assert.equal(line(id).state, state); assert.equal(job(id).status, status); }

test('A1 thirty ask for one job at the same moment: one has it', async () => {
  const id = await mesh(), all = await Promise.all(Array.from({ length: 30 }, (_, i) => claim(id, `w${i}`)));
  assert.deepEqual(all.map((r) => r.claim).sort(), [...Array(29).fill('drop'), 'taken']);
  assert.ok(all.filter((r) => r.claim === 'drop').every((r) => r.why === 'other'));
  agree(id, 'processing', 'processing');
  assert.equal(line(id).attempt, 1);
});
test('M3 the answer was lost and it asks again: yours, the same attempt', async () => {
  const id = await mesh(), a = await claim(id, 'pc.pictures'), b = await claim(id, 'pc.pictures');
  assert.equal(b.claim, 'yours'); assert.equal(b.attempt, a.attempt); assert.equal(line(id).attempt, 1);
});
/** A sign of life of this program, with all that it has. One that has just begun has nothing. */
const has = (worker, ...ids) => s.pc('POST', '/register', { role: 'local', workerId: 'the PC', worker, holds: ids.map((jobId) => ({ queue: 'mesh', jobId })), after: 0 });
// As worker.py does it: it names the order from before its first claim on, asks again until it hears an answer, and asks anew after each cut line.
for (const [what, rounds, asks, ended] of [['20 answers to the claim are lost', 1, 21], ['the line is cut 9 times in the middle, and one answer is lost after each', 10, 2], ['the line is cut 8 times in the middle', 9, 1], ['its program ended once, and then 20 answers are lost', 1, 21, true]]) test(`M3 a bad line costs no attempt: ${what}`, async () => {
  const id = await mesh(), name = 'pc.pictures', heard = []; if (ended) { await claim(id, name); await has(name); }
  for (let round = 0; round < rounds; round++) { for (let i = 0; i < asks; i++) { const { claim: said, attempt } = await claim(id, name); heard.push(`${said} ${attempt}`); if (i % 3 === 0) await has(name, id); } await has(name, id); }
  assert.deepEqual(heard, heard.map((_, i) => (i || ended ? 'yours 1' : 'taken 1'))); assert.equal((await done(id, 1)).data.taken, true); agree(id, 'finished', 'completed');
});
test('M3 its program ends five times: still the same attempt. After that each six starts cost one, and the last one has an end', async () => {
  const id = await mesh(), all = []; for (let i = 0; i < 19; i++) { await has('pc.pictures'); all.push(await claim(id, 'pc.pictures')); }
  const six = (n) => [`taken ${n}`, ...Array(5).fill(`yours ${n}`)]; assert.deepEqual(all.map((r) => `${r.claim} ${r.attempt ?? r.why}`), [...six(1), ...six(2), ...six(3), 'drop failed']);
  assert.deepEqual(Object.keys(JSON.parse(all[1].text).data).sort(), ['attempt', 'claim', 'until']); agree(id, 'failed', 'failed'); assert.ok(job(id).error);
});
test('A3 A4 what is over stays over: a message that comes again is dropped', async () => {
  const good = await mesh(), bad = await mesh();
  const a = await claim(good, 'w'), b = await claim(bad, 'w');
  await done(good, a.attempt); await failed(bad, b.attempt);
  agree(good, 'finished', 'completed'); agree(bad, 'failed', 'failed');
  for (const [id, why] of [[good, 'finished'], [bad, 'failed']]) for (const w of ['w', 'other']) { const r = await claim(id, w); assert.equal(r.claim, 'drop'); assert.equal(r.why, why); }
});
test('B1 B2 B3 an attempt that is over writes nothing any more, whatever it sends', async () => {
  const id = await mesh(), one = await claim(id, 'first');
  await late(id); agree(id, 'queued', 'queued');
  const two = await claim(id, 'second');
  assert.equal(two.claim, 'taken'); assert.equal(two.attempt, one.attempt + 1);
  for (const send of [done, failed]) { const r = await send(id, one.attempt); assert.equal(r.code, 200, r.text); assert.equal(r.data.taken, false); agree(id, 'processing', 'processing'); }
  const p = await s.pc('POST', '/mesh-progress', { jobId: id, message: 'words of the first one', attempt: one.attempt });
  assert.equal(p.data.over, true);
  assert.equal(s.db.prepare('SELECT progressMessage FROM mesh_jobs WHERE jobId = ?').get(id).progressMessage, null, 'B4 not even its progress');
  const r = await done(id, two.attempt, 'https://x.test/good.glb');
  assert.equal(r.data.taken, true); agree(id, 'finished', 'completed');
  for (const [send, n] of [[done, one.attempt], [failed, one.attempt], [failed, two.attempt], [done, two.attempt], [failed, 0], [done, 0]]) { const x = await send(id, n); assert.equal(x.code, 200); assert.equal(x.data.taken, false); }
  assert.equal(job(id).glbUrl, 'https://x.test/good.glb'); assert.equal(job(id).error, null); agree(id, 'finished', 'completed');
});
test('B1 its time was over, but nobody else has begun: the late result is taken', async () => {
  const id = await mesh(), one = await claim(id, 'slow');
  await late(id);
  const r = await done(id, one.attempt);
  assert.equal(r.data.taken, true); agree(id, 'finished', 'completed');
  assert.equal((await claim(id, 'another')).why, 'finished', 'the message that was sent again meanwhile does nothing');
});
test('V9 it is only slow: a sign of life after its time was over puts it back to work', async () => {
  const id = await mesh(), one = await claim(id, 'slow');
  await late(id);
  const p = await s.pc('POST', '/mesh-progress', { jobId: id, message: 'half done', attempt: one.attempt });
  assert.notEqual(p.data.over, true); agree(id, 'processing', 'processing');
});
test('A7 a sign of life moves its time on', async () => {
  const id = await mesh(), one = await claim(id, 'w');
  s.db.prepare('UPDATE messages SET until = ? WHERE key = ?').run(Date.now() + 60_000, id);
  await s.pc('POST', '/mesh-progress', { jobId: id, message: 'on', attempt: one.attempt });
  assert.ok(line(id).until > Date.now() + 5 * HOUR);
});
test('V2 an older program had begun, without a name: whoever asks next gets it', async () => {
  const id = await mesh();
  await s.pc('POST', '/mesh-progress', { jobId: id, message: 'begun by an older one' });
  assert.equal(job(id).status, 'processing');
  const r = await claim(id, 'the.new.one');
  assert.equal(r.claim, 'taken', JSON.stringify(r));
});
test('M2 an older program without an attempt: its result is taken, and a finished job stays finished', async () => {
  const id = await mesh();
  await s.pc('POST', '/mesh-progress', { jobId: id, message: 'begun' });
  await done(id); agree(id, 'finished', 'completed');
  await failed(id); await done(id, 0, 'https://x.test/second.glb');
  agree(id, 'finished', 'completed'); assert.equal(job(id).glbUrl, 'https://x.test/undefined.glb');
});
test('V10 a result without an attempt ends nothing that somebody has claimed', async () => {
  const id = await mesh(), one = await claim(id, 'w');
  const no = await failed(id); assert.equal(no.code, 200); assert.equal(no.data.taken, false); agree(id, 'processing', 'processing');
  const r = await done(id, one.attempt);
  assert.equal(r.data.taken, true); agree(id, 'finished', 'completed');
});
test('give back: the next one begins at once, once, and it costs no attempt', async () => {
  const id = await mesh(); let most = 0;
  for (let i = 0; i < 6; i++) {
    const r = await claim(id, `w${i}`);
    assert.equal(r.claim, 'taken', `after ${i} times given back: ${JSON.stringify(r)}`);
    assert.equal((await s.pc('POST', '/give-back', { queue: 'mesh_queue', jobId: id, worker: `w${i}`, attempt: r.attempt })).data.back, true);
    assert.equal((await s.pc('POST', '/give-back', { queue: 'mesh_queue', jobId: id, worker: `w${i}`, attempt: r.attempt })).data.back, false);
    agree(id, 'queued', 'queued');
    assert.ok(r.attempt > most, 'an attempt has a number of its own'); most = r.attempt;
  }
  const r = await claim(id, 'last');
  assert.equal((await s.pc('POST', '/give-back', { queue: 'mesh_queue', jobId: id, worker: 'w0', attempt: 1 })).data.back, false, 'B6 nobody gives back what another one has');
  agree(id, 'processing', 'processing'); await done(id, r.attempt); agree(id, 'finished', 'completed');
});
test('M8 a visitor can claim nothing and end nothing', async () => {
  const id = await mesh();
  for (const url of ['/claim', '/give-back']) for (const head of [{}, { authorization: 'Bearer wrong' }, { 'x-client-key': person(people) }]) {
    assert.equal((await s.call('POST', `/api/gpu-worker${url}`, { queue: 'mesh_queue', jobId: id, worker: 'w', attempt: 1 }, head)).code, 401);
  }
  agree(id, 'queued', 'queued');
});
test('questions that are none: 400 or NO_JOB, never 500', async () => {
  const id = await mesh();
  for (const body of [{}, null, [], { queue: 'mesh_queue' }, { queue: 'nope', jobId: id, worker: 'w' }, { queue: 'mesh_queue', jobId: id }, { queue: 'mesh_queue', jobId: id, worker: 'a b' }, { queue: 'mesh_queue', jobId: { a: 1 }, worker: 'w' }, { queue: 'mesh_queue', jobId: id, worker: 'w'.repeat(81) }, { queue: '__proto__', jobId: id, worker: 'w' }, { queue: 'constructor', jobId: id, worker: 'w' }]) {
    const r = await s.pc('POST', '/claim', body); assert.ok([400, 401].includes(r.code), `${JSON.stringify(body)} gave ${r.code} ${r.text.slice(0, 100)}`);
  }
  const r = await claim('mesh_gone', 'w'); assert.equal(r.code, 404); assert.match(r.text, /NO_JOB/);
  agree(id, 'queued', 'queued');
});
test('V7 a job from the version before has no row: it is claimed once all the same', async () => {
  const id = await mesh();
  s.db.prepare('DELETE FROM messages WHERE key = ?').run(id);
  const two = await Promise.all([claim(id, 'a'), claim(id, 'b')]);
  assert.deepEqual(two.map((r) => r.claim).sort(), ['drop', 'taken']); agree(id, 'processing', 'processing');
});
const video = (n) => { s.db.prepare("INSERT INTO jobs (videoId, provider, originalProvider, status, prompt, model, attemptCount, createdAt) VALUES (?, 'local', 'local', 'queued', 'p', 'wan-2.2', 0, ?)").run(n, new Date().toISOString()); return n; };
const next = (w) => s.pc('GET', `/next-job?role=local&workerId=${w}`).then((r) => r.data);
const state = (id) => s.db.prepare('SELECT status FROM jobs WHERE videoId = ?').get(id)?.status;
for (const first of ['together', 'next-job first', 'the broker first']) test(`M1 videos: asked for and sent over the broker as well, each goes to one (${first})`, async () => {
  const ids = Array.from({ length: 6 }, (_, i) => video(`vid_${Date.now()}_${i}`));
  // Each by its name. What a program without one has is taken over by the first that gives a name: that is the older version, and it has ended then.
  const asks = (n) => Promise.all(Array.from({ length: n }, (_, i) => s.pc('GET', `/next-job?role=local&workerId=PC&worker=n${i}`).then((r) => r.data && [r.data.jobId, `n${i}`])));
  const claims = (n) => Promise.all(ids.slice(0, n).map((id) => claim(id, 'over.the.broker', 'video_quality_queue').then((r) => r.claim === 'taken' && [id, 'over.the.broker'])));
  const all = first === 'together' ? await Promise.all([asks(12), claims(6)]) : first === 'next-job first' ? [await asks(3), await claims(6)] : [await claims(3), await asks(12)];
  const got = all.flat().filter(Boolean), who = `who got what: ${JSON.stringify(got)}`; assert.equal(got.length, 6, who); assert.equal(new Set(got.map(([id]) => id)).size, 6, who);
  for (const id of ids) await s.pc('POST', '/job-failed', { jobId: id, error: 'x', requeue: false, attempt: 1 });
});
test('M2 a video whose answer was lost is given once more to the one who has it, the same attempt, and to nobody else', async () => {
  const ask = (w, has) => s.pc('GET', `/next-job?role=local&worker=${w}${has === undefined ? '' : `&has=${has}`}`).then((r) => r.data && [r.data.jobId, r.data.attempt]), t = Date.now(), a = video(`vid_${t}_a`);
  assert.deepEqual(await ask('m2.all', ''), [a, 1]);
  const b = video(`vid_${t}_b`), row = () => s.db.prepare('SELECT status, attemptCount FROM jobs WHERE videoId = ?').get(a), was = row();
  assert.deepEqual(await ask('m2.all', ''), [a, 1], 'its answer was lost'); assert.deepEqual(row(), was, 'that counts as no attempt');
  assert.deepEqual(await ask('m2.all', `x,${a}`), [b, 1], 'made, and waits to be sent');
  assert.deepEqual(await ask('m2.all', b), [a, 1]);
  const c = video(`vid_${t}_c`);
  assert.deepEqual(await ask('m2.all'), [c, 1], 'an older one gets the next, as always');
  assert.equal(await ask('other', ''), null); assert.equal(await ask('M2.all', ''), null);
  await s.pc('POST', '/job-failed', { jobId: c, error: 'x', requeue: false, attempt: 1 });
  s.db.prepare('UPDATE messages SET until = 1 WHERE key = ?').run(a); s.db.prepare('DELETE FROM jobs WHERE videoId = ?').run(b);
  assert.equal(await ask('m2.all', ''), null, 'its time is over, it was deleted, it has failed');
  await s.pc('POST', '/job-failed', { jobId: a, error: 'x', requeue: false, attempt: 1 });
});
test('M2 a video that ends the program each time is given up after its attempts, and the next one has its turn', async () => {
  const t = Date.now(), bad = video(`vid_${t}_bad`); await sleep(5); const good = video(`vid_${t}_good`), got = [];
  while (got.at(-1)?.[0] !== good && got.length < 15) { const { data } = await s.pc('GET', '/next-job?role=local&worker=m3.all&has='); got.push([data?.jobId, data?.attempt]); }
  assert.deepEqual(got, [...[1, 1, 1, 2, 2, 2, 3, 3, 3].map((n) => [bad, n]), [good, 1]]);
  const { status, error } = s.db.prepare('SELECT status, error FROM jobs WHERE videoId = ?').get(bad); assert.equal(status, 'failed'); assert.match(error, /begun several times/);
  await s.pc('POST', '/job-failed', { jobId: good, error: 'x', requeue: false, attempt: 1 });
});
/** A sign of a program that lives: it has read the answer to the last one. */
const lives = (worker, after, ...ids) => s.pc('POST', '/register', { role: 'local', workerId: 'the PC', worker, holds: ids.map((jobId) => ({ queue: 'video', jobId })), after }).then((r) => r.data.now);
const asks = (worker) => s.pc('GET', `/next-job?role=local&worker=${worker}&has=`).then((r) => r.data && [r.data.jobId, r.data.attempt]);
test('M2 a video whose answer is lost 29 times costs no attempt and is made. Every tenth time another one goes first', async () => {
  const t = Date.now(), id = video(`vid_${t}_a`); await sleep(5); const other = video(`vid_${t}_b`), got = []; let after = await lives('m6.all', 0);
  for (let i = 0; i < 30; i++) { got.push(await asks('m6.all')); if (i % 2) after = await lives('m6.all', after); }
  assert.deepEqual(got, got.map((_, i) => [i === 10 || i === 20 ? other : id, 1]));
  await lives('m6.all', after, id); assert.equal((await s.pc('POST', '/job-complete', { jobId: id, attempt: 1, videoUrl: 'https://x.test/a.mp4', caption: 'a boat' })).data.taken, true); assert.equal(line(id).state, 'finished');
  await s.pc('POST', '/job-failed', { jobId: other, error: 'x', requeue: false, attempt: 1 });
});
test('M2 a video that ends its program each time is given up, and the program says so itself: its first word knows no time yet', async () => {
  const t = Date.now(), bad = video(`vid_${t}_bad`); await sleep(5); const good = video(`vid_${t}_good`), got = [];
  // Before it ends it was heard once more, without a list of what it was just given.
  while (got.at(-1)?.[0] !== good && got.length < 15) { const now = await lives('m7.all', 0); got.push(await asks('m7.all')); await lives('m7.all', now, ...(got.length % 2 ? [got.at(-1)[0]] : [])); }
  assert.deepEqual(got, [...[1, 1, 1, 2, 2, 2, 3, 3, 3].map((n) => [bad, n]), [good, 1]]); assert.equal(state(bad), 'failed');
  await s.pc('POST', '/job-failed', { jobId: good, error: 'x', requeue: false, attempt: 1 });
});
test('M2 a video whose message comes back each time is given up too, and whoever waits for it hears that', async () => {
  const id = video(`vid_${Date.now()}_back`); let r; for (let i = 0; i < 19; i++) { await has('m4.pictures'); r = await claim(id, 'm4.pictures', 'video_quality_queue'); } assert.deepEqual([r.claim, r.why], ['drop', 'failed']);
  assert.match((await s.until('it stands among the failed ones', () => s.db.prepare('SELECT error FROM failures WHERE videoId = ?').get(id))).error, /begun several times/);
});
test('M2 the same with a program that fetches one ahead: the other video is made, and loses nothing by it', async () => {
  const t = Date.now(), bad = video(`vid_${t}_bad`); await sleep(5); const other = video(`vid_${t}_other`), begun = [], ask = async (has) => (await s.pc('GET', `/next-job?role=local&worker=m4.all&has=${has}`)).data;
  while (begun.length < 15) {
    const first = await ask(''); if (!first) break;
    await ask(first.jobId); begun.push(first.jobId === bad ? 'bad' : 'other');
    if (first.jobId === other) assert.equal((await s.pc('POST', '/job-failed', { jobId: other, error: 'its turn came', requeue: false, attempt: first.attempt })).code, 200);
  }
  const row = (id) => s.db.prepare('SELECT status, error FROM jobs WHERE videoId = ?').get(id);
  assert.deepEqual(begun, ['bad', 'bad', 'bad', 'other', ...Array(5).fill('bad')]);      // its second attempt was given to it ahead of its turn, that counts as one
  assert.match(row(other).error, /its turn came/); assert.equal(row(bad).status, 'failed'); assert.match(row(bad).error, /begun several times/);
});
test('V1 "failed" of a video twice: it goes back into the line once and has its second try', async () => {
  const id = video(`vid_${Date.now()}_f`), one = await next('w');
  assert.equal(one.jobId, id); assert.equal(one.attempt, 1);
  const say = () => s.pc('POST', '/job-failed', { jobId: id, error: 'it broke', requeue: true, attempt: 1 });
  await say(); assert.equal(state(id), 'queued');
  await say(); await say(); assert.equal(state(id), 'queued', 'the same word again changes nothing');
  const two = await next('w'); assert.equal(two?.jobId, id); assert.equal(two.attempt, 2);
  await say(); assert.equal(state(id), 'processing', 'nor does it end the second try');
  await s.pc('POST', '/job-failed', { jobId: id, error: 'x', requeue: false, attempt: 2 }); assert.equal(state(id), 'failed');
});
test('V4 a finished download whose result comes twice keeps its file', async () => {
  people += 1;
  const head = { 'x-real-ip': `203.0.113.${people}`, 'x-client-key': person(people) };
  const r = await s.call('POST', '/api/yt-dl', { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', format: 'mp3', quality: '192' }, head);
  assert.equal(r.code, 200, r.text);
  const id = r.data.jobId, c = await claim(id, 'pc.downloads', 'yt_queue');
  assert.equal(c.claim, 'taken', JSON.stringify(c));
  const send = (text, attempt) => { const f = new FormData(); f.set('title', 'A song'); f.set('file', new Blob([text]), 'A song.mp3'); return fetch(`${s.base}/api/gpu-worker/yt-complete/${id}?attempt=${attempt}`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: f }).then(async (x) => ({ code: x.status, ...(await x.json()) })); };
  const first = await send('the good file', c.attempt); assert.equal(first.code, 200, JSON.stringify(first));
  for (const attempt of [c.attempt, c.attempt, 7]) { const again = await send('a second one', attempt); assert.equal(again.code, 200); assert.equal(again.data.taken, false); }
  const file = s.db.prepare('SELECT filePath FROM yt_jobs WHERE id = ?').get(id).filePath;
  assert.equal(fs.readFileSync(path.resolve(s.home, file), 'utf8'), 'the good file');
  assert.equal(fs.readdirSync(path.dirname(path.resolve(s.home, file))).filter((f) => f.startsWith(`${id}-`)).length, 1, 'and nothing else lies about');
});
test('V11 a job that is deleted takes its message with it, and its late result brings nothing back', async () => {
  const id = await mesh(), c = await claim(id, 'w');
  const r = await s.call('DELETE', `/api/mesh/${id}`, undefined, (await import('./stand.mjs')).vault());
  if (r.code === 404) s.db.prepare('DELETE FROM mesh_jobs WHERE jobId = ?').run(id);
  assert.ok((await done(id, c.attempt)).code < 500);
  assert.equal(job(id), undefined);
  await sleep(17_000);
  assert.ok(!line(id) || ['stopped', 'failed'].includes(line(id).state), `the message says ${line(id)?.state}`);
});
