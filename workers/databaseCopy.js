// Makes one copy of the database, in a process of its own: writing a large one and above all
// checking it takes seconds in one piece, and no request may wait for that.
//
//   node workers/databaseCopy.js <night|deploy|start> [bytes the API has promised to uploads]
//
// Tells whoever started it { copy } or { error }, and goes on without them if they have gone.
// services/dbCopies/index.js says when, and how one goes back to a copy.

import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import Database from 'better-sqlite3';
import { FLOOR, NoRoom, countComing, holdRoom } from '../services/diskRoom.js';
import { DB, FOLDER, LOCK, LONGEST, WHY, clearUnfinished, copies, dropOldest, nameFor, note, shortenNotes } from '../services/dbCopies/files.js';

const MB = 1024 * 1024;
const STEP = MB;               // copied in one go
const SYNC = 16 * MB;          // then the disk has to have it. A gigabyte that waits in memory would hold up everybody else who writes
const SMALLER = 16 * MB;       // see `much smaller`

const [why, promised] = process.argv.slice(2);
let lock = null;               // held until this process ends
let name = null;               // of this copy, once it has begun
class Refused extends Error { constructor(word, message) { super(message); this.word = word; } }

/** Rests as long as it worked, so at least half of the disk's time belongs to the others. */
function rest(since) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.max(2, performance.now() - since)); }
const objects = (db) => JSON.stringify(db.prepare('SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name').all());
const onDisk = (file, flags) => { const fd = fs.openSync(file, flags); try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); } };

async function write(from, part, bytes, room) {
  const pageSize = from.pragma('page_size', { simple: true });
  const latest = Date.now() + LONGEST;
  let fd = null, unsynced = 0, before = 0, since = performance.now();
  try {
    await from.backup(part, {
      progress({ totalPages, remainingPages }) {
        const written = (totalPages - remainingPages) * pageSize - before;
        before += written; unsynced += written;
        room.wrote(written);
        if (Date.now() > latest) throw new Refused('too slow', `not written after ${LONGEST / 60_000} minutes`);
        if (unsynced >= SYNC) { fd ??= fs.openSync(part, 'r+'); fs.fsyncSync(fd); unsynced = 0; }
        rest(since);
        since = performance.now();
        return Math.ceil(STEP / pageSize);
      },
    });
  } finally { if (fd !== null) fs.closeSync(fd); }
}

function check(part, wanted) {
  const copy = new Database(part, { fileMustExist: true });
  try {
    // One file that is complete by itself, without a -wal beside it. The server switches it back when it starts on it.
    if (copy.pragma('journal_mode = DELETE', { simple: true }) !== 'delete') throw new Error('the copy keeps a file beside it');
    const said = copy.pragma('integrity_check(5)').map((r) => r.integrity_check);
    if (said.length !== 1 || said[0] !== 'ok') throw new Refused('damaged', `the check says: ${said.join('; ').slice(0, 300)}`);
    if (objects(copy) !== wanted) throw new Refused('damaged', 'the copy has other tables than the database');
  } finally { copy.close(); }
}

async function make() {
  fs.mkdirSync(FOLDER, { recursive: true, mode: 0o700 });
  lock = new Database(LOCK, { timeout: 0 });
  try { lock.pragma('journal_mode = MEMORY'); lock.exec('BEGIN EXCLUSIVE'); } catch (err) { if (/^SQLITE_BUSY/.test(err.code)) return { busy: true }; throw err; }

  clearUnfinished();
  shortenNotes();
  const started = Date.now();
  name = nameFor(started, why);
  note(name, { pid: process.pid });            // if nothing comes after this, somebody ended it
  const from = new Database(DB, { readonly: true, fileMustExist: true }), part = path.join(FOLDER, `${name}.part`);
  let room = null, log = null;
  // While the copy is written, the write-ahead log can only grow. Whoever writes next would then carry all of it into
  // the database in one piece, and a request would wait for that: a second for 100 MB. So this process does it, at once.
  const letGo = () => {
    if (!from.open) return;
    from.close();
    try { log?.pragma('wal_checkpoint(PASSIVE)'); log?.close(); } catch { /* then somebody else does it */ }
  };
  try {
    // One look at the database from here to the end of the copy. Without it SQLite would begin again
    // from the first page whenever another process writes, and never end. Nobody has to wait for it.
    from.exec('BEGIN');
    const bytes = from.pragma('page_count', { simple: true }) * from.pragma('page_size', { simple: true });
    const tables = objects(from), [last] = copies();
    log = new Database(DB, { fileMustExist: true, timeout: 0 });
    log.pragma('page_count');                  // opened now, so that nobody is quicker later
    // The file was lost and the server began a new one, for instance. Three nights later all good copies would be gone.
    if (last && bytes < last.bytes / 2 && last.bytes - bytes > SMALLER) throw new Refused('much smaller', 'the database is less than half as large as its last copy. To have copies again, move the old ones out of the folder');
    room = holdRoom(bytes, { message: `the copy needs ${Math.ceil(bytes / MB)} MB, and ${Math.round(FLOOR / MB)} MB have to stay free besides` });
    await write(from, part, bytes, room);
    letGo();
    const written = Date.now();
    check(part, tables);
    onDisk(part, 'r+');
    const made = { bytes: fs.statSync(part).size, writeMs: written - started, checkMs: Date.now() - written };
    note(name, made);
    fs.renameSync(part, path.join(FOLDER, `${name}.db`));
    try { onDisk(FOLDER, 'r'); } catch { /* Windows has no such thing */ }
    dropOldest(`${name}.db`);
    return { copy: { name: `${name}.db`, count: copies().length, ...made } };
  } catch (err) {
    letGo();
    try { clearUnfinished(); } catch { /* the next copy does it */ }
    throw err;
  } finally { room?.release(); }
}

const wordFor = (err) => err.word
  || (err instanceof NoRoom || err.code === 'ENOSPC' || /^SQLITE_FULL/.test(err.code) ? 'no room' : /^SQLITE_(CORRUPT|NOTADB)/.test(err.code) ? 'damaged' : 'failed');

// Whoever serves a visitor goes first.
try { os.setPriority(process.platform === 'linux' ? os.constants.priority.PRIORITY_LOW : os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* then as it is */ }
if (process.platform === 'linux') spawnSync('ionice', ['-c', '3', '-p', String(process.pid)], { stdio: 'ignore' });
countComing(() => Number(promised) || 0);

let said;
try {
  if (!WHY.includes(why)) throw new Error(`why has to be one of ${WHY.join(', ')}`);
  said = await make();
} catch (err) {
  said = { error: wordFor(err), detail: err.message };
  note(name ?? nameFor(Date.now(), WHY.includes(why) ? why : 'start'), { error: said.error });
}
const end = () => process.exit(said.error ? 1 : 0);
if (process.connected) process.send(said, end); else end();
