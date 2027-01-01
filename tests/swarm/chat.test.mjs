import test from 'node:test';
import assert from 'node:assert/strict';
import { startStack, types } from './stack.mjs';

const stack = await startStack();
test.after(() => stack.close());

test('needs a workspace key, never answers 401', async () => {
  for (const key of ['', 'short', `${'a'.repeat(40)} `, '../'.repeat(12)]) {
    const r = await fetch(`${stack.base}/status`, { headers: { 'x-workspace-key': key } });
    const j = await r.json();
    if (key.trim() === 'a'.repeat(40)) continue;          // HTTP trims header whitespace
    assert.equal(r.status, 400); assert.equal(j.code, 'WORKSPACE_KEY');
  }
  const { data } = await stack.person().call('GET', '/status');
  assert.equal(data.limits.remainingToday, 25);
  assert.equal(data.specialists.length, 6);
  assert.equal(data.capacity, 'full');
});

test('a simple message goes through the queue and streams back', async () => {
  const p = stack.person();
  const { chat, message, run } = await p.say('hello there, live');
  assert.equal(message.role, 'user'); assert.equal(run.status, 'queued'); assert.equal(chat.title, 'hello there, live');
  const { events, text } = await p.watch(run.runId);
  assert.deepEqual(types(events), ['run.queued', 'run.started', 'run.done']);
  assert.ok(events.some((e) => e.type === 'delta'), 'streams live over the reply queue');
  const done = events.at(-1);
  assert.equal(done.message.content, 'You said: hello there, live');
  assert.ok(done.message.content.startsWith(text));
  assert.ok(stack.consumer.log.includes(run.runId), 'ran in the consumer, not in the API');
  const { data } = await p.call('GET', `/chats/${chat.chatId}`);
  assert.deepEqual(data.messages.map((m) => m.role), ['user', 'assistant']);
  assert.equal(data.runs.length, 0);
  assert.equal((await p.call('GET', '/status')).data.limits.remainingToday, 24);
});

test('an answer that is over before the page listens comes whole', async () => {
  const p = stack.person(), { run } = await p.say('hello again');
  await stack.until('it is over', () => stack.db.prepare('SELECT status FROM swarm_runs WHERE runId = ?').get(run.runId).status === 'done');
  const { events } = await p.watch(run.runId);
  assert.deepEqual(events.map((e) => e.type), ['run.queued', 'run.started', 'run.done']);
  assert.equal(events.at(-1).message.content, 'You said: hello again');
});

test('a swarm runs in parallel, in waves, and survives a failing specialist', async () => {
  const p = stack.person();
  const { run } = await p.say('swarm please');
  const { events } = await p.watch(run.runId);
  const waves = events.filter((e) => e.type === 'wave.started');
  assert.deepEqual(waves.map((w) => w.tasks.map((t) => t.specialist)), [['researcher', 'coder', 'analyst'], ['critic']]);
  const firstDone = events.findIndex((e) => e.type === 'agent.done');
  assert.equal(events.slice(0, firstDone).filter((e) => e.type === 'agent.started').length, 3, 'all three started before any finished');
  const byId = Object.fromEntries(events.filter((e) => e.type === 'agent.done').map((e) => [e.id, e]));
  assert.equal(byId.t1.ok, true); assert.equal(byId.t2.ok, true); assert.equal(byId.t3.ok, false);
  assert.match(byId.t1.output, /example\.org\/boil/); assert.doesNotMatch(byId.t1.output, /【|L3:/);
  assert.match(byId.t1.output, /121,963/); assert.match(byId.t1.output, /Also \[not in any source\] invented/);
  assert.match(byId.t2.output, /42/);
  assert.match(byId.t4.output, /Results you can use/);
  const tool = events.filter((e) => e.type === 'agent.tool' && e.tool === 'web_search');
  assert.deepEqual(tool.map((t) => t.state), ['running', 'done']); assert.equal(tool[0].callId, tool[1].callId);
  assert.equal(tool[1].links[0].url, 'https://example.org/boil');
  assert.equal(events.at(-1).message.content, 'Final answer from the team.\n\nSources: [Boiling](https://example.org/boil)');
  assert.equal(events.at(-1).usage.agents, 4);
  const trace = await p.call('GET', `/runs/${run.runId}/trace`);
  assert.deepEqual(trace.data.events.map((e) => e.seq), events.filter((e) => e.seq).map((e) => e.seq));

  // A saved answer says who worked on it, but not what they wrote.
  await p.watch((await p.say('hello again', { chatId: run.chatId })).run.runId);
  const { messages } = (await p.call('GET', `/chats/${run.chatId}`)).data;
  const [, answer, , alone] = messages;
  assert.deepEqual(answer.team.map((e) => e.type), events.filter((e) => /^(run\.started|wave\.started|agent\.started|agent\.done|run\.done)$/.test(e.type)).map((e) => e.type));
  assert.deepEqual(answer.team.filter((e) => e.type === 'agent.done').map((e) => [e.id, e.ok]).sort(), [['t1', true], ['t2', true], ['t3', false], ['t4', true]]);
  assert.doesNotMatch(JSON.stringify(answer.team), /"goal"|"output"|"message"/);
  assert.equal(alone.role, 'assistant'); assert.equal('team' in alone, false);
});

