// From the press of a button to the end of its job, with a made-up PC and a clock the test turns itself.
import '../ownFolder.mjs';
import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createPc } from '../../services/pc/index.js';
import { signs } from '../../services/pc/signs.js';
import { NAMES, program } from './fakePc.mjs';

const START = Date.UTC(2027, 0, 1), KNOWS = ['logs', 'script'];
const A = { id: 'a'.repeat(32), role: 'script', can: KNOWS }, B = { ...A, id: 'b'.repeat(32) }, S = { id: '5'.repeat(32), role: 'starter', can: KNOWS };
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
  const say = (who, { programs = NAMES.map((n) => program(n)), log = [], ...more } = {}) => pc.said(who, { watcher: who.role === 'script', now: 100, programs, log: log.map((l) => ({ i: (i += 1), at: 100, ...l })), ...more });
  const states = (log) => log.lines.filter((l) => l.step === 'item').map((l) => `${l.id} ${l.state}`);
  const press = (verb, name, mode) => pc.press({ do: verb, program: name, ...(mode && { mode }) });
  return { pc, logs, say, states, press };
}
const ordersOf = async (pc, who) => (await pc.orders(who))?.orders ?? null;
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
  const waits = ordersOf(pc, { ...A, after: 0 });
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
  const [first] = await ordersOf(pc, { ...A, after: 0 });
  const waits = ordersOf(pc, { ...A, after: first.n });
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
  const orders = await ordersOf(pc, { ...A, after: 0 });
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
  const waits = ordersOf(pc, { ...A, after: 0 });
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
  assert.deepEqual(await ordersOf(pc, { ...A, after: order.n }), [], 'and what it says is not done does not go out any more');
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
  const [order] = await ordersOf(pc, { ...A, after: 0 });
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
  const orders = await ordersOf(pc, { ...A, after: 0 });
  assert.equal(orders.length, 2);
  press('start', 'downloads');
  say(B);
  assert.deepEqual(logs.map((l) => l.job.code), ['CLOSED', 'CLOSED', undefined], 'what nobody had taken yet goes to the new one');
  assert.equal((await ordersOf(pc, { ...B, after: 0 }))[0].program, 'downloads');
  assert.equal(await ordersOf(pc, { ...A, after: 0 }), null);
  assert.equal(say(A, { log: [{ n: orders[0].n, step: 'done' }] }), false, 'the old one is not listened to');
});

test('only the small starter listens: it opens the window, and the job ends when that says it runs', async () => {
  const { pc, logs, press, say } = made();
  say(S, { programs: [] });
  assert.deepEqual([pc.view().on, pc.view().watcher, pc.view().programs.every((p) => p.state === 'stopped')], [true, false, true]);
  press('start', 'learning');
  const [order] = await ordersOf(pc, { ...S, after: 0 });
  say(S, { programs: [], log: [{ n: order.n, step: 'handed-over' }], bye: true });
  assert.equal(pc.view().on, false);
  say(A, { programs: [program('learning', { state: 'starting' })] });
  assert.equal(logs[0].job.end, null);
  say(A, { programs: [program('learning', { state: 'waiting', waitsFor: 'card' }), program('sound', { state: 'stopped' })] });
  assert.equal(logs[0].job.end, 'done');
});

test('the same when the word of the starter got lost', async () => {
  const { pc, logs, press, say } = made();
  say(S, { programs: [], window: 'none' });
  press('start', 'sound');
  press('stop', 'learning');
  assert.equal((await ordersOf(pc, { ...S, after: 0 })).length, 2);
  say(A, { programs: [program('sound', { state: 'starting' })] });
  assert.deepEqual(logs.map((l) => l.job.end), [null, null]);
  say(A);
  assert.deepEqual(logs.map((l) => l.job.end), ['done', null], 'a stop is nothing a starter hands over, but it is still there and can say how that went');
  say(S, { programs: [], bye: true });
  assert.deepEqual([logs[1].job.end, logs[1].job.code], ['failed', 'CLOSED']);
});

// ── The script as a whole ──
const windowIs = (say, window, more = {}) => say(S, { programs: [], window, ...more });

test('the script is ended in order: it does that itself, and the job is done when the starter sees no window any more', async () => {
  const { pc, logs, press, say, states } = made();
  say(A, { began: 40 });
  windowIs(say, 'open');
  assert.deepEqual(pc.view().script, { state: 'running', since: new Date(START - 60_000).toISOString(), starter: true, job: null });
  const starter = ordersOf(pc, { ...S, after: 0 }), script = ordersOf(pc, { ...A, after: 0 });
  const job = press('stop', 'script');
  assert.equal(job.say, 'Stop: The script');
  const [order] = await script;
  assert.deepEqual([order.do, order.program, order.mode], ['stop', 'script', 'normal']);
  assert.deepEqual([pc.view().script.state, pc.view().script.job, pc.view().programs[0].job], ['stopping', job.id, null]);
  assert.throws(() => press('start', 'sound'), refused(409, 'BUSY'), 'nothing is started in a window that is closing');
  say(A, { log: ['asked', 'finishing', 'closing'].map((step) => ({ n: order.n, step, program: 'script' })) });
  say(A, { programs: [], bye: true });
  mock.timers.tick(3000);
  assert.equal(logs[0].job.end, null, 'its process may still be there');
  windowIs(say, 'none');
  assert.equal(logs[0].job.end, 'done');
  assert.deepEqual(states(logs[0]), ['script asked', 'script finishing', 'script closing', 'script done']);
  assert.deepEqual(pc.view().script, { state: 'stopped', since: new Date(START).toISOString(), starter: true, job: null });
  assert.deepEqual([pc.view().on, pc.view().watcher, pc.view().programs.every((p) => p.state === 'stopped')], [true, false, true]);
  pc.close();
  assert.deepEqual(await starter, [], 'the starter got nothing of it');
});

