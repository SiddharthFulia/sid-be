// Tables of the Tools section. Described in db/schema/toolbox.md.

import { db } from '../editor/schema.js';

db.exec(`
  CREATE TABLE IF NOT EXISTS toolbox_work (
    ownerId   TEXT NOT NULL,                   -- hash of the visitor's key
    workId    TEXT NOT NULL,                   -- made by the browser, so only unique for its owner
    tool      TEXT NOT NULL,
    title     TEXT NOT NULL,
    bytes     INTEGER NOT NULL,                -- of data
    createdAt INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL,
    data      TEXT NOT NULL,                   -- JSON as it was given
    PRIMARY KEY (ownerId, workId)
  );
  CREATE INDEX IF NOT EXISTS idx_toolbox_work_owner   ON toolbox_work(ownerId, updatedAt DESC);
  CREATE INDEX IF NOT EXISTS idx_toolbox_work_updated ON toolbox_work(updatedAt, bytes);

  -- The queue itself is editor_jobs, lane 'toolbox'.
  CREATE TABLE IF NOT EXISTS toolbox_jobs (
    jobId      TEXT PRIMARY KEY,
    ownerId    TEXT NOT NULL,
    ipHash     TEXT NOT NULL,                  -- for the limits, gone with the row after a day
    name       TEXT NOT NULL,
    kind       TEXT NOT NULL,                  -- key of KINDS in kinds.js
    options    TEXT NOT NULL,                  -- JSON, checked
    status     TEXT NOT NULL,                  -- uploading | queued | running | done | failed
    bytes      INTEGER NOT NULL,               -- on disk: the source, later the result
    format     TEXT,                           -- key of FORMATS in ../editor/sniff.js
    progress   REAL NOT NULL DEFAULT 0,
    outExt     TEXT,
    seconds    REAL,                           -- length of the result
    error      TEXT,
    aliveUntil INTEGER NOT NULL DEFAULT 0,     -- an upload is lost when this has passed
    createdAt  INTEGER NOT NULL,
    finishedAt INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_toolbox_jobs_owner  ON toolbox_jobs(ownerId, createdAt DESC);
  CREATE INDEX IF NOT EXISTS idx_toolbox_jobs_status ON toolbox_jobs(status, finishedAt);
`);

export { db };
