// What is true about every press: data/judge/judge.db, a file of its own that the API and the judge both open. Nothing of
// it is kept longer than an hour (KEEP), no copy is made of it, and what is deleted is overwritten. The history of a
// visitor is somewhere else (services/algo).
//
//   runs      whose it is, in which state, for how long. Small lines: the whole line of waiting people is read often
//   orders    the program and its tests, gone as soon as the run is over
//   results   what the page gets, as the finished bytes, and the little of it that goes into the history. One that is given to
//             the same program again stands here once, for all of them (`made`)
//   pace      how long a press took until now, for honest waiting times
//   judge     one line: the judge was here at `beatAt`, with so many slots and these languages
//   ended     how many ended in each quarter of an hour, for three days. Only numbers, for the owner's list of all lines
//
// status: queued · running · done · failed. Done is every press that has a result, also "it does not compile". Failed is
// our own trouble, and `code` says which.

import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import Database from 'better-sqlite3';
import { DbLog } from '../../helpers/dbLog.js';
import { DATA_DIR, HAD, KEEP, MB } from './config.js';
import { briefOf, finished } from './short.js';

/**
 * What the owner's list of all lines calls it (services/queues). One that is only prepared still waits. Stopped is also what
 * nobody listened to any more, and what was done without ever having begun, unless another run made its result.
 */
const stateOf = (r) => `CASE WHEN ${r}.status = 'queued' OR (${r}.status = 'running' AND ${r}.startedAt IS NULL) THEN 'queued' WHEN ${r}.status = 'running' THEN 'processing'
    WHEN ${r}.stop = 1 OR ${r}.code = 'LEFT' OR (${r}.status = 'done' AND ${r}.startedAt IS NULL AND ${r}.made = ${r}.id) THEN 'stopped' WHEN ${r}.status = 'failed' THEN 'failed' ELSE 'finished' END`;
