// What the sandbox may do to us, and what we may do to the sandbox.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, log, outside, result, sandbox, says, send, stop, until, visitor } from './stand.mjs';

let now = Date.parse('2027-01-10T12:00:00Z');
test.mock.method(Date, 'now', () => now);
const { cacheSize } = await import('../../services/codeRun/runs.js');
const { LIMITS } = await import('../../services/codeRun/config.js');
const { default: [tool] } = await import('../../services/swarm/tools/code.js');
const MINUTE = 60_000;

test.after(() => { stop(); assert.deepEqual(outside, []); });
test.afterEach(async () => {
  // Every test begins with a sandbox that works and with new counters.
  sandbox.answer = null; now += 60 * MINUTE;
  assert.equal((await send(fresh())).http, 200);
  sandbox.asked.length = 0; sandbox.closed = 0; now += MINUTE;
});
const NOT_OURS = /emkc|piston|node_modules|sid-be|\bat \S+:\d+|[A-Z]:\\|\/home\/|127\.0\.0\.1|ECONN|fetch|undici|<html/i;
const sentence = (r, what) => { assert.match(r.message, /^[A-Z][^\n]{15,200}\.$/, what); assert.doesNotMatch(r.text, NOT_OURS, what); };

test('an answer without an end is cut off while it is read', async () => {
  let sent = 0, stopped = false;
  sandbox.answer = (_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' }); res.write('{"ran":true,"output":"');
    const part = 'a'.repeat(64 * 1024);
    const more = () => { while (!stopped && res.write(part)) sent += part.length; if (!stopped) res.once('drain', more); };
    res.on('close', () => { stopped = true; }); more();
  };
  const r = await send(fresh());
  assert.deepEqual([r.http, r.data.stdout, r.data.truncated, r.data.exit_code], [200, '', true, null]);
  assert.match(r.data.stderr, /^The program printed far too much/);
  await until('the connection is closed', () => stopped);
  assert.ok(sent < 20 * LIMITS.answerBytes, `${sent} bytes were taken`);
});

test('long output is shortened with a note', async () => {
  const long = '😀'.repeat(100_000);
  sandbox.answer = says(result({ output: '', stdout: long, stderr: 'e'.repeat(50_000) }));
  const { data } = await send(fresh());
  assert.ok(data.truncated && data.stdout.length < 60_200 && data.stderr.length < 12_200);
  assert.match(data.stdout, /😀\n\[Shortened here\. Only the first 60,000 characters are kept\.\]$/u);
  assert.match(data.stderr, /12,000 characters are kept\.\]$/);
  sandbox.answer = says(result({ stdout: 'x'.repeat(60_000) }));
  assert.equal((await send(fresh())).data.truncated, false);
});

test('a program that is ended because it prints too much: a sentence in place of the words of the sandbox', async () => {
  sandbox.answer = says(result({ ran: false, stdout: 'first line\n', stderr: 'Sandbox keeper received fatal signal 6\n' }));
  const { data } = await send({ language: 'cpp', code: 'int main() { for (;;) puts("x"); }' });
  sandbox.answer = null;
  assert.equal(data.stdout, 'first line\n');
  assert.match(data.stderr, /printed too much.*about 1,000 letters/);
  assert.ok(!/signal/.test(data.stderr + data.compile_output));
  assert.deepEqual([data.truncated, data.limits.output_chars, data.ended], [true, 1000, 'loud']);
});

