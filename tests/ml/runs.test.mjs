// A run on the server, from the order to its deletion: what the page gets back, in which order, and that the numbers
// are those of the same training in the browser.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { PASS, browser, bytes, close, lanes, listen, log, remains, sleep, tables, until, unpack } from './stand.mjs';
import { runModel } from '../../services/ml/shared/core/run.js';
import { makeSet } from '../../services/ml/shared/data/server.js';
import linear from '../../services/ml/shared/models/linear-regression/model.js';

after(close);

test('a model without data: the order, its events one after the other, its result and its model', async () => {
  const me = browser(), run = await me.slow({ steps: 12, ms: 40 }, { name: '  Mine\u202e ', seed: 7 });
  assert.deepEqual([run.status, run.position, run.inLine, run.name, run.seed, run.where, run.data.kind, run.params], ['queued', 1, 1, 'Mine', 7, 'server', 'none', { steps: 12, ms: 40 }]);
  const ears = me.listen(run.id);
  const end = await me.ends(run.id);
  await ears.done;
  assert.deepEqual([end.status, end.step, end.of, end.code, end.why], ['done', 12, 12, null, null]);
  assert.ok(end.memory > 20e6 && end.ms > 300 && end.startedAt >= end.createdAt && end.finishedAt >= end.startedAt);
  assert.deepEqual(end.curves, { step: Array.from({ length: 12 }, (_, i) => i + 1), loss: end.curves.loss });
  const kept = ears.events.filter((e) => e.seq);
  assert.deepEqual(kept.map((e) => e.seq), kept.map((_, i) => i + 1));
  const told = kept.filter((e) => e.type !== 'run.log');               // its log has tests of its own (facts.test.mjs)
  assert.deepEqual([told[0].type, told[1].type, told.at(-1).type], ['run.queued', 'run.started', 'run.done']);
  assert.deepEqual(kept.filter((e) => e.type === 'run.progress').flatMap((e) => e.points.map((p) => p.step)), end.curves.step);
  assert.equal(kept.at(-1).run.modelId, end.modelId);

  const model = (await me.get(`/runs/${run.id}/model`)).data;
  assert.deepEqual([model.id, model.runId, model.model, model.state], [end.modelId, run.id, 'test-slow', { steps: 12 }]);
  assert.deepEqual((await me.get(`/models/${model.id}`)).data, model);
  assert.equal((await me.patch(`/models/${model.id}`, { name: 'Best' })).data.model.name, 'Best');
  assert.deepEqual((await me.get('/models?model=test-slow')).data.items.map((m) => m.name), ['Best']);

  // Deleted: the run, its model and all its numbers, at once.
  assert.equal((await me.del(`/runs/${run.id}`)).http, 200);
  for (const url of [`/runs/${run.id}`, `/runs/${run.id}/model`, `/models/${model.id}`, `/runs/${run.id}/events`]) assert.equal((await me.get(url)).http, 404, url);
  await until('the numbers are gone', () => remains(run.id) + remains(model.id) === 0);
  assert.deepEqual((await me.get('/status')).data.you.bytes, 0);
});

test('a sample set: the same scores and the same model as in the browser', async () => {
  const me = browser(), { id } = await me.order({ model: 'linear-regression', way: 'mini', params: { rounds: 30 }, seed: 5, data: { set: 'concrete', rows: 400, seed: 3 } }), run = await me.ends(id);
  assert.equal(run.status, 'done', run.code);
  const here = runModel(linear, { data: makeSet('concrete', { rows: 400, seed: 3 }), params: run.params, way: run.way, seed: 5, look: false });
  for await (const _ of here) { /* to its end */ }
  const result = await here.result, near = (a, b) => assert.ok(Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(b)), `${a} ${b}`);
  for (const key of ['r2', 'rmse', 'mae']) near(run.scores.test[key], result.scores.test[key]);
  assert.deepEqual((await me.get(`/runs/${id}/model`)).data.state, JSON.parse(JSON.stringify(result.save())));
});

