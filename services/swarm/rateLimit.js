// Fixed-window counters, in the table `swarm_rate`, so that limits hold across restarts.
//
// The API counts in memory (inMemory() in api.js) and writes down once a second what has come together, in a thread and
// in one piece: nobody waits for the disk, or for another process that writes, to hear whether it is his turn. An orderly
// end writes the rest down (flushRates); a crash loses the last second. The chat and the worker for videos count in the
// table, as most tests do. What one of those counts too is `shared`: then the API counts it in the table as well.

import logger from '../../helpers/logger.js';
import { writing } from '../database/threads.js';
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
export function usedNow(name, ms, now = Date.now()) {
  if (unsure.length) settle();
  return countOf(bucketOf(name, now, ms));
}

const windowOf = (now, ms) => Math.floor(now / ms);
const bucketOf = (name, now, ms) => `${name}:${ms}:${windowOf(now, ms)}`;
const resetOf  = (now, ms) => (windowOf(now, ms) + 1) * ms;

// ── In memory ───────────────────────────────────────────────────
const EVERY = 1000, MOST = 50_000;
let kept = null;                         // bucket → { count, cost, expiresAt }; cost: what the table doesn't know yet
let waiting = new Set(), timer = null, going = null;

/** From here on this process counts in memory. */
export function inMemory(on = true) {
  kept = on ? new Map() : null;
  waiting = new Set(); unsure = [];
}
const countOf = (bucket) => kept?.get(bucket)?.count ?? (readStmt.get(bucket)?.count || 0);

function bump(bucket, cost, expiresAt) {
  const one = kept.get(bucket) ?? { count: countOf(bucket), cost: 0, expiresAt };
  one.count += cost; one.cost += cost;
  kept.set(bucket, one); waiting.add(bucket);
  timer ??= setTimeout(flushRates, EVERY).unref();
}

// What is counted inside a transaction is not counted when that is undone, as it was while the counters stood in the table.
// So each of these leaves its number in the part of this connection for temporary things. That goes back with the
// transaction, also with an inner one: who has a higher number than stands there was undone.
let unsure = [], marks = 0;              // { no, rules, now }
function mark(rules, now) {
  marks += 1;
  db.pragma(`temp.user_version = ${marks}`);
  unsure.push({ no: marks, rules, now });
}
function settle() {
  const last = db.pragma('temp.user_version', { simple: true }), undone = unsure.filter(({ no }) => no > last);
  unsure = db.inTransaction ? unsure.filter(({ no }) => no <= last) : [];
  for (const { rules, now } of undone) for (const r of rules) bump(bucketOf(r.name, now, r.ms), -(r.cost ?? 1), resetOf(now, r.ms));
}

/** Writes down what has come together. Never fails: what can't be written now is there for the next time. */
export async function flushRates() {
  while (going) await going;
  clearTimeout(timer); timer = null;
  if (unsure.length) settle();
  if (!waiting.size) return;
  const rows = [...waiting].map((bucket) => { const one = kept.get(bucket), { cost, expiresAt } = one; one.cost = 0; return { bucket, cost, expiresAt }; });
  waiting = new Set();
  going = writing.run('rates', [rows], { longest: 30_000 }).then(forget, (err) => {
    logger.warn(`The limits are written down later: ${err.code ?? err.message}`);
    for (const { bucket, cost } of rows) { kept.get(bucket).cost += cost; waiting.add(bucket); }
    timer ??= setTimeout(flushRates, 5 * EVERY).unref();
  });
  await going;
  going = null;
}
/** What is over goes, and with very many visitors also what stands in the table: it is read there when they come back. */
function forget() {
  const now = Date.now(), many = kept.size > MOST;
  for (const [bucket, one] of kept) if (!waiting.has(bucket) && (many || one.expiresAt < now)) kept.delete(bucket);
}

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
export function take(rules, now = Date.now()) {
  if (!kept || rules.some((r) => r.shared)) return takeTx.immediate(rules, now);      // what is asked together with a shared one stays in the table too
  if (unsure.length) settle();
  for (const r of rules) {
    if (countOf(bucketOf(r.name, now, r.ms)) + (r.cost ?? 1) > r.limit) return { ok: false, rule: r, retryAfterMs: resetOf(now, r.ms) - now };
  }
  for (const r of rules) bump(bucketOf(r.name, now, r.ms), r.cost ?? 1, resetOf(now, r.ms));
  if (db.inTransaction) mark(rules, now);
  return { ok: true };
}

const lessenStmt = db.prepare('UPDATE swarm_rate SET count = max(0, count - @cost) WHERE bucket = @bucket');
const lessenTx = db.transaction((rules, now) => { for (const r of rules) lessenStmt.run({ bucket: bucketOf(r.name, now, r.ms), cost: r.cost ?? 1 }); });
/** What take() counted at `now`, when nothing came of it. */
export function giveBack(rules, now) {
  if (!kept || rules.some((r) => r.shared)) return lessenTx(rules, now);
  if (unsure.length) settle();
  const back = rules.map((r) => ({ ...r, cost: -Math.min(r.cost ?? 1, countOf(bucketOf(r.name, now, r.ms))) })).filter((r) => r.cost < 0);
  for (const r of back) bump(bucketOf(r.name, now, r.ms), r.cost, resetOf(now, r.ms));
  if (back.length && db.inTransaction) mark(back, now);
}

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

export const takeImage = (workspaceId, limit) => take([{ name: `img:ws:${workspaceId}`, ms: DAY, limit, shared: true }]).ok;

export function messageAllowance({ workspaceId, ipHash }, now = Date.now()) {
  const used = (name) => usedNow(name, DAY, now);
  return {
    remainingToday: Math.max(0, Math.min(
      LIMITS.perDay - used(`msg:ws:${workspaceId}`),
      LIMITS.ipPerDay - used(`msg:ip:${ipHash}`),
    )),
    resetsAt: resetOf(now, DAY),
  };
}

export const sweepRates = (now = Date.now()) => db.prepare('DELETE FROM swarm_rate WHERE expiresAt < ?').run(now).changes;
