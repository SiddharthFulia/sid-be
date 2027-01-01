// The API's side of the queue: publish runs, listen on the reply queue, and
// hand live events to open streams.

import os from 'os';
import { randomBytes } from 'crypto';
import logger from '../../helpers/logger.js';
import { db } from '../aiVideo/db.js';
import { getChannel } from '../aiVideo/messageQueue.js';
import { closing, ending } from '../care/work/atwork.js';
import { QUEUES } from './config.js';
import { executeRun, releaseActiveRuns } from './executor.js';
import { sweepRuns, pruneOld, getRunRow, stopRun } from './runs.js';
import { sweepRates } from './rateLimit.js';

// ── Live listeners ─────────────────────────────────────────────

const listeners = new Map();   // runId → Set<fn>
const liveText = new Map();    // runId → { text, at }: answer so far, for people who join midway

export function listen(runId, fn) {
  const set = listeners.get(runId) || new Set();
  set.add(fn);
  listeners.set(runId, set);
  return () => { set.delete(fn); if (!set.size && listeners.get(runId) === set) listeners.delete(runId); };
}

export const textSoFar = (runId) => liveText.get(runId)?.text ?? getRunRow(runId)?.partial ?? '';

export function dispatch({ runId, ...event }) {
  if (!runId || !event.type) return;
  if (event.type === 'delta') {
    const text = liveText.get(runId)?.text ?? '';
    if (event.offset <= text.length) liveText.set(runId, { text: text.slice(0, event.offset) + event.text, at: Date.now() });
  } else if (event.type === 'run.started') liveText.set(runId, { text: '', at: Date.now() });
  else if (/^run\.(done|failed|stopped)$/.test(event.type)) liveText.delete(runId);
  for (const fn of [...(listeners.get(runId) || [])]) { try { fn(event); } catch (err) { logger.warn(`[swarm] listener: ${err.message}`); } }
}

// ── Broker ─────────────────────────────────────────────────────

/** Declares the queues. Shared with the consumer, so both sides always agree. */
export async function assertTopology(ch) {
  await ch.assertExchange(QUEUES.dlx, 'fanout', { durable: true });
  await ch.assertQueue(QUEUES.failed, { durable: true });
  await ch.bindQueue(QUEUES.failed, QUEUES.dlx, '');
  await ch.assertQueue(QUEUES.runs, { durable: true, deadLetterExchange: QUEUES.dlx });
  // Messages rest here for their own expiry time, then drop back into the main queue.
  await ch.assertQueue(QUEUES.retry, { durable: true, deadLetterExchange: '', deadLetterRoutingKey: QUEUES.runs });
}

let replyQueue = null;
let ready = null;      // the channel our topology and reply consumer live on
let preparing = null;

async function channel() {
  const ch = await getChannel();
  if (!ch) return null;
  if (ch === ready) return ch;
  preparing ??= (async () => {
    try {
      await assertTopology(ch);
      // A fresh name per connection: after a drop the broker may still hold the
      // old exclusive queue, and declaring it again would close the channel.
      replyQueue = `${QUEUES.replies}.${os.hostname().slice(0, 24)}.${process.pid}.${randomBytes(4).toString('hex')}`;
      await ch.assertQueue(replyQueue, { exclusive: true, autoDelete: true, durable: false });
      await ch.consume(replyQueue, (msg) => {
        if (!msg) { ready = null; return; }
        try { dispatch({ runId: msg.properties.correlationId, ...JSON.parse(msg.content.toString()) }); } catch (err) { logger.warn(`[swarm] bad reply: ${err.message}`); }
      }, { noAck: true });
      ready = ch;
      logger.info(`[swarm] listening on ${replyQueue}`);
      return ch;
    } catch (err) {
      logger.warn(`[swarm] broker setup failed: ${err.message}`);
      return null;
    } finally { preparing = null; }
  })();
  return preparing;
}

// ── In-process fallback ────────────────────────────────────────

const inline = [];
let inlineRunning = 0;
const INLINE_MAX = 2;

