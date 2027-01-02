// Runs, their event log, and the per-chat ordering that decides what goes to
// the queue next. All of it is shared by the API and the consumer through SQLite.

import { randomUUID } from 'crypto';
import { look } from '../database/threads.js';
import { db, assertStorage } from './schema.js';
import { LIMITS, RUN } from './config.js';
import { SwarmError, notFound } from './errors.js';
import { createConversation, getConversation, appendMessage, listMessages, updateConversation, deleteConversation } from '../aiVideo/chatConversations.js';

const parse = (s, fallback) => { try { return s ? JSON.parse(s) : fallback; } catch { return fallback; } };

// ── Chats ──────────────────────────────────────────────────────

const chatShape = (c, extra = {}) => ({ chatId: c.chatId, title: c.title, pinned: !!c.pinned, createdAt: c.createdAt, updatedAt: c.updatedAt, ...extra });

const messageShape = (m) => ({
  messageId: m.messageId, role: m.role, content: m.content, imageUrl: m.imageUrl || null, docName: m.docName || null,
  runId: m.runId || null, elapsedMs: m.elapsedMs || null, createdAt: m.createdAt,
});

// Chats from before workspaces existed belong to nobody. Only the site owner
// (vault) can open them.
export function chatFor({ workspaceId, vault = false }, chatId) {
  const chat = getConversation(chatId);
  if (!chat || (chat.workspaceId ? chat.workspaceId !== workspaceId : !vault)) throw notFound('That chat');
  return chat;
}

const listStmt = (where) => db.prepare(`
  SELECT c.*,
    (SELECT substr(content, 1, 140) FROM chat_messages m WHERE m.chatId = c.chatId ORDER BY m.createdAt DESC LIMIT 1) AS snippet,
    (SELECT runId FROM swarm_runs r WHERE r.chatId = c.chatId AND r.status IN ('queued','running') ORDER BY r.createdAt LIMIT 1) AS activeRunId
  FROM chat_conversations c WHERE ${where} ORDER BY c.pinned DESC, c.updatedAt DESC LIMIT ?`);
const listMine = listStmt('c.workspaceId = ? AND c.archived = 0');
const listAll  = listStmt('(c.workspaceId = ? OR c.workspaceId IS NULL) AND c.archived = 0');

export const listChats = ({ workspaceId, vault }) =>
  (vault ? listAll : listMine).all(workspaceId, LIMITS.chatsPerWorkspace)
    .map((c) => chatShape(c, { snippet: (c.snippet || '').replace(/\s+/g, ' ').trim(), activeRunId: c.activeRunId || null }));

/**
 * Messages in reading order: each answer right after the message it answers,
 * even when more messages were sent while it was being written.
 */
export function threadOf(chatId) {
  const all = listMessages(chatId).filter((m) => m.role !== 'system');
  const answers = new Map(all.filter((m) => m.role === 'assistant' && m.runId).map((m) => [m.runId, m]));
  const asked = new Set(all.filter((m) => m.role === 'user' && m.runId).map((m) => m.runId));
  return all.flatMap((m) => {
    if (m.role === 'assistant' && asked.has(m.runId)) return [];
    const answer = m.role === 'user' && answers.get(m.runId);
    return answer ? [m, answer] : [m];
  });
}

// Who worked on each answer and when, without what they wrote: enough to draw
// the run beside a saved answer. The full steps come from /runs/:runId/trace.
const teamStmt = db.prepare(`
  SELECT e.runId, e.type, e.data, e.at FROM swarm_events e JOIN swarm_runs r ON r.runId = e.runId
  WHERE r.chatId = ? AND r.status NOT IN ('queued','running')
    AND e.type IN ('run.started','wave.started','agent.started','agent.done','run.done','run.stopped')
  ORDER BY e.runId, e.seq`);