test('a script that ends right after it began: what the starter saw before it does not count', async () => {
  const { pc, logs, press, say } = made();
  say(A); say(S, { programs: [], window: 'open' });
  say(A, { bye: true }); say(S, { programs: [], window: 'none' });
  assert.equal(pc.view().script.state, 'stopped');
  say(B);                                                            // opened by hand, and the starter looks once a second
  const job = press('stop', 'script');
  const [order] = await ordersOf(pc, { ...B, after: 0 });
  say(B, { log: [{ n: order.n, step: 'closing', program: 'script' }] });
  say(B, { bye: true });
  assert.deepEqual([job.end, pc.view().script.state], [null, 'stopping'], 'its window may still be there');
  say(S, { programs: [], window: 'open' });
  assert.equal(job.end, null);
  say(S, { programs: [], window: 'none' });
  assert.deepEqual([job.end, logs.length, pc.view().script.state], ['done', 1, 'stopped']);
});

test('a restart is done when the new window speaks, not when the old one does', async () => {
  const { pc, logs, press, say } = made();
  say(A);
  windowIs(say, 'open');
  press('restart', 'script');
  const [order] = await ordersOf(pc, { ...A, after: 0 });
  say(A, { log: [{ n: order.n, step: 'closing', program: 'script' }] });
  say(A);
  assert.equal(logs[0].job.end, null);
  say(A, { bye: true });
  windowIs(say, 'none');
  windowIs(say, 'open');
  assert.equal(logs[0].job.end, null);
  say(B, { programs: [program('sound', { state: 'starting' })] });
  assert.equal(logs[0].job.end, 'done');
});

test('at once goes to the starter, overtakes everything but itself, and works when the script hangs', async () => {
  const { pc, logs, press, say } = made();
  say(A);
  windowIs(say, 'open');
  press('stop', 'sound', 'force');
  press('stop', 'script', 'force');
  assert.deepEqual([logs[0].job.code, logs[1].job.end], ['FORCED', null]);
  assert.throws(() => press('restart', 'script', 'force'), refused(409, 'BUSY'));
  const [order] = await ordersOf(pc, { ...S, after: 0 });
  assert.deepEqual([order.do, order.program, order.mode], ['stop', 'script', 'force']);
  say(A, { log: [{ n: order.n, step: 'done', program: 'script' }] });
  assert.equal(logs[1].job.end, null, 'only the one who has the order is listened to');
  windowIs(say, 'none', { log: [{ n: order.n, step: 'cut', program: 'script' }, { n: order.n, step: 'done', program: 'script' }] });
  assert.equal(logs[1].job.end, 'done');

  say(B);
  windowIs(say, 'hangs');
  assert.equal(pc.view().script.state, 'silent');
  assert.throws(() => press('restart', 'script'), refused(409, 'SILENT'));
  assert.equal(press('restart', 'script', 'force').end, null);
  const [again] = await ordersOf(pc, { ...S, after: order.n });
  windowIs(say, 'hangs', { log: [{ n: again.n, step: 'not-ours', program: 'script' }] });
  assert.deepEqual([logs[2].job.end, logs[2].job.code], ['failed', 'NOT_OURS']);
  assert.match(logs[2].job.say, /nothing was ended/);
});

test('ended at once it says no goodbye: it is stopped as soon as the starter has seen its end, and not when its line has been silent for long', async () => {
  const { pc, logs, press, say } = made(), stand = () => { const { script, watcher, programs } = pc.view(); return [script.state, watcher, programs.some((p) => p.state !== 'stopped')]; };
  let n = 0;
  const force = async () => { press('stop', 'script', 'force'); [{ n }] = await ordersOf(pc, { ...S, after: n }); };
  const starter = (window, ...steps) => windowIs(say, window, { log: steps.map((step) => ({ n, step, program: 'script' })) });
  say(A);
  windowIs(say, 'open');
  await force();
  starter('open', 'asked', 'cut');
  assert.deepEqual(stand(), ['stopping', true, true]);
  starter('open', 'stopped');
  assert.deepEqual(stand(), ['stopped', false, false]);
  starter('open', 'done');
  const at = pc.view().script.since;
  assert.deepEqual([logs[0].job.end, at, stand()], ['done', new Date(START).toISOString(), ['stopped', false, false]], 'the starter looks at the window once a second: what it says of it is from before');
  assert.equal(signs.runs('pictures') || signs.runs('window'), false, 'the pages hear it, too');

  mock.timers.tick(2000);
  windowIs(say, 'none');
  await force();
  starter('none', 'done');
  assert.deepEqual([logs[1].job.end, pc.view().script.since], ['done', at], 'a second press ends nothing and changes no time');

  say(B);                                                            // opened by hand
  assert.deepEqual(stand(), ['running', true, true]);
  await force();
  say({ ...A, id: 'c'.repeat(32) });                                 // and once more: quicker than the word about the one before
  starter('open', 'cut', 'stopped', 'done');
  assert.deepEqual([logs[2].job.end, stand()], ['done', ['running', true, true]], 'the new one is not meant');
});