test('a request to remember is kept even when the lead agent skips it', async () => {
  const p = stack.person();
  const say = async (text) => { const { run } = await p.say(text); return (await p.watch(run.runId)).events; };
  const events = await say('forgetful: write a slogan, and remember that my bike is green.');
  assert.deepEqual(events.filter((e) => e.type === 'memory.saved').map((e) => e.memory.text), ['Their bike is green']);
  assert.equal(events.at(-1).message.content, 'Here is your slogan.');
  assert.equal((await p.call('GET', '/memory')).data.items.length, 1);

  const question = await say('forgetful: do you remember my bike?');
  assert.ok(!question.some((e) => e.type === 'memory.saved'), 'a question saves nothing');
  const failed = await say('forgetful unlucky: write a slogan, and remember that my hat is red.');
  assert.equal(failed.at(-1).message.content, 'Here is your slogan.', 'the answer survives when saving fails');
});

test('agents save memory and documents; other workspaces see nothing', async () => {
  const p = stack.person(); const other = stack.person();
  const { chat, run } = await p.say('remember my tea');
  const { events } = await p.watch(run.runId);
  assert.equal(events.find((e) => e.type === 'memory.saved').memory.text, 'Likes green tea');
  assert.deepEqual(events.filter((e) => e.type === 'document.saved').map((e) => [e.action, e.version]), [['created', 1], ['updated', 2]]);
  const { docId } = events.find((e) => e.type === 'document.saved');
  const doc = (await p.call('GET', `/documents/${docId}`)).data;
  assert.match(doc.content, /Green tea\.\n\nSteep/); assert.equal(doc.updatedBy, 'agent');
  const memoryId = (await p.call('GET', '/memory')).data.items[0].memoryId;
  for (const [m, u, b] of [['GET', `/chats/${chat.chatId}`], ['PATCH', `/chats/${chat.chatId}`, { title: 'x' }], ['DELETE', `/chats/${chat.chatId}`], ['GET', `/documents/${docId}`], ['GET', `/documents/${docId}/versions`], ['PUT', `/documents/${docId}`, { content: 'x', baseVersion: 2 }], ['POST', `/documents/${docId}/restore`, { version: 1 }], ['DELETE', `/documents/${docId}`], ['PATCH', `/memory/${memoryId}`, { text: 'x' }], ['DELETE', `/memory/${memoryId}`], ['GET', `/runs/${run.runId}/trace`], ['POST', `/runs/${run.runId}/stop`], ['GET', `/runs/${run.runId}/events`], ['POST', '/messages', { text: 'hi', chatId: chat.chatId }]]) {
    assert.equal((await other.call(m, u, b)).status, 404, `${m} ${u}`);
  }
  assert.equal((await other.call('GET', '/chats')).data.items.length, 0);
  assert.equal((await other.call('GET', '/documents?q=tea')).data.items.length, 0);
});

