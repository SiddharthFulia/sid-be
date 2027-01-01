// The lines of the programs on the PC: they only come while a page looks, nothing is kept, and whoever reads slowly
// or comes back hears how many are missing. With a clock the test turns itself.
import '../ownFolder.mjs';
import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createPc } from '../../services/pc/index.js';
import { cleanLines } from '../../services/pc/logs.js';

const START = Date.UTC(2027, 0, 1), CAN = ['logs', 'script'];
const A = { id: 'a'.repeat(32), role: 'script', can: CAN }, B = { ...A, id: 'b'.repeat(32) }, S = { id: '5'.repeat(32), role: 'starter', can: CAN };
beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: START }));
afterEach(() => mock.timers.reset());

const row = (n, program = 'sound', text = `line ${n}`) => ({ n, at: 1_800_000_000 + n, program, level: 'info', text });
function made() {
  const pc = createPc({ open: () => { throw new Error('no job here'); }, mono: () => Date.now() - START, wall: () => Date.now() });
  const says = (who, more = {}) => pc.said(who, { now: 100, began: 40, programs: [], window: 'open', ...more });
  /** A page, and what it got. */
  const page = (program = 'all', after = 0) => {
    const got = [], me = { got, size: 0, beats: 0, ended: false, lines: () => got.filter(([e]) => e === 'lines').flatMap(([, d]) => d.lines), skipped: () => got.reduce((sum, [e, d]) => sum + (e === 'lines' ? d.skipped : 0), 0), last: (event) => got.findLast(([e]) => e === event)?.[1] };
    me.leave = pc.look({ program, after }, { write: (event, data) => got.push([event, structuredClone(data)]), beat: () => { me.beats += 1; }, size: () => me.size, end: () => { me.ended = true; } });
    return me;
  };
  /** The sending half of remote.py. */
  const sender = (who) => { let i = 0, watch = null; return { take(w) { if (w?.id !== watch?.id) i = 0; watch = w; }, send(lines, more = {}) { i += 1; const answer = pc.lines(who, { watch: watch?.id, i, more: false, lines, ...more }); if (answer) this.take(answer.watch); return answer; }, again(lines) { return pc.lines(who, { watch: watch?.id, i, lines }); }, get watch() { return watch; } }; };
  const knows = async (who, it) => it.take((await pc.orders({ ...who, after: 0, knows: it.watch?.id })).watch);
  return { pc, says, page, sender, knows };
}
const waits = async (promise) => Promise.race([promise.then(() => false), new Promise((r) => setImmediate(() => r(true)))]);

test('nobody looks: the PC is told nothing, and lines it sends all the same go nowhere', async () => {
  const { pc, says } = made();
  says(A);
  const request = pc.orders({ ...A, after: 0 });
  assert.equal(await waits(request), true);
  assert.deepEqual(pc.lines(A, { watch: 'x', i: 1, lines: [row(1)] }), { watch: null });
  mock.timers.tick(25_000);
  assert.deepEqual(await request, { orders: [], watch: null });
});

test('a page opens: the PC hears it at once and only once, and the lines come through as they are', async () => {
  const { pc, says, page, sender } = made();
  says(A);
  const request = pc.orders({ ...A, after: 0 }), old = pc.orders({ ...S, can: [], after: 0 });
  const me = page(), it = sender(A);
  const { orders, watch } = await request;
  assert.deepEqual([orders, watch.after, watch.until - Date.now(), watch.programs.length], [[], 0, 20_000, 7]);
  assert.equal(await waits(old), true, 'an older one that knows nothing of lines is not woken');
  assert.equal(await waits(pc.orders({ ...A, after: 0, knows: watch.id })), true, 'what it knows is no reason to answer');
  assert.deepEqual(me.got, [['state', { online: true, program: 'all', watching: false, can: true, listens: 'script', startedAt: new Date(START - 60_000).toISOString() }]]);
  pc.said({ ...S, can: CAN }, { bye: true });
  it.take(watch);
  it.send([row(10), row(12, 'script', 'sound started')]);
  assert.equal(me.last('state').watching, true);
  assert.deepEqual(me.last('lines'), { lines: [{ n: 10, at: new Date(1_800_000_010_000).toISOString(), program: 'sound', level: 'info', text: 'line 10' }, { n: 12, at: new Date(1_800_000_012_000).toISOString(), program: 'script', level: 'info', text: 'sound started' }], skipped: 0 });
  it.again([row(10), row(12)]);
  assert.equal(me.lines().length, 2, 'an answer that got lost makes no line twice');
  me.leave();
  assert.deepEqual(it.send([row(14)]), { watch: null }, 'nobody looks any more: the next answer says so');
  assert.equal(me.lines().length, 2);
});

