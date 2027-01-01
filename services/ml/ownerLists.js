// The lists of the owner's page: runs, data sets, models and people, with names, sizes, times and whose they are. Never
// rows, names of columns, recipes, settings or results: those columns are not even read here.
//
// Every page goes down one index, from the key where the last page ended, and the order of the list is the order of that
// index. So nothing is sorted and nothing is counted through, and the thousandth page is as fast as the first. A second
// filter has no index of its own: its lines are looked at one after the other, some hundred at a time with a pause in
// between, and only so many for one answer. Then the page is shorter, and `next` says where to go on.

import { bare } from '../rooms/shared/names.js';
import { ENDS, invalid } from './errors.js';
import { ID, slugIn, text } from './input.js';
import { LIMITS } from './config.js';
import { STATE, tables } from './schema.js';
import { kindOf, roomOf } from './store.js';
import { ownerAfter, ownerOf, personOf, numberOf, withPeople } from './ownerPeople.js';
import { ask, breathe } from './ownerTables.js';

const PAGE = 30, MOST = 100;
/** For one answer: so many lines are looked at, or so long, and a step takes about so long. */
export const WALK = { lines: 40_000, ms: 250, stepMs: 4, step: 2000 };
const HIGH = Number.MAX_SAFE_INTEGER, LAST = '\u{10FFFF}';
const STATES = ['queued', 'running', 'paused', 'done', 'failed', 'stopped'];

const page = ({ table, columns, index, where = [], by, id = 'id', down = true }) => {
  const way = down ? 'DESC' : 'ASC';
  return `SELECT ${columns} FROM ${table} INDEXED BY ${index} WHERE ${[...where, `(${by}, ${id}) ${down ? '<' : '>'} (@value, @id)`].join(' AND ')} ORDER BY ${by} ${way}, ${id} ${way} LIMIT @many`;
};
/**
 * The names that begin with something, large and small letters alike. First what is left with the same name as the last line, then the names
 * after it: in one comparison of both SQLite would only use the name, and go through every "Iris" there is for each page of them.
 */
const named = ({ table, columns, index }) => {
  const from = `SELECT ${columns} FROM ${table} INDEXED BY ${index} WHERE`, as = 'COLLATE NOCASE';
  return `SELECT * FROM (${from} name = @value ${as} AND id > @id ORDER BY id LIMIT @many) UNION ALL SELECT * FROM (${from} name > @value ${as} AND name < @end ${as} ORDER BY name ${as}, id LIMIT @many) LIMIT @many`;
};
const begin = (down) => (down ? { value: HIGH, id: LAST } : { value: -1, id: '' });

// ── What is read of a line ──────────────────────────────────────