test('rows that come along, as a pack and as JSON, give the same', async () => {
  const me = browser(), X = Float64Array.from({ length: 240 }, (_, i) => Math.sin(i * 1.7)), y = Float64Array.from({ length: 80 }, (_, i) => 2 * X[i * 3] - X[i * 3 + 2] + 1);
  const columns = ['a', 'b', 'c'].map((name) => ({ name, kind: 'number' })), head = { d: 3, columns, target: { name: 'y', kind: 'number' }, run: { model: 'linear-regression', where: 'server', seed: 2 } };
  const one = await me.post('/runs', bytes(head, X, y));
  assert.equal(one.http, 202, one.text);
  const a = await me.ends(one.data.run.id), b = await me.ends((await me.order({ model: 'linear-regression', seed: 2, data: { d: 3, x: [...X], y: [...y], columns, target: head.target } })).id);
  assert.deepEqual([a.status, b.status, a.data.kind, a.data.rows, a.data.features], ['done', 'done', 'own', 80, 3]);
  assert.deepEqual(a.scores, b.scores);
  assert.ok(a.scores.test.r2 > 0.999);
  // What came along is not kept after the end.
  assert.equal(tables().own.prepare('SELECT COUNT(*) FROM inputs').pluck().get(), 0);
});

test('the recipe of a saved data set can grow, shrink and go, and its size follows', async () => {
  const me = browser(), { id, bytes: size } = await me.save(), of = async (recipe) => { const a = await me.patch(`/datasets/${id}`, { recipe }); assert.equal(a.http, 200, a.text); return [a.data.dataset.recipe, a.data.dataset.bytes - size]; };
  const [long, more] = await of({ target: 'c', task: 'regression' });
  assert.ok(long.target === 'c' && more > 10);
  const [short, less] = await of({ target: 'a' });
  assert.ok(short.target === 'a' && less < more && less > 0);
  assert.deepEqual(await of(null), [null, 0]);
  await me.del(`/datasets/${id}`);
});

test('a saved data set: sent, listed, changed, trained with its recipe, and deleted with its runs', async () => {
  const me = browser(), columns = [{ name: 'a', kind: 'number' }, { name: 'b', kind: 'number' }, { name: 'kind', kind: 'class', classes: ['x', 'y'] }], rows = 90;
  const X = Float64Array.from({ length: rows * 3 }, (_, i) => (i % 3 === 2 ? Math.floor(i / 3) % 2 : Math.sin(i) + (i % 3 === 0 ? (Math.floor(i / 3) % 2) * 4 : 0)));
  const saved = await me.post('/datasets', bytes({ columns, name: 'Flowers', source: 'csv', recipe: { target: 'kind' } }, X));
  assert.equal(saved.http, 201, saved.text);
  const { id } = saved.data.dataset;
  assert.deepEqual((await me.get('/datasets')).data.items.map((d) => [d.name, d.rows, d.columns.length]), [['Flowers', 90, 3]]);
  const back = unpack((await me.get(`/datasets/${id}/rows`)).buf);
  assert.deepEqual([...back.X], [...X]);
  assert.equal((await me.patch(`/datasets/${id}`, { name: 'Roses' })).data.dataset.name, 'Roses');
  const order = { model: 'logistic-regression', data: { dataset: id } };
  const ran = await me.ends((await me.order(order)).id);
  assert.deepEqual([ran.status, ran.data.kind, ran.data.id, ran.data.classes, ran.data.features], ['done', 'dataset', id, 2, 2], ran.error);
  assert.ok(ran.scores.test.accuracy > 0.9);
  assert.deepEqual((await me.get(`/runs?dataset=${id}`)).data.items.map((r) => r.id), [ran.id]);
  const gone = await me.del(`/datasets/${id}`);
  assert.deepEqual([gone.http, gone.data.deleted], [200, true]);
  for (const url of [`/datasets/${id}`, `/datasets/${id}/rows`, `/runs/${ran.id}`, `/models/${ran.modelId}`]) assert.equal((await me.get(url)).http, 404, url);
  await until('its rows are gone', () => remains(id) === 0);
});

