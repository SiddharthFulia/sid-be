// Runs one queued message from claim to finish. Used by the consumer process,
// and by the API itself when the broker or the consumer is away.

import logger from '../../helpers/logger.js';
import { RUN } from './config.js';
import { StoppedError, CapacityError } from './errors.js';
import { orchestrate } from './orchestrator.js';
import { newResearch } from './evidence.js';
import { claimRun, finishRun, heartbeat, stopRequested, releaseRun, appendEvent, getRunRow, threadOf } from './runs.js';

const active = new Map();   // runId → AbortController
const DELTA_MS = 90;
const MAX_CAPACITY_WAIT_MS = 10 * 60_000;
const GRACE_MS = 2_000;                 // after a stop: so long a tool may take to notice it

/**
 * @param {string} asked                        the run the message names
 * @param {object} opts
 * @param {(event: object) => void} opts.send   live delivery; stored events are already in SQLite
 * @param {boolean} [opts.redelivered]          the broker says a previous runner lost this message
 * @param {boolean} [opts.any]                  the message only says that there is work: take the run whose turn it is
 * @param {(runId: string) => void} [opts.began]  which one that is
 * @returns {Promise<{ runId?: string, next?: string|null, retryInMs?: number, released?: boolean }>}  next = run to publish now
 */
export async function executeRun(asked, { send, redelivered = false, any = false, began = () => {} }) {
  const run = claimRun(asked, { redelivered, any });
  if (!run) return {};
  if (run.waitMs) return { runId: asked, retryInMs: run.waitMs };
  const { runId, attempt } = run;
  began(runId);

  const deliver = (event) => { try { send({ runId, ...event }); } catch (err) { logger.warn(`[swarm] live event lost: ${err.message}`); } };
  let over = false;
  const close = (result) => {
    over = true;
    const closed = finishRun(runId, result, attempt);
    if (closed?.event) deliver(closed.event);
    return { runId, next: closed?.next || null };
  };
  if (run.exhausted) return close({ status: 'failed', error: 'This one kept getting interrupted. Please send it again.', errorCode: 'INTERRUPTED' });

  const started = Date.now();
  const controller = new AbortController();
  active.set(runId, controller);
  const usage = { calls: 0, tokens: 0, agents: 0, ms: 0 };
  const counts = {};
  let imageUrl = null;
  let answer = '';
  let sent = '';
  let calls = 0;

  const emit = (type, data) => {
    if (over) return;                          // a tool that outlived a stop has nothing left to report to
    if (type === 'agent.started') usage.agents += 1;
    deliver(appendEvent(runId, type, data));
  };
  // The answer streams as offsets into the full text, a few times a second.
  const flush = () => {
    if (answer === sent) return;
    let offset = 0;
    const max = Math.min(answer.length, sent.length);
    if (answer.startsWith(sent)) offset = sent.length;
    else while (offset < max && answer[offset] === sent[offset]) offset += 1;
    deliver({ type: 'delta', offset, text: answer.slice(offset) });
    sent = answer;
  };

  const ctx = {
    runId, workspaceId: run.workspaceId, ip: run.ipHash, signal: controller.signal, emit,
    knownUrls: new Set(), cache: new Map(), research: newResearch(), readVersions: new Map(), results: new Map(), taskCount: 0,
    count: (name) => (counts[name] = (counts[name] || 0) + 1),
    nextCallId: () => `c${++calls}`,
    onAnswer: (text) => { answer = text; },
    setImage: (url) => { imageUrl = url; },
    spend: (r) => { usage.calls += 1; usage.tokens += r.tokens; },
    checkStop: () => { if (controller.signal.aborted) throw controller.signal.reason; },
  };

  const stopNow = (reason) => { if (!controller.signal.aborted) controller.abort(new StoppedError(reason)); };
  const flusher = setInterval(flush, DELTA_MS);
  const watcher = setInterval(() => { try { if (stopRequested(runId)) stopNow('person'); } catch { /* database busy, next tick */ } }, 300);
  const beater = setInterval(() => { try { if (!heartbeat(runId, attempt, answer)) stopNow('lost'); } catch { /* next tick */ } }, RUN.heartbeatMs);
  const limit = setTimeout(() => stopNow('timeout'), RUN.timeoutMs);
  // A tool that doesn't notice a stop must not hold its place, or after a few of them nobody is answered any more.
  const cutOff = new Promise((_, no) => { controller.signal.addEventListener('abort', () => { setTimeout(no, GRACE_MS, controller.signal.reason).unref(); }, { once: true }); });
  cutOff.catch(() => {});
  const done = (status, extra = {}) => ({ status, imageUrl, usage: { ...usage, ms: Date.now() - started }, elapsedMs: Date.now() - started, ...extra });

  try {
    emit('run.started', { attempt: attempt - run.given });
    const all = threadOf(run.chatId);
    const at = all.findIndex((m) => m.messageId === run.userMessageId);
    if (at === -1) return close({ status: 'stopped' });
    const input = JSON.parse(run.input);
    const text = await Promise.race([cutOff, orchestrate({
      workspaceId: run.workspaceId, message: all[at].content, history: all.slice(0, at),
      imageUrl: input.imageUrl, docIds: input.docIds || [], ctx,
    })]);
    answer = text;
    flush();
    logger.info(`[swarm] ${runId} done in ${Date.now() - started}ms, ${usage.calls} calls, ${usage.tokens} tokens, ${usage.agents} specialists`);
    return close(done('done', { content: text }));
  } catch (err) {
    const reason = controller.signal.aborted ? controller.signal.reason?.reason : null;
    if (reason === 'lost') { over = true; return {}; }      // somebody else has it, or the chat is gone
    if (reason === 'shutdown') {
      over = true;
      releaseRun(runId, attempt);
      return { runId, released: true };
    }
    if (reason === 'person') return close(done('stopped', { content: answer.trim() || null }));
    if (reason === 'timeout') {
      return answer.trim()
        ? close(done('done', { content: `${answer.trim()}\n\n*This took too long, so the answer may be incomplete.*` }))
        : close(done('failed', { error: 'This took too long. Try a smaller question.', errorCode: 'TIMEOUT' }));
    }
    if (err instanceof CapacityError) {
      const waited = Date.now() - run.createdAt;
      if (waited + err.retryInMs < MAX_CAPACITY_WAIT_MS && getRunRow(runId)) {
        const retryInMs = Math.min(err.retryInMs, 90_000);
        if (!releaseRun(runId, attempt, retryInMs)) return {};
        emit('run.waiting', { retryInMs, reason: 'The models are busy. This continues by itself.' });
        return { runId, retryInMs };
      }
      return close(done('failed', { error: 'The free model allowance is used up for now. Please try again later.', errorCode: 'CAPACITY' }));
    }
    if (!getRunRow(runId)) return {};          // the chat was deleted while it ran
    logger.error(`[swarm] ${runId} failed: ${err.message}`, err.stack);
    return close(done('failed', { error: 'Something went wrong while working on this. Please try again.', errorCode: 'FAILED' }));
  } finally {
    clearInterval(flusher); clearInterval(watcher); clearInterval(beater); clearTimeout(limit);
    if (active.get(runId) === controller) active.delete(runId);
  }
}

/** Called on shutdown: put every run in progress back in line. */
export function releaseActiveRuns() {
  for (const controller of active.values()) controller.abort(new StoppedError('shutdown'));
}
