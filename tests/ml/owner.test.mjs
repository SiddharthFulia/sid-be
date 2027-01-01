// The owner of the site: sees what goes on and whose it is, never what is in it, and can stop and delete anything. What is
// deleted goes the same way as with the visitor's own button. Without the vault nothing of this answers.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const { base, browser, bytes, close, config: { DAY }, db, lanes, lieIn, log, remains, second, sleep, tables, until, vault, worker } = await import('./stand.mjs');
const { madeFile, order } = await import('./file.mjs');
const { default: adminRoutes } = await import('../../routes/admin/index.js');
const store = await import('../../services/ml/store.js');
const { ACTS } = await import('../../services/ml/ownerActs.js'), { LIVE } = await import('../../services/ml/ownerLive.js');
const { SQL, WALK, list, waysFor } = await import('../../services/ml/ownerLists.js'), { numberOf } = await import('../../services/ml/ownerPeople.js');
const { LISTS_TO_TRY } = await import('./ownerAsks.mjs');

after(close);
const boss = browser(), key = { ...vault(), origin: 'http://localhost:3170' };
key.headers['x-client-key'] = null;
const ask = async (method, url, body, { headers = key.headers } = {}) => boss.ask(method, `/admin/ml${url}`, body, { headers });
const ok = async (...args) => { const a = await ask(...args); assert.equal(a.http, 200, `${args[0]} ${args[1]}: ${a.text}`); return a.data; };
const count = (table, where = '1') => db.prepare(`SELECT COUNT(*) FROM ${table} WHERE ${where}`).pluck().get();
const ownerFor = (id, table = 'ml_runs') => db.prepare(`SELECT owner FROM ${table} WHERE id = ?`).pluck().get(id);
const empty = async () => { for (const lane of Object.values(lanes)) lane.closed = null; store.inOne(() => { db.prepare('DELETE FROM ml_runs').run(); db.prepare('DELETE FROM ml_datasets').run(); }); db.prepare('DELETE FROM ml_owner_log').run(); const { letGoOfDeleted } = await import('../../services/ml/line.js'); letGoOfDeleted(); await store.clear(); };

const SECRET = { column: 'hidden illness', label: 'very ill', name: 'Ward seven' }, NUMBER = 4711.987654;
const columns = [{ name: SECRET.column, kind: 'number' }, { name: 'kind', kind: 'class', classes: [SECRET.label, 'well'] }], X = Float64Array.from({ length: 120 }, (_, i) => (i % 2 ? i % 4 === 1 ? 1 : 0 : NUMBER + i));

// Everything the owner can ask for. A new route has to be written down here, and somebody has to think about what it shows.
const ROUTES = [
  'GET /admin/ml', 'GET /admin/ml/live', 'GET /admin/ml/runs', 'GET /admin/ml/datasets', 'GET /admin/ml/models', 'GET /admin/ml/people', 'GET /admin/ml/log',
  'POST /admin/ml/search', 'POST /admin/ml/delete', 'POST /admin/ml/places/:where', 'POST /admin/ml/runs/:id/stop',
  'DELETE /admin/ml/runs/:id', 'DELETE /admin/ml/datasets/:id', 'DELETE /admin/ml/models/:id', 'DELETE /admin/ml/people/:no',
];
/** What may stand in a line of a list. Settings, scores, columns, recipes and results are not among it. */
const MAY = {
  runs: ['id', 'name', 'model', 'where', 'kind', 'rows', 'columns', 'status', 'why', 'code', 'error', 'step', 'of', 'bytes', 'memory', 'temperature', 'ms', 'createdAt', 'startedAt', 'finishedAt', 'modelBytes', 'person'],
  datasets: ['id', 'name', 'rows', 'columns', 'bytes', 'createdAt', 'updatedAt', 'endsAt', 'runs', 'models', 'person'],
  models: ['id', 'runId', 'name', 'model', 'bytes', 'createdAt', 'person'],
  people: ['no', 'kind', 'name', 'id', 'figure', 'bytes', 'mostBytes', 'datasets', 'runs', 'models', 'lastAt'],
};
const PERSON = ['no', 'kind', 'name', 'id', 'figure'];

