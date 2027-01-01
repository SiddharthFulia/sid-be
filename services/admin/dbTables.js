// The questions of the Database Explorer: which tables there are, the rows of one, and a
// SELECT that vetSql let through. They run in a thread (services/database/threads.js), since
// counting, sorting or a question of the owner's own can take seconds. Everybody else calls
// them through dbExplorer.js.

import { asAnswer } from '../../helpers/asBytes.js';
import logger from '../../helpers/logger.js';
import { readonly } from '../database/readonly.js';
import * as algo from '../algo/forOwner.js';
import { HIDDEN_COLUMNS } from './dbContextConstants.js';

// ── Schema cache ────────────────────────────────────────────────
// Built from sqlite_master (list tables) + PRAGMA table_info (columns).
// Cached for 30s.
const SCHEMA_TTL_MS = 30 * 1000;
let _schemaCache = { ts: 0, tables: null };

// The prompt for Groq gets one sample row of these tables and of no other: rows
// that say nothing about any person. A table that is not named here, a new one as
// well, is only described by its columns.
const SAMPLED = new Set(['chess_puzzles', 'city_places', 'lab_copies']);

// Hashes of passwords and of logins (services/player/store.js). For this view they
// don't exist: not in the list, and no question that names them is run. SQLite has no
// way to name a table without writing its name, so looking for the text is enough.
// The tables of the machine learning section hold the names and settings visitors gave their
// work. What the owner may know of them is counted in services/ml/owner.js.
const HIDDEN = ['player_secrets', 'player_sessions', 'ml_datasets', 'ml_runs', 'ml_models', 'ml_room', 'ml_gone', ...algo.HIDDEN];
export const HIDDEN_RE = new RegExp(HIDDEN.join('|'), 'i');
const HIDDEN_REASON = 'The logins of players can\'t be looked at here.', ALGO_RE = new RegExp(algo.HIDDEN.join('|'), 'i');
export const hiddenReason = (sql) => (ALGO_RE.test(sql) ? algo.REASON : HIDDEN_REASON);

// The algorithms section has a file of its own. Without it everything else is there as always.
function withAlgo(ro) {
  try { return algo.attach(ro) ? Object.keys(algo.VIEWS) : []; } catch (e) { logger.warn(`dbExplorer: the tables of the algorithms section are missing: ${e.code ?? e.message}`); return []; }
}

// Counting millions of lines takes a second or two. The accounts of the players keep
// count themselves.
const COUNTED = { player_accounts: 'accounts', player_results: 'results' };
function countRows(ro, name) {
  if (Object.hasOwn(COUNTED, name)) {
    try { return Number(ro.prepare(`SELECT ${COUNTED[name]} AS n FROM player_totals WHERE id = 1`).get().n); } catch { /* no counter, so it has to be counted */ }
  }
  if (Object.hasOwn(algo.COUNTED, name)) return Number(ro.prepare(`SELECT ${algo.COUNTED[name]} AS n FROM algo_totals`).get().n);
  return Number(ro.prepare(`SELECT COUNT(*) AS n FROM ${quoteIdent(name)}`).get()?.n || 0);
}

function buildSchema() {
  const ro = readonly();
  // Skip the internal sqlite_* tables — they're not user data and including
  // them would let Groq write queries against schema metadata, which is
  // technically legal but useless for the admin Q&A use case. The *_fts
  // tables are search indexes over rows that are already listed.
  const rawTables = ro.prepare(
    `SELECT name FROM sqlite_master
       WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%\\_fts%' ESCAPE '\\'
       ORDER BY name ASC`,
  ).all().filter((t) => !HIDDEN.includes(t.name.toLowerCase())).concat(withAlgo(ro).map((name) => ({ name }))).sort((a, b) => (a.name < b.name ? -1 : 1));

  const tables = [];
  for (const t of rawTables) {
    const name = t.name;
    let columns = [];
    let rowCount = 0;
    let sample = [];
    try {
      columns = ro.prepare(`PRAGMA table_info(${quoteIdent(name)})`).all().filter(c => !HIDDEN_COLUMNS.includes(c.name)).map(c => ({
        name:    String(c.name || ''),
        type:    String(c.type || ''),
        notnull: Number(c.notnull || 0) === 1,
        pk:      Number(c.pk || 0) > 0,
      }));
    } catch (e) {
      logger.warn(`dbExplorer pragma table_info(${name}) failed: ${e.message}`);
    }
    try {
      rowCount = countRows(ro, name);
    } catch (e) {
      logger.warn(`dbExplorer count ${name} failed: ${e.message}`);
    }
    try {
      // ONE sample row for the LLM prompt — enough to hint at value
      // shapes without bloating tokens. Each cell truncated to 50 chars
      // (was 200, was 3 rows — together that overflowed Groq's 12k TPM
      // budget on llama-3.3-70b for a ~30-table sid.db).
      if (SAMPLED.has(name)) sample = ro.prepare(`SELECT * FROM ${quoteIdent(name)} LIMIT 1`).all().map(truncateRowForPrompt);
    } catch (e) {
      // Some tables (e.g. virtual FTS shadow tables) can't be SELECTed
      // generically; skip silently.
    }
    tables.push({ name, columns, rowCount, sample });
  }
  return tables;
}

