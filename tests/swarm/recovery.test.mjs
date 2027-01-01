import test from 'node:test';
import assert from 'node:assert/strict';
import { startStack, quit, kill } from './stack.mjs';

const stack = await startStack();
test.after(() => stack.close());

test('a killed consumer loses nothing', async () => {
  const p = stack.person();
  const { run } = await p.say('slow crash');
  await p.watch(run.runId, { stopAt: (e, t) => t.length > 20 });
  await kill(stack.consumer);
  await stack.startConsumer();
  const { events } = await p.watch(run.runId);
  assert.deepEqual(events.filter((e) => e.type === 'run.started').map((e) => e.attempt), [1, 2]);
  assert.equal(events.at(-1).type, 'run.done');
});

// One that ends within a few seconds is finished first (tests/drain/queues.test.mjs), so here the consumer has none to give.
test('a deploy hands the run back without using up an attempt', async () => {
  await quit(stack.consumer);
  await stack.startConsumer({ CARE_WAIT_MS: '0' });
  const p = stack.person();
  const { run } = await p.say('slow deploy');
  await p.watch(run.runId, { stopAt: (e, t) => t.length > 20 });
  await quit(stack.consumer);
  assert.equal(stack.db.prepare('SELECT status FROM swarm_runs WHERE runId = ?').get(run.runId).status, 'queued');
  await stack.startConsumer();
  const { events } = await p.watch(run.runId);
  assert.deepEqual(events.filter((e) => e.type === 'run.started').map((e) => e.attempt), [1, 1]);
  assert.equal(events.at(-1).type, 'run.done');
});

test('unreadable queue messages go to the failed queue', async () => {
  stack.broker.inject('agent_runs', 'not json');
  await stack.until('dead letter', () => stack.broker.depth('agent_runs_failed_queue') === 1);
});