const TEAM_PARTS = {
  'run.started': (d) => ({ attempt: d.attempt }),
  'wave.started': (d) => ({ wave: d.wave, tasks: (d.tasks || []).map(({ id, specialist, name, title }) => ({ id, specialist, name, title })) }),
  'agent.started': (d) => ({ id: d.id }),
  'agent.done': (d) => ({ id: d.id, ok: d.ok, ms: d.ms }),
};
function teamsOf(chatId) {
  const teams = new Map();
  for (const e of teamStmt.all(chatId)) {
    if (!teams.has(e.runId)) teams.set(e.runId, []);
    teams.get(e.runId).push({ type: e.type, at: e.at, ...TEAM_PARTS[e.type]?.(parse(e.data, {})) });
  }
  for (const [runId, events] of teams) if (!events.some((e) => e.type === 'wave.started')) teams.delete(runId);
  return teams;
}

export function chatDetail(who, chatId) {
  const chat = chatFor(who, chatId);
  const teams = teamsOf(chatId);
  const runs = db.prepare(`SELECT * FROM swarm_runs WHERE chatId = ? AND status IN ('queued','running') ORDER BY createdAt`).all(chatId);
  return {
    chat: chatShape(chat),
    messages: threadOf(chatId).map((m) => {
      const team = m.role === 'assistant' && teams.get(m.runId);
      return team ? { ...messageShape(m), team } : messageShape(m);
    }),
    runs: runs.map(runShape),
  };
}

export function patchChat(who, chatId, { title, pinned }) {
  chatFor(who, chatId);
  const patch = {};
  if (title !== undefined) patch.title = String(title).replace(/\s+/g, ' ').trim().slice(0, 120) || 'New chat';
  if (pinned !== undefined) patch.pinned = pinned ? 1 : 0;
  return chatShape(updateConversation(chatId, patch));
}

export function removeChat(who, chatId) {
  chatFor(who, chatId);
  // Tell a run in progress to stop before its rows disappear.
  db.prepare(`UPDATE swarm_runs SET stopRequested = 1 WHERE chatId = ? AND status IN ('queued','running')`).run(chatId);
  deleteConversation(chatId);
}

const titleFrom = (text) => {
  const line = String(text || '').split('\n').find((l) => l.trim())?.replace(/\s+/g, ' ').trim() || 'New chat';
  return line.length > 60 ? `${line.slice(0, 57).replace(/\s+\S*$/, '')}…` : line;
};

// ── Runs ───────────────────────────────────────────────────────

const getRunStmt = db.prepare('SELECT * FROM swarm_runs WHERE runId = ?');
export const getRunRow = (runId) => getRunStmt.get(runId) || null;

const aheadStmt = db.prepare(`SELECT count(*) n FROM swarm_runs WHERE status = 'queued' AND createdAt < ?`);
export const positionOf = (row) => (row.status === 'queued' ? aheadStmt.get(row.createdAt).n + 1 : 0);

export function runShape(r) {
  return {
    runId: r.runId, chatId: r.chatId, status: r.status, position: positionOf(r), partial: r.partial || '', error: r.error || null,
    userMessageId: r.userMessageId, createdAt: r.createdAt, startedAt: r.startedAt, finishedAt: r.finishedAt, usage: parse(r.usage, null),
  };
}

export function runFor(workspaceId, runId) {
  const row = getRunRow(runId);
  if (!row || row.workspaceId !== workspaceId) throw notFound('That run');
  return row;
}

export const queueCounts = () => {
  const rows = db.prepare(`SELECT status, count(*) n FROM swarm_runs WHERE status IN ('queued','running') GROUP BY status`).all();
  const of = (s) => rows.find((r) => r.status === s)?.n || 0;
  return { waiting: of('queued'), running: of('running') };
};

const openRuns = (column) => db.prepare(`SELECT count(*) n FROM swarm_runs WHERE ${column} = ? AND status IN ('queued','running')`);
const openByWorkspace = openRuns('workspaceId');
const openByAddress = openRuns('ipHash');

