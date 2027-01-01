// The owner's lists on a table with a million runs: how long the indexes take, every question with its plan, and times.
//   node tests/ml/ownerMillion.mjs [--runs 1000000] [--padding 0]      padding: MB of something else in the same file, as on the real server
// Nothing of it knows the real server. It writes about 1 GB into the folder for temporary files and removes it at the end.
import './stand.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';

const number = (name, usual) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? Number(process.argv[i + 1]) : usual; };
const RUNS = number('runs', 1_000_000), PADDING = number('padding', 0);
const { db, close } = await import('./stand.mjs'), { OWNERS } = await import('../../services/ml/schema.js');
const { makeOwnerTables } = await import('../../services/ml/ownerTables.js'), { LISTS_TO_TRY } = await import('./ownerAsks.mjs');
const { list, waysFor } = await import('../../services/ml/ownerLists.js'), { picture } = await import('../../services/ml/ownerLive.js'), acts = await import('../../services/ml/ownerActs.js');
const say = (text) => process.stdout.write(`${text}\n`), ms = (n) => `${n.toFixed(n < 10 ? 1 : 0)} ms`;
const size = () => `${Math.round((fs.statSync('data/sid.db').size + (fs.statSync('data/sid.db-wal', { throwIfNoEntry: false })?.size ?? 0)) / 1048576)} MB`;

await makeOwnerTables();
const names = OWNERS.map((sql) => /(TABLE|INDEX) IF NOT EXISTS (\w+)/.exec(sql)), drop = () => { for (const [, type, name] of names) if (type === 'INDEX') db.exec(`DROP INDEX IF EXISTS ${name}`); };
drop();
const usual = db.pragma('cache_size', { simple: true }); db.pragma('cache_size = -2000000'); db.pragma('synchronous = OFF');      // only while it is filled
if (PADDING) { db.exec('CREATE TABLE padding (x BLOB)'); const put = db.prepare('INSERT INTO padding VALUES (?)'); db.transaction(() => { for (let i = 0; i < PADDING; i++) put.run(crypto.randomBytes(1048576)); })(); }