test('one program: its lines and what the script says about it', async () => {
  const { says, page, sender, knows } = made();
  says(A);
  const me = page('comfyui'), whole = page('script'), it = sender(A);
  await knows(A, it);
  it.send([row(1), row(2, 'comfyui'), row(3, 'script', 'comfyui started again'), row(4, 'script', 'no comfyuis here')], { skipped: { sound: 7, comfyui: 2, nothing: 5, script: -1 } });
  assert.deepEqual([me.lines().map((l) => l.n), me.skipped()], [[2, 3], 2]);
  assert.deepEqual([whole.lines().map((l) => l.n), whole.skipped()], [[3, 4], 0]);
});

test('lines that were on their way when a second page opened belong to the look before, and take no place of the new ones', async () => {
  const { pc, says, page, sender, knows } = made();
  says(A);
  const me = page(), it = sender(A);
  await knows(A, it);
  const before = it.watch.id;
  const beside = page();
  await knows(A, it);
  assert.deepEqual(pc.lines(A, { watch: before, i: 9, more: false, lines: [row(50)] }).watch.id, it.watch.id, 'the answer says which look counts now');
  assert.deepEqual([me.lines(), beside.lines()], [[], []]);
  it.send([row(50), row(51)]);
  assert.deepEqual([me, beside].map((p) => p.lines().map((l) => l.n)), [[50, 51], [50, 51]]);
});

test('the script and the starter send into one row, in the order in which it happened', async () => {
  const { says, page, sender, knows } = made();
  says(A);
  says(S);
  const me = page(), script = sender(A), starter = sender(S);
  await knows(A, script);
  await knows(S, starter);
  script.send([row(10), row(20)], { more: true });
  assert.deepEqual(me.lines(), [], 'the starter may still have something older');
  starter.send([row(15, 'script'), row(35, 'script')]);
  assert.deepEqual(me.lines().map((l) => l.n), [10, 15, 20]);
  script.send([row(30), row(40)]);
  assert.deepEqual(me.lines().map((l) => l.n), [10, 15, 20, 30, 35, 40]);
  starter.send([row(39, 'script')]);
  script.send([row(50)]);
  const numbers = me.lines().map((l) => l.n);
  assert.deepEqual(numbers, [10, 15, 20, 30, 35, 40, 41, 50], 'one that comes late gets the next number: they never go back');
});

test('the other one stays silent: after three seconds nobody waits for it', async () => {
  const { says, page, sender, knows } = made();
  says(A);
  says(S);
  const me = page(), script = sender(A);
  await knows(A, script);
  script.send([row(10)]);
  mock.timers.tick(2000);
  assert.equal(me.lines().length, 0);
  mock.timers.tick(2001);
  assert.equal(me.lines().length, 1);
});

test('a page that comes back gets what it missed and nothing twice, and the one beside it notices nothing', async () => {
  const { says, page, sender, knows } = made();
  says(A);
  const one = page(), it = sender(A);
  await knows(A, it);
  it.send([row(10), row(20), row(30)]);
  const first = it.watch.id, two = page('all', 20);
  await knows(A, it);
  assert.notEqual(it.watch.id, first);
  assert.equal(it.watch.after, 20, 'so far back the PC has to begin again');
  it.send([row(30), row(40)], { skipped: { sound: 3 } });
  assert.deepEqual([two.lines().map((l) => l.n), two.skipped()], [[30, 40], 3]);
  assert.deepEqual([one.lines().map((l) => l.n), one.skipped()], [[10, 20, 30, 40], 0]);
  it.send([row(60)], { skipped: { sound: 1 } });
  assert.deepEqual([one.skipped(), two.skipped()], [1, 4], 'from here on it is missing for both');
  const odd = page('all', 9e14);
  assert.equal((await knows(A, it), it.watch.after), 0, 'a number from a far future is none');
  assert.ok(odd.leave);
});

test('the script begins anew while the page looks: its lines count from one again, and the page sees another start', async () => {
  const { pc, says, page, sender, knows } = made();
  says(A);
  const me = page(), old = sender(A), fresh = sender(B);
  await knows(A, old);
  for (let n = 1; n < 6; n += 1) old.send([row(n, 'script')]);
  says(A, { bye: true });
  assert.deepEqual(me.got.at(-1), ['gone', { since: new Date(START).toISOString() }]);
  says(S, { window: 'none' });
  assert.deepEqual([me.last('state').listens, me.last('state').startedAt], ['starter', null]);
  mock.timers.tick(4000);
  await knows(B, fresh);
  says(B, { began: 100 });
  fresh.send([row(3, 'script', 'its clock is behind'), row(2000, 'script')]);
  assert.deepEqual([me.last('state').listens, me.last('state').startedAt], ['script', new Date(START + 4000).toISOString()]);
  assert.deepEqual(me.lines().map((l) => l.n), [1, 2, 3, 4, 5, 6, 2000]);
  assert.equal(pc.view().logs, true);
});

