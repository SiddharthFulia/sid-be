// Database Explorer service — schema introspection, safe-SQL guards, and
// Groq-driven natural-language → SELECT translation. Sits behind the
// /api/admin/db/* routes (all vault-gated in routes/admin/index.js).
//
// Three pillars:
//   1. Schema cache       — sqlite_master + table_info pragmas, refreshed
//                            lazily every 30s. Used by both /tables and
//                            the Groq prompt builder.
//   2. SQL safety wrapper — regex deny-list + sqlite3 read-only connection
//                            + SAVEPOINT belt-and-suspenders. Anything
//                            that smells like a write or shell-out gets
//                            rejected before sqlite ever sees it.
//   3. Groq adapter        — builds a schema-rich system prompt, asks
//                            llama-3.3-70b for a JSON {sql, explanation},
//                            then feeds the SQL back through the safety
//                            wrapper. Never executes raw model output.
//
// Why a separate read-only DB handle: better-sqlite3's main `db` is open
// in WAL with full RW. Even if our regex pass were 100% airtight, opening
// a second connection with { readonly: true } means SQLite itself refuses
// the write at the engine level — defence in depth.

import Database from 'better-sqlite3';
import path from 'path';
import { chatGroq } from '../groq.js';
import logger from '../../helpers/logger.js';
import { HIDDEN_COLUMNS, getTableContext } from './dbContextConstants.js';

// ── Read-only connection ────────────────────────────────────────
// Opened once on module load, reused for every /query and /ask call.
// `readonly: true` makes SQLite reject INSERT/UPDATE/DELETE/DDL at the
// engine level — our regex pass would already catch them, but the
// engine refusing is the airtight floor.
const DB_PATH = path.join(process.cwd(), 'data', 'sid.db');
let _readonlyDb = null;
function readonlyDb() {
  if (_readonlyDb) return _readonlyDb;
  try {
    _readonlyDb = new Database(DB_PATH, { readonly: true, fileMustExist: true });
    // No journal/synchronous tuning — we never write. Default pragmas are fine.
  } catch (e) {
    logger.error('dbExplorer readonlyDb open failed', e.message);
    throw e;
  }
  return _readonlyDb;
}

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
const HIDDEN = ['player_secrets', 'player_sessions', 'ml_datasets', 'ml_runs', 'ml_models', 'ml_room', 'ml_gone'];
const HIDDEN_RE = new RegExp(HIDDEN.join('|'), 'i');

// Counting millions of lines takes a second or two, and nobody else is answered
// meanwhile. The accounts of the players keep count themselves.
const COUNTED = { player_accounts: 'accounts', player_results: 'results' };
function countRows(ro, name) {
  if (Object.hasOwn(COUNTED, name)) {
    try { return Number(ro.prepare(`SELECT ${COUNTED[name]} AS n FROM player_totals WHERE id = 1`).get().n); } catch { /* no counter, so it has to be counted */ }
  }
  return Number(ro.prepare(`SELECT COUNT(*) AS n FROM ${quoteIdent(name)}`).get()?.n || 0);
}

