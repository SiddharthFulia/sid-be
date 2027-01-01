// The day the disk is full: the API comes up all the same, so that its owner can clean.
// Each start is a process of its own, in which writing fails the way SQLite reports it then.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const at = (file) => new URL(`../../${file}`, import.meta.url).href;
/** Loads a file of the API while `code` comes from the database for as long as `until` says. */
function start(file, { code = 'SQLITE_IOERR_SHMSIZE', fails = 'false' }) {
  const words = `
    import fs from 'node:fs';
    import Database from ${JSON.stringify(at('node_modules/better-sqlite3/lib/index.js'))};
    const full = (what) => { if (${fails}) throw Object.assign(new Error('disk I/O error'), { code: '${code}' }); };
    const { pragma, exec } = Database.prototype;
    Database.prototype.pragma = function (what, more) { if (what.startsWith('journal_mode')) full(what); return pragma.call(this, what, more); };
    Database.prototype.exec = function (what) { if (/^\\s*UPDATE/.test(what)) full(what); return exec.call(this, what); };
    const { db } = await import(${JSON.stringify(at('services/aiVideo/db.js'))});
    await import(${JSON.stringify(at(file))});
    console.log('tables: ' + db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name IN ('jobs', 'city_places')").get().n);
    process.exit(0);`;
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', words], { encoding: 'utf8', env: { ...process.env, ROOMS: 'off' } });
  return { status, out: stdout + stderr };
}
const room = 'data/care/room', setAside = () => { fs.mkdirSync('data/care', { recursive: true }); fs.writeFileSync(room, Buffer.alloc(1024)); };
const DB = 'services/aiVideo/db.js', CITIES = 'controllers/cityGraphs/index.js';

test('the database is opened with what was set aside, and only when there is need', () => {
  setAside();
  assert.match(start(CITIES, {}).out, /tables: 2/);
  assert.ok(fs.existsSync(room));
  const { status, out } = start(DB, { fails: `fs.existsSync('${room}')` });
  assert.equal(status, 0, out);
  assert.match(out, /is given away/);
  assert.ok(!fs.existsSync(room));
});

test('another fault of the database is not taken for a full disk, and without the room it says what it is', () => {
  setAside();
  assert.match(start(DB, { code: 'SQLITE_NOTADB', fails: 'true' }).out, /SQLITE_NOTADB/);
  assert.ok(fs.existsSync(room));
  fs.rmSync(room);
  const { status, out } = start(DB, { fails: 'true' });
  assert.deepEqual([status, /SQLITE_IOERR_SHMSIZE/.test(out)], [1, true]);
});

test('what the start would fill in waits', () => {
  const { status, out } = start(CITIES, { code: 'SQLITE_FULL', fails: '/UPDATE/.test(what)' });
  assert.equal(status, 0, out);
  assert.match(out, /stay empty for now/);
  assert.match(out, /tables: 2/);
});
