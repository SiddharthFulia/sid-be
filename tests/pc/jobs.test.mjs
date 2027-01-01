// From the press of a button to the end of its job, with a made-up PC and a clock the test turns itself.
import '../ownFolder.mjs';
import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createPc } from '../../services/pc/index.js';
import { NAMES, program } from './fakePc.mjs';

const START = Date.UTC(2027, 0, 1), A = { id: 'a'.repeat(32), starter: false }, B = { id: 'b'.repeat(32), starter: false }, S = { id: '5'.repeat(32), starter: true };
beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: START }));
afterEach(() => mock.timers.reset());

function made() {
  const logs = [];
  let id = 0;
  const open = ({ kind, ids, do: verb, mode, say }) => {
    const job = { id: `j${id += 1}`, kind, ids, do: verb, mode, end: null, say }, lines = [];
    const log = { job, lines, line: (l) => { assert.equal(job.end, null, 'nothing is written after the end'); lines.push(l); }, end: (how, more) => { assert.equal(job.end, null, 'a job ends once'); Object.assign(job, { end: how, code: more.code, say: more.say ?? job.say }); } };
    logs.push(log);
    return log;
  };
  const pc = createPc({ open, mono: () => Date.now() - START, wall: () => Date.now() });
  let i = 0;
  const say = (who, { programs = NAMES.map((n) => program(n)), log = [], ...more } = {}) => pc.said(who, { watcher: !who.starter, now: 100, programs, log: log.map((l) => ({ i: (i += 1), at: 100, ...l })), ...more });
  const states = (log) => log.lines.filter((l) => l.step === 'item').map((l) => `${l.id} ${l.state}`);
  const press = (verb, name, mode) => pc.press({ do: verb, program: name, ...(mode && { mode }) });
  return { pc, logs, say, states, press };
}
const refused = (status, code) => (err) => err.status === status && err.code === code && /^[A-Z].*\.$/.test(err.message);

test('when the PC is off nothing is promised, and no job is made', () => {
  const { pc, logs, press, say } = made();
  assert.throws(() => press('start', 'learning'), refused(409, 'PC_OFF'));
  assert.deepEqual([pc.view().on, pc.view().seenAt, pc.view().programs.length], [false, null, 6]);
  say(A);
  assert.equal(pc.view().on, true);
  mock.timers.tick(46_000);
  assert.equal(pc.view().on, false);
  assert.equal(pc.view().seenAt, new Date(START).toISOString());
  assert.throws(() => press('stop', 'learning'), refused(409, 'PC_OFF'));
  assert.equal(logs.length, 0);
});

test('only the words of the lists are an order', () => {
  const { press, say, pc } = made();
  say(A);
  for (const body of [undefined, null, [], 'stop', {}, { do: 'stop' }, { do: 'update', program: 'learning' }, { do: 'start', program: '../evil.py' }, { do: 'start', program: 'Learning' }, { do: 'start', program: ['learning'] }, { do: ['start'], program: 'learning' }, { do: 'start', program: 'learning', mode: '--force' }, { do: 'start', program: 'learning', mode: null }, { do: '__proto__', program: 'constructor' }]) assert.throws(() => pc.press(body), refused(400, 'VALIDATION'), JSON.stringify(body));
  assert.equal(press('start', 'learning').ids[0], 'learning');
});

test('a normal stop: the steps of the PC become lines, its word ends the job', async () => {
  const { pc, logs, press, say, states } = made();
  say(A);
  const waits = pc.orders({ ...A, after: 0 });
  const job = press('stop', 'learning');
  assert.deepEqual([job.kind, job.ids, job.do, job.mode, job.say], ['pc', ['learning'], 'stop', 'normal', 'Stop: Machine learning']);
  const [order] = await waits;
  assert.deepEqual(Object.keys(order).sort(), ['do', 'mode', 'n', 'program', 'until']);
  assert.equal(pc.view().programs.find((p) => p.name === 'learning').job, job.id);
  assert.throws(() => press('start', 'learning'), (err) => refused(409, 'BUSY')(err) && err.more.data.job.id === job.id);
  press('stop', 'sound');
  say(A, { log: ['asked', 'asked', 'finishing', 'kept', 'stopped', 'done'].map((step) => ({ n: order.n, step, program: 'learning' })) });
  assert.deepEqual(logs[0].lines.map((l) => l.step).slice(0, 2), ['affected', 'taken']);
  assert.deepEqual(states(logs[0]), ['learning asked', 'learning finishing', 'learning kept', 'learning stopped', 'learning done']);
  assert.equal(logs[0].job.end, 'done');
  assert.equal(logs[1].job.end, null, 'the other one goes on');
  say(A, { log: [{ n: order.n, step: 'failed' }] });
  mock.timers.tick(600_000);
  assert.equal(logs[0].job.end, 'done', 'what comes later changes nothing');
});

