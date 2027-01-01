// A table with a million runs: does every question of this section find its lines through an index, and how long does the
// slowest one take? Makes the tables in a folder of its own, which goes at the end. Three to ten minutes, 2 GB of disk.
//
//   node tests/ml/million.mjs            RUNS=100000  fewer      MOST_MS=20  what one question may take (its middle of 40 times)
//
// Ends with 1 when one walks through a table, or takes longer.
import '../ownFolder.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';

Object.assign(process.env, { NODE_ENV: 'test', CRONS: 'off', ROOMS: 'off', RABBITMQ_URL: '' });
const say = (text) => process.stdout.write(`${text}\n`);
for (const how of ['log', 'info', 'warn', 'debug']) console[how] = () => {};
const { tables, db } = await import('../../services/ml/schema.js'), { QUERIES } = await import('../../services/ml/queries.js'), { PRIVATE } = await import('../../services/ml/private.js');
const RUNS = Number(process.env.RUNS) || 1_000_000, MOST_MS = Number(process.env.MOST_MS) || 20, TIMES = 40;
const { own, q } = tables(), now = Date.now(), DAY = 86_400_000;
const pad = (kind, i) => `${kind}${String(i).padStart(21, '0')}`, ownerOf = (i) => `k:${crypto.createHash('sha256').update(String(i)).digest('hex')}`;
const PEOPLE = Math.ceil(RUNS / 100), SETS = Math.ceil(RUNS / 20), MODELS = ['linear-regression', 'random-forest', 'neural-network', 'k-means', 'pca'], scores = JSON.stringify({ test: { r2: 0.91234, rmse: 1.2345, mae: 0.98765 }, train: { r2: 0.92345, rmse: 1.1234, mae: 0.87654 } });
const owners = Array.from({ length: PEOPLE }, (_, i) => ownerOf(i)), dayOf = (i) => new Date(now - i * DAY).toISOString().slice(0, 10);

// ── A million runs ──

const begun = performance.now();
db.pragma('synchronous = OFF'); own.pragma('synchronous = OFF'); own.pragma('wal_autocheckpoint = 1000');
// Filling goes ten times faster with much memory and without the indexes. Both are as on the server again before the first question.
const room = db.pragma('cache_size', { simple: true }), indexes = db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL AND tbl_name LIKE 'ml_%'").all();
db.pragma('cache_size = -400000'); for (const { name } of indexes) db.exec(`DROP INDEX ${name}`);
const addRun = db.prepare(`INSERT INTO ml_runs (id, owner, ipHash, request, name, model, params, seed, lane, kind, datasetId, rows, columns, status, queuedAt, until, ops, scores, bytes, ms, createdAt, startedAt, finishedAt, endsAt)
  VALUES (@id, @owner, @ipHash, @request, @name, @model, '{"steps":100,"rate":0.1}', 1, @lane, @kind, @datasetId, 20000, 10, @status, @queuedAt, @until, 1e9, @scores, 40000, 2000, @createdAt, @startedAt, @finishedAt, @endsAt)`);