test('the routes of the owner are these, each behind the vault, and none of them leads to rows, columns, recipes or results', async () => {
  const found = adminRoutes.stack.filter((l) => l.route?.path.startsWith('/admin/ml')).flatMap((l) => Object.keys(l.route.methods).map((m) => ({ name: `${m.toUpperCase()} ${l.route.path}`, guards: l.route.stack.map((s) => s.name) })));
  assert.deepEqual(found.map((r) => r.name).sort(), [...ROUTES].sort());
  for (const { name, guards } of found) assert.equal(guards[0], 'requireVault', name);
  const me = browser(), set = await me.save(SECRET.name, X, columns), run = await me.ends((await me.order({ model: 'k-means', name: SECRET.name, data: { dataset: set.id } })).id);
  assert.ok(run.modelId, run.code);
  const before = JSON.stringify(['ml_datasets', 'ml_runs', 'ml_models'].map((t) => db.prepare(`SELECT id FROM ${t}`).all()));
  // Without the login, with a wrong one, and with the cookie and key of a visitor: not one of them.
  for (const headers of [{}, { authorization: 'Bearer nonsense' }, { authorization: key.headers.authorization.slice(0, -2) }]) {
    for (const route of ROUTES) {
      const [method, path] = route.split(' '), url = path.slice('/admin/ml'.length).replace(':id', run.id).replace(':no', numberOf(ownerFor(run.id))).replace(':where', 'server');
      const a = await me.ask(method, `/admin/ml${url}`, method === 'POST' ? { kind: 'runs', ids: [run.id], on: false } : undefined, { headers });
      assert.deepEqual([a.http, a.code], [401, 'VAULT_REQUIRED'], route);
    }
  }
  assert.equal(JSON.stringify(['ml_datasets', 'ml_runs', 'ml_models'].map((t) => db.prepare(`SELECT id FROM ${t}`).all())), before);
  assert.equal(lanes.server.closed, null);
  // With it: addresses one could think of give nothing.
  for (const url of [`/runs/${run.id}`, `/runs/${run.id}/result`, `/runs/${run.id}/events`, `/runs/${run.id}/model`, `/datasets/${set.id}`, `/datasets/${set.id}/rows`, `/models/${run.modelId}`, `/people/${numberOf(ownerFor(run.id))}`]) assert.equal((await ask('GET', url)).http, 404, url);
});

test('what the lists show: names, sizes, times and whose it is, and nothing that is in the data', async () => {
  const guest = browser(), ada = browser(); await ada.join('adas-id');
  for (const me of [guest, ada]) {
    const set = await me.save(SECRET.name, X, columns);
    await me.ask('PATCH', `/ml/datasets/${set.id}`, { recipe: { task: 'classification', target: 'kind' } });
    await me.ends((await me.order({ model: 'k-means', name: SECRET.name, params: {}, data: { dataset: set.id } })).id);
  }
  await guest.ends((await guest.order({ model: 'test-bad', way: 'throw' })).id);
  const all = [];
  for (const kind of Object.keys(MAY)) {
    const data = await ok('GET', `/${kind}`);
    assert.ok(data.items.length >= 2, kind);
    for (const item of data.items) { assert.deepEqual(Object.keys(item).filter((k) => !MAY[kind].includes(k)), [], kind); if (item.person) assert.deepEqual(Object.keys(item.person).filter((k) => !PERSON.includes(k)), []); }
    all.push(data, (await ask('POST', '/search', { kind, q: kind === 'people' ? 'Ada' : 'ward' })).data);
    assert.ok(all.at(-1).items.length, `${kind} found by the beginning of the name`);
  }
  all.push(await ok('GET', '/log'), await ok('GET', ''));
  const text = JSON.stringify(all), hash = ownerFor((await guest.get('/runs')).data.items[0].id).slice(2);
  assert.ok(text.includes(SECRET.name) && text.includes('"Ada"') && text.includes('adas-id') && text.includes(`Guest ${hash.slice(0, 6)}`));
  for (const [what, secret] of Object.entries({ column: SECRET.column, label: SECRET.label, number: String(NUMBER).slice(0, 7), recipe: 'classification', settings: '"params"', scores: '"scores"', 'the whole hash of a guest': hash, 'a key': guest.key, address: 'ipHash' })) assert.ok(!text.includes(secret), what);
  // What a visitor called something is in no log line, and no search is in an address.
  assert.deepEqual(log.filter((l) => l.includes(SECRET.name)), []);
  assert.equal((await ok('GET', '/runs?q=ward')).items.length, (await ok('GET', '/runs')).items.length, 'a search in the address is not looked at');
  // A page that has some on show asks how these stand now. What is gone isn't among them.
  const [one, two] = (await ok('GET', '/runs')).items, now = (await ask('POST', '/search', { kind: 'runs', ids: [two.id, one.id, 'x'.repeat(22), 'no id', one.id] })).data;
  assert.deepEqual(now, { items: [two, one], next: null, total: null });
  for (const ids of ['all', [1], Array(101).fill(one.id)]) assert.equal((await ask('POST', '/search', { kind: 'runs', ids })).http, 400);
  assert.equal((await ask('POST', '/search', { kind: 'people', ids: ['1'] })).http, 400);
  const people = (await ok('GET', '/people')).items, room = store.roomOf(ownerFor((await ada.get('/runs')).data.items[0].id)), me = people.find((p) => p.id === 'adas-id');
  assert.deepEqual([me.kind, me.name, me.datasets, me.runs, me.models, me.bytes], ['account', 'Ada', room.datasets, room.runs, room.models, room.bytes]);
  assert.ok(me.lastAt > Date.now() - 60_000);
});