test('the line of the PC goes: after 15 seconds the page hears it, the stream stays, and then it goes on', async () => {
  const { says, page, sender, knows } = made();
  says(A);
  const me = page(), it = sender(A);
  await knows(A, it);
  it.send([row(1)]);
  mock.timers.tick(14_000);
  assert.equal(me.last('gone'), undefined);
  mock.timers.tick(3000);
  assert.deepEqual(me.got.at(-1), ['gone', { since: new Date(START).toISOString() }]);
  const events = me.got.length;
  for (let i = 0; i < 60; i += 1) mock.timers.tick(1000);
  assert.equal(me.got.length, events, 'once is enough');
  assert.ok(me.beats >= 4);
  it.send([row(2)]);
  assert.deepEqual(me.got.slice(events).map(([e]) => e).sort(), ['lines', 'state']);
  assert.equal(me.lines().length, 2);
});

test('the PC is off, or too old for this: the page hears which of the two', async () => {
  const { says, page } = made();
  const me = page();
  assert.deepEqual(me.got, [['state', { online: false, since: null, program: 'all', watching: false, can: null, listens: null, startedAt: null }]]);
  says({ ...A, can: [] });
  assert.deepEqual([me.last('state').online, me.last('state').can], [true, false]);
});

test('a page that reads slowly loses lines and hears how many, and nothing piles up', async () => {
  const { says, page, sender, knows } = made();
  says(A);
  const slow = page(), quick = page('sound'), it = sender(A);
  await knows(A, it);
  it.send([row(1)]);
  slow.size = 300 * 1024;
  let n = 1;
  for (let s = 0; s < 50; s += 1) { mock.timers.tick(1000); it.send(Array.from({ length: 100 }, () => row(n += 1))); }
  assert.deepEqual([slow.lines().length, quick.lines().length], [1, 5001]);
  slow.size = 0;
  mock.timers.tick(1000);
  assert.deepEqual(slow.last('lines'), { lines: [], skipped: 5000 });
  it.send([row(n += 1)]);
  assert.deepEqual(slow.last('lines').skipped, 0);
});

test('three pages and no more, so many lines at once, and a PC that sends without end is stopped', async () => {
  const { pc, says, page, sender, knows } = made();
  says(A);
  const pages = [page(), page(), page()];
  assert.equal(page().leave, null);
  const it = sender(A);
  await knows(A, it);
  it.send(Array.from({ length: 5000 }, (_, i) => row(i + 1)));
  assert.equal(pages[0].lines().length, 1500);
  assert.ok(pages[0].got.every(([, d]) => (d.lines?.length ?? 0) <= 300));
  for (let i = 0; i < 7; i += 1) assert.ok(it.send([]));
  assert.equal(it.send([row(9000)]), false);
  mock.timers.tick(1001);
  assert.ok(it.send([row(9000)]));
  pages[0].leave(); pages[0].leave();
  assert.ok(page().leave);
  pc.close();
  assert.deepEqual([pages.map((p) => p.ended), page().leave], [[false, true, true], null]);
});

test('whatever the PC sends, only lines of known programs come out of it, short and without control characters', () => {
  const good = row(5);
  assert.deepEqual(cleanLines({ lines: [null, 7, [], {}, { ...good, n: 0 }, { ...good, n: 1.5 }, { ...good, n: 2 ** 60 }, { ...good, at: 'now' }, { ...good, at: NaN }, { ...good, program: 'cmd' }, { ...good, program: '__proto__' }, { ...good, level: 'loud' }, { ...good, text: { toString: 'x' } }] }), []);
  for (const body of [null, undefined, 'x', { lines: 'x' }, { lines: {} }]) assert.deepEqual(cleanLines(body), []);
  const [line] = cleanLines({ lines: [{ ...good, secret: 'x', text: `a\u001b[31m\r\nevent: gone\u2028${'x'.repeat(900)}` }] });
  assert.deepEqual(Object.keys(line), ['n', 'at', 'program', 'level', 'text']);
  // eslint-disable-next-line no-control-regex
  assert.doesNotMatch(line.text, /[\u0000-\u001f\u2028]/);
  assert.equal(line.text.length, 500);
});
