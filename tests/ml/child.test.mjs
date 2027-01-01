// What a training can do wrong, and that the server doesn't feel it: too much memory of either kind, a process that
// dies, one that never ends, numbers that run away, code out of texts, a look at files. And what the process gets to know.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

Object.assign(process.env, { ML_SERVER_RUN_MS: '8000', ML_SCORE_MS: '4000' });
const { browser, close, lanes, log, second, until } = await import('./stand.mjs');
const { startChild } = await import('../../services/ml/child.js');

after(close);
const ENDS = { heap: 'MEMORY', buffers: 'MEMORY', deafHeap: 'MEMORY', deafBuffers: 'MEMORY', throw: 'FAILED', crash: 'FAILED', late: 'FAILED', nan: 'BAD_NUMBERS', code: 'FAILED', read: 'FAILED', hang: 'TIMEOUT' };

for (const [way, code] of Object.entries(ENDS)) test(`${way}: ends as ${code}, with a sentence, and the next run trains`, async () => {
  const me = browser(), { id } = await me.order({ model: 'test-bad', way, params: { mb: 700 } });
  let slowest = 0;
  const end = await until('its end', async () => { const t = performance.now(), r = await me.run(id); slowest = Math.max(slowest, performance.now() - t); return r.finishedAt ? r : null; }, 50_000);
  assert.deepEqual([end.status, end.code, end.modelId], ['failed', code, null]);
  assert.ok(end.error.length > 20 && !/4711|row 17|test-bad|[\\/]/.test(end.error), end.error);
  if (code === 'MEMORY') assert.ok(end.memory < 320 * 1024 * 1024, `${end.memory}`);
  assert.ok(slowest < 1500, `the API was silent for ${slowest} ms`);
  assert.equal(lanes.server.working, null);
});
test('after all of that the next one trains, and nothing of them stands in the log', async () => {
  const me = browser();
  assert.equal((await me.ends((await me.slow({ steps: 3, ms: 1 })).id)).status, 'done');
  // With NODE_ENV test the reason is logged for whoever writes a model. On the live server it is not.
  assert.ok(!log.filter((line) => !/Machine learning: Error|Machine learning: EvalError/.test(line)).some((line) => /4711|row 17/.test(line)));
});
test('a model that is too large to keep: the scores stay, and it says so', async () => {
  const me = browser(), { id } = await me.order({ model: 'test-bad', way: 'largeState', params: { mb: 9 } }), ears = me.listen(id), run = await me.ends(id);
  await ears.done;
  assert.deepEqual([run.status, run.modelId, ears.events.at(-1).notKept], ['done', null, 'TOO_LARGE']);
  assert.deepEqual([(await me.get(`/runs/${id}/model`)).http, (await me.get(`/runs/${id}/model`)).code], [409, 'NO_RESULT']);
});

test('the process has the lowest priority, none of the secrets, and may read nothing but this section', async () => {
  const other = await second({ env: { ML_GIVES_WAY: 'yes' } }), me = browser({ base: other.base }), run = await me.order({ model: 'test-bad', way: 'hang' }), pid = await other.child();
  await until('it works', async () => (await me.run(run.id)).startedAt);
  assert.equal(os.getPriority(pid), os.constants.priority.PRIORITY_LOW);
  await other.kill();
  const probe = fileURLToPath(new URL('./probe.mjs', import.meta.url)), child = startChild();
  try {
    const flags = child.spawnargs.filter((a) => a.startsWith('--')), env = {};
    assert.ok(flags.includes('--max-old-space-size=220') && flags.includes('--disallow-code-generation-from-strings'));
    // The same flags and the same environment, with a script that says what it sees.
    const seen = await new Promise((resolve, reject) => {
      const p = spawn(process.execPath, [...flags, `--allow-fs-read=${probe}`, probe, fileURLToPath(new URL('../../.env', import.meta.url)), fileURLToPath(new URL('../../package.json', import.meta.url))], { env: { NODE_ENV: 'test', SystemRoot: process.env.SystemRoot }, windowsHide: true });
      let text = ''; p.stdout.on('data', (t) => { text += t; }); p.stderr.on('data', (t) => { text += t; }); p.on('exit', () => { try { resolve(JSON.parse(text)); } catch { reject(new Error(text)); } });
    });
    Object.assign(env, seen.env);
    assert.deepEqual([seen.secret, seen.folder, seen.write, seen.spawn, seen.eval], ['ERR_ACCESS_DENIED', 'ERR_ACCESS_DENIED', 'ERR_ACCESS_DENIED', 'ERR_ACCESS_DENIED', 'EvalError']);
    assert.equal(seen.allowed, true);
    assert.ok(!Object.keys(env).some((k) => /KEY|TOKEN|PASSWORD|SECRET|URL/i.test(k)), Object.keys(env).join());
  } finally { child.kill('SIGKILL'); }
});

test('a server that is too busy to begin: once more, and then it says so and not that the run was too long', async () => {
  const other = await second({ env: { ML_START_MS: '20' } }), me = browser({ base: other.base }), run = await me.slow({ steps: 1 }), ears = me.listen(run.id), end = await me.ends(run.id);
  assert.deepEqual([end.status, end.code], ['failed', 'BUSY']);
  await ears.done;
  assert.deepEqual(ears.of('queued').map((e) => e.why), ['new', 'busy']);
  await other.stop();
});

// At once: then the child has hardly begun, and under Linux it never sees its server as its parent.
for (const [ML_GIVES_WAY, when] of [['no', 'in the middle of it'], ['yes', 'in the middle of it'], ['yes', 'at once']]) test(`nobody trains on for a server that is gone, ${when}${ML_GIVES_WAY === 'yes' ? ', with the lowest priority' : ''}`, async () => {
  const other = await second({ env: { ML_GIVES_WAY } }), me = browser({ base: other.base }), { id } = await me.order({ model: 'test-bad', way: 'hang' });
  const child = await other.child();
  if (when !== 'at once') await until('it is in the middle of it', async () => (await me.run(id)).startedAt);
  await other.kill();
  await until('the child is gone too', () => { try { process.kill(child, 0); return false; } catch { return true; } }, 30_000);
});