export function assertQueueRoom({ workspaceId, ipHash }) {
  const mine = openByWorkspace.get(workspaceId).n;
  if (mine >= LIMITS.maxQueued) {
    throw new SwarmError(429, 'QUEUE_LIMIT', `You already have ${mine} messages in progress. Wait for one to finish or stop it.`, { retryAfterMs: 10_000 });
  }
  // Keys are free, so the shared line is also divided by address.
  if (openByAddress.get(ipHash).n >= LIMITS.ipMaxQueued) {
    throw new SwarmError(429, 'QUEUE_LIMIT', 'Several messages from your network are already in progress. Wait for one to finish.', { retryAfterMs: 10_000 });
  }
  const { waiting, running } = queueCounts();
  if (waiting + running >= LIMITS.queueDepth) {
    throw new SwarmError(503, 'QUEUE_FULL', 'The agents have a long line right now. Try again in a minute.', { retryAfterMs: 60_000 });
  }
}

const createTx = db.transaction(({ who, chatId, text, imageUrl, docs }) => {
  assertQueueRoom(who);
  assertStorage();
  let chat;
  if (chatId) chat = chatFor(who, chatId);
  else {
    const { n } = db.prepare('SELECT count(*) n FROM chat_conversations WHERE workspaceId = ?').get(who.workspaceId);
    if (n >= LIMITS.chatsPerWorkspace) throw new SwarmError(400, 'VALIDATION', `This workspace is full (${LIMITS.chatsPerWorkspace} chats). Delete a few first.`);
    chat = createConversation({ title: titleFrom(text), model: 'swarm', provider: 'swarm' });
    db.prepare('UPDATE chat_conversations SET workspaceId = ? WHERE chatId = ?').run(who.workspaceId, chat.chatId);
  }

  const runId = `run_${randomUUID()}`;
  const message = appendMessage({
    chatId: chat.chatId, role: 'user', content: text || (docs.length ? 'See the attached document.' : 'See the attached image.'),
    imageUrl, docName: docs.map((d) => d.title).join(', ') || null,
  });
  db.prepare('UPDATE chat_messages SET runId = ? WHERE messageId = ?').run(runId, message.messageId);

  // Runs in one chat go one after another. This one goes to the queue now only
  // if nothing earlier is unfinished; otherwise finishRun() releases it.
  const busy = db.prepare(`SELECT 1 FROM swarm_runs WHERE chatId = ? AND status IN ('queued','running') LIMIT 1`).get(chat.chatId);
  const now = Date.now();
  db.prepare(`INSERT INTO swarm_runs (runId, workspaceId, ipHash, chatId, userMessageId, status, published, publishedAt, input, createdAt)
              VALUES (?, ?, ?, ?, ?, 'queued', ?, ?, ?, ?)`)
    .run(runId, who.workspaceId, who.ipHash, chat.chatId, message.messageId, busy ? 0 : 1, busy ? null : now,
      JSON.stringify({ imageUrl: imageUrl || null, docIds: docs.map((d) => d.docId) }), now);

  const row = getRunRow(runId);
  appendEvent(runId, 'run.queued', { position: positionOf(row) });
  return { chat: chatShape(getConversation(chat.chatId)), message: messageShape({ ...message, runId }), run: runShape(row), publish: !busy };
});
export const createRun = (args) => createTx.immediate(args);

// Who gets a free place: whoever has the fewest answers in the making, and then who waits longest. Of one chat only
// the run whose turn it is stands here, and one whose runner is gone stands here again.
// The time in the row was written by another process, whose clock can be a few ms ahead of this one. Without the slack a new
// run isn't there yet for the message about it, and waits a minute and a half for the next one.
const CLOCKS_MS = 250;
const nextStmt = db.prepare(`
  SELECT runId FROM swarm_runs r WHERE (status = 'queued' AND published = 1 AND publishedAt <= @now) OR (status = 'running' AND heartbeatAt < @dead)
   ORDER BY (SELECT count(*) FROM swarm_runs w WHERE w.status = 'running' AND w.heartbeatAt >= @dead AND w.ipHash = r.ipHash), createdAt LIMIT 1`);