test('stopped: the page hears it at once, and what was learned comes with its scores', async () => {
  const me = browser(), { id } = await me.slow({ steps: 100000, ms: 5 }), ears = me.listen(id);
  await me.runs(id);
  const t = performance.now(), told = await me.post(`/runs/${id}/stop`);
  assert.deepEqual([told.http, told.data.run.status, told.data.run.stopping, told.data.run.why], [200, 'running', true, null]);
  await until('it is told', () => ears.of('stopping').length);
  assert.ok(performance.now() - t < 500);
  const run = await me.ends(id); await ears.done;
  assert.deepEqual([run.status, run.code, !!run.modelId, run.stopping, run.why], ['stopped', null, true, false, null]);
  assert.ok(performance.now() - t < 2000, 'it doesn\'t wait for the five seconds when it is ready');
  assert.deepEqual([ears.of('stopping')[0].within, ears.events.at(-1).type, ears.events.at(-1).result.stopped], [5000, 'run.stopped', 'user']);
  assert.ok(run.curves.step.length > 0);
});
test('one that does not listen is ended after five seconds, and the next one was told so', async () => {
  const me = browser(), next = browser(), { id } = await me.order({ model: 'test-bad', way: 'hang' });
  await until('it works', async () => (await me.run(id)).curves?.loss?.length || (await me.run(id)).status === 'running' && lanes.server.jobs[0]?.step === 0 && lanes.server.jobs[0].written > 0);
  const two = await next.slow({ steps: 2, ms: 1 }), before = (await next.run(two.id)).estimateMs, t = performance.now();
  await me.post(`/runs/${id}/stop`); await me.post(`/runs/${id}/stop`);
  const { estimateMs } = await next.run(two.id);
  assert.ok(estimateMs > 3000 && estimateMs <= 7000, `${before} ms before, ${estimateMs} now`);
  await sleep(4000); assert.equal((await me.run(id)).status, 'running');
  const run = await me.ends(id), took = performance.now() - t;
  assert.deepEqual([run.status, run.modelId], ['stopped', null]);
  assert.ok(took > 4900 && took < 7000, `${took} ms`);
  assert.equal((await next.ends(two.id)).status, 'done');
  assert.equal(lanes.server.jobs.length, 0);
});
test('deleted while it is stopping, by itself or with its account: no five seconds', async () => {
  for (const [what, end] of [['the run', (me, id) => me.del(`/runs/${id}`)], ['the account', (me) => me.ask('DELETE', '/player/me', { password: PASS })]]) {
    const me = browser(), next = browser(); if (what === 'the account') await me.join('stopping1');
    const { id } = await me.order({ model: 'test-bad', way: 'hang' });
    await until('it works', () => lanes.server.jobs[0]?.run.id === id && lanes.server.jobs[0].written > 0);
    const two = await next.slow({ steps: 2, ms: 1 });
    await me.post(`/runs/${id}/stop`);
    const t = performance.now(), gone = await end(me, id);
    assert.equal(gone.http, 200, gone.text);
    assert.equal((await next.ends(two.id)).status, 'done');
    assert.ok(performance.now() - t < 3000, `${what}: ${performance.now() - t} ms`);
  }
});

test('too much memory while it is stopping: ended by the limit, not by the five seconds', async () => {
  // It takes its memory without ever listening. On a full computer the limit can be there before the stop: then once more.
  for (let i = 0, in_time = false; !in_time; i++) {
    assert.ok(i < 8, 'the stop never came before the limit');
    const me = browser(), { id } = await me.order({ model: 'test-bad', way: 'deafBuffers' });
    await until('it works', () => !lanes.server.jobs.length || (lanes.server.jobs[0].run.id === id && lanes.server.jobs[0].written > 0));
    const t = performance.now(), told = await me.post(`/runs/${id}/stop`), run = await me.ends(id);
    in_time = told.data?.run?.stopping === true;
    if (!in_time) continue;
    assert.deepEqual([run.status, run.modelId], ['stopped', null]);
    assert.ok(performance.now() - t < 3000, `${performance.now() - t} ms`);
  }
});