const LISTS = {
  runs: {
    table: 'ml_runs', orders: { new: 'createdAt', old: 'createdAt', big: 'bytes', long: 'ms' },
    columns: 'id, owner, name, model, lane, kind, rows, columns, status, why, code, step, steps, bytes, memory, temperature, ms, createdAt, startedAt, finishedAt',
    show: (r) => ({
      id: r.id, name: r.name, model: r.model, where: r.lane, kind: r.kind, rows: r.rows, columns: r.columns, status: r.status === 'feeding' ? 'queued' : r.status, why: r.status === 'paused' ? r.why : null,
      code: r.code, error: r.code ? ENDS[r.code] ?? ENDS.FAILED : null, step: r.step, of: r.steps, bytes: r.bytes, memory: r.memory, temperature: r.temperature, ms: r.ms,
      createdAt: r.createdAt, startedAt: r.startedAt, finishedAt: r.finishedAt, modelBytes: ask(SQL.modelOfRun).get({ id: r.id })?.bytes ?? null,
    }),
  },
  datasets: {
    table: 'ml_datasets', orders: { new: 'createdAt', old: 'createdAt', big: 'bytes' },
    columns: 'id, owner, name, rows, columns, bytes, createdAt, updatedAt, endsAt',
    show: (d) => ({ id: d.id, name: d.name, rows: d.rows, columns: d.columns, bytes: d.bytes, createdAt: d.createdAt, updatedAt: d.updatedAt, endsAt: d.endsAt, ...ask(SQL.onDataset).get({ id: d.id }) }),
  },
  models: {
    table: 'ml_models', orders: { new: 'createdAt', old: 'createdAt', big: 'bytes' },
    columns: 'id, runId, owner, name, model, bytes, createdAt',
    show: (m) => ({ id: m.id, runId: m.runId, name: m.name, model: m.model, bytes: m.bytes, createdAt: m.createdAt }),
  },
};
export const SQL = {
  modelOfRun: 'SELECT bytes FROM ml_models WHERE runId = @id',
  onDataset: 'SELECT COUNT(*) AS runs, COUNT(m.id) AS models FROM ml_runs r LEFT JOIN ml_models m ON m.runId = r.id WHERE r.datasetId = @id',
  lastRun: 'SELECT createdAt FROM ml_runs WHERE owner = @owner ORDER BY createdAt DESC, id DESC LIMIT 1',
  lastDataset: 'SELECT createdAt FROM ml_datasets WHERE owner = @owner ORDER BY createdAt DESC, id DESC LIMIT 1',
};

// ── Which index ─────────────────────────────────────────────────

/** One filter goes into the question, by its index. What is left is looked at line by line. */
function wayFor(kind, { order, person, status, model, where, q }) {
  const list = LISTS[kind], { table, columns } = list, by = list.orders[order], down = order !== 'old';
  const index = (name) => `idx_${table}_${name}`;
  const tests = {
    person: person && ((r) => r.owner === person), model: model && ((r) => r.model === model), where: where && ((r) => r.lane === where),
    status: status && ((r) => (r.status === 'feeding' ? 'queued' : r.status) === status),
  };
  const stage = (used, sql, args = {}, from = begin(down), key = (r) => ({ value: r[by], id: r.id })) => {
    const left = Object.entries(tests).filter(([name, fits]) => fits && name !== used).map(([, fits]) => fits);
    return { sql, args, from, key, fits: left.length ? (r) => left.every((fits) => fits(r)) : null };
  };
  // In the order of the names. Their index knows no difference between large and small letters.
  if (q) return stage('q', named({ table, columns, index: index('name') }), { end: q + LAST }, { value: q, id: '' }, (r) => ({ value: r.name, id: r.id }));
  // At most as many lines as one person may have, so these may be sorted.
  if (person) return stage('person', page({ table, columns, index: index('owner'), where: ['owner = @owner'], by, down }), { owner: person });
  if (by !== 'createdAt') return stage(null, page({ table, columns, index: index(by), by, down }));
  const state = () => stage('status', page({ table, columns, index: index('state'), where: [`${STATE} = @status`], by, down }), { status });
  if (status && status !== 'done') return state();                       // of these there are the fewest
  if (model) return stage('model', page({ table, columns, index: index('slug'), where: ['model = @model'], by, down }), { model });
  if (status) return state();
  if (where) return stage('where', page({ table, columns, index: index('lane'), where: ['lane = @where'], by, down }), { where });
  return stage(null, page({ table, columns, index: index('new'), by, down }));
}