// Claim a run for execution. With `any` the message only says that there is work, and which run it is
// gets decided here. Returns null when there is nothing to do: already finished, stopped while waiting,
// or another runner is alive on it. The broker redelivers when it loses a consumer, but that consumer
// (or the API) may still be working, so then the answer is "look again in waitMs".
//
// Each claim has a number of its own (attempt). What a runner says later counts only as long as its number
// stands there: one that was silent for too long, and has been replaced, changes nothing any more.
const claimTx = db.transaction((asked, { redelivered, any }) => {
  const now = Date.now(), named = getRunRow(asked), age = now - (named?.heartbeatAt || 0);
  if (named?.status === 'running' && age < RUN.aliveMs) {
    if (redelivered) return { waitMs: RUN.aliveMs - age + 500 };
    if (!any) return null;
  }
  const row = any ? getRunRow(nextStmt.get({ now: now + CLOCKS_MS, dead: now - RUN.aliveMs })?.runId) : named;
  if (!row || !['queued', 'running'].includes(row.status) || !row.published) return null;
  const { runId } = row;
  if (row.attempt - row.given >= RUN.maxAttempts) return { ...row, exhausted: true };
  db.prepare(`UPDATE swarm_runs SET status = 'running', attempt = attempt + 1, partial = '',
                startedAt = COALESCE(startedAt, ?), heartbeatAt = ? WHERE runId = ?`).run(now, now, runId);
  return getRunRow(runId);
});
export const claimRun = (runId, opts = {}) => claimTx.immediate(runId, opts);

// Also one that was put back into the line because it was silent goes on, as long as nobody else has begun.
const beatStmt = db.prepare(`UPDATE swarm_runs SET status = 'running', heartbeatAt = ?, partial = ? WHERE runId = ? AND attempt = ? AND status IN ('queued','running')`);
/** False: somebody else has this run, or nobody waits for it. */
export const heartbeat = (runId, attempt, partial) => beatStmt.run(Date.now(), partial, runId, attempt).changes > 0;

const stopStmt = db.prepare('SELECT stopRequested FROM swarm_runs WHERE runId = ?');
// A deleted chat takes its runs with it, which also means "stop".
export const stopRequested = (runId) => { const r = stopStmt.get(runId); return !r || !!r.stopRequested; };

// Put a run back in line without spending an attempt. Nobody takes it before `inMs` are over.
const releaseStmt = db.prepare(`UPDATE swarm_runs SET status = 'queued', given = given + 1, partial = '', publishedAt = ? WHERE runId = ? AND attempt = ? AND status = 'running'`);
export const releaseRun = (runId, attempt, inMs = 0) => releaseStmt.run(Date.now() + inMs, runId, attempt).changes > 0;

// It waits and no message about it is under way, so the next look sends one, not the one after a minute and a half.
const soonStmt = db.prepare("UPDATE swarm_runs SET publishedAt = 0 WHERE runId = ? AND status = 'queued' AND published = 1");
export const sendSoon = (runId) => soonStmt.run(runId);

// The next message goes out only when nothing else in the chat is in progress:
// stopping a waiting message must not start another beside the running one.
const busyInChat = db.prepare(`SELECT 1 FROM swarm_runs WHERE chatId = ? AND (status = 'running' OR (status = 'queued' AND published = 1)) LIMIT 1`);
const nextInChat = db.prepare(`SELECT runId FROM swarm_runs WHERE chatId = ? AND status = 'queued' AND published = 0 ORDER BY createdAt LIMIT 1`);
const releaseNext = (chatId) => {
  if (busyInChat.get(chatId)) return null;
  const next = nextInChat.get(chatId);
  if (!next) return null;
  db.prepare('UPDATE swarm_runs SET published = 1, publishedAt = ? WHERE runId = ?').run(Date.now(), next.runId);
  return next.runId;
};

