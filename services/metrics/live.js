// What the server does right now: how often every endpoint was asked in the last
// 60 minutes, how often that went wrong and how long it took. For Settings, APIs.
//
// Kept in memory only, and there is no line for a single request: an endpoint has one
// number for every minute, and one for every second of the last five minutes. Only the
// API answers requests (the other processes take their work from queues and the rooms
// have their own figures), so the memory of this one process is all there is to count.
// After a restart it begins at zero, and `since` says when that was. What happened
// before is in the table api_metrics, by the hour.

import { UNKNOWN } from '../apiCatalog/names.js';

const MINUTES = 60, SECONDS = 300;
const MOST = 600;                    // endpoints. There are about 350; more would be a mistake somewhere
const FULL = 52 * 1024;              // bytes for the list of endpoints, so that the whole answer stays under 60 KB
const CURVES = 4 * 1024;             // of them for the minutes of the busiest ones, however many endpoints there are

const ELSE = `ANY ${UNKNOWN}`;       // addresses that aren't there, whatever was wanted of them

const since = Date.now();

/** Numbers for the last `size` pieces of time. A place is emptied when its turn comes again. */
class Ring {
  constructor(size, ...rows) {
    this.size = size;
    this.at = new Uint32Array(size);
    for (const row of rows) this[row] = new Uint32Array(size);
    this.rows = rows;
  }

  /** The place for this moment. */
  place(moment) {
    const i = moment % this.size;
    if (this.at[i] !== moment) { this.at[i] = moment; for (const row of this.rows) this[row][i] = 0; }
    return i;
  }

  /** The last `many` numbers of a row, oldest first. */
  last(row, now, many = this.size) {
    return Array.from({ length: many }, (_, n) => { const moment = now - many + 1 + n, i = moment % this.size; return this.at[i] === moment ? this[row][i] : 0; });
  }
}
const count = () => ({ minutes: new Ring(MINUTES, 'calls', 'errors', 'timed', 'sum', 'max'), seconds: new Ring(SECONDS, 'calls') });

const known = new Map();             // 'GET /api/health' -> its numbers
const total = (list) => list.reduce((a, b) => a + b, 0);

/** One answer. `ms`: null when the time says nothing, as for a stream that stays open. */
export function counted(method, endpoint, status, ms, now = Date.now()) {
  let key = endpoint === UNKNOWN ? ELSE : `${method === 'HEAD' ? 'GET' : method} ${endpoint}`;
  if (known.size >= MOST && !known.has(key)) key = ELSE;
  let one = known.get(key);
  if (!one) known.set(key, one = count());
  const { minutes, seconds } = one, i = minutes.place(Math.floor(now / 60_000));
  minutes.calls[i] += 1;
  if (status >= 400) minutes.errors[i] += 1;
  if (ms !== null) { minutes.timed[i] += 1; minutes.sum[i] += ms; if (ms > minutes.max[i]) minutes.max[i] = ms; }
  seconds.calls[seconds.place(Math.floor(now / 1000))] += 1;
}

/** For the tests. */
export const forget = () => known.clear();

/**
 * `sectionOf(endpoint, method)`: the id of its section. `sections`: all of them, in order. `owner`: the
 * one that is not use by visitors; the minutes of all together leave it out.
 */
export function live({ sections, sectionOf, owner }, now = Date.now()) {
  const minute = Math.floor(now / 60_000), second = Math.floor(now / 1000);
  const all = { calls: Array(MINUTES).fill(0), errors: Array(MINUTES).fill(0) };
  const sums = new Map(sections.map((id) => [id, { id, calls1: 0, calls5: 0, calls60: 0, errors60: 0 }]));
  const rows = [];
  for (const [key, { minutes, seconds }] of known) {
    const calls = minutes.last('calls', minute), calls60 = total(calls);
    if (!calls60) continue;
    const [method, endpoint] = key.split(' '), errors = minutes.last('errors', minute), timed = total(minutes.last('timed', minute));
    const row = {
      endpoint, method, calls1: total(seconds.last('calls', second, 60)), calls5: total(seconds.last('calls', second)), calls60, errors60: total(errors),
      avgMs: timed ? Math.round(total(minutes.last('sum', minute)) / timed) : null, maxMs: timed ? Math.max(...minutes.last('max', minute)) : null,
    };
    rows.push({ row, calls });
    const section = sectionOf(endpoint, method), sum = sums.get(section);
    if (sum) for (const what of ['calls1', 'calls5', 'calls60', 'errors60']) sum[what] += row[what];
    if (section !== owner) for (let i = 0; i < MINUTES; i++) { all.calls[i] += calls[i]; all.errors[i] += errors[i]; }
  }
  rows.sort((a, b) => b.row.calls60 - a.row.calls60);
  // Should everything be busy at once, the least used ones go without their minutes, and the last ones aren't told.
  let room = FULL - CURVES - rows.reduce((sum, { row }) => sum + JSON.stringify(row).length + 1, 0);
  while (room < 0) room += JSON.stringify(rows.pop().row).length + 1;
  room += CURVES;
  for (const { row, calls } of rows) {
    room -= JSON.stringify(calls).length + 11;
    if (room < 0) break;
    row.minutes = calls;
  }
  return {
    since: new Date(since).toISOString(), now: new Date(now).toISOString(),
    minutes: all.calls.map((calls, i) => ({ at: new Date((minute - MINUTES + 1 + i) * 60_000).toISOString(), calls, errors: all.errors[i] })),
    sections: [...sums.values()],
    endpoints: rows.map(({ row }) => row),
  };
}
