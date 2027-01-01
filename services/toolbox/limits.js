// Counters and room. Everything is counted for the key and for the address,
// because anyone can make a new key.

import { db } from './schema.js';
import { LIMITS } from './config.js';
import { EditorError, FileError } from '../editor/errors.js';
import { take } from '../swarm/rateLimit.js';
import { DAY, assertDisk, must, size, usedToday } from '../editor/limits.js';
import { LIMITS as EDITOR } from '../editor/config.js';
import { freeBytes } from '../editor/storage.js';
import { countComing, diskLeft } from '../diskRoom.js';

const RESET = 'The limit resets at midnight UTC.';
const slowDown = (what, limit) => (ipHash) => must([{ name: `toolbox:${what}:ip:${ipHash}`, ms: 60_000, limit }], 'RATE_MINUTE', 'Too many requests. Give it a moment.');
export const takeCall = slowDown('api', LIMITS.callsPerMinute);
export const takeSave = slowDown('save', LIMITS.savesPerMinute);
export const takeFile = slowDown('file', LIMITS.filesPerMinute);
export const takeWork = ({ ipHash }, bytes) => must([{ name: `toolbox:work:ip:${ipHash}`, ms: DAY, limit: LIMITS.ipWorkBytes, cost: bytes }], 'RATE_DAY', `You've saved a lot today. ${RESET}`);

const jobNames = ({ ownerId, ipHash }) => [`toolbox:job:key:${ownerId}`, `toolbox:job:ip:${ipHash}`];

// How long the jobs of an address have kept the worker busy today. A job that
// begins may end, so it can be a little more than the limit.
const workName = (ipHash) => `toolbox:work-seconds:ip:${ipHash}`;
const ENOUGH = `Your jobs have kept our server busy for ${Math.round(LIMITS.ipWorkSeconds / 60)} minutes today, which is the limit. ${RESET}`;
const usedUp = ({ ipHash }) => usedToday(workName(ipHash)) >= LIMITS.ipWorkSeconds;
export const chargeWork = ({ ipHash }, ms) => take([{ name: workName(ipHash), ms: DAY, limit: Number.MAX_SAFE_INTEGER, cost: Math.ceil(ms / 1000), shared: true }]);
export const assertWork = (who) => { if (usedUp(who)) throw new FileError(ENOUGH, 'WORK_USED'); };

export function takeJob(who, bytes) {
  if (usedUp(who)) throw new EditorError(429, 'WORK_USED', ENOUGH, { retryAfterMs: DAY - (Date.now() % DAY) });
  must(jobNames(who).map((name) => ({ name, ms: DAY, limit: LIMITS.jobsPerDay })), 'JOBS_USED', `That was the last of today's ${LIMITS.jobsPerDay} jobs. ${RESET}`);
  must([{ name: `toolbox:bytes:ip:${who.ipHash}`, ms: DAY, limit: LIMITS.ipUploadBytes, cost: bytes }], 'RATE_DAY', `You've uploaded a lot today. ${RESET}`);
}
/** An upload that came to nothing is not one of the day's jobs. Its bytes still count. */
export const returnJob = (who, now) => take(jobNames(who).map((name) => ({ name, ms: DAY, limit: LIMITS.jobsPerDay, cost: -1 })), now);
export const takeHelp = ({ ownerId, ipHash }) => must([
  ...[`toolbox:help:key:${ownerId}`, `toolbox:help:ip:${ipHash}`].map((name) => ({ name, ms: DAY, limit: LIMITS.helpPerDay })),
  { name: 'toolbox:help:site', ms: DAY, limit: LIMITS.siteHelpPerDay },
], 'HELP_USED', `The helper has answered enough questions for today. ${RESET}`);
export const jobsLeft = (who) => usedUp(who) ? 0 : Math.max(0, LIMITS.jobsPerDay - Math.max(...jobNames(who).map((name) => usedToday(name))));

// ── Room ───────────────────────────────────────────────────────

// `bytes` is the announced size while a file is on its way. An upload that died holds no room.
const LIVE = "NOT (status = 'uploading' AND aliveUntil < @now)";
const sum = (where) => db.prepare(`SELECT COALESCE(SUM(bytes), 0) FROM toolbox_jobs WHERE ${LIVE} ${where}`).pluck();
const [totalStmt, ownerStmt, ipStmt, comingStmt] = ['', 'AND ownerId = @ownerId', 'AND ipHash = @ipHash', "AND status = 'uploading'"].map(sum);
const used = (who, now) => Math.max(ownerStmt.get({ ...who, now }), ipStmt.get({ ...who, now }));
const total = (now) => totalStmt.get({ now }) + LIMITS.maxResultBytes;       // one result is always being made
countComing(() => comingStmt.get({ now: Date.now() }));

export function roomBytes(who, now = Date.now()) {
  const disk = diskLeft() - EDITOR.minFreeBytes - LIMITS.maxResultBytes;
  return Math.max(0, Math.floor(Math.min(LIMITS.maxFileBytes, LIMITS.maxOwnerBytes - used(who, now), LIMITS.maxTotalBytes - total(now), disk)));
}

const FULL = 'The server is short of space right now, so it takes no new files. Please try again later.';
export function assertRoom(who, bytes, now = Date.now()) {
  const mine = used(who, now);
  if (mine + bytes > LIMITS.maxOwnerBytes) throw new EditorError(413, 'FILES_FULL', `Your files take ${size(mine)} of ${size(LIMITS.maxOwnerBytes)}. Delete a finished job first, or wait: results go after ${LIMITS.resultHours} hours.`);
  if (total(now) + bytes > LIMITS.maxTotalBytes) throw new EditorError(507, 'DISK_FULL', FULL);
  assertDisk(bytes + LIMITS.maxResultBytes);
}
/** Whether the worker may write a result of the largest size. */
export const roomForResult = (now = Date.now()) => total(now) <= LIMITS.maxTotalBytes && freeBytes() - LIMITS.maxResultBytes >= EDITOR.minFreeBytes;
