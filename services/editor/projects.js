// Projects: saving with a revision number, the drawings of text and shapes, copies.

import { db } from './schema.js';
import { LIMITS } from './config.js';
import { EditorError, invalid, notFound } from './errors.js';
import { DOC, checkDoc, emptyDoc, compile } from './spec.js';
import { newId, isId } from './storage.js';
import { takeProject } from './limits.js';
import { mediaShape, text } from './media.js';
import { fileLink } from './links.js';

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

export function projectShape(p) {
  return {
    id: p.projectId, title: p.title, rev: p.rev, doc: JSON.parse(p.doc), createdAt: p.createdAt, updatedAt: p.updatedAt,
    media: mediaOf(p.projectId).map(mediaShape),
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