test('each list goes down an index: nothing is walked through, and nothing is sorted but the few lines of one person', async () => {
  const owners = { person: ownerFor((await ok('GET', '/runs?order=old')).items[0].id), account: 'a:1' };
  const plan = (sql) => { const names = Object.fromEntries([...sql.matchAll(/@(\w+)/g)].map(([, name]) => [name, null])); return db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(names).map((r) => r.detail); };
  let n = 0;
  for (const { kind, query, what } of LISTS_TO_TRY(owners)) for (const { sql } of waysFor(kind, what)) {
    const said = plan(sql), name = `${kind} ${JSON.stringify(query)}: ${said.join(' + ')}`;
    n += 1;
    // The two halves of a search for a name are read one after the other, as they come.
    assert.deepEqual(said.filter((d) => /\bSCAN\b/.test(d) && !/^SCAN \(subquery-\d+\)$/.test(d)), [], name);
    if (!query.person) assert.ok(!said.some((d) => /TEMP B-TREE/.test(d)), name);
    assert.match(said.join(), /USING (COVERING )?INDEX|USING PRIMARY KEY/, name);
  }
  assert.ok(n > 60, `${n} questions`);
  for (const sql of [...Object.values(SQL), ...Object.values(ACTS), LIVE.failed, LIVE.today].filter((s) => s !== ACTS.places)) assert.ok(!plan(sql).some((d) => /\bSCAN\b/.test(d) && !/SCAN r\b/.test(d)), `${sql}: ${plan(sql)}`);
});