// People as they are: most with a few runs, some with hundreds. One in a thousand failed, and the card did one in ten.
const MODELS = ['linear-regression', 'random-forest', 'k-means', 'neural-network', 'decision-tree', 'naive-bayes', 'pca', 'svm'], now = Date.now(), id = () => crypto.randomBytes(16).toString('base64url');
const account = db.prepare("INSERT INTO player_accounts (handle, name, bare, createdAt, updatedAt, seenAt) VALUES (?, ?, ?, '2026-12-01', '2026-12-01', '2026-12-01')");
const people = Math.max(200, Math.round(RUNS / 12)), owners = db.transaction(() => Array.from({ length: people }, (_, i) => (i % 5 ? `k:${crypto.randomBytes(20).toString('hex')}` : `a:${account.run(`person-${i}`, `Person ${i}`, `person${i}`).lastInsertRowid}`)))();
const addSet = db.prepare("INSERT INTO ml_datasets (id, owner, name, source, rows, columns, bytes, createdAt, updatedAt, endsAt) VALUES (?, ?, ?, 'file', ?, ?, ?, ?, ?, ?)");
const addRun = db.prepare(`INSERT INTO ml_runs (id, owner, name, model, params, seed, lane, kind, datasetId, rows, columns, status, queuedAt, code, bytes, memory, ms, createdAt, startedAt, finishedAt, endsAt)
  VALUES (?, ?, ?, ?, '{"trees":100,"depth":8}', 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
const addModel = db.prepare('INSERT INTO ml_models (id, runId, owner, name, model, bytes, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)');
let t = performance.now();
for (let from = 0; from < RUNS; from += 20_000) {
  db.transaction(() => {
    for (let i = from; i < Math.min(RUNS, from + 20_000); i++) {
      const owner = owners[Math.floor((i * 7919) % people)], at = now - (RUNS - i) * 1500, n = i % 1000, status = n === 0 ? 'failed' : n === 1 ? 'stopped' : 'done', model = MODELS[(i * 31) % MODELS.length], run = id();
      let set = null;
      if (i % 10 === 0) { set = id(); addSet.run(set, owner, `Table ${i}`, 100 + (i % 5000), 5, 4000 + (i % 90_000), at, at, now + 1e9); }
      addRun.run(run, owner, i % 3 ? null : `Trial ${i}`, model, i % 10 === 3 ? 'gpu' : 'server', set ? 'dataset' : 'set', set, 1000, 5, status, at, status === 'failed' ? 'MEMORY' : null, 1000 + ((i * 97) % 200_000), 5e7, 100 + ((i * 53) % 290_000), at, at + 5, at + 900, now + 1e9);
      if (i % 2 === 0) addModel.run(id(), run, owner, i % 3 ? null : `Trial ${i}`, model, 500 + ((i * 13) % 400_000), at);
    }
  })();
}
db.pragma('wal_checkpoint(TRUNCATE)'); db.pragma(`cache_size = ${usual}`); db.pragma('synchronous = NORMAL'); db.pragma('shrink_memory');
say(`${RUNS.toLocaleString('en')} runs, ${people.toLocaleString('en')} people, made in ${Math.round((performance.now() - t) / 1000)} s, the file has ${size()}`);

say('\nThe indexes, one by one, on a table that is full already:');
let all = 0;
for (const [i, [, type, name]] of names.entries()) { if (type !== 'INDEX') continue; t = performance.now(); db.exec(OWNERS[i]); const took = performance.now() - t; all += took; say(`  ${name.padEnd(24)} ${ms(took)}`); }
say(`  together ${ms(all)}, the file has ${size()}`);

say('\nEvery list: the plan of its question, and the first, the 2nd and a page far down. The slowest answer of 20 each, and how long others had to wait at most.');
// Comes by whenever the server has a moment for somebody else, and remembers the longest time it had to wait.
const lag = { max: 0, last: performance.now(), reset() { this.max = 0; this.last = performance.now(); } };
(function come() { const now = performance.now(); lag.max = Math.max(lag.max, now - lag.last); lag.last = now; setImmediate(come); })();
let worst = 0;
for (const { kind, query, what } of LISTS_TO_TRY({ person: owners[7], account: owners[5] })) {
  const plans = waysFor(kind, what).map((way) => { const names = Object.fromEntries([...way.sql.matchAll(/@(\w+)/g)].map(([, n]) => [n, null])); return db.prepare(`EXPLAIN QUERY PLAN ${way.sql}`).all(names).map((r) => r.detail).join(' + '); });
  const times = []; let after, pages = 0, found = 0, held = 0;
  lag.reset();
  for (let i = 0; i < 20; i++) { const a = performance.now(), p = await list(kind, { ...query, ...(after && { after }) }); times.push(performance.now() - a); pages += 1; found += p.items.length; after = p.next; if (!after) break; await new Promise((r) => { setTimeout(r, 2); }); }
  held = lag.max; worst = Math.max(worst, held);
  say(`  ${kind} ${JSON.stringify(query)}\n      ${plans.join('\n      ')}\n      ${pages} pages, ${found} lines, slowest ${ms(Math.max(...times))}, longest hold ${ms(held)}`);
}
t = performance.now(); picture(); const first = performance.now() - t; t = performance.now(); for (let i = 0; i < 50; i++) picture();
say(`\nThe live picture: ${ms(first)} the first time, then ${ms((performance.now() - t) / 50)}`);
lag.reset(); t = performance.now();
const ids = db.prepare('SELECT id FROM ml_runs INDEXED BY idx_ml_runs_new ORDER BY createdAt DESC LIMIT 220').pluck().all(), gone = await acts.removeMany({ kind: 'runs', ids: ids.slice(20) });
say(`200 runs deleted in ${ms(performance.now() - t)}, longest hold ${ms(lag.max)}: ${JSON.stringify(gone)}`);
const each = ids.slice(0, 20).map((id) => { const a = performance.now(); acts.remove('runs', id); return performance.now() - a; });
lag.reset(); await new Promise((r) => { setTimeout(r, 4000); });
say(`one alone takes ${ms([...each].sort((a, b) => a - b)[10])}, at most ${ms(Math.max(...each))}. While the rest of all of them is cleared the longest hold is ${ms(lag.max)}`);
say(`The longest hold of all lists: ${ms(worst)}`);
await close();
