// Video editor. The older /api/edit routes are a different feature.
//
// Everything here belongs to the caller's workspace: the header X-Workspace-Key,
// 32-64 characters of [A-Za-z0-9_-] made in the browser. Only its hash is stored.
// /files opens with a signed link instead, good for 12 to 24 hours; the urls in
// Media, overlays and Render are such links, relative to this server, and
// &download=1 makes them a download with a name.
//
//   Media    { id, name, kind: video|audio|image, status: uploading|processing|ready|failed, progress 0..1, bytes, chunkBytes,
//              durationSec, width, height, fps, hasAudio, alpha, rotation, cleanStatus: none|queued|ready|failed, error, createdAt,
//              strip: { cols, rows, count, everySec, w, h }, urls: { source, proxy, poster, strip, peaks, clean } }
//   Project  { id, title, rev, doc, createdAt, updatedAt, media: [Media], overlays: [{ key, width, height, bytes, url }], renders: [Render] }
//   Render   { id, projectId, title, status: queued|running|done|failed|stopped, position, progress 0..1, format, height, quality,
//              range: { from, to }, url, bytes, outWidth, outHeight, durationSec, error, createdAt, startedAt, finishedAt, expiresAt }
//
//   GET  /limits -> every limit, usedBytes, rendersLeft, workerOnline, and roomBytes: what this workspace can still add (0 when the server is full).
//   POST /media { name, bytes, fingerprint? } -> { media, received: [index], resumed }. The same fingerprint finds the unfinished
//        or finished upload again. Then PUT every chunk (raw, media.chunkBytes each, any order, several at once; X-Chunk-Sha256
//        optional), POST complete, and poll GET /media/:id until it is ready or failed.
//   PUT  /projects/:id { rev, title?, doc? } -> { rev, title, updatedAt }. Without doc it only renames.
//   PUT  /projects/:id/overlays/:key  raw image/png, at most 4 MB and 4096 px a side.
//   POST /projects/:id/renders { format: mp4|webm|gif|mp3, height: 480|720|1080 (shorter side), quality: small|good|best, range? }
//   GET  /renders -> [Render + { projectTitle, posterUrl }]
//
// The document and what every field in it means: services/editor/spec.js.
// Answers are { status, message, data }, errors { status: false, message, code, data?, retryAfterMs? }:
//   400 WORKSPACE_KEY, VALIDATION (data.problems), CHUNK_SIZE   403 LINK   404 NOT_FOUND (also for what belongs to somebody else)
//   409 STALE (data.rev), IN_USE (data.projects), MISSING_CHUNKS (data.missing), TOO_MANY_PROJECTS, TOO_MANY_DRAWINGS, NOT_READY,
//       MEDIA_MISSING, MEDIA_NOT_READY, OVERLAY_MISSING (data.key), EMPTY, NO_SOUND
//   413 TOO_LARGE, TOO_LONG, WORKSPACE_FULL   415 UNSUPPORTED, NOT_PNG   422 CHUNK_HASH
//   429 RATE_MINUTE, RATE_DAY, RENDERS_USED, TOO_MANY_UPLOADS, TOO_MANY_RENDERS   503 BUSY   507 DISK_FULL

import { Router } from 'express';
import { requireWorkspace } from '../../services/editor/workspace.js';
import { orderKey } from '../../services/queues/keys.js';
import * as c from '../../controllers/editor/index.js';

const editor = Router();
editor.get('/files/:kind/:id/:which', c.getFile);

editor.use(requireWorkspace, c.countCall);
editor.get('/limits', c.getLimits);

editor.get('/media', c.listMedia);
editor.post('/media', c.postMedia);
editor.get('/media/:id', c.getMedia);
editor.put('/media/:id/chunks/:index', c.putChunk);
editor.post('/media/:id/complete', c.postComplete);
editor.post('/media/:id/clean', orderKey, c.postClean);
editor.delete('/media/:id', c.deleteMedia);

editor.get('/projects', c.listProjects);
editor.post('/projects', c.postProject);
editor.get('/projects/:id', c.getProject);
editor.put('/projects/:id', c.putProject);
editor.delete('/projects/:id', c.deleteProject);
editor.post('/projects/:id/duplicate', c.postDuplicate);
editor.put('/projects/:id/overlays/:key', c.ownProject, c.readPicture, c.putOverlay);

editor.post('/projects/:id/renders', orderKey, c.postRender);
editor.get('/renders', c.listRenders);
editor.get('/renders/:id', c.getRender);
editor.post('/renders/:id/stop', c.postStop);
editor.delete('/renders/:id', c.deleteRender);

editor.use(c.editorErrors);

const router = Router();
router.use('/editor', editor);
export default router;