test('many lines, many of them alike: no page leaves one out or shows one twice, and every filter finds what a walk through all of it finds', async () => {
  await empty();
  const at = Date.now(), model = ['a-model', 'b-model', 'c-model'], owners = ['k:'.padEnd(42, 'a'), 'k:'.padEnd(42, 'b'), 'a:1', 'a:12', 'k:'.padEnd(18, 'c').padEnd(42, '1')], names = [null, 'Iris', 'iris', 'IRIS two', 'Irmgard', 'Ärger', "100%_'"], states = ['done', 'done', 'done', 'failed', 'stopped', 'paused'];
  const add = db.prepare("INSERT INTO ml_runs (id, owner, name, model, params, seed, lane, kind, rows, columns, status, queuedAt, bytes, ms, createdAt, finishedAt, until, endsAt) VALUES (@id, @owner, @name, @model, '{}', 1, @lane, 'none', 0, 0, @status, @at, @bytes, @ms, @at, @at, @until, @endsAt)");
  const addModel = db.prepare('INSERT INTO ml_models (id, runId, owner, name, model, bytes, createdAt) VALUES (@id, @runId, @owner, @name, @model, @bytes, @at)'), addSet = db.prepare("INSERT INTO ml_datasets (id, owner, name, source, rows, columns, bytes, createdAt, updatedAt, endsAt) VALUES (@id, @owner, @name, 'file', 1, 1, @bytes, @at, @at, @endsAt)");
  let random = 7; const pick = (l) => { random = (random * 48271) % 2147483647; return l[random % l.length]; };
  db.transaction(() => {
    for (let i = 0; i < 1500; i++) {
      const line = { id: store.newId(), owner: pick(owners), name: pick(names), model: pick(model), lane: pick(['server', 'gpu']), status: pick(states), at: at - pick([1, 2, 3, 4]) * 1000, bytes: pick([10, 20, 30]), ms: pick([0, 5, 9]), until: null, endsAt: at + DAY };
      if (line.status === 'paused') line.until = at + DAY;
      add.run(line);
      if (i % 2) addModel.run({ ...line, id: store.newId(), runId: line.id });
      if (i % 3 === 0) addSet.run({ ...line, id: store.newId(), name: line.name ?? 'Mine' });
    }
  })();
  const rows = (kind) => db.prepare(`SELECT * FROM ml_${kind}`).all();
  const truth = (kind, q) => rows(kind).filter((r) => (!q.status || r.status === q.status) && (!q.where || r.lane === q.where) && (!q.model || r.model === q.model) && (!q.person || numberOf(r.owner) === q.person) && (!q.q || (r.name !== null && /^[\x20-\x7e]*$/.test(q.q) && r.name.toLowerCase().startsWith(q.q.toLowerCase()))));
  const by = { new: 'createdAt', old: 'createdAt', big: 'bytes', long: 'ms' };
  const reads = async (kind, query, limit) => { const out = []; let after = null, pages = 0; do { const p = await list(kind, { ...query, limit, ...(after && { after }) }); assert.ok(p.items.length <= limit); out.push(...p.items); after = p.next; pages += 1; assert.ok(pages < 2000, 'it goes round in circles'); } while (after); return out; };
  const asks = [];
  for (const o of ['new', 'old', 'big', 'long']) for (const more of [{}, { status: 'done' }, { status: 'failed' }, { where: 'gpu' }, { model: 'b-model' }, { person: 'g'.padEnd(17, 'a') }, { person: '1' }, { model: 'b-model', status: 'paused' }, { person: '12', where: 'server', status: 'stopped' }, { model: 'never' }]) asks.push(['runs', { order: o, ...more }]);
  for (const q of ['i', 'iris', 'IRIS T', 'zzz', '100%_', 'ir']) { asks.push(['runs', { q }], ['runs', { q, status: 'failed' }], ['datasets', { q }], ['models', { q, model: 'c-model' }]); }
  for (const o of ['new', 'old', 'big']) asks.push(['datasets', { order: o }], ['datasets', { order: o, person: '12' }], ['models', { order: o }], ['models', { order: o, model: 'a-model' }], ['models', { order: o, person: '1', model: 'a-model' }]);
  for (const [kind, query] of asks) for (const limit of [7, 100]) {
    const got = await reads(kind, query, limit), want = truth(kind, query), what = `${kind} ${JSON.stringify(query)} by ${limit}`;
    assert.equal(new Set(got.map((r) => r.id)).size, got.length, `${what}: one came twice`);
    assert.deepEqual(got.map((r) => r.id).sort(), want.map((r) => r.id).sort(), what);
    const values = got.map((r) => (query.q ? r.name.toLowerCase() : r[by[query.order]]));
    for (let i = 1; i < values.length; i++) assert.ok(query.q || query.order === 'old' ? values[i - 1] <= values[i] : values[i - 1] >= values[i], `${what}: the order`);
  }
  for (const order of ['big', 'many']) for (const who of ['account', 'guest', undefined]) {
    const got = await reads('people', { order, ...(who && { who }) }, 2), want = db.prepare("SELECT owner FROM ml_room WHERE owner <> ''").pluck().all().filter((o) => !who || (o[0] === 'a') === (who === 'account'));
    assert.deepEqual(got.map((p) => p.no).sort(), want.map(numberOf).sort(), `people ${order} ${who}`);
  }
  // Two filters that fit nobody: the answer stops before it holds anybody up, and says where to go on.
  const lines = WALK.lines; WALK.lines = 200;
  const short = await list('runs', { order: 'big', model: 'never' });
  assert.deepEqual([short.items.length, typeof short.next], [0, 'string']);
  assert.equal((await reads('runs', { order: 'big', model: 'b-model', status: 'failed' }, 30)).length, truth('runs', { model: 'b-model', status: 'failed' }).length);
  WALK.lines = lines;
  // Made up: a sentence, never an error of the database.
  for (const url of ['/runs?after=nonsense', '/runs?after=W10', `/runs?after=${Buffer.from('[0,"x","y"]').toString('base64url')}`, `/runs?after=${Buffer.from('[9,1,"y"]').toString('base64url')}`, '/runs?status=nonsense', '/runs?where=moon', '/runs?order=random()', '/datasets?order=long', "/runs?model=' OR 1", '/people?who=me', '/people?order=new']) { const a = await ask('GET', url); assert.deepEqual([a.http, a.code], [400, 'VALIDATION'], url); }
  for (const no of ['0', '999', 'gffffffffffffffff', 'k:aaaa', "1' OR 1=1", 'g']) assert.equal((await ask('GET', `/runs?person=${encodeURIComponent(no)}`)).http, 404, no);
  for (const body of [{}, { kind: 'rows' }, { kind: ['runs'] }]) assert.equal((await ask('POST', '/search', body)).http, 400);
  await empty();
});

