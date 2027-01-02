// The tables of this section, in two files.
//
//   data/sid.db           ml_*: whose it is, names, settings, scores, sizes. The server keeps copies of this file
//                         (services/dbCopies), so a deleted name stays in those for up to three days.
//   data/ml/private.db    what belongs to them: names of columns, recipes, events, results.
//   data/ml/rows, inputs, keeps, states    the large things, each a file of its own (large.js).
//                         No copy is made of anything in data/ml: what is deleted is gone, and its room is counted once.
//
// Whatever lies in data/ml is only reached through its line in the first, where the owner stands. So a line
// that is gone there means that nobody can open the rest any more. Several files can't change in one step, and the
// process may die between them. That is what ml_gone is for: in the same step in which a line goes, a trigger writes
// its id there, also for lines that go because their data set or their account went. Then the rest is removed, and
// the id after it. For something new it is the other way round: its id stands in ml_gone first, for ten minutes from
// then on, and is taken out in the step that makes its line. Whatever happens in between, clear() finds it.
//
// The tables are only made after a good copy of the database, like those of the players. Until then every address
// here says 503, and the rest of the server doesn't notice.

import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { DbLog } from '../../helpers/dbLog.js';
import logger from '../../helpers/logger.js';
import { toWal } from '../../helpers/toWal.js';
import { db } from '../aiVideo/db.js';
import { mayAddTables } from '../dbCopies/index.js';
import { DATA_DIR, MB } from './config.js';
import { notYet } from './errors.js';
import { QUERIES } from './queries.js';
import { PRIVATE } from './private.js';

const ID = 'TEXT NOT NULL CHECK (length(id) = 22)';
const SIZE = 'INTEGER NOT NULL CHECK (bytes >= 0)';
// ml_room counts what everybody has, by triggers, so that no sum has to walk through a table. The line with owner ''
// is everybody together. Who has nothing has no line.
const came = (what) => `BEGIN
    INSERT INTO ml_room (owner) VALUES (NEW.owner), ('') ON CONFLICT (owner) DO NOTHING;
    UPDATE ml_room SET bytes = bytes + NEW.bytes, ${what} = ${what} + 1 WHERE owner IN (NEW.owner, '');
  END`;
const went = (what) => `BEGIN
    INSERT INTO ml_gone (id, due) VALUES (OLD.id, 0) ON CONFLICT (id) DO UPDATE SET due = 0;
    UPDATE ml_room SET bytes = bytes - OLD.bytes, ${what} = ${what} - 1 WHERE owner IN (OLD.owner, '');
  END`;
const grew = (what) => `WHEN NEW.bytes <> OLD.bytes OR NEW.owner <> OLD.owner BEGIN
    INSERT INTO ml_room (owner) VALUES (NEW.owner) ON CONFLICT (owner) DO NOTHING;
    UPDATE ml_room SET bytes = bytes - OLD.bytes, ${what} = ${what} - 1 WHERE owner IN (OLD.owner, '');
    UPDATE ml_room SET bytes = bytes + NEW.bytes, ${what} = ${what} + 1 WHERE owner IN (NEW.owner, '');
  END`;
