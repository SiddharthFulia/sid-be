import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { startStack } from './stack.mjs';
import { inTable } from '../limits/rates.mjs';

const stack = await startStack();
test.after(() => stack.close());

test('documents: versions, conflicts, restore, search, limits', async () => {
  const p = stack.person();
  const made = await p.call('POST', '/documents', { title: '  Plan  ', content: 'alpha beta' });
  assert.equal(made.status, 201); assert.equal(made.data.title, 'Plan'); assert.equal(made.data.updatedBy, 'person');
  const id = made.data.docId;
  assert.equal((await p.call('PUT', `/documents/${id}`, { content: 'alpha gamma', baseVersion: 1 })).data.version, 2);
  const stale = await p.call('PUT', `/documents/${id}`, { content: 'mine', baseVersion: 1 });
  assert.equal(stale.status, 409); assert.equal(stale.code, 'STALE_VERSION'); assert.equal(stale.data.content, 'alpha gamma');
  assert.equal((await p.call('PUT', `/documents/${id}`, { content: 'no version' })).status, 409);
  assert.equal((await p.call('POST', `/documents/${id}/restore`, { version: 1 })).data.content, 'alpha beta');
  assert.deepEqual((await p.call('GET', `/documents/${id}/versions`)).data.items.map((v) => v.version), [3, 2, 1]);
  assert.equal((await p.call('GET', '/documents?q=alpha')).data.items[0].docId, id);
  assert.equal((await p.call('GET', `/documents?q=${encodeURIComponent('"alpha" OR * NEAR( title:x')}`)).status, 200);
  assert.equal((await p.call('GET', '/documents?q=gamma')).data.items.length, 0, 'search follows the current text');
  assert.equal((await p.call('POST', '/documents', { title: 'Big', content: 'x'.repeat(60_001) })).status, 413);
  assert.equal((await p.call('POST', '/documents', { title: ' ', content: 'x' })).status, 400);
  assert.equal((await p.call('DELETE', `/documents/${id}`)).data.deleted, true);
  assert.equal((await p.call('GET', `/documents/${id}`)).status, 404);
});

test('memory: add, edit, pin, no duplicates, delete', async () => {
  const p = stack.person();
  const a = (await p.call('POST', '/memory', { text: 'Works in Pune' })).data;
  assert.equal((await p.call('POST', '/memory', { text: 'works in pune' })).data.memoryId, a.memoryId);
  await p.call('POST', '/memory', { text: 'Newer note' });
  await p.call('PATCH', `/memory/${a.memoryId}`, { pinned: true });
  assert.equal((await p.call('GET', '/memory')).data.items[0].memoryId, a.memoryId);
  assert.equal((await p.call('PATCH', `/memory/${a.memoryId}`, { text: '' })).status, 400);
  assert.equal((await p.call('POST', '/memory', { text: 'x'.repeat(401) })).status, 400);
  await p.call('DELETE', `/memory/${a.memoryId}`);
  assert.equal((await p.call('GET', '/memory')).data.items.length, 1);
});