export function getSchema({ force = false } = {}) {
  const now = Date.now();
  if (!force && _schemaCache.tables && (now - _schemaCache.ts) < SCHEMA_TTL_MS) {
    return _schemaCache.tables;
  }
  const tables = buildSchema();
  _schemaCache = { ts: now, tables };
  return tables;
}

// Public — `/tables` endpoint. Drops the `sample` field (only used by Groq).
export function listTables({ force = false } = {}) {
  const tables = getSchema({ force });
  return tables.map(({ name, columns, rowCount }) => ({ name, columns, rowCount }));
}

// Sorting millions of lines takes seconds, and so does passing over them. So in a large table only a column that lies in order in an
// index can be sorted by, and only its first lines are looked at: the last ones are the
// first the other way round. SQLite itself is asked which columns those are.
const LARGE = 100_000;
// Here a few thousand rows are a gigabyte, so this one always counts as large.
const HEAVY = ['player_saves'];
const sortable = (ro, { name, columns }) => columns.map((c) => c.name).filter((column) => !ro.prepare(
  `EXPLAIN QUERY PLAN SELECT * FROM ${quoteIdent(name)} ORDER BY ${quoteIdent(column)} DESC LIMIT 1`,
).all().some((step) => step.detail.includes('TEMP B-TREE')));
const refuse = (message, data) => Object.assign(new Error(message), { status: 400, data });

