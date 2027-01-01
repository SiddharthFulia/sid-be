// The rules of a message, in one place for every line (lanes.js). README.md tells them in words.
//
// The row of the job and the row of its message change in one transaction. Where they differ, a version without
// this table was running in between, and the job's own row is believed: follow().

import { db } from '../aiVideo/db.js';
import { LANES } from './lanes.js';
import { note, plain } from './log.js';
import { askedAgain, word } from './programs.js';
import { ask, table } from './table.js';

/** So long a message may be on its way before it is sent once more. */
export const SEND_MS = Number(process.env.ORDERS_AGAIN_MS ?? 15_000);
export const INTERRUPTED = 'This was begun several times and never came to an end, so it was given up. Please order it again.';
const OVER = new Set(['finished', 'failed', 'stopped']);

const rowOf = (queue, key) => ask('SELECT * FROM messages WHERE queue = ? AND key = ?')?.get(queue, key) ?? null;
export const messageOf = (queue, key) => rowOf(queue, String(key));
/** One step, and the lock to write from its beginning: two that read the same and then write is what goes wrong otherwise. */
const step = (fn) => { const tx = db.transaction(fn); return (...args) => (db.inTransaction ? tx(...args) : tx.immediate(...args)); };

// What the log says when nobody has said it better.
const who = (lane) => `The ${lane.where}`;
const SAY = {
  queued: () => 'It goes back into the line.',
  processing: (lane, m) => `${who(lane)} has begun${m.attempt > 1 ? ' anew' : ''}.`,
  finished: () => 'It is ready.',
  failed: (lane) => `It did not work out on ${who(lane).replace('The', 'the')}.`,       // the exact words are for the owner
  stopped: () => 'It was stopped.',
};
const STEP = { queued: 'again', processing: 'taken' };
function tell(m, say) {
  note(m.id, STEP[m.state] ?? m.state, say ?? SAY[m.state](LANES[m.queue], m));
  if (m.state === 'queued') note(m.id, 'line', 'It went into the line.');
}
const received = (m) => { note(m.id, 'received', 'Your order has arrived.'); if (m.state === 'queued') note(m.id, 'line', 'It went into the line.'); else tell(m); };

/** `say`: what the log says about it when the state is another one now. */
function set(m, patch, say) {
  const all = { ...m, ...patch };
  ask(`UPDATE messages SET state = @state, attempt = @attempt, most = @most, open = @open, worker = @worker, queued_at = @queued_at, started_at = @started_at,
    finished_at = @finished_at, until = @until, due = @due, error = @error, body = @body WHERE id = @id`).run(all);
  if (all.state !== m.state) tell(all, say);
  return all;
}
const waiting = (m, lane, now) => ({ state: 'queued', open: 0, worker: null, until: null, started_at: null, finished_at: null, due: lane.again ? now : null, error: null,
  ...(OVER.has(m.state) ? { most: m.attempt + lane.attempts, queued_at: now } : { most: Math.max(m.most, m.attempt + 1) }) });
const ended = (m, state, error, now, lane) => ({ state, until: null, due: null, finished_at: now, error: error && plain(error), ...(lane.keeps && state === 'finished' && { body: null }) });
const begun = (m, lane, worker, now) => ({ state: 'processing', attempt: m.attempt + 1, open: 1, worker, started_at: now, finished_at: null, until: now + lane.holdMs, due: null, error: null });

function insert(queue, key, { state = 'queued', body = null, due = null, now }) {
  const lane = LANES[queue], begins = state === 'processing';
  ask(`INSERT INTO messages (queue, key, state, attempt, most, open, queued_at, started_at, finished_at, until, due, body)
    VALUES (@queue, @key, @state, @attempt, @most, @attempt, @now, @from, @to, @until, @due, @body)`).run({
    queue, key, state, attempt: begins ? 1 : 0, most: lane.attempts + (begins ? 1 : 0), now, from: begins ? now : null, to: OVER.has(state) ? now : null,
    until: begins ? now + lane.holdMs : null, due, body: body && JSON.stringify(body),
  });
  const m = rowOf(queue, key);
  if (!OVER.has(state)) received(m);
  return m;
}

