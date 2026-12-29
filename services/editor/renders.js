// Exports: asking for one, following it, stopping and deleting it. The work is
// done by the worker (render.js).

import fs from 'fs';
import path from 'path';
import { db } from './schema.js';
import { LIMITS } from './config.js';
import { EditorError, invalid, notFound } from './errors.js';
import { FORMATS, HEIGHTS, QUALITIES, GIF, compile, soundsOf, hasPicture, outputSize } from './spec.js';
import { renderDir, projectDir, makeDir, newId, isId, remove } from './storage.js';
import { assertRoom, takeRender } from './limits.js';
import { enqueue, cancelJobs, positionOf } from './jobs.js';
import { shorten } from './media.js';
import { projectFor, mediaIdsOf, overlayKeysOf } from './projects.js';
import { fileLink } from './links.js';
import { bitrateOf } from './encode.js';

const ACTIVE = "('queued', 'running')";
const getStmt = db.prepare('SELECT * FROM editor_renders WHERE renderId = ? AND workspaceId = ?');
export function renderFor(workspaceId, renderId) {
  const row = isId(renderId) ? getStmt.get(renderId, workspaceId) : null;
  if (!row) throw notFound('That export');
  return row;
}
export const outPath = (r) => path.join(renderDir(r.renderId), `out.${r.format}`);

export function renderShape(r) {
  return {
    id: r.renderId, projectId: r.projectId, title: r.title, status: r.status, position: r.status === 'queued' ? positionOf(r.renderId) : 0, progress: r.progress,
    format: r.format, height: r.height, quality: r.quality, range: { from: r.fromSec, to: r.toSec },
    url: r.status === 'done' ? fileLink('r', r.renderId, 'file') : null, bytes: r.bytes || null,
    outWidth: r.outWidth, outHeight: r.outHeight, durationSec: r.outSec, error: r.error, createdAt: r.createdAt, startedAt: r.startedAt, finishedAt: r.finishedAt,
    expiresAt: r.status === 'done' ? r.finishedAt + LIMITS.renderKeepDays * 86_400_000 : null,
  };
}
/** All exports of a workspace, newest first, for the library. */
export const allRenders = (workspaceId) => db.prepare(`SELECT r.*, p.title AS projectTitle, m.mediaId AS poster FROM editor_renders r JOIN editor_projects p ON p.projectId = r.projectId
  LEFT JOIN editor_media m ON m.mediaId = p.posterMediaId AND m.workspaceId = p.workspaceId AND m.status = 'ready' AND m.kind != 'audio'
  WHERE r.workspaceId = ? ORDER BY r.createdAt DESC LIMIT 200`).all(workspaceId).map((r) => ({ ...renderShape(r), projectTitle: r.projectTitle, posterUrl: r.poster ? fileLink('m', r.poster, 'poster') : null }));
export const listRenders = (projectId) => db.prepare('SELECT * FROM editor_renders WHERE projectId = ? ORDER BY createdAt DESC LIMIT 50').all(projectId).map(renderShape);

export function mediaFacts(workspaceId, ids) {
  const facts = {};
  const get = db.prepare('SELECT * FROM editor_media WHERE mediaId = ? AND workspaceId = ?');
  for (const id of ids) { const m = get.get(id, workspaceId); if (m) facts[id] = { ...m, hasAudio: !!m.hasAudio, alpha: !!m.alpha, info: JSON.parse(m.info || '{}') }; }
  return facts;
}

