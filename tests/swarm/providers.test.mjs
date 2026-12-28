import test from 'node:test';
import assert from 'node:assert/strict';
import { startStack, quit } from './stack.mjs';

const stack = await startStack();
test.after(() => stack.close());

test('image tool, broken tool arguments and lane fallback', async () => {
  const p = stack.person();
  const pic = await p.watch((await p.say('picture of a kite')).run.runId);
  assert.match(pic.events.find((e) => e.type === 'image.created').url, /cloudinary/);
  assert.match(pic.events.at(-1).message.imageUrl, /cloudinary/);
  assert.equal((await p.watch((await p.say('badjson test')).run.runId)).events.at(-1).message.content, 'Recovered.');
  assert.match((await p.watch((await p.say('flaky lane')).run.runId)).events.at(-1).message.content, /flaky lane/);
  const bad = (await p.watch((await p.say('broken models')).run.runId)).events.at(-1);
  assert.equal(bad.type, 'run.failed'); assert.doesNotMatch(bad.message, /boom|500/);
});

test('busy models: the run waits in the retry queue and continues', async () => {
  await quit(stack.consumer);
  await stack.startConsumer({ FAKE_BUSY_MS: '6000' });
  const p = stack.person();
  const { run } = await p.say('busy models');
  const { events } = await p.watch(run.runId);
  const waiting = events.find((e) => e.type === 'run.waiting');
  assert.ok(waiting.retryInMs > 0);
  assert.equal(events.at(-1).type, 'run.done');
  assert.equal(stack.broker.depth('agent_runs_retry'), 0);
});
