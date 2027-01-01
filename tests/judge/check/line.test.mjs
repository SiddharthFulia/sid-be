// What one visitor can cost the API and the disk with the line for programs: the real API and the real judge, and the limits
// as they are on the server. The room is the one of the other tests, or the real one with JUDGE_CHECK_ROOM=real.
import assert from 'node:assert/strict';
import { execFileSync, fork } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import '../../ownFolder.mjs';
import { KEEP } from '../../../services/judge/config.js';
import * as code from '../code.mjs';
import { kill, sleep, startStack } from '../stack.mjs';
import { WANTS } from './wants.mjs';

const KB = 1024, MB = 1024 * KB, REAL = process.env.JUDGE_CHECK_ROOM === 'real', LINUX = process.platform === 'linux';
const here = path.dirname(fileURLToPath(import.meta.url)), beside = (name) => path.join(here, name);
const real = Object.fromEntries(['JUDGE_TEST_ROOM', 'JUDGE_FREE_MB', 'JUDGE_OTHERS_BUSY', 'JUDGE_API_LAG_MS', 'JUDGE_FENCE_MS', 'JUDGE_START_MS', 'JUDGE_BEAT_MS'].map((k) => [k, '']));
real.JUDGE_SLOTS = '1';                                // as on two cores
for (const key of ['XDG_RUNTIME_DIR', 'DBUS_SESSION_BUS_ADDRESS', 'USER', 'LOGNAME']) if (process.env[key]) real[key] = process.env[key];

let stack, asker;
const say = (t, text) => t.diagnostic(text);
/** The API and the judge stay on the cores of JUDGE_TEST_CORES, like 0,1. What asks them has the others, and the rooms do what their slice says. */
function hold() { if (process.env.JUDGE_TEST_CORES) for (const { pid } of [stack.api, stack.judge]) execFileSync('taskset', ['-a', '-cp', process.env.JUDGE_TEST_CORES, String(pid)]); }
async function begin(env = {}) {
  stack = await startStack({ env: { ...(REAL && real), ...env } });
  const { startJudge } = stack;
  stack.startJudge = async (...more) => { await startJudge(...more); hold(); };
  hold();
  asker = fork(beside('asker.mjs'), [`http://127.0.0.1:${stack.port}/api/health`]);
}
async function finish() {
  asker?.disconnect();
  const bad = [...new Set((stack?.judge?.log ?? '').split('\n').filter((x) => /WARN|ERROR/.test(x)).map((x) => x.replace(/^\S+ /, '').slice(0, 300)))];
  if (bad.length) console.log(`what the judge had to say:\n  ${bad.slice(0, 12).join('\n  ')}`);
  await stack?.close();
}
const told = (what) => new Promise((ok) => { asker.once('message', ok); asker.send(what); });

/** ms of the processor the API has needed: its own thread, and all of it. Its memory in MB. */
function cost() {
  if (!LINUX) return { thread: 0, all: 0, memory: 0 };
  const ticks = (file) => { const f = fs.readFileSync(file, 'utf8').split(') ')[1].split(' '); return (Number(f[11]) + Number(f[12])) * 10; };
  const { pid } = stack.api, [, kb] = /VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'));
  return { thread: ticks(`/proc/${pid}/task/${pid}/stat`), all: ticks(`/proc/${pid}/stat`), memory: Math.round(kb / KB) };
}
/** Does something, and says what it cost the API and how late the API was for everybody else meanwhile. */
async function meanwhile(t, what, fn) {
  await told('from');
  const was = cost(), from = Date.now(), gives = await fn(), now = cost(), ms = Date.now() - from, others = await told('so');
  const c = { ms, thread: now.thread - was.thread, all: now.all - was.all, memory: now.memory - was.memory, part: (now.thread - was.thread) / ms, others, gives };
  say(t, `${what}: ${ms} ms, the API's thread ${c.thread} ms (${Math.round(c.part * 100)} %), all its threads ${c.all} ms, memory ${c.memory >= 0 ? '+' : ''}${c.memory} MB; everybody else waited ${others.middle} ms, 99 of 100 ${others.late}, at most ${others.worst}`);
  assert.equal(others.failed, 0, 'the API answered everybody else');
  return c;
}
const disk = () => fs.readdirSync(path.join(stack.cwd, 'data', 'judge')).filter((f) => f.startsWith('judge.db')).reduce((sum, f) => { try { return sum + fs.statSync(path.join(stack.cwd, 'data', 'judge', f)).size; } catch { return sum; } }, 0);
const mb = (bytes) => `${(bytes / MB).toFixed(2)} MB`;

