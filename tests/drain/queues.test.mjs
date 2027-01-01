// The consumer of the messages and the worker of the editor: they begin nothing new before a restart,
// end what they can, and the next one has the rest at once.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { job, sleep, startSmall } from './small.mjs';

const CONSUMER = 'sid-be-consumer', EDITOR = 'sid-be-editor';
let S;
before(async () => {
  S = await startSmall({ port: 4174, env: { CARE_WAIT_MS: '6000' } });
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
  S.drain(name, 30_000);
  await S.until('no one listens', () => S.broker.consumers('agent_runs') === 0);
  const second = await say('hello');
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
  assert.ok(ms < 6000, `${ms} ms`);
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
  assert.deepEqual(states(name, item.id), ['kept', 'picked-up', 'done']);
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
