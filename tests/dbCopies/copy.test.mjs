// One copy of the database: that it is good or not there at all, and what goes for it.
import { MB, contents, newFolder, same, start, until } from './stand.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const OWN = /^sid-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z-(night|deploy|start)\.db$/;
const days = (n) => new Date(Date.now() - n * 86_400_000).toISOString().replace(/[:.]/g, '-');

test('a copy is one whole file with the same tables and rows, also those still in the write-ahead log', async () => {
  const F = newFolder('good'), db = F.open();
  db.prepare("INSERT INTO a (x) VALUES ('only in the log')").run();
  assert.ok(fs.statSync(`${F.db}-wal`).size > 0);
  const { copy, code } = await F.copy().ended;
  assert.equal(code, 0); assert.match(copy.name, OWN); assert.equal(copy.count, 1);
  assert.deepEqual(F.names(true).sort(), ['notes', 'lock', copy.name].sort(), 'nothing beside it, no -wal, no -journal');
  const [began, made, ...more] = F.notes(); assert.deepEqual(more, []); assert.equal(fs.statSync(F.file('lock')).size, 0);
  assert.deepEqual([`${began.name}.db`, Object.keys(began)], [copy.name, ['name', 'pid']]);
  assert.deepEqual(made, { name: began.name, bytes: fs.statSync(F.file(copy.name)).size, writeMs: copy.writeMs, checkMs: copy.checkMs });
  assert.equal(fs.readFileSync(F.file(copy.name)).readUInt16BE(18), 0x0101, 'it needs no log of its own');
  same(contents(F.file(copy.name)), contents(F.db));
  db.close();
});

test('others write all the time: the copy is of one moment, and it ends', async () => {
  const F = newFolder('busy', 40);
  const writers = [1, 2, 3].map(() => start(F, 'tests/dbCopies/writer.mjs'));
  await until('they write', () => writers.every((w) => w.said?.written > 5));
  const copying = F.copy(), { copy, error, detail } = await copying.ended;
  assert.ok(copy, `${error} ${detail}`);
  for (const w of writers) w.child.send('end');
  const wrote = await Promise.all(writers.map((w) => w.ended));
  assert.ok(wrote.every((w) => w.code === 0 && w.written > 20), JSON.stringify(wrote));
  const { counts } = contents(F.file(copy.name)), now = contents(F.db).counts;
  assert.equal(counts.a, counts.b, 'half of something that was written together');
  assert.ok(counts.a > 100 && counts.a < now.a, `${counts.a} of ${now.a}`);
});

test('what was written meanwhile is carried from the log into the database by the copying process, not by a request', async () => {
  const F = newFolder('log', 40), db = F.open(), inFile = (words) => fs.readFileSync(F.db).includes(words);
  const add = (words) => { db.prepare('INSERT INTO a (x) VALUES (?)').run(words); assert.ok(!inFile(words)); };
  const copying = F.copy(); await until('it writes', () => F.names(true).some((n) => n.endsWith('.part')));
  add('written meanwhile'); assert.equal(F.names().length, 0, 'the copy was not finished by then');
  const { copy } = await copying.ended;
  assert.ok(inFile('written meanwhile')); assert.ok(!contents(F.file(copy.name)).rows.a.some((r) => r.x === 'written meanwhile'));
  // Also when nothing comes of the copy.
  add('before one that fails');
  assert.equal((await F.copy('night', { COPIES_MAX_MINUTES: '0' }).ended).error, 'too slow'); assert.ok(inFile('before one that fails'));
  db.close();
});