const unlike = () => `// ${randomBytes(9).toString('hex')}\n`;
const program = (text, tests = [{ input: '' }], more = {}) => ({ lang: 'js', code: unlike() + text, tests, ...more });
const twelve = (input = () => '') => Array.from({ length: 12 }, (_, n) => ({ input: input(n) }));
const prints = (what, n) => `process.stdout.write(${what}.repeat(${n}));`;
/** It has the place for so long: the real room computes all the time, the other one only waits. */
const lasting = (ms) => (REAL ? program('for (;;) {}', Array.from({ length: Math.ceil(ms / 15_700) }, () => ({ input: '' })), { time: Math.min(10_000, Math.round((ms - 700) / 1.5)) })
  : { lang: 'js', slug: code.SLUG, kind: 'run', only: ['Only the 0'], code: unlike() + code.straw(ms) });
/** What a visitor gets of a run, in bytes, and how it ended. */
async function bytesOf(me, id) {
  const res = await fetch(`${stack.base}/runs/${id}/events`, { headers: me.headers, signal: AbortSignal.timeout(120_000) });
  if (res.status !== 200) return { http: res.status, bytes: (await res.arrayBuffer()).byteLength };
  const parts = [];
  for await (const part of res.body) parts.push(part);
  const all = Buffer.concat(parts);
  return { http: 200, bytes: all.length, text: all };
}
const kept = (id) => stack.ask('SELECT length(CAST(r.body AS BLOB)) AS n FROM runs JOIN results r ON r.id = runs.made WHERE runs.id = ?', id)[0]?.n;

/** The program with the largest answer that was found: 64 KB of zeros for each of twelve inputs, one letter here and six in JSON. */
const LARGEST = `${prints("'\\0'", 64 * KB)} process.stderr.write('\\0'.repeat(16384)); process.exitCode = 1;`;

