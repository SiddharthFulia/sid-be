// Cleaning up, once an hour from crons/editorSweeper.js, and picking up what a
// crash left behind, also whenever the worker starts.

import fs from 'fs';
import path from 'path';
import { db } from './schema.js';
import { LIMITS, DATA_DIR } from './config.js';
import { enqueue } from './jobs.js';
import { dropMedia, uploadPath, sourcePath } from './media.js';
import { dropProject, dropUnusedOverlays } from './projects.js';
import { dropRender } from './renders.js';
import { isId, remove, sizeOf } from './storage.js';

const HOUR = 3_600_000; const DAY = 24 * HOUR;

/** Rows that wait for work nobody has written down. Only a crash at a bad moment makes them. */
export function repair(now = Date.now(), olderThan = 60_000) {
  let found = 0;
  const lost = (table, id, where, kind) => db.prepare(`SELECT * FROM ${table} t WHERE ${where} AND NOT EXISTS (SELECT 1 FROM editor_jobs j WHERE j.refId = t.${id} AND j.kind = '${kind}')`);
  for (const m of lost('editor_media', 'mediaId', "status = 'processing' AND updatedAt < ?", 'process').all(now - olderThan)) {
    if (!sizeOf(sourcePath(m)) && sizeOf(uploadPath(m.mediaId)) === m.bytes) fs.renameSync(uploadPath(m.mediaId), sourcePath(m));
    enqueue('process', m.mediaId); found += 1;
  }
  for (const m of lost('editor_media', 'mediaId', "cleanStatus = 'queued' AND updatedAt < ?", 'clean').all(now - olderThan)) { enqueue('clean', m.mediaId); found += 1; }
  for (const r of lost('editor_renders', 'renderId', "status IN ('queued', 'running') AND createdAt < ?", 'render').all(now - olderThan)) { enqueue('render', r.renderId); found += 1; }
  return found;
}

/** Folders without a row: a delete that could not finish, or a crash in between. */
async function orphans(now) {
  let n = 0;
  for (const [kind, table, id] of [['media', 'editor_media', 'mediaId'], ['projects', 'editor_projects', 'projectId'], ['renders', 'editor_renders', 'renderId']]) {
    const has = db.prepare(`SELECT 1 FROM ${table} WHERE ${id} = ?`);
    let names = []; try { names = fs.readdirSync(path.join(DATA_DIR, kind)); } catch { /* none yet */ }
    for (const name of names) {
      const dir = path.join(DATA_DIR, kind, name);
      if (!isId(name) || has.get(name)) continue;
      try { if (now - fs.statSync(dir).mtimeMs < HOUR) continue; } catch { continue; }
      await remove(dir); n += 1;
    }
  }
  return n;
}

/** Everything that has outlived its time. Returns what was removed. */
export async function sweep(now = Date.now()) {
  const done = { uploads: 0, media: 0, renders: 0, projects: 0, overlays: 0, folders: 0, repaired: 0 };
  // An unfinished upload counts from its last chunk.
  for (const m of db.prepare("SELECT * FROM editor_media WHERE status = 'uploading' AND updatedAt < ?").all(now - LIMITS.uploadHours * HOUR)) { await dropMedia(m); done.uploads += 1; }
  for (const m of db.prepare("SELECT * FROM editor_media WHERE status = 'failed' AND updatedAt < ?").all(now - DAY)) { await dropMedia(m); done.media += 1; }
  for (const r of db.prepare("SELECT * FROM editor_renders WHERE status IN ('done', 'failed', 'stopped') AND finishedAt < ?").all(now - LIMITS.renderKeepDays * DAY)) { await dropRender(r); done.renders += 1; }
  // A project counts from the last time it was opened or saved and takes its own files along.
  for (const p of db.prepare("SELECT * FROM editor_projects p WHERE touchedAt < ? AND NOT EXISTS (SELECT 1 FROM editor_renders r WHERE r.projectId = p.projectId AND r.status IN ('queued', 'running'))").all(now - LIMITS.keepDays * DAY)) { done.media += (await dropProject(p)).files; done.projects += 1; }
  for (const m of db.prepare("SELECT * FROM editor_media m WHERE status = 'ready' AND updatedAt < ? AND NOT EXISTS (SELECT 1 FROM editor_project_media u WHERE u.mediaId = m.mediaId)").all(now - LIMITS.keepDays * DAY)) { await dropMedia(m); done.media += 1; }
  for (const p of db.prepare('SELECT DISTINCT p.* FROM editor_projects p JOIN editor_overlays o ON o.projectId = p.projectId WHERE o.createdAt < ?').all(now - DAY)) done.overlays += await dropUnusedOverlays(p, DAY);
  done.folders = await orphans(now);
  done.repaired = repair(now, 10 * 60_000);
  return done;
}