test('deleting: gone from every file as with the visitor, a run at work is ended first, and the press is written down without a name', async () => {
  const me = browser(), other = browser(), Y = X.map((v, i) => (i % 2 ? v : v * 1.5));
  const keeps = await other.save('Theirs'), set = await me.save(SECRET.name, Y, columns), done = await me.ends((await me.order({ model: 'k-means', data: { dataset: set.id } })).id);
  const loose = await me.ends((await me.slow({ steps: 2 })).id), marks = [Buffer.from(Y.buffer, 160, 64), SECRET.column];
  for (const mark of marks) assert.ok(lieIn(mark).length);
  // A model alone: its run stays.
  const before = store.roomOf(ownerFor(loose.id)), a = await ok('DELETE', `/models/${loose.modelId}`);
  assert.deepEqual([a.deleted.models, a.deleted.runs, a.deleted.bytes, (await me.run(loose.id)).modelId], [1, 0, before.bytes - store.roomOf(ownerFor(loose.id)).bytes, null]);
  assert.deepEqual((await ok('DELETE', `/runs/${loose.id}`)).deleted.runs, 1);
  // The table, with its run and the model of that.
  const b = await ok('DELETE', `/datasets/${set.id}`);
  assert.deepEqual([b.deleted.datasets, b.deleted.runs, b.deleted.models], [1, 1, 1]);
  await until('everything is wiped', () => !marks.some((mark) => lieIn(mark).length) && !count('ml_gone'));
  assert.equal(remains(set.id) + remains(done.id) + remains(loose.id), 0);
  // One at work: its stream ends, the place is free, and the next one begins.
  const work = await me.slow({ steps: 1e6, ms: 1 }), next = await other.slow({ steps: 3 }), ears = me.listen(work.id);
  await me.runs(work.id);
  await ok('DELETE', `/runs/${work.id}`);
  await ears.done;
  assert.equal((await me.get(`/runs/${work.id}`)).http, 404);
  assert.equal((await other.ends(next.id)).status, 'done');
  // Twice, and things that never were.
  for (const url of [`/runs/${work.id}`, `/datasets/${set.id}`, `/models/${done.modelId}`, `/runs/${store.newId()}`, '/runs/x', '/people/77', '/people/gaaaaaaaaaaaaaaaa']) { const no = await ask('DELETE', url); assert.deepEqual([no.http, no.code], [404, 'NOT_FOUND'], url); }
  assert.ok((await other.get(`/datasets/${keeps.id}`)).http === 200, 'what belongs to somebody else is still there');
  const { items } = await ok('GET', '/log'), text = JSON.stringify(db.prepare('SELECT * FROM ml_owner_log').all());
  assert.deepEqual(items.map(({ what, kind, many }) => [what, kind, many]), [['delete', 'runs', 1], ['delete', 'datasets', 1], ['delete', 'runs', 1], ['delete', 'models', 1]]);
  for (const mark of [SECRET.name, set.id, done.id, work.id, numberOf(ownerFor(keeps.id, 'ml_datasets'))]) assert.ok(!text.includes(mark));
});

