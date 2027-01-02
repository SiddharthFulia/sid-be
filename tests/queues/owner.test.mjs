// The owner's buttons and view (services/queues/README.md).
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { person, sleep, stand, vault } from './stand.mjs';

let s, people = 0;
before(async () => { s = await stand('owner'); await s.until('the queues', () => s.broker.queues.has('ml_queue')); }, { timeout: 90_000 });
after(() => s?.close());
const WORDS = 'violet-walrus-3391';
const mesh = async () => { people += 1; const r = await s.call('POST', '/api/mesh/generate', { prompt: `a boat ${WORDS}`, model: 'shap-e' }, { 'x-real-ip': `203.0.113.${people}`, 'x-client-key': person(people) }); assert.equal(r.code, 200, r.text); return r.data.jobId; };
const claim = async (jobId, worker) => (await s.pc('POST', '/claim', { queue: 'mesh_queue', jobId, worker })).data;
const line = (id) => s.db.prepare('SELECT * FROM messages WHERE key = ?').get(id);
const job = (id) => s.db.prepare('SELECT * FROM mesh_jobs WHERE jobId = ?').get(id);
const empty = (queue, head = vault()) => s.call('POST', `/api/admin/queues/lines/${queue}/empty`, {}, head);
const press = (id, what, head = vault()) => s.call('POST', `/api/admin/queues/messages/${line(id).id}/${what}`, {}, head);