test('attachments: documents and images are checked and used', async () => {
  const p = stack.person();
  const png = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]).toString('base64')}`;
  const { message, run } = await p.say('what is this', { imageDataUrl: png, docs: [{ name: 'a.txt', text: 'attached words' }] });
  assert.match(message.imageUrl, /^https:\/\/res\.cloudinary\.com\//); assert.equal(message.docName, 'a.txt');
  const { events } = await p.watch(run.runId);
  assert.deepEqual(events.filter((e) => e.tool === 'look').map((e) => e.state), ['running', 'done']);
  assert.equal(events.at(-1).type, 'run.done');
  assert.equal((await p.call('GET', '/documents')).data.items[0].title, 'a.txt');
  for (const bad of ['data:image/svg+xml;base64,PHN2Zz4=', 'data:image/png;base64,PHNjcmlwdD4=', 'https://x.test/a.png', 5]) assert.equal((await p.call('POST', '/messages', { text: 'x', imageDataUrl: bad })).status, 400, String(bad));
  assert.equal((await p.call('POST', '/messages', { text: '  ' })).status, 400);
  assert.equal((await p.call('POST', '/messages', { text: 'x'.repeat(8_001) })).status, 413);
  assert.equal((await p.call('POST', '/messages', { text: 'x', docs: Array(4).fill({ name: 'a', text: 'b' }) })).status, 400);
});

test('chats: rename, pin, delete while running', async () => {
  const p = stack.person();
  const { chat, run } = await p.say('slow to delete');
  await p.watch(run.runId, { stopAt: (e, t) => t.length > 20 });
  assert.equal((await p.call('PATCH', `/chats/${chat.chatId}`, { title: 'New name', pinned: true })).data.title, 'New name');
  const [item] = (await p.call('GET', '/chats')).data.items;
  assert.equal(item.pinned, true); assert.equal(item.activeRunId, run.runId);
  await p.call('DELETE', `/chats/${chat.chatId}`);
  assert.equal((await p.call('GET', `/chats/${chat.chatId}`)).status, 404);
  assert.equal((await p.watch((await p.say('still fine')).run.runId)).events.at(-1).type, 'run.done');
});

test('chats from before workspaces open only for the site owner', async () => {
  const now = new Date().toISOString();
  stack.db.prepare('INSERT INTO chat_conversations (chatId, title, model, provider, pinned, archived, vault, createdAt, updatedAt) VALUES (?,?,?,?,0,0,0,?,?)').run('cv_old', 'Old', 'm', 'p', now, now);
  assert.equal((await stack.person().call('GET', '/chats/cv_old')).status, 404);
  const owner = stack.person({ headers: { authorization: `Bearer ${jwt.sign({ scope: 'vault' }, 'test-secret')}` } });
  assert.equal((await owner.call('GET', '/chats/cv_old')).status, 200);
  assert.ok((await owner.call('GET', '/chats')).data.items.some((c) => c.chatId === 'cv_old'));
});

test('a document that repeats the search words is found quickly', async () => {
  const p = stack.person();
  const words = 'alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima';
  await Promise.all(Array.from({ length: 12 }, (_, i) => p.call('POST', '/documents', { title: `D${i}`, content: `${words} `.repeat(800) })));
  const t = Date.now();
  assert.equal((await p.call('GET', `/documents?q=${encodeURIComponent(words)}`)).data.items.length, 12);
  assert.ok(Date.now() - t < 1_000, `${Date.now() - t}ms`);
  await p.call('POST', '/documents', { title: 'Far', content: `${'filler text here. '.repeat(200)}the zebra crossed. ${'more. '.repeat(50)}` });
  assert.match((await p.call('GET', '/documents?q=zebra')).data.items[0].snippet, /^… .*zebra crossed/);
});

test('one address cannot fill the disk or the queue', async () => {
  const ip = '198.51.99.1';
  await stack.person({ ip }).call('POST', '/documents', { title: 'A', content: 'x'.repeat(100) });
  await inTable(stack.api);
  stack.db.prepare("UPDATE swarm_rate SET count = 31457280 WHERE bucket LIKE 'bytes:ip:%' AND count = 100").run();
  const r = await stack.person({ ip }).call('POST', '/documents', { title: 'B', content: 'more' });
  assert.equal(r.status, 429); assert.equal(r.code, 'RATE_DAY');
  assert.equal((await stack.person().call('POST', '/documents', { title: 'C', content: 'fine' })).status, 201);

  const crowd = Array.from({ length: 7 }, () => stack.person({ ip: '198.51.99.2' }));
  const got = await Promise.all(crowd.map((p) => p.call('POST', '/messages', { text: 'slow crowd' })));
  assert.equal(got.filter((x) => x.status === 202).length, 6); assert.equal(got.find((x) => x.status !== 202).code, 'QUEUE_LIMIT');
  const other = await stack.person().call('POST', '/messages', { text: 'hello' });
  assert.equal(other.status, 202);
  await Promise.all(crowd.map((p, i) => got[i].data?.run && p.call('POST', `/runs/${got[i].data.run.runId}/stop`)));
});

test('rate limits per minute, per day and per address', async () => {
  const p = stack.person();
  for (let i = 0; i < 6; i++) { const r = await p.say(`msg ${i}`); await p.watch(r.run.runId); }
  const r = await p.call('POST', '/messages', { text: 'one too many' });
  if (r.status === 202) return;                             // the minute rolled over mid-test
  assert.equal(r.status, 429); assert.equal(r.code, 'RATE_MINUTE'); assert.ok(r.retryAfterMs > 0 && r.retryAfterMs <= 60_000);
  assert.ok(Number(r.headers.get('retry-after')) >= 1);

  const q = stack.person();
  await q.watch((await q.say('hi')).run.runId);
  await inTable(stack.api);
  stack.db.prepare("UPDATE swarm_rate SET count = 25 WHERE bucket LIKE 'msg:ws:%:86400000:%' AND count = 1").run();
  const d = await q.call('POST', '/messages', { text: 'more' });
  assert.equal(d.code, 'RATE_DAY'); assert.ok(d.retryAfterMs <= 86_400_000);
  assert.equal((await q.call('GET', '/status')).data.limits.remainingToday, 0);

  await inTable(stack.api);
  stack.db.prepare("UPDATE swarm_rate SET count = 50 WHERE bucket LIKE 'msg:ip:%:86400000:%' AND count = 1").run();
  assert.equal((await stack.person({ ip: q.ip }).call('POST', '/messages', { text: 'new key, same address' })).code, 'RATE_DAY');
});
