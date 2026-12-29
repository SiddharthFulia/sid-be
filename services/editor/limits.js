// Counters and room checks. Requests, uploads and exports are counted for the
// workspace and for the address, because anyone can make a new workspace key.

import { db } from './schema.js';
import { LIMITS } from './config.js';
import { EditorError } from './errors.js';
import { take } from '../swarm/rateLimit.js';
import { freeBytes } from './storage.js';

const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;
const GB = 1024 ** 3;
const size = (n) => (n >= GB ? `${+(n / GB).toFixed(1)} GB` : `${Math.round(n / 1024 / 1024)} MB`);

const daily = (name, { workspaceId, ipHash }, limit) => [
  { name: `editor:${name}:ws:${workspaceId}`, ms: DAY, limit },
  { name: `editor:${name}:ip:${ipHash}`, ms: DAY, limit },
];
export function must(rules, code, message) {
  const r = take(rules);
  if (!r.ok) throw new EditorError(429, code, message, { retryAfterMs: r.retryAfterMs });
}
const slowDown = (kind, limit) => (ipHash) => must([{ name: `editor:${kind}:ip:${ipHash}`, ms: MINUTE, limit }], 'RATE_MINUTE', 'Too many requests. Give it a moment.');

export const takeCall = slowDown('api', LIMITS.callsPerMinute);
export const takeChunk = slowDown('chunk', LIMITS.chunksPerMinute);
export const takeFile = slowDown('file', LIMITS.filesPerMinute);
export const takeProject = (who) => must(daily('project', who, LIMITS.projectsPerDay), 'RATE_DAY', "You've made a lot of projects today. The limit resets at midnight UTC.");
export const takeClean = (who) => must(daily('clean', who, LIMITS.cleansPerDay), 'RATE_DAY', "You've cleaned a lot of sound today. The limit resets at midnight UTC.");
export const takeRender = (who) => must(daily('render', who, LIMITS.rendersPerDay), 'RENDERS_USED', `That was the last of today's ${LIMITS.rendersPerDay} exports. The limit resets at midnight UTC.`);
export const takeUpload = (who, bytes) => must([
  ...daily('upload', who, LIMITS.uploadsPerDay),
  { name: `editor:bytes:ip:${who.ipHash}`, ms: DAY, limit: LIMITS.ipUploadBytes, cost: bytes },
], 'RATE_DAY', "You've uploaded a lot today. The limit resets at midnight UTC.");
export const takeOverlay = (who, bytes) => must([{ name: `editor:bytes:ip:${who.ipHash}`, ms: DAY, limit: LIMITS.ipUploadBytes, cost: bytes }], 'RATE_DAY', "You've uploaded a lot today. The limit resets at midnight UTC.");

const usedStmt = db.prepare('SELECT count FROM swarm_rate WHERE bucket = ?');
/** How much of a daily counter is used up. */
export const usedToday = (name, now = Date.now()) => usedStmt.get(`${name}:${DAY}:${Math.floor(now / DAY)}`)?.count || 0;
export const rendersLeft = ({ workspaceId, ipHash }) => Math.max(0, LIMITS.rendersPerDay - Math.max(usedToday(`editor:render:ws:${workspaceId}`), usedToday(`editor:render:ip:${ipHash}`)));

// ── Room ───────────────────────────────────────────────────────

// An upload holds the room it was announced with while it is moving, and only
// what has arrived once nothing came for an hour.
const SUM = (where) => db.prepare(`
  SELECT (SELECT COALESCE(SUM(CASE WHEN status = 'uploading' AND updatedAt < @idle
                 THEN MIN(bytes, chunkBytes * (SELECT COUNT(*) FROM editor_chunks c WHERE c.mediaId = m.mediaId)) ELSE bytes END + storedBytes), 0) FROM editor_media m ${where})
       + (SELECT COALESCE(SUM(bytes), 0) FROM editor_renders ${where})
       + (SELECT COALESCE(SUM(o.bytes), 0) FROM editor_overlays o ${where && 'JOIN editor_projects p ON p.projectId = o.projectId WHERE p.workspaceId = @workspaceId'}) AS n`);
const wsStmt = SUM('WHERE workspaceId = @workspaceId');
const allStmt = SUM('');
export const usedBytes = (workspaceId, now = Date.now()) => wsStmt.get({ workspaceId, idle: now - 3600_000 }).n;
export const totalBytes = (now = Date.now()) => allStmt.get({ idle: now - 3600_000 }).n;
// Announced but not here yet: free space that is already promised.
const promised = () => db.prepare("SELECT COALESCE(SUM(MAX(0, bytes - chunkBytes * (SELECT COUNT(*) FROM editor_chunks c WHERE c.mediaId = m.mediaId))), 0) AS n FROM editor_media m WHERE status = 'uploading' AND updatedAt > ?").get(Date.now() - 3600_000).n;

/** How many bytes this workspace can still add before one of the three limits below is reached. */
export const roomLeft = (workspaceId) => Math.max(0, Math.floor(Math.min(LIMITS.maxWorkspaceBytes - usedBytes(workspaceId), LIMITS.maxTotalBytes - totalBytes(), freeBytes() - promised() - LIMITS.minFreeBytes)));

export function assertDisk(bytes = 0) {
  if (freeBytes() - promised() - bytes < LIMITS.minFreeBytes) throw new EditorError(507, 'DISK_FULL', 'The server is short of space right now, so it takes no new files. Please try again later.');
}
/** Refuses `bytes` more when the workspace, the editor or the disk has no room for them. */
export function assertRoom(workspaceId, bytes) {
  const used = usedBytes(workspaceId);
  if (used + bytes > LIMITS.maxWorkspaceBytes) throw new EditorError(413, 'WORKSPACE_FULL', `Your files take ${size(used)} of ${size(LIMITS.maxWorkspaceBytes)}. Delete some files or exports first.`, { data: { usedBytes: used, maxWorkspaceBytes: LIMITS.maxWorkspaceBytes } });
  if (totalBytes() + bytes > LIMITS.maxTotalBytes) throw new EditorError(507, 'DISK_FULL', 'The editor is full right now, so it takes no new files. Please try again later.');
  assertDisk(bytes);
}
export { size };