// Close a run and, in the same transaction, release the next message waiting in
// the chat. Returns { message, next, event }, or null if it was already closed, or
// if `attempt` is not the one that has it any more.
const finishTx = db.transaction((runId, { status, content, imageUrl, error, errorCode, usage, elapsedMs }, attempt = null) => {
  const row = getRunRow(runId);
  if (!row || !['queued', 'running'].includes(row.status) || (attempt !== null && row.attempt !== attempt)) return null;
  if (status === 'done' && row.stopRequested) status = 'stopped';      // pressed after the last look at it: whoever did was told that it stops
  let message = null;
  if (content) {
    const saved = appendMessage({ chatId: row.chatId, role: 'assistant', content, imageUrl: imageUrl || null, model: 'swarm', provider: 'swarm', elapsedMs: elapsedMs ?? null });
    db.prepare('UPDATE chat_messages SET runId = ? WHERE messageId = ?').run(runId, saved.messageId);
    message = messageShape({ ...saved, runId });
  }
  db.prepare(`UPDATE swarm_runs SET status = ?, error = ?, errorCode = ?, usage = ?, partial = '', ipHash = NULL, finishedAt = ? WHERE runId = ?`)
    .run(status, error || null, errorCode || null, usage ? JSON.stringify(usage) : null, Date.now(), runId);
  const event = status === 'done' ? appendEvent(runId, 'run.done', { message, usage: usage || null })
    : status === 'stopped' ? appendEvent(runId, 'run.stopped', { message })
    : appendEvent(runId, 'run.failed', { message: error, code: errorCode || 'FAILED' });
  return { message, event, next: releaseNext(row.chatId) };
});
export const finishRun = (runId, result, attempt) => finishTx.immediate(runId, result, attempt);

// Stop: a waiting run closes at once, a running one is told to wind down.
const stopTx = db.transaction((workspaceId, runId) => {
  const row = runFor(workspaceId, runId);
  if (row.status === 'queued') return { closed: finishTx(runId, { status: 'stopped' }) };
  if (row.status === 'running') db.prepare('UPDATE swarm_runs SET stopRequested = 1 WHERE runId = ?').run(runId);
  return { closed: null };
});
export const stopRun = (workspaceId, runId) => stopTx.immediate(workspaceId, runId);

// ── Events ─────────────────────────────────────────────────────

const lastSeqStmt = db.prepare('SELECT max(seq) s FROM swarm_events WHERE runId = ?');
const insertEvent = db.prepare('INSERT INTO swarm_events (runId, seq, type, data, at) VALUES (?, ?, ?, ?, ?)');
const eventsStmt  = db.prepare('SELECT * FROM swarm_events WHERE runId = ? AND seq > ? ORDER BY seq');

const appendTx = db.transaction((runId, type, data) => {
  const seq = (lastSeqStmt.get(runId).s || 0) + 1;
  const at = Date.now();
  insertEvent.run(runId, seq, type, JSON.stringify(data), at);
  return { ...data, seq, type, at };
});
export function appendEvent(runId, type, data = {}) {
  return db.inTransaction ? appendTx(runId, type, data) : appendTx.immediate(runId, type, data);
}
export const eventsAfter = (runId, seq = 0) => eventsStmt.all(runId, seq).map((e) => ({ ...parse(e.data, {}), seq: e.seq, type: e.type, at: e.at }));

export const TERMINAL = new Set(['run.done', 'run.failed', 'run.stopped']);

// ── Housekeeping ───────────────────────────────────────────────