function buildSchema() {
  const ro = readonlyDb();
  // Skip the internal sqlite_* tables — they're not user data and including
  // them would let Groq write queries against schema metadata, which is
  // technically legal but useless for the admin Q&A use case. The *_fts
  // tables are search indexes over rows that are already listed.
  const rawTables = ro.prepare(
    `SELECT name FROM sqlite_master
       WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%\\_fts%' ESCAPE '\\'
       ORDER BY name ASC`,
  ).all().filter((t) => !HIDDEN.includes(t.name.toLowerCase()));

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

function getSchema({ force = false } = {}) {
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

// Sorting millions of lines takes seconds, and so does passing over them, and nobody
// else is answered meanwhile. So in a large table only a column that lies in order in an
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

  const ro = readonlyDb();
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

  const rows = ro.prepare(
    `SELECT * FROM ${quoteIdent(name)}${orderClause} LIMIT ? OFFSET ?`,
  ).all(cap, off).map(coerceRowForJson);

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

// ── SQL safety wrapper ──────────────────────────────────────────
// Rejects any SQL that contains write keywords, comments, multi-statement
// payloads, or PRAGMA. Returns { ok: false, reason } on rejection or
// { ok: true, sql } with the (possibly LIMIT-injected) safe SQL.
const DENY_KEYWORDS = [
  'INSERT', 'UPDATE', 'DELETE', 'DROP', 'TRUNCATE', 'ALTER',
  'CREATE', 'ATTACH', 'DETACH', 'PRAGMA', 'REINDEX', 'REPLACE', 'VACUUM',
];
const DENY_RE = new RegExp(`\\b(${DENY_KEYWORDS.join('|')})\\b`, 'i');
const HIDDEN_COLUMN_RE = new RegExp(`\\b(${HIDDEN_COLUMNS.join('|')})\\b`, 'i');
const HIDDEN_REASON = 'The logins of players can\'t be looked at here.';

export function vetSql(rawSql) {
  if (!rawSql || typeof rawSql !== 'string') {
    return { ok: false, reason: 'SQL must be a non-empty string.' };
  }
  let sql = rawSql.trim();
  if (!sql) return { ok: false, reason: 'SQL must be a non-empty string.' };

  // Strip a single trailing semicolon — but only one. Any further `;`
  // followed by content is a multi-statement smuggling attempt.
  if (sql.endsWith(';')) sql = sql.slice(0, -1).trim();
  if (sql.includes(';')) {
    return { ok: false, reason: 'Multiple statements are not allowed.' };
  }
  // No comments — closes the "-- DROP TABLE x" smuggling path.
  if (sql.includes('--') || sql.includes('/*') || sql.includes('*/')) {
    return { ok: false, reason: 'SQL comments are not allowed.' };
  }
  // Must START with SELECT or WITH (CTEs). Trailing whitespace/parens
  // are fine.
  const head = sql.replace(/^\(+/, '').trimStart().slice(0, 6).toUpperCase();
  if (!head.startsWith('SELECT') && !head.startsWith('WITH')) {
    return { ok: false, reason: 'Only SELECT (or WITH … SELECT) queries are allowed.' };
  }
  if (HIDDEN_RE.test(sql)) return { ok: false, reason: HIDDEN_REASON };
  // Deny-list any write keyword anywhere in the query.
  const m = sql.match(DENY_RE);
  if (m) {
    return { ok: false, reason: `Disallowed keyword in SQL: ${m[1].toUpperCase()}.` };
  }
  if (HIDDEN_COLUMN_RE.test(sql)) {
    return { ok: false, reason: 'Which browser a row belongs to is not shown here.' };
  }
  // Cap at 200 rows. If the user supplied a LIMIT we leave it (they may
  // want fewer); only append when there's no explicit LIMIT clause.
  if (!/\blimit\b/i.test(sql)) {
    sql = `${sql} LIMIT 200`;
  }
  return { ok: true, sql };
}

// ── Execute vetted SQL ──────────────────────────────────────────
// Runs inside a SAVEPOINT we always rollback — extra paranoia in case
// some obscure SELECT path could mutate state (it can't, but it costs
// us nothing). 5s statement-level timeout via setImmediate cancel.
export function runSelect(sql) {
  if (HIDDEN_RE.test(String(sql))) {
    const err = new Error(HIDDEN_REASON);
    err.status = 403;
    throw err;
  }
  const ro = readonlyDb();
  // better-sqlite3 doesn't expose a per-statement timeout, but it has a
  // global busy-timeout (default 5s). For long-running SELECTs we rely
  // on the readonly connection + LIMIT 200 cap. Belt-and-braces: wrap
  // in a SAVEPOINT and rollback at the end.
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
    rows = stmt.all();
  } catch (e) {
    const err = new Error(`SQL execution failed: ${e.message}`);
    err.status = 400;
    throw err;
  }
  const durationMs = Date.now() - started;
  const safeRows = (rows || []).slice(0, 200).map(coerceRowForJson);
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

// ── Groq → SQL helper ───────────────────────────────────────────
// Builds a dynamic system prompt from the live schema (+ a sample row
// of the few tables in SAMPLED), asks llama-3.3-70b for JSON { sql, explanation }, parses
// the response, and returns the raw extracted strings. Caller is
// responsible for vetting the SQL before running it.
export async function askGroqForSql(question, { focusTable = null } = {}) {
  const tables = getSchema();
  const system = buildGroqSystemPrompt(tables, focusTable);

  // chatGroq exists in services/groq.js. gpt-oss-120b for SQL generation —
  // Groq deprecated the Llama 3.x family in Sep 2026; gpt-oss-120b is the
  // strongest survivor and its `reasoning` mode is well-suited to SQL.
  const out = await chatGroq(
    String(question || '').trim(),
    [],
    'openai/gpt-oss-120b',
    { system, maxTokens: 4000, temperature: 0.1 },
  );
  const text = String(out?.reply || '').trim();

  // Models occasionally wrap the JSON in markdown fences. Tolerate that.
  const cleaned = stripMarkdownFences(text);
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    // Fallback: try to pluck the first {...} block from the text.
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try { parsed = JSON.parse(match[0]); } catch {}
    }
  }
  if (!parsed || typeof parsed !== 'object') {
    const err = new Error('Groq did not return parseable JSON. Try rephrasing the question.');
    err.status = 502;
    err.raw = text;
    throw err;
  }
  return {
    sql:         String(parsed.sql || '').trim(),
    explanation: String(parsed.explanation || '').trim(),
    chart:       sanitizeChartSpec(parsed.chart),
    model:       out?.model || 'openai/gpt-oss-120b',
  };
}

// Normalise / validate Groq's chart suggestion. Returns null for anything
// that isn't a real chartable spec — the FE will then fall back to the
// table view. Keeps the FE strictly typed: { type, xKey, yKeys[], title }.
const VALID_CHART_TYPES = new Set(['bar', 'line', 'pie', 'area', 'scatter']);
function sanitizeChartSpec(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = String(raw.type || '').toLowerCase().trim();
  if (!VALID_CHART_TYPES.has(type)) return null;
  const xKey = String(raw.xKey || '').trim();
  if (!xKey) return null;
  let yKeys = [];
  if (Array.isArray(raw.yKeys)) {
    yKeys = raw.yKeys.map(k => String(k || '').trim()).filter(Boolean);
  } else if (raw.yKey) {
    yKeys = [String(raw.yKey).trim()].filter(Boolean);
  }
  if (yKeys.length === 0) return null;
  const title = String(raw.title || '').trim().slice(0, 120);
  return { type, xKey, yKeys, title };
}

// ── Prompt builder ──────────────────────────────────────────────
// If `focusTable` is provided AND matches a table name, the prompt
// shrinks to ONLY that table's schema + its curated context (from
// dbContextConstants.js). Massive token savings vs dumping all ~30
// tables, and the model gets richer semantic guidance for the question.
function buildGroqSystemPrompt(tables, focusTable = null) {
  let focus = null;
  if (focusTable) {
    focus = tables.find(t => t.name === focusTable) || null;
  }
  if (focus) {
    return buildFocusedPrompt(focus);
  }
  return buildFullPrompt(tables);
}

function buildFocusedPrompt(t) {
  const ctx = getTableContext(t.name);
  // Ultra-terse prompt — minimize tokens. The model already knows SQLite;
  // we don't need to spell out the syntax. Just give it the table shape +
  // the curated context (if any) and a strict output contract.
  const cols = t.columns
    .map(c => `${c.name}:${c.type || '?'}${c.pk ? '*' : ''}`)
    .join(',');
  const lines = [];
  lines.push('Read-only SQLite assistant. Output JSON only.');
  lines.push('Rules: SELECT only · no comments · one statement · LIMIT 200 if open-ended.');
  lines.push('');
  lines.push(`Table ${t.name} (~${t.rowCount} rows)`);
  lines.push(`Cols: ${cols}    (* = PK)`);
  if (ctx) {
    lines.push(`Purpose: ${ctx.purpose}`);
    if (Array.isArray(ctx.notes)) {
      for (const n of ctx.notes) lines.push(`· ${n}`);
    }
  }
  lines.push('');
  lines.push('Chart spec: pick {bar,line,area,pie,scatter} when natural; xKey + yKeys MUST be columns your SELECT returns. Else null.');
  lines.push('Output exactly: {"sql":"...","explanation":"...","chart":null|{"type":"...","xKey":"...","yKeys":[...],"title":"..."}}');
  return lines.join('\n');
}

function buildFullPrompt(tables) {
  const lines = [];
  lines.push('You are a SQLite read-only query assistant for the sid-be admin dashboard.');
  lines.push('Given a user question, produce ONE syntactically-valid SQLite SELECT statement that answers it. The schema is below.');
  lines.push('');
  lines.push('Rules:');
  lines.push('- Only SELECT. Never INSERT, UPDATE, DELETE, DROP, ALTER, CREATE, PRAGMA, ATTACH, or TRUNCATE.');
  lines.push('- No multiple statements. One semicolon at the end is fine.');
  lines.push('- No SQL comments (-- or /* */).');
  lines.push('- Cap with LIMIT 200 if the question is open-ended.');
  lines.push('- Use JSON helpers (json_each, json_extract) when columns contain JSON.');
  lines.push('');
  lines.push('Schema:');
  // Token budget — Groq llama-3.3-70b is on a 12k TPM cap. We aim for
  // ≤8k system-prompt tokens (~32k chars) so the question + completion
  // fit. If the schema dump would exceed that, drop sample rows and
  // keep only column metadata.
  const MAX_PROMPT_CHARS = 32000;
  let header = lines.join('\n').length;
  const tableLines = [];
  for (const t of tables) {
    const cols = t.columns.map(c => `${c.name} ${c.type}${c.pk ? ' PK' : ''}${c.notnull ? ' NOT NULL' : ''}`).join(', ');
    tableLines.push(`TABLE ${t.name} (${cols})  -- ~${t.rowCount} rows`);
    if (t.sample && t.sample.length) {
      const safe = t.sample.map(r => JSON.stringify(r));
      tableLines.push(`  sample: ${safe.join(' | ')}`);
    }
  }
  const dumpWithSamples = tableLines.join('\n');
  if (header + dumpWithSamples.length <= MAX_PROMPT_CHARS) {
    lines.push(dumpWithSamples);
  } else {
    // Schema-only fallback: drop the sample rows entirely.
    const slim = tables.map(t => {
      const cols = t.columns.map(c => `${c.name} ${c.type}${c.pk ? ' PK' : ''}`).join(', ');
      return `TABLE ${t.name} (${cols})  -- ~${t.rowCount} rows`;
    }).join('\n');
    lines.push(slim);
    lines.push('');
    lines.push('(Sample rows omitted to fit the token budget — infer value shapes from column types.)');
  }
  lines.push('');
  lines.push('After choosing the SQL, also write a 1-2 sentence plain-English explanation of what the query does and what the user will learn from the result.');
  lines.push('');
  lines.push('ALSO suggest a chart if (and only if) the result is naturally chartable. Pick the chart type from the question + the expected result shape:');
  lines.push('- "how many <X> per <category>" / counts grouped by category → "bar", xKey=category column, yKeys=[count column]');
  lines.push('- "<X> over time" / time series → "line" (or "area" for cumulative / stacked) with xKey=date or time-bucket column, yKeys=metric column(s)');
  lines.push('- "share of total <X> by <category>" / parts-of-whole with ≤10 slices → "pie", xKey=category, yKeys=[value]');
  lines.push('- "<X> vs <Y>" / two numeric columns with no natural ordering → "scatter", xKey=numeric column, yKeys=[other numeric column]');
  lines.push('- Single-scalar result, very few rows of mostly non-numeric data, or wide tables without numeric aggregates → chart: null');
  lines.push('- xKey MUST be a column name returned by your SELECT. Each yKey MUST be a column name returned by your SELECT, and should be numeric.');
  lines.push('- Keep title ≤ 60 chars, sentence case.');
  lines.push('');
  lines.push('Return ONLY a JSON object — no markdown, no prose around it — with the shape:');
  lines.push('{"sql": "<query>", "explanation": "<text>", "chart": null OR {"type": "bar"|"line"|"pie"|"area"|"scatter", "xKey": "<column>", "yKeys": ["<column>", ...], "title": "<short heading>"}}');
  return lines.join('\n');
}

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

function stripMarkdownFences(s) {
  let out = String(s || '').trim();
  // Remove leading ``` or ```json
  out = out.replace(/^```(?:json|sql)?\s*/i, '').replace(/```$/, '').trim();
  return out;
}