// Public — `/tables/:name` row browser. Whitelists the table name against
// the live schema list, validates orderBy against actual columns, caps
// limit at 500. No user-supplied SQL touches this path.
export function browseTable(name, { limit = 50, offset = 0, orderBy = '', order = 'desc' } = {}) {
  const tables = getSchema();
  const meta = tables.find(t => t.name === name);
  if (!meta) {
    const e = new Error(`Unknown table: ${name}`);
    e.status = 404;
    throw e;
  }
  const cap = Math.min(Math.max(Number(limit) || 50, 1), 500);
  const off = Math.max(Number(offset) || 0, 0);
  const ord = String(order || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const ro = readonly();
  const total = countRows(ro, name), large = total > LARGE || HEAVY.includes(name);
  const can = { sortable: large ? sortable(ro, meta) : meta.columns.map((c) => c.name), reach: large ? Math.min(total, LARGE) : total };

  let orderClause = '';
  if (orderBy) {
    const col = meta.columns.find(c => c.name === orderBy);
    if (!col) {
      const e = new Error(`Unknown orderBy column: ${orderBy}`);
      e.status = 400;
      throw e;
    }
    if (!can.sortable.includes(orderBy)) throw refuse(`This table is too long to be sorted by ${orderBy}. ${can.sortable.length ? `It can be sorted by ${can.sortable.join(', ')}.` : 'It can\'t be sorted.'}`, can);
    orderClause = ` ORDER BY ${quoteIdent(orderBy)} ${ord}`;
  } else {
    // Stable default — primary key descending if present, else rowid desc.
    const pk = meta.columns.find(c => c.pk && can.sortable.includes(c.name));
    if (pk) orderClause = ` ORDER BY ${quoteIdent(pk.name)} DESC`;
  }

  if (large && off + cap > LARGE) throw refuse(`Only the first ${LARGE.toLocaleString('en')} rows of this table can be looked at. Sort it the other way round for the last ones.`, can);

  // One at a time: of a file in a row only its size is told, and hundreds of them together can be gigabytes.
  const rows = some(cap, ro.prepare(
    `SELECT * FROM ${quoteIdent(name)}${orderClause} LIMIT ? OFFSET ?`,
  ).iterate(cap, off));

  return {
    name,
    total,
    rows,
    columns: meta.columns,
    limit: cap,
    offset: off,
    ...can,
  };
}

// ── Execute vetted SQL ──────────────────────────────────────────
// Runs inside a SAVEPOINT we always rollback — extra paranoia in case
// some obscure SELECT path could mutate state (it can't, but it costs
// us nothing). There is no time limit in here: who asks ends the thread.
export function runSelect(sql) {
  if (HIDDEN_RE.test(String(sql))) {
    const err = new Error(hiddenReason(String(sql)));
    err.status = 403;
    throw err;
  }
  const ro = readonly();
  const started = Date.now();
  let stmt;
  try {
    stmt = ro.prepare(sql);
  } catch (e) {
    const err = new Error(`SQL prepare failed: ${e.message}`);
    err.status = 400;
    throw err;
  }
  let rows;
  try {
    rows = some(200, stmt.iterate());
  } catch (e) {
    const err = new Error(`SQL execution failed: ${e.message}`);
    err.status = 400;
    throw err;
  }
  const durationMs = Date.now() - started;
  const safeRows = rows;
  const columns = safeRows.length ? Object.keys(safeRows[0])
    : (stmt.columns?.() || []).map(c => c.name).filter(c => !HIDDEN_COLUMNS.includes(c));
  return {
    rows: safeRows,
    columns,
    rowCount: safeRows.length,
    durationMs,
    sql,
  };
}

// ── For the agent that knows the server ─────────────────────────
// Every table with its number of rows and when something last happened in it. Without an index
// that reads the whole table, so the large ones go without. The progress of the players can be a
// gigabyte in a few thousand rows.
export function tablesWithActivity() {
  return listTables().map((t) => {
    // Prefer updatedAt, fall back to createdAt. Some tables (e.g. games_scores)
    // only ever grow, so createdAt is the meaningful "last activity".
    const column = ['updatedAt', 'createdAt', 'completedAt'].find((name) => t.columns.some((c) => c.name === name)) ?? null;
    let at = null;
    if (column && t.rowCount <= LARGE && !HEAVY.includes(t.name)) {
      try { at = readonly().prepare(`SELECT MAX(${quoteIdent(column)}) AS lastAt FROM ${quoteIdent(t.name)}`).get()?.lastAt || null; } catch { /* a table that can't be asked */ }
    }
    return { name: t.name, rowCount: t.rowCount, columnCount: t.columns.length, columns: t.columns.map((c) => c.name), lastActivity: at, lastActivityColumn: column };
  });
}

// Whole answers, for the routes: a page of rows can be megabytes.
export const browseAnswer = (...args) => asAnswer(browseTable(...args));
export const selectAnswer = (sql) => asAnswer(runSelect(sql));

// ── Helpers ─────────────────────────────────────────────────────
function quoteIdent(name) {
  // Identifier quoting for table / column names. Backticks aren't ANSI
  // but SQLite accepts double-quoted identifiers. We strip any quote
  // characters from the input first because the only callers pass
  // names sourced from sqlite_master / table_info — but defence is cheap.
  return `"${String(name).replace(/"/g, '""')}"`;
}

function truncateRowForPrompt(row) {
  const out = {};
  for (const [k, v] of Object.entries(row || {})) {
    if (HIDDEN_COLUMNS.includes(k)) continue;
    if (v == null) { out[k] = null; continue; }
    if (typeof v === 'string' && v.length > 50) {
      out[k] = v.slice(0, 50) + '…';
    } else if (Buffer.isBuffer(v)) {
      out[k] = `<blob ${v.length}b>`;
    } else if (typeof v === 'object') {
      out[k] = '<object>';
    } else {
      out[k] = v;
    }
  }
  return out;
}

// JSON-safe row coercion for the REST response. BLOBs become a tiny
// {kind:'blob', bytes:N} marker so a row with a 50MB BLOB doesn't try
// to serialize as a base64 string.
const some = (many, rows) => { const out = []; for (const row of rows) { out.push(coerceRowForJson(row)); if (out.length === many) break; } return out; };
function coerceRowForJson(row) {
  const out = {};
  for (const [k, v] of Object.entries(row || {})) {
    if (HIDDEN_COLUMNS.includes(k)) continue;
    if (Buffer.isBuffer(v)) {
      out[k] = { kind: 'blob', bytes: v.length };
    } else if (typeof v === 'bigint') {
      out[k] = Number(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}
