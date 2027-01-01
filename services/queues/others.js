// The lines that keep their state in a table of their own, with a claim and an attempt in it: nothing of them is written
// down twice. Here they are read the way a message is, for the owner's list and for the log of an order.

import { ask } from '../care/work/kinds.js';

const int = (key, or) => { const n = parseInt(process.env[key] ?? '', 10); return n > 0 ? n : or; };
const OPEN = ['queued', 'processing'];
/** `states`: how the table calls them. `fields`: in the order of FIELDS. `over`: what finds those that have ended by an index. */
const line = (label, table, key, states, fields, more = {}) => ({
  label, where: 'server', places: null, states, over: 'createdAt >= @since - 86400000 AND finishedAt >= @since',   // nothing here takes a day
  select: `SELECT ${key} AS key, ${Object.entries(fields).map(([name, sql]) => `${sql} AS ${name}`).join(', ')}, status FROM ${table} t`, from: table, key, queuedAt: fields.queuedAt, finishedAt: fields.finishedAt, ...more,
});
const FIELDS = { attempt: '0', worker: 'NULL', queuedAt: 'createdAt', startedAt: 'startedAt', finishedAt: 'finishedAt', error: 'error', part: 'NULL', kind: 'NULL', model: 'NULL', size: 'NULL', seconds: 'NULL', text: 'NULL' };

export const OTHERS = {
  agents: line('Agent chat', 'swarm_runs', 'runId', { queued: ['queued'], processing: ['running'], finished: ['done'], failed: ['failed'], stopped: ['stopped'] },
    { ...FIELDS, attempt: 'attempt', text: '(SELECT title FROM chat_conversations c WHERE c.chatId = t.chatId)' }, { places: int('SWARM_CONCURRENCY', 3) }),
  export: line('Films of the editor', 'editor_renders', 'renderId', { queued: ['queued'], processing: ['running'], finished: ['done'], failed: ['failed'], stopped: ['stopped'] },
    { ...FIELDS, part: 'progress', kind: 'format', size: "height || 'p'", seconds: 'toSec - fromSec', text: 'title' }),
  // Of these only what waits or is at work has a row.
  media: line('Files for the editor', 'editor_jobs', 'refId', { queued: ['queued'], processing: ['running'] },
    { ...FIELDS, attempt: 'attempt', startedAt: 'NULL', finishedAt: 'NULL', error: 'NULL', kind: 'kind' }, { and: "lane = 'media' AND" }),
  tool: line('Tools', 'toolbox_jobs', 'jobId', { queued: ['queued'], processing: ['running'], finished: ['done'], failed: ['failed'] },
    { ...FIELDS, startedAt: 'NULL', part: 'progress', kind: 'kind', seconds: 'seconds' }),
  learning: line('Machine learning', 'ml_runs', 'id', { queued: ['queued'], processing: ['running', 'feeding'], finished: ['done'], failed: ['failed'], stopped: ['stopped'] },
    { ...FIELDS, attempt: 'attempt', worker: 'workerId', queuedAt: 'queuedAt', error: 'code', part: 'CAST(step AS REAL) / NULLIF(steps, 0)', kind: 'look', model: 'model', size: "rows || ' rows'", text: 'name' },
    // Two indexes: one of those that are not over, one of those that are.
    { open: "lane IN ('server', 'gpu') AND status IN ('queued', 'feeding', 'running') AND", ended: 'finishedAt IS NOT NULL AND', over: 'finishedAt >= @since' }),
};
const list = (words) => words.map((w) => `'${w}'`).join(', ');
const row = (queue, r) => ({ ...r, queue, key: String(r.key), state: Object.keys(OTHERS[queue].states).find((s) => OTHERS[queue].states[s].includes(r.status)) });
const hint = (o, state) => `${o.and ?? ''} ${(OPEN.includes(state) ? o.open : o.ended) ?? ''}`;

/** The newest of one state, queued at `at` or before. `q`: the beginning of its number. */
export function rowsOf(queue, state, { at, limit, q = null }) {
  const o = OTHERS[queue];
  if (!o.states[state]) return [];
  return ask(`${o.select} WHERE ${hint(o, state)} status IN (${list(o.states[state])}) AND ${o.queuedAt} <= @at ${q === null ? '' : `AND ${o.key} >= @q AND ${o.key} < @q || char(1114111)`} ORDER BY ${o.queuedAt} DESC LIMIT @limit`, { at, limit, ...(q !== null && { q }) }).map((r) => row(queue, r));
}
export function rowOf(queue, key) {
  const o = OTHERS[queue], r = ask(`${o.select} WHERE ${o.and ?? ''} ${o.key} = @key`, { key })[0], shown = r && row(queue, r);
  return shown?.state ? shown : null;
}
export function countsOf(queue, since) {
  const o = OTHERS[queue], open = (state) => ask(`SELECT count(*) AS n, min(${o.queuedAt}) AS oldest FROM ${o.from} WHERE ${hint(o, state)} status IN (${list(o.states[state])})`)[0] ?? { n: 0, oldest: null };
  const over = (state, sql, values) => (o.states[state] && o.finishedAt !== 'NULL' ? ask(`${sql} FROM ${o.from} t WHERE ${hint(o, state)} status IN (${list(o.states[state])}) AND ${o.over}`, values) : []);
  const waits = open('queued');
  return {
    waiting: waits.n, oldest: waits.oldest, working: open('processing').n,
    finished: over('finished', 'SELECT count(*) AS n', { since })[0]?.n ?? 0, failed: over('failed', 'SELECT count(*) AS n', { since })[0]?.n ?? 0,
  };
}
/** Of the last days, newest last: how long the last 20 took, and the last one that failed. */
export function lastOf(queue, now = Date.now()) {
  const o = OTHERS[queue], rows = ['finished', 'failed'].flatMap((state) => (o.states[state] && o.finishedAt !== 'NULL'
    ? ask(`${o.select} WHERE ${hint(o, state)} status IN (${list(o.states[state])}) AND ${o.over} ORDER BY ${o.finishedAt} DESC LIMIT 20`, { since: now - 7 * 86_400_000 }) : []).map((r) => row(queue, r)));
  return { took: rows.filter((r) => r.state === 'finished' && r.startedAt).map((r) => r.finishedAt - r.startedAt), failed: rows.find((r) => r.state === 'failed') ?? null };
}