/** The message as the job's own row says it is. Null: there is no such job, or it was not ordered. In a step of the caller. */
function follow(queue, key, now) {
  const lane = LANES[queue], m = rowOf(queue, key);
  if (!lane.own) return m;
  const own = lane.own(key);
  if (!own) { if (m && !OVER.has(m.state)) set(m, ended(m, 'stopped', null, now, lane)); return null; }
  if (!m && lane.ours && !lane.ours(key)) return null;
  if (!m) return insert(queue, key, { state: own, now, due: own === 'queued' && lane.again ? now : null, body: own === 'queued' ? lane.body(key) : null });
  if (m.state === own || (m.state === 'stopped' && own === 'failed')) return m;
  if (own === 'queued') return set(m, { ...waiting(m, lane, now), body: m.body ?? (lane.body(key) && JSON.stringify(lane.body(key))) });
  if (own === 'processing') return set(m, { ...begun(m, lane, null, now), most: Math.max(m.most, m.attempt + 1) });
  return set(m, { ...ended(m, own, null, now, lane), open: 0 });
}

// ── In the line ─────────────────────────────────────────────────

/** Into the line, in the same step as the job itself if the caller has one open. What waits or is worked on already stays as it is. `due` stands until the broker has it. */
export const put = step((queue, key, body = null, { due } = {}) => {
  if (!table()) return null;
  const now = Date.now(), lane = LANES[queue], k = String(key), m = rowOf(queue, k), at = due ?? now + SEND_MS;
  if (!m) return insert(queue, k, { body, due: at, now });
  return OVER.has(m.state) ? set(m, { ...waiting(m, lane, now), body: body && JSON.stringify(body), due: at }, 'It was ordered once more.') : m;
});

/** The broker has it. */
export const isSent = (queue, key) => { ask("UPDATE messages SET due = NULL WHERE queue = ? AND key = ? AND state = 'queued'")?.run(queue, String(key)); };
/** Out of the line without a word: whoever ordered it was told that it did not work out. */
export const forget = (queue, key) => { ask("DELETE FROM messages WHERE queue = ? AND key = ? AND state = 'queued'")?.run(queue, String(key)); };

// ── Somebody works on it ────────────────────────────────────────

/**
 * Who asks for a message. `worker`: its name, if it has one.
 *   { claim: 'taken', attempt, until }   it is theirs from now on
 *   { claim: 'yours', attempt, until, times, anew }   it was theirs already, the same attempt. Its time does not begin anew with that.
 *                                        `times`: how often their program ended in the middle of it. `anew`: and did it just now? See noEnd()
 *   { claim: 'drop', why }               it is over, or somebody else has it
 *   null                                 there is no such job. undefined: nobody can claim anything yet
 */
export const claim = step((queue, key, worker = null) => {
  if (!table()) return undefined;
  if (worker) word(worker);
  const now = Date.now(), lane = LANES[queue], k = String(key), m = follow(queue, k, now), who = { queue, key: k, worker, now, until: now + lane.holdMs };
  if (!m) return null;
  const mine = worker && ask(`SELECT id, attempt, until FROM messages WHERE queue = @queue AND key = @key AND worker = @worker AND state = 'processing' AND until >= @now`).get(who);
  // The one line that decides. Two can't both change the row, and who has changed none has nothing.
  const got = mine || ask(`UPDATE messages SET state = 'processing', attempt = attempt + 1, open = 1, worker = @worker, started_at = @now, finished_at = NULL, until = @until, due = NULL, error = NULL
    WHERE queue = @queue AND key = @key AND attempt < most AND (state = 'queued' OR (state = 'processing' AND (worker IS NULL OR until < @now))) RETURNING attempt, until`).get(who);
  if (!got) return { claim: 'drop', why: OVER.has(m.state) ? m.state : 'other' };
  const said = { attempt: got.attempt, until: got.until };
  if (mine) return { claim: 'yours', ...said, ...askedAgain(mine.id, mine.attempt) };
  lane.begin?.(k, worker); tell(rowOf(queue, k));
  return { claim: 'taken', ...said };
});

