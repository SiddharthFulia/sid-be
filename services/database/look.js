// The thread that reads (threads.js): large tables, and questions that take long. It has a connection of its own that
// can't write anything. What it finds is copied to the API, so what is large becomes an answer in here.

import { readonly } from './readonly.js';

const kept = new Map();       // the statements of our own code, a few dozen
const MOST = 200;

function statement(sql) {
  let s = kept.get(sql);
  if (!s) { if (kept.size >= MOST) kept.clear(); kept.set(sql, s = readonly().prepare(sql)); }
  return s;
}

/** Several questions in one go: [[sql, [values], 'all' | 'get' | 'try']]. 'try' gives null for a table that isn't there. */
export const many = (questions) => questions.map(([sql, values = [], how = 'all']) => {
  if (how !== 'try') return statement(sql)[how](...values);
  try { return statement(sql).all(...values); } catch { return null; }
});

/** One row with large bytes in it: they are handed over, not copied. */
export const bytes = (sql, values) => statement(sql).get(...values);

// What the owner looks at has files of its own. They are read when he asks.
export const tables = async (what, ...args) => (await import('../admin/dbTables.js'))[what](...args);
export const usage = async (what, ...args) => (await import('../metrics/usage.js'))[what](...args);
export const qrCodes = async (what) => (await import('../qrSaves/list.js')).qrCodes(what);
let rooms = null;
export const history = async (what, ...args) => (rooms ??= (await import('../rooms/tables.js')).playHistory(readonly()))[what](...args);
