// The hourly look at the files: one that is really missing takes its line along, and a disk, a folder or a database
// that is not what it was takes nothing. Whoever took "could not look" for "is gone" would delete the work of visitors.
import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import disk from 'node:fs/promises';
import path from 'node:path';
import { Writable } from 'node:stream';
import zlib from 'node:zlib';

const { browser, close, config: { DATA_DIR }, db, log, tables } = await import('./stand.mjs');
const { sweep } = await import('../../services/ml/sweep.js'), large = await import('../../services/ml/large.js'), store = await import('../../services/ml/store.js');

const count = (table) => db.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get();
const real = { ...disk }, folder = (kind) => path.join(DATA_DIR, kind), filesOf = (kind) => { try { return fs.readdirSync(folder(kind)).sort(); } catch { return null; } };
const fault = (code) => () => Promise.reject(Object.assign(new Error(`${code}: somewhere in C:/a/folder`), { code }));
const LATER = 660_000, said = (word) => log.filter((l) => l.includes(word));
after(close);
afterEach(() => { Object.assign(disk, real); log.length = 0; });

const me = browser(), sets = [], run = await me.ends((await me.slow({ steps: 1 })).id);
for (let i = 0; i < 3; i++) sets.push((await me.save(`Set ${i}`)).id);
const everything = () => [count('ml_datasets'), count('ml_models'), filesOf('rows').length, filesOf('states').length, count('ml_gone')];
const whole = everything();
assert.deepEqual(whole, [3, 1, 3, 1, 0]);