const many = (n, each) => { for (let from = 0; from < n; from += 20_000) db.transaction(() => { for (let i = from; i < Math.min(n, from + 20_000); i++) each(i); })(); };
many(SETS, (i) => q.addDataset.run({ id: pad('d', i), owner: owners[i % PEOPLE], name: 'A table', source: 'own', rows: 20000, columns: 10, bytes: 2_000_000, at: now - i * 1000, endsAt: now + i * 1000 }));
// Three hundred wait, four are at work, and of every five hundred one is paused. They are spread over the whole table.
const every = Math.floor(RUNS / 304), lineOf = (i) => (i % every === 7 && i / every < 304 ? Math.floor(i / every) : null);
const last = { queued: null, running: null, paused: null, done: null };
many(RUNS, (i) => {
  const k = lineOf(i), status = k !== null ? (k < 4 ? 'running' : 'queued') : i % 500 === 3 ? 'paused' : i % 9 ? 'done' : 'failed', over = status === 'done' || status === 'failed', at = now - (RUNS - i) * 2000, set = i % 3 === 0 ? i % SETS : null;
  addRun.run({ id: pad('r', i), owner: owners[i % PEOPLE], ipHash: over ? null : `ip${i % 50}`, request: `q${i}`, name: null, model: MODELS[i % 5], lane: k !== null ? (k % 2 ? 'gpu' : 'server') : i % 4 ? 'server' : 'gpu', kind: set === null ? 'set' : 'dataset', datasetId: set === null ? null : pad('d', set), status,
    queuedAt: at, until: status === 'paused' ? now + i : null, scores: over ? scores : null, createdAt: at, startedAt: over ? at + 1000 : null, finishedAt: over ? at + 5000 : null, endsAt: now + 7 * DAY + i });
  last[status] = i;
});
many(Math.floor(RUNS / 3), (i) => q.addModel.run({ id: pad('m', i), runId: pad('r', i * 3), bytes: 20_000, at: now - i * 1000 }));
many(3000, (i) => q.addGone.run({ id: pad('g', i), due: now + 600_000 + i }));
many(400, (i) => q.addDay.run({ day: dayOf(i % 80), model: MODELS[i % 5], lane: 'server', ending: 'done', ms: 1, waitedMs: 1, memory: 1, temperature: null }));
say(`the runs are written after ${Math.round((performance.now() - begun) / 1000)} s, now their events`);
// The other file: three events of each run, and its result.
const event = own.prepare('INSERT INTO events (id, seq, at, type, body) VALUES (?, ?, ?, ?, ?)'), result = own.prepare('INSERT INTO results (id, result, curves, note) VALUES (?, ?, ?, NULL)'), body = JSON.stringify({ phase: 'fit', step: 10, points: [{ step: 10, loss: 0.123 }] });
for (let from = 0; from < RUNS; from += 20_000) own.transaction(() => { for (let i = from; i < Math.min(RUNS, from + 20_000); i++) { const id = pad('r', i); for (let seq = 1; seq <= 3; seq++) event.run(id, seq, now, seq === 2 ? 'run.progress' : 'run.log', body); result.run(id, scores, body); } })();
own.transaction(() => { for (let i = 0; i < SETS; i++) { const id = pad('d', i); own.prepare('INSERT INTO rows (id, head, recipe) VALUES (?, ?, NULL)').run(id, body); own.prepare('INSERT INTO inputs (id, head, bytes) VALUES (?, ?, 5)').run(pad('r', i), body); own.prepare('INSERT INTO keeps (id, pass, part, file, bytes) VALUES (?, 0, 0, ?, 5)').run(pad('r', i), `${pad('r', i)}.x`); } })();
say(`everything is written after ${Math.round((performance.now() - begun) / 1000)} s, now the indexes`);
for (const { sql } of indexes) db.exec(sql);
db.pragma(`cache_size = ${room}`);
const sizeOf = (file) => Math.round(fs.statSync(file).size / 1e6);
say(`${RUNS.toLocaleString('en-US')} runs of ${PEOPLE.toLocaleString('en-US')} people, ${Math.floor(RUNS / 3).toLocaleString('en-US')} models, ${(3 * RUNS).toLocaleString('en-US')} events in ${Math.round((performance.now() - begun) / 1000)} s; sid.db ${sizeOf('data/sid.db')} MB, private.db ${sizeOf('data/ml/private.db')} MB`);

// ── Every question ──

