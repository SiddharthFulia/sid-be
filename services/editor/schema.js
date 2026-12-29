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
`);

export { db };