const ROOM = 'owner, bytes, datasets, runs, models';
const packed = (id) => numberOf(id), opened = (down) => (no) => ownerAfter(no, down);
function peopleWays({ order, who, q }) {
  const key = (by) => (r) => ({ value: r[by], id: r.owner }), sign = who === 'account' ? 'a' : 'k', part = 'substr(owner, 1, 1)';
  const down = { pack: packed, open: opened(true) };
  if (!q) {
    if (order === 'many') return [{ sql: page({ table: 'ml_room', columns: ROOM, index: 'idx_ml_room_runs', by: 'runs', id: 'owner' }), args: {}, from: begin(true), key: key('runs'), fits: (r) => r.owner !== '' && (!who || r.owner[0] === sign), ...down }];
    if (who) return [{ sql: page({ table: 'ml_room', columns: ROOM, index: 'idx_ml_room_kind', where: [`${part} = @sign`], by: 'bytes', id: 'owner' }), args: { sign }, from: begin(true), key: key('bytes'), fits: null, ...down }];
    return [{ sql: page({ table: 'ml_room', columns: ROOM, index: 'idx_ml_room_bytes', by: 'bytes', id: 'owner' }), args: {}, from: begin(true), key: key('bytes'), fits: (r) => r.owner !== '', ...down }];   // the line with '' is everybody together
  }
  // By the number of an account, its ID, its name, or the signs of a guest. Whoever was found by the ID is not found again by the name.
  const word = q.toLowerCase(), name = bare(word) || word, signs = /^(?:guest\s*)?([0-9a-f]{3,16})$/.exec(word)?.[1];
  const joined = (by, index) => `SELECT a.id AS no, a.handle, a.bare, ${ROOM.split(', ').map((c) => `r.${c}`).join(', ')} FROM player_accounts a INDEXED BY ${index} LEFT JOIN ml_room r ON r.owner = 'a:' || a.id
    WHERE a.${by} < @end AND (a.${by}, a.id) > (@value, @id) ORDER BY a.${by}, a.id LIMIT @many`;
  const has = (r) => r.owner !== null;
  return [
    ...(who !== 'guest' ? [
      ...(/^#?[1-9]\d{0,14}$/.test(word) ? [{ sql: `SELECT ${ROOM}, 0 AS one FROM ml_room WHERE owner = @owner AND @value < 1 AND @id < 1 LIMIT @many`, args: { owner: `a:${word.replace('#', '')}` }, from: { value: 0, id: 0 }, key: () => ({ value: 1, id: 1 }), fits: null }] : []),
      { sql: joined('handle', 'sqlite_autoindex_player_accounts_1'), args: { end: word + LAST }, from: { value: word, id: 0 }, key: (r) => ({ value: r.handle, id: r.no }), fits: has },
      { sql: joined('bare', 'idx_player_accounts_bare'), args: { end: name + LAST }, from: { value: name, id: 0 }, key: (r) => ({ value: r.bare, id: r.no }), fits: (r) => has(r) && !r.handle.startsWith(word) },
    ] : []),
    ...(signs && who !== 'account' ? [{ sql: `SELECT ${ROOM}, 0 AS one FROM ml_room WHERE owner > @id AND owner < @end AND @value < 1 ORDER BY owner LIMIT @many`, args: { end: `k:${signs}~` }, from: { value: 0, id: `k:${signs}` }, key: (r) => ({ value: 0, id: r.owner }), fits: null, pack: packed, open: opened(false) }] : []),
  ];
}

// ── One page ────────────────────────────────────────────────────

const shut = ([stage, { value, id }], ways) => Buffer.from(JSON.stringify([stage, value, ways[stage].pack ? ways[stage].pack(id) : id])).toString('base64url');
function openKey(after, ways) {
  if (!after) return null;
  try {
    const [stage, value, id] = JSON.parse(Buffer.from(String(after).slice(0, 2000), 'base64url')), way = ways[stage];
    if (typeof value === typeof way.from.value && typeof id === typeof way.from.id) return [stage, { value, id: way.open ? way.open(id) : id }];
  } catch { /* somebody made it up */ }
  throw invalid('after', 'There is no such page.');
}
/** Goes down the ways, one after the other, until `limit` lines fit, or until it has looked at enough for one answer. */
async function walk(ways, after, limit) {
  const items = [], begun = performance.now();
  let [stage, at] = openKey(after, ways) ?? [0, ways[0]?.from], looked = 0;
  for (; stage < ways.length; stage++, at = ways[stage]?.from) {
    const way = ways[stage], question = ask(way.sql);
    for (let many = way.fits ? Math.max(100, limit + 1) : limit + 1; ;) {
      const t = performance.now(), rows = question.all({ ...way.args, ...at, many });
      for (const row of rows) {
        if (!way.fits || way.fits(row)) {
          if (items.length === limit) return { items, next: shut([stage, at], ways) };
          items.push(row);
        }
        at = way.key(row);
      }
      looked += rows.length;
      if (rows.length < many) break;
      if (looked >= WALK.lines || performance.now() - begun > WALK.ms) return { items, next: shut([stage, at], ways) };
      const took = performance.now() - t;
      many = took < WALK.stepMs / 2 ? Math.min(WALK.step, many * 2) : took > WALK.stepMs ? Math.max(50, many >> 1) : many;
      await breathe();
    }
  }
  return { items, next: null };
}

// ── What was asked ──────────────────────────────────────────────

const oneOf = (v, all, field) => { if (v === undefined || v === null || v === '') return null; if (!all.includes(v)) throw invalid(field, 'There is no such filter.'); return v; };
/** From the address, or from the body of a search. */
function asked(kind, query) {
  const limit = Math.min(MOST, Math.max(1, parseInt(query.limit, 10) || PAGE)), q = text(query.q, LIMITS.nameChars);
  if (kind === 'people') return { limit, q, order: oneOf(query.order, ['big', 'many'], 'order') ?? 'big', who: oneOf(query.who, ['account', 'guest'], 'who') };
  const model = query.model ? slugIn(query.model) ?? oneOf(query.model, [], 'model') : null;
  return {
    limit, q, order: oneOf(query.order, Object.keys(LISTS[kind].orders), 'order') ?? 'new', person: query.person ? ownerOf(query.person) : null,
    model: kind === 'datasets' ? null : model, ...(kind === 'runs' && { status: oneOf(query.status, STATES, 'status'), where: oneOf(query.where, ['server', 'gpu'], 'where') }),
  };
}
export const waysFor = (kind, what) => (kind === 'people' ? peopleWays(what) : [wayFor(kind, what)]);

const personLine = (r) => {
  const { owner, bytes, datasets, runs, models } = r, last = [SQL.lastRun, SQL.lastDataset].map((sql) => ask(sql).get({ owner })?.createdAt ?? 0);
  return { ...personOf(owner), bytes, mostBytes: LIMITS.bytes[kindOf(owner)], datasets, runs, models, lastAt: Math.max(...last) || null };
};
/** How those stand now that a page has on show. What was deleted meanwhile isn't among them. */
function these(kind, ids) {
  if (kind === 'people' || !Array.isArray(ids) || ids.length > MOST || ids.some((id) => typeof id !== 'string')) throw invalid('ids', `Up to ${MOST} runs, data sets or models.`);
  const { table, columns, show } = LISTS[kind], one = ask(`SELECT ${columns} FROM ${table} WHERE id = @id`);
  return { items: withPeople([...new Set(ids)].filter((id) => ID.test(id)).map((id) => one.get({ id })).filter(Boolean), show), next: null, total: null };
}
/** { items, next, total }. total: only where it is known without counting. */
export async function list(kind, query) {
  tables();
  if (query.ids) return these(kind, query.ids);
  const what = asked(kind, query), { items, next } = await walk(waysFor(kind, what), query.after, what.limit);
  if (kind === 'people') return { items: items.map(personLine), next, total: null };
  const filtered = what.q || what.model || what.status || what.where;
  return { items: withPeople(items, LISTS[kind].show), next, total: filtered ? null : roomOf(what.person ?? '')[kind], ...(what.person && { person: personOf(what.person) }) };
}
export const KINDS = [...Object.keys(LISTS), 'people'];
/** One line of a run, for the answer after a stop and for the live view. */
export const shownRun = (row) => withPeople([row], LISTS.runs.show)[0];