test('deleted while it works: the process ends, the line goes on, nothing is written any more', async () => {
  const me = browser(), { id } = await me.slow({ steps: 100000, ms: 5 });
  await me.runs(id);
  const next = await me.slow({ steps: 2, ms: 1 }), ears = me.listen(id);
  await until('it listens', () => ears.events.length);
  assert.equal((await me.del(`/runs/${id}`)).http, 200);
  await ears.done;
  const after2 = await me.ends(next.id);
  assert.equal(after2.status, 'done', `${after2.code} ${log.slice(-3).join('\n')}`);
  assert.equal(tables().own.prepare('SELECT COUNT(*) FROM events WHERE id = ?').pluck().get(id), 0);
});

test('the stream goes on where it was: after a break, from the middle, and after the end', async () => {
  const me = browser(), { id } = await me.slow({ steps: 60, ms: 25 }), first = me.listen(id);
  await until('a few events', () => first.events.filter((e) => e.seq).length >= 4);
  first.close();
  const last = first.events.filter((e) => e.seq).at(-1).seq;
  await sleep(500);
  const second = me.listen(id, last), all = me.listen(id);
  await Promise.all([second.done, all.done]);
  const seqs = (ears) => ears.events.filter((e) => e.seq).map((e) => e.seq);
  assert.deepEqual([...seqs(first), ...seqs(second)], seqs(all));
  assert.deepEqual(seqs(all), seqs(all).map((_, i) => i + 1));
  const late = me.listen(id, 2);
  await late.done;
  assert.deepEqual(seqs(late), seqs(all).slice(2));
  // EventSource says it in a header.
  const text = (await me.get(`/runs/${id}/events`, { headers: { 'last-event-id': '3' } })).text;
  assert.equal(/^id: (\d+)/m.exec(text)[1], '4');
  const nobody = listen(browser(), id);
  await nobody.done;
  assert.equal(nobody.http, 404);
});

test('watched: pictures come with the events, and not without asking', async () => {
  const me = browser();
  for (const look of [true, false]) {
    const { id } = await me.order({ model: 'test-slow', way: 'pictures', params: { steps: 5, ms: 30 }, look }), ears = me.listen(id);
    await ears.done;
    const views = ears.of('progress').flatMap((e) => [e, ...(e.frames ?? [])]).flatMap((f) => (f.views ? [f.views] : []));
    assert.equal(views.length > 0, look);
    if (look) assert.deepEqual(views.at(-1).scatter.points, { x: [5, 2], y: [3, 4] });
  }
});

test('a quick run that is watched: every frame arrives once and in order, and nothing of it stands there twice', async () => {
  const me = browser(), { id } = await me.order({ model: 'test-slow', way: 'pictures', params: { steps: 150, ms: 0 }, look: true }), ears = me.listen(id);
  await ears.done;
  const all = ears.of('progress'), frames = all.flatMap((e) => e.frames ?? [e]);
  assert.deepEqual(frames.map((f) => f.step), Array.from({ length: 150 }, (_, i) => i + 1));
  assert.ok(all.some((e) => e.frames) && frames.every((f) => f.say === `Step ${f.step}` && f.views.scatter.points.x[0] === f.step));
  for (const e of all.filter((one) => one.frames)) assert.deepEqual([e.say, e.views, e.step], [undefined, undefined, e.frames.at(-1).step]);
  assert.ok((await me.run(id)).curves.loss.length >= 100);                // the points are thinned, the frames are not
});

test('the same order twice is one run, and another browser with the same number has its own', async () => {
  const me = browser(), you = browser(), request = 'abcdefghijklmnopqrstuv', order = { model: 'test-slow', where: 'server', params: { steps: 1 }, request };
  const [a, b] = await Promise.all([me.post('/runs', order), me.post('/runs', order)]), c = await me.post('/runs', order), d = await you.post('/runs', order);
  assert.equal(new Set([a, b, c].map((r) => r.data.run.id)).size, 1);
  assert.notEqual(d.data.run.id, a.data.run.id);
  await Promise.all([me.ends(a.data.run.id), you.ends(d.data.run.id)]);
});