test('force during a normal stop takes its place; twice force is one too many', async () => {
  const { pc, logs, press, say } = made();
  say(A);
  press('stop', 'learning');
  const [first] = await pc.orders({ ...A, after: 0 });
  const waits = pc.orders({ ...A, after: first.n });
  press('stop', 'learning', 'force');
  assert.deepEqual([logs[0].job.end, logs[0].job.code], ['failed', 'FORCED']);
  assert.equal((await waits)[0].mode, 'force');
  assert.throws(() => press('stop', 'learning', 'force'), refused(409, 'BUSY'));
  press('stop', 'sound');
  press('stop', 'downloads', 'force');
  assert.throws(() => press('stop', 'all', 'force'), refused(409, 'BUSY'), 'there is a forced one among them');
});

test('all: one order, the programs tick off one by one, and what is switched off is left out', async () => {
  const { pc, logs, press, say, states } = made();
  say(A, { programs: NAMES.map((n) => program(n, n === 'sentinel' ? { state: 'off' } : {})) });
  assert.throws(() => press('start', 'sentinel'), refused(409, 'SWITCHED_OFF'));
  press('restart', 'all');
  const orders = await pc.orders({ ...A, after: 0 });
  assert.deepEqual(orders.map((o) => [o.do, o.program]), [['restart', 'all']]);
  assert.deepEqual(logs[0].lines[0].items.map((p) => p.id), NAMES.filter((n) => n !== 'sentinel'));
  say(A, { log: [{ n: orders[0].n, step: 'finishing' }, { n: orders[0].n, step: 'stopped', program: 'sound' }, { n: orders[0].n, step: 'done' }] });
  assert.deepEqual(states(logs[0]).slice(0, 2), ['all finishing', 'sound stopped']);
  assert.equal(states(logs[0]).filter((s) => s.endsWith(' done')).length, 5);
  assert.equal(logs[0].job.end, 'done');
});

test('this server ends: every open job says what is known, and nothing new begins', async () => {
  const { pc, logs, press, say } = made();
  say(A);
  const waits = pc.orders({ ...A, after: 0 });
  press('stop', 'learning');
  const [order] = await waits;
  press('stop', 'sound');                                // nobody asks at the moment, so this one is still here
  const died = (log) => log.lines.findLast((l) => l.died).died;
  const before = logs.map(died);                         // what the next server finds when this one is ended by force
  pc.close();
  assert.deepEqual(logs.map((l) => [l.job.end, l.job.code]), [['failed', 'RESTARTED'], ['failed', 'RESTARTED']]);
  assert.match(logs[0].job.say, /after the order had gone out.*never heard how it ended/);
  assert.match(logs[1].job.say, /before the order went out.*nothing was done.*press again/);
  assert.deepEqual(before, logs.map((l) => l.job.say), 'by force it says the same');
  assert.deepEqual(await pc.orders({ ...A, after: order.n }), [], 'and what it says is not done does not go out any more');
  say(A, { log: [{ n: order.n, step: 'done' }] });
  assert.equal(logs[0].job.end, 'failed', 'a word that comes too late changes nothing');
  assert.throws(() => press('start', 'sound'), refused(503, 'RESTARTING'));
  assert.equal(logs.length, 2);
});

test('nobody fetches it: nothing was done, and the log says so', () => {
  const { logs, press, say } = made();
  say(A);
  press('start', 'sound');
  mock.timers.tick(60_001);
  assert.deepEqual([logs[0].job.end, logs[0].job.code], ['failed', 'NOT_TAKEN']);
  assert.match(logs[0].job.say, /nothing was done/);
});

