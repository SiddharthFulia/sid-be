// Tables of the video editor. Described in db/schema/editor.md.

import { db } from '../aiVideo/db.js';

db.exec(`
  CREATE TABLE IF NOT EXISTS editor_media (
    mediaId       TEXT PRIMARY KEY,
    workspaceId   TEXT NOT NULL,
    ipHash        TEXT,                        -- while uploading only
    name          TEXT NOT NULL,
    kind          TEXT,                        -- video | audio | image
    status        TEXT NOT NULL,               -- uploading | processing | ready | failed
    bytes         INTEGER NOT NULL,
    storedBytes   INTEGER NOT NULL DEFAULT 0,  -- preview files made from it
    chunkBytes    INTEGER NOT NULL,
    fingerprint   TEXT,
    format        TEXT,                        -- key in sniff.js FORMATS
    width         INTEGER,
    height        INTEGER,
    fps           REAL,
    durationSec   REAL,
    hasAudio      INTEGER NOT NULL DEFAULT 0,
    alpha         INTEGER NOT NULL DEFAULT 0,
    rotation      INTEGER NOT NULL DEFAULT 0,
    info          TEXT,                        -- JSON: what the renderer needs to read the source
    progress      REAL NOT NULL DEFAULT 0,
    cleanStatus   TEXT NOT NULL DEFAULT 'none', -- none | queued | ready | failed
    error         TEXT,
    createdAt     INTEGER NOT NULL,
    updatedAt     INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_editor_media_workspace ON editor_media(workspaceId, createdAt DESC);
  CREATE INDEX IF NOT EXISTS idx_editor_media_status    ON editor_media(status, updatedAt);

  CREATE TABLE IF NOT EXISTS editor_chunks (
    mediaId TEXT NOT NULL REFERENCES editor_media(mediaId) ON DELETE CASCADE,
    idx     INTEGER NOT NULL,
    PRIMARY KEY (mediaId, idx)
  ) WITHOUT ROWID;

  CREATE TABLE IF NOT EXISTS editor_projects (
    projectId     TEXT PRIMARY KEY,
    workspaceId   TEXT NOT NULL,
    title         TEXT NOT NULL,
    rev           INTEGER NOT NULL,
    doc           TEXT NOT NULL,
    durationSec   REAL NOT NULL DEFAULT 0,
    width         INTEGER NOT NULL,
    height        INTEGER NOT NULL,
    posterMediaId TEXT,
    createdAt     INTEGER NOT NULL,
    updatedAt     INTEGER NOT NULL,
    touchedAt     INTEGER NOT NULL             -- opened or saved; what the keep time counts from
  );
  CREATE INDEX IF NOT EXISTS idx_editor_projects_workspace ON editor_projects(workspaceId, updatedAt DESC);
  CREATE INDEX IF NOT EXISTS idx_editor_projects_touched   ON editor_projects(touchedAt);

  CREATE TABLE IF NOT EXISTS editor_project_media (
    projectId TEXT NOT NULL REFERENCES editor_projects(projectId) ON DELETE CASCADE,
    mediaId   TEXT NOT NULL REFERENCES editor_media(mediaId) ON DELETE CASCADE,
    PRIMARY KEY (projectId, mediaId)
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS idx_editor_project_media ON editor_project_media(mediaId);

  CREATE TABLE IF NOT EXISTS editor_overlays (
    projectId TEXT NOT NULL REFERENCES editor_projects(projectId) ON DELETE CASCADE,
    key       TEXT NOT NULL,
    file      TEXT NOT NULL,                   -- our own name on disk
    sha256    TEXT NOT NULL,
    bytes     INTEGER NOT NULL,
    width     INTEGER NOT NULL,
    height    INTEGER NOT NULL,
    createdAt INTEGER NOT NULL,
    PRIMARY KEY (projectId, key)
  ) WITHOUT ROWID;

  CREATE TABLE IF NOT EXISTS editor_renders (
    renderId      TEXT PRIMARY KEY,
    workspaceId   TEXT NOT NULL,
    ipHash        TEXT,                        -- while unfinished only
    projectId     TEXT NOT NULL REFERENCES editor_projects(projectId) ON DELETE CASCADE,
    status        TEXT NOT NULL,               -- queued | running | done | failed | stopped
    stopRequested INTEGER NOT NULL DEFAULT 0,
    title         TEXT NOT NULL,
    doc           TEXT,                        -- the project as it was; cleared when finished
    drawings      TEXT,                        -- JSON { overlay key: file in work/ }
    format        TEXT NOT NULL,
    height        INTEGER NOT NULL,
    quality       TEXT NOT NULL,
    fromSec       REAL NOT NULL,
    toSec         REAL NOT NULL,
    progress      REAL NOT NULL DEFAULT 0,
    bytes         INTEGER NOT NULL DEFAULT 0,
    outWidth      INTEGER,
    outHeight     INTEGER,
    outSec        REAL,
    workMs        INTEGER NOT NULL DEFAULT 0,  -- time spent, over all attempts
    error         TEXT,
    createdAt     INTEGER NOT NULL,
    startedAt     INTEGER,
    finishedAt    INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_editor_renders_project   ON editor_renders(projectId, createdAt DESC);
  CREATE INDEX IF NOT EXISTS idx_editor_renders_status    ON editor_renders(status, createdAt);
  CREATE INDEX IF NOT EXISTS idx_editor_renders_workspace ON editor_renders(workspaceId, status);

  -- The queue. A row exists while there is work to do. The worker holds a job by
  -- renewing its lease; when the lease runs out, somebody else may take it.
  CREATE TABLE IF NOT EXISTS editor_jobs (
    jobId      INTEGER PRIMARY KEY,
    lane       TEXT NOT NULL,                  -- media | render
    kind       TEXT NOT NULL,                  -- process | clean | render
    refId      TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'queued', -- queued | running
    attempt    INTEGER NOT NULL DEFAULT 0,
    owner      TEXT,
    leaseUntil INTEGER NOT NULL DEFAULT 0,
    createdAt  INTEGER NOT NULL,
    UNIQUE (kind, refId)
  );
  CREATE INDEX IF NOT EXISTS idx_editor_jobs_lane ON editor_jobs(lane, status, jobId);

  CREATE TABLE IF NOT EXISTS editor_state (
    name TEXT PRIMARY KEY,
    at   INTEGER NOT NULL
  );
`);

export { db };
