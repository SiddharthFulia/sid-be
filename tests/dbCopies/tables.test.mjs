// The copy before tables change: which changes are seen, and the program that npm runs on a deploy.
import { MB, contents, newFolder, root, start, until } from './stand.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import { ELSEWHERE, changesFor, wantedBy } from '../../services/dbCopies/tables.js';

const mod = (file) => JSON.stringify(pathToFileURL(path.join(root, file)).href);
const HOOK = 'scripts/copy-before-deploy.mjs';
const days = (n) => new Date(Date.now() - n * 86_400_000).toISOString().replace(/[:.]/g, '-');

/** A database as this version of the server makes it: everything the API, the consumer and the rooms load. */
function whole(name) {
  const F = newFolder(name, 0);
  const { status, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', `
    await import(${mod('app.js')});
    const { listKeepAliveHistory } = await import(${mod('services/keepAlive/history.js')}); listKeepAliveHistory(1);
    const { playTables } = await import(${mod('services/rooms/tables.js')}); const { db } = await import(${mod('services/aiVideo/db.js')}); playTables(db);
    const { available } = await import(${mod('services/ml/schema.js')}); if (!available()) throw new Error('no tables for machine learning');
    const { makeOwnerTables } = await import(${mod('services/ml/ownerTables.js')}); if (!await makeOwnerTables()) throw new Error('no indexes for its owner');
    process.exit(0);`], { cwd: F.cwd, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test', CRONS: 'off' } });
  assert.equal(status, 0, stderr);
  return F;
}

test('every table, index and column the server makes is read out of its source, and nothing else is', () => {
  const F = whole('all'), db = new Database(F.db), wanted = wantedBy(root);
  const made = db.prepare("SELECT type, name FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").all().map((o) => `${o.type} ${o.name}`)
    .filter((what) => !/_fts_(data|idx|docsize|config|content)$/.test(what));       // a search index makes these itself
  assert.ok(made.length > 100, `${made.length}`);
  // One that is missing here would change on a deploy without a copy before it.
  assert.deepEqual(made.filter((what) => !wanted.made.includes(what)), [], 'made, but not seen in the source');
  // One that is there too many would cost a copy with every deploy and push the older ones out.
  assert.deepEqual(changesFor(db, root), [], 'seen in the source, but not made');
  assert.ok(wanted.columns.length > 20 && wanted.columns.includes('jobs.vault') && wanted.columns.includes('chat_messages.runId') && wanted.columns.includes('city_graphs.state'));
  db.exec('DROP INDEX idx_scoreboard_week; DROP TABLE lab_copies; ALTER TABLE jobs DROP COLUMN musicPrompt');
  assert.deepEqual(changesFor(db, root), ['index idx_lab_copies_demo', 'index idx_scoreboard_week', 'table lab_copies', 'column jobs.musicPrompt']);
  db.close();
});

test('what is left out makes its tables in a file of its own, and is still where the list says', () => {
  for (const file of ELSEWHERE) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(text, /CREATE TABLE/, file); assert.match(text, /new Database\(/, file); assert.doesNotMatch(text, /aiVideo\/db\.js|sid\.db/, file);
  }
});

test('ways to write a change, and sentences that only sound like one', () => {
  const at = path.resolve('source'); fs.mkdirSync(path.join(at, 'services/deep'), { recursive: true });
  fs.writeFileSync(path.join(at, 'services/deep/x.js'), `
    // every domain declares its own CREATE TABLE IF NOT EXISTS at module load; \`CREATE TABLE IF NOT EXISTS\` in this file
    db.exec(\`CREATE TABLE IF NOT EXISTS one(id); create unique index if not exists two on one(id);
      CREATE TABLE "three" (x); CREATE VIRTUAL TABLE IF NOT EXISTS four USING fts5(x);
      CREATE TRIGGER IF NOT EXISTS five AFTER INSERT ON one BEGIN SELECT 1; END; CREATE VIEW six AS SELECT 1; DROP TABLE IF EXISTS old_one;\`);
    addColumn('one', 'more', 'TEXT'); ensureColumn("one", "most", 'TEXT'); db.exec('ALTER TABLE one ADD COLUMN last TEXT');`);
  fs.mkdirSync(path.join(at, 'tests')); fs.writeFileSync(path.join(at, 'tests/y.js'), "db.exec('CREATE TABLE only_in_a_test (x)')");
  for (const file of ELSEWHERE) { fs.mkdirSync(path.dirname(path.join(at, file)), { recursive: true }); fs.writeFileSync(path.join(at, file), "db.exec('CREATE TABLE in_another_file (x)')"); }
  assert.deepEqual(wantedBy(at), { made: ['index two', 'table four', 'table one', 'table three', 'trigger five', 'view six'], gone: ['table old_one'], columns: ['one.last', 'one.more', 'one.most'] });
  const db = new Database(':memory:'); db.exec('CREATE TABLE one (id, more); CREATE TABLE old_one (x)');
  assert.deepEqual(changesFor(db, at), ['index two', 'table four', 'table three', 'trigger five', 'view six', 'no table old_one', 'column one.last', 'column one.most']);
});

