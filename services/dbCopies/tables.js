// Which tables, indexes and columns this version of the server makes that the database
// doesn't have yet. They are read out of the source code, because the parts of the server make
// their tables when they are loaded, and then it is too late for a copy from before.
//
// Seen are the names in CREATE and DROP, and the columns in ALTER TABLE and in the small
// helpers (addColumn…, ensureColumn). A name that is put together while the server runs is not
// seen; tests/dbCopies/tables.test.mjs starts the server and fails when there is one.
//
// Left out are the sources whose tables are in a file of their own. They never change sid.db, and a
// deploy that looked for them there would find them missing every time and make a copy every time.

import fs from 'fs';
import path from 'path';

const PARTS = ['services', 'controllers', 'routes', 'middlewares', 'helpers', 'consumers', 'workers', 'crons'];
export const ELSEWHERE = ['services/judge/store.js'];           // data/judge/judge.db
const NAME = '["\'`]?(\\w+)';
const MADE = new RegExp(`\\bCREATE\\s+(?:TEMP(?:ORARY)?\\s+)?(?:UNIQUE\\s+)?(?:VIRTUAL\\s+)?(TABLE|INDEX|TRIGGER|VIEW)\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?(?!IF\\b)${NAME}(?=["'\`]?(?:\\s*\\(|\\s+(?:USING|ON|AS|BEFORE|AFTER|INSTEAD)\\b))`, 'gi');      // the end tells it from a sentence about CREATE TABLE
const GONE = new RegExp(`\\bDROP\\s+(TABLE|INDEX|TRIGGER|VIEW)\\s+(?:IF\\s+EXISTS\\s+)?(?!IF\\b)${NAME}`, 'gi');
const COLUMN = [/\b(?:add|ensure)Column\w*\(\s*['"`](\w+)['"`]\s*,\s*['"`](\w+)['"`]/g, new RegExp(`\\bALTER\\s+TABLE\\s+${NAME}["'\`]?\\s+ADD\\s+(?:COLUMN\\s+)?${NAME}`, 'gi')];

function* sources(folder) {
  for (const e of fs.readdirSync(folder, { withFileTypes: true })) {
    const at = path.join(folder, e.name);
    if (e.isDirectory()) yield* sources(at); else if (/\.m?js$/.test(e.name)) yield at;
  }
}

/** { made: ['table jobs', 'index idx_jobs'], gone: [], columns: ['jobs.vault'] } */
export function wantedBy(root) {
  const made = new Set(), gone = new Set(), columns = new Set();
  for (const part of PARTS) {
    if (!fs.existsSync(path.join(root, part))) continue;
    for (const file of sources(path.join(root, part))) {
      if (ELSEWHERE.includes(path.relative(root, file).replaceAll('\\', '/'))) continue;
      const text = fs.readFileSync(file, 'utf8');
      for (const [, type, name] of text.matchAll(MADE)) made.add(`${type.toLowerCase()} ${name}`);
      for (const [, type, name] of text.matchAll(GONE)) gone.add(`${type.toLowerCase()} ${name}`);
      for (const way of COLUMN) for (const [, table, column] of text.matchAll(way)) columns.add(`${table}.${column}`);
    }
  }
  return { made: [...made].sort(), gone: [...gone].sort(), columns: [...columns].sort() };
}

/** What the version in `root` will change in this database, in words: ['table player_accounts', 'column jobs.vault']. */
export function changesFor(db, root) {
  const { made, gone, columns } = wantedBy(root);
  const there = new Set(db.prepare('SELECT type, name FROM sqlite_master').all().map((o) => `${o.type} ${o.name}`));
  const has = (table, column) => db.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?').get(table, column) !== undefined;
  return [
    ...made.filter((what) => !there.has(what)),
    ...gone.filter((what) => there.has(what)).map((what) => `no ${what}`),
    // Those of a table that isn't there yet come with it.
    ...columns.filter((c) => there.has(`table ${c.split('.')[0]}`) && !has(...c.split('.'))).map((c) => `column ${c}`),
  ];
}
