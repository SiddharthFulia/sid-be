// HTTP side of the video editor. The contract is at the top of routes/editor/index.js.
// Nothing here runs ffmpeg: slow work goes to workers/videoEditor.js.

import express from 'express';
import { success } from '../../helpers/res_helper.js';
import { LIMITS } from '../../services/editor/config.js';
import { DOC } from '../../services/editor/spec.js';
import { EditorError, notFound } from '../../services/editor/errors.js';
import { takeCall, takeChunk, rendersLeft, usedBytes } from '../../services/editor/limits.js';
import { workerOnline } from '../../services/editor/jobs.js';
import * as media from '../../services/editor/media.js';

const ok = (res, data, status = 200) => success(res, data, 'ok', status);
const who = (req) => ({ workspaceId: req.workspaceId, ipHash: req.ipHash });

export const countCall = (req, _res, next) => { (/\/chunks\//.test(req.path) ? takeChunk : takeCall)(req.ipHash); next(); };

// Mounted in app.js before the site's own body parser, which takes up to 50 MB.
// A little above the project limit, so a project that is just too large still gets
// its own message.
export const readBody = [
  express.json({ limit: DOC.bytes * 2 }),
  (err, _req, res, next) => (err.type === 'entity.too.large' ? res.status(413).json({ status: false, message: 'This project is too large to save. The limit is 1 MB of project data.', code: 'TOO_LARGE' }) : err.type === 'entity.parse.failed' ? res.status(400).json({ status: false, message: 'That request could not be read.', code: 'VALIDATION' }) : next(err)),
];

// ── Limits ─────────────────────────────────────────────────────

export function getLimits(req, res) {
  const L = LIMITS;
  ok(res, {
    chunkBytes: L.chunkBytes, maxFileBytes: L.maxFileBytes, maxWorkspaceBytes: L.maxWorkspaceBytes, usedBytes: usedBytes(req.workspaceId),
    maxProjects: L.maxProjects, maxOutputSec: L.maxOutputSec, keepDays: L.keepDays, rendersPerDay: L.rendersPerDay, rendersLeft: rendersLeft(who(req)),
    renderKeepDays: L.renderKeepDays, uploadHours: L.uploadHours, maxMediaSec: L.maxMediaSec, maxOverlayBytes: L.overlayBytes, maxOverlaySide: L.overlaySide,
    maxFiles: L.filesPerWorkspace, rendersAtOnce: L.rendersAtOnce, maxDocBytes: DOC.bytes, workerOnline: workerOnline(),
  });
}

// ── Media ──────────────────────────────────────────────────────

export const postMedia = (req, res) => { const r = media.startUpload(who(req), req.body); ok(res, r, r.resumed ? 200 : 201); };
export const putChunk = async (req, res) => ok(res, await media.putChunk(req.workspaceId, req.params.id, req.params.index, req));
export const postComplete = async (req, res) => ok(res, await media.completeUpload(req.workspaceId, req.params.id));
export const listMedia = (req, res) => ok(res, media.listMedia(req.workspaceId));
export const getMedia = (req, res) => { const m = media.mediaFor(req.workspaceId, req.params.id); ok(res, { ...media.mediaShape(m), ...(m.status === 'uploading' ? { received: media.receivedOf(m) } : {}) }); };
export const deleteMedia = async (req, res) => { await media.deleteMedia(req.workspaceId, req.params.id, req.query.force === '1'); ok(res, { deleted: true }); };

// ── Errors ─────────────────────────────────────────────────────

export function editorErrors(err, _req, res, next) {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.too.large') err = new EditorError(413, 'TOO_LARGE', `That picture is too large. The limit is ${LIMITS.overlayBytes / 1024 / 1024} MB.`);
  if (err instanceof URIError) err = notFound('That');
  if (!(err instanceof EditorError)) return next(err);
  if (err.retryAfterMs) res.set('Retry-After', String(Math.ceil(err.retryAfterMs / 1000)));
  res.status(err.status).json({ status: false, message: err.message, code: err.code, ...(err.retryAfterMs ? { retryAfterMs: Math.round(err.retryAfterMs) } : {}), ...(err.data ? { data: err.data } : {}) });
}