test('what one visitor can cost', { timeout: 15 * 60_000 }, async (all) => {
  await begin();
  try {
    await all.test('an answer stays small, whatever a program prints, gives back or does wrong', async (t) => {
      const many = code.ARG, own = Array.from({ length: 12 }, (_, n) => ({ [many]: Array.from({ length: 1500 + n }, (_, i) => i + 1) }));
      const fn = (body) => ({ lang: 'js', slug: code.SLUG, kind: 'run', only: [], own, open: true, code: unlike() + `function ${code.NAME}(${many}) {\n${body}\n}` });
      const sorts = {
        'zeros for twelve inputs': program(LARGEST, twelve()),
        'bytes that are no letters': program("process.stdout.write(Buffer.alloc(65536, 255));", twelve()),
        'quotes and backslashes': program(prints("'\"\\\\'", 32 * KB), twelve()),
        'a function that prints zeros': fn(`${prints("'\\0'", 50 * KB)} return 1;`),
        'a function that gives back a long text': fn("return '\\0'.repeat(300000);"),
        'a function that gives back very many lists': fn('return Array.from({ length: 60000 }, () => []);'),
        'a function that throws a long text': fn("throw new Error('\\0'.repeat(300000));"),
        'a mistake in a very long line': program(`${'x '.repeat(25 * KB)}`, twelve()),
      };
      const sizes = [];
      for (const [what, order] of Object.entries(sorts)) {
        const me = stack.person(), id = await me.post(order).then((r) => r.id), { bytes, text } = await bytesOf(me, id), body = kept(id);
        const verdict = /event: (done|failed)\ndata: .{0,200}/.exec(text.toString('utf8'))?.[0].replaceAll('\n', ' ').slice(0, 130);
        say(t, `${what}: ${mb(bytes)} to the visitor, ${body === undefined ? 'nothing' : mb(body)} kept · ${verdict}`);
        sizes.push([what, bytes, body ?? 0]);
      }
      for (const [what, bytes, body] of sizes) {
        assert.ok(body <= 120 * KB, `${what}: ${mb(body)} kept`);
        assert.ok(bytes <= 250 * KB, `${what}: ${mb(bytes)} sent`);
      }
    });

    await all.test('asking for the largest answer as often as it goes, for a minute', async (t) => {
      const me = stack.person(), { id } = await me.post(program(LARGEST, twelve()));
      await bytesOf(me, id);
      const c = await meanwhile(t, 'asked all the time', async () => {
        const until = Date.now() + 60_000, n = { 200: 0, 429: 0 };
        let bytes = 0;
        await Promise.all(Array.from({ length: 8 }, async () => {
          while (Date.now() < until) { const r = await bytesOf(me, id); n[r.http] = (n[r.http] ?? 0) + 1; bytes += r.bytes; if (r.http === 429) await sleep(50); }
        }));
        return { ...n, bytes };
      });
      say(t, `${c.gives[200]} answers, ${c.gives[429]} refused, ${mb(c.gives.bytes)}`);
      assert.ok(c.gives[429] > 0, 'there is a limit');
      assert.ok(c.part < 0.2, `it took ${Math.round(c.part * 100)} % of the API's thread`);
      assert.ok(c.others.late < 100, `everybody else waited ${c.others.late} ms`);
      assert.ok(c.others.worst < 500, `somebody waited ${c.others.worst} ms`);
    });

    await all.test('the same program again and again costs no room on the disk', async (t) => {
      const order = program(LARGEST, twelve()), first = stack.person();
      await bytesOf(first, (await first.post(order)).id);
      const was = disk(), ip = '198.51.100.201', results = () => stack.ask('SELECT COUNT(*) AS n, COALESCE(SUM(length(body)), 0) AS size FROM results')[0], had = results();
      const c = await meanwhile(t, 'pressed 180 times', async () => {
        for (let n = 0; n < 15; n++) { const me = stack.person({ ip }); for (let i = 0; i < 12; i++) assert.equal((await me.post(order)).position, 0); }
      });
      const grown = disk() - was, now = results();
      say(t, `the file grew by ${mb(grown)}, ${now.n - had.n} more results, ${mb(now.size - had.size)}`);
      assert.ok(now.size - had.size < MB, 'the answer stands there once');
      assert.ok(grown < 20 * MB, `the file grew by ${mb(grown)}`);
      assert.ok(c.thread / 180 < 25, `${Math.round(c.thread / 180)} ms of the API for each`);
    });

    await all.test('sixty orders as large as they may be wait, and nobody listens', async (t) => {
      const busy = [stack.person(), stack.person()];   // the judge has two slots at most
      const long = await Promise.all(busy.map((me) => me.post(lasting(50_000))));
      await stack.until('the judge is busy', () => stack.ask("SELECT COUNT(*) AS n FROM runs WHERE status = 'running'")[0].n > 0);
      const ip = '198.51.100.202', fat = () => { const text = unlike(); return { lang: 'js', code: `${text}//${'x'.repeat(64 * KB - text.length - 3)}`, tests: twelve(() => 'y'.repeat(8 * KB)) }; };
      const c = await meanwhile(t, 'sixty presses', async () => {
        const ids = [];
        for (let n = 0; n < 20; n++) { const me = stack.person({ ip }); for (let i = 0; i < 3; i++) ids.push((await me.post(fat())).id); }
        return ids;
      });
      assert.ok(c.thread / 60 < 60, `${Math.round(c.thread / 60)} ms of the API for each`);
      assert.ok(c.others.worst < 500, `somebody waited ${c.others.worst} ms`);
      const more = await stack.person({ ip }).call('POST', '/runs', fat());
      assert.deepEqual([more.http, more.error?.code ?? more.code], [429, 'AT_ONCE'], JSON.stringify(more).slice(0, 300));
      say(t, `the file has ${mb(disk())} with sixty of them waiting`);
      const quiet = await meanwhile(t, 'they only wait, for twenty seconds', () => sleep(20_000));
      assert.ok(quiet.part < 0.1, `waiting takes ${Math.round(quiet.part * 100)} % of the API's thread`);
      await stack.until('nobody listens, so they left the line', () => c.gives.every((id) => stack.ask('SELECT status FROM runs WHERE id = ?', id)[0].status !== 'queued'), 60_000);
      await stack.until('nothing of their orders is kept', () => stack.ask('SELECT COUNT(*) AS n FROM orders WHERE id IN (SELECT id FROM runs WHERE finishedAt IS NOT NULL)')[0].n === 0, 20_000);
      for (const [i, me] of busy.entries()) await me.call('DELETE', `/runs/${long[i].id}`);
    });

    await all.test('an address whose programs only sleep: somebody else has their turn soon, and sleeping is not for nothing', async (t) => {
      const ip = '198.51.100.204', sleeps = () => (REAL ? program('setTimeout(() => {}, 1e9);', twelve()) : { lang: 'js', slug: code.SLUG, kind: 'run', code: unlike() + code.straw(50_000, 'asleep') }), people = Array.from({ length: 6 }, () => stack.person({ ip }));
      const left = async (me) => (await me.call('GET', '/languages')).data.limits.left.seconds, had = await left(people[0]), runs = [];
      for (const me of people) for (let i = 0; i < 3; i++) runs.push({ me, id: (await me.post(sleeps())).id });
      const row = (id) => stack.ask('SELECT status, queuedAt, startedAt, finishedAt, cpuMs FROM runs WHERE id = ?', id)[0];
      await stack.until('the first one sleeps', () => runs.some((r) => row(r.id).status === 'running'));
      await sleep(1500);
      const other = stack.person(), waits = [];
      for (let i = 0; i < 3; i++) {
        const from = Date.now(), { id, position } = await other.post(program("console.log('quick');"));
        await bytesOf(other, id);
        waits.push(`place ${position}, ${row(id).startedAt - from} ms`);
      }
      say(t, `somebody from another address begins: ${waits.join(' · ')}`);
      const slept = runs.map((r) => row(r.id)).filter((r) => r.finishedAt);
      for (const { me, id } of runs) await me.call('DELETE', `/runs/${id}`);
      await stack.until('all of them are over', () => runs.every((r) => row(r.id).finishedAt), 30_000);
      await sleep(1500);
      say(t, `${slept.length} slept until they were ended, from taken to over ${slept.map((r) => r.finishedAt - r.startedAt).join(', ')} ms, counted are ${slept.map((r) => r.cpuMs).join(', ')} ms; the first visitor had ${had} s left and has ${await left(people[0])}`);
      assert.ok(Math.max(...waits.map((w) => Number(/(\d+) ms/.exec(w)[1]))) < 15_000, waits.join(' · '));
      // Each has its input for two seconds, and a tenth of that counts.
      assert.ok(slept.length > 1); for (const r of slept) assert.ok(r.cpuMs >= 160, `${r.cpuMs} ms counted`);
    });

    await all.test('eighty who listen and read nothing', async (t) => {
      const ip = '198.51.100.203', me = stack.person({ ip }), { id: full } = await me.post(program(LARGEST, twelve()));
      await bytesOf(me, full);
      const other = stack.person(), { id: long } = await me.post(lasting(50_000));
      const sockets = [], deaf = (id) => new Promise((ok, no) => {
        const s = net.connect(stack.port, '127.0.0.1', () => { s.pause(); s.write(`GET /api/judge/runs/${id}/events HTTP/1.1\r\nHost: localhost\r\n${Object.entries(me.headers).map(([k, v]) => `${k}: ${v}\r\n`).join('')}\r\n`, () => ok(s)); });
        s.on('error', () => no(new Error('no connection')));
        sockets.push(s);
      });
      try {
        const c = await meanwhile(t, 'eighty on a run at work, and eighty on the largest answer', async () => {
          await Promise.all(Array.from({ length: 80 }, () => deaf(full)));
          await sleep(1000);
          await Promise.all(Array.from({ length: 80 }, () => deaf(long)));
          await sleep(1000);
        });
        assert.ok(c.memory < 150, `the API grew by ${c.memory} MB`);
        assert.ok(c.others.worst < 700, `somebody waited ${c.others.worst} ms`);
        assert.equal((await bytesOf(me, long)).http, 429, 'the next one is refused');
        assert.equal((await other.call('GET', '/languages')).http, 200, 'and only for this address');
      } finally { sockets.forEach((s) => s.destroy()); }
      await stack.until('their places are free again', async () => { await sleep(1000); return (await bytesOf(me, full)).http === 200; }, 100_000);
      await me.call('DELETE', `/runs/${long}`);
    });
  } finally { await finish(); }
});

