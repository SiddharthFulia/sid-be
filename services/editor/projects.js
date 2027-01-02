// Projects: saving with a revision number, the drawings of text and shapes, copies.

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { db } from './schema.js';
import { LIMITS } from './config.js';
import { EditorError, invalid, notFound } from './errors.js';
import { DOC, ID, checkDoc, emptyDoc, compile } from './spec.js';
import { checkPng } from './sniff.js';
import { projectDir, renderDir, makeDir, newId, isId, remove } from './storage.js';
import { assertRoom, takeProject, takeOverlay } from './limits.js';
import { cancelJobs } from './jobs.js';
import { mediaShape, dropMedia, shorten, text } from './media.js';
import { fileLink, inTurns } from './links.js';
import { listRenders } from './renders.js';

const getStmt = db.prepare('SELECT * FROM editor_projects WHERE projectId = ? AND workspaceId = ?');
/** The row, or the same 404 for a missing project and for somebody else's. */
export function projectFor(workspaceId, projectId) {
  const row = isId(projectId) ? getStmt.get(projectId, workspaceId) : null;
  if (!row) throw notFound('That project');
  return row;
}

const titleOf = (v) => text(v, LIMITS.titleChars);

/** Every media id a project mentions: on the timeline and in its bin. */
export function mediaIdsOf(doc) {
  const ids = new Set(doc.bin || []);
  for (const t of doc.tracks || []) for (const c of t.clips || []) if (c.type === 'media') ids.add(c.mediaId);
  return [...ids].filter(isId);
}
export function overlayKeysOf(doc) {
  const keys = new Set();
  for (const t of doc.tracks || []) for (const c of t.clips || []) if (c.type === 'overlay' && c.overlay) { keys.add(c.overlay.key); for (const f of c.overlay.frames || []) keys.add(f.key); }
  return keys;
}

function readDoc(doc) {
  const text = JSON.stringify(doc ?? null);
  if (Buffer.byteLength(text) > DOC.bytes) throw new EditorError(413, 'TOO_LARGE', 'This project is too large to save. The limit is 1 MB of project data.');
  const wrong = checkDoc(doc);
  if (wrong.length) throw invalid(`The project can't be saved: ${wrong[0].path} ${wrong[0].message}.`, { problems: wrong });
  const tl = compile(doc);
  let posterMediaId = null; let first = Infinity;
  for (const t of doc.tracks || []) if (t.kind === 'visual') for (const c of t.clips || []) if (c.type === 'media' && c.start < first && isId(c.mediaId)) { first = c.start; posterMediaId = c.mediaId; }
  return { text, facts: { durationSec: tl.seconds, width: doc.width, height: doc.height, posterMediaId } };
}

// Only files of the same workspace are linked. An id that is unknown or somebody
// else's stays in the document, but means nothing.
function linkMedia(projectId, workspaceId, doc) {
  db.prepare('DELETE FROM editor_project_media WHERE projectId = ?').run(projectId);
  const add = db.prepare('INSERT OR IGNORE INTO editor_project_media (projectId, mediaId) SELECT ?, mediaId FROM editor_media WHERE mediaId = ? AND workspaceId = ?');
  for (const id of mediaIdsOf(doc)) add.run(projectId, id, workspaceId);
}

// ── Reading ────────────────────────────────────────────────────

export function listProjects(workspaceId) {
  const rows = db.prepare(`
    SELECT p.projectId, p.title, p.createdAt, p.updatedAt, p.durationSec, p.width, p.height, m.mediaId AS poster, m.kind,
      (SELECT COALESCE(SUM(f.bytes + f.storedBytes), 0) FROM editor_project_media u JOIN editor_media f ON f.mediaId = u.mediaId WHERE u.projectId = p.projectId)
      + (SELECT COALESCE(SUM(bytes), 0) FROM editor_overlays o WHERE o.projectId = p.projectId)
      + (SELECT COALESCE(SUM(bytes), 0) FROM editor_renders r WHERE r.projectId = p.projectId) AS bytes
    FROM editor_projects p LEFT JOIN editor_media m ON m.mediaId = p.posterMediaId AND m.workspaceId = p.workspaceId AND m.status = 'ready'
    WHERE p.workspaceId = ? ORDER BY p.updatedAt DESC`).all(workspaceId);
  return rows.map(({ projectId, poster, kind, ...r }) => ({ id: projectId, ...r, posterUrl: poster && kind !== 'audio' ? fileLink('m', poster, 'poster') : null }));
}

