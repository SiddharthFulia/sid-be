// The tables of the queues, and what goes with a job that is deleted.
//
//   messages       one row for each message, whatever the broker does with it. README.md says what its states mean
//   message_lines  what happened to it, for the one who ordered and for the owner (log.js)
//   order_keys     what a visitor's order has made, so that the same order sent twice makes it once (keys.js)
//
// They come with the start, or as soon as there is a good copy of the database (services/dbCopies). Until
// then table() is null and everybody does without: nothing is claimed, and no keys are kept.

import logger from '../../helpers/logger.js';
import { db } from '../aiVideo/db.js';
import { mayAddTables } from '../dbCopies/index.js';
// These make the tables that the triggers below look at.
import '../sentinel/store.js';
import '../swarm/schema.js';
import '../toolbox/schema.js';

const TABLES = `
  CREATE TABLE IF NOT EXISTS messages (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    queue       TEXT    NOT NULL,              -- a name in lanes.js
    key         TEXT    NOT NULL,              -- the number of its job
    state       TEXT    NOT NULL,              -- queued | processing | finished | failed | stopped
    attempt     INTEGER NOT NULL DEFAULT 0,    -- one more each time somebody begins. Never goes down
    most        INTEGER NOT NULL,              -- after this one it is given up
    open        INTEGER NOT NULL DEFAULT 0,    -- 1: the last attempt has not said how it ended
    worker      TEXT,                          -- who has it, if it gave a name
    queued_at   INTEGER NOT NULL,
    started_at  INTEGER,
    finished_at INTEGER,
    until       INTEGER,                       -- as long as whoever works on it is believed
    due         INTEGER,                       -- when it has to be sent. NULL: the broker has it
    error       TEXT,
    body        TEXT,                          -- what is sent, as JSON
    UNIQUE (queue, key)
  );
  CREATE INDEX IF NOT EXISTS idx_messages_state ON messages(queue, state, queued_at);
  CREATE INDEX IF NOT EXISTS idx_messages_over  ON messages(queue, finished_at) WHERE finished_at IS NOT NULL;
  CREATE INDEX IF NOT EXISTS idx_messages_until ON messages(until) WHERE state = 'processing';
  CREATE INDEX IF NOT EXISTS idx_messages_due   ON messages(due) WHERE due IS NOT NULL;

  CREATE TABLE IF NOT EXISTS message_lines (
    message INTEGER NOT NULL,                  -- id in messages
    n       INTEGER NOT NULL,                  -- counts up
    at      INTEGER NOT NULL,
    step    TEXT    NOT NULL,                  -- received | line | taken | work | again | finished | failed | stopped
    say     TEXT    NOT NULL,
    part    REAL,                              -- how far the work is, 0 to 1
    PRIMARY KEY (message, n)
  ) WITHOUT ROWID;

  CREATE TABLE IF NOT EXISTS order_keys (
    id      TEXT    PRIMARY KEY,               -- hash of the person and the key. Neither of them stands here
    content TEXT    NOT NULL,                  -- hash of what was ordered
    size    INTEGER,                           -- with files: bytes of the request, and of the line between its parts
    border  INTEGER,
    kind    TEXT,                              -- what it made, and its number
    ref     TEXT,
    status  INTEGER,
    answer  TEXT,                              -- NULL when its job was deleted
    at      INTEGER NOT NULL
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS idx_order_keys_ref ON order_keys(kind, ref);
  CREATE INDEX IF NOT EXISTS idx_order_keys_at  ON order_keys(at);`;

// A job is deleted in many places: by its visitor, by the vault, by the hourly sweeper, with its chat. Its message, what was
// said about it and the kept answer go in the same step, wherever that is. Of a finished message the bare row stays, it says
// nothing about its job. A video that is ready moves from jobs to videos, which is no deletion.
const answer = (kind, ref) => `UPDATE order_keys SET answer = NULL WHERE kind = '${kind}' AND ref = ${ref};`;
const all = (queue, key) => `DELETE FROM message_lines WHERE message = (SELECT id FROM messages WHERE queue = '${queue}' AND key = ${key});
  DELETE FROM messages WHERE queue = '${queue}' AND key = ${key} AND state <> 'finished'; ${answer(queue, key)}`;
const GONE = [
  'CREATE TRIGGER IF NOT EXISTS gone_message AFTER DELETE ON messages BEGIN DELETE FROM message_lines WHERE message = OLD.id; END',
  `CREATE TRIGGER IF NOT EXISTS gone_job AFTER DELETE ON jobs WHEN NOT EXISTS (SELECT 1 FROM videos WHERE videoId = OLD.videoId) BEGIN ${all('video', 'OLD.videoId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_video AFTER DELETE ON videos BEGIN ${all('video', 'OLD.videoId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_image AFTER DELETE ON enhanced_images BEGIN ${all('image', 'OLD.imageId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_lipsync AFTER DELETE ON lipsync_jobs BEGIN ${all('lipsync', 'OLD.jobId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_audio AFTER DELETE ON audio_jobs BEGIN ${all('audio', 'OLD.jobId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_mesh AFTER DELETE ON mesh_jobs BEGIN ${all('mesh', 'OLD.jobId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_deepfake AFTER DELETE ON deepfake_jobs BEGIN ${all('deepfake', 'OLD.jobId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_room AFTER DELETE ON room_jobs BEGIN ${all('room', 'OLD.jobId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_download AFTER DELETE ON yt_jobs BEGIN ${all('download', 'CAST(OLD.id AS TEXT)')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_session AFTER DELETE ON sessions BEGIN ${all('live', 'OLD.id')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_run AFTER DELETE ON swarm_runs BEGIN ${answer('agents', 'OLD.runId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_combine AFTER DELETE ON combined_videos BEGIN ${answer('combine', 'CAST(OLD.id AS TEXT)')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_project AFTER DELETE ON cinema_projects BEGIN ${answer('cinema', 'OLD.projectId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_film AFTER DELETE ON cinema_renders BEGIN ${answer('film', 'OLD.renderId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_export AFTER DELETE ON editor_renders BEGIN ${answer('export', 'OLD.renderId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_clip AFTER DELETE ON editor_media BEGIN ${answer('clip', 'OLD.mediaId')} END`,
  `CREATE TRIGGER IF NOT EXISTS gone_tool AFTER DELETE ON toolbox_jobs BEGIN ${answer('tool', 'OLD.jobId')} END`,
];

const isThere = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'messages'");
let ready = false, asked = 0, told = null;
/** The database with the tables in it, or null. Asks again once a minute. */
export function table() {
  if (ready) return db;
  if (Date.now() - asked < 60_000) return null;
  asked = Date.now();
  try {
    if (!isThere.get() && !mayAddTables()) return null;
    db.transaction(() => { db.exec(TABLES); for (const sql of GONE) db.exec(sql); }).immediate();
    ready = true;
  } catch (err) {
    if (told !== err.message) logger.error(`The tables of the queues could not be made, everything runs without them: ${err.message}`);
    told = err.message;
  }
  return ready ? db : null;
}
table();

const made = new Map();
/** A prepared question to these tables, or null as long as they aren't there. */
export function ask(sql) {
  if (!table()) return null;
  if (!made.has(sql)) made.set(sql, db.prepare(sql));
  return made.get(sql);
}