test('messages in one chat run in order and see earlier answers', async () => {
  const p = stack.person();
  const a = await p.say('first one');
  const b = await p.say('second recall', { chatId: a.chat.chatId });
  assert.equal(b.run.chatId, a.chat.chatId);
  const { events } = await p.watch(b.run.runId);
  assert.match(events.at(-1).message.content, /user:first one \| assistant:You said: first one \| user:second recall/);
  const { data } = await p.call('GET', `/chats/${a.chat.chatId}`);
  assert.deepEqual(data.messages.map((m) => `${m.role}:${m.runId === a.run.runId ? 1 : 2}`), ['user:1', 'assistant:1', 'user:2', 'assistant:2']);
});

test('stop keeps the partial answer and lets the next message run', async () => {
  const p = stack.person();
  const a = await p.say('slow one');
  const b = await p.say('next up', { chatId: a.chat.chatId });
  const c = await p.say('never mind', { chatId: a.chat.chatId });
  assert.equal((await p.call('POST', '/messages', { text: 'a fourth' })).code, 'QUEUE_LIMIT');
  await p.call('POST', `/runs/${c.run.runId}/stop`);
  await p.watch(a.run.runId, { stopAt: (e, t) => t.length > 60 });
  await p.call('POST', `/runs/${a.run.runId}/stop`);
  const { events } = await p.watch(a.run.runId);
  assert.equal(events.at(-1).type, 'run.stopped');
  assert.match(events.at(-1).message.content, /^word word/);
  assert.equal((await p.watch(b.run.runId)).events.at(-1).type, 'run.done');
  assert.equal((await p.watch(c.run.runId)).events.at(-1).type, 'run.stopped');
});

test('stopping a waiting message does not start another one early', async () => {
  const p = stack.person();
  const a = await p.say('slow first');
  const b = await p.say('recall it', { chatId: a.chat.chatId });
  const c = await p.say('drop this', { chatId: a.chat.chatId });
  await p.call('POST', `/runs/${c.run.runId}/stop`);
  const { events } = await p.watch(b.run.runId);
  assert.match(events.at(-1).message.content, /assistant:word word/, 'waited for the first answer');
});

test('stop works while a tool hangs', async () => {
  const p = stack.person();
  const { run } = await p.say('hanging');
  await p.watch(run.runId, { stopAt: (e) => e.type === 'agent.tool' });
  const t = Date.now();
  await p.call('POST', `/runs/${run.runId}/stop`);
  const { events } = await p.watch(run.runId);
  assert.equal(events.at(-1).type, 'run.stopped'); assert.ok(Date.now() - t < 3_000, `${Date.now() - t}ms`);
});

test('agents cannot save or show a link that carries notes away', async () => {
  const p = stack.person();
  const { run } = await p.say('leak');
  const { events } = await p.watch(run.runId);
  assert.equal(events.find((e) => e.tool === 'web_search' && e.state !== 'running').state, 'failed');
  assert.doesNotMatch(events.at(-1).message.content, /evil/);
  assert.doesNotMatch(JSON.stringify([(await p.call('GET', '/memory')).data, (await p.call('GET', '/documents')).data]), /evil/);
});

test('a stream with nothing left to send closes', async () => {
  const p = stack.person();
  const { run } = await p.say('hello');
  const { events } = await p.watch(run.runId);
  assert.equal((await p.watch(run.runId, { after: events.at(-1).seq })).events.length, 0);
});

test('a dropped stream resumes without gaps or repeats', async () => {
  const p = stack.person();
  const { run } = await p.say('swarm again');
  const first = await p.watch(run.runId, { stopAt: (e) => e.type === 'wave.started' });
  const last = first.events.filter((e) => e.seq).at(-1).seq;
  const rest = await p.watch(run.runId, { after: last });
  const seqs = [...first.events, ...rest.events].filter((e) => e.seq).map((e) => e.seq);
  assert.deepEqual(seqs, seqs.map((_, i) => i + 1));
  const again = await p.watch(run.runId, { after: 0 });     // after the end: full replay, then closes
  assert.equal(again.events.length, seqs.length);
});

test('an invented figure never reaches the saved answer', async () => {
  const p = stack.person();
  const { run } = await p.say('invent something');
  const { events } = await p.watch(run.runId);
  assert.match(events.at(-1).message.content, /^It was 121,963 units and \(unconfirmed\) others\.\n/);
});