function pumpInline() {
  while (inlineRunning < INLINE_MAX && inline.length) {
    const runId = inline.shift();
    inlineRunning += 1;
    executeRun(runId, { send: dispatch })
      .then(({ next, retryInMs, released }) => {
        if (released) sendFirst(runId);
        if (next) publishRun(next);
        if (retryInMs) setTimeout(() => publishRun(runId), retryInMs).unref();
      })
      .catch((err) => logger.error(`[swarm] inline run ${runId}: ${err.message}`))
      .finally(() => { inlineRunning -= 1; pumpInline(); });
  }
}
/** It waits in the table and no message about it is under way, so the next process sends one when it starts, not after a minute and a half. */
const sendFirst = (runId) => db.prepare("UPDATE swarm_runs SET publishedAt = 0 WHERE runId = ? AND status = 'queued'").run(runId);
const runInline = (runId) => { if (!inline.includes(runId)) inline.push(runId); pumpInline(); };

/** Send a run to the consumer. Falls back to this process if nobody is there. */
export async function publishRun(runId) {
  try {
    const ch = await channel();
    if (ch) {
      const { consumerCount } = await ch.checkQueue(QUEUES.runs);
      // In a restart the consumer has stopped taking messages already. The next one finds this in the queue.
      if (consumerCount > 0 || ending()) {
        ch.sendToQueue(QUEUES.runs, Buffer.from(JSON.stringify({ runId, requestId: runId })), {
          persistent: true, contentType: 'application/json', messageId: runId, correlationId: runId, replyTo: replyQueue,
        });
        return 'queue';
      }
      logger.warn('[swarm] no consumer is listening, running in the API process');
    }
  } catch (err) { ready = null; logger.warn(`[swarm] publish failed: ${err.message}`); }
  if (closing()) { sendFirst(runId); return 'later'; }
  runInline(runId);
  return 'inline';
}

/** The owner takes one out. Null: there is no such answer, false: it is over already. */
export function stopForOwner(runId) {
  const run = getRunRow(runId);
  if (!run) return null;
  if (!['queued', 'running'].includes(run.status)) return false;
  const { closed } = stopRun(run.workspaceId, runId);
  if (closed) { dispatch({ runId, ...closed.event }); if (closed.next) publishRun(closed.next).catch(() => {}); }
  return true;
}

const waits = db.prepare("SELECT runId, workspaceId FROM swarm_runs WHERE status = 'queued'");
const stopOne = db.transaction(({ runId, workspaceId }) => getRunRow(runId)?.status === 'queued' && stopRun(workspaceId, runId).closed);
/** The same for every answer that waits. One that begins in this very moment goes on. Gives how many were stopped, and how many wait all the same. */
export function stopWaiting() {
  const all = waits.all(), stopped = all.filter((run) => {
    const closed = stopOne.immediate(run);
    if (closed) dispatch({ runId: run.runId, ...closed.event });
    return closed;
  });
  return { out: stopped.length, left: all.filter((run) => getRunRow(run.runId)?.status === 'queued').length };
}

// ── Lifecycle ──────────────────────────────────────────────────

let timer = null;
let prunedAt = 0;
export function startSwarm() {
  if (timer) return;
  channel().catch(() => {});
  const sweep = () => {
    try {
      const { publish, closed } = sweepRuns();
      for (const c of closed) dispatch({ runId: c.runId, ...c.event });
      for (const runId of publish) publishRun(runId);
      channel().catch(() => {});       // after a reconnect, listen for replies again
      sweepRates();
      if (Date.now() - prunedAt > 10 * 60_000) { prunedAt = Date.now(); pruneOld(); }
      const old = Date.now() - 15 * 60_000;
      for (const [id, v] of liveText) if (v.at < old) liveText.delete(id);
    } catch (err) { logger.warn(`[swarm] sweep: ${err.message}`); }
  };
  timer = setInterval(sweep, 20_000);
  timer.unref();
  setTimeout(sweep, 3_000).unref();
}

export function stopSwarm() {
  clearInterval(timer);
  timer = null;
  for (const runId of inline.splice(0)) sendFirst(runId);
  releaseActiveRuns();
}