/** What this worker has by its name, the oldest first. */
export const heldBy = (queue, worker) => (ask("SELECT key FROM messages WHERE queue = ? AND state = 'processing' AND worker = ? AND until >= ? ORDER BY started_at")?.all(queue, worker, Date.now()) ?? []).map((m) => m.key);

/** May this attempt still say something? An older program names none: it counts as long as nobody has claimed the message by name. */
const counts = (m, attempt) => (attempt === null ? m.worker === null : m.attempt === attempt);

/** Does the word of this attempt count? `no`: it doesn't, and that is the answer. `m`: its message. */
function mayEnd(queue, k, attempt, state, now) {
  const lane = LANES[queue], before = lane.own?.(k);
  if (lane.own && !before) return { no: { taken: false, row: null, there: false } };
  if (before === 'finished' || before === 'stopped') return { no: { taken: false, row: null, there: true } };
  const m = table() && follow(queue, k, now);
  if (m && (m.state === 'finished' || m.state === 'stopped' || !counts(m, attempt) || (state !== 'finished' && attempt !== null && !m.open))) return { no: { taken: false, row: null, there: true } };
  return { m };
}

/**
 * How it ended. `write` changes the job's own row in the same step, and is only called when the word of this attempt counts.
 *   state   'finished' | 'failed' | 'queued' (back into the line for another attempt, after `inMs`)
 *   error   what went wrong, for everybody to read
 * A result counts as long as nobody has begun anew, a failure only once and only from who is at work.
 */
export const settle = step((queue, key, { attempt = null, state, error = null, inMs = 0 }, write = () => null) => {
  const now = Date.now(), lane = LANES[queue], k = String(key), { no, m } = mayEnd(queue, k, attempt, state, now);
  if (no) return no;
  const row = write();
  if (m) set(m, state === 'queued' ? { ...waiting(m, lane, now), due: lane.again ? now + inMs : null, error: error && plain(error) } : { ...ended(m, state, error, now, lane), open: 0 }, state === 'queued' ? 'That did not work out. It is tried again.' : undefined);
  return { taken: true, row, there: true };
});
const asks = step((queue, k, attempt) => mayEnd(queue, k, attempt, 'finished', Date.now()));
const follows = step((queue, k) => table() && follow(queue, k, Date.now()));
/**
 * The same for a result so large that a thread writes it, a 3D model, while others are answered. So the message changes a moment
 * after the job's row, and believes it. `write` gives the row, or null when the job was over or gone by then.
 */
export async function settleLarge(queue, key, attempt, write) {
  const k = String(key), { no } = asks(queue, k, attempt);
  if (no) return no;
  const row = await write();
  if (!row) return { taken: false, row, there: LANES[queue].own(k) !== null };
  follows(queue, k);
  return { taken: true, row, there: true };
}

/** A sign of life. `say` and `part`: what it says it does, and how far that is, 0 to 1. False: nobody waits for this work any more, and `write` was not called. */
export const alive = step((queue, key, attempt = null, write = () => {}, { say, part } = {}) => {
  const now = Date.now(), lane = LANES[queue], k = String(key), m = table() && follow(queue, k, now);
  if (!m) { const own = lane.own?.(k); if (own !== 'queued' && own !== 'processing') return false; if (own === 'queued') lane.begin(k, null); write(); return true; }
  if (OVER.has(m.state) || !counts(m, attempt) || (attempt !== null && !m.open)) return false;
  if (m.worker) word(m.worker);
  if (m.state === 'queued') { set(m, attempt === null ? begun(m, lane, null, now) : { state: 'processing', started_at: m.started_at ?? now, until: now + lane.holdMs, due: null }, attempt === null ? undefined : `${who(lane)} is still at it.`); lane.begin?.(k, null); }
  else ask('UPDATE messages SET until = ? WHERE id = ?').run(now + lane.holdMs, m.id);
  write();
  if (say) note(m.id, 'work', say, { part: part >= 0 && part <= 1 ? part : null });
  return true;
});