test('N6 without the owner\'s key: nothing is shown and nothing is done', async () => {
  const id = await mesh(); await s.until('the broker has it', () => line(id).due === null); const before = JSON.stringify(line(id));
  for (const head of [{}, { authorization: 'Bearer x' }, { 'x-client-key': person(people) }, { authorization: 'Bearer made-up-worker-token' }]) {
    for (const url of ['/lines', '/messages', '/live']) { const r = await s.call('GET', `/api/admin/queues${url}`, undefined, head); assert.ok([401, 403].includes(r.code), `${url} ${r.code}`); assert.ok(!r.text.includes(id)); }
    for (const what of ['again', 'out']) assert.ok([401, 403].includes((await press(id, what, head)).code));
    assert.ok([401, 403].includes((await empty('mesh', head)).code)); assert.ok([401, 403].includes((await s.call('POST', '/api/admin/queues/purge', { queue: 'mesh_queue' }, head)).code));
  }
  assert.equal(JSON.stringify(line(id)), before);
});
test('N1 try again, pressed five times at once: one more attempt, one message, and its bytes are new', async () => {
  const id = await mesh(), a = await claim(id, 'w1');
  await s.pc('POST', '/mesh-failed', { jobId: id, error: 'it broke', attempt: a.attempt });
  const bytes = () => s.broker.seen.filter((m) => m.name === 'mesh_queue' && Buffer.from(m.content, 'base64').includes(id)).map((m) => m.content), was = bytes();
  const all = await Promise.all(Array.from({ length: 5 }, () => press(id, 'again')));
  assert.deepEqual(all.map((r) => r.code).sort(), [200, 409, 409, 409, 409]);
  assert.equal(line(id).state, 'queued'); assert.equal(job(id).status, 'queued'); assert.equal(job(id).error, null);
  await s.until('the message', () => bytes().length > was.length);
  await sleep(1000); assert.equal(bytes().length, was.length + 1); assert.equal(new Set(bytes()).size, bytes().length, 'the PC throws away what has the same bytes');
  const b = await claim(id, 'w1'); assert.equal(b.claim, 'taken'); assert.equal(b.attempt, a.attempt + 1);
  assert.equal((await press(id, 'again')).code, 409, 'not while it is at work');
  await s.pc('POST', '/mesh-complete', { jobId: id, glbUrl: 'https://x.test/a.glb', attempt: b.attempt });
  assert.equal((await press(id, 'again')).code, 409, 'nor when it is finished'); assert.equal(job(id).status, 'completed');
});
test('N2 taken out while it is at work: its result is not taken, and both tables say so', async () => {
  const id = await mesh(), a = await claim(id, 'w1');
  assert.equal((await press(id, 'out')).code, 200);
  const r = await s.pc('POST', '/mesh-complete', { jobId: id, glbUrl: 'https://x.test/late.glb', attempt: a.attempt });
  assert.equal(r.data.taken, false); assert.equal(line(id).state, 'stopped'); assert.notEqual(job(id).status, 'completed'); assert.equal(job(id).glbUrl, null);
  assert.equal((await s.pc('POST', '/mesh-progress', { jobId: id, message: 'on', attempt: a.attempt })).data.over, true);
  assert.equal((await claim(id, 'w2')).why, 'stopped');
});
test('N2 an answer of the agents that is taken out stops, and stays stopped', async () => {
  const head = { 'x-workspace-key': person(800), 'x-real-ip': '198.51.100.80' };
  const r = await s.call('POST', '/api/swarm/messages', { text: 'slow please' }, head), id = r.data.run.runId, run = () => s.db.prepare('SELECT * FROM swarm_runs WHERE runId = ?').get(id);
  await s.until('the work', () => run().status === 'running' && run().partial.length > 20);
  const list = () => s.call('GET', `/api/admin/queues/messages?queue=agents&q=${id}`, undefined, vault()).then((a) => a.data.items[0]), was = await list();
  assert.deepEqual([was.own, was.state, was.can, was.job], [true, 'processing', ['out'], id]);
  assert.equal((await s.call('POST', `/api/admin/queues/messages/${was.id}/out`, {}, vault())).code, 200);
  await s.until('its end', () => run().status === 'stopped'); assert.deepEqual([(await list()).state, (await list()).can], ['stopped', []]);
  assert.equal((await s.call('POST', `/api/admin/queues/messages/${was.id}/out`, {}, vault())).code, 409);
});
const sent = (ids) => s.until('the broker has them', () => ids.every((id) => line(id).due === null));
const waits = (queue) => s.db.prepare("SELECT count(*) FROM messages WHERE queue = ? AND state = 'queued'").pluck().get(queue);
test('N7 a line is emptied: what waits is over in both tables and at the broker, what is at work and the other lines go on', async () => {
  const busy = await mesh(), a = await claim(busy, 'w1'), ids = [await mesh(), await mesh()], who = person(people);
  const song = (await s.call('POST', '/api/audio', { kind: 'music', prompt: 'a song', duration: 5 }, { 'x-real-ip': '203.0.113.250', 'x-client-key': person(900) })).data.jobId; await sent([...ids, song]);
  s.broker.inject('mesh_queue', { jobId: 'ordered-before-there-were-rows' });
  const n = waits('mesh'), there = s.broker.depth('mesh_queue'), r = await empty('mesh'); assert.ok(n >= 2 && there > n, `${n} ${there}`);
  assert.deepEqual([r.code, r.data.out, r.data.left, r.data.removed], [200, n, 0, there], r.text);
  assert.deepEqual([r.data.line.queue, r.data.line.waiting, r.data.line.working >= 1, r.data.line.can], ['mesh', 0, true, ['empty']]);
  assert.equal(s.broker.depth('mesh_queue'), 0);
  for (const id of ids) { assert.equal(line(id).state, 'stopped'); assert.equal(job(id).status, 'failed'); assert.match(job(id).error, /took this out of the line/); assert.equal((await claim(id, 'w2')).why, 'stopped'); }
  const { data: log } = await s.call('GET', `/api/orders/mesh/${ids[1]}/log`, undefined, { 'x-client-key': who }); assert.deepEqual([log.state, log.end, log.lines.at(-1).step], ['stopped', true, 'stopped']);
  assert.equal(line(song).state, 'queued'); assert.ok(s.broker.waiting('audio_queue').some((m) => m.jobId === song));
  assert.equal(line(busy).state, 'processing'); await s.pc('POST', '/mesh-complete', { jobId: busy, glbUrl: 'https://x.test/b.glb', attempt: a.attempt }); assert.equal(job(busy).status, 'completed');
  assert.equal((await empty('mesh')).data.out, 0, 'pressed twice');
  assert.equal((await press(ids[0], 'again')).code, 200, 'one of them can go into the line once more'); await sent([ids[0]]);
  assert.ok(s.broker.waiting('mesh_queue').some((m) => m.jobId === ids[0]));
});
test('N7 ordered while the line is emptied: the order is taken out, or it is whole. None without its message', async () => {
  await mesh(); s.broker.once('purgeQueue', () => true, 'later');
  const pressed = empty('mesh'), ids = await Promise.all(Array.from({ length: 24 }, (_, i) => sleep(i * 15).then(mesh))); assert.equal((await pressed).code, 200); await sent(ids);
  const there = new Set(s.broker.waiting('mesh_queue').map((m) => m.jobId)), whole = ids.filter((id) => line(id).state === 'queued');
  assert.ok(whole.length >= 5, `only ${whole.length} came after it`);
  for (const id of ids) { const on = line(id).state === 'queued'; assert.equal(job(id).status, on ? 'queued' : 'failed'); if (on) assert.ok(there.has(id), 'it waits, and nobody would ever hear of it'); }
});
test('N7 the broker doesn\'t answer: the orders are out all the same, and new ones are sent', async () => {
  const id = await mesh(); await sent([id]); const off = s.broker.on('purgeQueue', () => 'swallow'), r = await empty('mesh'); off();
  assert.deepEqual([r.code, r.data.removed, line(id).state], [200, null, 'stopped']); await sent([await mesh()]);
}, { timeout: 40_000 });
test('N7 the button of the page before this does the same for its queue', async () => {
  const id = await mesh(); await sent([id]); const r = await s.call('POST', '/api/admin/queues/purge', { queue: 'mesh_queue' }, vault());
  assert.equal(r.code, 200); assert.ok(r.data.purged >= 1); assert.deepEqual([line(id).state, job(id).status, s.broker.depth('mesh_queue')], ['stopped', 'failed', 0]);
});
test('N7 the answers of the agents that wait are stopped, the one at work goes on', async () => {
  const head = { 'x-workspace-key': person(801), 'x-real-ip': '198.51.100.81' }, one = (chatId) => s.call('POST', '/api/swarm/messages', { text: 'slow please', ...(chatId && { chatId }) }, head).then((r) => r.data.run);
  const a = await one(), status = (id) => s.db.prepare('SELECT status FROM swarm_runs WHERE runId = ?').pluck().get(id); await s.until('the work', () => status(a.runId) === 'running');
  const b = await one(a.chatId); assert.equal(status(b.runId), 'queued');
  const r = await empty('agents'); assert.deepEqual([r.code, r.data.out, r.data.left], [200, 1, 0], r.text); assert.deepEqual([status(a.runId), status(b.runId)], ['running', 'stopped']);
  assert.equal(s.db.prepare('SELECT stopRequested FROM swarm_runs WHERE runId = ?').pluck().get(a.runId), 0, 'nor is it asked to stop');
});
test('N7 a line that is none, and one that nobody empties from here', async () => {
  for (const name of ['none', 'mesh_queue', 'constructor', '..%2F']) assert.equal((await empty(name)).code, 404, name);
  const r = await empty('export'); assert.deepEqual([r.code, r.json.code], [409, 'NOT_NOW']);
  assert.deepEqual((await s.call('GET', '/api/admin/queues/lines', undefined, vault())).data.lines.filter((l) => !l.can.length).map((l) => l.queue).sort(), ['export', 'learning', 'media', 'program', 'tool']);
});
test('N5 what he sees: what was ordered, and no addresses, no keys and no files', async () => {
  const id = await mesh(), a = await claim(id, 'w1');
  await s.pc('POST', '/mesh-failed', { jobId: id, error: 'Traceback File "C:\\Users\\somebody\\worker.py" https://user:secret@host.test/x?token=abc 10.0.0.7 the card was full', attempt: a.attempt });
  const no = ['203.0.113.', 'secret', 'somebody', 'token=abc', 'kkkkkkkk', '10.0.0.7'];
  for (const url of ['/lines', '/messages', `/messages?q=${id}`, '/messages?state=failed&queue=mesh', `/messages/${line(id).id}`]) {
    const r = await s.call('GET', `/api/admin/queues${url}`, undefined, vault()); assert.equal(r.code, 200, r.text);
    for (const word of no) assert.ok(!r.text.includes(word), `${url} says ${word}: ${r.text.slice(0, 600)}`);
    assert.match(r.headers.get('cache-control') ?? '', /no-store/);
  }
  const { message } = (await s.call('GET', `/api/admin/queues/messages/${line(id).id}`, undefined, vault())).data;
  assert.deepEqual(message.body, { jobId: id, model: 'shap-e' }); assert.deepEqual([message.order.model, message.order.text], ['shap-e', `a boat ${WORDS}`]);
  assert.match(message.error, /the card was full/); assert.deepEqual(message.can, ['again']); assert.ok(message.tookMs >= 0);
  const mine = (await s.call('GET', '/api/admin/queues/lines', undefined, vault())).data.lines.find((l) => l.queue === 'mesh');
  assert.deepEqual(mine.at, ['mesh_queue']); assert.ok(mine.failedToday >= 1); assert.match(mine.lastError.text, /the card was full/); assert.equal(mine.broker, null);
  const { pc } = (await s.call('GET', '/api/admin/queues/lines', undefined, vault())).data;
  assert.deepEqual([mine.kind, pc.on, pc.runs[mine.kind], pc.runs.sound], ['model3d', true, true, false], 'who claims a 3D model is the program for pictures');
  await s.pc('POST', '/claim', { queue: 'audio_queue', jobId: 'none', worker: 'w' });
  assert.equal((await s.call('GET', '/api/admin/queues/lines', undefined, vault())).data.pc.runs.sound, true);
});
test('the pages of the list: each message once, the newest first, also when many came in the same moment', async () => {
  const one = s.db.prepare("INSERT INTO messages (queue, key, state, most, queued_at, finished_at) VALUES ('audio', ?, ?, 3, ?, ?)");
  s.db.transaction(() => { for (let i = 0; i < 130; i++) one.run(`made-up-${i}`, i % 2 ? 'finished' : 'failed', 1_700_000_000_000 + Math.floor(i / 40), 1_700_000_000_500); })();
  const seen = []; let before = '', pages = 0;
  do { const { items, next } = (await s.call('GET', `/api/admin/queues/messages?queue=audio&before=${before}`, undefined, vault())).data; seen.push(...items); before = next; pages += 1; } while (before && pages < 9);
  const made = seen.filter((m) => m.job.startsWith('made-up')); assert.equal(pages, 3);
  assert.equal(made.length, 130); assert.equal(new Set(made.map((m) => m.id)).size, 130); assert.deepEqual(seen.map((m) => m.queuedAt), seen.map((m) => m.queuedAt).sort().reverse());
});
test('strange questions of the view: an answer, never 500', async () => {
  for (const q of ['?queue=nope', '?state=nope', '?before=x', '?before=-1', '?q=%25', "?q='", '?q=' + 'x'.repeat(3000), '?queue=a&queue=b', '?since=x', '?since=-5', '?since=99999999999999']) for (const url of ['/messages', '/lines']) {
    const r = await s.call('GET', `/api/admin/queues${url}${q}`, undefined, vault()); assert.ok(r.code < 500, `${url}${q.slice(0, 30)} ${r.code}`);
  }
  for (const id of ['x', '0', '-1', '99999999', '1e3', '1%20OR%201=1']) for (const what of ['again', 'out']) assert.ok([400, 404].includes((await s.call('POST', `/api/admin/queues/messages/${id}/${what}`, {}, vault())).code), id);
});
test('N4 the view shows the whole, then only what changes', async () => {
  const c = new AbortController(), res = await fetch(`${s.base}/api/admin/queues/live`, { headers: vault(), signal: c.signal }); assert.equal(res.status, 200);
  const got = []; (async () => { let rest = ''; for await (const part of res.body) { rest += Buffer.from(part); const all = rest.split('\n\n'); rest = all.pop(); for (const f of all) { const l = f.split('\n').find((x) => x.startsWith('data:')); if (l) got.push(JSON.parse(l.slice(5))); } } })().catch(() => {});
  await s.until('the whole', () => got[0]?.whole === true); await sleep(2500); const quiet = got.length; await sleep(3000);
  assert.ok(got.length - quiet <= 1, 'nothing is sent while nothing happens');
  const id = await mesh(); await s.until('the new one', () => got.some((g) => g.items?.some((i) => i.job === id && i.state === 'queued')), 5000);
  await claim(id, 'w'); await s.until('its change', () => got.some((g) => g.items?.some((i) => i.job === id && i.state === 'processing')), 5000); c.abort();
});
