// Somebody who wants what belongs to another person: with the number of it, another key, no key, a made-up cookie, the
// key of a guest who joined, through lists, comparisons, orders, streams and pieces. Every answer has to be the one for
// something that doesn't exist, and nothing of anybody may stand in a log line, an error or the owner's page.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const { address, base, browser, close, db, log, tables, vault, bytes, sleep } = await import('./stand.mjs');
const { madeFile, order } = await import('./file.mjs');
const { newId } = await import('../../services/ml/store.js');

after(close);
const SECRET = 'Patients of Dr Secret', COLUMN = 'hidden illness', columns = [{ name: COLUMN, kind: 'number' }, { name: 'b', kind: 'number' }], X = Float64Array.from({ length: 80 }, (_, i) => i + 0.987654);
const ada = browser();
/** A data set, a finished run on it, its model, a run at work and a run with a file. */
async function fill(me) {
  const set = await me.save(SECRET, X, columns);
  const run = await me.ends((await me.order({ model: 'k-means', name: SECRET, data: { dataset: set.id } })).id);
  const file = madeFile({ rows: 9000, size: 3000 }), fed = (await me.order(order(file))).id;
  await me.post(`/runs/${fed}/pause`);
  const live = (await me.slow({ steps: 1e6, ms: 2 })).id;
  await me.runs(live);
  assert.ok(run.modelId, run.code);
  return { set: set.id, run: run.id, model: run.modelId, live, fed, file };
}
const has = await fill(ada);
const state = () => JSON.stringify(['ml_datasets', 'ml_models'].map((t) => db.prepare(`SELECT * FROM ${t} ORDER BY id`).all()).concat(db.prepare('SELECT id, owner, name, status = \'running\' AS works, datasetId, lane FROM ml_runs ORDER BY id').all()));

/** Every request with a number in it, for the things of `has`. */
const requests = (of) => [
  ['GET', `/datasets/${of.set}`], ['GET', `/datasets/${of.set}/rows`], ['PATCH', `/datasets/${of.set}`, { name: 'mine now' }], ['PATCH', `/datasets/${of.set}`, { recipe: { task: null, target: null } }], ['DELETE', `/datasets/${of.set}`],
  ['POST', '/runs', { model: 'k-means', where: 'server', data: { dataset: of.set } }], ['GET', `/runs?dataset=${of.set}`],
  ...[of.run, of.live, of.fed].flatMap((id) => [['GET', `/runs/${id}`], ['PATCH', `/runs/${id}`, { name: 'mine now' }], ['DELETE', `/runs/${id}`], ['GET', `/runs/${id}/events`], ['GET', `/runs/${id}/events?after=1`], ['POST', `/runs/${id}/stop`, {}], ['POST', `/runs/${id}/pause`, {}],
    ['POST', `/runs/${id}/resume`, { print: has.file.print }], ['POST', `/runs/${id}/move`, { where: 'gpu' }], ['GET', `/runs/${id}/model`], ['PUT', `/runs/${id}/pieces/0/0`, has.file.piece?.(0) ?? Buffer.alloc(64)]]),
  ['GET', `/models/${of.model}`], ['PATCH', `/models/${of.model}`, { name: 'mine now' }], ['DELETE', `/models/${of.model}`],
];
const nothing = { set: newId(), run: newId(), live: newId(), fed: newId(), model: newId() };
const bare = (a) => ({ http: a.http, text: a.text, headers: [...a.headers].filter(([name]) => !['date', 'etag', 'x-request-id'].includes(name)) });
/** The same answers for what belongs to Ada as for what never was. */
async function sees(who, what) {
  const before = state(), real = requests(has), made = requests(nothing);
  for (let i = 0; i < real.length; i++) {
    const [method, url, body] = real[i], [, other] = made[i], a = await who.ask(method, `/ml${url}`, body), b = await who.ask(method, `/ml${other}`, body);
    assert.equal(a.http, 404, `${what}: ${method} ${url.replace(/[\w-]{22}/, ':id')} gave ${a.http} ${a.text.slice(0, 200)}`);
    assert.deepEqual(bare(a), bare(b), `${what}: ${method} ${url}`);
  }
  assert.equal(state(), before, `${what}: something changed`);
}

test('somebody else with the numbers: as if it was not there, byte for byte', async () => { await sees(browser(), 'another key'); });
test('the same network, another browser', async () => { await sees(browser({ from: ada.from }), 'same address'); });
test('somebody with an account, and somebody who has things of their own', async () => {
  const ben = browser(); await ben.join('ben'); await ben.save();
  await sees(ben, 'an account');
});

