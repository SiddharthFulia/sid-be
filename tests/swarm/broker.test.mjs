import test from 'node:test';
import assert from 'node:assert/strict';
import { startStack, sleep, quit } from './stack.mjs';

const stack = await startStack();
test.after(() => stack.close());

test('the broker connection drops mid-answer', async () => {
  const p = stack.person();
  const { run } = await p.say('slow network');
  const watching = p.watch(run.runId);
  await sleep(1_500);
  stack.broker.dropConnections();
  const { events, text } = await watching;
  assert.equal(events.at(-1).type, 'run.done');
  assert.ok(text.length > 100);
  await stack.until('reconnect', () => stack.broker.consumers('agent_runs') === 1);
  assert.equal((await p.watch((await p.say('after the drop')).run.runId)).events.at(-1).type, 'run.done');
});

test('no consumer, then no broker: the API does the work itself', async () => {
  await quit(stack.consumer);
  const p = stack.person();
  assert.equal((await p.watch((await p.say('alone')).run.runId)).events.at(-1).type, 'run.done');
  assert.match(stack.api.log, /no consumer is listening/);
  await stack.broker.close();
  await sleep(300);
  assert.equal((await p.watch((await p.say('swarm alone')).run.runId)).events.at(-1).message.content, 'Final answer from the team.\n\nSources: [Boiling](https://example.org/boil)');
});

test('the API closes promptly with a stream open', async () => {
  const p = stack.person();
  const { run } = await p.say('slow goodbye');
  await p.watch(run.runId, { stopAt: (e, t) => t.length > 20 });
  const watching = p.watch(run.runId).catch(() => {});
  await sleep(200);
  const t = Date.now();
  await quit(stack.api);
  await watching;
  assert.ok(Date.now() - t < 6_000, `took ${Date.now() - t}ms`);
  assert.equal(stack.db.prepare('SELECT status FROM swarm_runs WHERE runId = ?').get(run.runId).status, 'queued');
});