test('a compiler whose message was cut off: the message stays, for the page and for the agents', async () => {
  const said = "error[E0382]: borrow of moved value: `v`\n --> file0.code:7:26\n  |\n7 |     v.len();\n  |     ^ value borrowed here after move\nSandbox keeper received fatal signal 6\n";
  sandbox.answer = says(result({ ran: false, stdout: '', stderr: said + said }));
  const { data } = await send(fresh({ language: 'rust' }));
  assert.deepEqual([data.ended, data.truncated, data.problems[0].line], ['compile', true, 7]);
  assert.match(data.compile_output, /^error\[E0382\]: borrow of moved value: `v`\n --> line 7, column 26\n[\s\S]*\nThe rest of the message is missing/);
  const told = await tool.run({ language: 'rust', code: 'fn main() {}' }, { count: () => 1 });
  assert.equal(told.ok, false);
  assert.equal(told.text.split('borrow of moved value').length, 2, 'once');
  assert.match(told.text, /file0\.code:7:26[\s\S]*\[Cut off here: /, 'the agents get the words of the compiler as they are');
  sandbox.answer = null;
});

test('a message that comes twice is not cut in the middle of the first one', async () => {
  const said = `${Array.from({ length: 120 }, (_, i) => `file0.code.c:${i + 1}:1: error: expected something before number ${i + 1}\n`).join('')}chmod: cannot access 'a.out': No such file or directory\n`;
  sandbox.answer = says(result({ ran: false, stdout: '', stderr: said + said }));
  const { data } = await send(fresh({ language: 'c' }));
  assert.match(data.compile_output, /^Line 1, column 1: .*[\s\S]*number 120$/);
  assert.equal(data.problems.length, 20);
  sandbox.answer = null;
});

test('what is kept has a limit in bytes', async () => {
  sandbox.answer = says(result({ output: '', stdout: 'z'.repeat(60_000), stderr: 'y'.repeat(12_000) }));
  const first = fresh();
  for (let i = 0; i < 80; i++) { if (i % 40 === 39) now += MINUTE; assert.equal((await send(i ? fresh() : first)).http, 200); }
  assert.ok(cacheSize().bytes <= LIMITS.cacheBytes && cacheSize().bytes > LIMITS.cacheBytes / 2, JSON.stringify(cacheSize()));
  const before = sandbox.asked.length; now += MINUTE;
  await send(first);
  assert.equal(sandbox.asked.length, before + 1, 'the oldest went first');
});

test('the same program twice: kept for 15 minutes, and asked once when both come together', async () => {
  const same = fresh({ stdin: '1' });
  let open; sandbox.answer = (req, res) => { open = () => says(result())(req, res); };
  const all = Promise.all(Array.from({ length: 12 }, () => send(same)));
  await until('asked', () => open); await new Promise((r) => setTimeout(r, 150)); open();
  assert.deepEqual((await all).map((r) => [r.http, r.data.cached]), Array(12).fill([200, false]));
  assert.equal(sandbox.asked.length, 1);
  now += 14 * MINUTE; assert.equal((await send(same)).data.cached, true);
  now += 2 * MINUTE; sandbox.answer = null; assert.equal((await send(same)).data.cached, false);
  assert.equal((await send({ ...same, stdin: '2' })).data.cached, false, 'another input is another run');
});

test('ten a minute and 150 a day for one address, which a header cannot change', async () => {
  const ip = visitor(), kept = fresh();
  await send(kept, { ip });
  for (let i = 1; i < 10; i++) assert.equal((await send(fresh(), { ip, headers: { 'x-forwarded-for': `10.1.1.${i}`, forwarded: `for=10.2.2.${i}` } })).http, 200);
  const no = await send(fresh(), { ip, headers: { 'x-forwarded-for': '10.9.9.9' } });
  assert.deepEqual([no.http, no.code, no.data], [429, 'RATE_MINUTE', null]); sentence(no);
  assert.ok(no.wait > 0 && no.wait <= 60 && no.retryAfterMs <= MINUTE);
  assert.equal((await send(kept, { ip })).data.cached, true, 'an answer from the cache costs nothing');
  for (let i = 0; i < 20; i++) assert.equal((await send({ language: 'cobol', code: 'x' }, { ip })).http, 400);
  assert.equal((await send(fresh())).http, 200, 'somebody else is not held up');
  for (let i = 10; i < 150; i++) { if (i % 10 === 0) now += MINUTE; assert.equal((await send(fresh(), { ip })).http, 200, `run ${i}`); }
  now += MINUTE;
  const over = await send(fresh(), { ip });
  assert.equal(over.code, 'RATE_DAY'); sentence(over);
});

test('addresses of one home count as one', async () => {
  const from = (i) => `2001:db8:77:12${i.toString(16).padStart(2, '0')}::${i + 1}`;
  for (let i = 0; i < 10; i++) assert.equal((await send(fresh(), { ip: from(i) })).http, 200);
  assert.equal((await send(fresh(), { ip: from(11) })).code, 'RATE_MINUTE');
});

test('two at once for one address, six for everybody', async () => {
  const waiting = []; sandbox.answer = (req, res) => waiting.push(() => says(result())(req, res));
  const ip = visitor(), runs = [send(fresh(), { ip }), send(fresh(), { ip })];
  await until('two under way', () => waiting.length === 2);
  const third = await send(fresh(), { ip }); assert.deepEqual([third.http, third.code], [429, 'STILL_RUNNING']); sentence(third);
  for (let i = 0; i < 4; i++) runs.push(send(fresh()));
  await until('six under way', () => waiting.length === 6);
  const seventh = await send(fresh()); assert.deepEqual([seventh.http, seventh.code], [429, 'SITE_BUSY']); sentence(seventh);
  waiting.forEach((go) => go());
  assert.deepEqual((await Promise.all(runs)).map((r) => r.http), Array(6).fill(200));
  sandbox.answer = null;
  assert.equal((await send(fresh(), { ip })).http, 200, 'the places are free again');
});

test('sixty a minute for the whole site', async () => {
  let ok = 0;
  for (let i = 0; i < 61; i++) { const r = await send(fresh()); if (r.http === 200) ok += 1; else assert.equal(r.code, 'SITE_BUSY'); }
  assert.equal(ok, 60);
});

const BAD = {
  'a web page': says('<html><title>Welcome</title></html>'), 'half an answer': says('{"ran":true,"stdout":"hel'), 'an empty answer': says(''),
  'JSON of another kind': says({ message: 'at /piston/api/index.js:12:5' }), null: says('null'), 'a list': says([1]), 500: says({ message: 'stack at /piston/x.js:1' }, 500), 502: says('<html>bad gateway', 502),
  'a way to somewhere else': (_req, res) => { res.writeHead(302, { location: 'http://127.0.0.1:1/' }); res.end(); },
  'a cut connection': (_req, res) => { res.writeHead(200); res.write('{"ran":'); setTimeout(() => res.destroy(), 20); }, 'a closed door': (req) => req.socket.destroy(),
};
for (const [what, answer] of Object.entries(BAD)) test(`the sandbox sends ${what}: a sentence, then a pause`, async () => {
  sandbox.answer = answer;
  for (let i = 0; i < 3; i++) {
    const r = await send(fresh());
    assert.equal(r.http, 502, what); assert.match(r.code, /^SANDBOX_(BROKEN|OFFLINE)$/); sentence(r, what);
    assert.deepEqual([r.data.stdout, r.data.stderr, r.data.exit_code, r.data.cached], ['', r.message, null, false]);
  }
  const paused = await send(fresh());
  assert.deepEqual([paused.http, paused.code], [503, 'SANDBOX_PAUSED']); sentence(paused, what);
  assert.match(paused.message, /The next try is possible in a minute\.$/);
  assert.equal(paused.data.stderr, paused.message);
  assert.equal(sandbox.asked.length, 3, 'nobody asked during the pause');
});

test('pauses grow while it stays broken, and one good answer ends them', async () => {
  sandbox.answer = says('', 500);
  for (let i = 0; i < 3; i++) await send(fresh());
  for (const minutes of [1, 2, 4, 8, 15, 15]) {
    now += minutes * MINUTE - 1_000; assert.equal((await send(fresh())).http, 503, `${minutes} minutes`);
    now += 1_001; assert.equal((await send(fresh())).http, 502, 'one try');
  }
  assert.equal(sandbox.asked.length, 9);
  now += 15 * MINUTE + 1; sandbox.answer = null;
  assert.equal((await send(fresh())).http, 200);
  sandbox.answer = says('', 500);
  assert.deepEqual([(await send(fresh())).http, (await send(fresh())).http, (await send(fresh())).http], [502, 502, 502], 'counted from the beginning');
});

test('one address alone cannot switch the button off for the others', async () => {
  const ip = visitor(); sandbox.answer = says('', 500);
  for (let i = 0; i < 3; i++) assert.equal((await send(fresh(), { ip })).http, 502);
  assert.equal((await send(fresh(), { ip })).http, 503);
  sandbox.answer = null;
  assert.equal((await send(fresh())).http, 200);
  assert.equal((await send(fresh(), { ip })).http, 503, 'its own pause goes on');
  now += MINUTE; assert.equal((await send(fresh(), { ip })).http, 200);
});

test('401 and 403: closed for a quarter of an hour. 429: as long as it asks for', async () => {
  for (const status of [401, 403]) {
    sandbox.answer = says({ message: 'whitelist' }, status);
    const r = await send(fresh()); assert.deepEqual([r.http, r.code], [502, 'SANDBOX_CLOSED']); sentence(r);
    sandbox.asked.length = 0; now += 14 * MINUTE;
    const p = await send(fresh()); assert.equal(p.http, 503); assert.match(p.message, /does not take programs from this site.*next try is possible in a minute\.$/);
    assert.equal(sandbox.asked.length, 0); now += MINUTE;
  }
  for (const [asksFor, seconds] of [[{}, 60], [{ 'retry-after': '120' }, 120], [{ 'retry-after': '1' }, 10], [{ 'retry-after': '99999999' }, 3600], [{ 'retry-after': 'soon' }, 60]]) {
    sandbox.answer = says('slow down', 429, asksFor);
    assert.equal((await send(fresh())).code, 'SANDBOX_BUSY');
    now += seconds * 1000 - 500; assert.equal((await send(fresh())).http, 503, JSON.stringify(asksFor));
    now += 501;
  }
});

test('nothing for 25 seconds, before the answer or in the middle of it', async (t) => {
  const real = AbortSignal.timeout; t.after(() => { AbortSignal.timeout = real; });
  const asked = []; AbortSignal.timeout = (ms) => { asked.push(ms); return real.call(AbortSignal, 120); };
  for (const answer of [() => {}, (_req, res) => { res.writeHead(200); res.write('{"ran":true,'); }]) {
    sandbox.answer = answer;
    const r = await send(fresh());
    assert.deepEqual([r.http, r.code], [502, 'SANDBOX_SLOW']); sentence(r);
  }
  assert.deepEqual(asked, [25_000, 25_000]);
  await until('both were given up', () => sandbox.closed === 2);
});

test('the agent chat goes through the same door', async () => {
  const ctx = () => ({ count: () => 1, signal: new AbortController().signal });
  assert.deepEqual((await tool.run({ language: 'bash', code: 'echo hi' }, ctx())).text, 'Output:\nhi');
  sandbox.answer = says('{"ran":true,"stdout":"' + 'x'.repeat(3_000_000));
  const much = await tool.run({ language: 'python', code: 'a' }, ctx());
  assert.deepEqual([much.ok, /printed far too much/.test(much.text)], [false, true]);
  sandbox.answer = says('', 401);
  const no = await tool.run({ language: 'python', code: 'b' }, ctx());
  assert.deepEqual([no.ok, /does not take programs.*Say that the code was not run\.$/.test(no.text)], [false, true]);
  assert.equal((await send(fresh())).http, 503, 'and the pause counts for both');
  now += 15 * MINUTE; sandbox.answer = () => {};
  const stopping = new AbortController(); setTimeout(() => stopping.abort(), 50);
  await assert.rejects(tool.run({ language: 'python', code: 'c' }, { ...ctx(), signal: stopping.signal }), { name: 'AbortError' });
});

test('the log names no visitor and no program', () => {
  const lines = log.filter((l) => l.includes('CODE RUN'));
  assert.ok(lines.length > 50);
  for (const l of lines) assert.match(l, /^\[[^\]\n]+\] (INFO|WARN): CODE RUN \| [^\n]+$/);
  assert.ok(!lines.some((l) => /print\(|198\.51|2001:db8/.test(l)));
});
