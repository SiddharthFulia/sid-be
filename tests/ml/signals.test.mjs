// A restart as the process manager does it: the server and every process below it get a signal at the same moment. A
// training with a large file must not die of it. It gives back what it has learned, and goes on after the restart.
//
// Windows has no such signals, there this file does nothing. By itself: node --test tests/ml/signals.test.mjs
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const skip = process.platform === 'win32' && 'no signals on Windows';
Object.assign(process.env, { ML_PIECE_LATE_MS: '4000', ML_PIECE_FIRST_MS: '3000', ML_AWAY_MS: '3000', ML_KEEP_MS: '60000', ML_FEED_MS: '400' });
const { browser, close, second, sleep, until } = await import('./stand.mjs');
const { feeder, madeFile, order, same } = await import('./file.mjs');

after(close);
// The number of the training's process is asked for right before each signal: its server lives and has it at work, so it is surely still ours.
const lives = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const begun = async () => {
  const server = await second(), me = browser({ base: server.base }), file = madeFile({ rows: 60_000, size: 2500 }), { id } = await me.order(order(file, { ms: 40 })), f = feeder(me, id, file);
  await until('it has learned', async () => (await me.run(id)).step > 5);
  return { server, me, file, id, f, pid: await server.child() };
};

test('a signal alone does nothing to a training: it goes on, and its model is that of an undisturbed one', { skip }, async () => {
  const { server, me, file, id, pid, f } = await begun(), { step } = await me.run(id);
  for (const signal of ['SIGINT', 'SIGTERM']) { assert.equal(await server.child(), pid); process.kill(pid, signal); await sleep(200); assert.ok(lives(pid), signal); }
  await until('it learns on', async () => (await me.run(id)).step > step + 3);
  const run = await me.ends(id);
  assert.deepEqual([run.status, run.code, run.pauses], ['done', null, 0]);
  await same(me, id, file);
  f.stop();
  await server.stop();
});

for (const signal of ['SIGINT', 'SIGTERM']) test(`a restart with ${signal} for all at once: not one piece is learned twice`, { skip }, async () => {
  const { server, me, file, id, pid, f } = await begun();
  f.stop();
  assert.equal(await server.child(), pid);
  process.kill(pid, signal);                                              // the child hears it, and in the same moment the server ends in order
  await server.stop();
  await until('the training has ended as well', () => !lives(pid));
  const next = await second({ folder: server.folder });
  me.base = next.base;
  // Nothing was kept before (ML_KEEP_MS), so all of it was given back in these seconds.
  const kept = await next.in('return tables().own.prepare("SELECT pass, part FROM keeps").get()');
  assert.ok(kept?.part > 3, JSON.stringify(kept ?? null));
  const g = feeder(me, id, file), run = await me.ends(id);
  assert.deepEqual([run.status, run.code], ['done', null]);
  assert.ok(!g.sent.some((k) => { const [pass, part] = k.split('/').map(Number); return pass === kept.pass && part < kept.part; }));
  await same(me, id, file);
  g.stop();
  await next.stop();
});