test('the disk: results nobody comes back for', { timeout: 10 * 60_000 }, async (t) => {
  await begin();
  const fill = (...args) => execFileSync(process.execPath, [beside('fill.mjs'), ...args.map(String)], { cwd: stack.cwd, stdio: 'inherit', timeout: 300_000 });
  try {
    await stack.person().post(lasting(50_000));        // the judge has something else to do as well
    fill(320, 100, 30 * 60_000);
    say(t, `filled: ${mb(disk())}`);
    const full = await meanwhile(t, 'the line tidies up a file that is too large', async () => {
      const from = Date.now(), me = stack.person();
      let took = null;
      while (Date.now() - from < 66_000) {
        if (took === null && (await me.call('POST', '/runs', program("console.log('hello');"))).http === 202) took = Date.now() - from;
        await sleep(took === null ? 1000 : 250);
      }
      return took;
    });
    say(t, `then ${mb(disk())}; the first press was taken ${full.gives} ms after it was full`);
    assert.ok(disk() < KEEP.fileBytes + 40 * MB, `${mb(disk())} stay of ${mb(KEEP.fileBytes)}`);
    assert.ok(full.gives !== null && full.gives < 60_000, 'visitors can press again within a minute');
    assert.ok(full.others.worst < 1000, `somebody waited ${full.others.worst} ms`);
    fill(40, 100, 61 * 60_000);
    const old = await meanwhile(t, 'and then 40 MB that are an hour old', () => sleep(66_000));
    say(t, `then ${mb(disk())}, ${stack.ask('SELECT COUNT(*) AS n FROM runs')[0].n} runs`);
    assert.ok(old.others.worst < 1000, `somebody waited ${old.others.worst} ms`);
    assert.equal(stack.ask('SELECT COUNT(*) AS n FROM runs WHERE finishedAt < ?', Date.now() - 62 * 60_000)[0].n, 0, 'nothing old stays');
  } finally { await finish(); }
});

