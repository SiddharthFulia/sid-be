// HTTP side of the video editor. The contract is at the top of routes/editor/index.js.
// Nothing here runs ffmpeg: slow work goes to workers/videoEditor.js.

import express from 'express';
import fs from 'fs';
import path from 'path';
import { success } from '../../helpers/res_helper.js';
import { mayReadFile } from '../../services/auth/vault.js';
import { ipHash } from '../../services/swarm/workspace.js';
import { db } from '../../services/editor/schema.js';
import { LIMITS } from '../../services/editor/config.js';
import { DOC, ID } from '../../services/editor/spec.js';
import { EditorError, notFound } from '../../services/editor/errors.js';
import { FORMATS } from '../../services/editor/sniff.js';
import { freeBytes, isId } from '../../services/editor/storage.js';
import { takeCall, takeChunk, takeFile, rendersLeft, roomLeft, usedBytes } from '../../services/editor/limits.js';
import { workerOnline } from '../../services/editor/jobs.js';
import { fileKey } from '../../services/editor/links.js';
import * as media from '../../services/editor/media.js';
import * as projects from '../../services/editor/projects.js';
import * as renders from '../../services/editor/renders.js';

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
export const readPicture = express.raw({ type: 'image/png', limit: LIMITS.overlayBytes });

// ── Limits ─────────────────────────────────────────────────────

export function getLimits(req, res) {
  const L = LIMITS;
  ok(res, {
    chunkBytes: L.chunkBytes, maxFileBytes: L.maxFileBytes, maxWorkspaceBytes: L.maxWorkspaceBytes, usedBytes: usedBytes(req.workspaceId),
    roomBytes: roomLeft(req.workspaceId), serverFreeGB: Math.floor(freeBytes() / 1024 ** 3),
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
export const postClean = (req, res) => ok(res, media.requestClean(who(req), req.params.id), 202);

// ── Projects ───────────────────────────────────────────────────

export const listProjects = (req, res) => ok(res, projects.listProjects(req.workspaceId));
export const postProject = (req, res) => ok(res, projects.createProject(who(req), req.body), 201);
export const getProject = (req, res) => ok(res, projects.openProject(req.workspaceId, req.params.id));
export const putProject = (req, res) => ok(res, projects.saveProject(req.workspaceId, req.params.id, req.body));
export const postDuplicate = async (req, res) => ok(res, await projects.duplicateProject(who(req), req.params.id), 201);
export const deleteProject = async (req, res) => ok(res, { deleted: true, ...await projects.deleteProject(req.workspaceId, req.params.id) });
// Checked before the picture is read, so a stranger's 4 MB are not even accepted.
export const ownProject = (req, _res, next) => { projects.projectFor(req.workspaceId, req.params.id); next(); };
export const putOverlay = async (req, res) => ok(res, await projects.putOverlay(who(req), req.params.id, req.params.key, req.body));

// ── Exports ────────────────────────────────────────────────────

export const postRender = (req, res) => ok(res, renders.createRender(who(req), req.params.id, req.body), 202);
export const listRenders = (req, res) => ok(res, renders.allRenders(req.workspaceId));
export const getRender = (req, res) => ok(res, renders.renderShape(renders.renderFor(req.workspaceId, req.params.id)));
export const postStop = async (req, res) => ok(res, await renders.stopRender(req.workspaceId, req.params.id));
export const deleteRender = async (req, res) => { await renders.deleteRender(req.workspaceId, req.params.id); ok(res, { deleted: true }); };

// ── Files ──────────────────────────────────────────────────────

const MADE = { proxy: 1, poster: 1, strip: 1, peaks: 1, clean: 1 };
const TYPES = { '.mp4': 'video/mp4', '.m4a': 'audio/mp4', '.jpg': 'image/jpeg', '.png': 'image/png', '.dat': 'application/json; charset=utf-8', '.webm': 'video/webm', '.gif': 'image/gif', '.mp3': 'audio/mpeg' };

function locate(kind, id, which) {
  if (kind === 'o') {
    const o = projects.overlayFor(id, which);
    return o && { file: projects.overlayFile(id, o), type: 'image/png' };
  }
  if (!isId(id)) return null;
  if (kind === 'm') {
    const m = db.prepare("SELECT * FROM editor_media WHERE mediaId = ? AND status = 'ready'").get(id);
    if (!m) return null;
    if (which === 'source') return { file: media.sourcePath(m), type: (m.kind === 'audio' && FORMATS[m.format].audioMime) || FORMATS[m.format].mime, name: m.name };
    return Object.hasOwn(MADE, which) ? { file: media.madePath(m, which) } : null;
  }
  const r = kind === 'r' && which === 'file' ? db.prepare("SELECT * FROM editor_renders WHERE renderId = ? AND status = 'done'").get(id) : null;
  return r && { file: renders.outPath(r), name: renders.downloadName(r), attach: true };
}

/** One file for a signed link. Range requests, readable by a canvas on the page's site. */
export function getFile(req, res) {
  takeFile(ipHash(req));
  const { kind, id, which } = req.params;
  if (!ID.test(which) || !ID.test(id) || !mayReadFile({ query: req.query }, fileKey(kind, id, which))) throw new EditorError(403, 'LINK', 'This link is not valid any more. Reload the page.');
  const found = locate(kind, id, which);
  if (!found || !fs.existsSync(found.file)) throw notFound('That file');
  res.set({
    'Content-Type': found.type || TYPES[path.extname(found.file)] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'cross-origin',
    'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
    'Cache-Control': 'private, max-age=43200',
  });
  if (req.query.download === '1' && found.name) res.set('Content-Disposition', renders.dispositionOf(found.name));
  res.sendFile(path.basename(found.file), { root: path.dirname(found.file), cacheControl: false }, (err) => {
    // The visitor moved on, or the file went away while it was being sent.
    if (err && !res.headersSent) res.status(err.status === 416 ? 416 : 404).end();
  });
}

// ── Errors ─────────────────────────────────────────────────────

export function editorErrors(err, _req, res, next) {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.too.large') err = new EditorError(413, 'TOO_LARGE', `That picture is too large. The limit is ${LIMITS.overlayBytes / 1024 / 1024} MB.`);
  if (err instanceof URIError) err = notFound('That');
  if (!(err instanceof EditorError)) return next(err);
  if (err.retryAfterMs) res.set('Retry-After', String(Math.ceil(err.retryAfterMs / 1000)));
  res.status(err.status).json({ status: false, message: err.message, code: err.code, ...(err.retryAfterMs ? { retryAfterMs: Math.round(err.retryAfterMs) } : {}), ...(err.data ? { data: err.data } : {}) });
}
