// Which programs of the PC are there, and what each of them holds. An order at work that nobody has any more goes back into
// the line long before its time is over (holdMs in lanes.js):
//
//   its program doesn't name it any more   two lists in a row without it: that program ended and came back under its name
//   its program is silent                  not a word for QUEUE_SILENT_MS, while somebody else is heard. If nobody is, the way
//                                          here is cut or the PC is off, and nobody could take the order
//
// Only the times of this server count. `after` in a sign is the `now` of the last answer its program had read, so it says what
// that program can have known when it wrote its list. README.md, "A program that is gone", has the rules in words.
// All of this stands in the memory of the API. After its start it is counted anew, which only makes an order wait longer.

import { laneOf } from './lanes.js';
import { ask } from './table.js';

const SILENT_MS = Number(process.env.QUEUE_SILENT_MS ?? 300_000), GAP_MS = SILENT_MS / 2;
const programs = new Map();         // name → { heard, signed }: its last word, and its last sign of life with this name in it
const orders = new Map();           // id of a message → { attempt, asked, without, times, at, after, sure }: when it was claimed last, whether a list came without it since, how often that was so when it was claimed again, and the first list without it
let last = -Infinity, from = 0;     // the last word of anybody, and since when there are words without a gap

/** This program has said something. */
export function word(name, now = Date.now()) {
  if (now - last > GAP_MS) from = now;
  last = now;
  const p = programs.get(name);
  if (p) p.heard = now;
}
/**
 * It asked for an order that it has already. What its lists said before that is no longer true. Gives how often its program ended with
 * this attempt: a list without the order came since it was claimed last. Who hears badly, or begins again after a cut line, names it all the time.
 */
export function askedAgain(id, attempt) {
  const was = orders.get(id), times = was?.attempt === attempt ? (was.times ?? 0) + (was.without ? 1 : 0) : 0;
  orders.set(id, { attempt, asked: Date.now(), times });
  return times;
}

/** [{ queue, jobId }] as a set, or null when that is no list, or when something in it can't be understood. */
function read(holds, after) {
  if (!Array.isArray(holds) || !Number.isFinite(after)) return null;
  const all = holds.map((h) => (laneOf(h?.queue) && ['string', 'number'].includes(typeof h.jobId) ? `${laneOf(h.queue)} ${h.jobId}` : null));
  return all.includes(null) ? null : new Set(all);
}
const AT_WORK = "SELECT id, queue, key, attempt, worker, started_at FROM messages WHERE state = 'processing' AND until > 0 AND worker IS NOT NULL";
/** A sign of life. Gives what is answered: { now, holds }, and holds is null when it came without a list. */
export function sign(name, holds, after) {
  const now = Date.now(), has = read(holds, after);
  programs.set(name, { heard: now, signed: now });
  word(name, now);
  if (has) for (const m of ask(`${AT_WORK} AND worker = ?`)?.all(name) ?? []) {
    const was = orders.get(m.id), o = was?.attempt === m.attempt ? was : { attempt: m.attempt, asked: m.started_at };
    orders.set(m.id, o);
    if (has.has(`${m.queue} ${m.key}`)) { o.at = null; o.sure = false; continue; }
    o.without = true;                                     // whatever `after` says: the first list of a program that has just begun knows no time yet
    if (!o.at) { if (after > o.asked) { o.at = now; o.after = after; } }
    else if (after >= o.at && after > o.after) o.sure = true;
  }
  return { now, holds: has?.size ?? null };
}

/** The orders at work that nobody has any more: [{ id, queue, attempt, sure }]. `sure`: their program says so itself. */
export function goneOnes(now = Date.now()) {
  const all = ask(AT_WORK)?.all() ?? [], ids = new Set(all.map((m) => m.id));
  for (const id of orders.keys()) if (!ids.has(id)) orders.delete(id);
  const silent = (m, p) => p && now - last <= GAP_MS && now - Math.max(p.heard, from) > SILENT_MS
    && p.signed >= m.started_at - GAP_MS;                // going back to an older program, the same name gives no signs any more
  return all.map((m) => ({ id: m.id, queue: m.queue, attempt: m.attempt, sure: orders.get(m.id)?.attempt === m.attempt && !!orders.get(m.id).sure, silent: silent(m, programs.get(m.worker)) }))
    .filter((m) => m.sure || m.silent);
}