const mediaOf = (projectId) => db.prepare('SELECT m.* FROM editor_project_media u JOIN editor_media m ON m.mediaId = u.mediaId WHERE u.projectId = ? ORDER BY m.createdAt').all(projectId);
const overlayShape = (projectId, o) => ({ key: o.key, width: o.width, height: o.height, bytes: o.bytes, url: fileLink('o', projectId, o.key) });

export async function projectShape(p) {
  // Read in one go, so that all of it is of the same moment.
  const files = mediaOf(p.projectId), drawn = db.prepare('SELECT * FROM editor_overlays WHERE projectId = ?').all(p.projectId), renders = listRenders(p.projectId);
  return {
    id: p.projectId, title: p.title, rev: p.rev, doc: JSON.parse(p.doc), createdAt: p.createdAt, updatedAt: p.updatedAt,
    media: await inTurns(files, mediaShape), overlays: await inTurns(drawn, (o) => overlayShape(p.projectId, o)), renders,
  };
}
export function openProject(workspaceId, projectId) {
  const p = projectFor(workspaceId, projectId);
  db.prepare('UPDATE editor_projects SET touchedAt = ? WHERE projectId = ?').run(Date.now(), p.projectId);
  return projectShape(p);
}

// ── Writing ────────────────────────────────────────────────────

const insertTx = db.transaction((who, title, doc, { text, facts }) => {
  if (db.prepare('SELECT COUNT(*) AS n FROM editor_projects WHERE workspaceId = ?').get(who.workspaceId).n >= LIMITS.maxProjects) throw new EditorError(409, 'TOO_MANY_PROJECTS', `You can keep ${LIMITS.maxProjects} projects. Delete one first.`);
  takeProject(who);
  const projectId = newId();
  db.prepare(`INSERT INTO editor_projects (projectId, workspaceId, title, rev, doc, durationSec, width, height, posterMediaId, createdAt, updatedAt, touchedAt)
    VALUES (@projectId, @workspaceId, @title, 1, @text, @durationSec, @width, @height, @posterMediaId, @now, @now, @now)`).run({ projectId, workspaceId: who.workspaceId, title, text, ...facts, now: Date.now() });
  linkMedia(projectId, who.workspaceId, doc);
  return projectId;
});

export function createProject(who, body) {
  const doc = body?.doc ?? emptyDoc();
  const id = insertTx.immediate(who, titleOf(body?.title) || 'Untitled project', doc, readDoc(doc));
  return projectShape(projectFor(who.workspaceId, id));
}

/** Saves when `rev` is the newest one. Leaving out doc only renames. */
export function saveProject(workspaceId, projectId, body) {
  const p = projectFor(workspaceId, projectId);
  if (!Number.isSafeInteger(body?.rev)) throw invalid('The revision number is missing.');
  const next = body.doc === undefined ? null : readDoc(body.doc);
  const title = body.title === undefined ? p.title : titleOf(body.title) || p.title;
  const now = Date.now();
  return db.transaction(() => {
    const { changes } = db.prepare(`UPDATE editor_projects SET rev = rev + 1, title = @title, updatedAt = @now, touchedAt = @now
      ${next ? ', doc = @text, durationSec = @durationSec, width = @width, height = @height, posterMediaId = @posterMediaId' : ''}
      WHERE projectId = @projectId AND rev = @rev`).run({ projectId: p.projectId, rev: body.rev, title, now, ...(next && { text: next.text, ...next.facts }) });
    if (!changes) {
      const now = db.prepare('SELECT rev, updatedAt FROM editor_projects WHERE projectId = ?').get(p.projectId);
      if (!now) throw notFound('That project');
      throw new EditorError(409, 'STALE', 'This project was changed in another tab. Load the newest version first.', { data: now });
    }
    if (next) linkMedia(p.projectId, workspaceId, body.doc);
    return { rev: body.rev + 1, title, updatedAt: now };
  }).immediate();
}

export async function duplicateProject(who, projectId) {
  const p = projectFor(who.workspaceId, projectId);
  const doc = JSON.parse(p.doc);
  const overlays = db.prepare('SELECT * FROM editor_overlays WHERE projectId = ?').all(p.projectId);
  assertRoom(who.workspaceId, overlays.reduce((n, o) => n + o.bytes, 0));
  const id = insertTx.immediate(who, `${shorten(p.title, LIMITS.titleChars - 7)} (copy)`, doc, readDoc(doc));
  for (const o of overlays) {
    try { await fs.promises.copyFile(path.join(projectDir(p.projectId), o.file), path.join(makeDir(projectDir(id)), o.file)); } catch { continue; }
    db.prepare('INSERT OR REPLACE INTO editor_overlays (projectId, key, file, sha256, bytes, width, height, createdAt) VALUES (@projectId, @key, @file, @sha256, @bytes, @width, @height, @createdAt)').run({ ...o, projectId: id, createdAt: Date.now() });
  }
  return projectShape(projectFor(who.workspaceId, id));
}