test('one address with long programs and a full line, and others with short ones: the turns are shared by time', { timeout: 10 * 60_000 }, async (t) => {
  await begin({ JUDGE_SLOTS: '1' });                    // as on two cores
  try {
    const ip = '198.51.100.205', LONG = 12_000, runs = [];
    const row = (id) => stack.ask('SELECT startedAt, finishedAt FROM runs WHERE id = ?', id)[0];
    for (let n = 0; n < 10; n++) { const me = stack.person({ ip }); for (let i = 0; i < 3; i++) { const { id } = await me.post(lasting(LONG)); runs.push({ me, id, heard: me.watch(id) }); } }
    const begun = () => runs.filter((r) => row(r.id).startedAt).length, waiting = () => runs.filter((r) => !row(r.id).finishedAt && !row(r.id).startedAt).length;
    await stack.until('the address had the place for more than half a minute', () => runs.filter((r) => row(r.id).finishedAt).length >= 3, 90_000);
    const others = async (many) => {
      assert.ok(waiting() >= 10, `only ${waiting()} of the busy address still wait`);   // somebody listens to each, so none has left
      const from = Date.now(), had = begun(), all = await Promise.all(Array.from({ length: many }, async () => {
        const me = stack.person(), { id } = await me.post(REAL ? program("console.log('quick');") : lasting(300));
        await bytesOf(me, id);
        return row(id).startedAt - from;
      }));
      say(t, `${many} from other addresses begin after ${all.sort((a, b) => a - b).join(', ')} ms, and the busy one had ${begun() - had} turns in between`);
      return { last: all.at(-1), turns: begun() - had };
    };
    const c = await meanwhile(t, 'six others press at the same moment, and later one more', async () => { const six = await others(6); await sleep(3000); return { six, one: await others(1) }; });
    // What is at work is not ended for anybody. One more may have been prepared already.
    assert.ok(c.gives.six.turns <= 1 && c.gives.six.last < 2 * LONG + 8000, JSON.stringify(c.gives));
    assert.ok(c.gives.one.last < 2 * LONG + 2000, JSON.stringify(c.gives));
    for (const { me, id } of runs) await me.call('DELETE', `/runs/${id}`);
    await Promise.allSettled(runs.map(({ heard }) => heard));
  } finally { await finish(); }
});