/** Given back by who has it, in a restart for example. That costs no attempt. */
export const giveBack = step((queue, key, attempt, worker = null) => {
  const m = table() && rowOf(queue, String(key)), lane = LANES[queue];
  if (!m || m.state !== 'processing' || m.attempt !== attempt || (worker && m.worker !== worker)) return false;
  set(m, { ...waiting(m, lane, Date.now()), most: m.most + 1, due: null }, `${who(lane)} had to stop and gave it back. It goes back into the line.`);
  lane.back?.(m.key);
  return true;
});

// ── The owner ───────────────────────────────────────────────────

const TAKEN_OUT = 'The owner of this site took this out of the line.';
const byId = (id) => ask('SELECT * FROM messages WHERE id = ?')?.get(id) ?? null;
const AGAIN = new Set(['failed', 'stopped']), OUT = new Set(['queued', 'processing']);
export const can = (m) => (AGAIN.has(m.state) && (m.body || LANES[m.queue].body?.(m.key)) ? ['again'] : OUT.has(m.state) ? ['out'] : []);
/** One that failed or was taken out goes into the line once more. Gives the message, null: there is none, false: not now. */
export const again = step((id) => {
  const was = byId(id), m = was && follow(was.queue, was.key, Date.now()), lane = was && LANES[was.queue];
  if (!was || (!m && lane.own)) return null;
  if (!can(m)[0] || can(m)[0] !== 'again') return false;
  (lane.anew ?? lane.back)?.(m.key);
  return set(m, { ...waiting(m, lane, Date.now()), body: m.body ?? JSON.stringify(lane.body(m.key)) }, 'The owner of this site has put it into the line once more.');
});
const takeOut = (m, lane) => { lane.fail?.(m.key, TAKEN_OUT); return set(m, { ...ended(m, 'stopped', TAKEN_OUT, Date.now(), lane), open: 0 }, TAKEN_OUT); };
/** Nobody begins it any more, and who works on it is not listened to any more. */
export const out = step((id) => {
  const was = byId(id), m = was && follow(was.queue, was.key, Date.now()), lane = was && LANES[was.queue];
  if (!was || (!m && lane.own)) return null;
  if (!OUT.has(m.state)) return false;
  return takeOut(m, lane);
});
/** Every one of a line that waits, all of them or none. What somebody works on stays with them. `fits(body)`: only these. Gives their keys. */
export const allOut = step((queue, fits = () => true) => {
  if (!table()) return [];
  const lane = LANES[queue];
  for (const key of alone(queue, -1)) follow(queue, key, Date.now());
  return ask("SELECT key FROM messages WHERE queue = ? AND state = 'queued' ORDER BY queued_at").pluck().all(queue).filter((key) => {
    const m = follow(queue, key, Date.now());
    return m?.state === 'queued' && fits(m.body && JSON.parse(m.body)) && takeOut(m, lane);
  });
});

// ── The look at what is late ────────────────────────────────────