test('lists in pages, filters, names and comparing', async () => {
  const me = browser(), ids = [];
  for (let i = 0; i < 5; i++) { const { id } = i % 2 ? await me.slow({ steps: i + 1, ms: 0 }) : await me.order({ model: 'linear-regression', data: { set: 'concrete', rows: 100 } }); ids.push(id); await me.ends(id); }
  const seen = [];
  for (let after = '', page; page?.next !== null; after = `&after=${page.next}`) { page = (await me.get(`/runs?limit=2${after}`)).data; seen.push(...page.items.map((r) => r.id)); }
  assert.deepEqual(seen, [...ids].reverse());
  assert.deepEqual((await me.get('/runs?model=test-slow')).data.items.map((r) => r.id), [ids[3], ids[1]]);
  assert.equal((await me.patch(`/runs/${ids[0]}`, { name: 'First' })).data.run.name, 'First');
  const both = (await me.get(`/runs/compare?ids=${ids[1]},${ids[3]}`)).data;
  assert.deepEqual([both.runs.map((r) => r.id), both.differ], [[ids[1], ids[3]], ['params.steps']]);
  assert.ok(both.runs.every((r) => r.curves.loss.length));
  for (const list of ['', ids[0], [...ids, ...ids.map((id) => id.replace(/./, 'x'))].join(',')]) assert.equal((await me.get(`/runs/compare?ids=${list}`)).http, 400);
});

test('settings are put inside their limits, and what does not fit together is refused before anybody waits', async () => {
  const me = browser(), run = await me.slow({ steps: 9e9, ms: -5, more: 'x', __proto__: { a: 1 } }, { way: 'nonsense' });
  assert.deepEqual([run.params, run.way], [{ steps: 1e6, ms: 0 }, 'usual']);
  await me.post(`/runs/${run.id}/stop`);
  for (const [order, http, code] of [
    [{ model: 'nothing-like-it', data: null }, 404, 'NO_MODEL'],
    [{ model: 'linear-regression', data: null }, 400, 'UNFIT'],
    [{ model: 'test-slow', data: { set: 'concrete' } }, 400, 'UNFIT'],
    [{ model: 'linear-regression', data: { set: 'nothing' } }, 400, 'VALIDATION'],
    [{ model: 'linear-regression', data: { set: 'concrete', rows: 5_000_000 } }, 413, 'TOO_BIG'],
    [{ model: 'linear-regression', where: 'gpu', data: { set: 'concrete' } }, 503, 'GPU_OFF'],
    [{ model: 'linear-regression', where: 'moon', data: { set: 'concrete' } }, 400, 'VALIDATION'],
    [{ model: '../../etc/passwd', data: null }, 400, 'VALIDATION'],
  ]) { const no = await me.post('/runs', { where: 'server', ...order }); assert.deepEqual([no.http, no.code], [http, code], `${JSON.stringify(order)} ${no.text}`); assert.ok(no.message.length > 15 && !/[\\/]\w+[\\/]/.test(no.message)); }
});

test('without a key there is a sentence, never a 401, and the status is for everybody', async () => {
  const me = browser(), none = { headers: { 'x-client-key': null } };
  for (const [method, url] of [['GET', '/runs'], ['POST', '/runs'], ['GET', '/datasets'], ['GET', `/runs/${'a'.repeat(22)}/events`], ['DELETE', `/runs/${'a'.repeat(22)}`]]) {
    const no = await me.ask(method, `/ml${url}`, method === 'GET' ? undefined : {}, none);
    assert.deepEqual([no.http, no.code], [400, 'CLIENT_KEY'], url);
  }
  const all = await me.get('/status', none);
  assert.deepEqual([all.http, all.data.you, all.data.server.on], [200, null, true]);
  assert.ok((await me.get('/sets', none)).data.items.length > 20);
});
