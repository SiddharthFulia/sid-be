// SQLite-backed cache of completed video metadata. The Cloudinary file is
// still the canonical asset (mp4 lives there), but every successful upload
// writes its URL + metadata here too, for single lookups, bulk delete, the
// vault flag and the SQL counts. The Library list itself still comes from
// Cloudinary (listVideos in cloudinaryStore.js).

import { db } from './db.js';

const insertStmt = db.prepare(`INSERT OR REPLACE INTO videos (
  videoId, publicId, videoUrl, prompt, provider, model, duration, aspectRatio,
  resolution, style, audio, caption, bytes, createdAt, cloudinaryContext, vault
) VALUES (
  @videoId, @publicId, @videoUrl, @prompt, @provider, @model, @duration, @aspectRatio,
  @resolution, @style, @audio, @caption, @bytes, @createdAt, @cloudinaryContext, @vault
)`);

const getStmt = db.prepare('SELECT * FROM videos WHERE videoId = ?');
const deleteStmt = db.prepare('DELETE FROM videos WHERE videoId = ?');

export function recordVideo(meta) {
  insertStmt.run({
    videoId: meta.videoId,
    publicId: meta.publicId || meta.videoId,
    videoUrl: meta.videoUrl,
    prompt: meta.prompt ?? null,
    provider: meta.provider ?? null,
    model: meta.model ?? null,
    duration: meta.duration ?? null,
    aspectRatio: meta.aspectRatio ?? null,
    resolution: meta.resolution ?? null,
    style: meta.style ?? null,
    audio: meta.audio == null ? null : (meta.audio ? 1 : 0),
    caption: meta.caption ?? null,
    bytes: meta.bytes ?? null,
    createdAt: meta.createdAt || new Date().toISOString(),
    cloudinaryContext: meta.cloudinaryContext ? JSON.stringify(meta.cloudinaryContext) : null,
    vault: meta.vault ? 1 : 0,
  });
}

function rowToVideo(r) {
  if (!r) return null;
  return {
    videoId: r.videoId,
    publicId: r.publicId,
    videoUrl: r.videoUrl,
    prompt: r.prompt,
    provider: r.provider,
    model: r.model,
    duration: r.duration,
    aspectRatio: r.aspectRatio,
    resolution: r.resolution,
    style: r.style,
    audio: r.audio == null ? null : !!r.audio,
    caption: r.caption,
    bytes: r.bytes,
    createdAt: r.createdAt,
    status: 'completed',
  };
}

export function getLocalVideo(videoId) {
  return rowToVideo(getStmt.get(videoId));
}

export function deleteLocalVideo(videoId) {
  return deleteStmt.run(videoId).changes > 0;
}

// Flip the vault flag on a batch of completed videos. Returns rows updated.
export function setVideosVault(ids, vault) {
  if (!Array.isArray(ids) || ids.length === 0) return 0;
  const v = vault ? 1 : 0;
  const placeholders = ids.map(() => '?').join(',');
  const stmt = db.prepare(`UPDATE videos SET vault = ? WHERE videoId IN (${placeholders})`);
  return stmt.run(v, ...ids).changes;
}

// Bulk-delete completed videos. Cloudinary cleanup is the caller's job.
export function deleteLocalVideos(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return 0;
  const stmt = db.prepare('DELETE FROM videos WHERE videoId = ?');
  const tx = db.transaction((batch) => {
    let n = 0;
    for (const id of batch) n += stmt.run(id).changes;
    return n;
  });
  return tx(ids);
}

export function getLocalVideosByIds(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return [];
  const placeholders = ids.map(() => '?').join(',');
  const stmt = db.prepare(`SELECT * FROM videos WHERE videoId IN (${placeholders})`);
  return stmt.all(...ids).map(rowToVideo);
}