for (const code of ['EMFILE', 'EIO', 'EACCES']) {
  test(`the disk says ${code}: nothing goes away, it is written down without a path, and the rest of the sweep goes on`, async () => {
    for (const what of ['access', 'stat', 'readdir', 'open', 'unlink']) {
      log.length = 0; disk[what] = fault(code);
      const done = await sweep(Date.now() + LATER);
      Object.assign(disk, real);
      assert.deepEqual([done.odd, ...everything()], [0, ...whole], what);
      if (what === 'access' || what === 'readdir' || what === 'stat') assert.ok(said(code).length >= 2, `${what}: ${log.join('\n')}`);
      assert.deepEqual(said('a/folder'), []);
    }
    disk.access = fault(code);
    await assert.rejects(large.has('rows', sets[0]), { code });
    Object.assign(disk, real);
    assert.deepEqual([await large.has('rows', sets[0]), await large.has('rows', 'not-there')], [true, false]);
    assert.equal((await me.get(`/datasets/${sets[0]}/rows`)).http, 200);
  });
}
test('what was deleted while the disk has a fault is not taken for gone: it is wiped as soon as that works', async () => {
  const { id } = await me.save('To go');
  for (const what of ['open', 'unlink']) {
    disk[what] = fault('EMFILE');
    if (what === 'open') assert.equal((await me.del(`/datasets/${id}`)).http, 200);
    await store.clear();
    Object.assign(disk, real);
    assert.deepEqual([filesOf('rows').includes(id), count('ml_gone')], [true, 1], what);
  }
  await sweep();
  assert.deepEqual(everything(), whole);
});
test('a folder is missing altogether: every line stays, and somebody is told', async () => {
  for (const kind of ['rows', 'states']) {
    log.length = 0; fs.renameSync(folder(kind), `${folder(kind)}-away`);
    const done = await sweep(Date.now() + LATER);
    fs.renameSync(`${folder(kind)}-away`, folder(kind));
    assert.deepEqual([done.odd, ...everything()], [0, ...whole], kind);
    assert.equal(said('ERROR').length + said('Nothing was removed').length > 0, true, log.join('\n'));
  }
  assert.equal((await me.get(`/datasets/${sets[1]}/rows`)).http, 200);
  // The same when private.db doesn't know the columns of a single one any more.
  const { own } = tables(), lines = own.prepare('SELECT * FROM rows').all(); own.exec('DELETE FROM rows');
  log.length = 0; assert.equal((await sweep(Date.now() + LATER)).odd, 0); assert.equal(said('Nothing was removed').length, 1);
  const back = own.prepare('INSERT INTO rows (id, head, recipe) VALUES (@id, @head, @recipe)'); for (const l of lines) back.run(l);
  assert.deepEqual(everything(), whole);
});
test('many at once have no file, no line or no name: nothing goes. A few do', async () => {
  const { own } = tables(), { owner } = db.prepare('SELECT owner FROM ml_datasets WHERE id = ?').get(sets[0]), made = [];
  const line = db.prepare(`INSERT INTO ml_datasets (${db.pragma('table_info(ml_datasets)').map((c) => c.name).join()}) SELECT ${db.pragma('table_info(ml_datasets)').map((c) => (c.name === 'id' ? '?' : c.name)).join()} FROM ml_datasets WHERE id = ?`);
  for (let i = 0; i < 25; i++) { const id = store.newId(); made.push(id); await large.write('rows', id, Buffer.from('numbers')); own.prepare("INSERT INTO rows (id, head) VALUES (?, '[]')").run(id); line.run(id, sets[0]); }
  const all = () => [count('ml_datasets'), filesOf('rows').length, own.prepare('SELECT COUNT(*) FROM rows').pluck().get(), count('ml_gone')], full = [28, 28, 28, 0];
  assert.deepEqual(all(), full);
  // The files of most are away.
  for (const id of made) fs.renameSync(path.join(folder('rows'), id), path.join(DATA_DIR, `${id}.aside`));
  assert.equal((await sweep(Date.now() + LATER)).odd, 0);
  assert.equal(said('25 of 28').length, 1, log.join('\n'));
  for (const id of made) fs.renameSync(path.join(DATA_DIR, `${id}.aside`), path.join(folder('rows'), id));
  assert.deepEqual(all(), full);
  // An old copy of sid.db was put back: it doesn't know most of them.
  log.length = 0; db.exec('CREATE TEMP TABLE aside AS SELECT * FROM ml_datasets'); db.exec('DROP TABLE IF EXISTS temp.x');
  for (const id of made) { db.prepare('DELETE FROM ml_datasets WHERE id = ?').run(id); db.prepare('DELETE FROM ml_gone WHERE id = ?').run(id); }
  assert.equal((await sweep(Date.now() + LATER)).odd, 0);
  assert.equal(said('Nothing was removed').length, 2, log.join('\n'));                          // the lines inside, and the files
  db.exec(`INSERT INTO ml_datasets SELECT * FROM aside WHERE id IN (${made.map((id) => `'${id}'`).join()})`); db.exec('DROP TABLE aside');
  assert.deepEqual(all(), full);
  // One single file is really missing: its line goes, and nothing else.
  log.length = 0; fs.unlinkSync(path.join(folder('rows'), made[0]));
  assert.equal((await sweep(Date.now() + LATER)).odd, 1);
  assert.deepEqual([all(), said('ERROR')], [[27, 27, 27, 0], []]);
  assert.equal((await me.get(`/datasets/${made[0]}`)).http, 404);
  assert.ok(owner && run.modelId);
  // The owner's page counts the files as well.
  const { overview } = await import('../../services/ml/owner.js'), sizes = (kind) => filesOf(kind).reduce((n, f) => n + fs.statSync(path.join(folder(kind), f)).size, 0);
  const { room } = await overview();
  assert.ok(sizes('rows') > 0 && room.onDisk >= sizes('rows') + sizes('states') + fs.statSync(path.join(DATA_DIR, 'private.db')).size, `${room.onDisk}`);
});
test('who reads while it is deleted gets the numbers, or an answer that is cut off: never zeros', async () => {
  const numbers = Buffer.from(Float32Array.from({ length: 2e6 }, () => 1 + Math.random()).buffer), packed = zlib.gzipSync(numbers, { level: 1 });
  const noZeros = (got) => { assert.ok(got.equals(numbers.subarray(0, got.length)), `${got.length} bytes, and not all of them are the numbers`); return got.length; };
  for (const [what, body, options] of [['as it is', numbers, { packed: false }], ['packed', packed, {}]]) {
    const id = store.newId(), got = []; await large.write('rows', id, body);
    // Somebody slow, who has a little of it when it is deleted.
    let first; const begun = new Promise((r) => { first = r; });
    const slow = new Writable({ highWaterMark: 1024, write(part, _, done) { got.push(part); first(); setTimeout(done, 20); } }); slow.on('error', () => {});
    const sent = large.send(slow, 'rows', id, options); await begun;
    await large.wipe('rows', id); await sent;
    assert.ok(slow.destroyed && !slow.writableFinished, what);
    assert.ok(noZeros(Buffer.concat(got)) < numbers.length, what);
    assert.equal(await large.send(slow, 'rows', id, options), false);
  }
  // At the same moment: all of it, or nothing.
  const how = { all: 0, none: 0 };
  for (let i = 0; i < 20; i++) {
    const id = store.newId(); await large.write('rows', id, numbers);
    const reads = [large.read('rows', id)], wiped = new Promise((r) => { setTimeout(() => r(large.wipe('rows', id)), i % 5); });
    await new Promise((r) => { setTimeout(r, i % 4); }); reads.push(large.read('rows', id));
    for (const body of await Promise.all(reads)) { if (body) noZeros(body); how[body ? 'all' : 'none'] += 1; if (body) assert.equal(body.length, numbers.length); }
    await wiped;
  }
  assert.equal(how.all + how.none, 40);
});
