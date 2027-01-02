// The owner's list of all lines beside real presses, over HTTP: whatever somebody writes, prints or is called, none of it is in
// an answer. What each state is called and counted: tests/queues/programs.test.mjs.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import jwt from 'jsonwebtoken';
import '../ownFolder.mjs';
import * as code from './code.mjs';
import { startStack } from './stack.mjs';

let stack;
before(async () => { stack = await startStack({ env: { JUDGE_SLOTS: '1' } }); });
after(() => stack.close());
const owner = { authorization: `Bearer ${jwt.sign({ scope: 'vault' }, 'test-secret', { expiresIn: '1h' })}` };
const get = async (url, headers = owner) => { const r = await fetch(`http://127.0.0.1:${stack.port}/api${url}`, { headers }); return { code: r.status, text: await r.text() }; };
const data = async (url) => { const r = await get(url); assert.equal(r.code, 200, `${url} ${r.text}`); return JSON.parse(r.text).data; };
const line = async () => (await data('/admin/queues/lines')).lines.find((l) => l.queue === 'program');
/** What the stream says until enough(frames) is true. */
async function live(query, enough) {
  const from = new AbortController(), frames = [], text = new TextDecoder(), end = setTimeout(() => from.abort(), 20_000);
  let rest = '';
  try {
    for await (const chunk of (await fetch(`http://127.0.0.1:${stack.port}/api/admin/queues/live?${query}`, { headers: owner, signal: from.signal })).body) {
      const parts = (rest + text.decode(chunk, { stream: true })).split('\n\n'); rest = parts.pop();
      frames.push(...parts.filter((p) => p.startsWith('data: ')).map((p) => JSON.parse(p.slice(6))));
      if (await enough(frames)) break;
    }
  } finally { clearTimeout(end); from.abort(); }
  return frames;
}
const press = (more) => ({ lang: 'js', slug: code.SLUG, kind: 'submit', ...more });

test('a program, what it prints, its tests, its mistakes and whose it is are in no answer', async () => {
  const WORD = 'walrus-in-violet-8841', me = stack.person({ ip: '198.51.77.23' }), name = `walrus_${WORD.replaceAll('-', '_')}`;
  const ids = [];
  for (const order of [
    press({ code: code.fresh(`// ${WORD}\n${code.CHATTY.replace("'hello'", `'${WORD}'`)}`) }),
    press({ code: `let ${name} = (;` }), press({ code: `throw new Error('${WORD}')` }), press({ code: code.fresh(code.WRONG.replace('{', `{ console.error('${WORD}');`)) }),
    { lang: 'js', kind: 'program', code: `process.stdin.on('data', (d) => console.log('${WORD}', String(d)))`, tests: [{ input: `${WORD} in` }], time: 3000, memory: 64 },
  ]) { const { id } = await me.post(order); assert.ok((await me.watch(id)).some((e) => e.type === 'done')); ids.push(id); }
  assert.ok(stack.ask('SELECT body FROM results').filter((r) => String(r.body).includes('walrus')).length >= 3, 'what its visitor reads lies in the same file');
  const held = await me.post(press({ code: code.straw(60_000) })); await stack.until('it runs', async () => (await line()).working === 1);
  const waits = await me.post(press({ code: code.fresh(`// ${WORD}`) }));

  const rows = stack.ask('SELECT * FROM runs'), no = new Set(['walrus', WORD, me.key, me.ip, 'straw', code.NAME]);
  for (const r of rows) for (const word of [r.owner, r.owner.slice(2), r.ip, r.same, r.judge, r.saved]) if (word) no.add(word);
  assert.ok(no.size > 12, [...no].join());
  const all = {};
  for (const url of ['/admin/queues/lines', '/admin/queues/messages', ...['', 'queued', 'processing', 'finished', 'failed', 'stopped'].map((s) => `/admin/queues/messages?queue=program&state=${s}`),
    ...[...ids, held.id, waits.id].flatMap((id) => [`/admin/queues/messages/program-${id}`, `/orders/program/${id}/log`, `/admin/queues/messages?q=${id}`])]) { const r = await get(url); assert.equal(r.code, 200, url); all[url] = r.text; }
  all.live = JSON.stringify(await live('queue=program', (f) => f.length));
  for (const [url, text] of Object.entries(all)) for (const word of no) assert.ok(!text.includes(word), `${url} says ${word}: ${text.slice(0, 500)}`);

  const messages = (await data('/admin/queues/messages?queue=program')).items, of = (id) => messages.find((m) => m.job === id);
  assert.deepEqual([...ids, held.id, waits.id].map((id) => of(id).state), ['finished', 'finished', 'finished', 'finished', 'finished', 'processing', 'queued'], 'wrong or not compiled is finished too');
  assert.deepEqual(of(ids[0]).order, { text: 'Missing number from zero to n', language: 'JavaScript, Node.js 24' });
  const { waiting, working, places, finishedToday, failedToday, at, can, own } = await line();
  assert.deepEqual([waiting, working, places, finishedToday, failedToday, at, can, own], [1, 1, 1, 5, 0, ['code_runs'], [], true]);
  await me.call('DELETE', `/runs/${waits.id}`); await me.call('DELETE', `/runs/${held.id}`);
  await stack.until('both are over', async () => { const { items } = await data('/admin/queues/messages?queue=program&state=stopped'); return items.length === 2; });
});

test('the stream brings a run to whoever has chosen its line, and to the others only the numbers', async () => {
  const me = stack.person(), id = me.post(press({ code: code.straw(50) })).then((r) => r.id);
  const over = (f) => f.some((x) => x.items.some((m) => m.queue === 'program' && m.state === 'finished' && m.tookMs >= 0)), [chosen, all] = await Promise.all([
    live('queue=program', async (f) => over(f) && f.some((x) => x.items.some((m) => m.state === 'finished')) && !!await id),
    live('', async (f) => { await id; return f.length > 1 && f.slice(1).some((x) => x.lines.some((l) => l.queue === 'program')); }),
  ]);
  assert.ok(chosen[0].whole && chosen[0].lines.length > 10); assert.ok(all.every((f) => f.items.every((m) => m.queue !== 'program')), JSON.stringify(all).slice(0, 800));
});

test('nobody but the owner sees the line or a run in it, nor can it be emptied or a run taken out', async () => {
  const me = stack.person(), { id } = await me.post(press({ code: code.straw(5) })); await me.watch(id);
  for (const headers of [{}, me.headers]) {
    for (const url of ['/admin/queues/lines', '/admin/queues/messages?queue=program', '/admin/queues/live?queue=program', `/admin/queues/messages/program-${id}`]) assert.ok([401, 403].includes((await get(url, headers)).code), url);
    assert.equal((await get(`/orders/program/${id}/log`, headers)).code, 404);
  }
  for (const url of [`messages/program-${id}/out`, `messages/program-${id}/again`, 'lines/program/empty']) assert.equal((await fetch(`http://127.0.0.1:${stack.port}/api/admin/queues/${url}`, { method: 'POST', headers: owner })).status, 409, url);
});