/** Who stands in the line or works. A paused run doesn't. */
export const ACTIVE = "status IN ('queued', 'feeding', 'running')";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS ml_gone (
    id         ${ID} PRIMARY KEY,
    due        INTEGER NOT NULL                 -- may be cleared from then on
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS idx_ml_gone_due ON ml_gone(due);

  CREATE TABLE IF NOT EXISTS ml_room (
    owner      TEXT    PRIMARY KEY NOT NULL,
    bytes      INTEGER NOT NULL DEFAULT 0,
    datasets   INTEGER NOT NULL DEFAULT 0,
    runs       INTEGER NOT NULL DEFAULT 0,
    models     INTEGER NOT NULL DEFAULT 0
  ) WITHOUT ROWID;
  CREATE TRIGGER IF NOT EXISTS ml_room_empty AFTER UPDATE ON ml_room
    WHEN NEW.owner <> '' AND NEW.datasets = 0 AND NEW.runs = 0 AND NEW.models = 0 BEGIN DELETE FROM ml_room WHERE owner = NEW.owner; END;

  -- owner: 'a:' and the number of an account, or 'k:' and a hash of the key of a browser. Everywhere here.
  CREATE TABLE IF NOT EXISTS ml_datasets (
    id         ${ID} PRIMARY KEY,
    owner      TEXT    NOT NULL,
    name       TEXT    NOT NULL,
    source     TEXT    NOT NULL,
    rows       INTEGER NOT NULL,
    columns    INTEGER NOT NULL,
    bytes      ${SIZE},
    createdAt  INTEGER NOT NULL,
    updatedAt  INTEGER NOT NULL,
    endsAt     INTEGER NOT NULL                 -- goes by itself then, moved on by every use
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS idx_ml_datasets_owner ON ml_datasets(owner, createdAt, id);
  CREATE INDEX IF NOT EXISTS idx_ml_datasets_ends  ON ml_datasets(endsAt);

  CREATE TABLE IF NOT EXISTS ml_runs (
    id         ${ID} PRIMARY KEY,
    owner      TEXT    NOT NULL,
    ipHash     TEXT,                            -- for the limits, gone when the run is over
    request    TEXT,                            -- the same order twice is one run
    name       TEXT,
    model      TEXT    NOT NULL,
    way        TEXT,
    params     TEXT    NOT NULL,                -- JSON, as it really runs
    seed       INTEGER NOT NULL,
    lane       TEXT    NOT NULL CHECK (lane IN ('server', 'gpu')),
    auto       INTEGER NOT NULL DEFAULT 0,      -- the place was left to the server, and it may still change it
    moves      INTEGER NOT NULL DEFAULT 0,      -- how often it did
    look       INTEGER NOT NULL DEFAULT 0,
    kind       TEXT    NOT NULL CHECK (kind IN ('set', 'dataset', 'own', 'file', 'none')),
    setId      TEXT,
    options    TEXT,                            -- JSON { rows, seed, noise } of a sample set
    datasetId  TEXT    REFERENCES ml_datasets(id) ON DELETE CASCADE,
    rows       INTEGER NOT NULL,
    columns    INTEGER NOT NULL,
    classes    INTEGER NOT NULL DEFAULT 0,
    fromRows   INTEGER,                         -- of so many rows these are a sample
    print      TEXT,                            -- a file: a hash of its size, date and first megabyte
    passes     INTEGER NOT NULL DEFAULT 0,
    parts      INTEGER NOT NULL DEFAULT 0,
    pass       INTEGER NOT NULL DEFAULT 0,      -- learned up to here when it was last kept
    part       INTEGER NOT NULL DEFAULT 0,
    status     TEXT    NOT NULL CHECK (status IN ('queued', 'feeding', 'running', 'paused', 'done', 'failed', 'stopped')),
    queuedAt   INTEGER NOT NULL,                -- its place in the line is counted from here
    attempt    INTEGER NOT NULL DEFAULT 0,      -- starts since its turn began: so often it may try
    starts     INTEGER NOT NULL DEFAULT 0,      -- all of them, never counted back: the number of a start, see card.js
    late       INTEGER NOT NULL DEFAULT 0,
    pauses     INTEGER NOT NULL DEFAULT 0,      -- how often it gave its place back
    why        TEXT,                            -- it is paused. 'stop' of one at work: it was told to stop. 'time' or 'memory' of one that is done: that ended it early
    until      INTEGER,
    ops        REAL    NOT NULL DEFAULT 0,      -- steps of arithmetic, about: for the estimate of the wait
    phase      TEXT,
    step       INTEGER NOT NULL DEFAULT 0,
    steps      INTEGER NOT NULL DEFAULT 0,
    scores     TEXT,
    code       TEXT,
    bytes      ${SIZE},
    memory     INTEGER NOT NULL DEFAULT 0,
    temperature REAL,
    ms         INTEGER NOT NULL DEFAULT 0,
    workerId   TEXT,
    createdAt  INTEGER NOT NULL,
    startedAt  INTEGER,
    finishedAt INTEGER,
    endsAt     INTEGER NOT NULL
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS idx_ml_runs_owner    ON ml_runs(owner, createdAt, id);
  CREATE INDEX IF NOT EXISTS idx_ml_runs_model    ON ml_runs(owner, model, createdAt, id);
  CREATE INDEX IF NOT EXISTS idx_ml_runs_dataset  ON ml_runs(datasetId, createdAt, id) WHERE datasetId IS NOT NULL;
  CREATE INDEX IF NOT EXISTS idx_ml_runs_ends     ON ml_runs(endsAt);
  CREATE INDEX IF NOT EXISTS idx_ml_runs_finished ON ml_runs(finishedAt) WHERE finishedAt IS NOT NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_ml_runs_request ON ml_runs(owner, request) WHERE request IS NOT NULL;
  CREATE INDEX IF NOT EXISTS idx_ml_runs_line     ON ml_runs(lane, queuedAt, id) WHERE ${ACTIVE};
  CREATE INDEX IF NOT EXISTS idx_ml_runs_paused   ON ml_runs(until) WHERE status = 'paused';
  CREATE INDEX IF NOT EXISTS idx_ml_runs_busy     ON ml_runs(owner) WHERE ${ACTIVE};
  CREATE INDEX IF NOT EXISTS idx_ml_runs_address  ON ml_runs(ipHash) WHERE ${ACTIVE};

  CREATE TABLE IF NOT EXISTS ml_models (
    id         ${ID} PRIMARY KEY,
    runId      TEXT    NOT NULL UNIQUE REFERENCES ml_runs(id) ON DELETE CASCADE,
    owner      TEXT    NOT NULL,
    name       TEXT,
    model      TEXT    NOT NULL,
    bytes      ${SIZE},
    createdAt  INTEGER NOT NULL
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS idx_ml_models_owner ON ml_models(owner, createdAt, id);
  CREATE INDEX IF NOT EXISTS idx_ml_models_model ON ml_models(owner, model, createdAt, id);

  -- What the owner of the site sees: counts of a day, nothing of anybody.
  CREATE TABLE IF NOT EXISTS ml_days (
    day        TEXT    NOT NULL CHECK (length(day) = 10),
    model      TEXT    NOT NULL,
    lane       TEXT    NOT NULL,
    ending     TEXT    NOT NULL,                -- done, stopped, or the code of what went wrong
    runs       INTEGER NOT NULL,
    ms         INTEGER NOT NULL,
    waitedMs   INTEGER NOT NULL,
    memory     INTEGER NOT NULL,                -- the most
    temperature REAL,                           -- the highest
    PRIMARY KEY (day, model, lane, ending)
  ) WITHOUT ROWID;
  CREATE TRIGGER IF NOT EXISTS ml_datasets_came AFTER INSERT ON ml_datasets ${came('datasets')};
  CREATE TRIGGER IF NOT EXISTS ml_datasets_went AFTER DELETE ON ml_datasets ${went('datasets')};
  CREATE TRIGGER IF NOT EXISTS ml_datasets_grew AFTER UPDATE OF bytes, owner ON ml_datasets ${grew('datasets')};
  CREATE TRIGGER IF NOT EXISTS ml_runs_came AFTER INSERT ON ml_runs ${came('runs')};
  CREATE TRIGGER IF NOT EXISTS ml_runs_went AFTER DELETE ON ml_runs ${went('runs')};
  CREATE TRIGGER IF NOT EXISTS ml_runs_grew AFTER UPDATE OF bytes, owner ON ml_runs ${grew('runs')};
  CREATE TRIGGER IF NOT EXISTS ml_models_came AFTER INSERT ON ml_models ${came('models')};
  CREATE TRIGGER IF NOT EXISTS ml_models_went AFTER DELETE ON ml_models ${went('models')};
  CREATE TRIGGER IF NOT EXISTS ml_models_grew AFTER UPDATE OF bytes, owner ON ml_models ${grew('models')};
`;

const OWN = JSON.stringify([...SCHEMA.matchAll(/CREATE (?:TABLE|INDEX|TRIGGER) IF NOT EXISTS (\w+)/g)].map(([, name]) => name));
const missing = db.prepare('SELECT COUNT(*) FROM json_each(?) WHERE value NOT IN (SELECT name FROM sqlite_master)').pluck();
const has = db.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?').pluck();
/** What came later than the table of the runs, one line for each in available(). */
const LATER = ['auto', 'moves', 'starts'];
/** A column that came later than its table. With a fixed value in it this takes no time, however many lines there are. */
const addColumn = (table, column, definition) => { if (!has.get(table, column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`); };

/** Goes up with every change to the line of a run, but not with the progress of one at work: whoever has read who waits knows whether that is still true. */
let changes = 0;
export const runsChanged = () => changes;
function counted(questions, sql) {
  for (const [name, ask] of Object.entries(questions)) {
    if (name === 'progress' || !/^\s*(INSERT INTO|UPDATE|DELETE FROM) ml_runs\b/.test(sql[name])) continue;
    const { run } = ask;
    ask.run = (...given) => { changes += 1; return run.apply(ask, given); };
  }
  return questions;
}
const ready = (where, sql) => Object.fromEntries(Object.entries(sql).map(([name, text]) => [name, where.prepare(text)]));

// Apart from the words CREATE TABLE, because services/dbCopies reads the tables of sid.db out of the source, and looks
// for a copy of it from before each new one. These are in the other file, and have no copy.
const SHAPES = {
  rows:    'id TEXT PRIMARY KEY NOT NULL, head TEXT NOT NULL, recipe TEXT',
  inputs:  'id TEXT PRIMARY KEY NOT NULL, head TEXT NOT NULL, bytes INTEGER NOT NULL',
  events:  'id TEXT NOT NULL, seq INTEGER NOT NULL, at INTEGER NOT NULL, type TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (id, seq)',
  results: 'id TEXT PRIMARY KEY NOT NULL, result TEXT, curves TEXT, note TEXT',
  keeps:   'id TEXT PRIMARY KEY NOT NULL, pass INTEGER NOT NULL, part INTEGER NOT NULL, file TEXT NOT NULL, bytes INTEGER NOT NULL',
};

/**
 * secure_delete: a deleted page is filled with zeros. VACUUM would do that too, but it writes the whole file anew, needs
 * the room twice, and nobody is answered meanwhile. The empty pages are given back to the disk in small steps instead
 * (auto_vacuum = INCREMENTAL). The log is written into the file by a thread, never by this connection: helpers/dbLog.js.
 */
function openPrivate() {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  const own = new Database(path.join(DATA_DIR, 'private.db'));
  own.pragma('page_size = 8192');
  own.pragma('auto_vacuum = INCREMENTAL');      // both count only before the first table
  try { toWal(own, { ms: 2000 }); } catch (err) { own.close(); throw err; }
  own.pragma('synchronous = NORMAL');
  own.pragma('wal_autocheckpoint = 0');
  own.pragma('secure_delete = ON');
  for (const [name, columns] of Object.entries(SHAPES)) own.exec(`CREATE TABLE IF NOT EXISTS ${name} (${columns})`);
  return own;
}

let open = null, questions = null, failed = null, waiting = null;
/** The questions to sid.db, or null. They work even when the file with the numbers can't be opened: an account has to be deletable then too. */
export const lines = () => { available(); return questions; };
/** Is everything there? Makes what is missing as soon as that is allowed. */
export function available() {
  if (open) return true;
  if (failed && Math.abs(Date.now() - failed.at) < 60_000) return false;
  let own = null;
  try {
    if (missing.get(OWN) || LATER.some((column) => !has.get('ml_runs', column))) {
      if (!mayAddTables()) return false;
      db.transaction(() => {
        db.exec(SCHEMA);
        addColumn('ml_runs', 'auto', 'INTEGER NOT NULL DEFAULT 0');
        addColumn('ml_runs', 'moves', 'INTEGER NOT NULL DEFAULT 0');
        addColumn('ml_runs', 'starts', 'INTEGER NOT NULL DEFAULT 0');
      }).immediate();
      logger.info('Machine learning: the tables could be made after a good copy');
    }
    questions ??= counted(ready(db, QUERIES), QUERIES);
    own = openPrivate();
    open = { q: questions, p: ready(own, PRIVATE), own, log: new DbLog(own, { most: 16 * MB }) };
  } catch (err) {
    own?.close();
    if (failed?.message !== err.message) logger.error('The tables of the machine learning section could not be made or opened, it stays off', err.message);
    failed = { at: Date.now(), message: err.message };
  }
  if (open && waiting) { const what = waiting; waiting = null; what(); }
  return open !== null;
}
/** what() as soon as everything is there: now, or when the tables could be made later. Then before anybody else gets anything. */
export function onceOpen(what) { if (available()) what(); else waiting = what; }
/** { q: the questions to sid.db, p: those to private.db, own: that file, log: its log }, or a refusal. */
export function tables() {
  if (!available()) throw notYet();
  return open;
}
export { db };

// ── For the owner's page (ownerTables.js) ───────────────────────
// Apart from SCHEMA, because visitors need none of it: as long as one of these is missing only the lists of the owner wait.
// They are made once, before the port opens.
/** 'feeding' is a run in the line whose first pieces come already. To the owner it waits. The words are the same in the index and in the question (ownerLists.js). */
export const STATE = "(CASE status WHEN 'feeding' THEN 'queued' ELSE status END)";
export const OWNERS = [
  `CREATE TABLE IF NOT EXISTS ml_owner_log (
    id         INTEGER PRIMARY KEY,
    at         INTEGER NOT NULL,
    what       TEXT    NOT NULL,                -- delete, stop, off, on
    kind       TEXT    NOT NULL,                -- runs, datasets, models, people, or the place. Never a name or a number of anything
    many       INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ml_places (
    place      TEXT    PRIMARY KEY NOT NULL,    -- has a line while it takes no new runs
    why        TEXT,
    at         INTEGER NOT NULL
  ) WITHOUT ROWID`,
  'CREATE INDEX IF NOT EXISTS idx_ml_runs_new      ON ml_runs(createdAt, id)',
  `CREATE INDEX IF NOT EXISTS idx_ml_runs_state    ON ml_runs(${STATE}, createdAt, id)`,
  'CREATE INDEX IF NOT EXISTS idx_ml_runs_slug     ON ml_runs(model, createdAt, id)',
  'CREATE INDEX IF NOT EXISTS idx_ml_runs_lane     ON ml_runs(lane, createdAt, id)',
  'CREATE INDEX IF NOT EXISTS idx_ml_runs_bytes    ON ml_runs(bytes, id)',
  'CREATE INDEX IF NOT EXISTS idx_ml_runs_ms       ON ml_runs(ms, id)',
  'CREATE INDEX IF NOT EXISTS idx_ml_runs_name     ON ml_runs(name COLLATE NOCASE, id) WHERE name IS NOT NULL',
  'CREATE INDEX IF NOT EXISTS idx_ml_datasets_new   ON ml_datasets(createdAt, id)',
  'CREATE INDEX IF NOT EXISTS idx_ml_datasets_bytes ON ml_datasets(bytes, id)',
  'CREATE INDEX IF NOT EXISTS idx_ml_datasets_name  ON ml_datasets(name COLLATE NOCASE, id)',
  'CREATE INDEX IF NOT EXISTS idx_ml_models_new    ON ml_models(createdAt, id)',
  'CREATE INDEX IF NOT EXISTS idx_ml_models_slug   ON ml_models(model, createdAt, id)',
  'CREATE INDEX IF NOT EXISTS idx_ml_models_bytes  ON ml_models(bytes, id)',
  'CREATE INDEX IF NOT EXISTS idx_ml_models_name   ON ml_models(name COLLATE NOCASE, id) WHERE name IS NOT NULL',
  'CREATE INDEX IF NOT EXISTS idx_ml_room_bytes    ON ml_room(bytes, owner)',
  'CREATE INDEX IF NOT EXISTS idx_ml_room_runs     ON ml_room(runs, owner)',
  'CREATE INDEX IF NOT EXISTS idx_ml_room_kind     ON ml_room(substr(owner, 1, 1), bytes, owner)',
];