const lateOne = step((id, why, free = false) => {
  const now = Date.now(), was = ask('SELECT * FROM messages WHERE id = ?').get(id), m = was && follow(was.queue, was.key, now), lane = was && LANES[was.queue];
  if (!m || m.state !== 'processing' || m.until > now) return null;
  // `open` stays: as long as nobody has begun anew, the result of whoever was so slow still counts.
  if (m.attempt < m.most || free) { set(m, { state: 'queued', most: free ? m.most + 1 : m.most, until: null, started_at: null, due: lane.again ? now : null }, `${why ?? `Nothing was heard from ${who(lane).replace('The', 'the')} for a long time.`} It goes back into the line.`); lane.back?.(m.key); if (free) lane.free?.(m.key); return null; }
  set(m, ended(m, 'failed', INTERRUPTED, now, lane), INTERRUPTED);
  lane.fail?.(m.key, INTERRUPTED);
  return { queue: m.queue, key: m.key };
});
/** As if its time were over. Gives the message if this was the last attempt, and it was given up. */
const cut = (m, why, free) => { ask('UPDATE messages SET until = 0 WHERE id = ?').run(m.id); return lateOne(m.id, why, free); };
/** Whoever has it begins it again and again. */
export const noEnd = step((queue, key) => {
  const m = rowOf(queue, key);
  return m?.state === 'processing' ? cut(m, `${who(LANES[queue])} has begun it several times and never came to its end.`) : null;
});
/**
 * Nobody has it any more (programs.js). Silence alone never lets an order fail: without an attempt left it stays until its time is over.
 * One that never arrived costs no attempt. Not for ever: a program that leaves out what it has looks the same. After that it has its usual attempts.
 */
const FREE = 20;
export const gone = step(({ id, attempt, sure, never }) => {
  const m = ask('SELECT * FROM messages WHERE id = ?').get(id);
  if (m?.state !== 'processing' || m.attempt !== attempt || (!sure && m.attempt >= m.most)) return null;
  if (never && m.attempt <= FREE) return cut(m, `${who(LANES[m.queue])} never heard that it was its turn.`, true);
  return cut(m, sure ? `${who(LANES[m.queue])} has begun anew and does not have it any more.` : `Nothing was heard from ${who(LANES[m.queue]).replace('The', 'the')} for some minutes.`);
});
/** Those whose time is over: back into the line, or given up. Gives the ones that were given up. */
export function late(now = Date.now()) {
  const ids = ask("SELECT id FROM messages WHERE state = 'processing' AND until < ? ORDER BY until LIMIT 50")?.all(now) ?? [];
  return ids.map(({ id }) => lateOne(id)).filter(Boolean);
}

/** What has to be sent now: [{ queue, key }]. Ask stillWaits() right before each, one that was sent meanwhile is not sent again. */
export const toSend = (now = Date.now()) => ask('SELECT queue, key FROM messages WHERE due <= ? ORDER BY due, id LIMIT 200')?.all(now) ?? [];
/** The parcel, or null. What nobody waits for any more is over with that. */
export const stillWaits = step((queue, key) => {
  const m = follow(queue, key, Date.now());
  if (m?.state !== 'queued' || m.due === null) return null;
  return parcel(m);
});
/** The same bytes each time it is sent, so that who has it already can tell. After another attempt it is a new one. */
export const parcel = (m) => ({ queue: m.queue, key: m.key, body: m.body && JSON.parse(m.body), at: m.queued_at + m.attempt });

/** Jobs that wait and have no message: ordered by a version without this table, or before it was there. */
export function adopt() {
  if (!table()) return 0;
  let n = 0;
  for (const queue of Object.keys(LANES)) for (const key of alone(queue, 50)) { adoptOne(queue, key); n += 1; }
  return n;
}
const ID = { video: 'videoId', image: 'imageId', download: 'id', lipsync: 'jobId', audio: 'jobId', mesh: 'jobId', deepfake: 'jobId', room: 'jobId' };
const alone = (queue, most) => (LANES[queue].orphans ? ask(`${LANES[queue].orphans} AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.queue = '${queue}' AND m.key = CAST(t.${ID[queue]} AS TEXT)) LIMIT ${most}`).pluck().all() : []);
const adoptOne = step((queue, key) => follow(queue, key, Date.now()));

const KEEP_MS = 14 * 86_400_000;
/** Two weeks after its end a message goes. A few at a time. */
export function clear(now = Date.now()) {
  let n = 0;
  for (const queue of Object.keys(LANES)) n += ask('DELETE FROM messages WHERE id IN (SELECT id FROM messages WHERE queue = ? AND finished_at < ? LIMIT 200)')?.run(queue, now - KEEP_MS).changes ?? 0;
  return n;
}