export function createRender(who, projectId, body = {}) {
  const p = projectFor(who.workspaceId, projectId);
  const pick = (key, list, fallback) => { const v = body[key] === undefined ? fallback : body[key]; if (!list.includes(v)) throw invalid(`${key} must be one of ${list.join(', ')}.`); return v; };
  const format = pick('format', FORMATS, 'mp4');
  let height = pick('height', HEIGHTS, 720);
  const quality = pick('quality', QUALITIES, 'good');
  if (format === 'gif') height = Math.min(height, GIF.height);

  const doc = JSON.parse(p.doc);
  const media = mediaFacts(who.workspaceId, mediaIdsOf(doc));
  const tl = compile(doc, media);
  if (!tl.frames) throw new EditorError(409, 'EMPTY', 'There is nothing on the timeline yet.');
  const range = body.range ?? { from: 0, to: tl.seconds };
  if (!Number.isFinite(range?.from) || !Number.isFinite(range?.to) || range.from < 0 || range.to <= range.from) throw invalid('The range must have a start and a later end.');
  const from = Math.min(Math.round(range.from * tl.fps), tl.frames - 1) / tl.fps;
  const to = Math.min(Math.max(Math.round(range.to * tl.fps), Math.round(from * tl.fps) + 1), tl.frames) / tl.fps;
  if (to - from > LIMITS.maxOutputSec + 1e-6) throw new EditorError(413, 'TOO_LONG', `Exports can be ${Math.round(LIMITS.maxOutputSec / 60)} minutes long. Pick a shorter part.`);
  if (format === 'gif' && to - from > GIF.seconds + 1e-6) throw new EditorError(413, 'TOO_LONG', `A GIF can be ${GIF.seconds} seconds long. Pick a shorter part.`);

  // Everything the chosen part needs must be here and ready.
  const inRange = (c) => c.s / tl.fps < to && c.e / tl.fps > from;
  const clips = tl.tracks.flatMap((t) => t.clips.filter((c) => inRange(c) && !(t.kind === 'visual' ? t.hidden && t.muted : t.muted)));
  for (const c of clips) if (c.clip.mediaId) {
    if (!c.media || c.media.status === 'failed') throw new EditorError(409, 'MEDIA_MISSING', 'A file used in this project is missing. Remove its clips or upload it again.', { data: { mediaId: c.clip.mediaId, clipId: c.clip.id } });
    if (c.media.status !== 'ready') throw new EditorError(409, 'MEDIA_NOT_READY', `"${c.media.name}" is still being prepared. Try again in a moment.`, { data: { mediaId: c.clip.mediaId } });
  }
  const drawings = db.prepare('SELECT key, file FROM editor_overlays WHERE projectId = ?').all(p.projectId);
  const byKey = new Map(drawings.map((o) => [o.key, o.file]));
  const needed = [...overlayKeysOf(doc)];
  const usedKeys = new Set(clips.filter((c) => c.clip.overlay && !tl.tracks[c.track].hidden).flatMap((c) => [c.clip.overlay.key, ...c.clip.overlay.frames.map((f) => f.key)]));
  for (const key of usedKeys) if (!byKey.has(key)) throw new EditorError(409, 'OVERLAY_MISSING', 'A text or shape has not been uploaded yet. Save the project and try again.', { data: { key } });
  if (format === 'mp3' && !soundsOf(tl).some((s) => s.from < to && s.to > from)) throw new EditorError(409, 'NO_SOUND', 'There is no sound to export.');
  if (format !== 'mp3' && !clips.some((c) => hasPicture(c)) && !soundsOf(tl).length) throw new EditorError(409, 'EMPTY', 'There is nothing to show or hear in this part.');

  const out = outputSize(doc, height);
  assertRoom(who.workspaceId, Math.round((bitrateOf(format, quality, out, tl.fps) / 8) * (to - from) * 0.5));

  const renderId = newId();
  db.transaction(() => {
    const active = (column, value) => db.prepare(`SELECT COUNT(*) AS n FROM editor_renders WHERE ${column} = ? AND status IN ${ACTIVE}`).get(value).n;
    if (active('workspaceId', who.workspaceId) >= LIMITS.rendersAtOnce || active('ipHash', who.ipHash) >= LIMITS.ipRendersAtOnce) throw new EditorError(429, 'TOO_MANY_RENDERS', 'Your other exports are still waiting. Let one finish or stop it first.');
    if (db.prepare(`SELECT COUNT(*) AS n FROM editor_renders WHERE status IN ${ACTIVE}`).get().n >= LIMITS.renderQueue) throw new EditorError(503, 'BUSY', 'A lot of exports are waiting right now. Please try again later.');
    takeRender(who);
    const files = Object.fromEntries(needed.filter((key) => byKey.has(key)).map((key) => [key, byKey.get(key)]));
    db.prepare(`INSERT INTO editor_renders (renderId, workspaceId, ipHash, projectId, status, title, doc, drawings, format, height, quality, fromSec, toSec, createdAt)
      VALUES (@renderId, @workspaceId, @ipHash, @projectId, 'queued', @title, @doc, @files, @format, @height, @quality, @from, @to, @now)`).run({ ...who, renderId, projectId: p.projectId, title: p.title, doc: p.doc, files: JSON.stringify(files), format, height, quality, from, to, now: Date.now() });
    // The project may change while the export waits, so it gets its own links to the drawings.
    const work = makeDir(path.join(renderDir(renderId), 'work'));
    for (const file of new Set(Object.values(files))) {
      const source = path.join(projectDir(p.projectId), file);
      const target = path.join(work, file);
      try { fs.linkSync(source, target); } catch { fs.copyFileSync(source, target); }
    }
  }).immediate();
  enqueue('render', renderId);
  return renderShape(renderFor(who.workspaceId, renderId));
}

export async function stopRender(workspaceId, renderId) {
  const r = renderFor(workspaceId, renderId);
  const now = Date.now();
  const waiting = db.transaction(() => {
    if (!['queued', 'running'].includes(r.status)) return false;
    db.prepare(`UPDATE editor_renders SET stopRequested = 1 WHERE renderId = ? AND status IN ${ACTIVE}`).run(r.renderId);
    const { changes } = db.prepare("UPDATE editor_renders SET status = 'stopped', doc = NULL, drawings = NULL, ipHash = NULL, finishedAt = ? WHERE renderId = ? AND status = 'queued'").run(now, r.renderId);
    if (changes) cancelJobs(r.renderId);
    return changes > 0;
  }).immediate();
  if (waiting) await remove(renderDir(r.renderId));
  return renderShape(renderFor(workspaceId, renderId));
}

export async function dropRender(r) {
  db.transaction(() => { cancelJobs(r.renderId); db.prepare('DELETE FROM editor_renders WHERE renderId = ?').run(r.renderId); }).immediate();
  await remove(renderDir(r.renderId));
}
export const deleteRender = (workspaceId, renderId) => dropRender(renderFor(workspaceId, renderId));

/** A name for the download that every browser and file system accepts. */
export function downloadName(r) {
  const base = shorten(r.title.normalize('NFKC').replace(/[^\p{L}\p{N} ._()-]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, ''), 80) || 'video';
  return `${base}.${r.format}`;
}
export function dispositionOf(name) {
  const plain = name.normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/["\\%;]/g, '').trim();
  const ascii = /^[^.].*\.[a-z0-9]+$/i.test(plain) ? plain : `video${/\.[a-z0-9]{1,5}$/i.exec(name)?.[0] || ''}`;
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
}