const QUARTER = 15 * 60_000;
const countEnd = `INSERT INTO ended (at, state, n) VALUES (NEW.finishedAt / ${QUARTER} * ${QUARTER}, ${stateOf('NEW')}, 1) ON CONFLICT (at, state) DO UPDATE SET n = n + 1`;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS runs (
    id         TEXT    PRIMARY KEY NOT NULL CHECK (length(id) = 22),
    owner      TEXT    NOT NULL,                 -- k:<hash> a browser, a:<number> an account, i:<hash> an address at a lesson, w:<id> an agent chat. Empty: deleted, only the time it took is left (dropAll)
    ip         TEXT    NOT NULL,                 -- a hash
    status     TEXT    NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'done', 'failed')),
    code       TEXT,                             -- of a failed one
    kind       TEXT    NOT NULL,                 -- run, submit, program
    lang       TEXT    NOT NULL,
    version    TEXT    NOT NULL,
    slug       TEXT,
    same       TEXT    NOT NULL,                 -- hash of the program and its tests
    guess      INTEGER NOT NULL,                 -- ms it will probably take
    queuedAt   INTEGER NOT NULL,
    startedAt  INTEGER,                          -- when it got the place. At work without it: only prepared, the one before still runs
    finishedAt INTEGER,
    attempt    INTEGER NOT NULL DEFAULT 0,       -- how often it was begun and cut off. What we ended ourselves doesn't count
    turn       INTEGER NOT NULL DEFAULT 0,       -- how often it was begun at all: its events are numbered with it
    judge      TEXT,                             -- who works on it
    stop       INTEGER NOT NULL DEFAULT 0,
    again      INTEGER NOT NULL DEFAULT 0,       -- 1: its result may be given to the same program once more
    made       TEXT,                             -- which run made its result: itself, or the first one with this program
    kept       INTEGER NOT NULL DEFAULT 0,       -- 1: it goes into the history of its visitor
    told       INTEGER NOT NULL DEFAULT 0,       -- 2: it is over and seen to, and the history of its visitor has it if it belongs there
    saved      TEXT                              -- its name in there
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS idx_runs_status ON runs(status, queuedAt);
  CREATE INDEX IF NOT EXISTS idx_runs_owner  ON runs(owner, status);
  CREATE INDEX IF NOT EXISTS idx_runs_ip     ON runs(ip, status);
  CREATE INDEX IF NOT EXISTS idx_runs_same   ON runs(same, finishedAt) WHERE again = 1;
  CREATE INDEX IF NOT EXISTS idx_runs_told   ON runs(finishedAt) WHERE told < 2;
  CREATE INDEX IF NOT EXISTS idx_runs_made   ON runs(made) WHERE made IS NOT NULL;
  CREATE INDEX IF NOT EXISTS idx_runs_begun  ON runs(startedAt) WHERE startedAt IS NOT NULL;
  CREATE INDEX IF NOT EXISTS idx_runs_old    ON runs(finishedAt);
  CREATE TABLE IF NOT EXISTS orders  (id TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS results (id TEXT PRIMARY KEY NOT NULL, brief TEXT NOT NULL, body BLOB NOT NULL);
  CREATE TABLE IF NOT EXISTS pace    (name TEXT PRIMARY KEY NOT NULL, ms REAL NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS judge   (id INTEGER PRIMARY KEY CHECK (id = 1), name TEXT NOT NULL, beatAt INTEGER NOT NULL, body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS ended   (at INTEGER NOT NULL, state TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (at, state)) WITHOUT ROWID;
  CREATE TRIGGER IF NOT EXISTS runs_over AFTER UPDATE OF status ON runs
    WHEN NEW.status IN ('done', 'failed') AND OLD.status IN ('queued', 'running') AND NEW.owner <> '' BEGIN ${countEnd}; END;
  CREATE TRIGGER IF NOT EXISTS runs_same AFTER INSERT ON runs WHEN NEW.finishedAt IS NOT NULL BEGIN ${countEnd}; END;
  CREATE TRIGGER IF NOT EXISTS runs_gone AFTER DELETE ON runs BEGIN
    DELETE FROM orders WHERE id = OLD.id;
    DELETE FROM results WHERE id = OLD.made AND NOT EXISTS (SELECT 1 FROM runs WHERE made = OLD.made);
  END;`;

const LIGHT = 'id, owner, ip, status, code, kind, lang, version, slug, same, guess, queuedAt, startedAt, finishedAt, attempt, turn, judge, stop, again, made, kept, told, saved';
const ACTIVE = "status IN ('queued', 'running')";

let open = null;
/** The questions to the file. It is made with the first one. */
export function tables() {
  if (open) return open;
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  const db = new Database(path.join(DATA_DIR, 'judge.db'), { timeout: 3000 });
  db.pragma('auto_vacuum = INCREMENTAL');              // before the first table: room that is free goes back to the disk (sweep)
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('secure_delete = ON');
  db.pragma('journal_size_limit = 16777216');
  db.exec(SCHEMA);
  const q = Object.fromEntries(Object.entries({
    add: `INSERT INTO runs (id, owner, ip, status, kind, lang, version, slug, same, guess, kept, made, queuedAt, finishedAt) VALUES (@id, @owner, @ip, @status, @kind, @lang, @version, @slug, @same, @guess, @kept, @made, @queuedAt, @finishedAt)`,
    addOrder: 'INSERT INTO orders (id, body) VALUES (@id, @body)',
    addResult: 'INSERT INTO results (id, brief, body) VALUES (@id, @brief, @body) ON CONFLICT (id) DO UPDATE SET brief = @brief, body = @body',
    one: `SELECT ${LIGHT} FROM runs WHERE id = @id AND owner <> ''`,
    order: 'SELECT body FROM orders WHERE id = @id',
    result: 'SELECT r.id, r.body FROM runs JOIN results r ON r.id = runs.made WHERE runs.id = @id',
    brief: 'SELECT r.brief FROM runs JOIN results r ON r.id = runs.made WHERE runs.id = @id',
    dropOrder: 'DELETE FROM orders WHERE id = @id',
    waiting: `SELECT ${LIGHT} FROM runs WHERE status = 'queued' ORDER BY queuedAt`,
    stopped: `SELECT ${LIGHT} FROM runs WHERE status = 'queued' AND stop = 1`,
    running: `SELECT ${LIGHT} FROM runs WHERE status = 'running'`,
    counts: "SELECT COALESCE(SUM(startedAt IS NULL), 0) AS waiting, COALESCE(SUM(startedAt IS NOT NULL), 0) AS running FROM runs WHERE status IN ('queued', 'running')",
    ofOwner: `SELECT COUNT(*) AS n FROM runs WHERE owner = @owner AND ${ACTIVE}`,
    ofAddress: `SELECT COUNT(*) AS n FROM runs WHERE ip = @ip AND ${ACTIVE}`,
    had: 'SELECT owner, ip, MAX(startedAt) AS at, SUM(finishedAt - MAX(startedAt, @from)) AS ms FROM runs WHERE finishedAt > @from AND startedAt IS NOT NULL GROUP BY owner, ip',
    lastEnd: 'SELECT finishedAt AS at FROM runs WHERE finishedAt IS NOT NULL AND startedAt IS NOT NULL ORDER BY finishedAt DESC LIMIT 1',
    newest: 'SELECT ip FROM runs WHERE startedAt IS NOT NULL ORDER BY startedAt DESC LIMIT 1',
    sameDone: `SELECT id FROM runs WHERE same = @same AND again = 1 AND finishedAt > @from ORDER BY finishedAt DESC LIMIT 1`,
    // The step that decides who works on it: only one can change the line.
    claim: "UPDATE runs SET status = 'running', judge = @judge, attempt = attempt + 1, turn = turn + 1 WHERE id = @id AND status = 'queued' AND stop = 0",
    begin: "UPDATE runs SET startedAt = @at WHERE id = @id AND status = 'running' AND judge = @judge",
    // Only the judge who has it may end it or give it back.
    end: 'UPDATE runs SET status = @status, code = @code, finishedAt = @at, again = @again, made = @made, judge = NULL WHERE id = @id AND status = \'running\' AND judge = @judge',
    giveBack: "UPDATE runs SET status = 'queued', judge = NULL, startedAt = NULL, attempt = attempt - @free, turn = turn - (startedAt IS NULL) WHERE id = @id AND status = 'running' AND judge = @judge",
    lost: "UPDATE runs SET status = 'queued', judge = NULL, startedAt = NULL WHERE status = 'running' AND judge <> @judge",
    endWaiting: "UPDATE runs SET status = @status, code = @code, made = @made, finishedAt = @at WHERE id = @id AND status = 'queued'",
    askStop: `UPDATE runs SET stop = 1 WHERE id = @id AND ${ACTIVE}`,
    untold: `SELECT ${LIGHT} FROM runs WHERE told < 2 AND finishedAt IS NOT NULL ORDER BY finishedAt LIMIT 50`,
    tell: 'UPDATE runs SET told = 2, saved = @saved WHERE id = @id AND told < 2',
    stops: "SELECT id, stop FROM runs WHERE status = 'running'",
    old: 'DELETE FROM runs WHERE id IN (SELECT id FROM runs WHERE finishedAt < @before ORDER BY finishedAt LIMIT 20)',
    ofAll: `SELECT ${LIGHT} FROM runs WHERE owner = @owner`,
    clear: `UPDATE runs SET owner = '', status = 'done', code = NULL, kind = '', lang = '', version = '', slug = NULL, same = '', guess = 0, queuedAt = startedAt, finishedAt = COALESCE(finishedAt, @at),
      attempt = 0, turn = 0, judge = NULL, stop = 0, again = 0, made = NULL, kept = 0, told = 2, saved = NULL WHERE id = @id AND startedAt IS NOT NULL`,
    drop: "DELETE FROM runs WHERE id = @id AND owner <> ''",
    dropResult: 'DELETE FROM results WHERE id = @made AND NOT EXISTS (SELECT 1 FROM runs WHERE made = @made)',
    pace: 'SELECT ms, n FROM pace WHERE name = @name',
    learn: 'INSERT INTO pace (name, ms, n, at) VALUES (@name, @ms, 1, @at) ON CONFLICT (name) DO UPDATE SET ms = ms + (@ms - ms) / MIN(n + 1, 12), n = n + 1, at = @at',
    oldPace: 'DELETE FROM pace WHERE at < @before',
    oldEnded: 'DELETE FROM ended WHERE at < @before',
    beat: 'INSERT INTO judge (id, name, beatAt, body) VALUES (1, @name, @at, @body) ON CONFLICT (id) DO UPDATE SET name = @name, beatAt = @at, body = @body',
    judge: 'SELECT name, beatAt, body FROM judge WHERE id = 1',
  }).map(([name, sql]) => [name, db.prepare(sql)]));
  open = { db, q, log: new DbLog(db) };
  return open;
}
/** Has anything ever run here? Then there is a file. */
export const isThere = () => open !== null || fs.existsSync(path.join(DATA_DIR, 'judge.db'));
export function closeTables() { open?.db.close(); open = null; }
/** What was deleted still stands in the log beside the file. It is out of there a moment later, and nobody waits for the disk. */
export const emptyLog = () => tables().log.empty();

export const newId = () => randomBytes(16).toString('base64url');
const step = (fn) => { const { db, q } = tables(); return db.transaction(() => fn(q)).immediate(); };

const keepResult = (q, id, result) => q.addResult.run({ id, brief: JSON.stringify(briefOf(result)), body: finished(result) });

/** A new one in the line. made: the run whose result it gets, when the same program was here already. Then it is over. */
export function add(run, order) {
  step((q) => {
    q.add.run({ slug: null, kept: 0, made: null, finishedAt: null, status: 'queued', ...run });
    // Also one that is over keeps its order until the history has it.
    q.addOrder.run({ id: run.id, body: JSON.stringify(order) });
  });
}
export const runOf = (id) => tables().q.one.get({ id }) ?? null;
export const orderOf = (id) => { const row = tables().q.order.get({ id }); return row ? JSON.parse(row.body) : null; };
/** What the page gets, as it was written down: { text, same } or null. same: another run made it. */
export function textOf(id) { const row = tables().q.result.get({ id }); return row ? { text: row.body, same: row.id !== id } : null; }
/** verdict, passed, total, ms, memory, error and failed. */
export function briefly(id) { const row = tables().q.brief.get({ id }); return row ? JSON.parse(row.brief) : null; }
/** The run that has the result of the same program with the same tests, when there is a good one. */
export const sameRun = (same, now = Date.now()) => tables().q.sameDone.get({ same, from: now - KEEP.sameMs })?.id ?? null;

let had = null;
/**
 * Who had a turn in the last hour and how long. Adding it up takes some milliseconds on a busy day, and the API looks at the line
 * several times a second. So it is done when one more press is over, and otherwise once a second.
 */
function hadNow(q, now) {
  const end = q.lastEnd.get()?.at ?? null;
  if (had && had.end === end && Math.abs(now - had.now) < HAD.freshMs) return had;
  had = { end, now, served: new Map(), spent: new Map() };
  for (const r of q.had.all({ from: now - HAD.ms })) {
    had.served.set(r.owner, Math.max(had.served.get(r.owner) ?? 0, r.at));
    had.spent.set(r.ip, (had.spent.get(r.ip) ?? 0) + r.ms);
  }
  return had;
}

/** Everything the order of the line needs, as it was in one moment: a press that begins between two looks would stand in both lists. */
export function line(now = Date.now()) {
  const { db, q } = tables();
  return db.transaction(() => {
    const waiting = q.waiting.all(), running = q.running.all();
    const before = waiting.length ? hadNow(q, now) : null, served = before?.served ?? new Map(), spent = new Map(before?.spent);
    for (const r of running) if (r.startedAt) spent.set(r.ip, (spent.get(r.ip) ?? 0) + Math.min(HAD.ms, now - r.startedAt));
    return { waiting, running, served, spent, last: waiting.length ? q.newest.get()?.ip : null };
  }).deferred();
}

export const claim = (id, judge) => tables().q.claim.run({ id, judge }).changes === 1;
/** It has the place from now on. Until then it was only prepared. */
export const begin = (id, judge, at = Date.now()) => tables().q.begin.run({ id, judge, at }).changes === 1;
/** It is over. false: somebody else has it by now, or it was deleted. */
export function end(id, judge, { status = 'done', code = null, result = null, made = result && id, again = false }, at = Date.now()) {
  return step((q) => {
    if (!q.end.run({ id, judge, status, code, at, made, again: again ? 1 : 0 }).changes) return false;
    if (result) keepResult(q, id, result);
    return true;
  });
}
/** Back into the line, with its old place. free: the attempt doesn't count, because it was us who ended it. One that was only prepared never began. */
export const giveBack = (id, judge, { free = false } = {}) => tables().q.giveBack.run({ id, judge, free: free ? 1 : 0 }).changes === 1;
/** There is one judge. What is at work under another name was cut off. */
export const takeBack = (judge) => tables().q.lost.run({ judge }).changes;
/** One that never began. false: it has begun by now. */
export const endWaiting = (id, status, code, result = null, at = Date.now()) => step((q) => {
  if (!q.endWaiting.run({ id, status, code, at, made: result && id }).changes) return false;
  if (result) keepResult(q, id, result);
  return true;
});
/** Waiting, though their visitors don't want them any more: cut off before that was done. */
export const stoppedWaiting = () => tables().q.stopped.all();
export const askStop = (id) => tables().q.askStop.run({ id }).changes === 1;
/** id → is it to stop, for everything that is at work. */
export const stops = () => new Map(tables().q.stops.all().map((r) => [r.id, r.stop === 1]));
/** Over, and nobody has seen to it yet: it may have to go into the history. */
export const untold = () => tables().q.untold.all();
/** Nothing is left to do with it, so the program itself isn't needed any more. */
export const setTold = (id, saved = null) => step((q) => { q.tell.run({ id, saved }); q.dropOrder.run({ id }); });
export const countOf = (owner) => tables().q.ofOwner.get({ owner }).n;
export const countAt = (ip) => tables().q.ofAddress.get({ ip }).n;
export const counts = () => tables().q.counts.get();
/**
 * Everything of somebody who deletes it: programs, results, and whose they were. Of a run that had the place only the time
 * is left, at its address, until the hour is over. Otherwise deleting would make the line forget it.
 * saved: only the run that has this name in the history.
 * → the ids
 */
export const dropAll = (owner, { saved = null, now = Date.now() } = {}) => (!owner ? [] : step((q) => {
  const all = q.ofAll.all({ owner }).filter((r) => saved === null || r.saved === saved);
  for (const { id } of all) { q.dropOrder.run({ id }); q.clear.run({ id, at: now }); q.drop.run({ id }); }
  for (const made of new Set(all.map((r) => r.made))) if (made) q.dropResult.run({ made });
  return all.map((r) => r.id);
}));

// ── For the owner's list of all lines (ownerLine.js) ────────────

export const RUN_STATE = stateOf('t');
/** A question about `runs`. Without the file there is nothing to ask. */
export const askRuns = (sql, values = {}) => (isThere() ? tables().db.prepare(sql).all(values) : []);
/** How many ended since then, by state: { finished, failed, stopped }. The day of every clock begins with a quarter of an hour. */
export const endedSince = (since) => Object.fromEntries(askRuns('SELECT state, SUM(n) AS n FROM ended WHERE at >= @from GROUP BY state', { from: Math.floor(since / QUARTER) * QUARTER }).map((r) => [r.state, r.n]));

// ── How long it takes ───────────────────────────────────────────

// Before anything was measured. Seconds of the whole press: room, compiler, all tests.
const FIRST = { python: 900, js: 900, java: 2500, cpp: 3500, rust: 4000, kotlin: 8000, csharp: 4000 }, USUAL = 2000;
const names = ({ lang, version, slug, kind }) => [slug && `${lang}/${version}/${kind}/${slug}`, `${lang}/${version}/${kind}`, `${lang}/${kind}`].filter(Boolean);
export function guessOf(run) {
  const { q } = tables();
  for (const name of names(run)) { const row = q.pace.get({ name }); if (row) return Math.round(row.ms); }
  return FIRST[run.lang] ?? USUAL;
}
export function learn(run, ms, at = Date.now()) { step((q) => { for (const name of names(run)) q.learn.run({ name, ms, at }); }); }

// ── The judge itself ────────────────────────────────────────────

export const beat = (name, body, at = Date.now()) => tables().q.beat.run({ name, at, body: JSON.stringify(body) });
export const judgeNow = () => { const row = tables().q.judge.get(); return row ? { name: row.name, beatAt: row.beatAt, ...JSON.parse(row.body) } : null; };

// ── The size of the file ────────────────────────────────────────

const number = (name) => tables().db.pragma(name, { simple: true });
/** Bytes that are in use. */
export const size = () => (number('page_count') - number('freelist_count')) * number('page_size');

const LOG_MS = 5 * 60_000;
let deleted = false, emptiedAt = 0;
/**
 * One small step of tidying up, because whoever wants to write meanwhile has to wait for it: what is older than an hour goes,
 * then the oldest as long as the file is too large, and then the room goes back to the disk. → is there more to do?
 */
export function tidy(now = Date.now(), most = KEEP.fileBytes * 0.75) {
  const { db, q } = tables();
  if (q.old.run({ before: now - KEEP.doneMs }).changes || (size() > most && q.old.run({ before: Number.MAX_SAFE_INTEGER }).changes)) return deleted = true;
  if (number('freelist_count') * number('page_size') > 4 * MB) { db.pragma(`incremental_vacuum(${MB / number('page_size')})`); return true; }
  q.oldPace.run({ before: now - 30 * 86_400_000 });
  q.oldEnded.run({ before: now - 3 * 86_400_000 });
  if (deleted && Date.now() - emptiedAt > LOG_MS) { deleted = false; emptiedAt = Date.now(); emptyLog(); }
  return false;
}