test('a deploy with new tables has a copy from before them, the next one needs none', async () => {
  const F = whole('deploy'), db = new Database(F.db);
  db.exec("DROP TABLE lab_copies; INSERT INTO api_metrics (endpoint, category, hour_bucket) VALUES ('/x', 'y', 1)"); db.close();
  F.old(days(0.1));                          // the one from last night would be good enough, but the tables change
  const before = contents(F.db);
  const first = start(F, HOOK, [], { COPIES: 'on' });
  assert.equal((await first.ended).code, 0, first.log);
  assert.match(first.log, /changes 2: index idx_lab_copies_demo, table lab_copies/); assert.match(first.log, /good: \d+ MB, written in .* s, checked in .* s, 2 copies/);
  assert.ok(!first.log.includes(F.cwd), 'no paths');
  const made = F.names().find((n) => n.endsWith('-deploy.db'));
  assert.deepEqual(contents(F.file(made)).counts, before.counts); assert.ok(!('lab_copies' in before.counts));
  assert.deepEqual(contents(F.db).counts, before.counts, 'it changes nothing itself');
  const after = new Database(F.db); after.exec('CREATE TABLE lab_copies (x); CREATE INDEX idx_lab_copies_demo ON lab_copies(x)'); after.close();
  const second = start(F, HOOK, [], { COPIES: 'on' }); assert.equal((await second.ended).code, 0);
  assert.match(second.log, /not needed: no new tables/); assert.equal(F.names().length, 2);
});

test('without a copy from the last day a deploy makes one in any case', async () => {
  const F = whole('first'), P = start(F, HOOK, [], { COPIES: 'on' });
  assert.equal((await P.ended).code, 0); assert.match(P.log, /no good copy from the last day/); assert.equal(F.names().length, 1);
});

test('whatever goes wrong, the deploy goes on', async () => {
  const run = async (F, env) => { const P = start(F, HOOK, [], { COPIES: 'on', ...env }); const { code } = await P.ended; return [code, P.log]; };
  const F = newFolder('wrong', 40);
  let [code, log] = await run(F, { TEST_FREE_BYTES: '1000' }); assert.equal(code, 0); assert.match(log, /NOT made: no room/);
  // It takes too long: the deploy doesn't wait, and the copy is finished all the same.
  const go = path.join(F.cwd, 'go');
  [code, log] = await run(F, { COPIES_WAIT_SECONDS: '0.2', TEST_COPY_BEGINS_WITH: go }); assert.equal(code, 0); assert.match(log, /still being written after 0.2 s/); assert.equal(F.names().length, 0);
  fs.writeFileSync(go, '');
  await until('the copy that was left alone', () => F.names().length === 1); assert.equal(contents(F.file(F.names()[0])).counts.much, 160);
  // The version before is making one: this waits for its turn, because PM2 will soon end that one.
  const two = newFolder('two', 40), night = two.copy(); await until('it writes', () => two.names(true).some((n) => n.endsWith('.part')));
  [code, log] = await run(two); assert.equal(code, 0); assert.match(log, /good: .* 2 copies/); assert.ok((await night.ended).copy);
  const broken = newFolder('broken', 0); fs.writeFileSync(broken.db, 'x'.repeat(MB));
  [code, log] = await run(broken); assert.equal(code, 0); assert.match(log, /could not be compared \(SQLITE_NOTADB\)/); assert.match(log, /NOT made: damaged/);
  const none = newFolder('none', 0); [code, log] = await run(none); assert.equal(code, 0); assert.match(log, /no database yet/); assert.ok(!fs.existsSync(none.db));
});

