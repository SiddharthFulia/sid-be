// Fixed-window counters in SQLite, so limits hold across restarts and are
// shared by every process.

import { db } from './schema.js';
import { LIMITS } from './config.js';
import { SwarmError } from './errors.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const readStmt = db.prepare('SELECT count FROM swarm_rate WHERE bucket = ?');
const bumpStmt = db.prepare(`
  INSERT INTO swarm_rate (bucket, count, expiresAt) VALUES (@bucket, @cost, @expiresAt)
  ON CONFLICT(bucket) DO UPDATE SET count = count + @cost`);

/** How much of a rule is used up in the window that runs now. */
export const usedNow = (name, ms, now = Date.now()) => readStmt.get(bucketOf(name, now, ms))?.count || 0;

const windowOf = (now, ms) => Math.floor(now / ms);
const bucketOf = (name, now, ms) => `${name}:${ms}:${windowOf(now, ms)}`;
const resetOf  = (now, ms) => (windowOf(now, ms) + 1) * ms;

// Check every rule first and count only if all pass, so a refused request
// doesn't eat into the other limits.
const takeTx = db.transaction((rules, now) => {
  for (const r of rules) {
    const used = readStmt.get(bucketOf(r.name, now, r.ms))?.count || 0;
    if (used + (r.cost ?? 1) > r.limit) return { ok: false, rule: r, retryAfterMs: resetOf(now, r.ms) - now };
  }
  for (const r of rules) bumpStmt.run({ bucket: bucketOf(r.name, now, r.ms), cost: r.cost ?? 1, expiresAt: resetOf(now, r.ms) });
  return { ok: true };
});
export const take = (rules, now = Date.now()) => takeTx.immediate(rules, now);

const lessenStmt = db.prepare('UPDATE swarm_rate SET count = max(0, count - @cost) WHERE bucket = @bucket');
/** What take() counted at `now`, when nothing came of it. */
export const giveBack = db.transaction((rules, now) => { for (const r of rules) lessenStmt.run({ bucket: bucketOf(r.name, now, r.ms), cost: r.cost ?? 1 }); });

export function takeMessage({ workspaceId, ipHash }) {
  const result = take([
    { name: `msg:ws:${workspaceId}`, ms: MINUTE, limit: LIMITS.perMinute,   code: 'RATE_MINUTE' },
    { name: `msg:ip:${ipHash}`,      ms: MINUTE, limit: LIMITS.ipPerMinute, code: 'RATE_MINUTE' },
    { name: `msg:ws:${workspaceId}`, ms: DAY,    limit: LIMITS.perDay,      code: 'RATE_DAY' },
    { name: `msg:ip:${ipHash}`,      ms: DAY,    limit: LIMITS.ipPerDay,    code: 'RATE_DAY' },
  ]);
  if (result.ok) return;
  const daily = result.rule.code === 'RATE_DAY';
  throw new SwarmError(429, result.rule.code,
    daily ? "You've used today's messages. They reset at midnight UTC." : 'That was a lot of messages at once. Give it a moment.',
    { retryAfterMs: result.retryAfterMs });
}

export function takeApiCall(ipHash) {
  const result = take([{ name: `api:ip:${ipHash}`, ms: MINUTE, limit: LIMITS.ipApiPerMinute }]);
  if (!result.ok) throw new SwarmError(429, 'RATE_MINUTE', 'Too many requests. Give it a moment.', { retryAfterMs: result.retryAfterMs });
}

/** Counts text that is about to be saved, so one address can't fill the disk. */
export function takeWrite(ipHash, chars) {
  if (!chars) return;
  const result = take([{ name: `bytes:ip:${ipHash}`, ms: DAY, limit: LIMITS.ipBytesPerDay, cost: chars }]);
  if (!result.ok) throw new SwarmError(429, 'RATE_DAY', "You've saved a lot of text today. The limit resets at midnight UTC.", { retryAfterMs: result.retryAfterMs });
}

/** For the site's other model endpoints, which share the same free allowance. */
export function takeAssist(ipHash) {
  const result = take([
    { name: `assist:ip:${ipHash}`, ms: MINUTE, limit: LIMITS.assistPerMinute },
    { name: `assist:ip:${ipHash}`, ms: DAY,    limit: LIMITS.assistPerDay },
  ]);
  if (!result.ok) throw new SwarmError(429, 'RATE_LIMIT', 'That is a lot of AI requests from one place. Please try again later.', { retryAfterMs: result.retryAfterMs });
}

/** For the public picture tools: making and changing count together. */
export function takePicture(ipHash) {
  const result = take([
    { name: `picture:ip:${ipHash}`, ms: MINUTE, limit: LIMITS.picturesPerMinute },
    { name: `picture:ip:${ipHash}`, ms: DAY,    limit: LIMITS.picturesPerDay },
  ]);
  if (result.ok) return;
  throw new SwarmError(429, 'RATE_LIMIT', result.rule.ms === DAY
    ? "You've used today's free pictures. They start again at midnight UTC."
    : 'That was a lot of pictures at once. Wait a minute, then try again.', { retryAfterMs: result.retryAfterMs });
}

export const takeImage = (workspaceId, limit) => take([{ name: `img:ws:${workspaceId}`, ms: DAY, limit }]).ok;

export function messageAllowance({ workspaceId, ipHash }, now = Date.now()) {
  const used = (name) => readStmt.get(bucketOf(name, now, DAY))?.count || 0;
  return {
    remainingToday: Math.max(0, Math.min(
      LIMITS.perDay - used(`msg:ws:${workspaceId}`),
      LIMITS.ipPerDay - used(`msg:ip:${ipHash}`),
    )),
    resetsAt: resetOf(now, DAY),
  };
}

export const sweepRates = (now = Date.now()) => db.prepare('DELETE FROM swarm_rate WHERE expiresAt < ?').run(now).changes;
