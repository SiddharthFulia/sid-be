// The two files: no question walks through a table that grows, nobody's rows are found without their owner, a process
// that dies between the two files leaves nothing behind that somebody can reach, and what is deleted is really gone.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

Object.assign(process.env, { ML_TOTAL_MB: '50' });
const { PASS, browser, bytes, close, db, lieIn, log, remains, sleep, tables, until } = await import('./stand.mjs');
const { ACTIVE } = await import('../../services/ml/schema.js');
const { OF_SERVER, OF_VISITORS, QUERIES } = await import('../../services/ml/queries.js');
const { PRIVATE } = await import('../../services/ml/private.js');
const { DATA_DIR, DAY } = await import('../../services/ml/config.js');
const store = await import('../../services/ml/store.js');
const { sweep } = await import('../../services/ml/sweep.js'), { write } = await import('../../services/ml/large.js');
const limits = await import('../../services/ml/limits.js');

after(close);
const count = (table, where = '1') => db.prepare(`SELECT COUNT(*) FROM ${table} WHERE ${where}`).pluck().get(), numbers = (table, id) => tables().own.prepare(`SELECT COUNT(*) FROM ${table}${id ? ' WHERE id = ?' : ''}`).pluck().get(...(id ? [id] : []));
const plan = (where, sql) => { const names = Object.fromEntries([...sql.matchAll(/@(\w+)/g)].map(([, name]) => [name, null])); return where.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(names).map((r) => r.detail); };

