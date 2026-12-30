// What a visitor may send to the Run button, and what comes back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, log, outside, result, root, sandbox, says, send, stop } from './stand.mjs';

test.after(() => { stop(); assert.deepEqual(outside, []); });
const NOT_OURS = /emkc|piston|node_modules|sid-be|\bat \S+:\d+|[A-Z]:\\|\/home\/|127\.0\.0\.1|process\.env/i;

test('a program runs, and the answer has the shape the lessons read', async () => {
  const r = await send({ language: ' Python ', code: 'print("hi")', stdin: 'a\nb' });
  assert.equal(r.http, 200);
  assert.deepEqual(sandbox.asked.at(-1), { language: 'python', source: 'print("hi")', stdin: 'a\nb' });
  const { runtime_ms: ms, limits, ...rest } = r.data;
  assert.deepEqual(rest, { stdout: 'hi\n', stderr: '', exit_code: 0, compile_output: '', language: 'python', version: '1.2.3', truncated: false, cached: false });
  assert.ok(ms >= 0);
  assert.deepEqual([limits.run_timeout_ms, limits.compile_timeout_ms, limits.memory_bytes, limits.source_bytes], [3000, 10000, null, 20480]);
});

test('every language of the list', async () => {
  for (const language of ['c', 'cpp', 'python', 'java', 'rust', 'go']) assert.equal((await send(fresh({ language }))).http, 200, language);
});

test('did not compile, and ran with words on stderr', async () => {
  sandbox.answer = says(result({ ran: false, stdout: '', stderr: 'error: expected ;' }));
  const no = (await send(fresh())).data;
  assert.deepEqual([no.exit_code, no.compile_output], [1, 'error: expected ;']);
  sandbox.answer = says(result({ stderr: 'warning' }));
  assert.deepEqual([(await send(fresh())).data.exit_code], [null]);
  sandbox.answer = null;
});

test('input of a wrong kind is a clean 400 and never reaches the sandbox', async () => {
  const before = sandbox.asked.length, code = 'print(1)', deep = `${'['.repeat(20_000)}${']'.repeat(20_000)}`;
  const wrong = [
    {}, [], [[]], { language: 'python' }, { code }, { language: '', code }, { language: 'python', code: '' }, { language: 'python', code: ' \n\t ' },
    ...['constructor', '__proto__', 'toString', 'hasOwnProperty', 'pseudo', 'bash', 'python\n[2026] INFO: forged', 'python\0', '../python', 'p'.repeat(5000), 1, true, null, ['python'], { toString: 1 }, { a: 1 }].map((language) => ({ language, code })),
    ...[1, true, null, ['print(1)'], { toString: 'x' }, { length: 5 }, 'a\0b', 'half \ud83d here', '\udc00'].map((c) => ({ language: 'python', code: c })),
    ...[1, false, [], ['a'], {}, { toString: 1 }, '\0', '\ud800'].map((stdin) => ({ language: 'python', code, stdin })),
    `{"language":"python","code":${deep}}`, `{"language":${deep},"code":"x"}`, deep, '{"__proto__":{"language":"python","code":"print(1)"}}',
    '{"language":"python","code":"print(1)"', '', 'null', '"python"', '12', '<html>', '{"language":"a\nb"}',
  ];
  for (const body of wrong) {
    const r = await send(body), what = (typeof body === 'string' ? body : JSON.stringify(body)).slice(0, 80);
    assert.equal(r.http, 400, `${what} → ${r.text.slice(0, 200)}`);
    assert.equal(r.status, false, what);
    assert.match(r.message, /^[A-Z][^\n]{8,120}\.$/, what);
    assert.doesNotMatch(r.text, NOT_OURS, what);
    assert.doesNotMatch(r.text, /forged|pppp/, what);
  }
  assert.equal(sandbox.asked.length, before);
  assert.deepEqual(log.filter((l) => /forged|\n(?!\s+at )/.test(l)), [], 'no line of the log comes from a visitor');
});

test('text in every script goes through as it is', async () => {
  const code = 'print("héllo 你好 \u202e שלום 😀 \u001b[31m")';
  assert.equal((await send({ language: 'python', code })).http, 200);
  assert.equal(sandbox.asked.at(-1).source, code);
});

test('sizes: just enough, a little and far too much', async () => {
  assert.equal((await send({ language: 'python', code: '\n'.repeat(20_479) + 'x', stdin: '\n'.repeat(4096) })).http, 200, 'the limit itself, in the longest way to write it');
  const words = 'The code is too long. The limit is 20 KB.';
  for (const code of ['x'.repeat(20_481), 'é'.repeat(10_241), 'x'.repeat(70_000), 'x'.repeat(5_000_000)]) assert.deepEqual([(await send({ language: 'python', code })).http, (await send({ language: 'python', code })).message], [413, words]);
  assert.match((await send({ language: 'python', code: 'x', stdin: 'x'.repeat(4097) })).message, /^The input is too long/);
});

test('a large body is refused before it is read, whatever it says it is', async () => {
  const { request } = await import('node:http');
  for (const type of ['application/json', 'text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x']) for (const path of ['/api/code/run', '/API/Code/Run/']) {
    const status = await new Promise((done, fail) => {
      const req = request(root + path, { method: 'POST', headers: { 'content-type': type, 'content-length': 50_000_000, 'x-real-ip': '198.51.100.7' } }, (res) => { done(res.statusCode); req.destroy(); });
      req.on('error', fail); req.write('{"language":"python",');      // and no more than that
    });
    assert.equal(status, 413, `${type} ${path}`);
  }
  assert.equal((await send('language=python&code=1', { headers: { 'content-type': 'application/x-www-form-urlencoded' } })).http, 415);
  const zipped = (await import('node:zlib')).gzipSync(JSON.stringify({ language: 'python', code: 'x'.repeat(40_000_000) }));
  assert.ok(zipped.length < 64 * 1024);
  assert.equal((await send(zipped, { headers: { 'content-encoding': 'gzip' } })).http, 413, 'small on the way, large when unpacked');
});

test('the other routes still take their own sizes', async () => {
  const r = await send({ prompt: 'x'.repeat(200_000) }, { path: '/api/no-such-route' });
  assert.equal(r.http, 404, 'read by the parser of the site, then not found');
});