// Finds runs whose runner vanished, messages the broker lost, and chats whose
// next message was never released. Returns run ids to publish again.
const sweepTx = db.transaction((now) => {
  const publish = [];
  const closed = [];
  const close = (runId, message, code) => {
    const r = finishTx(runId, { status: 'failed', error: message, errorCode: code });
    if (r?.event) closed.push({ runId, event: r.event });
    if (r?.next) publish.push(r.next);
  };

  for (const r of db.prepare(`SELECT * FROM swarm_runs WHERE status = 'running' AND heartbeatAt < ?`).all(now - RUN.staleMs)) {
    if (r.stopRequested) { const c = finishTx(r.runId, { status: 'stopped' }); if (c?.event) closed.push({ runId: r.runId, event: c.event }); if (c?.next) publish.push(c.next); }
    else if (r.attempt - r.given >= RUN.maxAttempts) close(r.runId, 'This one kept getting interrupted. Please send it again.', 'INTERRUPTED');
    else {
      db.prepare(`UPDATE swarm_runs SET status = 'queued', publishedAt = ? WHERE runId = ?`).run(now, r.runId);
      publish.push(r.runId);
    }
  }
  for (const r of db.prepare(`SELECT * FROM swarm_runs WHERE status = 'queued' AND createdAt < ?`).all(now - RUN.queueTimeoutMs)) {
    close(r.runId, 'The agents were too busy to get to this. Please try again later.', 'QUEUE_TIMEOUT');
  }
  // Publishing again is harmless: claimRun() ignores a run that is already taken.
  for (const r of db.prepare(`SELECT runId FROM swarm_runs WHERE status = 'queued' AND published = 1 AND publishedAt < ?`).all(now - 2 * RUN.staleMs)) {
    db.prepare('UPDATE swarm_runs SET publishedAt = ? WHERE runId = ?').run(now, r.runId);
    publish.push(r.runId);
  }
  for (const c of db.prepare(`SELECT DISTINCT chatId FROM swarm_runs q WHERE status = 'queued' AND published = 0
        AND NOT EXISTS (SELECT 1 FROM swarm_runs b WHERE b.chatId = q.chatId AND (b.status = 'running' OR (b.status = 'queued' AND b.published = 1)))`).all()) {
    const next = releaseNext(c.chatId);
    if (next) publish.push(next);
  }
  return { publish: [...new Set(publish)], closed };
});
export const sweepRuns = (now = Date.now()) => sweepTx.immediate(now);

const DAY = 86_400_000;
// Runs every ten minutes. A thread looks for what is old, and a few at a time go. Traces are kept for 30 days; the answers stay in the chat.
// Notes and documents stay too, except in a workspace that never had a chat and
// has not been touched for months: those are leftovers of scripts.
const OLD = `SELECT runId FROM swarm_runs r WHERE finishedAt < ? AND EXISTS (SELECT 1 FROM swarm_events e WHERE e.runId = r.runId) LIMIT 50`;
const IDLE = `
  SELECT workspaceId FROM (SELECT workspaceId, updatedAt FROM swarm_documents UNION ALL SELECT workspaceId, updatedAt FROM swarm_memories) w
   GROUP BY workspaceId HAVING max(updatedAt) < ? AND NOT EXISTS (SELECT 1 FROM chat_conversations c WHERE c.workspaceId = w.workspaceId) LIMIT 20`;
const pruneTx = db.transaction((runs, workspaces, before) => {
  let events = 0;
  for (const { runId } of runs) events += db.prepare('DELETE FROM swarm_events WHERE runId = ?').run(runId).changes;
  // Somebody may have come back to one while the thread was looking.
  const back = db.prepare(`SELECT 1 FROM swarm_documents WHERE workspaceId = @id AND updatedAt >= @before UNION ALL SELECT 1 FROM swarm_memories WHERE workspaceId = @id AND updatedAt >= @before
    UNION ALL SELECT 1 FROM chat_conversations WHERE workspaceId = @id LIMIT 1`);
  const idle = workspaces.filter(({ workspaceId: id }) => !back.get({ id, before }));
  for (const { workspaceId } of idle) {
    for (const [table, fts] of [['swarm_documents', 'swarm_doc_fts'], ['swarm_memories', 'swarm_memory_fts']]) {
      db.prepare(`DELETE FROM ${fts} WHERE rowid IN (SELECT id FROM ${table} WHERE workspaceId = ?)`).run(workspaceId);
      db.prepare(`DELETE FROM ${table} WHERE workspaceId = ?`).run(workspaceId);
    }
  }
  return { events, workspaces: idle.length };
});
export async function pruneOld(now = Date.now()) {
  const before = now - LIMITS.idleDays * DAY, [runs, workspaces] = await look([OLD, [now - 30 * DAY]], [IDLE, [before]]);
  return pruneTx.immediate(runs, workspaces, before);
}