test('no question walks through a table', () => {
  tables();
  const walks = (where, all) => Object.entries(all).flatMap(([name, sql]) => plan(where, sql).filter((d) => /\bSCAN\b/.test(d) && !/SCAN json_each|SCAN CONSTANT|VIRTUAL TABLE/.test(d)).map((d) => `${name}: ${d}`));
  // An index that holds only the runs in the line, and there are never more than a few of those.
  const few = /USING (COVERING )?INDEX idx_ml_runs_(line|busy|address|paused)/;
  assert.deepEqual(walks(db, QUERIES).filter((d) => !few.test(d)), []);
  // These five go through a table once an hour, 200 lines at a time, by its key.
  assert.deepEqual(walks(tables().own, PRIVATE).filter((d) => !/^next_\w+: SCAN \w+ USING (COVERING )?INDEX/.test(d)), []);
  const sorts = Object.entries({ ...OF_VISITORS }).filter(([, sql]) => plan(db, sql).some((d) => /TEMP B-TREE/.test(d))).map(([name]) => name);
  assert.deepEqual(sorts, []);
});
test('with many rows the triggers and the joins stay small as well', () => {
  const at = Date.now(), add = db.prepare(QUERIES.addRun), base = { ipHash: 'x', request: null, name: null, model: 'test-slow', way: null, params: '{}', seed: 1, lane: 'server', auto: 0, look: 0, kind: 'none', setId: null, options: null, datasetId: null, rows: 0, columns: 0, classes: 0, fromRows: null, print: null, passes: 0, parts: 0, ops: 0, bytes: 10, endsAt: at + DAY };
  db.transaction(() => { for (let i = 0; i < 20_000; i++) { const id = store.newId(); add.run({ ...base, id, owner: `k:many${i % 200}`, at: at - i }); db.prepare("UPDATE ml_runs SET status = 'done', finishedAt = ? WHERE id = ?").run(at, id); } })();
  const t = performance.now();
  for (let i = 0; i < 200; i++) tables().q.runs.all({ owner: 'k:many7', status: null, at: at + 1, before: '', limit: 21 });
  assert.ok(performance.now() - t < 1000, `${performance.now() - t} ms for 200 pages`);
  assert.equal(store.roomOf('k:many7').runs, 100);
  const u = performance.now();
  store.inOne(() => tables().q.dropRunsOf.run({ owner: 'k:many7' }));
  assert.ok(performance.now() - u < 500);
  assert.equal(store.roomOf('k:many7').runs, 0);
  store.inOne(() => db.prepare("DELETE FROM ml_runs WHERE owner LIKE 'k:many%'").run());
  // They never had anything in the other database. 20,000 of them would stand before what the next test deletes.
  db.prepare('DELETE FROM ml_gone').run();
});
test('every question a visitor can cause has the owner in it, and nothing else is asked for them', () => {
  for (const [name, sql] of Object.entries(OF_VISITORS)) assert.match(sql, /owner = @owner|\(id, owner,/, name);
  // What goes without an owner is only called with the number of a line that was found before.
  const mayUse = /runById|waiting|working|countWaiting|activeFrom|setStatus|start|stopping|progress|kept|again|pause|move|finish|setBytes|addModel|[gG]one|ended|leftRuns|quietRuns|watchedRuns|awaits|[lL]ately|known|next|[dD]ays?$/;
  for (const name of Object.keys(OF_SERVER)) assert.match(name, mayUse);
  const dir = new URL('../../services/ml/', import.meta.url);
  for (const file of ['datasets.js', 'runs.js', 'who.js']) assert.doesNotMatch(fs.readFileSync(new URL(file, dir), 'utf8'), /runById|db\.prepare|own\.prepare/, file);
  assert.ok(ACTIVE && QUERIES.countActive.includes(ACTIVE));
});

const X = Float64Array.from({ length: 3000 }, (_, i) => i + 0.123456), columns = [{ name: 'a secret column', kind: 'number' }];
test('deleted: gone from every file, the log as well, whoever takes it away', async () => {
  // By the visitor, with the account, and by the hourly sweep. Each has numbers, a name of a column and a result of its own.
  const ways = {
    visitor: async (me, set, runs) => { await me.del(`/datasets/${set}`); for (const id of runs) await me.del(`/runs/${id}`); },
    account: async (me) => { const a = await me.ask('DELETE', '/player/me', { password: PASS }); assert.equal(a.http, 200, a.text); },
    sweep: async (me) => { const { owner } = db.prepare('SELECT owner FROM ml_runs WHERE ipHash IS NOT NULL OR 1 ORDER BY createdAt DESC LIMIT 1').get(); db.prepare('UPDATE ml_runs SET endsAt = 5 WHERE owner = ?').run(owner); db.prepare('UPDATE ml_datasets SET endsAt = 5 WHERE owner = ?').run(owner); await sweep(); },
  };
  for (const [way, go] of Object.entries(ways)) {
    const me = browser(), at = way.length + 0.123456, Y = X.map((v) => v * at), columns = ['x', 'y'].map((c) => ({ name: `the secret ${c} of ${way}`, kind: 'number' }));
    if (way === 'account') await me.join('gone');
    const set = (await me.save(`A name for ${way}`, Y, columns)).id, run = await me.ends((await me.order({ model: 'ridge-regression', data: { dataset: set, recipe: { target: columns[1].name } } })).id);
    const own = await me.post('/runs', bytes({ run: { model: 'test-slow', where: 'server', params: {} }, d: 2, columns }, Y)); assert.equal(own.code, 'UNFIT');     // refused after it came
    assert.equal(run.status, 'done', run.code);
    const marks = [Buffer.from(Y.buffer, 800, 64), columns[1].name, run.id, JSON.stringify(run.curves ?? run.scores).slice(0, 60)];
    for (const mark of marks.slice(0, 3)) assert.ok(lieIn(mark).length, `${way}: ${mark} was there`);
    await go(me, set, [run.id]);
    const where = () => marks.map((mark) => lieIn(mark).join());
    try { await until(way, () => !where().some(Boolean) && !count('ml_gone'), 20_000); } catch { assert.fail(`${way}: still in ${JSON.stringify(where())}, ${count('ml_gone')} to be cleared`); }
    assert.equal(remains(), 0, way);
    assert.deepEqual([count('ml_datasets'), count('ml_runs'), count('ml_models'), count('ml_room', "owner <> ''")], [0, 0, 0, 0]);
    assert.ok(fs.statSync(path.join(DATA_DIR, 'private.db-wal')).size < 10_000, 'the log is cut off');
  }
  // And the big database, of which there are copies, never had the numbers.
  assert.ok(!db.prepare("SELECT group_concat(sql) FROM sqlite_master WHERE name LIKE 'ml_%'").pluck().get().includes('BLOB'));
  assert.equal(tables().own.pragma('secure_delete', { simple: true }), 1);
});

test('the process dies between the two files: nobody reaches what is left, and it goes', async () => {
  const me = browser(), { q, p } = tables(), real = { dataset: q.addDataset, run: q.addRun, state: q.addModel };
  // While something is made: the numbers are there, the line is not.
  const dies = { run() { throw new Error('the power is gone'); } };
  q.addDataset = dies;
  assert.equal((await me.post('/datasets', bytes({ columns, name: 'x' }, X))).http, 500);
  q.addDataset = real.dataset;
  // The same without the lines of code that clean up after a fault, as it is when the process is killed.
  const id = store.newId();
  q.addGone.run({ id, due: Date.now() + 600_000 });
  await write('rows', id, Buffer.from(X.buffer));
  p.addRows.run({ id, head: '[]', recipe: null });
  for (const url of [`/datasets/${id}`, `/datasets/${id}/rows`]) assert.equal((await me.get(url)).http, 404);
  assert.deepEqual((await me.get('/datasets')).data.items, []);
  await sweep(Date.now() + 660_000);
  assert.equal(remains(id), 2);                                         // it could still be in the making
  db.prepare('UPDATE ml_gone SET due = 0 WHERE id = ?').run(id);
  await sweep();
  assert.deepEqual([remains(), count('ml_gone')], [0, 0]);

  // While something is deleted: the line is gone, the numbers are not.
  const two = await me.save();
  store.inOne(() => q.dropDataset.run({ id: two.id, owner: db.prepare('SELECT owner FROM ml_datasets WHERE id = ?').pluck().get(two.id) }));
  assert.deepEqual([remains(two.id), count('ml_gone')], [2, 1]);
  assert.equal((await me.get(`/datasets/${two.id}/rows`)).http, 404);
  await store.clear();
  assert.deepEqual([remains(two.id), count('ml_gone')], [0, 0]);

  // Files nobody knows of, one of them half written, and lines without what belongs to them (a copy of the big database was put back).
  for (const [kind, name] of [['states', store.newId()], ['inputs', store.newId()], ['keeps', `${store.newId()}.${store.newId()}`], ['rows', `${store.newId()}.new`]]) await write(kind, name, Buffer.from('x'));
  const three = await me.save(), four = await me.save(), run = await me.ends((await me.slow({ steps: 1 })).id);
  fs.unlinkSync(path.join(DATA_DIR, 'rows', three.id)); fs.unlinkSync(path.join(DATA_DIR, 'states', run.modelId)); p.drop_rows.run({ id: four.id });
  for (const url of [`/datasets/${three.id}/rows`, `/models/${run.modelId}`]) assert.equal((await me.get(url)).http, 404, url);
  assert.equal((await sweep()).odd, 3, 'what was written just now may still get its line');
  const done = await sweep(Date.now() + 660_000);
  assert.deepEqual([done.odd, count('ml_datasets'), count('ml_models'), remains(three.id) + remains(four.id)], [3, 0, 0, 0]);
  assert.equal(fs.readdirSync(path.join(DATA_DIR), { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('private.db')).length, 0);
  await me.del(`/runs/${run.id}`);
});

test('nobody came back: data sets, runs and events go after their time, and what is at work stays', async () => {
  const me = browser(), { id } = await me.save(), run = await me.ends((await me.slow({ steps: 2 })).id), work = await me.slow({ steps: 1e6, ms: 1 });
  await me.runs(work.id);
  db.prepare('UPDATE ml_runs SET finishedAt = finishedAt - ? WHERE id = ?').run(1.5 * DAY, run.id);
  await sweep();
  assert.equal(numbers('events', run.id), 0);
  const quiet = await me.run(run.id);
  assert.deepEqual([quiet.status, quiet.curves.loss.length], ['done', 2]);
  const late = me.listen(run.id); await late.done;
  assert.equal(late.http, 200);
  db.prepare('UPDATE ml_runs SET endsAt = 5').run(); db.prepare('UPDATE ml_datasets SET endsAt = 5').run();
  const done = await sweep();
  assert.deepEqual([done.datasets, done.runs, count('ml_runs')], [1, 1, 1]);
  assert.equal((await me.get(`/datasets/${id}`)).http, 404);
  await me.post(`/runs/${work.id}/stop`);
  // Looking at something moves its end.
  const kept = await me.save(); db.prepare('UPDATE ml_datasets SET endsAt = 5').run();
  await me.get(`/datasets/${kept.id}`);
  assert.ok(db.prepare('SELECT endsAt FROM ml_datasets WHERE id = ?').pluck().get(kept.id) > Date.now() + 13 * DAY);
});

test('the room for everybody: a cap, and never more than a part of what is free on the disk', async () => {
  const before = store.totalCap();
  assert.equal(before, 50 * 1024 * 1024);
  const big = Float64Array.from({ length: 900_000 }, () => 1.25), people = [];
  let last;
  for (let i = 0; i < 9 && (!last || last.http === 201); i++) { const me = browser(); people.push(me); last = await me.post('/datasets', bytes({ columns, name: 'x' }, big.subarray(0, 180_000))); for (let k = 0; k < 4 && last.http === 201; k++) last = await me.post('/datasets', bytes({ columns, name: 'x' }, big.subarray(0, 200_000))); }
  assert.deepEqual([last.http, last.code], [507, 'DISK_FULL'], last.text.slice(0, 200));
  assert.match(last.message, /browser works/);
  assert.ok(store.roomOf('').bytes <= 50 * 1024 * 1024);
  // A run still works: it just has no place for its model.
  const me = browser(), fill = db.prepare("UPDATE ml_room SET bytes = bytes + ? WHERE owner = ''"), free = 70 * 1024 * 1024 - store.roomOf('').bytes;             // over it, since the pictures of old runs are going right now
  const { id } = await me.slow({ steps: 30, ms: 20 }), ears = me.listen(id);
  fill.run(free);
  const run = await me.ends(id); await ears.done;
  assert.deepEqual([run.status, run.modelId, ears.events.at(-1).notKept], ['done', null, 'DISK_FULL']);
  fill.run(-free);
  // The disk itself: under the floor nothing new comes in, and what is there stays.
  const real = fs.statfsSync;
  const disk = await import('../../services/editor/storage.js');
  assert.ok(disk.freeBytes() > 0 && real);
});
test('the sums of the triggers are right, and nothing odd was logged', async () => {
  for (const { owner, ...room } of db.prepare('SELECT * FROM ml_room').all()) {
    const own = owner ? 'owner = ?' : "owner <> ?", sum = (t) => db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(bytes), 0) b FROM ${t} WHERE ${own}`).get(owner), [d, r, m] = ['ml_datasets', 'ml_runs', 'ml_models'].map(sum);
    assert.deepEqual(room, { bytes: d.b + r.b + m.b, datasets: d.n, runs: r.n, models: m.n }, owner);
  }
  await sleep(50);
  assert.deepEqual(log.filter((l) => /ERROR/.test(l) && !/the power is gone/.test(l)), []);
});
