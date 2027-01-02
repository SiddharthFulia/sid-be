// The log of one order as its page gets it: { state, lines, end }. What messages.js has written down, and for the lines
// with a table of their own what stands in it.

import { linesOf, plain } from './log.js';
import { LANES } from './lanes.js';
import { messageOf } from './messages.js';
import { OTHERS, rowOf, rowsOf } from './others.js';
import { ask } from './table.js';

const OVER = new Set(['finished', 'failed', 'stopped']);
const waits = (n) => (n === 0 ? 'It is next.' : n === 1 ? 'One is before it.' : `${n} are before it.`);

function written(m, from) {
  const before = m.state === 'queued' ? ask("SELECT count(*) AS n FROM messages WHERE queue = ? AND state = 'queued' AND queued_at < ?").get(m.queue, m.queued_at).n : null;
  const lines = linesOf(m.id, from).map(({ at, part, ...l }) => ({ ...l, at: new Date(at).toISOString(), ...(part !== null && { part }) })), last = lines.at(-1);
  // How many are before it changes while it waits, so that is counted when somebody looks.
  if (before !== null && last?.step === 'line') Object.assign(last, { before, say: waits(before) });
  return { state: m.state, lines, end: OVER.has(m.state) };
}
/** From the times in its row. Each step has its number, whenever it comes. */
function told(r, from) {
  const before = r.state === 'queued' && OTHERS[r.queue].inTurn !== false ? rowsOf(r.queue, 'queued', { at: r.queuedAt - 1, limit: 1000 }).length : null, server = OTHERS[r.queue]?.where !== 'PC';
  const at = (ms) => new Date(ms ?? r.queuedAt).toISOString(), lines = [{ n: 1, at: at(r.queuedAt), step: 'received', say: 'Your order has arrived.' }];
  if (r.state === 'queued') lines.push({ n: 2, at: at(r.queuedAt), step: 'line', ...(before === null ? { say: 'It waits for its turn.' } : { say: waits(before), before }) });
  if (r.startedAt || r.state === 'processing') lines.push({ n: 3, at: at(r.startedAt), step: 'taken', say: `The ${server ? 'server' : 'PC'} has begun${r.attempt > 1 ? ' anew' : ''}.` });
  if (r.state === 'processing' && r.part > 0) lines.push({ n: 4, at: at(r.startedAt), step: 'work', say: 'The work goes on.', part: Math.min(1, Math.round(r.part * 100) / 100) });
  if (OVER.has(r.state)) lines.push({ n: 5, at: at(r.finishedAt), step: r.state, say: { finished: 'It is ready.', failed: plain(r.error) || 'It did not work out.', stopped: 'It was stopped.' }[r.state] });
  return { state: r.state, lines: lines.filter((l) => l.n >= from), end: OVER.has(r.state) };
}
/** From line `from` on, with it: the last one may have gone on since. Null: nothing is known of such an order. */
export function story(queue, key, from = 0) {
  if (Object.hasOwn(OTHERS, queue)) { const r = rowOf(queue, key); return r && told(r, from); }
  const m = Object.hasOwn(LANES, queue) && messageOf(queue, key);
  return m ? written(m, from) : null;
}

// ── While somebody reads along ──────────────────────────────────

const readers = new Set();
let timer = null;
function tell(r) {
  const now = story(r.queue, r.key, r.last);
  if (!now) return r.fn({ state: 'stopped', lines: [], end: true });
  const lines = now.lines.filter((l) => l.n > r.last || JSON.stringify(l) !== r.seen), last = now.lines.at(-1);
  if (last) { r.last = last.n; r.seen = JSON.stringify(last); }
  if (lines.length || now.state !== r.state || now.end) { r.state = now.state; r.fn({ ...now, lines }); }
  return now.end;
}
/** fn gets everything from line `from` on, then what is new, once a second at most. After `end` nothing comes any more. Gives back how to stop. */
export function follow(queue, key, from, fn) {
  const r = { queue, key, fn, last: from, seen: null, state: null }, stop = () => { readers.delete(r); if (!readers.size) { clearInterval(timer); timer = null; } };
  readers.add(r);
  timer ??= setInterval(() => { for (const one of [...readers]) try { tell(one); } catch { /* the next second may know it */ } }, 1000);
  tell(r);
  return stop;
}
