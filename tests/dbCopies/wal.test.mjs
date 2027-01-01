// A copy of the database is not in WAL mode (services/dbCopies). After going back to one, all programs start
// at the same moment, and each wants to switch the file. SQLite refuses that at once while another one
// writes, without the wait it has for everything else. Whoever is refused has to try again.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import { toWal } from '../../helpers/toWal.js';

const at = (file) => new URL(`../../${file}`, import.meta.url).href;
// In each process, and in its threads too: says when a connection is about to switch `file`.
fs.writeFileSync('says.mjs', `
  import fs from 'node:fs';
  import path from 'node:path';
  import Database from ${JSON.stringify(at('node_modules/better-sqlite3/lib/index.js'))};
  const { pragma } = Database.prototype;
  Database.prototype.pragma = function (what, more) { if (/^journal_mode *= *WAL/i.test(what) && path.basename(this.name) === process.env.HELD) fs.writeSync(1, 'switches\\n'); return pragma.call(this, what, more); };
`);

/** Runs `words` in a process of its own while somebody writes into the file, until 700 ms after it wanted to switch it. */
async function beside(file, words) {
  const held = new Database(file);
  assert.equal(held.pragma('journal_mode = DELETE', { simple: true }), 'delete');
  held.exec('CREATE TABLE IF NOT EXISTS somebody (n INTEGER)');
  held.exec('BEGIN IMMEDIATE; INSERT INTO somebody VALUES (1)');
  fs.writeFileSync('does.mjs', words);
  const child = spawn(process.execPath, ['--import', pathToFileURL(path.resolve('says.mjs')).href, 'does.mjs'], { env: { ...process.env, ROOMS: 'off', HELD: path.basename(file) } });
  let out = '', free = null;
  const release = () => { held.exec('COMMIT'); held.close(); };
  child.stdout.on('data', (d) => { out += d; if (!free && out.includes('switches')) free = setTimeout(release, 700); });
  child.stderr.on('data', (d) => { out += d; });
  const code = await new Promise((done) => { child.on('close', done); });
  if (held.open) { clearTimeout(free); release(); }
  assert.match(out, /switches/);
  const now = new Database(file), mode = now.pragma('journal_mode', { simple: true });
  now.close();
  return { code, out, mode };
}
const SID = 'data/sid.db';
fs.mkdirSync('data', { recursive: true });

test('the connection of every program', async () => {
  const { code, out, mode } = await beside(SID, `
    const { db } = await import(${JSON.stringify(at('services/aiVideo/db.js'))});
    console.log('tables: ' + db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'jobs'").get().n);
    process.exit(0);`);
  assert.deepEqual([code, mode], [0, 'wal'], out);
  assert.match(out, /tables: 1/);
});

test('the history of the visits that keep others awake', async () => {
  const { code, out, mode } = await beside(SID, `
    const { listKeepAliveHistory } = await import(${JSON.stringify(at('services/keepAlive/history.js'))});
    console.log('runs: ' + listKeepAliveHistory().length);
    process.exit(0);`);
  assert.deepEqual([code, mode], [0, 'wal'], out);
  assert.match(out, /runs: 0/);
});

test('the thread of the rooms', async () => {
  const { code, out, mode } = await beside(SID, `
    import { Worker } from 'node:worker_threads';
    const thread = new Worker(new URL(${JSON.stringify(at('services/rooms/storeThread.js'))}));
    thread.on('error', (err) => { console.log(err.message); process.exit(1); });
    thread.on('message', (m) => { console.log('closed: ' + (m.error ?? 'well')); process.exit(0); });
    thread.postMessage({ id: 1, what: 'close' });`);
  assert.deepEqual([code, mode], [0, 'wal'], out);
  assert.match(out, /closed: well/);
});

test('the file with the numbers of the machine learning section', async () => {
  const words = `
    const { available } = await import(${JSON.stringify(at('services/ml/schema.js'))});
    console.log('there: ' + available());
    process.exit(0);`;
  fs.mkdirSync('data/ml', { recursive: true });
  const { code, out, mode } = await beside('data/ml/private.db', words);
  assert.deepEqual([code, mode], [0, 'wal'], out);
  assert.match(out, /there: true/);
});

test('who holds it for longer than the time there is gets the fault through, and no other fault is tried again', () => {
  const held = new Database(SID), other = new Database(SID);
  held.pragma('journal_mode = DELETE');
  held.exec('BEGIN IMMEDIATE');
  const from = Date.now();
  assert.throws(() => toWal(other, { ms: 300 }), { code: 'SQLITE_BUSY' });
  assert.ok(Date.now() - from >= 300);
  held.exec('COMMIT'); held.close();
  assert.equal(toWal(other), other);
  let asked = 0;
  assert.throws(() => toWal({ pragma() { asked += 1; throw Object.assign(new Error('x'), { code: 'SQLITE_FULL' }); } }), { code: 'SQLITE_FULL' });
  assert.equal(asked, 1);
  other.close();
});