test('a starter that is wrong about the end takes the line of the script from nobody', async () => {
  const { pc, logs, press, say } = made();
  say(A);
  windowIs(say, 'none');                                             // it can't see that window, and so there is nothing to end for it
  press('stop', 'script', 'force');
  let [order] = await ordersOf(pc, { ...S, after: 0 });
  windowIs(say, 'none', { log: [{ n: order.n, step: 'done', program: 'script' }] });
  assert.deepEqual([logs[0].job.end, pc.view().script.state], ['done', 'running'], 'it speaks, so it runs');
  press('stop', 'script', 'force');
  [order] = await ordersOf(pc, { ...S, after: order.n });
  windowIs(say, 'none', { log: [{ n: order.n, step: 'stopped', program: 'script' }, { n: order.n, step: 'done', program: 'script' }] });
  assert.equal(pc.view().script.state, 'stopped');
  assert.equal(say(A), true, 'a goodbye would be for good');
  assert.deepEqual([pc.view().script.state, pc.view().watcher], ['running', true]);
});

test('without the starter nothing is ended that nobody could start again', async () => {
  const { pc, logs, press, say } = made();
  say(A);
  assert.equal(pc.view().script.starter, false);
  press('stop', 'script', 'force');
  const [order] = await ordersOf(pc, { ...A, after: 0 });
  say(A, { log: [{ n: order.n, step: 'no-starter', program: 'script' }] });
  assert.deepEqual([logs[0].job.end, logs[0].job.code, pc.view().script.state], ['failed', 'NO_STARTER', 'running']);
});

test('the window is open but only the starter is heard: a single program is not stopped by anybody, and that is said before', async () => {
  const { pc, logs, press, say } = made();
  const waits = ordersOf(pc, { ...S, after: 0 });                     // this server has just restarted, and the starter was the first to come back
  assert.throws(() => press('stop', 'sound'), refused(409, 'SILENT'));
  say(S, { programs: [], window: 'open' });
  for (const [verb, name] of [['stop', 'sound'], ['restart', 'sound'], ['restart', 'all']]) assert.throws(() => press(verb, name, 'force'), refused(409, 'SILENT'));
  assert.equal(logs.length, 0);
  press('start', 'sound');                                            // that it can tell the window
  assert.equal((await waits)[0].do, 'start');
  say(A);
  press('stop', 'learning');
  say(S, { programs: [], window: 'none' });
  assert.equal((await ordersOf(pc, { ...A, after: 0 }))[0].program, 'learning');
});

test('a window that is closed by hand, a line that goes, and a script from before', async () => {
  const { pc, press, say } = made();
  assert.deepEqual(pc.view().script, { state: null, since: null, starter: null, job: null });
  say(A);
  mock.timers.tick(46_000);
  assert.equal(pc.view().script.state, null, 'nobody knows');
  say(A, { bye: true });
  assert.equal(pc.view().script.state, 'stopped');
  say({ ...B, can: [] });
  assert.equal(pc.view().script, null);
  for (const mode of ['normal', 'force']) assert.throws(() => press('stop', 'script', mode), refused(409, 'OLD_SCRIPT'));
  windowIs(say, 'hangs');
  assert.equal(pc.view().script, null, 'a script from before gives the starter no sign: that does not mean that it hangs');
  assert.equal(press('stop', 'sound').end, null);
});

test('only the starter is there: start opens the window with everything, and stop has nothing to do', async () => {
  const { pc, logs, press, say } = made();
  windowIs(say, 'none');
  assert.deepEqual([pc.view().script.state, pc.view().script.since], ['stopped', null], 'since when, this server does not know');
  press('start', 'script');
  const [order] = await ordersOf(pc, { ...S, after: 0 });
  say(S, { programs: [], window: 'none', log: [{ n: order.n, step: 'opening', program: 'script' }] });
  say(A, { programs: [] });
  assert.equal(logs[0].job.end, 'done');
});

test('twenty orders in a minute are enough', async () => {
  const { pc, press, say } = made();
  say(A);
  let after = 0, done = 0;
  const one = async () => { press('start', 'sound'); const [o] = await ordersOf(pc, { ...A, after }); after = o.n; say(A, { log: [{ n: o.n, step: 'done' }] }); done += 1; };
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