test('many at once, up to 200, and a person with everything', async () => {
  await empty();
  const me = browser(), other = browser(), ids = [];
  for (let i = 0; i < 5; i++) ids.push((await me.save(`Table ${i}`)).id);
  const run = await me.ends((await me.order({ model: 'k-means', data: { dataset: ids[0] } })).id), stays = await other.ends((await other.slow({ steps: 2 })).id);
  for (const [body, code] of [[{ kind: 'datasets', ids: [] }, 400], [{ kind: 'datasets', ids: Array(201).fill('x') }, 400], [{ kind: 'rows', ids }, 400], [{ kind: '__proto__', ids }, 400], [{ kind: 'datasets', ids: 'all' }, 400], [{ kind: 'datasets', ids: [1] }, 400], [{}, 400]]) assert.equal((await ask('POST', '/delete', body)).http, code, JSON.stringify(body).slice(0, 80));
  assert.equal(count('ml_datasets'), 5);
  const some = await ok('POST', '/delete', { kind: 'datasets', ids: [ids[0], ids[0], ids[1], store.newId()] });
  assert.deepEqual([some.deleted.datasets, some.deleted.runs, some.deleted.models, some.missing], [2, 1, 1, 1]);
  const [{ at: _at, ...press }] = (await ok('GET', '/log')).items;
  assert.deepEqual(press, { what: 'delete', kind: 'datasets', many: 2 }, 'the press is written down with how many really went');
  await until('it is wiped', () => remains(run.id) === 0);
  // A guest: with one at work, one in the line and the tables.
  const work = await me.slow({ steps: 1e6, ms: 1 }); await me.runs(work.id); await me.slow({ steps: 1 });
  const no = numberOf(ownerFor(work.id)), person = (await ok('GET', '/people')).items.find((p) => p.no === no);
  assert.deepEqual([person.kind, person.datasets, person.runs], ['guest', 3, 2]);
  const gone = await ok('DELETE', `/people/${no}`);
  assert.deepEqual([gone.deleted.datasets, gone.deleted.runs, gone.deleted.bytes], [3, 2, person.bytes + (gone.deleted.bytes - person.bytes)]);
  assert.deepEqual([(await me.get('/runs')).data.items, (await me.get('/datasets')).data.items], [[], []]);
  await until('the place is free', () => !(lanes.server.working ?? lanes.server.jobs?.[0]));
  assert.equal((await other.run(stays.id)).status, 'done', 'nobody else lost anything');
  assert.equal((await ask('DELETE', `/people/${no}`)).http, 404);
  // An account: its things go, the account stays.
  const ada = browser(); await ada.join('stays'); await ada.save();
  const { items: [found] } = (await ask('POST', '/search', { kind: 'people', q: 'stays' })).data;
  assert.equal(found.id, 'stays');
  assert.equal((await ok('POST', '/delete', { kind: 'people', ids: [found.no, '999'] })).missing, 1);
  assert.deepEqual([(await ada.get('/datasets')).data.items, (await ada.get('/status')).data.you.signedIn], [[], true]);
  const sums = ['datasets', 'runs', 'models'].map((t) => count(`ml_${t}`)), room = store.roomOf('');
  assert.deepEqual([room.datasets, room.runs, room.models], sums);
});

test('stopping: the visitor keeps what was learned, also from the line', async () => {
  const me = browser(), work = await me.slow({ steps: 1e6, ms: 1 }), waits = await me.slow({ steps: 5 });
  await me.runs(work.id);
  const a = await ok('POST', `/runs/${waits.id}/stop`, {});
  assert.deepEqual([a.run.status, Object.keys(a.run).filter((k) => !MAY.runs.includes(k))], ['stopped', []]);
  await ok('POST', `/runs/${work.id}/stop`, {});
  const run = await me.ends(work.id);
  assert.ok(run.status === 'stopped' && run.result && run.modelId, 'with its scores and its model');
  const twice = await ask('POST', `/runs/${work.id}/stop`, {});
  assert.deepEqual([twice.http, twice.code], [409, 'NOT_NOW']);
  assert.equal((await ask('POST', `/runs/${store.newId()}/stop`, {})).http, 404);
});