let turn = 0;
/** What a question is given. Another run and another person each time, so that nothing is warm only because it was asked before. */
function given(name) {
  turn += 1;
  const i = (turn * 7919) % RUNS, set = i % SETS, person = owners[i % PEOPLE], id = /Dataset|dataset/.test(name) ? pad('d', set) : /[mM]odel$/.test(name) ? pad('m', i % Math.floor(RUNS / 3)) : pad('r', i);
  const base = {
    id, owner: /^(dataset|dropDataset|setDataset|useDataset|runsOfDataset|countOfDataset|idsOfDataset)$/.test(name) ? owners[set % PEOPLE] : person, to: owners[(i + 1) % PEOPLE], request: `q${i}`, status: null, from: now - DAY, at: now + 1, before: '', limit: 50, after: /^next/.test(name) ? id : 0, model: MODELS[i % 5], dataset: pad('d', set), lane: turn % 2 ? 'gpu' : 'server', ipHash: `ip${i % 50}`,
    name: 'A name', bytes: 40_001 + turn, endsAt: now + 30 * DAY + turn, due: now, now: now + 1, ids: JSON.stringify(Array.from({ length: 200 }, (_, k) => pad(/Dataset|Rows$/.test(name) ? 'd' : /Model/.test(name) ? 'm' : 'r', (i + k * 31) % SETS))), many: 200, upTo: 1000, seq: 1000 + turn, type: 'run.log', body, head: body, recipe: null, result: scores, curves: body, note: null, file: `${id}.y`, pass: 1, part: 1,
    runId: pad('r', i), way: null, params: '{}', seed: 1, auto: 0, moves: 0, look: 0, kind: 'set', setId: null, options: null, datasetId: null, rows: 10, columns: 2, classes: 0, fromRows: null, print: null, passes: 0, parts: 0, ops: 1, source: 'own', workerId: 'x', phase: 'fit', step: 1, steps: 2, ms: 5, memory: 5, temperature: 50, late: 0, attempt: 1, pauses: 1, why: 'late', until: now + DAY, code: null, scores, early: null,
    day: dayOf(0), ending: 'done', waitedMs: 1,
  };
  const more = { addRun: { id: pad('n', turn), request: `n${turn}` }, addDataset: { id: pad('n', turn) }, addModel: { id: pad('n', turn), runId: pad('r', (i - (i % 3) + 1) % RUNS) }, addRows: { id: pad('n', turn) }, addInput: { id: pad('n', turn) }, setStatus: { from: 'queued', status: 'queued' }, watchedRuns: { from: 30 }, days: { from: dayOf(30) }, dropDays: { before: dayOf(70) }, endedRuns: { now: now + 8 * DAY }, endedDatasets: { now: now + DAY }, leftRuns: { now: now + DAY }, quietRuns: { now }, finish: { status: 'done' }, useRun: { endsAt: now + 9 * DAY } };
  return { ...base, ...more[name] };
}
const rows = [], walks = [];
// An index that holds only who waits, works or pauses is read as a whole: there are never more than a few of those.
const fine = (name, d) => !/\bSCAN\b/.test(d) || /SCAN json_each|SCAN CONSTANT|VIRTUAL TABLE|USING (COVERING )?INDEX idx_ml_runs_(line|busy|address|paused)/.test(d) || (/^next_/.test(name) && /USING (COVERING )?INDEX/.test(d));
for (const [where, questions] of [[db, QUERIES], [own, PRIVATE]]) for (const [name, sql] of Object.entries(questions)) {
  const ask = where.prepare(sql), how = ask.reader ? 'all' : 'run', took = [], plan = where.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(given(name)).map((r) => r.detail);
  for (const d of plan) if (!fine(name, d)) walks.push(`${name}: ${d}`);
  // What it changes is taken back, so each question finds the same tables.
  for (let k = 0; k < TIMES; k++) { const values = given(name); where.exec('BEGIN'); const t = performance.now(); let n; try { n = ask[how](values); } finally { took.push(performance.now() - t); where.exec('ROLLBACK'); } if (!k) rows.push({ name, n: Array.isArray(n) ? n.length : n.changes }); }
  took.sort((a, b) => a - b);
  Object.assign(rows.at(-1), { middle: took[TIMES / 2], longest: took.at(-1), plan: plan.join('; ') });
}
rows.sort((a, b) => b.middle - a.middle);
for (const r of rows.slice(0, 12)) say(`${r.middle.toFixed(2).padStart(8)} ms, longest ${r.longest.toFixed(1).padStart(6)}  ${r.name} (${r.n})  ${r.plan.slice(0, 150)}`);
// These change everything of a person in one go, a hundred runs here: once when they make an account, and once when they delete it.
const WHOLE = new Set(['dropRunsOf', 'dropDatasetsOf', 'giveRuns', 'giveDatasets', 'giveModels']), slow = rows.filter((r) => r.middle > MOST_MS * (WHOLE.has(r.name) ? 5 : 1));
say(`${rows.length} questions: ${walks.length} walk through a table, ${slow.length} take too long (${MOST_MS} ms, and ${5 * MOST_MS} for everything of a person at once), half take less than ${rows[Math.floor(rows.length / 2)].middle.toFixed(3)} ms`);
for (const w of walks) say(`WALKS ${w}`);
const bad = walks.length || slow.length;
own.close(); db.close();
process.exit(bad ? 1 : 0);