// Without the real room nothing is built, and the same with a room of straw stands in live.test.mjs.
test('what was built for a visitor starts again only for them, and as it was built', { skip: !REAL, timeout: 10 * 60_000 }, async (t) => {
  await begin({ JUDGE_KEEP_BUILT: '1' });
  try {
    for (const [lang, text] of Object.entries(WANTS)) {
      const me = stack.person(), other = stack.person();
      let n = 0, id;
      // Another input each time: the result of one before is not given again. → ms of the compiler, null when nothing was compiled
      const ms = async (who, code = text) => {
        ({ id } = await who.post({ lang, code, tests: [{ input: String(n++) }] }));
        const events = await who.watch(id), end = events.find((e) => e.type === 'done');
        assert.equal(events.find((e) => e.type === 'test')?.output, 'may 1, changed 0\n', JSON.stringify(end ?? events).slice(0, 800));
        return end.compileMs;
      };
      const first = await ms(me);
      assert.equal(typeof first, 'number');
      for (let i = 0; i < 2; i++) assert.equal(await ms(me), null, 'the same visitor with the same text');
      assert.equal(typeof await ms(other), 'number', 'somebody else with the same text');
      assert.equal(await ms(other), null);
      assert.equal(typeof await ms(me, `${lang === 'python' ? '#' : '//'} one line more\n${text}`), 'number', 'another text');
      stack.api.send({ forget: id });
      await stack.until('deleted', () => !stack.ask("SELECT id FROM runs WHERE id = ? AND owner <> ''", id).length);          // only the time it took is left
      assert.equal(typeof await ms(me), 'number', 'after everything of them was deleted');
      assert.equal(await ms(other), null, 'and nothing of somebody else');
      await kill(stack.judge);
      await stack.startJudge();
      assert.equal(typeof await ms(me), 'number', 'after the judge was ended by force');
      say(t, `${lang}: compiled in ${first} ms, and started again without that`);
    }
  } finally { await finish(); }
});

test('many presses are taken back at once, again and again: everybody else is served all the same', { timeout: 5 * 60_000 }, async (t) => {
  await begin({ JUDGE_SLOTS: '1' });
  try {
    const looks = [], waits = [], ends = [];
    let going = true;
    const look = stack.person(), looking = (async () => { while (going) { looks.push((await look.call('GET', '/languages')).data?.ready ?? 'asked too often'); await sleep(250); } })();
    const pauses = [0, 20, 70, 200];                   // ms between two that are taken back: a room opens for about 130
    for (const [round, pause] of [...pauses, ...pauses].entries()) {
      const ip = `198.51.100.${210 + round}`, runs = [];
      for (let n = 0; n < 6; n++) { const me = stack.person({ ip }); for (let i = 0; i < 3; i++) runs.push({ me, id: (await me.post(lasting(20_000))).id }); }
      const other = stack.person(), from = Date.now(), { id } = await other.post(REAL ? program("console.log('quick');") : lasting(100)), end = other.watch(id).then((events) => { ends.push(events.at(-1)); waits.push(Date.now() - from); });
      for (const { me, id: mine } of runs) { await me.call('DELETE', `/runs/${mine}`); if (pause) await sleep(pause); }
      await end;
    }
    going = false;
    await looking;
    say(t, `144 presses were taken back. One from elsewhere each time was ready after ${waits.join(', ')} ms; ${looks.filter((x) => !x).length} of ${looks.length} looks said that the judge is not there`);
    assert.ok(ends.every((e) => e.type === 'done' && e.verdict !== 'error'), JSON.stringify(ends));
    assert.ok(Math.max(...waits) < 15_000, waits.join(', '));
    assert.ok(looks.length > 20 && looks.every(Boolean), 'the judge was there all the time');
  } finally { await finish(); }
});