/** Removes the project, its exports and drawings, and the files no other project uses. */
export async function dropProject(p) {
  const media = mediaOf(p.projectId);
  const renders = db.prepare('SELECT renderId FROM editor_renders WHERE projectId = ?').pluck().all(p.projectId);
  db.transaction(() => {
    for (const id of renders) cancelJobs(id);
    db.prepare('DELETE FROM editor_projects WHERE projectId = ?').run(p.projectId);
  }).immediate();
  for (const id of renders) await remove(renderDir(id));
  await remove(projectDir(p.projectId));
  let files = 0;
  for (const m of media) if (!db.prepare('SELECT 1 FROM editor_project_media WHERE mediaId = ?').get(m.mediaId)) { await dropMedia(m); files += 1; }
  return { files, renders: renders.length };
}
export const deleteProject = (workspaceId, projectId) => dropProject(projectFor(workspaceId, projectId));

// ── Drawings ───────────────────────────────────────────────────

export const overlayFile = (projectId, o) => path.join(projectDir(projectId), o.file);
export const overlayFor = (projectId, key) => (isId(projectId) && ID.test(key) ? db.prepare('SELECT * FROM editor_overlays WHERE projectId = ? AND key = ?').get(projectId, key) : null);

/** Saves a PNG the page drew. The same picture under the same key changes nothing. */
export async function putOverlay(who, projectId, key, body) {
  const p = projectFor(who.workspaceId, projectId);
  if (typeof key !== 'string' || !ID.test(key)) throw invalid('The name of the drawing may hold letters, digits, - and _ only.');
  if (!Buffer.isBuffer(body) || !body.length) throw new EditorError(415, 'NOT_PNG', 'Drawings must be sent as image/png.');
  const picture = checkPng(body, LIMITS.overlaySide);
  if (!picture) throw new EditorError(415, 'NOT_PNG', `That is not a PNG of up to ${LIMITS.overlaySide} x ${LIMITS.overlaySide} pixels.`);
  const sha256 = crypto.createHash('sha256').update(body).digest('hex');
  const old = overlayFor(p.projectId, key);
  if (old?.sha256 === sha256) return overlayShape(p.projectId, old);

  if (!old && db.prepare('SELECT COUNT(*) AS n FROM editor_overlays WHERE projectId = ?').get(p.projectId).n >= LIMITS.overlaysPerProject) {
    await dropUnusedOverlays(p, 0);
    if (db.prepare('SELECT COUNT(*) AS n FROM editor_overlays WHERE projectId = ?').get(p.projectId).n >= LIMITS.overlaysPerProject) throw new EditorError(409, 'TOO_MANY_DRAWINGS', `A project can hold ${LIMITS.overlaysPerProject} texts and shapes.`);
  }
  assertRoom(who.workspaceId, body.length);
  takeOverlay(who, body.length);
  const row = { projectId: p.projectId, key, file: `${newId()}.png`, sha256, bytes: body.length, ...picture, createdAt: Date.now() };
  await fs.promises.writeFile(path.join(makeDir(projectDir(p.projectId)), row.file), body, { mode: 0o600 });
  db.transaction(() => {
    if (!db.prepare('SELECT 1 FROM editor_projects WHERE projectId = ?').get(p.projectId)) throw notFound('That project');
    db.prepare('INSERT OR REPLACE INTO editor_overlays (projectId, key, file, sha256, bytes, width, height, createdAt) VALUES (@projectId, @key, @file, @sha256, @bytes, @width, @height, @createdAt)').run(row);
  }).immediate();
  // An export that is running has its own link to the old file.
  if (old) await remove(overlayFile(p.projectId, old));
  return overlayShape(p.projectId, row);
}

/** Drawings the saved project no longer mentions, older than `ms`. */
export async function dropUnusedOverlays(p, ms) {
  const used = overlayKeysOf(JSON.parse(p.doc));
  const old = db.prepare('SELECT * FROM editor_overlays WHERE projectId = ? AND createdAt < ?').all(p.projectId, Date.now() - ms).filter((o) => !used.has(o.key));
  for (const o of old) {
    db.prepare('DELETE FROM editor_overlays WHERE projectId = ? AND key = ? AND file = ?').run(p.projectId, o.key, o.file);
    await remove(overlayFile(p.projectId, o));
  }
  return old.length;
}

