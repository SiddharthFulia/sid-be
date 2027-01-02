// A line of a program must never reach PM2 while the disk is full: PM2 ends when only a part of one fits.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const OLD = { ...process.env };
let free = 1e9, n = 0;
mock.method(fs, 'statfsSync', () => { if (free === null) throw new Error('not there'); return { bavail: free / 4096, bsize: 4096 }; });
const out = [];
for (const how of ['log', 'warn', 'error']) mock.method(console, how, (...args) => { out.push([how, ...args]); });
/** The logger as a program below PM2 gets it, or as one that somebody starts by hand. */
async function fresh(env = { pm_err_log_path: '/home/somebody/.pm2/logs/sid-be-error-0.log' }) {
  for (const name of ['pm_err_log_path', 'PM2_HOME']) delete process.env[name];
  Object.assign(process.env, env);
  out.length = 0; free = 1e9; n += 1;
  return (await import(`../../helpers/logger.js?${n}`)).default;
}
test.after(() => { process.env = OLD; mock.reset(); });

test('with room every line goes out at once, as before', async () => {
  const logger = await fresh();
  logger.info('one'); logger.warn('two', 'more'); logger.error('three', { a: 1 });
  assert.deepEqual(out.map(([how, text, meta]) => [how, text.replace(/^\[[^\]]+\] /, ''), meta]), [['log', 'INFO: one', ''], ['warn', 'WARN: two', 'more'], ['error', 'ERROR: three', { a: 1 }]]);
});

test('without room nothing goes out, and with room again everything does, in order and with its own time', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2027-01-02T00:00:00Z') });
  const logger = await fresh();
  free = 0; logger.error('[judge] ', 'SQLITE_FULL'); t.mock.timers.tick(2000); logger.error('[judge] ', 'SQLITE_FULL'); logger.warn('another');
  t.mock.timers.tick(60_000); assert.equal(out.length, 0, 'not one line');
  free = 1e9; t.mock.timers.tick(2000);
  assert.equal(out.length, 3); assert.match(out[0][1], /the disk was full, 2 lines had to wait$/);
  assert.equal(out[1][1], '[2027-01-02T00:00:00.000Z] ERROR: [judge]  (2 times until 2027-01-02T00:00:02.000Z)'); assert.equal(out[1][2], 'SQLITE_FULL');
  assert.match(out[2][1], /^\[2027-01-02T00:00:02\.000Z\] WARN: another$/);
});

test('a few megabytes are no room either: somebody else may write them full before PM2 writes the line', async () => {
  const logger = await fresh(); free = 8 * 1024 * 1024; logger.info('x'); assert.equal(out.length, 0);
});

test('what waits has an end: two hundred lines, and it says how many are gone', async () => {
  const logger = await fresh(); free = 0;
  for (let i = 0; i < 1000; i += 1) logger.info(`line ${i}`);
  free = 1e9; logger.info('the next');
  assert.equal(out.length, 202); assert.match(out[0][1], /200 lines had to wait, 800 older ones are gone/); assert.match(out[1][1], /line 800$/); assert.match(out.at(-1)[1], /the next$/);
});

test('started by hand, or when the disk tells nothing, every line goes out', async () => {
  const alone = await fresh({}); free = 0; alone.info('by hand'); assert.equal(out.length, 1);
  const home = await fresh({ PM2_HOME: '/home/somebody/.pm2' }); free = 0; home.info('held'); assert.equal(out.length, 0);
  free = null; home.info('nobody knows'); assert.equal(out.length, 3);
});