test('a place is closed: nobody new, who works goes on, who waits keeps the place, and it is still closed after a restart', async () => {
  const me = browser(), other = browser(), work = await me.slow({ steps: 1e6, ms: 1 }); await me.runs(work.id);
  const waits = await other.slow({ steps: 2 });
  for (const [where, body, code] of [['server', {}, 400], ['server', { on: 'no' }, 400], ['moon', { on: false }, 404], ['__proto__', { on: false }, 404]]) assert.equal((await ask('POST', `/places/${where}`, body)).http, code);
  const a = await ok('POST', '/places/server', { on: false, why: '  A new disk \u0000 comes  ' });
  assert.deepEqual([a.on, a.closed.why], [false, 'A new disk comes']);
  const no = await other.post('/runs', { model: 'test-slow', where: 'server', params: {}, data: null });
  assert.deepEqual([no.http, no.code, no.data.where], [503, 'PLACE_OFF', null]);
  assert.match(no.message, /^Nothing new trains on the server right now\. Training in the browser works as always\.$/);
  assert.ok(!no.text.includes('disk'), 'the reason is for the owner');
  const { server } = (await other.get('/status')).data;
  assert.deepEqual([server.on, server.closed, server.estimateMs], [false, true, null]);
  await worker().beat();
  assert.deepEqual([(await other.post('/runs', { model: 'test-slow', where: 'server', params: {}, data: null })).data.where], ['gpu'], 'the other place is offered');
  // The run at work ends as it would have, and the slot stays empty.
  await me.post(`/runs/${work.id}/stop`); assert.ok((await me.ends(work.id)).result);
  await sleep(300);
  assert.equal((await other.run(waits.id)).status, 'queued');
  assert.equal((await other.run(waits.id)).position, 1);
  await ok('POST', '/places/server', { on: false, why: 'twice' });
  await ok('POST', '/places/server', { on: true });
  assert.equal((await other.ends(waits.id)).status, 'done');
  assert.equal((await other.get('/status')).data.server.on, true);
  assert.deepEqual((await ok('GET', '/log')).items.slice(0, 2).map(({ what, kind }) => [what, kind]), [['on', 'server'], ['off', 'server']], 'pressed twice is one step');
  // The card: the PC gets nothing, also when it asks for a run it has heard of before.
  await ok('POST', '/places/gpu', { on: false });
  const pc = worker(), called = { id: store.newId() };
  await pc.beat(); assert.equal((await pc.get('/ml-next?workerId=the-pc')).data?.runId ?? null, null);
  const gone = await me.post('/runs', { model: 'test-slow', where: 'gpu', params: {}, data: null });
  assert.deepEqual([gone.code, gone.data.where], ['PLACE_OFF', 'server']);
  assert.equal((await pc.get(`/ml-job/${called.id}?workerId=the-pc`)).http, 410);
  await ok('POST', '/places/gpu', { on: true });
  await pc.beat({ off: true });
});

test('a closed place stays closed when the server starts again', async () => {
  const one = await second({ env: { ML_PORT: '' } }), me = browser({ base: one.base });
  await until('its tables are there and it is closed', async () => (await me.ask('POST', '/admin/ml/places/server', { on: false, why: 'x' }, { headers: key.headers })).http === 200);
  await one.stop();
  const two = await second({ folder: one.folder, env: { ML_PORT: '' } }), you = browser({ base: two.base });
  assert.equal((await you.get('/status')).data.server.closed, true);
  assert.equal((await you.post('/runs', { model: 'test-slow', where: 'server', params: {}, data: null })).code, 'PLACE_OFF');
  await two.stop();
});