test('taken, and then silence: the log does not claim to know', async () => {
  const { pc, logs, press, say } = made();
  say(A);
  press('start', 'sound');
  const [order] = await pc.orders({ ...A, after: 0 });
  mock.timers.tick(200_000);
  say(A, { log: [{ n: order.n, step: 'asked' }] });
  mock.timers.tick(200_000);
  assert.equal(logs[0].job.end, null, 'every word gives it time again');
  mock.timers.tick(101_000);
  assert.deepEqual([logs[0].job.end, logs[0].job.code], ['failed', 'NO_WORD']);
  say(A);
  assert.equal(press('start', 'sound').end, null, 'and the button works again');
});

test('the window on the PC is closed in the middle of an order', async () => {
  const { pc, logs, press, say } = made();
  say(A);
  press('stop', 'learning');
  press('stop', 'sound');
  const orders = await pc.orders({ ...A, after: 0 });
  assert.equal(orders.length, 2);
  press('start', 'downloads');
  say(B);
  assert.deepEqual(logs.map((l) => l.job.code), ['CLOSED', 'CLOSED', undefined], 'what nobody had taken yet goes to the new one');
  assert.equal((await pc.orders({ ...B, after: 0 }))[0].program, 'downloads');
  assert.equal(await pc.orders({ ...A, after: 0 }), null);
  assert.equal(say(A, { log: [{ n: orders[0].n, step: 'done' }] }), false, 'the old one is not listened to');
});

test('only the small starter listens: it opens the window, and the job ends when that says it runs', async () => {
  const { pc, logs, press, say } = made();
  say(S, { programs: [] });
  assert.deepEqual([pc.view().on, pc.view().watcher, pc.view().programs.every((p) => p.state === 'stopped')], [true, false, true]);
  press('start', 'learning');
  const [order] = await pc.orders({ ...S, after: 0 });
  say(S, { programs: [], log: [{ n: order.n, step: 'handed-over' }], bye: true });
  assert.equal(pc.view().on, false);
  say(A, { programs: [program('learning', { state: 'starting' })] });
  assert.equal(logs[0].job.end, null);
  say(A, { programs: [program('learning', { state: 'waiting', waitsFor: 'card' }), program('sound', { state: 'stopped' })] });
  assert.equal(logs[0].job.end, 'done');
});

test('the same when the word of the starter got lost', async () => {
  const { pc, logs, press, say } = made();
  say(S, { programs: [] });
  press('start', 'sound');
  press('stop', 'learning');
  assert.equal((await pc.orders({ ...S, after: 0 })).length, 2);
  say(A, { programs: [program('sound', { state: 'starting' })] });
  assert.deepEqual(logs.map((l) => l.job.code), [undefined, 'CLOSED'], 'a stop is nothing a starter hands over');
  say(A);
  assert.equal(logs[0].job.end, 'done');
});

test('twenty orders in a minute are enough', async () => {
  const { pc, press, say } = made();
  say(A);
  let after = 0, done = 0;
  const one = async () => { press('start', 'sound'); const [o] = await pc.orders({ ...A, after }); after = o.n; say(A, { log: [{ n: o.n, step: 'done' }] }); done += 1; };
  for (let i = 0; i < 20; i += 1) await one();
  await assert.rejects(one, (err) => refused(429, 'TOO_MANY')(err) && err.more.retryAfterMs > 0 && err.more.retryAfterMs <= 60_000);
  mock.timers.tick(60_001);
  say(A);
  await one();
  assert.equal(done, 21);
});

test('what is at work on the PC stands in the list of everything, and is gone when the PC is off', () => {
  const { pc, say } = made();
  let told = 0;
  const off = pc.onChange(() => { told += 1; });
  say(A, { programs: [program('pictures', { work: [{ kind: 'video', progress: 0.4 }] })] });
  assert.deepEqual(pc.work(), [{ id: 'pc:pictures:1', kind: 'video', label: 'A video on the PC (Pictures and videos)', where: 'pc', startedAt: new Date(START).toISOString(), progress: 0.4, normal: 'goes-on', force: 'goes-on' }]);
  const before = told;
  mock.timers.tick(46_000);
  assert.ok(told > before, 'whoever looks hears that the PC went silent');
  assert.deepEqual(pc.work(), []);
  off();
  const quiet = told;
  say(A, { programs: [] });
  assert.equal(told, quiet);
});
