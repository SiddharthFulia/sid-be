// The consumer of the messages and the worker of the editor: they begin nothing new before a restart,
// end what they can, and the next one has the rest at once.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { job, sleep, startSmall } from './small.mjs';

const CONSUMER = 'sid-be-consumer', EDITOR = 'sid-be-editor';
let S;
before(async () => {
  S = await startSmall({ port: 4174, env: { CARE_WAIT_MS: '15000', ORDERS_AGAIN_MS: '300' } });
  await S.start(); await S.start(CONSUMER); await S.start(EDITOR);
  await S.until('the consumer', () => S.broker.consumers('agent_runs') === 1);
});
after(() => S?.close());

const run = (runId) => S.db.prepare('SELECT * FROM swarm_runs WHERE runId = ?').get(runId);
const say = async (text) => { const r = await S.call('POST', '/swarm/messages', { text }, { headers: { 'x-workspace-key': randomBytes(24).toString('base64url') } }); assert.equal(r.http, 202, JSON.stringify(r)); return r.data.run?.runId ?? r.data.runId; };
const states = (name, id) => S.log(name).filter((l) => l.step === 'item' && l.id === id).map((l) => l.state);
const settled = (name) => S.until('settled', () => S.log(name).some((l) => l.step === 'settled'));

test('an answer that is being written is finished, one that comes now waits in the queue, and nobody writes two', async () => {
  const name = `chat-${job()}`, first = await say('slow please');
  await S.until('writing', () => run(first).status === 'running');
  const item = (await S.work()).items.find((i) => i.kind === 'chat');
  assert.deepEqual([item.where, item.normal, item.force], ['messages', 'finishes', 'goes-back']);
  S.broker.slowCancel(2000);
  S.drain(name, 30_000);
  await S.until('it has heard the notice', () => S.care(`process-${CONSUMER}.json`).ending);
  const second = await say('hello');                 // comes to the consumer while that is taking its leave
  await S.until('no one listens', () => S.broker.consumers('agent_runs') === 0);
  S.broker.slowCancel(0);
  await S.until('in the queue', () => S.broker.depth('agent_runs') === 1);
  await S.until('nothing left', () => S.care(`process-${CONSUMER}.json`).left === 0);
  assert.deepEqual([run(first).status, run(second).status], ['done', 'queued']);
  assert.deepEqual(states(name, item.id), ['finishing', 'finished']);
  assert.equal((await S.stop(CONSUMER)).code, 0);
  await S.stop(EDITOR); await S.stop();
  await S.start(); await S.start(CONSUMER); await S.start(EDITOR);
  await S.until('answered', () => run(second).status === 'done');
  assert.equal(run(first).attempt, 1);
});

test('a signal without notice: the answer is finished as well', async () => {
  const id = await say('slow please');
  await S.until('writing', () => run(id).status === 'running');
  const { code, ms } = await S.stop(CONSUMER);
  assert.deepEqual([code, run(id).status], [0, 'done']);
  assert.ok(ms < 15_000, `${ms} ms`);       // the answer alone takes 4 to 5 s
  await S.start(CONSUMER);
});

test('by force: the broker has the message again, and the log says picked up and done', async () => {
  const name = `chatforce-${job()}`, id = await say('slow please');
  await S.until('writing', () => run(id).status === 'running');
  const [item] = (await S.affected({ job: name, mode: 'force', names: [CONSUMER] })).filter((i) => i.kind === 'chat');
  await S.kill(CONSUMER);
  await S.start(CONSUMER);
  await S.until('done', () => run(id).status === 'done', 40_000);
  await settled(name);
  // Looked at twice a second: one that was quicker than that is only seen when it is done.
  assert.match(states(name, item.id).join(), /^kept,(picked-up,)?done$/);
});

test('the editor: a job that a dead worker had is free at once, and while a restart is coming none is begun', async () => {
  const add = S.db.prepare("INSERT INTO editor_jobs (lane, kind, refId, status, attempt, owner, leaseUntil, createdAt) VALUES ('media', 'process', ?, ?, ?, ?, ?, ?)");
  const there = (ref) => S.db.prepare('SELECT * FROM editor_jobs WHERE refId = ?').get(ref);
  await S.kill(EDITOR);
  add.run('dead', 'running', 1, 'somebody', Date.now() + 30_000, Date.now());
  await S.start(EDITOR);
  await S.until('taken', () => !there('dead'), 5000);          // its file is gone, so there is nothing to do but to take it out of the line

  S.drain(`editor-${job()}`, 20_000, [EDITOR]);
  await S.until('it ends', () => S.care(`process-${EDITOR}.json`).ending);
  add.run('later', 'queued', 0, null, 0, Date.now());
  await sleep(600);
  assert.equal(there('later')?.status, 'queued');
  assert.equal((await S.stop(EDITOR)).code, 0);
  await S.start(EDITOR);
  await S.until('taken', () => !there('later'), 5000);
});

test('a worker that still lives keeps its jobs', async () => {
  const add = S.db.prepare("INSERT INTO editor_jobs (lane, kind, refId, status, attempt, owner, leaseUntil, createdAt) VALUES ('media', 'process', 'mine', 'running', 1, 'somebody', ?, ?)");
  await S.stop(EDITOR);
  S.writeCare(`process-${EDITOR}.json`, { pid: process.pid, since: new Date().toISOString(), ending: false });
  add.run(Date.now() + 30_000, Date.now());
  await S.start(EDITOR);
  await sleep(600);
  assert.equal(S.db.prepare("SELECT owner FROM editor_jobs WHERE refId = 'mine'").get().owner, 'somebody');
  S.db.exec('DELETE FROM editor_jobs');
});