test('the disk is full for some seconds: everybody else is answered, and afterwards the line goes on by itself', { skip: REAL || !LINUX, timeout: 5 * 60_000 }, async (t) => {
  const small = fs.mkdtempSync(path.join(os.tmpdir(), 'small-disk-')), was = process.env.TMPDIR, full = path.join(small, 'full');
  execFileSync('sudo', ['-n', 'mount', '-t', 'tmpfs', '-o', `size=80m,mode=700,uid=${process.getuid()},gid=${process.getgid()}`, 'small', small]);
  process.env.TMPDIR = small;
  try {
    await begin({ JUDGE_SLOTS: '1' });
    const runs = [];
    for (let i = 0; i < 4; i++) { const me = stack.person(); runs.push({ me, id: (await me.post(lasting(2000))).id }); }
    await stack.until('one is at work and the next one is prepared', () => stack.ask("SELECT id FROM runs WHERE status = 'running'").length === 2);
    await meanwhile(t, 'the disk is full for eight seconds', async () => {
      const file = fs.openSync(full, 'w');
      assert.throws(() => { for (const zeros = Buffer.alloc(64 * KB); ;) fs.writeSync(file, zeros); }, { code: 'ENOSPC' });
      fs.closeSync(file);
      await sleep(4000);
      const no = await stack.person().call('POST', '/runs', lasting(300));
      say(t, `a press meanwhile: ${no.http} ${no.code ?? ''}`);
      assert.ok(no.http === 202 || (no.http === 503 && no.code === 'NOT_READY'), `${no.http} ${JSON.stringify(no)}`);     // the page knows how to go on with that
      await sleep(4000);
      fs.rmSync(full);
    });
    assert.match(stack.judge.log, /disk is full|SQLITE_FULL|SQLITE_IOERR/, 'the judge felt it');
    const states = () => runs.map(({ id }) => stack.ask('SELECT status, code FROM runs WHERE id = ?', id)[0]);
    await stack.until('all four are over', () => states().every(({ status }) => status === 'done' || status === 'failed'), 60_000);
    const from = Date.now(), end = (await stack.person().press(lasting(300))).at(-1);
    say(t, `the four: ${states().map(({ status, code: why }) => why ?? status).join(', ')}; a new press was ready after ${Date.now() - from} ms`);
    assert.equal(end.verdict, 'accepted', JSON.stringify(end));
    assert.equal(stack.ask("SELECT COUNT(*) AS n FROM runs WHERE status IN ('queued', 'running')")[0].n, 0, 'nothing is left behind');
    assert.deepEqual([stack.api.exitCode, stack.judge.exitCode], [null, null], 'both processes are the same as before');
  } finally {
    await finish();
    if (was === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = was;
    execFileSync('sudo', ['-n', 'umount', '-l', small]);
  }
});

test('whoever deletes what they have here keeps what they have used', { timeout: 3 * 60_000 }, async (t) => {
  await begin({ JUDGE_SLOTS: '1' });
  try {
    const me = stack.person(), left = async () => (await me.call('GET', '/languages')).data.limits.left.seconds, before = await left();
    const { id } = await me.post(lasting(20_000));
    await stack.until('at work', () => stack.ask('SELECT startedAt FROM runs WHERE id = ?', id)[0].startedAt);
    await sleep(5000);
    stack.api.send({ forget: id });
    await stack.until('nothing of them is at work', () => !stack.ask("SELECT id FROM runs WHERE status IN ('queued', 'running')").length);
    await sleep(1000);
    const after = await left(), from = Date.now(), end = (await stack.person().press(REAL ? program("console.log('next');") : lasting(100))).at(-1);
    say(t, `${before} s before, ${after} s after a program that was deleted after five seconds; the next one from elsewhere was ready after ${Date.now() - from} ms`);
    assert.ok(after < before, 'its time counts');
    assert.ok(['accepted', 'unknown'].includes(end.verdict) && Date.now() - from < 10_000, JSON.stringify(end));
  } finally { await finish(); }
});
