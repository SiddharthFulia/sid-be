// Counters and room checks. Requests, uploads and exports are counted for the
// workspace and for the address, because anyone can make a new workspace key.

import { db } from './schema.js';
import { LIMITS } from './config.js';
import { EditorError } from './errors.js';
import { take } from '../swarm/rateLimit.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const daily = (name, { workspaceId, ipHash }, limit) => [
  { name: `editor:${name}:ws:${workspaceId}`, ms: DAY, limit },
  { name: `editor:${name}:ip:${ipHash}`, ms: DAY, limit },
];
function must(rules, code, message) {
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
export function rendersLeft({ workspaceId, ipHash }, now = Date.now()) {
  const used = (name) => usedStmt.get(`editor:render:${name}:${DAY}:${Math.floor(now / DAY)}`)?.count || 0;
  return Math.max(0, LIMITS.rendersPerDay - Math.max(used(`ws:${workspaceId}`), used(`ip:${ipHash}`)));
}