test('npm runs it after an install, and only where PM2 runs the server from', async () => {
  const { scripts } = createRequire(import.meta.url)('../../package.json');
  assert.equal(scripts.postinstall, `node ${HOOK} || exit 0`);
  const F = newFolder('developer'), P = start(F, HOOK); assert.equal((await P.ended).code, 0);
  assert.ok(!P.log.includes('[database copy]')); assert.ok(!fs.existsSync(F.copies));
  const off = start(F, HOOK, [], { COPIES: 'off' }); await off.ended; assert.ok(!fs.existsSync(F.copies));
});

const LATER = ['auto', 'moves', 'starts'];
// The table as it was before the first of them, before the last one, and with one in the middle missing.
for (const without of [LATER, ['starts'], ['moves']]) test(`new columns in a table that is full (${without}): nothing changes before there is a good copy, and then no run is lost`, async () => {
  const F = whole(`columns-${without.length}-${without[0]}`), there = LATER.filter((n) => !without.includes(n)), db = new Database(F.db), names = () => { const d = new Database(F.db, { readonly: true }), all = d.prepare("SELECT name FROM pragma_table_info('ml_runs')").pluck().all(); d.close(); return LATER.filter((n) => all.includes(n)); };
  for (const n of without) db.exec(`ALTER TABLE ml_runs DROP COLUMN ${n}`);
  const add = db.prepare("INSERT INTO ml_runs (id, owner, model, params, seed, lane, kind, rows, columns, status, queuedAt, bytes, createdAt, endsAt) VALUES (?, 'k:x', 'pca', '{}', 1, 'server', 'none', 10, 2, 'done', ?, 0, ?, 9e12)");
  db.transaction(() => { for (let i = 0; i < 500; i++) add.run(`r${String(i).padStart(21, '0')}`, i, i); })();
  const all = () => { const d = new Database(F.db, { readonly: true }), rows = d.prepare('SELECT id, owner, status, createdAt, endsAt FROM ml_runs ORDER BY id').all(); d.close(); return rows; };
  db.close(); const before = all();
  /** Does the section work in a server that begins now? */
  const begins = () => { const { stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', `const { available } = await import(${mod('services/ml/schema.js')}); console.log('ON ' + available()); process.exit(0)`], { cwd: F.cwd, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test', COPIES: 'on' } }); assert.match(stdout, /ON /, stderr); return /ON (\w+)/.exec(stdout)[1]; };
  const failed = start(F, HOOK, [], { COPIES: 'on', TEST_FREE_BYTES: '1000' }); await failed.ended;
  assert.ok(failed.log.includes(`changes ${without.length}: ${without.map((n) => `column ml_runs.${n}`).join(', ')}`), failed.log); assert.match(failed.log, /NOT made: no room/);
  assert.deepEqual([begins(), names()], ['false', there], 'it stays off and touches nothing');
  const good = start(F, HOOK, [], { COPIES: 'on' }); await good.ended; assert.match(good.log, /good: \d+ MB/);
  assert.deepEqual([begins(), names(), all()], ['true', LATER, before]);
  const now = new Database(F.db); assert.deepEqual(now.prepare('SELECT auto, moves, starts, COUNT(*) AS n FROM ml_runs GROUP BY auto, moves, starts').all(), [{ auto: 0, moves: 0, starts: 0, n: 500 }]); now.close();
  const next = start(F, HOOK, [], { COPIES: 'on' }); await next.ended; assert.match(next.log, /not needed: no new tables/);
});
