// The tables of this section: no question that is asked often reads a whole table or sorts what it found, they are in a
// file of their own, and a server that can't open it runs on without them.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SLUGS, browser, close, config, look, one } from './stand.mjs';
const { READS, WRITES, runsSql } = await import('../../services/algo/sql.js');
const { LOOKS } = await import('../../services/algo/look.js');
const { TABLES } = await import('../../services/algo/file.js');
const { wantedBy } = await import('../../services/dbCopies/tables.js');

after(close);
await browser().star(SLUGS[0]);
const plan = (sql) => look(`EXPLAIN QUERY PLAN ${sql.replace(/@\w+|\?/g, '1')}`).map((r) => r.detail);
const filters = ['', 'verdict', 'lang', 'question'].flatMap((a, i, all) => all.slice(i).flatMap((b, j, rest) => rest.slice(j).map((c) => [...new Set([a, b, c].filter(Boolean))].sort().join())));

test('no question reads a whole table', () => {
  // As many lines as there are questions, and the table of the totals has one.
  const may = { questions: /^SCAN algo_questions$/, byQuestion: /TEMP B-TREE FOR GROUP BY/ };
  const all = { ...WRITES, ...READS, ...Object.fromEntries([...new Set(filters)].flatMap((f) => Object.entries(runsSql(f ? f.split(',') : [])).map(([k, sql]) => [`${k} ${f}`, sql]))), ...LOOKS };
  assert.ok(Object.keys(all).length > 70, `only ${Object.keys(all).length} questions`);
  for (const [name, sql] of Object.entries(all)) {
    for (const step of plan(sql)) {
      if (may[name]?.test(step)) continue;
      assert.ok(!/^SCAN (?!json_each|CONSTANT|\d+ CONSTANT)/.test(step), `${name}: ${step}`);
      // Days are added up in memory: of one person, or of a few hundred days.
      if (!['days'].includes(name)) assert.ok(!/TEMP B-TREE/.test(step), `${name}: ${step}`);
    }
  }
});

test('the plan of a question that reads everything is seen', () => {
  assert.match(plan('SELECT * FROM algo_runs WHERE verdict = 1').join(), /SCAN algo_runs/);
  assert.match(plan('SELECT * FROM algo_people WHERE seen < 5').join(), /SCAN algo_people/);
});

test('they are in a file of their own, and nothing of them is in sid.db', async () => {
  const { accounts } = await import('./stand.mjs');
  assert.deepEqual(accounts.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'algo%'").all(), []);
  assert.deepEqual(look("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'algo%' ORDER BY name").map((t) => t.name), Object.keys(TABLES).sort());
  assert.equal(one('PRAGMA journal_mode'), 'wal');
  assert.equal(one('PRAGMA auto_vacuum'), 2);
  assert.ok(fs.existsSync(config.FILE));
  // services/dbCopies looks for the tables of sid.db in the source, and waits for a copy before a new one.
  const wanted = JSON.stringify(wantedBy(fileURLToPath(new URL('../../', import.meta.url))).made);
  assert.ok(wanted.includes('player_accounts') && !/algo_\w/.test(wanted), 'they are not taken for tables of sid.db');
});