test('a damaged database: no copy, and the good ones stay', async () => {
  const F = newFolder('damaged', 4), first = (await F.copy().ended).copy.name;
  F.old(days(1)); F.old(days(2)); const before = F.names();
  const db = F.open(); db.pragma('wal_checkpoint(TRUNCATE)'); const page = db.prepare("SELECT rootpage FROM sqlite_master WHERE name = 'idx_a'").pluck().get(), size = db.pragma('page_size', { simple: true }); db.close();
  const fd = fs.openSync(F.db, 'r+'); fs.writeSync(fd, Buffer.alloc(size - 200, 0x5a), 0, size - 200, (page - 1) * size + 100); fs.closeSync(fd);
  const said = await F.copy().ended;
  assert.deepEqual([said.error, said.code, F.word()], ['damaged', 1, 'damaged']);
  assert.deepEqual(F.names(), before); assert.ok(before.includes(first));
  assert.ok(!F.names(true).some((n) => n.includes('.part')), 'what did not pass is gone');
  // A file that is no database at all.
  fs.writeFileSync(F.db, 'nothing of the kind '.repeat(5000));
  assert.equal((await F.copy().ended).error, 'damaged'); assert.deepEqual(F.names(), before);
});

test('three stay, the oldest goes last, and nothing else is ever removed', async () => {
  const F = newFolder('three');
  const [one, two, three] = [F.old(days(1)), F.old(days(2), 'deploy'), F.old(days(3), 'start')];
  const outside = path.join(F.cwd, 'data', `sid-${days(9)}-night.db`), target = path.join(F.cwd, 'elsewhere.db');
  const others = ['notes.txt', 'sid.db', `sid-${days(9)}-night.db.bak`, `my-sid-${days(9)}-night.db`, `sid-${days(9)}-other.db`, 'sid-2026-13-45T99-99-99-999Z-night.db', 'sid-2020-01-01-night.db', `sid-${days(9)}-night.partly`, `sid-${days(9)}-night.db-wal`];
  for (const f of [outside, target, ...others.map(F.file)]) fs.writeFileSync(f, 'somebody else');
  const folder = `sid-${days(8)}-night.db`, half = `sid-${days(8)}-night.part`;
  for (const d of [folder, half]) { fs.mkdirSync(F.file(d)); fs.writeFileSync(path.join(F.file(d), 'inside'), 'x'); }
  const link = `sid-${days(7)}-night.db`; let linked = true;
  try { fs.symlinkSync(target, F.file(link)); } catch { linked = false; }       // Windows asks for a right
  const mine = ['', '-journal', '-wal', '-shm'].map((end) => `sid-${days(1)}-night.part${end}`);
  for (const n of mine) fs.writeFileSync(F.file(n), 'unfinished');

  // Without a new good one, none goes.
  assert.equal((await F.copy('night', { TEST_FREE_BYTES: '3.2e9' }).ended).error, 'no room');
  for (const n of [one, two, three]) assert.ok(F.names().includes(n));
  const { copy } = await F.copy().ended;
  const left = F.names(true);
  assert.deepEqual([one, two, three, copy.name].map((n) => left.includes(n)), [true, true, false, true]);
  assert.equal(copy.count, 3);
  for (const n of [...others, folder, half, ...(linked ? [link] : [])]) assert.ok(left.includes(n), `${n} is gone`);
  for (const n of mine) assert.ok(!left.includes(n), `${n} is still there`);
  for (const f of [outside, target, ...others.map(F.file)]) assert.equal(fs.readFileSync(f, 'utf8'), 'somebody else');
  assert.ok(fs.existsSync(path.join(F.file(folder), 'inside')) && fs.existsSync(path.join(F.file(half), 'inside')));
});

test('the notes do not grow for ever', async () => {
  const F = newFolder('notes'), old = F.old(days(1.5));
  for (let i = 0; i < 500; i++) F.note(`sid-${days(1 - i / 1000)}-night`, { error: 'failed' });
  const { copy } = await F.copy().ended, notes = F.notes();
  assert.equal(notes.length, 202); assert.deepEqual(notes.slice(-2).map((n) => `${n.name}.db`), [copy.name, copy.name]);
  assert.deepEqual(F.names(true).sort(), ['lock', 'notes', old, copy.name].sort());
});

