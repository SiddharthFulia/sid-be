// The hints for database questions only help when they name what really exists.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { TABLE_CONTEXT, getTableContext } from '../../services/admin/dbContextConstants.js';
import { attach } from '../../services/algo/forOwner.js';
import { db } from '../../services/aiVideo/db.js';
import '../../services/swarm/runs.js';
import '../../services/chess/puzzleStore.js';
import '../../services/lab/copies.js';
import '../../services/games/boardStore.js';
import '../../services/auth/madeBy.js';
import '../../services/games/likes.js';
import '../../services/player/store.js';
import { playTables } from '../../services/rooms/tables.js';

playTables(db);
// Those of the algorithms section are in a file of their own, and shown as views.
const algo = await import('../../services/algo/store.js'); await algo.ready();
attach(db);
test.after(() => algo.close());

const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' UNION ALL SELECT name FROM sqlite_temp_master").all().map((r) => r.name));

test('every table with a hint exists', () => {
  assert.deepEqual(Object.keys(TABLE_CONTEXT).filter((name) => !tables.has(name)), []);
});

test('a hint that lists the values of a column names a column of that table', () => {
  const wrong = [];
  for (const [name, { notes = [] }] of Object.entries(TABLE_CONTEXT)) {
    const columns = new Set(db.prepare(`PRAGMA table_info(${name})`).all().map((c) => c.name));
    for (const [, column] of notes.join('; ').matchAll(/(\w+) ∈ \{/g)) if (!columns.has(column)) wrong.push(`${name}.${column}`);
  }
  assert.deepEqual(wrong, []);
});

test('a table without a hint falls back to its schema', () => assert.equal(getTableContext('no_such_table'), null));