/** The stream of the owner, as the page reads it. */
function watch() {
  const stop = new AbortController(), out = { events: [], close: () => stop.abort(), last: (type) => out.events.findLast((e) => e.type === `live.${type}`) };
  out.done = (async () => {
    const res = await fetch(`${base}/admin/ml/live`, { headers: key.headers, signal: stop.signal });
    Object.assign(out, { http: res.status, headers: res.headers });
    if (res.status !== 200) { out.text = await res.text(); return; }
    let text = '';
    for await (const part of res.body) { text += Buffer.from(part).toString('utf8'); for (let at; (at = text.indexOf('\n\n')) >= 0; text = text.slice(at + 2)) { const data = /^data: (.*)$/m.exec(text.slice(0, at))?.[1]; if (data) out.events.push(JSON.parse(data)); } }
    out.ended = true;
  })().catch((err) => { if (!stop.signal.aborted) out.error = err; });
  return out;
}
test('live: both places, who works and who waits, the card, the pieces and what went wrong, one picture for everybody', async () => {
  await empty();
  const { watching } = await import('../../services/ml/ownerLive.js'), { q } = tables(), room = q.room.get;
  const me = browser(), ada = browser(), bad = await me.ends((await me.order({ model: 'test-bad', way: 'throw' })).id);
  assert.equal(bad.status, 'failed');
  const work = await me.slow({ steps: 1e6, ms: 1 }); await me.runs(work.id); const waits = await ada.slow({ steps: 2 }, { name: SECRET.name });
  await worker().beat({ temperature: 61, memoryFree: 9e9 });
  const eyes = [watch(), watch(), watch()];
  await until('everybody sees something', () => eyes.every((e) => e.events.length >= 3));
  const now = eyes[0].last('now'), line = eyes[0].last('line'), failed = eyes[0].last('failed');
  assert.deepEqual([now.server.slots, now.server.closed, now.server.waiting, now.server.working.length, now.server.working[0].id, now.server.working[0].person.kind], [1, null, 1, 1, work.id, 'guest']);
  assert.ok(now.server.working[0].ms > 0 && now.memory.server > 1e6);
  assert.deepEqual([now.gpu.on, now.gpu.temperature, now.gpu.memoryFree, now.today.server.failed >= 1], [true, 61, 9e9, true]);
  assert.deepEqual([line.server.length, line.server[0].id, line.server[0].name, line.gpu], [1, waits.id, SECRET.name, []]);
  assert.deepEqual([failed.items[0].id, failed.items[0].code, typeof failed.items[0].error], [bad.id, 'FAILED', 'string']);
  for (const secret of ['"params"', '"scores"', 'ipHash', me.key, ownerFor(work.id).slice(2)]) assert.ok(!JSON.stringify(eyes[0].events).includes(secret), secret);
  // One picture a second, however many look.
  let asked = 0; q.room.get = (...args) => { if (args[0]?.owner === '') asked += 1; return room.apply(q.room, args); };
  await sleep(3000);
  q.room.get = room;
  assert.ok(asked <= 8, `${asked} times in 3 s for three pages`);
  const many = eyes[0].events.filter((e) => e.type === 'live.failed').length;
  assert.equal(many, 1, 'what does not change is not sent again');
  await ok('DELETE', `/runs/${waits.id}`);
  await until('it is out of the line', () => eyes[1].last('line').server.length === 0);
  await me.post(`/runs/${work.id}/stop`); await until('the place is empty', () => eyes[2].last('now').server.working.length === 0);
  // A file: pieces a second.
  const file = madeFile({ rows: 9000, size: 3000 }), fed = (await me.order(order(file))).id;
  await until('the line wants pieces', async () => (await me.run(fed))?.feed?.want.length || lanes.server.windowOf(fed));
  assert.ok((eyes[0].last('now').pieces.perSecond ?? null) !== null);
  await ok('DELETE', `/runs/${fed}`);
  for (const e of eyes) e.close();
  await until('nobody looks any more', () => watching() === 0);
  // Not more than twenty.
  const crowd = Array.from({ length: 21 }, () => watch());
  await until('all have an answer', () => crowd.every((e) => e.http));
  assert.deepEqual(crowd.map((e) => e.http).sort().slice(-2), [200, 429]);
  const { closeLive } = await import('../../controllers/admin/ml.js');
  closeLive();
  await until('all are closed', () => crowd.filter((e) => e.http === 200).every((e) => e.ended) && watching() === 0);
});

test('as long as the indexes are not there, the lists say so and visitors notice nothing', async () => {
  const env = { ML_PORT: '' }, one = await second({ env }), me = browser({ base: one.base }), runs = (who) => who.ask('GET', '/admin/ml/runs', undefined, { headers: key.headers });
  assert.equal((await runs(me)).http, 200);
  await one.in("db.exec('DROP INDEX idx_ml_runs_bytes'); return 1");
  await one.stop();
  // A version with one more index, and no good copy of the database from the last day: nothing may be added now.
  const two = await second({ folder: one.folder, env: { ...env, COPIES: 'on' } }), you = browser({ base: two.base });
  const no = await runs(you);
  assert.deepEqual([no.http, no.code, no.message], [503, 'NOT_READY', 'The lists are not ready yet. The server makes them the next time it starts.']);
  assert.equal(await two.in("return db.prepare(\"SELECT COUNT(*) FROM sqlite_master WHERE name = 'idx_ml_runs_bytes'\").pluck().get()"), 0);
  assert.equal((await you.ends((await you.slow({ steps: 1 })).id)).status, 'done');
  assert.equal((await you.ask('GET', '/admin/ml', undefined, { headers: key.headers })).http, 200, 'the counts need none of them');
  await two.stop();
  // And the next start that may do it does it.
  const three = await second({ folder: one.folder, env });
  assert.equal((await runs(browser({ base: three.base }))).http, 200);
  await three.stop();
});

test('nothing odd was logged', async () => {
  await sleep(50);
  assert.deepEqual(log.filter((l) => /ERROR/.test(l)), []);
});
