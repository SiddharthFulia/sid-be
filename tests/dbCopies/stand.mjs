// Folders with a database of their own for the tests of its copies, and the programs of the server run in them.
import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const MB = 1024 * 1024;
export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const preload = pathToFileURL(path.join(root, 'tests/dbCopies/preload.mjs')).href;

export async function until(what, test, ms = 30_000) {
  for (const end = Date.now() + ms; ; await sleep(15)) { const v = await test(); if (v) return v; if (Date.now() > end) throw new Error(`timed out: ${what}`); }
}

/** A folder with a database: tables a and b, which always get their rows together, and `mb` of anything. */
export function newFolder(name, mb = 1) {
  fs.mkdirSync(`${name}/data`, { recursive: true });
  const F = { cwd: path.resolve(name), db: path.resolve(name, 'data/sid.db'), copies: path.resolve(name, 'data/copies') };
  F.open = (options) => { const db = new Database(F.db, options); db.pragma('journal_mode = WAL'); db.pragma('synchronous = NORMAL'); return db; };
  F.names = (all = false) => { try { return fs.readdirSync(F.copies).filter((n) => all || n.endsWith('.db')).sort(); } catch { return []; } };
  F.file = (n) => path.join(F.copies, n);
  F.notes = () => fs.readFileSync(F.file('notes'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  /** What the last line says: the word of an error, or nothing. */
  F.word = () => F.notes().at(-1).error ?? '';
  F.note = (name, what) => { fs.mkdirSync(F.copies, { recursive: true }); fs.appendFileSync(F.file('notes'), `\n${JSON.stringify({ name, ...what })}`); };
  /** An old copy: a small good database under a name of the program's own, and the line about it. */
  F.old = (at, why = 'night', noted = true) => {
    fs.mkdirSync(F.copies, { recursive: true }); const n = `sid-${at}-${why}.db`; const db = new Database(F.file(n)); db.exec('CREATE TABLE old (x)'); db.close();
    if (noted) F.note(n.slice(0, -3), { bytes: fs.statSync(F.file(n)).size, writeMs: 40, checkMs: 20 });
    return n;
  };
  F.copy = (why = 'night', env = {}, more = []) => start(F, 'workers/databaseCopy.js', [why, ...more], env);
  if (mb) {
    const db = F.open();
    db.exec('CREATE TABLE a (id INTEGER PRIMARY KEY, x); CREATE TABLE b (id INTEGER PRIMARY KEY, x); CREATE TABLE much (x); CREATE INDEX idx_a ON a(x)');
    db.transaction(() => {
      for (let i = 0; i < 100; i++) { db.prepare('INSERT INTO a (x) VALUES (?)').run(`a${i}`); db.prepare('INSERT INTO b (x) VALUES (?)').run(`b${i}`); }
      for (let i = 0; i < mb * 4; i++) db.prepare('INSERT INTO much VALUES (randomblob(250000))').run();
    })();
    db.close();
  }
  return F;
}

/** Runs a file of the server in that folder. `ended`: what it said last over IPC, and its exit code. */
export function start(F, file, args = [], env = {}) {
  const child = fork(path.join(root, file), args, {
    cwd: F.cwd, execArgv: ['--import', preload], silent: true,
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, DOTENV_CONFIG_PATH: path.join(F.cwd, 'none.env'), ...env },
  });
  const P = { child, log: '', said: null };
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { P.log += d; });
  child.on('message', (m) => { P.said = m; });
  P.ended = new Promise((done) => { child.once('close', (code, signal) => done({ ...P.said, code: signal || code })); });
  return P;
}

/** Everything in a database file: what it is made of, and all rows. */
export function contents(file) {
  const db = new Database(file, { fileMustExist: true });
  try {
    const objects = db.prepare('SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name').all();
    const rows = Object.fromEntries(objects.filter((o) => o.type === 'table').map(({ name }) => [name, db.prepare(`SELECT * FROM "${name}"`).all()]));
    return { objects, rows, counts: Object.fromEntries(Object.entries(rows).map(([name, r]) => [name, r.length])), version: db.pragma('user_version', { simple: true }) };
  } finally { db.close(); }
}
export const same = (one, other) => { assert.deepEqual(one.objects, other.objects); assert.deepEqual(one.counts, other.counts); assert.ok(text(one.rows) === text(other.rows), 'the rows are not the same'); assert.equal(one.version, other.version); };
const text = (rows) => JSON.stringify(rows, (k, v) => (v?.type === 'Buffer' ? Buffer.from(v.data).toString('base64') : v));