test('no key, odd keys, cookies that are made up: no work of anybody, and never a 401', async () => {
  const before = state(), made = Buffer.alloc(32, 7).toString('base64url');
  for (const [headers, cookie, want] of [[{ 'x-client-key': null }, null, 'CLIENT_KEY'], [{ 'x-client-key': '' }, null, 'CLIENT_KEY'], [{ 'x-client-key': 'x' }, null, 'CLIENT_KEY'], [{ 'x-client-key': "' OR 1=1 --" }, null, 'CLIENT_KEY'], [{ 'x-client-key': null }, made, 'CLIENT_KEY'], [{}, made, 'NOT_FOUND'], [{}, `${made.slice(1)}=`, 'NOT_FOUND'],
    [{ 'x-client-key': db.prepare('SELECT owner FROM ml_runs WHERE id = ?').pluck().get(has.run) }, null, null], [{ 'x-client-key': db.prepare('SELECT owner FROM ml_runs WHERE id = ?').pluck().get(has.run).slice(2) }, null, 'NOT_FOUND']]) {
    for (const [method, url, body] of requests(has)) {
      const a = await browser({ cookie }).ask(method, `/ml${url}`, body, { headers });
      assert.ok([400, 404].includes(a.http), `${JSON.stringify(headers)} ${method} ${url}: ${a.http}`);
      if (want) assert.equal(a.code, want, url);
    }
  }
  // Without a key the page can still ask what there is.
  const a = await browser().get('/status', { headers: { 'x-client-key': null } });
  assert.equal(a.http, 200);
  assert.equal(state(), before);
});

test('a run of hers that is stopped by herself makes room for the others here', async () => { await ada.post(`/runs/${has.live}/stop`); assert.equal((await ada.ends(has.live)).status, 'stopped'); });

test('other pages, and requests without one, get nothing at all', async () => {
  for (const origin of ['https://evil.example', 'null', 'https://www.siddharthfulia.com.evil.example', null]) for (const [method, url, body] of requests(has).slice(0, 12)) {
    const a = await ada.ask(method, `/ml${url}`, body, { headers: { origin } });
    assert.deepEqual([a.http, a.headers.get('access-control-allow-origin')], [403, null], `${origin} ${method}`);
  }
  // A form can't send our header.
  assert.equal((await ada.ask('DELETE', `/ml/runs/${has.run}`, undefined, { headers: { 'x-player': null } })).http, 403);
  assert.equal((await ada.ask('POST', `/ml/runs/${has.live}/stop`, {}, { headers: { 'content-type': 'text/plain' } })).http, 403);
});

test('lists: only the own things, on every page and with every filter', async () => {
  const ben = browser(), own = [];
  for (let i = 0; i < 7; i++) own.push((await ben.save(`Ben ${i}`)).id);
  for (const list of ['/datasets', '/runs', '/models']) for (const query of ['', '?limit=3', '?limit=1000', '?limit=-1', '?limit=0', '?model=test-slow', '?status=done', '?owner=x&id=1']) {
    let next = '', seen = [], pages = 0;
    do { const a = await ben.get(`${list}${query || '?x=1'}${next && `&after=${encodeURIComponent(next)}`}`); assert.equal(a.http, 200, a.text); seen = seen.concat(a.data.items); next = a.data.next; pages += 1; } while (next && pages < 20);
    assert.ok(!Object.values(has).some((id) => typeof id === 'string' && JSON.stringify(seen).includes(id)) && !JSON.stringify(seen).includes('Secret'), list + query);
    if (list === '/datasets') assert.deepEqual(seen.map((s) => s.id).sort(), [...own].sort(), query);
  }
  // A marker for the next page taken from Ada's list, or made up, only says where to begin in the own one.
  const marks = [(await ada.get('/runs?limit=1')).data.next, (await ada.get('/datasets?limit=1')).data.next, '1.x', `${Date.now() + 1e9}.${'z'.repeat(22)}`, "0' OR 1=1", '9'.repeat(400)].filter(Boolean);
  for (const mark of marks) { const a = await ben.get(`/datasets?after=${encodeURIComponent(mark)}`); assert.ok([200, 400].includes(a.http)); assert.ok(!a.text.includes('Secret') && !a.text.includes(has.set)); }
  assert.deepEqual((await ben.get(`/runs?dataset=${own[0]}`)).data.items, []);
});

