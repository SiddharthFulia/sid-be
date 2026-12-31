// Sentinel SQLite store — sessions / faces / recordings (contract §7).
// Shares the main data/sid.db connection; tables are declared here (same
// self-owned pattern as services/chess/puzzleStore.js) so the whole
// Sentinel lane stays inside services/sentinel/**.

import { randomUUID } from 'crypto';
import { db } from '../aiVideo/db.js';
import { forgetMaker, knowsMakers, makerOf, setMaker } from '../auth/madeBy.js';

const LANE = 'sentinel';   // in made_by

db.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    id          TEXT PRIMARY KEY,
    mode        TEXT NOT NULL,                 -- 'upload' | 'live'
    preset      TEXT NOT NULL DEFAULT 'auto',  -- auto | fast | balanced | best
    budget_ms   INTEGER,
    detect      TEXT,                          -- JSON {people,faces,fire,density}
    vault       INTEGER NOT NULL DEFAULT 0,
    status      TEXT NOT NULL DEFAULT 'created',
                -- created|uploading|queued|processing|live|done|error|deleted
    error       TEXT,
    created_at  TEXT NOT NULL,
    started_at  TEXT,
    ended_at    TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_sentinel_sessions_created
    ON sessions(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_sentinel_sessions_status_created
    ON sessions(status, created_at DESC);

  CREATE TABLE IF NOT EXISTS faces (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    photo_urls  TEXT NOT NULL,                 -- JSON array of absolute URLs
    created_at  TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sentinel_faces_created
    ON faces(created_at DESC);

  CREATE TABLE IF NOT EXISTS recordings (
    id                  TEXT PRIMARY KEY,
    session_id          TEXT NOT NULL,
    raw_url             TEXT,
    annotated_url       TEXT,
    events_url          TEXT,
    raw_public_id       TEXT,
    annotated_public_id TEXT,
    events_public_id    TEXT,
    duration_s          REAL,
    frames              INTEGER,
    peak_people         INTEGER,
    alert_count         INTEGER,
    created_at          TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sentinel_recordings_created
    ON recordings(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_sentinel_recordings_session
    ON recordings(session_id);
`);

// ─── Sessions ────────────────────────────────────────────────────

const insertSession = db.prepare(`INSERT INTO sessions (
  id, mode, preset, budget_ms, detect, vault, status, error,
  created_at, started_at, ended_at
) VALUES (
  @id, @mode, @preset, @budget_ms, @detect, @vault, @status, @error,
  @created_at, @started_at, @ended_at
)`);
const selectSession = db.prepare('SELECT * FROM sessions WHERE id = ?');
const removeSession = db.prepare('DELETE FROM sessions WHERE id = ?');

const SESSION_COLUMNS = new Set([
  'preset', 'budget_ms', 'detect', 'vault', 'status', 'error',
  'started_at', 'ended_at',
]);

/** `maker`: the hash of the browser's key (browserOf in services/auth/madeBy.js), if it sent one. */
export function createSession({ mode, preset = 'auto', budgetMs = 2000, detect, vault = false, maker = null }) {
  const row = {
    id: randomUUID(),
    mode,
    preset,
    budget_ms: budgetMs,
    detect: JSON.stringify(detect),
    vault: vault ? 1 : 0,
    status: 'created',
    error: null,
    created_at: new Date().toISOString(),
    started_at: null,
    ended_at: null,
  };
  db.transaction(() => {
    insertSession.run(row);
    if (maker) setMaker(LANE, row.id, maker);
  })();
  return row;
}

export const madeSession = (id, maker) => !!maker && makerOf(LANE, id) === maker;
export const isNobodys = (id) => !makerOf(LANE, id);

export function getSession(id) {
  return selectSession.get(id) || null;
}

export function updateSession(id, patch) {
  const cols = Object.keys(patch).filter(c => SESSION_COLUMNS.has(c));
  if (!cols.length) return getSession(id);
  const set = cols.map(c => `${c} = @${c}`).join(', ');
  const applied = Object.fromEntries(cols.map(c => [c, patch[c]]));
  db.prepare(`UPDATE sessions SET ${set} WHERE id = @id`).run({ id, ...applied });
  return getSession(id);
}

export function deleteSession(id) {
  forgetMaker(LANE, id);
  return removeSession.run(id).changes > 0;
}

// Hourly sweeper target: sessions abandoned before ever starting. Marked
// 'deleted' (not removed) so a stale FE tab polling the row gets a clear
// terminal state instead of a 404.
export function sweepStuckSessions(maxAgeHours = 24) {
  const cutoff = new Date(Date.now() - maxAgeHours * 3600 * 1000).toISOString();
  return db.prepare(
    `UPDATE sessions SET status = 'deleted', ended_at = ?
      WHERE status IN ('created', 'uploading') AND created_at < ?`
  ).run(new Date().toISOString(), cutoff).changes;
}

// ─── Faces ───────────────────────────────────────────────────────

const insertFace = db.prepare(`INSERT INTO faces (id, name, photo_urls, created_at)
  VALUES (@id, @name, @photo_urls, @created_at)`);
const selectFace = db.prepare('SELECT * FROM faces WHERE id = ?');
const removeFace = db.prepare('DELETE FROM faces WHERE id = ?');

export function createFace({ name, photoUrls }) {
  const row = {
    id: randomUUID(),
    name,
    photo_urls: JSON.stringify(photoUrls),
    created_at: new Date().toISOString(),
  };
  insertFace.run(row);
  return row;
}

export function getFace(id) {
  return selectFace.get(id) || null;
}

export function listFaces() {
  return db.prepare('SELECT * FROM faces ORDER BY created_at DESC').all();
}

export function deleteFace(id) {
  return removeFace.run(id).changes > 0;
}

// ─── Recordings ──────────────────────────────────────────────────

const insertRecordingStmt = db.prepare(`INSERT INTO recordings (
  id, session_id, raw_url, annotated_url, events_url,
  raw_public_id, annotated_public_id, events_public_id,
  duration_s, frames, peak_people, alert_count, created_at
) VALUES (
  @id, @session_id, @raw_url, @annotated_url, @events_url,
  @raw_public_id, @annotated_public_id, @events_public_id,
  @duration_s, @frames, @peak_people, @alert_count, @created_at
)`);
const selectRecording = db.prepare('SELECT * FROM recordings WHERE id = ?');
const removeRecording = db.prepare('DELETE FROM recordings WHERE id = ?');

export function insertRecording({ sessionId, rawUrl, annotatedUrl, eventsUrl, rawPublicId, annotatedPublicId, eventsPublicId, stats = {} }) {
  const row = {
    id: randomUUID(),
    session_id: sessionId,
    raw_url: rawUrl ?? null,
    annotated_url: annotatedUrl ?? null,
    events_url: eventsUrl ?? null,
    raw_public_id: rawPublicId ?? null,
    annotated_public_id: annotatedPublicId ?? null,
    events_public_id: eventsPublicId ?? null,
    duration_s: typeof stats.duration_s === 'number' ? stats.duration_s : null,
    frames: Number.isFinite(stats.frames) ? stats.frames : null,
    peak_people: Number.isFinite(stats.peak_people) ? stats.peak_people : null,
    alert_count: Number.isFinite(stats.alertCount) ? stats.alertCount
      : (Number.isFinite(stats.alert_count) ? stats.alert_count : null),
    created_at: new Date().toISOString(),
  };
  insertRecordingStmt.run(row);
  return row;
}

export function getRecording(id) {
  return selectRecording.get(id) || null;
}

export function listRecordingsBySession(sessionId) {
  return db.prepare('SELECT * FROM recordings WHERE session_id = ?').all(sessionId);
}

// What one browser made. Not among it: what it made while the vault was open.
const MADE_BY = `FROM made_by m
  JOIN sessions s ON s.id = m.id AND s.vault = 0
  JOIN recordings r ON r.session_id = m.id
 WHERE m.lane = '${LANE}' AND m.keyHash = ?`;

/** Without `maker` those of everybody, with it those of one browser. null is a browser without a key: it has none. */
export function listRecordings({ limit = 20, offset = 0, maker } = {}) {
  const lim = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
  const off = Math.max(parseInt(offset, 10) || 0, 0);
  if (maker !== undefined) {
    const page = { items: [], total: 0, limit: lim, offset: off };
    if (!maker || !knowsMakers()) return page;
    page.items = db.prepare(`SELECT r.*, s.mode, s.preset, s.vault, s.status AS session_status ${MADE_BY}
      ORDER BY r.created_at DESC LIMIT ? OFFSET ?`).all(maker, lim, off);
    page.total = db.prepare(`SELECT COUNT(*) AS n ${MADE_BY}`).get(maker).n;
    return page;
  }
  const items = db.prepare(
    `SELECT r.*, s.mode, s.preset, s.vault, s.status AS session_status
       FROM recordings r LEFT JOIN sessions s ON s.id = r.session_id
      ORDER BY r.created_at DESC LIMIT ? OFFSET ?`
  ).all(lim, off);
  const total = db.prepare('SELECT COUNT(*) AS n FROM recordings').get().n;
  return { items, total, limit: lim, offset: off };
}

export function deleteRecording(id) {
  return removeRecording.run(id).changes > 0;
}