test('a wrong clock does not cost the copy that was just made', async () => {
  const F = newFolder('clock'), later = [F.old(days(-1)), F.old(days(-2)), F.old(days(-3))];
  const { copy } = await F.copy().ended;
  assert.deepEqual(F.names().sort(), [copy.name, later[1], later[2]].sort());
});

test('no room: the size of the database and 3 GB have to be free, at the beginning and all the way', async () => {
  const F = newFolder('room', 40), old = F.old(days(1)), bytes = fs.statSync(F.db).size, floor = 3 * 1024 * MB;
  const short = await F.copy('night', { TEST_FREE_BYTES: String(floor + bytes - 1) }).ended;
  assert.equal(short.error, 'no room'); assert.match(short.detail, /needs \d+ MB, and 3072 MB have to stay free/); assert.equal(F.word(), 'no room');
  // What the API has promised to uploads counts as taken.
  assert.equal((await F.copy('night', { TEST_FREE_BYTES: String(floor + bytes + 5) }, ['6']).ended).error, 'no room');
  // Somebody else fills the disk meanwhile.
  assert.equal((await F.copy('night', { TEST_FREE_BYTES: `${floor + bytes},${floor + bytes},${floor - 1}` }).ended).error, 'no room');
  assert.deepEqual(F.names(), [old]); assert.ok(!F.names(true).some((n) => n.includes('.part')));
  assert.ok((await F.copy('night', { TEST_FREE_BYTES: String(floor + bytes) }).ended).copy); assert.equal(F.word(), '');
});

test('one that takes too long gives up, so that the write-ahead log does not grow for ever', async () => {
  const F = newFolder('slow', 20), old = F.old(days(1));
  assert.deepEqual([(await F.copy('night', { COPIES_MAX_MINUTES: '0' }).ended).error, F.word()], ['too slow', 'too slow']);
  assert.deepEqual(F.names(), [old]); assert.ok(!F.names(true).some((n) => n.includes('.part')));
});

test('never two at once, and one that was killed leaves nothing in the way', async () => {
  const F = newFolder('once', 60);
  const three = await Promise.all([F.copy(), F.copy('deploy'), F.copy('start')].map((c) => c.ended));
  assert.deepEqual(three.map((r) => (r.copy ? 'copy' : r.busy ? 'busy' : r.error)).sort(), ['busy', 'busy', 'copy']);
  assert.equal(F.names().length, 1); assert.equal(F.word(), '', 'busy is not an error');

  const killed = F.copy(), part = await until('it writes', () => F.names(true).find((n) => n.endsWith('.part') && fs.statSync(F.file(n)).size > 5 * MB));
  assert.equal((await F.copy().ended).busy, true);
  killed.child.kill('SIGKILL'); await killed.ended;
  assert.ok(F.names(true).includes(part)); assert.equal(F.names().length, 1, 'half a copy has no real name');
  const { copy } = await until('the system lets go of the lock', async () => { const r = await F.copy().ended; return !r.busy && r; });
  assert.ok(copy); assert.equal(F.names().length, 2); assert.ok(!F.names(true).some((n) => n.includes('.part')));
});

test('a database that is suddenly much smaller does not push the good copies out', async () => {
  const F = newFolder('smaller', 40), { copy } = await F.copy().ended;
  for (const end of ['', '-wal', '-shm']) fs.rmSync(F.db + end, { force: true });
  const fresh = new Database(F.db); fresh.exec('CREATE TABLE a (x)'); fresh.close();
  assert.deepEqual([(await F.copy().ended).error, F.word()], ['much smaller', 'much smaller']);
  assert.deepEqual(F.names(), [copy.name]);
  fs.renameSync(F.file(copy.name), path.join(F.cwd, 'by hand.db'));
  assert.ok((await F.copy().ended).copy, 'once a person has moved it');
});

test('who started it can go away, it ends by itself', async () => {
  const F = newFolder('alone', 40), c = F.copy(), ended = new Promise((done) => { c.child.once('exit', done); });
  c.child.disconnect();
  assert.equal(await ended, 0); assert.equal(F.names().length, 1);
});