// What is ordered from the PC. Videos are not among them: the PC asks for those over HTTP as well.
const face = 'https://res.cloudinary.com/clips/face.png';
const PC = {
  image: { queue: 'image_enhance_queue', order: () => S.call('POST', '/image-enhance', { prompt: 'a red chair', type: 't2i', workflow: 'sdxl-t2i', engine: 'atelier' }) },
  lipsync: { queue: 'lipsync_queue', order: () => S.call('POST', '/lipsync', { audioUrl: 'https://res.cloudinary.com/clips/shot.mp4', portraitUrl: face }) },
  audio: { queue: 'audio_queue', order: () => S.call('POST', '/audio', { kind: 'music', prompt: 'calm piano', duration: 5 }) },
  mesh: { queue: 'mesh_queue', order: () => S.call('POST', '/mesh/generate', { prompt: 'a red chair', model: 'shap-e' }) },
};
const lines = () => S.db.prepare("SELECT ref FROM open_work WHERE kind = 'order' ORDER BY ref").all().map((l) => l.ref);
const orderAll = async (names = Object.keys(PC)) => Object.fromEntries(await Promise.all(names.map(async (name) => {
  const r = await PC[name].order(); assert.equal(r.http, 200, JSON.stringify(r));
  return [name, r.data.imageId ?? r.data.jobId];
})));
const sent = (name, id) => S.broker.messages(PC[name].queue).filter((m) => (m.imageId ?? m.jobId) === id).length;

/** The broker goes, and the API has noticed it. Before that a message is on its way and gets its error later. */
const away = async () => {
  const from = S.logs['sid-be'].length, back = await S.broker.away();
  await S.until('the API has noticed', () => /RabbitMQ connect(ion closed| failed)/.test(S.logs['sid-be'].slice(from)));
  return back;
};

test('an order for the PC has a line until the broker has it', async () => {
  const ids = await orderAll();
  for (const [name, id] of Object.entries(ids)) await S.until(name, () => sent(name, id) === 1);
  await S.until('no line is left', () => !lines().length);
});

test('ordered while the broker is away: the owner sees it, and the PC gets each one when the broker is back', async () => {
  const back = await S.broker.away();
  const ids = await orderAll();
  await S.until('written down', () => lines().length === 4);
  const seen = await S.until('on the list', async () => { const o = (await S.work()).items.filter((i) => i.kind === 'order'); return o.length === 4 && o; });
  assert.deepEqual([...new Set(seen.map((i) => `${i.where} ${i.normal} ${i.force}`))], ['api goes-on goes-on']);
  assert.ok(!JSON.stringify(seen).includes(ids.image), 'no number of a job goes out');
  await back();
  for (const [name, id] of Object.entries(ids)) await S.until(name, () => sent(name, id) === 1);
  await S.until('no line is left', () => !lines().length);
  await S.until('off the list', async () => !(await S.work()).items.some((i) => i.kind === 'order'));
  await sleep(700);
  for (const [name, id] of Object.entries(ids)) assert.equal(sent(name, id), 1, `${name} once`);
  assert.doesNotMatch(S.logs[CONSUMER], /sent late/, 'the consumer is connected too, and leaves them to the API');
});

test('ordered while the broker is away, and the server is ended before it comes back: sent by the next one', async () => {
  for (const end of ['stop', 'kill']) {
    const back = await S.broker.away();
    const ids = await orderAll(['image', 'mesh']);
    await S.until('written down', () => lines().length === 2);
    await S[end]();
    await S.start();
    await S.until('both on the list of the next one', async () => (await S.work()).items.filter((i) => i.kind === 'order').length === 2);
    await back();
    for (const [name, id] of Object.entries(ids)) await S.until(`${name} after ${end}`, () => sent(name, id) === 1);
    await S.until('no line is left', () => !lines().length);
  }
});

test('what its visitor has deleted or the PC has begun meanwhile is not sent any more', async () => {
  const back = await S.broker.away(), ids = await orderAll(['image', 'mesh']);
  await S.until('written down', () => lines().length === 2);
  S.db.prepare('DELETE FROM enhanced_images WHERE imageId = ?').run(ids.image);
  S.db.prepare("UPDATE mesh_jobs SET status = 'processing' WHERE jobId = ?").run(ids.mesh);
  await S.until('no line is left', () => !lines().length);
  await back();
  await S.until('connected', () => S.broker.consumers('agent_runs') >= 1);
  await sleep(1500);
  assert.deepEqual([sent('image', ids.image), sent('mesh', ids.mesh)], [0, 0]);
});

test('a download for the PC that can not be sent says so at once, and is not sent later', async () => {
  const back = await away();
  const r = await S.call('POST', '/yt-dl', { url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', format: 'mp3', quality: '192', worker: 'home' });
  assert.notEqual(r.http, 200, JSON.stringify(r));
  assert.deepEqual(lines(), []);
  await back();
});

test('a chat that came without a broker is not forgotten by the restart', async () => {
  const back = await away();
  const id = await say('slow please');
  await S.until('written by the API itself', () => run(id).status === 'running', 15_000);
  await S.stop();
  await back();
  await S.start();
  await S.until('answered', () => run(id).status === 'done', 30_000);
});