test('comparing with a foreign run says the same as with one that never was', async () => {
  const ben = browser(), a = await ben.ends((await ben.slow({ steps: 1 })).id), b = await ben.ends((await ben.slow({ steps: 2 })).id);
  assert.equal((await ben.get(`/runs/compare?ids=${a.id},${b.id}`)).data.runs.length, 2);
  const foreign = await ben.get(`/runs/compare?ids=${a.id},${has.run}`), never = await ben.get(`/runs/compare?ids=${a.id},${nothing.run}`);
  assert.deepEqual([foreign.http, bare(foreign)], [404, bare(never)]);
  assert.equal((await ben.get(`/runs/compare?ids=${has.run},${has.live}`)).http, 404);
  assert.ok([400, 404].includes((await ben.get(`/runs/compare?ids=${a.id}&ids=${has.run}`)).http));
});

test('joining: the key of the guest opens nothing any more, the account does, from anywhere', async () => {
  const eve = browser(), things = { set: (await eve.save('Before joining')).id }; things.run = (await eve.ends((await eve.order({ model: 'k-means', data: { dataset: things.set } })).id)).id;
  const old = browser({ key: eve.key });
  assert.equal((await old.get(`/datasets/${things.set}`)).http, 200);
  await eve.join('eve');
  assert.equal((await eve.get(`/datasets/${things.set}`)).http, 200);
  // Somebody else at the same computer, without the cookie.
  for (const url of [`/datasets/${things.set}`, `/datasets/${things.set}/rows`, `/runs/${things.run}`, `/runs/${things.run}/events`, `/runs/${things.run}/model`]) assert.equal((await old.get(url)).http, 404, url);
  for (const list of ['/datasets', '/runs', '/models']) assert.deepEqual((await old.get(list)).data.items, [], list);
  // Another computer with the account.
  const phone = browser(); await phone.login('eve');
  assert.equal((await phone.get(`/runs/${things.run}`)).data.run.id, things.run);
  // After logging out the same browser is a guest without anything.
  await eve.ask('POST', '/player/logout', {});
  assert.equal((await eve.get(`/runs/${things.run}`)).http, 404);
});

test('the PC of the card only gets the run that is its turn, and a visitor has no way to its files', async () => {
  for (const [method, url] of [['GET', `/gpu-worker/ml-job/${has.run}`], ['GET', `/gpu-worker/ml-job/${has.live}`], ['GET', `/gpu-worker/ml-piece/${has.fed}/0/0`], ['POST', '/gpu-worker/ml-complete'], ['POST', '/gpu-worker/ml-keep']]) {
    for (const headers of [{}, { authorization: 'Bearer x' }, { authorization: `Bearer ${ada.key}` }]) {
      const res = await fetch(base + url, { method, headers: { 'content-type': 'application/json', 'x-real-ip': address(), 'x-client-key': ada.key, ...headers }, body: method === 'POST' ? JSON.stringify({ runId: has.run, workerId: 'x', result: {} }) : undefined });
      assert.equal(res.status, 401, url);
    }
    const a = await fetch(base + url, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.GPU_WORKER_TOKEN}` }, body: method === 'POST' ? JSON.stringify({ runId: has.run, workerId: 'x', result: {}, at: [0, 0], keep: {} }) : undefined }), text = await a.text();
    // The end of a run that is over already is only thanked for: the PC may say it twice.
    assert.ok([400, 410].includes(a.status) || (url.endsWith('complete') && text === '{"status":true,"message":"ok","data":{"ok":true}}'), `${url} ${a.status} ${text}`);
    assert.ok(!text.includes('Secret') && !text.includes(COLUMN));
  }
});

test('nothing of anybody in a log line, an error, the page of the owner or the status', async () => {
  const page = await browser().ask('GET', '/admin/ml', undefined, vault()), no = await browser().ask('GET', '/admin/ml');
  assert.deepEqual([page.http, no.http], [200, 401]);
  const words = [SECRET, 'Secret', COLUMN, '0.987654', ada.key, ada.from, 'eve', ...Object.values(has).filter((v) => typeof v === 'string'), tables().q.runById.get({ id: has.run }).owner];
  for (const [where, text] of [['the page of the owner', page.text], ['the status', (await browser().get('/status')).text]]) for (const word of words) assert.ok(!text.includes(word), `${word} on ${where}`);
  // Faults as well: a broken order, and one inside the database.
  const real = tables().p.addRows;
  tables().p.addRows = { run() { throw new Error(`SQLITE: ${SECRET} C:\\data\\private.db`); } };
  const a = await ada.post('/datasets', bytes({ columns, name: SECRET }, X));
  tables().p.addRows = real;
  assert.equal(a.http, 500);
  assert.ok(!/SQLITE|private|Secret/.test(a.text), a.text);
  await sleep(30);
  const said = log.join('\n').replace(/SQLITE: Patients of Dr Secret C:\\data\\private\.db/g, '(made here)');
  for (const word of words) assert.ok(!said.includes(word), `${word} in the log`);
});
