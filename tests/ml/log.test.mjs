// What was deleted is out of the log of a database a moment later, without the server waiting for the disk: also when
// somebody reads at that moment, when much is deleted at once, and when the server dies before it came to that.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const { browser, bytes, close, config, db, lieIn, log, second, sleep, tables, until } = await import('./stand.mjs'), store = await import('../../services/ml/store.js');
const { DbLog } = await import('../../helpers/dbLog.js');

after(close);
const columns = (word) => [{ name: `${word} one`, kind: 'number' }, { name: `${word} two`, kind: 'number' }], X = Float64Array.from({ length: 2000 }, (_, i) => i / 7);
const inSid = (word, folder = '.') => ['sid.db', 'sid.db-wal'].filter((f) => { try { return fs.readFileSync(path.join(folder, 'data', f)).includes(word); } catch { return false; } });

test('a reader holds the log open: it is tried again until he is gone, and never twice at a time', async () => {
  const me = browser(), { log: own } = tables(), real = own.write; let now = 0, most = 0, rounds = 0;
  own.write = async (...a) => { now += 1; rounds += 1; most = Math.max(most, now); try { return await real.apply(own, a); } finally { now -= 1; } };
  const { id } = (await me.post('/datasets', bytes({ columns: columns('Otter'), name: 'Otters at night' }, X))).data.dataset;
  // Another connection looks at the rows as they are now, and keeps looking.
  const reader = new Database(path.join(config.DATA_DIR, 'private.db'), { readonly: true });
  reader.exec('BEGIN'); assert.equal(reader.prepare('SELECT COUNT(*) FROM rows').pluck().get(), 1);
  assert.equal((await me.del(`/datasets/${id}`)).http, 200);
  await until('it was tried twice', () => rounds >= 2);
  assert.deepEqual(lieIn('Otter one').length > 0, true);
  assert.equal(reader.prepare('SELECT COUNT(*) FROM rows').pluck().get(), 1);
  // Others work on meanwhile, and ask for more rounds.
  for (let i = 0; i < 10; i++) { const a = await me.save(`Fox ${i}`); await me.del(`/datasets/${a.id}`); }
  reader.exec('COMMIT'); reader.close();
  await until('it is gone', () => !lieIn('Otter one').length && !own.owed && !own.work, 40_000);
  // Cut off, and begun anew by the thread with one page, so that the API doesn't wait for the disk with its next line.
  const left = fs.statSync(path.join(config.DATA_DIR, 'private.db-wal')).size; assert.equal(left, 56 + tables().own.pragma('page_size', { simple: true }));
  assert.equal(most, 1, 'one round at a time');
  own.write = real;
  // The name stood in the big database, and its log is cleared as well.
  await until('the name is gone', () => !inSid('Otters at night').length, 20_000);
});
test('while it is written into the file somebody writes on: nothing is lost, and it is cut off in the end', async () => {
  const file = path.join(config.DATA_DIR, '..', 'log-trial.db'), one = new Database(file);
  one.pragma('journal_mode = WAL'); one.pragma('wal_autocheckpoint = 0'); one.pragma('secure_delete = ON');
  one.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, body TEXT)');
  const cut = new DbLog(one), add = one.prepare('INSERT INTO t (body) VALUES (?)');
  for (let i = 0; i < 300; i++) add.run(`hedgehog ${i} `.repeat(400));
  one.exec('DELETE FROM t');
  let n = 0; const writing = setInterval(() => { add.run('kept'); n += 1; }, 3);
  const gone = cut.empty(); await sleep(800); clearInterval(writing); await gone;
  const there = [file, `${file}-wal`].filter((f) => fs.readFileSync(f).includes('hedgehog'));
  assert.deepEqual([there, one.prepare('SELECT COUNT(*) FROM t').pluck().get(), one.pragma('integrity_check', { simple: true })], [[], n, 'ok']);
  one.close();
  // A database that is closed already is nobody's work any more.
  await cut.empty();
  assert.equal(cut.owed, false);
});
test('the server dies right after the answer: the next start clears it', async () => {
  const server = await second(), me = browser({ base: server.base }), data = path.join(server.folder, 'data', 'ml');
  const has = (file, word) => { try { return fs.readFileSync(file).includes(word); } catch { return false; } };            // gone between the list and the look
  const found = (word) => fs.readdirSync(data, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && has(path.join(e.parentPath, e.name), word)).map((e) => e.name);
  const a = await me.post('/datasets', bytes({ columns: columns('Badger'), name: 'Badgers' }, X));
  assert.equal(a.http, 201, a.text);
  assert.ok(found('Badger one').length);
  await me.del(`/datasets/${a.data.dataset.id}`);
  await server.kill();
  const left = found('Badger one'), next = await second({ folder: server.folder });
  await until(`it is gone, and it was in ${left.join() || 'nothing'}`, () => !found('Badger one').length && !inSid('Badgers', server.folder).length, 20_000);
  await next.stop();
});
test('the 4 MB of a run that was watched go in small steps', async () => {
  const me = browser(), run = await me.ends((await me.slow({ steps: 1 })).id), { own, p } = tables(), at = Date.now();
  own.transaction(() => { for (let i = 0; i < 4000; i++) p.addEvent.run({ id: run.id, seq: 1000 + i, at, type: 'run.progress', body: 'x'.repeat(i % 500 ? 800 : 100_000) }); }).immediate();
  const real = p.dropSome.run, took = [];
  p.dropSome.run = function run2(...a) { const t = performance.now(), out = real.apply(this, a); took.push([a[0].many, performance.now() - t]); return out; };
  // One that begins anew loses only what was drawn.
  await store.dropEvents(run.id, 1999);
  assert.deepEqual(own.prepare('SELECT MIN(seq), COUNT(*) FROM events WHERE id = ? AND seq >= 1000').raw().get(run.id), [2000, 3000]);
  await store.dropEvents(run.id);
  assert.equal(own.prepare('SELECT COUNT(*) FROM events WHERE id = ?').pluck().get(run.id), 0);
  assert.ok(took.length > 3000 / 64 && Math.max(...took.map(([many]) => many)) <= 64, `${took.length} steps`);
  assert.deepEqual(log.filter((l) => /ERROR/.test(l)), []);
  assert.ok(db.open);
});
test('the room of what was deleted goes back to the disk with the hourly sweep, a few pages at a time', async () => {
  const { sweep } = await import('../../services/ml/sweep.js'), { own, p, log: mine } = tables(), at = Date.now(), file = path.join(config.DATA_DIR, 'private.db');
  const me = browser(), run = await me.ends((await me.slow({ steps: 1 })).id);
  own.transaction(() => { for (let i = 0; i < 300; i++) p.addEvent.run({ id: run.id, seq: 1000 + i, at, type: 'run.progress', body: 'x'.repeat(60_000) }); }).immediate();
  await mine.empty();
  const before = fs.statSync(file).size;
  await me.del(`/runs/${run.id}`);
  await sweep();
  assert.equal(own.pragma('freelist_count', { simple: true }), 0);
  await mine.empty();
  const now = fs.statSync(file).size;
  assert.ok(now < before - 15e6, `${before} bytes before, ${now} now`);
  assert.equal(own.pragma('integrity_check', { simple: true }), 'ok');
});
