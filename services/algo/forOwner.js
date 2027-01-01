// The tables of this section as the Database tab shows them (services/admin/dbTables.js). They lie in a file of their
// own, so they are attached there, and each is a view: numbers are words, and who it was and what they wrote is not in
// any of them. The tables without a view can't be asked for by name.

import fs from 'fs';
import { FILE } from './config.js';
import { TABLES } from './file.js';
import { BY, KINDS, LANGS, VERDICTS } from './words.js';

const SCHEMA = 'algo_file';
const word = (column, words) => `CASE ${column} ${words.map((w, i) => `WHEN ${i} THEN '${w}'`).join(' ')} END AS ${column}`;
const time = (column, name = column) => `strftime('%Y-%m-%dT%H:%M:%fZ', ${column} / 1000.0, 'unixepoch') AS ${name}`;
const day = "strftime('%Y-%m-%d', day * 86400, 'unixepoch') AS day";
const slug = `(SELECT slug FROM ${SCHEMA}.algo_questions q WHERE q.id = question) AS question`;

export const VIEWS = {
  algo_questions: 'slug, stars, solved, tried, done, runs, accepted',
  algo_runs: `${time('at')}, ${slug}, ${word('kind', KINDS)}, ${word('lang', LANGS)}, version, ${word('verdict', VERDICTS)}, ${word('by', BY)}, passed, total, ms, memory, code IS NOT NULL AS hasCode`,
  algo_marks: `${slug}, ${time('star', 'starredAt')}, ${time('solved', 'solvedAt')}, ${time('tried', 'lastRunAt')}, ${word('lang', LANGS)}, ms, runs, counted > 0 AS counted`,
  algo_days: `${day}, ${slug}, runs, accepted, stars, solved`,
  algo_counts: `${day}, part, name, n`,
  algo_totals: 'people, guests, marks, runs, texts, bytes',
};
/** Names that nobody may write in a question of their own. */
export const HIDDEN = [SCHEMA, ...Object.keys(TABLES).filter((name) => !VIEWS[name])];
export const REASON = 'Who it was and what they wrote can\'t be looked at here.';
/** Where the number of rows stands, so that millions aren't counted. */
export const COUNTED = { algo_runs: 'runs', algo_marks: 'marks' };

const has = new WeakSet();
/** Makes them known to a connection that can only read. false as long as there is no file. */
export function attach(db) {
  if (has.has(db)) return true;
  if (!fs.existsSync(FILE)) return false;
  db.prepare(`ATTACH ? AS ${SCHEMA}`).run(FILE);
  for (const [name, columns] of Object.entries(VIEWS)) db.exec(`CREATE TEMP VIEW ${name} AS SELECT ${columns} FROM ${SCHEMA}.${name}`);
  has.add(db);
  return true;
}
